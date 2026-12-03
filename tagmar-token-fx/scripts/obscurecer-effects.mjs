import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const recognized=new Set(['campo de trevas','campo de trevas (revisão)','cajado das trevas','fera de trevas']);
const darkName=item=>recognized.has(item.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR'));

export function darkMagicEffect(actor){
  return actor?.effects.find(effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer');
    if(!state?.darkMagicAttack||effect.disabled||effect.isSuppressed||state.expired)return false;
    const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
    return Number.isFinite(now)&&now<state.endsAt;
  });
}

export function canDeclareDarkMagic(item,rule){
  return item.type==='Magia'&&!darkName(item)&&Boolean(darkMagicEffect(item.actor)&&
    !rule?.healing&&(rule?.resolution==='attack'||rule?.damage>0));
}

export function darkMagicAugment(item,rule,declared){
  if(item.type!=='Magia'||rule.healing||
    !(darkName(item)||declared===true&&canDeclareDarkMagic(item,rule)))return null;
  return darkMagicEffect(item.actor)?.getFlag(MODULE_ID,'spellTimer').darkMagicAttack??null;
}
