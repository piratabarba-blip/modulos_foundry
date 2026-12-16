import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {attackResult} from './cast-rules.mjs';

const prefix='flags.'+MODULE_ID+'.';
const status=prefix+'castRequest.status';
const day=86400,round=15;
const flag='archeryPurification';
const clock=()=>calendarNow(game)??game.time.worldTime;
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value??''));
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const rites=effect=>timer(effect)?.combatRite;
const efKey=actor=>'system.'+(actor.type==='NPC'?'ef_npc':'ef')+'.value';
const ef=actor=>Number(foundry.utils.getProperty(actor,efKey(actor)));
const data=(effect,value)=>effect.update({[prefix+'spellTimer']:{...timer(effect),combatRite:value}},{diff:false,recursive:false});
const tell=(message,text)=>message.update({[status]:'done',content:'<p>'+esc(text)+'</p>'});
const bow=item=>item?.type==='Combate'&&/^arco\b/.test(fold(item.name));
const options=(actor,kind)=>actor?.effects.filter(effect=>{
  const info=timer(effect);
  if(rites(effect)?.kind!==kind||!info||effect.disabled||info.expired)return false;
  const stamp=info.clock==='world'?game.time.worldTime:calendarNow(game);
  return info.endsAt===null||stamp!==null&&stamp<info.endsAt;
})??[];
const field=record=>String(record?.subject??'').split('|').map(value=>value.trim());
const skillDiff={1:'vermelho',3:'azul',5:'azul',7:'vermelho',9:'laranja'};
const colors=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
const matchingItem=(actor,type,id)=>actor.items.filter(item=>item.type===type&&(item.id===id||fold(item.name)===fold(id)));
const pendingArchery=new Map();

function battle(scene,actor){
  return game.combats.find(fight=>fight.scene?.id===scene.id&&fight.started&&fight.combatants.some(member=>member.actor?.uuid===actor.uuid));
}
function stamp(scene,actor){
  const fight=battle(scene,actor);
  return fight?fight.id+'-'+fight.round:'tempo-'+Math.floor(clock()/round);
}
function distance(scene,a,b){
  const p=center(a),q=center(b),scale=scene.grid.size/scene.grid.distance;
  return p&&q&&scale>0?Math.hypot(p.x-q.x,p.y-q.y)/scale:Infinity;
}
function marker(actor,item,c,token,message,applyMarker){
  return applyMarker(actor,item,c,token.object,message.id,message.whisper);
}

async function archery({item,c,scene,source,record,karma,pay,applyMarker,message,sender}){
  const actor=item.actor,tier=c.reviewedLevel,action=c.combatRiteAction;
  const [name,minutes]=field(record);
  const fx=c.archeryFx;
  const gear=matchingItem(actor,'Combate',name).filter(entry=>fx?!entry.flags?.tagmarSync?.healTarget&&!entry.flags?.tagmarSync?.healingMode:bow(entry));
  if(gear.length!==1)throw Error('Informe o ataque da ficha pelo nome ou ID exato.');
  const [weapon]=gear,keys=actor.getFlag(MODULE_ID,flag)??{};
  const prior=keys[weapon.id];
  if(action==='purify'){
    if(!sender.isGM)throw Error('A mestragem confirma os 30 minutos de purificação do arco e das flechas no ambiente natural.');
    await actor.setFlag(MODULE_ID,flag,{...keys,[weapon.id]:{purified:clock(),away:null}});
    return tell(message,weapon.name+' e flechas purificados.');
  }
  if(action==='leave'||action==='return'){
    if(!prior)throw Error('O arco precisa ter sido purificado.');
    const next=action==='leave'?{...prior,away:prior.away??clock()}:
      prior.away!==null&&clock()-prior.away>7*day?{purified:null,away:null}:{...prior,away:null};
    await actor.setFlag(MODULE_ID,flag,{...keys,[weapon.id]:next});
    return tell(message,next.purified===null?'Purifique novamente o arco e as flechas.':'Condição de ambiente registrada.');
  }
  const reminder = !prior || prior.purified === null || prior.away !== null && clock()-prior.away > 7*day
    ? ' Lembrete da mesa · Confira a purificação do arco e das flechas e a ligação com o ambiente natural.' : '';
  if(!karma)throw Error('Confira o Karma de Arqueirismo.');
  const combat=battle(scene,actor),quiet=action==='aim',preparation=Number(minutes||0);
  if(!fx&&quiet&&(combat||!Number.isInteger(preparation)||preparation<1))throw Error('Confirme a concentração em rodadas fora de combate.');
  if(!fx&&!quiet&&tier===1)throw Error('Arqueirismo 1 exige concentração fora de combate.');
  const duration=quiet?Math.max(1,c.combatRiteRounds??1):c.combatRiteRounds;
  await pay(actor,karma);
  await marker(actor,item,{reviewedLevel:tier,markerKey:'archery-'+weapon.id,duration,unit:'rounds',
    effectName:'Arqueirismo '+tier+' · '+weapon.name,effectNote:'A modalidade é escolhida após o ataque. Os efeitos de cada nível não se acumulam.',
    combatRite:{kind:'archery',tier,weapon:weapon.uuid,quiet,preparation,...(fx?{fx}:{})}},source,message,applyMarker);
  return tell(message,'Arqueirismo disponível com '+weapon.name+'. '+(fx?fx.note:reminder));
}

