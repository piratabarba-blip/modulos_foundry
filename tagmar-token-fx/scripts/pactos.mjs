import {MODULE_ID} from './core.mjs';
import {calendarMonthsSeconds,calendarNow} from './timers.mjs';

const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value??''));
const benefits={1:'Sorte',2:'Favor',4:'Vaidade',6:'Conhecimento',8:'Poder',10:'Almas'};
const costs={1:{},2:{ef:1},4:{ef:1,rf:1},6:{ef:1,eh:2},8:{ef:2,eh:1,rm:1},10:{ef:3,rf:1,rm:1}};
const days={1:7,4:180,6:361,8:361};
const gold='system.dinheiro.mo';
const day=86400;
const knowledgeRolls=new Map();
const clock=()=>calendarNow(game)??game.time.worldTime;
const format=(message,content)=>message.update({[status]:'done',content:'<p>'+content+'</p>'});
const state=effect=>timer(effect)?.pact;
const records=actor=>actor.effects.filter(effect=>state(effect)&&!timer(effect).expired&&!effect.disabled&&
  (timer(effect).endsAt===null||timer(effect).endsAt>(timer(effect).clock==='tagmar'?calendarNow(game):game.time.worldTime)));
const ordered=(actor,predicate)=>records(actor).filter(effect=>predicate(state(effect))).sort((a,b)=>state(a).started-state(b).started||a._stats.createdTime-b._stats.createdTime);
const bodyField=(actor,stat)=>stat+(actor.type==='NPC'?'_npc':'');
const actorPath=(actor,stat)=>['ef','eh'].includes(stat)?'system.'+bodyField(actor,stat)+'.max':'system.'+stat;
const embeddedSpell=doc=>doc?.type==='Magia'&&doc.pack&&String(doc.pack).startsWith(game.system.id+'.')&&
  /^(?:criando-fichas|magias|livro|terras|tagmar)/i.test(String(doc.pack).split('.').at(-1));

function originFolders(item){
  const names=String(item.flags?.tagmarSync?.acquisitionList??'').split('/');
  for(let folder=item.folder;folder;folder=folder.folder)names.push(folder.name);
  return names.map(normalize).filter(Boolean);
}

export async function validatePactResurrection(actor,kind,item){
  if(!['revive','martyr'].includes(kind))return;
  const soul=actor.getFlag(MODULE_ID,'pactSoul');
  if(!soul)return;
  if(soul.table)return soul;
  const uuid=item.flags?.core?.sourceId??item._stats?.compendiumSource;
  const original=uuid&&await fromUuid(uuid);
  if(![...originFolders(item),...(original?originFolders(original):[])].some(group=>group.includes('ancestra')))
    throw Error('Um Pacto das Almas permite o retorno somente por magia ancestral.');
  return soul;
}

export async function markPactResurrection(actor,soul){
  if(!soul)return;
  await actor.setFlag(MODULE_ID,'pactSoul',{...soul,angered:true});
  const users=game.users.filter(user=>user.isGM).map(user=>user.id);
  await ChatMessage.create({content:'<p>O retorno de '+esc(actor.name)+' enfureceu '+esc(soul.entity)+' permanentemente, conforme o Pacto das Almas.</p>',whisper:users});
}

export function pactTraining(item){
  if(item.type!=='Habilidade'||!item.actor)return {bonus:0,trained:false,step:0};
  const bonus=['comercio','jogatina'].includes(normalize(item.name))?Math.max(0,...records(item.actor).filter(e=>state(e).financial).map(e=>state(e).skill??1)):0;
  return {bonus:Number(item.system.nivel)>0?bonus:0,trained:bonus>0,step:knowledgeRolls.get(item.uuid)??0};
}

async function eligibleSpell(actor,uuid,fx){
  if(fx){
    const doc=await fromUuid(uuid);
    if(doc?.documentName!=='Item'||doc.type!=='Magia')throw Error('Informe o UUID de uma magia.');
    return doc;
  }
  if(!uuid?.startsWith('Compendium.'))throw Error('Use o UUID de uma magia comum ou perdida do compêndio.');
  const item=await fromUuid(uuid);
  const folders=item?originFolders(item):[];
  if(!embeddedSpell(item)||folders.some(folder=>folder.includes('ancestra'))||folders.length===0||
    actor.items.some(row=>row.type==='Magia'&&normalize(row.name)===normalize(item.name)))
    throw Error('Escolha uma magia nova, comum ou perdida, com origem cadastrada.');
  return item;
}

async function pactEntity(uuid,fx){
  const found=await fromUuid(uuid);
  const actor=found?.documentName==='Token'?found.actor:found;
  if(actor?.documentName!=='Actor')throw Error('Informe o UUID da ficha da entidade ou de seu token.');
  if(fx)return actor;
  const stage=Number(actor.system.estagio);
  const label=normalize([actor.name,actor.flags?.tagmarSync?.categoryCode,actor.flags?.tagmarSync?.category,
    actor.flags?.tagmarSync?.variantLabel].join(' '));
  if(!(/tipo (?:iv|v|vi|vii|viii|ix|x)(?:\b|$)/u.test(label)&&/demon|enviado|extra.planar/u.test(label))&&!(stage>=25))
    throw Error('A entidade deve ser extraplanar Tipo IV ou superior, ou uma criatura mística, monstro ou dragão de Estágio 25 ou superior.');
  return actor;
}

