import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {isOrdinaryWeapon} from './regeneracao.mjs';

function states(actor){
  return Array.from(actor?.effects??[]).flatMap(effect=>{
    const timer=effect.getFlag(MODULE_ID,'spellTimer');
    if(!timer?.immaterialForm||effect.disabled||effect.isSuppressed||timer.expired)return [];
    const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
    return Number.isFinite(timer.endsAt)&&now!==null&&now>=timer.endsAt?[]:[timer.immaterialForm];
  });
}

export function immaterialCritical(attacker,defender){
  return states(defender).some(state=>state.criticalIn)||states(attacker).some(state=>state.criticalOut);
}

export function immaterialAttack(item,target,augments=[]){
  const system=item.system;
  if(item.type!=='Combate'||!system.tipo||system.tipo==='MAG'||
    item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return null;
  const outgoing=states(item.actor),incoming=states(target);
  const ordinary=isOrdinaryWeapon(item,[])&&!augments.some(({rule})=>rule.magicalWeapon);
  const blocks=rule=>rule==='all'||ordinary&&rule==='ordinary';
  const penalty=ordinary?outgoing.reduce((highest,state)=>Math.max(highest,state.ordinaryPenalty??0),0)+
    incoming.reduce((highest,state)=>Math.max(highest,state.ordinaryPenalty??0),0):0;
  const result={
    outgoing:outgoing.some(state=>blocks(state.weaponOut)),
    immune:incoming.some(state=>blocks(state.weaponIn)),
    noCritical:incoming.some(state=>state.criticalIn)||outgoing.some(state=>state.criticalOut),
    penalty
  };
  return Object.values(result).some(Boolean)?result:null;
}

export function assertImmaterialAttack(item,target,augments){
  const effect=immaterialAttack(item,target,augments);
  if(effect?.outgoing)throw Error('A forma imaterial impede o uso desta arma.');
  if(effect?.immune)throw Error('Esta arma não atinge a forma imaterial do alvo.');
  return effect;
}
