import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const growth='animalGrowth',pending='animalGrowthPending',path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const stamp=()=>calendarNow(game)??game.time.worldTime;
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=text=>foundry.utils.escapeHTML(String(text));
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const all=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.filter(token=>!token.actorLink).map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const isAlive=actor=>actor?.type==='NPC'&&actor.system.ef_npc?.value>0&&
  !actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead');
const unit=value=>Number(String(value??'').trim().replace(',','.').replace(/\s*(?:kg|m)$/iu,''));
const example=new Set(['acoes furtivas','corrida','escapar','examinar','natacao','seguir trilhas','sobrevivencia']);

export function animalBondActive(actor,owner){
  return actor.effects.some(effect=>{
    const t=timer(effect),now=t?.clock==='world'?game.time.worldTime:stamp();
    return !effect.disabled&&!t?.expired&&t?.animalBond?.owner===owner.uuid&&t.animalBond.family==='elo-animal'&&
      (!t.endsAt||t.endsAt>now);
  });
}

function parseGrowth(record,rule,prior,actor){
  const [originText,targetText,metresText,materials,...extra]=String(record.subject).split('|').map(fold);
  const origin=prior?.age??originText,destination=targetText,metres=Number(metresText);
  if(extra.length||!['moedas','coletados'].includes(materials))
    throw Error('Use idade atual | nova idade | metros adicionais | moedas ou coletados.');
  if(origin!==originText||!['filhote','jovem','adulto'].includes(origin))
    throw Error('Confira a idade atual do animal.');
  const legal=rule.level===1?origin==='filhote'&&destination==='jovem'||origin==='jovem'&&destination==='adulto':
    rule.level===3?origin==='filhote'&&destination==='adulto':
    destination==='adulto'&&(origin==='filhote'||origin==='adulto');
  if(!legal)throw Error('A progressão de idade não está disponível neste efeito.');
  if(rule.giant&&prior?.giant)throw Error('A caracterização Gigante já foi aplicada a este animal.');
  if(rule.giant&&(!Number.isSafeInteger(metres)||metres<1||metres>20||!unit(actor.system.altura)||!unit(actor.system.peso)))
    throw Error('Confira altura e peso da ficha e indique o aumento de altura em metros inteiros.');
  return {age:destination,metres:rule.giant?metres:0,collected:materials==='coletados'};
}

function alphaName(raw){
  const match=String(raw??'').trim().match(/^(.+?)\s*@\s*(\d+)$/u);
  if(!match||Number(match[2])<1||Number(match[2])>100)throw Error('Use “Nome@total” para cada habilidade e técnica Alfa.');
  return {name:fold(match[1]),rank:Number(match[2])};
}

async function alphaGrants(subject,actor,settings){
  const entries=(text,type)=>text.split(/[|\n]/).map(s=>s.trim()).filter(Boolean).map(s=>({...alphaName(s),type}));
  const names=settings?[...entries(settings.podSkills,'Habilidade'),...entries(settings.podArts,'Tecnica_Combate')]:String(subject??'').split('|').map(alphaName);
  if(!names.length&&settings)return [];
  if(!settings&&(names.length!==10||new Set(names.map(entry=>entry.name)).size!==10))
    throw Error('Escolha cinco habilidades e cinco técnicas distintas para Alfa, separadas por |.');
  const packs=game.packs.filter(pack=>pack.documentName==='Item'&&pack.collection.startsWith(game.system.id+'.'));
  const rows=[];
  for(const pack of packs){
    const index=await pack.getIndex();
    for(const row of index)if(['Habilidade','Tecnica_Combate'].includes(row.type)&&names.some(entry=>entry.name===fold(row.name)))
      rows.push({row,pack});
  }
  const results=[];
  for(const [i,name] of names.entries()){
    const type=name.type??(i<5?'Habilidade':'Tecnica_Combate');
    if(settings&&[...actor.items,...results].some(row=>row.type===type&&fold(row.name)===name.name))continue;
    const origin=rows.find(({row})=>row.type===type&&fold(row.name)===name.name);
    if(!origin)throw Error('Não encontrei a habilidade ou técnica '+name.name+' no compêndio.');
    if(actor.items.some(entry=>entry.type===type&&fold(entry.name)===name.name&&Number(entry.system.nivel)>0))
      throw Error('A caracterização Alfa concede capacidades novas. '+name.name+' já faz parte da ficha.');
    const item=await origin.pack.getDocument(origin.row._id);
    if(!settings&&type==='Habilidade'&&!example.has(name.name)&&!/manobra|subterfugio|geral/u.test(fold(item.system.tipo)))
      throw Error(item.name+' precisa pertencer a Manobra, Subterfúgio ou Geral.');
    const raw=item.toObject();
    for(const field of ['_id','folder','_stats','ownership','sort'])delete raw[field];
    raw.system.nivel=name.rank;
    if(type==='Habilidade')raw.system.total=name.rank;
    results.push(raw);
  }
  return results;
}