function details(benefit,promise,permanent){
  if(benefit===1)return permanent?'Um evento positivo por dia em caráter permanente.':
    'Sete eventos positivos, um por dia. A qualidade da oferenda orienta a mestragem.';
  if(benefit===2)return 'Favor solicitado: '+promise+'. A mestragem encerra após o cumprimento.';
  if(benefit===4)return 'Benefício de vaidade: '+promise+'. A mesa conduz o efeito e os jogos de azar.';
  if(benefit===6)return 'Conhecimento: '+promise+'. Use a ação Testar conhecimento em uma tarefa relacionada.';
  if(benefit===8)return 'Magia concedida no nível 5 enquanto o pacto durar.';
  return 'Imortalidade. A ficha deixa de envelhecer por idade. A mesa descreve o elo entre os planos.';
}

async function finishBenefit(actor,effect){
  const carried=state(effect).spell;
  if(carried&&actor.items.has(carried))await actor.items.get(carried).delete();
  if(actor.effects.has(effect.id))await effect.delete();
}

export async function resolvePact({item,c,source,record,sender,message,karma,pay,applyMarker}){
  if(!sender.isGM)throw Error('A mestragem negocia e confirma as condições de Pactos.');
  const actor=item.actor,level=c.reviewedLevel,action=c.pactAction,fx=c.pactFx;
  if(action==='knowledge'){
    const [subject,skillName]=String(record?.subject??'').split('|').map(field=>field.trim());
    const active=records(actor).find(effect=>state(effect).benefit===6&&normalize(state(effect).promise)===normalize(subject));
    const skill=actor.items.find(entry=>entry.type==='Habilidade'&&normalize(entry.name)===normalize(skillName));
    if(!active||!skill)throw Error('Informe um conhecimento ativo e uma habilidade da ficha no formato Conhecimento | Habilidade.');
    knowledgeRolls.set(skill.uuid,state(active).step??1);
    try{await skill.rollHabilidade();}finally{knowledgeRolls.delete(skill.uuid);}
    return format(message,esc(skill.name)+' testada como tarefa aperfeiçoada de '+esc(subject)+'.');
  }
  if(action==='release'){
    const effect=ordered(actor,row=>row.benefit===2&&!row.soul&&normalize(row.promise)===normalize(record?.subject))[0];
    if(!effect)throw Error('Informe o pedido exatamente como aparece no Pacto de Favor.');
    await finishBenefit(actor,effect);
    return format(message,'Favor encerrado. O custo permanente continua registrado.');
  }
  const [entityUuid,promise,offering]=String(record?.subject??'').split('|').map(field=>field.trim());
  const entity=await pactEntity(entityUuid,fx);
  if(entity.uuid===actor.uuid||!promise||!offering||!karma)throw Error('Informe entidade, pedido e oferenda, separados por |.');
  const balance=Number(actor.system.dinheiro?.mo),price=fx?.price??10*level;
  if(price&&(!Number.isFinite(balance)||balance<price))throw Error('São necessárias '+price+' moedas de ouro para este ritual.');
  if(action==='refuse'){
    await pay(actor,karma,price?{[gold]:balance-price}:{});
    return format(message,esc(entity.name)+' recusou o pedido. Foram gastos '+price+' M.O. e '+karma.spent+' de Karma.');
  }
  const soul=level===10;
  const benefit=soul?(c.pactBenefit??10):level;
  if(soul&&actor.getFlag(MODULE_ID,'pactSoul'))throw Error('A alma desta ficha já está ligada por um pacto.');
  const race=actor.items.find(entry=>entry.type==='Raca')?.name??actor.system.raca?.nome??actor.system.raca?.value??actor.system.raca;
  if(!fx&&soul&&benefit===10&&/elf[oa]/u.test(normalize(race)))
    throw Error('Elfos podem escolher outro benefício permanente do Pacto das Almas.');
  const spell=benefit===8?await eligibleSpell(actor,promise,fx):null;
  const current=ordered(actor,row=>!row.soul);
  const cost=fx?.cost??costs[level];
  const changes=Object.entries(cost).filter(([,amount])=>amount>0).map(([stat,amount])=>({key:actorPath(actor,stat),mode:2,value:String(-amount),priority:20}));
  for(const {key,value} of changes){
    const score=Number(foundry.utils.getProperty(actor,key));
    if(!Number.isFinite(score)||score+Number(value)<(key.endsWith('.max')?1:0))throw Error('A ficha não comporta o custo permanente deste pacto.');
  }
  const creation=message.id;
  const span=fx?fx.seconds:days[benefit]?(benefit===4?calendarMonthsSeconds(6):days[benefit]*day):0;
  const desc=(fx&&benefit===1?'A mesa decide os eventos de sorte.':fx&&benefit===8?'Magia '+spell.name+' no nível '+fx.level+'.':details(benefit,spell?.name??promise,soul))+(fx?' '+(c.effectNote??''):'');
  const mark={...(fx?{skill:fx.skill,step:fx.step}:{}),started:clock(),benefit,promise,entity:entity.name,offering,soul,financial:benefit===4&&normalize(promise)==='sorte financeira',
    ...(benefit===1?{nextLuck:clock()+(fx?.cycle??day),cycle:fx?.cycle??day,count:fx?.count??(soul?0:7),daysLogged:0}:{}),spell:null};
  let copy,penalty,effect;
  try{
    if(spell){
      const raw=spell.toObject();
      delete raw._id;delete raw.folder;delete raw._stats;
      const flags={...raw.flags,core:{...raw.flags?.core,sourceId:spell.uuid},[MODULE_ID]:{pactSpell:creation}};
      [copy]=await actor.createEmbeddedDocuments('Item',[{...raw,flags,effects:[],system:{...raw.system,nivel:fx?.level??5}}]);
      mark.spell=copy.id;
    }
    await applyMarker(actor,item,{markerKey:creation+'-benefit',reviewedLevel:level,effectName:'Pacto · '+benefits[benefit],
      effectNote:desc,pact:mark,
      ...(!soul&&span?{duration:span,unit:'seconds',longDuration:true}:
        {effectCondition:soul?'Permanente':benefit===2?'Até cumprir o favor':'Até a mesa encerrar'})},source.object,creation,message.whisper);
    effect=actor.effects.find(row=>timer(row)?.markerKey===creation+'-benefit');
    if(!effect)throw Error('O benefício não foi gravado na ficha.');
    if(changes.length){
      await applyMarker(actor,item,{markerKey:creation+'-cost',reviewedLevel:level,effectName:'Pacto · custo permanente',
        effectNote:'Sacrifício para '+entity.name+'.',effectCondition:'Permanente'},source.object,creation,message.whisper);
      penalty=actor.effects.find(row=>timer(row)?.markerKey===creation+'-cost');
      if(!penalty)throw Error('O custo permanente não foi gravado na ficha.');
      await penalty.update({changes});
    }
    const updates=price?{[gold]:balance-price}:{};
    if(soul)updates[path+'pactSoul']={entity:entity.name,uuid:entity.uuid,angered:false,...(fx?{table:true}:{})};
    for(const stat of ['ef','eh']){
      const field=bodyField(actor,stat),value=actor.system[field];
      if(cost[stat]&&value.value>value.max)updates['system.'+field+'.value']=value.max;
    }
    await pay(actor,karma,updates);
  }catch(error){
    for(const row of [effect,penalty])if(row&&actor.effects.has(row.id))await row.delete();
    if(copy&&actor.items.has(copy.id))await copy.delete();
    throw error;
  }
  const slots=fx?.slots??3;
  if(!soul&&slots>0)for(const old of current.slice(0,Math.max(0,current.length+1-slots)))await finishBenefit(actor,old);
  await format(message,'Pacto aceito por '+esc(entity.name)+'. '+esc(desc)+' Custo do ritual: '+price+' M.O. e '+karma.spent+' de Karma.');
}