function archeryChoices(effect,scene,actor,result){
  const state=rites(effect),turn=stamp(scene,actor);
  if(state.last===turn)return [];
  const list=[];
  if(state.fx){
    const fx=state.fx;
    if(state.quiet){
      if(fx.hit&&['verde','branco'].includes(result.color))list.push([1,'Transformar erro em Amarelo']);
      if(fx.surprise)list.push([3,'Surpresa parcial']);
    }else{
      const hit=result.percent>=25||result.color==='cinza';
      if(hit&&fx.disarm)list.push([3,'Desarmar se atingir EF ou causar '+fx.min+'% de EH']);
      if(hit&&fx.lodge)list.push([5,'Encravar ao atingir EF · '+fx.bleed+' EF por rodada']);
      if(fx.extra)list.push([7,'Preparar segundo tiro com redução de '+fx.loss+'%']);
      if(fx.critical&&result.color==='cinza')list.push([9,'Dano crítico ×'+fx.factor+(fx.drop?' sem efeitos especiais':'')]);
    }
    return list;
  }
  if(state.quiet&&!battle(scene,actor)){
    if(state.preparation>=1&&['verde','branco'].includes(result.color))list.push([1,'Transformar erro em Amarelo']);
    if(state.tier>=3&&state.preparation>=2)list.push([3,'Surpresa parcial']);
    return list;
  }
  if(!battle(scene,actor))return list;
  if(state.tier>=3&&(result.percent>=25||result.color==='cinza'))list.push([3,'Desarmar se atingir EF ou causar 100% de EH']);
  if(state.tier>=5&&(result.percent>=25||result.color==='cinza'))list.push([5,'Encravar flecha se atingir EF']);
  if(state.tier>=7)list.push([7,'Preparar segundo tiro com 25% a menos de dano']);
  if(state.tier>=9&&result.color==='cinza')list.push([9,'Dobrar dano do crítico sem seus efeitos especiais']);
  return list;
}

export function hasCombatRiteAttack(weapon){
  if(weapon?.type!=='Combate')return false;
  const actor=weapon.actor;
  if(weapon.flags?.tagmarSync?.healTarget||weapon.flags?.tagmarSync?.healingMode)return false;
  return Boolean(options(actor,'archery').some(effect=>(rites(effect).fx||bow(weapon))&&rites(effect).weapon===weapon.uuid)||options(actor,'feat').length);
}

