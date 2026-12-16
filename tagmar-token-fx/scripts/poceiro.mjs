import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {blocksProvidentialKarma} from './providential.mjs';
import {blocksSleepRecovery} from './sleep-rules.mjs';

const day=86400,cycle=7*day;
const path='flags.'+MODULE_ID+'.spellTimer';
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const stateFor=actor=>actor.getFlag(MODULE_ID,'youthDose');
const currentTime=()=>game.time.worldTime;
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const fields=(actor,name)=>name+(actor.type==='NPC'?'_npc':'');
const phys=['FOR','FIS','AGI'];
const applyConfig=(level,name,duration,unit,note)=>({effectName:name,reviewedLevel:level,duration,unit,effectNote:note});
const effects=(actor,key)=>actor.effects.filter(effect=>timer(effect)?.useKey===key);
const running=effect=>{
  const state=timer(effect),now=state?.clock==='world'?currentTime():calendarNow(game);
  return !effect.disabled&&!effect.isSuppressed&&!state?.expired&&
    (!Number.isFinite(state?.endsAt)||!Number.isFinite(now)||state.endsAt>now);
};
const remove=async(actor,list)=>{
  if(list.length)await actor.deleteEmbeddedDocuments('ActiveEffect',list.map(effect=>effect.id));
};
const describe=actor=>actor.getFlag(MODULE_ID,'bodyClassification')??{};
const eligibleMeals=actor=>!['MV','CC','EL','DV','CDV','DE','DI'].includes(actor.flags?.tagmarSync?.categoryCode)&&
  !['artificial','morto-vivo','elemental','infernal','divina','celestial'].includes(fold(describe(actor).kind));

export const nourishment=effect=>['meal','youth'].includes(effect?.kind);

export async function prepareNourishment(item,batch,record,sender){
  const recipe=batch.effects.find(nourishment);
  if(!recipe)return {};
  if(recipe.kind==='youth'&&recipe.youth){
    if(!recipe.youth.autoGold||!batch.cost)return {};
    const gold=item.actor.system.dinheiro?.mo;
    if(!Number.isFinite(gold)||gold<batch.cost)throw Error('Confira o ouro na ficha ou desative o desconto automático no FX.');
    return {'system.dinheiro.mo':gold-batch.cost};
  }
  const subject=record?.subject?.trim();
  if(!subject)throw Error('Nome ou destinatário do preparo não informado.');
  if(recipe.kind==='meal'){
    batch.cost=Math.ceil(batch.quantity/2);
    batch.effects=batch.effects.map(effect=>effect===recipe?{...effect,mealId:foundry.utils.randomID(),food:subject}:effect);
  }else{
    const person=subject.startsWith('Actor.')||subject.startsWith('Scene.')?await fromUuid(subject):null;
    if(!person||person.documentName!=='Actor'||!sender.isGM&&!person.testUserPermission(sender,'OBSERVER'))
      throw Error('Informe o UUID da ficha que forneceu as gotas de sangue.');
    batch.effects=batch.effects.map(effect=>effect===recipe?{...effect,recipient:person.uuid}:effect);
  }
  const currency=recipe.kind==='meal'?'mp':'mo',value=item.actor.system.dinheiro?.[currency];
  if(!Number.isFinite(value)||value<batch.cost)throw Error('Confira o saldo para o preparo de '+batch.cost+' '+batch.currency+'.');
  return {['system.dinheiro.'+currency]:value-batch.cost};
}

async function resistance(actor,force,type,whisper){
  const outcome=await spellResistance(actor,force,type,{whisper});
  if(typeof outcome?.success!=='boolean')throw Error('Não foi possível conferir a resistência de '+actor.name+'.');
  return outcome.success;
}

