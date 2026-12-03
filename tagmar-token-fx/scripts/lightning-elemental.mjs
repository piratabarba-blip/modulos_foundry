import {MODULE_ID} from './core.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';

const identity='<poderes especiais(paraelemental do raio)>';
export const isLightningElemental=actor=>Boolean(actor?.type==='NPC'&&actor.items.some(item=>
  item.type==='Magia'&&item.name.trim().normalize('NFC').toLowerCase()===identity&&
  !item.getFlag(MODULE_ID,'customSpellRule')&&
  spellFingerprint(item.system.efeito?.trim()||item.system.descricao)==='667:476d18694f468c57'));

export function lightningBurstUse(actor){
  const key='lightningElementalBurst';
  if(actor.getFlag(MODULE_ID,key))throw Error('A chuva de metal desta derrota já foi resolvida.');
  const defeated=actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||
    Boolean(game.combats.find(combat=>combat.combatants.some(entry=>entry.actor?.uuid===actor.uuid&&entry.defeated)))||
    Number(actor.system.eh_npc?.value)<=0;
  if(!defeated)throw Error('A chuva de metal só pode ser resolvida após a derrota.');
  return ()=>actor.setFlag(MODULE_ID,key,true);
}