export async function chooseCombatRiteAttack(item,scene,target,result,message){
  const effect=options(item.actor,'archery').find(effect=>(rites(effect).fx||bow(item))&&rites(effect).weapon===item.uuid);
  if(!effect)return {};
  const state=rites(effect),turn=stamp(scene,item.actor);
  if(state.extra===turn){
    await data(effect,{...state,extra:null});
    return {archery:7,damageFactor:state.fx?(100-state.fx.loss)/100:0.75,fx:state.fx};
  }
  const list=archeryChoices(effect,scene,item.actor,result);
  if(!list.length)return {};
  const owners=game.users.filter(user=>user.active&&(user.isGM||item.actor.testUserPermission(user,'OWNER'))).map(user=>user.id);
  const choices=[[0,'Manter o resultado'],...list];
  const ticket=foundry.utils.randomID();
  const selection=new Promise(resolve=>pendingArchery.set(ticket,{resolve,item:item.uuid,choices:new Set(choices.map(([key])=>key))}));
  let timeout;
  let choice;
  try{
    await ChatMessage.create({whisper:owners,content:'<p>'+esc(item.name)+' contra '+esc(target.name)+' rolou '+esc(result.color)+
      '. Escolha o efeito desta rodada.</p>'+choices.map(([value,name])=>'<button type="button" data-archery-ticket="'+ticket+
        '" data-archery-choice="'+value+'">'+esc(name)+'</button>').join('')});
    choice=await Promise.race([selection,new Promise(resolve=>{timeout=setTimeout(()=>resolve(0),60000);})]);
  }finally{pendingArchery.delete(ticket);clearTimeout(timeout);}
  if(!choice)return {};
  if(state.quiet)await effect.delete();
  else await data(effect,{...state,last:turn,extra:choice===7?turn:null});
  return {archery:choice,fx:state.fx,forcedHit:state.quiet&&state.fx?.hit!==false&&[1,3].includes(choice)&&['verde','branco'].includes(result.color),
    partialSurprise:state.quiet&&choice===3,criticalFactor:choice===9?(state.fx?.factor??2):1};
}

async function legend({item,c,scene,source,record,karma,pay,applyMarker,message}){
  const actor=item.actor,tier=c.reviewedLevel,[ability,technique,previous]=field(record);
  const fx=c.featFx;
  if(fx?.featSkill==='manual'){
    if(!karma)throw Error('Confira o Karma da Proeza Lendária.');
    await pay(actor,karma);
    return prepareFeat({actor,item,tier,fx,source,message,applyMarker});
  }
  const skills=matchingItem(actor,'Habilidade',ability),techniques=matchingItem(actor,'Tecnica_Combate',technique);
  if(fx&&skills.length!==1)throw Error('Escolha uma habilidade da ficha pelo nome ou ID. Para resolver em mesa, use a opção manual no FX.');
  if(!fx&&(skills.length!==1||techniques.length!==1||Number(techniques[0].system.nivel)<1))
    throw Error('Informe a Habilidade física e a Técnica de Combate treinada, separadas por |.');
  const skill=skills[0],attribute=skill.system.ajuste?.atributo;
  if(!fx&&!['FIS','FOR','AGI'].includes(attribute))throw Error('A Habilidade precisa usar Físico, Força ou Agilidade.');
  if(!karma)throw Error('Confira o Karma da Proeza Lendária.');
  const start=stamp(scene,actor);
  const modifiers=game.modules.get(MODULE_ID).api?.providentialTraining?.(skill)??{};
  const natural=Number(skill.system.nivel)>0?Number(skill.system.total)||Number(skill.system.nivel)+(Number(actor.system.atributos?.[attribute])||0):-7;
  const column=Math.max(-7,natural+(natural>-7?(Number(actor.system.bonus_habil)||0)+(modifiers.bonus??0):0));
  const roll=await new Roll('1d20').evaluate(),result=attackResult(game.tagmar.tabela_resol,column,roll.total,0);
  const color=game.modules.get(MODULE_ID).api?.providentialColor?.(skill,result.color)??result.color;
  const success=colors.indexOf(color)>=colors.indexOf(fx?.featSkill??skillDiff[tier]);
  const defaultTier=tier===9?7:tier,alternative=Number(previous);
  if(!fx&&previous&&(![1,3,5].includes(alternative)||alternative!==defaultTier-2))
    throw Error('Escolha o efeito anterior imediato para repeti-lo duas vezes, ou deixe este campo vazio.');
  await pay(actor,karma);
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),whisper:message.whisper,
    flavor:'<p>'+esc(skill.name)+' · coluna '+column+' · '+esc(color)+' · '+(success?'Passou.':'Falhou.')+'</p>'});
  if(fx){
    if(success)return prepareFeat({actor,item,tier,fx,technique,source,message,applyMarker});
    if(fx.featBlock)await marker(actor,item,{reviewedLevel:tier,markerKey:'proeza-failure',duration:fx.featTime,unit:'rounds',
      effectName:'Proeza Lendária · falha',effectNote:'Apenas defesa.',blocksWeaponAttacks:true,blocksSpells:true,blocksTraining:true},source,message,applyMarker);
    return tell(message,'Falha na Proeza Lendária. '+(fx.featBlock?'Apenas defesa por '+fx.featTime+' rodada(s).':'A mesa resolve as consequências.'));
  }
  if(!success){
    await marker(actor,item,{reviewedLevel:tier,markerKey:'proeza-failure',duration:1,unit:'rounds',
      effectName:'Proeza Lendária · falha',effectNote:'Até a próxima rodada, apenas se defende.',
      blocksWeaponAttacks:true,blocksSpells:true,blocksTraining:true},source,message,applyMarker);
    return tell(message,'A Proeza Lendária falhou. O evocador pode apenas se defender nesta rodada.');
  }
  await marker(actor,item,{reviewedLevel:tier,markerKey:'legendary-feat',duration:1,unit:'rounds',
    effectName:'Proeza Lendária '+tier,effectNote:'Combine '+techniques[0].name+' com o ataque desta rodada.',
    combatRite:{kind:'feat',tier,deliver:previous?alternative:defaultTier,repeats:previous?2:1,start,technique:techniques[0].uuid,source:source.uuid}},source,message,applyMarker);
  return tell(message,'Proeza preparada com '+techniques[0].name+'. Faça o ataque nesta rodada.');
}

