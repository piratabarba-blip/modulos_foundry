import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const mental=new Set([
  'amizade','canção da discórdia','dominação','dominação animal','domínio mental',
  'esplendor','fascínio','iludir','manipulação mental','manipular confiança',
  'ordens','paixão','possessão','sedução','sugestão'
]);

export function necropotencyEffect(actor,{includeSuspended=false}={}){
  return actor?.effects.find(effect=>{
    const state=timer(effect);
    if(!state?.necropotency||state.expired)return false;
    const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
    return Number.isFinite(now)&&now<state.endsAt&&(includeSuspended||!effect.disabled&&!effect.isSuppressed);
  });
}

export function necropotencyAttackBonus(item){
  if(!['Combate','Magia'].includes(item.type)||item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return 0;
  const effect=necropotencyEffect(item.actor);
  return effect?timer(effect).necropotency.bonus:0;
}

export function necropotencyWard(actor,item,config){
  if(item.type!=='Magia'||config.nonmagicalPower||!timerValue(actor)?.immune)return false;
  const name=item.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR').replace(/\s+\(e\)$/u,'');
  return mental.has(name)||/^maldiç(?:ão|ões)(?:\s|$)/u.test(name);
}

function timerValue(actor){
  const effect=necropotencyEffect(actor);
  return effect?timer(effect).necropotency:null;
}
