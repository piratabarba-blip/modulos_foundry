import {MODULE_ID} from './core.mjs';
import {summonState} from './summoning.mjs';

export function cronogenesisPrevious(casterUuid,kind){
  return game.actors.filter(actor=>{
    const state=summonState(actor);
    return state?.casterUuid===casterUuid&&state.chronogenesis===kind;
  });
}

export function cronogenesisPayment(actor,profile){
  const payment={};
  if(profile.charge&&profile.cost){
    const balance=Number(actor.system.dinheiro?.mo);
    if(!(balance>=profile.cost))throw Error('Ouro insuficiente para este ritual.');
    payment['system.dinheiro.mo']=balance-profile.cost;
  }
  if(!profile.life)return profile.charge&&profile.cost?payment:null;
  const key=actor.type==='NPC'?'ef_npc':'ef',value=actor.system[key]?.value;
  if(!Number.isSafeInteger(value)||value<=0)throw Error('O evocador precisa de EF atual para realizar o sacrifício.');
  return {...payment,['system.'+key+'.value']:value-Math.ceil(value*(profile.percent??20)/100)};
}

export function validateCronogenesis(casterUuid,kind,profile={}){
  if(profile.single===false)return;
  for(const scene of game.scenes){
    const queued=scene.getFlag(MODULE_ID,'summonQueue')??[];
    if(queued.some(job=>job.casterUuid===casterUuid&&job.config?.chronogenesis?.kind===kind&&
      ['waiting','running'].includes(job.status)))
      throw Error('Já existe uma evocação de Cronogênesis desta modalidade em andamento.');
  }
  if(!(profile.replace??(kind==='permanent'))&&cronogenesisPrevious(casterUuid,kind).length)
    throw Error('Já há um Cronomante ativo nesta modalidade. Confira o limite no FX.');
}
