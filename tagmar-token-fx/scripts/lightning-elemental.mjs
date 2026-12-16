import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';

const identity='<poderes especiais(paraelemental do raio)>';
const setting=i=>fxEnabled()?i?.getFlag(MODULE_ID,'dimensionSettings')?.[1]:undefined;
const power=actor=>actor?.items?.find(item=>
  item.type==='Magia'&&item.name.trim().normalize('NFC').toLowerCase()===identity&&
  !item.getFlag(MODULE_ID,'customSpellRule')&&
  spellFingerprint(item.system.efeito?.trim()||item.system.descricao)==='667:476d18694f468c57');
export function isLightningElemental(actor){
  const item=power(actor);
  return Boolean(item&&(setting(item)?.boltWard??(actor.type==='NPC')));
}

export function lightningBurstUse(actor){
  if(setting(power(actor))?.stormPower)return null;
  const key='lightningElementalBurst';
  if(actor.getFlag(MODULE_ID,key))throw Error('A chuva de metal desta derrota já foi resolvida.');
  const defeated=actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||
    Boolean(game.combats.find(combat=>combat.combatants.some(entry=>entry.actor?.uuid===actor.uuid&&entry.defeated)))||
    Number(actor.system.eh_npc?.value)<=0;
  if(!defeated)throw Error('A chuva de metal só pode ser resolvida após a derrota.');
  return ()=>actor.setFlag(MODULE_ID,key,true);
}
