import {MODULE_ID} from './core.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const stunOf=effect=>timer(effect)?.memoryStunOf;

export async function syncMemoryStun(actor,item,config,token,message,applyMarker){
  const memory=actor.effects.find(effect=>!effect.disabled&&timer(effect)?.source===item.uuid&&timer(effect)?.memoryEffect);
  if(!memory)return;
  const previous=actor.effects.find(effect=>!effect.disabled&&stunOf(effect)===memory.id);
  if(!config.memoryStun){
    if(previous)await previous.delete();
    return;
  }
  await applyMarker(actor,item,{
    effectName:item.name+' · atordoamento',
    markerKey:'atordoamento-esquecimento',memoryStunOf:memory.id,reviewedLevel:config.reviewedLevel,
    duration:config.memoryStun,unit:'rounds',conditionStatus:'stunned',
    blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,blocksMovement:true,
    effectNote:'A vítima não pode agir durante o atordoamento.'
  },token,message.id,message.whisper);
}

export function registerMemoryEffects(enqueue,isPrimary){
  const clearStun=effect=>{
    if(!isPrimary()||!timer(effect)?.memoryEffect)return;
    enqueue(async ()=>{
      const actor=effect.parent;
      const current=actor.effects.get(effect.id);
      if(current&&!current.disabled&&!timer(current)?.expired)return;
      const ids=actor.effects.filter(entry=>stunOf(entry)===effect.id).map(entry=>entry.id);
      if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
    });
  };
  Hooks.on('deleteActiveEffect',clearStun);
  Hooks.on('updateActiveEffect',effect=>{
    if(effect.disabled||timer(effect)?.expired)clearStun(effect);
  });
}