export function registerPacts(enqueue,isGM){
  const cleanup=(effect)=>{if(state(effect)?.spell&&isGM())void enqueue(()=>finishBenefit(effect.parent,effect));};
  Hooks.on('deleteActiveEffect',cleanup);
  Hooks.on('updateActiveEffect',effect=>{if(timer(effect)?.expired)cleanup(effect);});
  Hooks.on('updateWorldTime',()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      const actors=new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
        .filter(Boolean).map(actor=>[actor.uuid,actor]));
      for(const actor of actors.values()){
        for(const effect of actor.effects){
          const row=state(effect);
          if(row?.benefit!==1||effect.disabled&&!timer(effect).expired)continue;
          const until=timer(effect).endsAt??Infinity,limit=row.count??(row.soul?0:7),period=row.cycle??day;
          const count=Math.max(0,Math.min(limit?limit-row.daysLogged:Infinity,1+Math.floor((Math.min(clock(),until)-row.nextLuck)/period)));
          if(!count)continue;
          const words=count===1?'Um evento favorável':'Eventos favoráveis pendentes ('+count+')';
          await ChatMessage.create({content:'<p>'+words+' de '+esc(actor.name)+' pelo Pacto de Sorte. A mestragem define as ocorrências.</p>',
            whisper:game.users.filter(user=>user.isGM).map(user=>user.id)});
          await effect.update({[path+'spellTimer.pact.daysLogged']:row.daysLogged+count,[path+'spellTimer.pact.nextLuck']:row.nextLuck+count*period});
        }
      }
    });
  });
}
