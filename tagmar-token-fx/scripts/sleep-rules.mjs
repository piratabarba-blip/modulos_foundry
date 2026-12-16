import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const now=timer=>timer.clock==='world'?game.time.worldTime:calendarNow(game);
const active=effect=>{
  const state=timer(effect);
  if(!state||effect.disabled||state.expired)return false;
  const current=now(state);
  return !Number.isFinite(state.endsAt)||current===null||current<state.endsAt;
};

export const blocksSleepRecovery=(actor,resource='eh')=>actor.effects.some(effect=>{
  const state=timer(effect);
  return active(effect)&&!effect.isSuppressed&&state.nightmares&&(resource==='karma'?state.denyKarma:state.denyEH)!==false;
});
export const perceptionCheckModifier=actor=>Math.min(0,...actor.effects.filter(active).map(effect=>timer(effect).perceptionModifier??0));

export async function wakeFromDamage(actor) {
  if(!actor.isOwner)return;
  const sleepers=actor.effects.filter(effect=>active(effect)&&timer(effect).wakeByDamage);
  if(sleepers.length)await actor.deleteEmbeddedDocuments('ActiveEffect',sleepers.map(effect=>effect.id));
}

async function releaseSong(effect) {
  const state=timer(effect);
  const current=now(state);
  if(!active(effect)||!Number.isFinite(current))return;
  const endsAt=Math.min(state.endsAt,state.song.minimumEnd);
  if(endsAt<=current){
    await effect.delete();
    return;
  }
  await effect.update({
    [`flags.${MODULE_ID}.spellTimer.endsAt`]:endsAt,[`flags.${MODULE_ID}.spellTimer.-=song`]:null,
    'duration.startTime':game.time.worldTime,'duration.seconds':endsAt-current
  });
}

export async function finishHibernation(actor,effect,state){
  if(!state.hibernation||effect.disabled||effect.isSuppressed||state.expired||state.hibernation.completed)return;
  const changes={};
  for(const name of ['eh','ef']){
    const key=actor.type==='NPC'?name+'_npc':name,resource=actor.system[key];
    const amount=state.hibernation[name];
    if(amount>0&&Number.isFinite(resource?.value)&&resource.value<resource.max)
      changes['system.'+key+'.value']=Math.min(resource.max,resource.value+amount);
  }
  if(Object.keys(changes).length)await actor.update(changes);
  await effect.update({['flags.'+MODULE_ID+'.spellTimer.hibernation.completed']:true});
}

export function registerSleepRules(enqueue,isGM,applyMarker) {
  const interrupted=effect=>{
    const state=timer(effect),actor=effect.parent;
    if(!isGM()||!state?.hibernation?.stun||state.expired||state.hibernation.completed||!actor?.uuid)return;
    const at=now(state);
    if(!Number.isFinite(at)||at>=state.endsAt)return;
    enqueue(async()=>{
      const item=await fromUuid(state.source);
      if(!item||!await fromUuid(actor.uuid))return;
      await applyMarker(actor,item,{effectName:'Hibernar · despertar antecipado',conditionStatus:'stun',
        markerKey:'hibernacao-'+effect.id,duration:state.hibernation.stun,unit:'rounds',
        blocksWeaponAttacks:true,blocksTraining:true,blocksSpells:true,reviewedLevel:state.reviewedLevel??1},null,null,[]);
    });
  };
  Hooks.on('deleteActiveEffect',e=>{if(!e.disabled)interrupted(e)});
  Hooks.on('updateActiveEffect',(e,changes)=>{if(changes.disabled===true)interrupted(e)});
  const check=(scene,{tokenId,channel,deletedActor}={})=>{
    if(!scene||!isGM())return;
    enqueue(async()=>{
      const scale=scene.grid.size/scene.grid.distance;
      if(!Number.isFinite(scale)||scale<=0)return;
      const actors=new Map([deletedActor,...scene.tokens.map(token=>token.actor)].filter(Boolean).map(actor=>[actor.uuid,actor]));
      for(const actor of actors.values())for(const effect of actor.effects){
        const state=timer(effect),song=state?.song;
        if(!song||song.sceneId!==scene.id||!active(effect))continue;
        if(channel&&song.id!==channel.id)continue;
        if(tokenId&&tokenId!==song.sourceId&&tokenId!==song.targetId)continue;
        const source=scene.tokens.get(song.sourceId),target=scene.tokens.get(song.targetId);
        const origin=source&&center(source),destination=target&&center(target);
        if(channel||!source||!target||(song.limitRange!==false&&origin&&destination&&Math.hypot(origin.x-destination.x,origin.y-destination.y)>(song.range??20)*scale+0.001))
          await releaseSong(effect);
      }
    });
  };
  Hooks.on('updateToken',(token,change)=>{
    if(['x','y','width','height'].some(key=>Object.hasOwn(change,key)))check(token.parent,{tokenId:token.id});
  });
  Hooks.on('deleteToken',token=>check(token.parent,{tokenId:token.id,deletedActor:token.actor}));
  Hooks.on('deleteActiveEffect',effect=>{
    const channel=timer(effect)?.songChannel;
    if(channel)check(game.scenes.get(channel.sceneId),{channel});
  });
}