function defenseMode(actor,scene){
  return options(actor,'aegis').find(effect=>rites(effect).block===stamp(scene,actor));
}
export function aegisGuarding(target,scene){
  if(!target?.actor||!scene)return false;
  return scene.tokens.some(token=>token.actor&&rites(defenseMode(token.actor,scene))?.protected===target.actor.uuid);
}
export function assertAegisUse(item,scene){
  if(!scene||!item.actor||!['Combate','Magia','Tecnica_Combate'].includes(item.type)||!defenseMode(item.actor,scene))return;
  if(fold(item.name)==='egide')return;
  if(item.type==='Tecnica_Combate'&&['aparar','esquiva','combate com escudo'].includes(fold(item.name)))return;
  throw Error('A declaração de bloqueio com Égide impede ataques e magia nesta rodada.');
}

function shieldDamage(item,kind,created,settings){
  const attr=created?'AUR':'FOR';
  return (settings?.[['','light','medium','heavy'][kind]]??[0,8,12,16][kind])+(Number(item.actor.system.atributos?.[attr])||0);
}

async function aegis({item,c,source,scene,targetIds,record,karma,pay,applyMarker,message,attackToChat}){
  const actor=item.actor,tier=c.reviewedLevel,action=c.combatRiteAction,[selection]=field(record);
  const effect=options(actor,'aegis')[0],state=effect&&rites(effect);
  if(action==='create'||action==='enchant'){
    if(state?.block===stamp(scene,actor))throw Error('Evocar Égide conta como magia e não pode ocorrer durante a rodada de bloqueio.');
    const kind=Number(selection),created=action==='create';
    const [type,id]=field(record);
    if(!karma||![1,2,3].includes(kind)||tier<2*kind-1)
      throw Error('Informe 1 para leve, 2 para médio ou 3 para pesado, respeitando o nível da Égide.');
    const shield=created?null:actor.items.find(row=>['Defesa','Pertence'].includes(row.type)&&fold(row.name).includes('escudo')&&
      (row.id===id||fold(row.name)===fold(id)));
    if(!created&&!shield)throw Error('Informe o peso e o ID ou nome do escudo que está na ficha, separados por |.');
    await pay(actor,karma);
    if(effect)await effect.delete();
    const cfg=c.aegisConfig,duration=cfg?.duration??(created?15:12),unit=cfg?.unit??(created?'rounds':'hours');
    await marker(actor,item,{reviewedLevel:tier,markerKey:'aegis',duration,unit,
      effectName:'Égide · '+(shield?.name??'escudo de aura'),effectNote:'Escudo mágico. Declare o bloqueio no começo da rodada.',
      combatRite:{kind:'aegis',tier,damage:shieldDamage(item,kind,created,cfg),...(cfg?{cfg}:{}),item:shield?.id??null,source:source.uuid,spell:item.uuid,
        force:Number(item.system.total?.valor)||Number(item.system.nivel)+(Number(actor.system.atributos?.AUR)||0)}},
    source,message,applyMarker);
    return tell(message,'Égide '+type+' disponível por '+duration+' '+({seconds:'segundos',rounds:'rodadas',minutes:'minutos',hours:'horas',days:'dias',weeks:'semanas'}[unit]??unit)+'.');
  }
  if(!state||state.tier!==tier||state.item&&!actor.items.has(state.item))throw Error('Evoque a Égide deste nível com um escudo disponível.');
  const turn=stamp(scene,actor);
  if(action==='end'){
    await effect.delete();
    return tell(message,'Égide encerrada.');
  }
  const target=scene.tokens.get(targetIds[0]);
  if(action==='block'||action==='blockAlly'){
    if(state.attacked===turn)throw Error('Declare a defesa antes de realizar ações ofensivas.');
    if(state.block===turn)throw Error('A Égide já tem uma declaração de bloqueio nesta rodada.');
    const range=state.cfg?.ally??(tier===9?2:tier===7?1:0);
    if(action==='blockAlly'&&(!target?.actor||range===0||distance(scene,source,target)>range+0.001))
      throw Error('Marque um aliado dentro do alcance de '+range+' m.');
    await data(effect,{...state,block:turn,protected:action==='block'?actor.uuid:target.actor.uuid,counters:[],counterCount:0});
    return tell(message,'Bloqueio preparado nesta rodada.');
  }
  const reach=state.cfg?.reach??2;
  if(!target?.actor||distance(scene,source,target)>reach+0.001)throw Error('Marque um alvo no alcance de '+reach+' m.');
  if(action==='counter'){
    const remaining=state.counters??[],use=remaining.indexOf(target.uuid);
    if(state.block!==turn||use===-1)throw Error('Bloqueie completamente um ataque desse alvo primeiro.');
    await data(effect,{...state,counters:remaining.filter((_,index)=>index!==use)});
  }else{
    if(state.block===turn||state.attacked===turn)throw Error('O escudo admite um ataque adicional e somente fora da declaração de bloqueio.');
    await data(effect,{...state,attacked:turn});
  }
  const roll=await new Roll('1d20').evaluate(),result={...attackResult(game.tagmar.tabela_resol,state.force,roll.total,state.damage),total:state.force};
  const applied=!result.critical&&result.damage>0;
  if(applied)await target.actor._aplicarDano({valor:result.damage,isCura:false,curaTipo:null,isCritico:false},target.object);
  await attackToChat(item,target.object,roll,result,{whisper:message.whisper,damageApplied:applied,criticalDamageBase:state.damage,useNativeCard:false});
  return tell(message,'Ataque com a Égide resolvido contra '+target.name+'.');
}

