import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

export function combatSpellLimit(actor,rounds,tokenId) {
  const combat=game.combat;
  if(!combat?.started||!combat.combatants.some(row=>row.actor?.uuid===actor.uuid&&row.tokenId===tokenId))return null;
  return {combatId:combat.id,lastRound:combat.round+rounds};
}

export function registerCombatSpellLimits(enqueue,isGM) {
  const sync=(combat,ended=false,departed=null)=>{
    if(!isGM()||(!ended&&!combat.started))return;
    const actors=new Map();
    for(const row of combat.combatants)if(row.actor)actors.set(row.actor.uuid,row.actor);
    if(departed?.actor)actors.set(departed.actor.uuid,departed.actor);
    enqueue(async()=>{
      for(const actor of actors.values())for(const effect of actor.effects){
        const timer=effect.getFlag(MODULE_ID,'spellTimer');
        if(!timer?.combatLimitRounds||effect.disabled||timer.expired)continue;
        const limit=timer.combatSpellLimit;
        if(limit?.combatId===combat.id){
          if(ended||combat.round>=limit.lastRound||!combat.combatants.some(row=>row.actor?.uuid===actor.uuid))
            await effect.update({disabled:true,[`flags.${MODULE_ID}.spellTimer.expired`]:true});
          continue;
        }
        if(ended||limit||!combat.combatants.some(row=>row.actor?.uuid===actor.uuid))continue;
        const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
        if(now===null||timer.endsAt<=now)continue;
        const seconds=Math.min(timer.endsAt-now,timer.combatLimitRounds*15);
        await effect.update({
          [`flags.${MODULE_ID}.spellTimer.combatSpellLimit`]:{combatId:combat.id,lastRound:combat.round+timer.combatLimitRounds},
          [`flags.${MODULE_ID}.spellTimer.endsAt`]:now+seconds,
          'duration.startTime':game.time.worldTime,'duration.seconds':seconds
        });
      }
    });
  };
  Hooks.on('updateCombat',(combat,change)=>{
    if(Object.hasOwn(change,'round'))sync(combat,!combat.started);
  });
  Hooks.on('combatTurnChange',combat=>sync(combat));
  Hooks.on('createCombatant',row=>sync(row.parent));
  Hooks.on('deleteCombatant',row=>sync(row.parent,false,row));
  Hooks.on('deleteCombat',combat=>sync(combat,true));
}