export async function acceptsNourishment({effect,target,request,fa,level,message}){
  const actor=target.actor,ef=actor.system[fields(actor,'ef')]?.value;
  if(!Number.isFinite(ef)||ef<=-16||actor.statuses.has('dead'))throw Error('O preparo exige uma criatura viva.');
  if(effect.kind==='meal'){
    if(!eligibleMeals(actor))throw Error('Esta criatura é imune ao Manjar de Lena.');
    const recent=effects(actor,'manjar-'+effect.mealId).find(running),added=timer(recent)?.meal?.count??0;
    const capacity=Math.max(1,Math.trunc(Number(actor.system.atributos?.FIS)||0)*2);
    if(added>=capacity)throw Error('A criatura já comeu o máximo de porções desse manjar.');
    if(added&&await resistance(actor,fa,'Magía',message.whisper))
      return 'Resistiu à tentação. A porção ficou disponível.';
    return null;
  }
  if(!effect.youth&&effect.recipient!==actor.uuid&&effect.recipient!==target.token?.document?.baseActor?.uuid)
    throw Error('Use esta poção na ficha que forneceu o sangue.');
  if(!effect.youth&&/elf[oa]/u.test(fold(describe(actor).species??actor.system.raca?.value??actor.system.raca)))
    throw Error('A Poção da Juventude não afeta elfos ou meio-elfos.');
  const previous=stateFor(actor);
  if(previous?.dueAt>currentTime())throw Error('A poção anterior ainda está começando a fazer efeito.');
  if(effect.youth?.depend!==false&&previous?.dependent&&request.tryingReject===true&&await resistance(actor,previous.force,'Física',message.whisper)){
    const force=previous.force-1;
    await actor.setFlag(MODULE_ID,'youthDose',{...previous,force,dependent:force>0});
    return force>0?'Resistiu ao impulso. A próxima RF tem FA '+force+'.':'Resistiu ao impulso e venceu a dependência.';
  }
  return null;
}

async function replenish(actor,name,points,fill=false){
  const field=fields(actor,name),value=actor.system[field]?.value,limit=actor.system[field]?.max;
  if(!Number.isFinite(value)||!Number.isFinite(limit)||value>=limit||!fill&&!(points>0))return;
  await actor.update({['system.'+field+'.value']:fill?limit:Math.min(limit,value+points)});
}

async function applyMeal({effect,target,source,message,request,level,applyMarker}){
  const actor=target.actor,key='manjar-'+effect.mealId,prev=effects(actor,key).find(running);
  const count=(timer(prev)?.meal?.count??0)+1;
  if(!blocksSleepRecovery(actor))await replenish(actor,'eh',effect.restHours*2);
  const focus=request.hasFocus===true||actor.items.some(item=>item.getFlag(MODULE_ID,'isFocus')===true);
  if(focus&&effect.restHours>=4&&!blocksSleepRecovery(actor,'karma')&&!blocksProvidentialKarma(actor))
    await replenish(actor,'karma',Math.floor((actor.system[fields(actor,'karma')]?.max??0)/2),effect.restHours===8);
  await replenish(actor,'ef',effect.ef);
  await remove(actor,actor.effects.filter(entry=>!entry.disabled&&effect.antidotes.includes(timer(entry)?.venomRank)));
  await applyMarker(actor,source,{...applyConfig(level,'Manjar de Lena · '+effect.food,4,'hours',
    '+2 nos testes de Carisma e +2 adicionais nos testes entre quem compartilhou este manjar.'),useKey:key,meal:{id:effect.mealId,count}},
    target.token,message.id,message.whisper);
  return 'Porção '+count+' · repouso equivalente a '+effect.restHours+' h. '+(focus?'O foco foi considerado.':'Karma depende do foco.');
}

async function queueYouth({target,source,dose,message,level,effect,applyMarker}){
  const actor=target.actor,now=currentTime(),previous=stateFor(actor)??{};
  const cfg=effect.youth,period=cfg?.cycleSeconds??cycle,delay=cfg?cfg.transition*15:30;
  const recent=(previous.days??[]).filter(instant=>now-instant<period);
  recent.push(now);
  const dependent=cfg?.depend!==false&&!!(previous.dependent||recent.length>=(cfg?.addictionCount??3));
  await remove(actor,effects(actor,'juventude-abstinencia'));
  if(cfg)await remove(actor,effects(actor,'juventude-dependencia'));
  await actor.setFlag(MODULE_ID,'youthDose',{level,dueAt:now+delay,endsAt:now+delay+(cfg?.seconds??day),settings:cfg??null,
    dependencyAt:dependent?now+period:null,days:cfg?.depend===false?[]:recent,dependent,force:cfg?.youthFA??level,source:source.uuid,dose:dose.uuid,
    castId:message.id,whisper:message.whisper,paused:previous.paused??[]});
  if(!delay)await advanceYouth(actor,applyMarker);
  return (delay?'A aparência se renova após '+delay/15+' rodada(s). ':'A aparência se renova imediatamente. ')+(dependent?'Dependência registrada.':'');
}