export async function resolveCombatRite(ctx){
  if(ctx.c.combatRite==='archery')return archery(ctx);
  if(ctx.c.combatRite==='feat')return legend(ctx);
  return aegis(ctx);
}

async function prepareFeat({actor,item,tier,fx,technique,source,message,applyMarker}){
  const text='Próximo ataque'+(technique?' com '+technique:'')+' em até '+fx.featTime+' rodada(s). Mínimo de '+fx.featMin+'%. '+
    (fx.times>1?'A mesa distribui '+fx.times+' aplicações do efeito. ':'')+fx.note;
  await marker(actor,item,{reviewedLevel:tier,markerKey:'legendary-feat',duration:fx.featTime,unit:'rounds',
    effectName:'Proeza Lendária '+tier,effectNote:text,combatRite:{kind:'feat',tier,fx,source:source.uuid}},source,message,applyMarker);
  return tell(message,text);
}

function featOnAttack(item,scene){
  return item.type==='Combate'&&options(item.actor,'feat').find(effect=>rites(effect).fx||rites(effect).start===stamp(scene,item.actor));
}

export function adjustCombatRiteResult(item,result,decision){
  const weapon=item.system.dano??{};
  if(decision.forcedHit)Object.assign(result,{color:'amarelo',percent:25,critical:false,damage:Number(weapon.d25)||0});
  if(!result.critical&&Number.isFinite(decision.damageFactor))result.damage=Math.ceil(result.damage*decision.damageFactor);
}