export async function growBoundAnimal({item,c,source,target,record,message,karma,pay,applyMarker}){
  const caster=item.actor,actor=target?.actor,rule=c.animalGrowth, prior=actor?.getFlag(MODULE_ID,growth);
  const fx=rule.edited?rule.settings:null;
  if(fx&&(!karma||!actor||actor.getFlag(MODULE_ID,pending)))throw Error('Confira o alvo, o Karma e se já há uma adaptação em andamento.');
  if(!fx&&(!karma||!isAlive(actor)||!animalBondActive(actor,caster)||actor.getFlag(MODULE_ID,pending)))
    throw Error('Marque um animal vivo com Elo Animal ativo, fora de outro casulo.');
  if(!fx&&rule.alpha&&prior?.alpha)throw Error('A caracterização Alfa já foi aplicada a este animal.');
  const form=fx?{age:record?.subject?.trim()||fx.podAge,metres:rule.giant&&!prior?.giant?fx.podHeight:0,collected:!fx.podPay}:parseGrowth(record,rule,prior,actor);
  const gold=form.collected?0:fx?fx.podGold:rule.level;
  const alpha=rule.alpha&&!prior?.alpha;
  const seconds=fx?rule.seconds:rule.days*86400;
  const period=fx?fx.duration+' '+({days:'dia(s)',hours:'h',minutes:'min',rounds:'rodada(s)',seconds:'s'})[fx.unit]:rule.days+' dia(s)';
  const hold=fx?fx.podHold:true;
  const keep=fx&&((rule.alpha&&prior?.alpha)||(rule.giant&&prior?.giant))?' Caracterizações anteriores preservadas sem duplicar bônus.':'';
  const coins=Number(caster.system.dinheiro?.mo)||0;
  if(coins<gold)throw Error('Ouro insuficiente para os materiais do casulo.');
  const skills=alpha?await alphaGrants(record?.trigger,actor,fx):[];
  const id=message.id;
  let marker;
  await message.update({[status]:'running'});
  try{
    await applyMarker(actor,item,{reviewedLevel:c.reviewedLevel,markerKey:id,effectName:'Desenvolvimento Sobrenatural · Casulo',
      effectCondition:'Durante a adaptação',blocksSpells:hold,blocksTraining:hold,blocksWeaponAttacks:hold,blocksMovement:hold,
      effectNote:'Adaptação em '+period+'. '+(fx?c.effectNote:'')+keep},
      target.object,id,message.whisper);
    marker=actor.effects.find(effect=>timer(effect)?.markerKey===id);
    if(!marker)throw Error('Não foi possível criar o casulo.');
    await actor.setFlag(MODULE_ID,pending,{id,marker:marker.id,ends:stamp()+seconds,form,alpha,skills,whisper:message.whisper,...(fx?{fx,scene:source.parent?.id}:{} )});
    await pay(caster,karma,gold?{'system.dinheiro.mo':coins-gold}:{});
  }catch(error){
    if(marker)await marker.delete();
    if(actor.getFlag(MODULE_ID,pending)?.id===id)await actor.unsetFlag(MODULE_ID,pending);
    throw error;
  }
  await message.update({[status]:'done',content:'<p>'+esc(actor.name)+' · Casulo ativo por '+esc(period)+
    '. A nova idade e as caracterizações serão aplicadas ao término.'+keep+'</p>'});
}

