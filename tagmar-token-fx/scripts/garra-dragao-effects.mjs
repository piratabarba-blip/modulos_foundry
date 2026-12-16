import {MODULE_ID} from './core.mjs';
import {activeConjuration} from './conjured-weapon.mjs';
import {battleInScene} from './battle-grants.mjs';

const flag='flags.'+MODULE_ID+'.spellTimer';
const actionTypes=new Set(['Magia','Combate','Habilidade','Tecnica_Combate','Arma_Guerra']);

function gripSpent(actor,fight){
  return actor?.effects.some(effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer')?.dragonGripSpent;
    return state?.combatId===fight.id&&state.round===fight.round;
  })??false;
}

export function ensureGripAllowsAction(item,scene){
  const fight=scene&&battleInScene(scene);
  if(!fight||!item.actor||!actionTypes.has(item.type)||!gripSpent(item.actor,fight))return;
  if(item.getFlag(MODULE_ID,'conjuredWeapon')&&activeConjuration(item)?.attack.dragonGrip)
    throw Error('A garra já foi usada nesta rodada.');
  throw Error('Controlar a Garra de Dragão por gestos ocupa a ação desta rodada.');
}

export async function markGripControlled(item,conjured,scene){
  const grip=conjured?.attack.dragonGrip,fight=scene&&battleInScene(scene);
  if(!grip||(grip.mentalGrip??(grip.level>=9))||!fight?.combatants.some(row=>row.actor?.uuid===item.actor.uuid))return;
  if(gripSpent(item.actor,fight))throw Error('A garra já foi usada nesta rodada.');
  await conjured.effect.update({[flag+'.dragonGripSpent']:{combatId:fight.id,round:fight.round}});
}
