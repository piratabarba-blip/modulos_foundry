import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const known = new Set(['modificar espirito','odio','maldicoes','azar','possessao','amizade']);
const fold = value => String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase('pt-BR');

function active(effect) {
  const timer=effect.getFlag(MODULE_ID,'spellTimer');
  if(!timer||effect.disabled||effect.isSuppressed||timer.expired||timer.endedByRM||timer.nonmagicalPower)return null;
  const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(timer.endsAt)&&(!Number.isFinite(now)||now>=timer.endsAt)?null:timer;
}

export async function soulEffects(actor, level) {
  const result=[];
  for(const effect of actor.effects) {
    const timer=active(effect);
    if(!timer||typeof timer.source!=='string')continue;
    const original=await fromUuid(timer.source);
    if(original?.type!=='Magia')continue;
    const tier=timer.effectLevel??timer.reviewedTier;
    if(level===undefined||Number.isSafeInteger(tier)&&tier<=level&&known.has(fold(original.name)))
      result.push(effect);
  }
  return result;
}

export function protectedSoul(actor, item, tier) {
  if(item.type!=='Magia'||!Number.isSafeInteger(tier)||!known.has(fold(item.name)))return false;
  return actor.effects.some(effect=>{
    const ward=active(effect)?.purityWard;
    return Number.isSafeInteger(ward)&&tier<=ward;
  });
}
