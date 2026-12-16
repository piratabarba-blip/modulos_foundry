import {calendarNow} from './timers.mjs';
const id='tagmar-token-fx', path='flags.world.tagmarCritical.consequence';
const normalize=value=>String(value??'').trim().toLocaleLowerCase('pt-BR');
export async function treatCritical(actor,{hours,injury}){
  const now=calendarNow(game);
  if(!Number.isFinite(now))return 0;
  let count=0;
  for(const effect of actor.effects){
    const record=effect.flags.world?.tagmarCritical?.consequence;
    if(effect.disabled||record?.endedReason||!record?.parts)continue;
    let changed=false;
    const parts=record.parts.map(part=>{
      if(part.status==='dead'||/ferimento fatal/i.test(part.label))return part;
      const cap=now+hours*3600;
      const shorten=Number.isFinite(hours)&&hours>=0&&Number.isFinite(part.endsAt)&&part.endsAt>cap;
      const restore=injury&&part.endsAt===null&&normalize(part.label)===normalize(injury);
      if(!shorten&&!restore)return part;
      changed=true;count++;
      return {...part,endsAt:restore?now:cap};
    });
    if(changed)await effect.update({[path+'.parts']:parts});
  }
  return count;
}
export async function finishRegeneration(actor,effect,state,now){
  if(!state.injury||state.expired||effect.disabled||!Number.isFinite(now)||now<state.endsAt)return;
  await treatCritical(actor,{injury:state.injury});
  await actor.setFlag(id,'regenerations.'+effect.id,{injury:state.injury,completedAt:state.endsAt});
}
export function registerHealingCombat(enqueue,isGM){
  const stop=(actor,setting)=>{
    if(!actor||!isGM())return;
    enqueue(async()=>{
      for(const effect of actor.effects){
        if(!effect.disabled&&effect.getFlag(id,'spellTimer')?.affliction?.[setting])
          await effect.update({disabled:true,['flags.'+id+'.spellTimer.expired']:true});
      }
    });
  };
  Hooks.on('combatStart',combat=>{for(const row of combat.combatants)stop(row.actor,'endOnCombat')});
  Hooks.on('createCombatant',row=>{if(row.parent.started)stop(row.actor,'endOnCombat')});
  Hooks.on('preUpdateActor',(actor,changes,options)=>{
    for(const key of actor.type==='NPC'?['eh_npc','ef_npc']:['eh','ef']){
      const next=foundry.utils.getProperty(changes,'system.'+key+'.value');
      if(Number.isFinite(next)&&next<actor.system[key]?.value)options.tagmarBreakRecovery=true;
    }
  });
  Hooks.on('updateActor',(actor,_changes,options)=>{if(options.tagmarBreakRecovery)stop(actor,'endOnDamage')});
  Hooks.on('preCreateActiveEffect',effect=>{
    const state=effect.getFlag(id,'spellTimer'),actor=effect.parent;
    if(!state||!(state.disease||state.diseaseRank||state.affliction?.infection)||actor?.documentName!=='Actor')return;
    if(actor.effects.some(e=>!e.disabled&&!e.isSuppressed&&e.getFlag(id,'spellTimer')?.affliction?.preventDisease))return false;
  });
}
