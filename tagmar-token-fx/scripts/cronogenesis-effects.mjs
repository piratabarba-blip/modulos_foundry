import {MODULE_ID} from './core.mjs';
import {summonState} from './summoning.mjs';

export function cronogenesisPrevious(casterUuid,kind){
  return game.actors.filter(actor=>{
    const state=summonState(actor);
    return state?.casterUuid===casterUuid&&state.chronogenesis===kind;
  });
}

export function cronogenesisPayment(actor,profile){
  if(!profile.life)return null;
  const key=actor.type==='NPC'?'ef_npc':'ef',value=actor.system[key]?.value;
  if(!Number.isSafeInteger(value)||value<=0)throw Error('O evocador precisa de EF atual para realizar o sacrifício.');
  return {['system.'+key+'.value']:value-Math.ceil(value/5)};
}

export function validateCronogenesis(casterUuid,kind){
  for(const scene of game.scenes){
    const queued=scene.getFlag(MODULE_ID,'summonQueue')??[];
    if(queued.some(job=>job.casterUuid===casterUuid&&job.config?.chronogenesis?.kind===kind&&
      ['waiting','running'].includes(job.status)))
      throw Error('Já existe uma evocação de Cronogênesis desta modalidade em andamento.');
  }
  if(kind==='temporary'&&cronogenesisPrevious(casterUuid,kind).length)
    throw Error('O evocador já tem um Cronomante temporário.');
}