async function resolveLegendaryHit({item,token,result,source,scene,message,applyMarker}){
  const feat=featOnAttack(item,scene);
  if(!feat)return;
  const state=rites(feat),spell=await fromUuid(timer(feat).source);
  if(!result.critical||result.color==='verde')await feat.delete();
  if(!spell||!(result.percent>=(state.fx?.featMin??25)))return;
  if(item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return;
  const subject=token.actor,level=state.deliver;
  const choose=state.repeats===2?' O efeito anterior pode ser aplicado duas vezes se couber, inclusive entre adversários adjacentes.':'';
  const effect=async(name,c)=>marker(subject,spell,{effectName:'Proeza Lendária · '+name,reviewedLevel:state.tier,...c},token,message,applyMarker);
  if(state.fx){
    const fx=state.fx;
    const more=fx.times>1?' A mesa distribui as demais aplicações ('+fx.times+' no total).':'';
    const apply=(label,key,params)=>effect(label,{markerKey:'legendary-'+key+'-'+message.id,...params,effectNote:params.effectNote+more});
    if(fx.featDisarm)await apply('desarmado','disarm',{effectCondition:'Até recuperar o objeto',effectNote:'A mesa indica o objeto derrubado.'});
    if(fx.featFall)await apply('derrubado','prone',{effectCondition:'Até se levantar',conditionStatus:'prone',effectNote:'A mesa posiciona a queda a '+fx.featPush+' m.'});
    if(fx.featLeg){
      await apply('perna ferida','leg',{duration:fx.featLegDays,unit:'days',effectNote:'VB reduzida para '+fx.featVB+'%.'});
      const created=subject.effects.find(row=>timer(row)?.markerKey==='legendary-leg-'+message.id);
      if(created)await created.update({changes:[...created.changes,...['system.vb','system.v_base'].filter(key=>Number.isFinite(foundry.utils.getProperty(subject,key)))
        .map(key=>({key,mode:1,value:String(fx.featVB/100),priority:30}))]});
    }
    if(fx.featStop)await apply('incapacitado','disable',{conditionStatus:'stun',duration:fx.featTurns,unit:'rounds',
      blocksTraining:true,blocksMovement:true,blocksSpells:true,blocksWeaponAttacks:true,effectNote:'Pode falar ou se defender com EH.'});
    if(fx.featArm)await apply('braço ferido','arm',{duration:fx.featArmDays,unit:'days',
      combatRite:{kind:'injuredArm',penalty:fx.featPenalty},effectNote:'A mesa aplica −'+fx.featPenalty+' nas ações que usem o braço indicado.'});
    return;
  }
  if(level===1)return effect('desarmado',{markerKey:'legendary-disarm-'+message.id,
    effectCondition:'Até recuperar o objeto',effectNote:'Derrubou arma ou objeto empunhado. A mesa identifica o objeto e resolve a recuperação.'+choose});
  if(level===3||level===5){
    await effect('derrubado',{markerKey:'legendary-prone-'+message.id,conditionStatus:'prone',
      effectCondition:'Até se levantar',effectNote:'Derrubado a 1,5 m da posição anterior. A mesa confirma a casa de destino.'+choose});
    if(level===5){
      const factor=await effect('perna ferida',{markerKey:'legendary-leg-'+message.id,duration:1,unit:'days',
        effectNote:'A VB cai para um quarto durante um dia.'+choose});
      const created=subject.effects.find(row=>timer(row)?.markerKey==='legendary-leg-'+message.id);
      if(factor&&created)await created.update({changes:[...created.changes,...['system.vb','system.v_base'].filter(key=>Number.isFinite(foundry.utils.getProperty(subject,key)))
        .map(key=>({key,mode:1,value:'0.25',priority:30}))]});
    }
    return;
  }
  await effect('incapacitado',{markerKey:'legendary-disable-'+message.id,conditionStatus:'stun',
    duration:1,unit:'rounds',blocksTraining:true,blocksMovement:true,blocksSpells:true,blocksWeaponAttacks:true,
    effectNote:'Por uma rodada, pode apenas falar ou se defender com EH.'});
  await effect('braço ferido',{markerKey:'legendary-arm-'+message.id,duration:1,unit:'days',
    effectNote:'−4 em ações que usem o braço ferido. A mesa indica qual braço.',
    combatRite:{kind:'injuredArm',penalty:4}});
}

export async function combatRiteAfterHit({item,token,result,source,scene,message,applyMarker,decision,beforeEF}){
  await resolveLegendaryHit({item,token,result,source,scene,message,applyMarker});
  if(!decision?.archery||(!decision.fx&&!bow(item))||result.critical)return;
  const physical=ef(token.actor)<beforeEF;
  if(decision.archery===3&&!decision.partialSurprise&&(physical||result.percent>=(decision.fx?.min??100)))await marker(token.actor,item,{
    effectName:'Arqueirismo · desarme',reviewedLevel:3,markerKey:'archery-disarm-'+message.id,
    effectCondition:'Até recolher o objeto',effectNote:'Derrube o objeto de uma mão escolhida. A mestragem confirma o que a mão estava segurando.'
  },token,message,applyMarker);
  if(decision.partialSurprise)await ChatMessage.create({whisper:message.whisper,
    content:'<p>Tiro de surpresa parcial. Pode usar Ataque Oportuno conforme a técnica.</p>'});
  if(decision.archery===5&&physical){
    const penalty=decision.fx?.penalty??2,loss=decision.fx?.bleed??1;
    const data={kind:'lodgedArrow',started:clock(),done:0,whisper:message.whisper,penalty,loss,full:decision.fx?.full??false};
    await marker(token.actor,item,{effectName:'Arqueirismo · flecha encravada',reviewedLevel:5,markerKey:'archery-arrow-'+message.id,
      effectCondition:'Até gastar uma ação para retirar a flecha',effectNote:'−'+penalty+(data.full?' em combate e habilidades':' em ações com movimentação')+' e perda de '+loss+' EF por rodada.',
      ...(data.full?{combatModifier:-penalty,skillModifier:-penalty}:{}),
      combatRite:data},token,message,applyMarker);
    const effect=options(token.actor,'lodgedArrow').find(effect=>timer(effect).markerKey==='archery-arrow-'+message.id);
    if(effect)await ChatMessage.create({whisper:game.users.filter(user=>user.isGM||token.actor.testUserPermission(user,'OWNER')).map(user=>user.id),
      content:'<p>Flecha encravada em '+esc(token.name)+'. Gastar uma ação para retirar.</p><button type="button" data-extract-arrow="'+
        esc(effect.uuid)+'">Retirar flecha</button>'});
  }
}

export function ritualCriticalMetadata(item,scene,result,decision,message,caster,target){
  if(result.color!=='cinza')return null;
  const feat=featOnAttack(item,scene);
  if(!feat&&!decision?.archery&&!aegisGuarding(target,scene))return null;
  const weapon=item.type==='Combate'?Object.fromEntries([25,50,75,100].map(percent=>[percent,Number(item.system.dano?.['d'+percent])||0])):null;
  return {feat:feat?.uuid??null,damageFactor:decision?.criticalFactor??decision?.damageFactor??1,
    discardSpecial:decision?.archery===9&&decision.fx?.drop!==false,...(decision?.fx?{fx:decision.fx}:{}),archery:decision?.archery??0,source:caster?.uuid??null,
    item:item.uuid,weapon,cast:message.id};
}

export async function applyRiteCritical({item,token,result,source,scene,message,applyMarker,metadata,beforeEF}){
  if(!metadata||!item||!source)return;
  await combatRiteAfterHit({item,token,result,source,scene,message,applyMarker,decision:{archery:metadata.archery,fx:metadata.fx},beforeEF});
}

export function lodgedArrowPenalty(item){
  const moving=/^(?:acrobacias|corrida|escalar superficies|escapar|natacao|montar animais|seguir trilhas)$/u;
  return item.type==='Habilidade'&&moving.test(fold(item.name))?-Math.max(0,...options(item.actor,'lodgedArrow').map(e=>rites(e).full?0:rites(e).penalty??2)):0;
}

export function registerCombatRites(enqueue,isGM){
  Hooks.on('createChatMessage',message=>{
    const choice=message.getFlag(MODULE_ID,'combatRiteAnswer');
    if(!isGM()||!choice)return;
    const sender=message.author;
    if(choice.ticket){
      const pending=pendingArchery.get(choice.ticket);
      if(!pending?.choices.has(choice.choice))return;
      void (async()=>{
        const item=await fromUuid(pending.item);
        if(sender?.isGM||item?.actor.testUserPermission(sender,'OWNER'))pending.resolve(choice.choice);
      })();
    }else if(choice.arrow){
      void enqueue(async()=>{
        const arrow=await fromUuid(choice.arrow);
        if(rites(arrow)?.kind==='lodgedArrow'&&(sender?.isGM||arrow.parent.testUserPermission(sender,'OWNER')))await arrow.delete();
      });
    }
  });
  Hooks.on('renderChatMessageHTML',(_message,html)=>{
    const root=html instanceof HTMLElement?html:html?.[0];
    for(const button of root?.querySelectorAll('[data-archery-ticket],[data-extract-arrow]')??[]){
      button.addEventListener('click',async()=>{
        button.disabled=true;
        const answer=button.hasAttribute('data-extract-arrow')?{arrow:button.dataset.extractArrow}:
          {ticket:button.dataset.archeryTicket,choice:Number(button.dataset.archeryChoice)};
        try{await ChatMessage.create({whisper:game.users.filter(user=>user.isGM).map(user=>user.id),content:'<p>Escolha de ataque registrada.</p>',
          flags:{[MODULE_ID]:{combatRiteAnswer:answer}}});}catch(error){button.disabled=false;ui.notifications.error(error.message);}
      });
    }
  });
  const sweep=()=>{if(isGM())void enqueue(async()=>{
    const actors=new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
      .filter(Boolean).map(actor=>[actor.uuid,actor])).values();
    for(const actor of actors)for(const effect of options(actor,'lodgedArrow')){
      const state=rites(effect),total=Math.floor((clock()-state.started)/round),due=total-state.done;
      if(due<=0||ef(actor)<=-16)continue;
      await actor.update({[efKey(actor)]:Math.max(-16,ef(actor)-due*(state.loss??1))});
      await data(effect,{...state,done:total});
    }
  });};
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('updateCombat',sweep);
}