async function finish(actor,state,marker){
  const prior=actor.getFlag(MODULE_ID,growth)??{},m=state.form.metres;
  if(prior.last===state.id){
    await actor.unsetFlag(MODULE_ID,pending);
    await marker.delete();
    return;
  }
  const fx=state.fx,base=fx?actor._source.system:actor.system,ef=actor.type==='NPC'?'ef_npc':'ef',stats={};
  const add=(key,amount,string=false)=>{
    if(!amount)return;
    const value=unit(foundry.utils.getProperty(base,key)??0);
    if(!Number.isFinite(value))return;
    stats['system.'+key]=string?String(value+amount):value+amount;
  };
  if(m){
    add('altura',m,true);add('peso',(fx?.podWeight??60)*m);
    add('atributos.FOR',(fx?.podForce??1)*m);add('atributos.FIS',(fx?.podBody??1)*m);
    for(const key of ['value','max'])add(ef+'.'+key,(fx?.podEF??10)*m);
  }
  if(state.alpha)add('estagio',fx?.podRank??3);
  if(m&&(!fx||fx.podHit)){
    const baseDamage=item=>(fx?item._source:item).system.dano;
    const attacks=actor.items.filter(item=>item.type==='Combate'&&item.system.tipo!=='MAG'&&
      !item.flags?.tagmarSync?.healTarget&&(!fx||!item.flags?.tagmarSync?.healingMode)&&Number.isFinite(Number(baseDamage(item)?.d100))&&Number(baseDamage(item).d100)>0&&
      item.getFlag(MODULE_ID,'growthDamage')!==state.id);
    if(attacks.length)await actor.updateEmbeddedDocuments('Item',attacks.map(item=>({_id:item.id,
      [path+'growthDamage']:state.id,...Object.fromEntries(Object.entries(baseDamage(item))
        .filter(([key,value])=>/^d\d+$/.test(key)&&Number(value)>0).map(([key,value])=>
          ['system.dano.'+key,Number(value)+(fx?.podHit??8)*m*Number(key.slice(1))/100]))})));
  }
  const skills=fx?state.skills.filter(s=>!actor.items.some(i=>i.type===s.type&&fold(i.name)===fold(s.name))):state.skills;
  if(skills.length&&(fx||!actor.items.some(item=>item.getFlag(MODULE_ID,'growthSkill')===state.id)))
    await actor.createEmbeddedDocuments('Item',skills.map(item=>({...item,flags:{...item.flags,[MODULE_ID]:{growthSkill:state.id}}})));
  await actor.update({...stats,[path+growth]:{...prior,last:state.id,age:state.form.age,giant:prior.giant||m>0,alpha:prior.alpha||state.alpha},
    [path+'-='+pending]:null});
  await marker.delete();
  await ChatMessage.create({whisper:state.whisper,...(state.scene?{speaker:{scene:state.scene,actor:actor.id,alias:actor.name}}:{}),content:'<p>'+esc(actor.name)+' concluiu o desenvolvimento sobrenatural.</p>'});
}

export function registerAnimalGrowth(enqueue,isGM){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const actor of all().values()){
        const state=actor.getFlag(MODULE_ID,pending);
        if(!state)continue;
        const marker=actor.effects.get(state.marker);
        if(!marker||(state.fx?marker.disabled||timer(marker)?.expired:!isAlive(actor))){
          if(marker)await marker.delete();
          await actor.unsetFlag(MODULE_ID,pending);
          continue;
        }
        if(stamp()>=state.ends)await finish(actor,state,marker);
      }
    });
  };
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('canvasReady',sweep);
  Hooks.on('deleteActiveEffect',effect=>{if(effect.parent?.getFlag(MODULE_ID,pending)?.marker===effect.id)sweep();});
}
