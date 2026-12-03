import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

export function roarRecipient(config,source,target,selected) {
  if(config.roarFrenzy&&(target.id===source.id||selected.includes(target.id)))return 'controlled';
  return target.id!==source.id&&target.disposition===-source.disposition?'opponent':null;
}

export function makeRoarBlock(item,config,token) {
  const {all,rounds}=config.roarSuppression;
  const combat=game.combat;
  const participating=combat?.started&&combat.combatants.some(entry=>entry.tokenId===token.id);
  return {
    effectName:item.name+' · bloqueio de evocação',
    effectNote:(all?'Impede qualquer magia.':'Impede magia de uma rodada ou mais.'),
    reviewedLevel:config.reviewedLevel,useKey:config.useKey+'-bloqueio',
    duration:rounds,unit:'rounds',roarPhase:{all},
    ...(participating?{blockCombatRound:{combatId:combat.id,round:combat.round,lastRound:combat.round+rounds-1}}:{})
  };
}

export function roarPhaseBlocks(item,phase) {
  if(!phase)return false;
  if(phase.all)return true;
  const casting=String(item.system.evocacao??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  return !/instantane/.test(casting)&&/rodada|minuto|hora|dia|semana|mes|ano|ritual/.test(casting);
}

export function roarAttackPenalty(actor) {
  let penalty=0;
  for(const effect of actor?.effects??[]){
    if(effect.disabled||effect.isSuppressed)continue;
    const timer=effect.getFlag(MODULE_ID,'spellTimer');
    if(timer?.expired||!['rugido-supressor','rugido-selvagem'].includes(timer?.useKey))continue;
    const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
    if(Number.isFinite(now)&&Number.isFinite(timer.endsAt)&&now>=timer.endsAt)continue;
    penalty+=Math.max(0,-Number(timer.adjustments?.combat??0));
  }
  return penalty;
}

