import {spellResistance} from './spell-resistance.mjs';
import {timedPotion} from './pocoes-sonhadores-effects.mjs';
import {restorative} from './remedios.mjs';
import {MODULE_ID} from './core.mjs';
import {placeArea} from './area-preview.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {validLivingTarget} from './attack-aftermath.mjs';

const path='flags.'+MODULE_ID+'.spellTimer';
const clock=type=>type==='world'?game.time.worldTime:calendarNow(game);
const type=()=>calendarNow(game)===null?'world':'tagmar';
const areaFlag='potionIncense';

export async function choosePotionTarget(effect){
  if(effect.areaSeconds){
    const area=await placeArea({shape:'circle',distance:6},{canvas,PIXI,document,Hooks,notify:message=>ui.notifications.info(message)});
    return area?{sceneId:area.sceneId,point:area.origin}:null;
  }
  const targets=[...game.user.targets];
  if(targets.length>1)throw Error('Marque uma única criatura para receber a dose.');
  if(restorative(effect)&&!targets.length)throw Error('Marque o paciente que vai receber a dose.');
  if(effect.kind==='curse'&&!targets.length)throw Error('Marque a primeira criatura que ingeriu o alimento.');
  const target=targets[0];
  return {sceneId:target?.document.parent.id,targetId:target?.id};
}

export function potionTargets(effect,request,actor,sender){
  if(!restorative(effect)&&!(timedPotion(effect)&&(effect.emotion||effect.sizePotion))&&!['sleep','curse','skin','shape-potion','meal','youth'].includes(effect.kind))return null;
  const scene=game.scenes.get(request.sceneId);
  if(effect.areaSeconds){
    const point=request.point;
    if(!scene||!point||!Number.isFinite(point.x)||!Number.isFinite(point.y)||!scene.dimensions.rect.contains(point.x,point.y))
      throw Error('Posicione o incenso dentro da cena.');
    return {scene,point};
  }
  if(!request.targetId&&effect.kind!=='curse'&&!restorative(effect))return {actor};
  const target=scene?.tokens.get(request.targetId);
  if(!target?.actor||target.hidden&&!sender.isGM)throw Error('Marque uma criatura nesta cena.');
  return {actor:target.actor,token:target.object};
}

async function resisted(actor,fa,whisper){
  if(!Number.isFinite(fa))throw Error('A dose está sem a FA do preparo.');
  const roll=await spellResistance(actor,fa,'Magía',{whisper});
  if(typeof roll?.success!=='boolean')throw Error('Confira o teste de Resistência à Magia.');
  return roll.success;
}

async function sleepMark(actor,source,level,effect,applyMarker,token,request,whisper,time){
  const drowsy=effect.drowsySeconds;
  return applyMarker(actor,source,{
    effectName:drowsy?'Sonolência · Poção do Sono':'Sono · Poção do Sono',
    reviewedLevel:level,markerKey:request,duration:drowsy||effect.sleepSeconds,unit:'seconds',
    effectNote:effect.note,wakeByDamage:!drowsy&&effect.wakeByDamage,asleep:!drowsy,
    blocksSpells:!drowsy,blocksWeaponAttacks:!drowsy,
    combatModifier:drowsy?-effect.penalty:0,skillModifier:drowsy?-effect.penalty:0,
    potionTransition:drowsy?{sleepSeconds:effect.sleepSeconds,secondSave:effect.secondSave===true,suppressible:effect.suppressible===true,fa:effect.fa,
      wakeByDamage:effect.wakeByDamage,note:effect.sleepNote,tokenUuid:token?.document?.uuid??null,whisper}:null
  },token,request,whisper,{clock:time,castKarma:effect.castKarma});
}

