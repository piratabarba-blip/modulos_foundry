import {MODULE_ID} from './core.mjs';
import {nilromOption} from './nilrom-effects.mjs';
import {calendarNow} from './timers.mjs';
import {furorFearImmune} from './furor-vigoroso.mjs';
import {wildFrenzyFearImmune} from './selvageria.mjs';

const fearSpells=new Set(['medo','covardia','terror','canção do medo','marca de guerra']);
const nameKey=name=>String(name??'').replace(/\s+\(E\)$/i,'').trim().toLocaleLowerCase('pt-BR');

function active(effect){
  const timer=effect.getFlag(MODULE_ID,'spellTimer');
  if(!timer||effect.disabled||effect.isSuppressed||timer.expired||timer.endedByRM||timer.nonmagicalPower)return null;
  const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(timer.endsAt)&&(!Number.isFinite(now)||now>=timer.endsAt)?null:timer;
}

export function protectedByBravery(actor,item,tier){
  if((actor.effects.some(e=>active(e)?.solar?.solarFear)||furorFearImmune(actor)||wildFrenzyFearImmune(actor)||nilromOption(actor,'fear'))&&((item.type==='Magia'&&fearSpells.has(nameKey(item.name)))||
    (item.type==='Tecnica_Combate'&&['intimidar','intimidação'].includes(nameKey(item.name)))))return true;
  if(item.type==='Tecnica_Combate'&&['intimidar','intimidação'].includes(nameKey(item.name))&&
    actor.effects.some(effect=>active(effect)?.warCry&&active(effect)?.braveryWard))return true;
  if(item.type!=='Magia'||!Number.isInteger(tier)||!fearSpells.has(nameKey(item.name)))return false;
  return actor.effects.some(effect=>Number(active(effect)?.braveryWard)>=tier);
}

export async function fearEffects(actor,level){
  const result=[];
  for(const effect of actor.effects){
    const timer=active(effect);
    if(!Number.isInteger(timer?.effectLevel)||timer.effectLevel>level)continue;
    const source=typeof timer.source==='string'?await fromUuid(timer.source):null;
    const name=nameKey(source?.name);
    if(source?.type==='Magia'&&((fearSpells.has(name)&&name!=='marca de guerra')||
      ['war-cry-fear','aura-estigia-medo'].includes(timer.markerKey)))result.push(effect.id);
  }
  return result;
}