export async function blockWithAegis({scene,source,target,damage,message}){
  if(damage<=0)return damage;
  for(const guard of scene.tokens){
    const actor=guard.actor,effect=actor&&defenseMode(actor,scene),state=effect&&rites(effect);
    if(!state||state.protected!==target.actor.uuid||actor.uuid===source.actor.uuid||state.item&&!actor.items.has(state.item))continue;
    const limit=state.cfg?.ally??(state.tier===9?2:state.tier===7?1:0);
    if(actor.uuid!==target.actor.uuid&&distance(scene,guard,target)>limit+0.001)continue;
    const roll=await new Roll('1d20').evaluate(),result=attackResult(game.tagmar.tabela_resol,state.force,roll.total,state.damage);
    const blocked=Math.min(damage,(state.cfg?.factor??2)*result.damage);
    if(blocked===damage&&distance(scene,guard,source)<=(state.cfg?.reach??2)+0.001){
      const used=state.counterCount??0,limit=Math.max(0,Number(actor.system.atributos?.AUR)||0);
      if(used<limit)await data(effect,{...state,counterCount:used+1,counters:[...(state.counters??[]),source.uuid]});
    }
    await roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),whisper:message.whisper,
      flavor:'<p>Égide de '+esc(actor.name)+' bloqueou '+blocked+' de '+damage+' pontos de dano.</p>'});
    return damage-blocked;
  }
  return damage;
}