export async function applyPotionCondition({effect,target,source,level,request,message,applyMarker,fa,castKarma}){
  const time=type();
  if(effect.kind==='skin'){
    if(!['NPC','Personagem'].includes(target.actor.type))throw Error('Esta poção precisa de um usuário com EF.');
    if(effect.rollRM!==false&&await resisted(target.actor,fa,message.whisper))return target.actor.name+' passou na RM.';
    const bonuses=effect.ef?[{attribute:'EF',value:effect.ef}]:[];
    if(effect.defense)bonuses.push({attribute:'DEF',value:effect.defense});
    await applyMarker(target.actor,source,{
      effectName:'Pele Cascarocha',reviewedLevel:level,useKey:'pele-cascarocha',
      duration:effect.seconds,unit:'seconds',effectNote:effect.note,temporaryEF:effect.ef,
      recoverableEF:effect.recover!==false,strictTemporaryEF:effect.recover===false,defenseCategory:effect.category,resourceMode:'bonuses',bonuses
    },target.token,message.id,message.whisper,{clock:time,castKarma});
    return target.actor.name+' · '+effect.note;
  }
  if(effect.kind==='curse'){
    await applyMarker(target.actor,source,{
      effectName:'Maldição · '+effect.label,reviewedLevel:level,markerKey:message.id,duration:1,unit:'rounds',
      effectCondition:'Permanente · ritual de desencanto ou Quebra de Encantos',effectNote:effect.note,potionCurse:true
    },target.token,message.id,message.whisper,{clock:time,castKarma});
    return target.actor.name+' recebeu '+effect.label+'. '+effect.note;
  }
  if(effect.areaSeconds){
    const {scene,point}=target;
    const active={id:message.id,sourceUuid:source.uuid,level,time,point,effect:{...effect,fa,castKarma},
      endsAt:clock(time)+effect.areaSeconds,whisper:message.whisper,seen:[]};
    await scene.setFlag(MODULE_ID,areaFlag,[...(scene.getFlag(MODULE_ID,areaFlag)??[]),active]);
    await scanIncense(scene,applyMarker);
    return 'Incenso ativo em um raio de 6 m por '+effect.areaSeconds+' segundos.';
  }
  if(!validLivingTarget(target.actor))return target.actor.name+' é imune ao sono.';
  
  if(await resisted(target.actor,fa,message.whisper))return target.actor.name+' passou na RM.';
  await sleepMark(target.actor,source,level,{...effect,fa,castKarma},applyMarker,target.token,message.id,message.whisper,time);
  return target.actor.name+' · '+effect.note;
}

async function scanIncense(scene,applyMarker){
  if(!scene)return;
  const before=scene.getFlag(MODULE_ID,areaFlag)??[];
  if(!before.length)return;
  const scale=scene.grid.size/scene.grid.distance;
  if(!Number.isFinite(scale)||scale<=0)return;
  let changed=false;
  const active=[];
  for(const area of before){
    const now=clock(area.time);
    if(Number.isFinite(now)&&now>=area.endsAt){changed=true;continue;}
    const source=await fromUuid(area.sourceUuid);
    if(!source){changed=true;continue;}
    const seen=new Set(area.seen);
    for(const token of scene.tokens){
      const actor=token.actor,position=center(token);
      if(!actor||!position||!['NPC','Personagem'].includes(actor.type)||!validLivingTarget(actor)||seen.has(actor.uuid))continue;
      if(Math.hypot(position.x-area.point.x,position.y-area.point.y)>6*scale+0.001)continue;
      if(!await resisted(actor,area.effect.fa,area.whisper))
        await sleepMark(actor,source,area.level,area.effect,applyMarker,token.object,area.id,area.whisper,area.time);
      seen.add(actor.uuid);changed=true;
    }
    active.push({...area,seen:[...seen]});
  }
  if(changed)await scene.setFlag(MODULE_ID,areaFlag,active);
}

export async function advancePotionSleep(actor,marker,state,now,applyMarker){
  const next=state.potionTransition;
  if(marker.disabled||state.expired||!Number.isFinite(state.endsAt)||!Number.isFinite(now)||now<state.endsAt)return;
  await marker.update({disabled:true,[path+'.expired']:true});
  if(next.disturbed||next.secondSave&&await resisted(actor,next.fa,next.whisper))return;
  const remaining=state.endsAt+next.sleepSeconds-now;
  if(remaining<=0)return;
  const source=await fromUuid(state.source);
  if(!source)return;
  const token=next.tokenUuid?await fromUuid(next.tokenUuid):null;
  await sleepMark(actor,source,state.effectLevel,{sleepSeconds:remaining,wakeByDamage:next.wakeByDamage,
    note:next.note,castKarma:state.castKarma},applyMarker,token?.object,marker.id,next.whisper,state.clock);
}

export function registerPotionIncense(enqueue,primaryGM,applyMarker){
  const scan=scene=>{
    if(primaryGM()?.id!==game.user.id)return;
    enqueue(async()=>{for(const target of scene?[scene]:game.scenes)await scanIncense(target,applyMarker);});
  };
  Hooks.on('updateToken',(token,update)=>{if(Object.hasOwn(update,'x')||Object.hasOwn(update,'y'))scan(token.parent);});
  Hooks.on('createToken',token=>scan(token.parent));
  Hooks.on('canvasReady',canvas=>scan(canvas.scene));
  Hooks.on('updateWorldTime',()=>scan());
  Hooks.on('updateSetting',setting=>{if(setting.key?.startsWith('tagmar-calendario.'))scan();});
  Hooks.on('ready',()=>scan());
}