export const applyNourishment=arguments_=>arguments_.effect.kind==='meal'?applyMeal(arguments_):queueYouth(arguments_);

function modifier(actor,attribute,opponent){
  let bonus=0;
  const meals=actor.effects.filter(effect=>timer(effect)?.meal&&running(effect));
  if(attribute==='CAR'&&meals.length){
    bonus+=2;
    if(opponent?.effects?.some(effect=>timer(effect)?.meal&&running(effect)&&
        meals.some(entry=>timer(entry).meal.id===timer(effect).meal.id)))bonus+=2;
  }
  const youth=effects(actor,'juventude-ativa').find(running),level=timer(youth)?.youthLevel??0;
  const cfg=timer(youth)?.youthSettings;
  if(cfg)bonus+=({FOR:cfg.youthStrength,FIS:cfg.youthBody,PER:cfg.youthSight})[attribute]??0;
  else if(level>=5&&['FOR','FIS'].includes(attribute)||level>=7&&attribute==='PER')bonus+=4;
  return bonus;
}

export function nourishmentTraining(item,opponent){
  if(item.type!=='Habilidade'||!item.actor)return 0;
  const attr=item.system.ajuste?.atributo??item.system.atributo;
  let bonus=modifier(item.actor,attr,opponent);
  const youth=effects(item.actor,'juventude-ativa').find(running);
  if(fold(item.name)==='sensitividade')bonus+=timer(youth)?.youthSettings?.youthSense??(timer(youth)?.youthLevel===9?4:0);
  if(phys.includes(attr)){
    const pain=item.actor.effects.find(effect=>timer(effect)?.potionPhysicalPain&&running(effect));
    if(pain)bonus+=timer(pain).potionPhysicalPain===true?-1:timer(pain).potionPhysicalPain;
  }
  return bonus;
}

export const youthCombat=actor=>{
  const entry=effects(actor,'juventude-ativa').find(running),level=timer(entry)?.youthLevel??0;
  const cfg=timer(entry)?.youthSettings;
  return cfg?{column:cfg.youthHit,damage:cfg.youthDamage}:{column:level>=7?1:0,damage:level>=5?1:0};
};

async function resumeAfflictions(actor,paused){
  for(const {id,remaining} of paused){
    const effect=actor.effects.get(id),state=timer(effect);
    if(!effect?.getFlag(MODULE_ID,'youthSuspended'))continue;
    const now=state?.clock==='world'?currentTime():calendarNow(game);
    await effect.update({disabled:false,['flags.'+MODULE_ID+'.-=youthSuspended']:null,
      ...(remaining!==null&&Number.isFinite(now)?{[path+'.endsAt']:now+remaining,'duration.startTime':currentTime(),'duration.seconds':remaining}:{})});
  }
}

