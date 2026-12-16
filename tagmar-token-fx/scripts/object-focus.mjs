import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

export function registerObjectFocus(enqueue,activeGM){
  function changed(effect){
    const actor=effect.parent;
    if(!activeGM()||!actor?.system?.focus||!effect.getFlag(MODULE_ID,'spellTimer')?.objectSpec?.karma&&!actor.getFlag(MODULE_ID,'enchantedFocusBonus'))return;
    void enqueue(async()=>{
      const bonus=Math.max(0,...actor.effects.map(e=>{
        const state=e.getFlag(MODULE_ID,'spellTimer');
        if(!state||e.disabled||state.expired)return 0;
        const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
        return Number.isFinite(state.endsAt)&&Number.isFinite(now)&&state.endsAt<=now?0:Number(state.objectSpec?.karma)||0;
      }));
      const previous=actor.getFlag(MODULE_ID,'enchantedFocusBonus')??0;
      if(previous===bonus)return;
      const focus=actor.system.focus,max=Math.max(0,focus.max+bonus-previous);
      await actor.update({['flags.'+MODULE_ID+'.enchantedFocusBonus']:bonus,'system.focus.max':max,
        'system.focus.value':Math.min(max,focus.value+Math.max(0,bonus-previous))});
    });
  }
  for(const event of ['createActiveEffect','updateActiveEffect','deleteActiveEffect'])Hooks.on(event,changed);
}
