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

const attack=(item,rule)=>item.type==='Magia'&&!rule?.healing&&(rule?.resolution==='attack'||rule?.damage>0);
const mantle=item=>darkMagicEffect(item.actor)?.getFlag(MODULE_ID,'spellTimer').darkMagicAttack;

export function canDeclareDarkMagic(item,rule){
  if(!attack(item,rule))return false;
  const fx=mantle(item);
  return !!fx&&fx.mode!=='all'&&(fx.mode==='declare'||!darkName(item));
}

export function darkMagicAugment(item,rule,declared){
  if(!attack(item,rule))return null;
  const fx=mantle(item);
  return fx&&(fx.mode==='all'||declared===true||fx.mode!=='declare'&&darkName(item))?fx:null;
}