async function advanceYouth(actor,applyMarker){
  let state=stateFor(actor);
  if(!state)return;
  const cfg=state.settings,period=cfg?.cycleSeconds??cycle;
  const now=currentTime(),source=await fromUuid(state.source)??(cfg?await fromUuid(state.dose)??{uuid:state.source,name:cfg.label,img:'icons/svg/potion.svg'}:null);
  if(!source)return;
  const use=(config)=>applyMarker(actor,source,config,actor.getActiveTokens()[0],state.castId,state.whisper,cfg?{clock:'world'}:{});
  if(Number.isFinite(state.dueAt)&&now>=state.dueAt){
    const level=state.level;
    const suspend=cfg?.pauseNatural??(level===9);
    if(!suspend&&state.paused.length){await resumeAfflictions(actor,state.paused);state={...state,paused:[]};}
    if(now<state.endsAt){
      if(cfg?.restoreYouth??(level>=5))await replenish(actor,'ef',0,true);
      if(suspend){
        const tracked=[...state.paused];
        for(const condition of actor.effects.filter(entry=>!entry.disabled&&entry.getFlag(MODULE_ID,'naturalAffliction')===true)){
          const at=timer(condition),time=at?.clock==='world'?now:calendarNow(game);
          const remaining=Number.isFinite(at?.endsAt)&&Number.isFinite(time)?Math.max(0,at.endsAt-time):null;
          if(remaining===0)continue;
          await condition.update({disabled:true,['flags.'+MODULE_ID+'.youthSuspended']:true});
          tracked.push({id:condition.id,remaining});
        }
        state={...state,paused:tracked};
      }
      const rm=cfg?.youthRM??(level===9?2:0),first=cfg?.youthFirst??(level>=3?4:0);
      await use({...applyConfig(level,cfg?.label??'Poção da Juventude',state.endsAt-now,'seconds',
        (cfg?.note??'Aparência rejuvenescida.')+(first?' Primeira impressão: '+first+'.':'')),
        useKey:'juventude-ativa',resourceMode:'bonuses',bonuses:rm?[{attribute:'RMAG',value:rm}]:[]});
      await effects(actor,'juventude-ativa')[0]?.update({[path+'.youthLevel']:level,[path+'.youthSettings']:cfg??null});
    }
    state={...state,dueAt:null};
    await actor.setFlag(MODULE_ID,'youthDose',state);
  }
  if(Number.isFinite(state.endsAt)&&now>=state.endsAt){
    if(state.paused.length)await resumeAfflictions(actor,state.paused);
    const until=state.endsAt+(cfg?.withdrawTime||cfg?.seconds||day);
    if(cfg?.withdraw!==false&&now<until&&(cfg?.withdrawRF===false||!await resistance(actor,cfg?.youthFA??state.level,'Física',state.whisper))){
      const penalty=-Math.max(1,Math.floor(state.level/2)),tests=cfg?.withdrawTests??penalty;
      await use({...applyConfig(state.level,'Abstinência · '+(cfg?.label??'Poção da Juventude'),until-now,'seconds',
        cfg?.withdrawNote??'A aparência envelhece. Testes de Carisma e associados têm dificuldade um nível maior.'),
        useKey:'juventude-abstinencia',skillModifier:tests,combatModifier:tests,
        ...(cfg?{resourceMode:'bonuses',bonuses:['RMAG','RFIS'].map(attribute=>({attribute,value:cfg.withdrawResist}))}:{resistanceModifier:penalty})});
    }
    state={...state,endsAt:null,paused:[]};await actor.setFlag(MODULE_ID,'youthDose',state);
  }
  if(!state.dependent||!Number.isFinite(state.dependencyAt)||now<state.dependencyAt)return;
  const checked=await resistance(actor,state.force,'Física',state.whisper);
  const force=Math.max(0,state.force-Number(checked)),left=now-(state.days.at(-1)??now);
  await remove(actor,effects(actor,'juventude-dependencia'));
  if(force>0)await use({...applyConfig(state.level,'Dependência · '+(cfg?.label??'Poção da Juventude'),period,'seconds',
    'Testes um nível mais difíceis. '+(left>30*period?'A mesa registra as condições após mais de trinta ciclos. ':left>10*period?'Procura obsessiva pela poção. ':'')+'Próxima RF: FA '+force+'.'),
    useKey:'juventude-dependencia'});
  await actor.setFlag(MODULE_ID,'youthDose',{...state,force,dependent:force>0,dependencyAt:force>0?now+period:null});
}

export function registerNourishment(enqueue,activeGM,applyMarker){
  const proto=CONFIG.Actor.documentClass?.prototype,original=proto?._rollAtributo;
  if(typeof original==='function'&&!original.tagmarNourishment){
    function attributeRoll(attribute,...args){
      const marked=[...game.user.targets],extra=modifier(this,attribute,marked.length===1?marked[0].actor:null);
      if(!extra)return original.call(this,attribute,...args);
      const proxy=new Proxy(this,{get(actor,key){
        if(key==='system')return {...actor.system,valor_teste:{...actor.system.valor_teste,
          [attribute]:Number(actor.system.valor_teste[attribute])+extra}};
        const value=Reflect.get(actor,key,actor);return typeof value==='function'?value.bind(actor):value;
      }});
      return original.call(proxy,attribute,...args);
    }
    attributeRoll.tagmarNourishment=true;
    proto._rollAtributo=attributeRoll;
  }
  const tick=()=>{
    if(!activeGM())return;
    const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
    for(const scene of game.scenes)for(const token of scene.tokens)if(!token.actorLink&&token.actor)actors.set(token.actor.uuid,token.actor);
    const pending=[...actors.values()].filter(actor=>{
      const s=stateFor(actor);
      return s&&(Number.isFinite(s.endsAt)||Number.isFinite(s.dependencyAt)&&s.dependent);
    });
    if(pending.length)void enqueue(async()=>{for(const actor of pending)await advanceYouth(actor,applyMarker);});
  };
  Hooks.on('updateWorldTime',tick);Hooks.on('canvasReady',tick);tick();
}


