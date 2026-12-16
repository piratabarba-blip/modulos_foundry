import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

export function powerUse(item,c,scene){
  if(!c.powerLimit&&!c.powerInterval)return null;
  const now=calendarNow(game)??game.time.worldTime;
  if(c.powerInterval){
    const path='innatePowerUses.'+c.powerKey;
    const last=foundry.utils.getProperty(item.actor.flags[MODULE_ID]??{},path)?.at;
    if(Number.isFinite(last)&&now<last+c.powerInterval)
      throw Error('Este poder ainda está em recarga. Restam '+Math.ceil(last+c.powerInterval-now)+' segundos.');
    return ()=>item.actor.setFlag(MODULE_ID,path,{at:now});
  }
  const combat=game.combats.find(entry=>entry.started&&entry.scene?.id===scene.id);
  const period=c.powerLimit==='week'?'week.'+Math.floor(now/604800):c.powerLimit==='year'?'year.'+Math.floor(now/(361*86400)):c.powerLimit==='day'?'day.'+Math.floor(now/86400):combat?'encounter.'+combat.id:null;
  if(!period)return null;
  const path='innatePowerUses.'+c.powerKey;
  const previous=foundry.utils.getProperty(item.actor.flags[MODULE_ID]??{},path);
  const multiple=['day','week','year'].includes(c.powerLimit)||
    (fxEnabled()&&c.powerLimit==='encounter');
  if(multiple&&Number.isSafeInteger(c.powerUses)&&c.powerUses>1){
    const used=previous===period?1:previous?.period===period?previous.used:0;
    if(used>=c.powerUses)throw Error('Este poder já atingiu o limite de '+c.powerUses+' usos neste período.');
    return ()=>item.actor.setFlag(MODULE_ID,path,{period,used:used+1});
  }
  if(previous===period||previous?.period===period)
    throw Error(c.powerLimit==='year'?'Este poder já foi usado neste ano.':c.powerLimit==='day'?'Este poder já foi usado hoje.':c.powerLimit==='week'?'Este poder já foi usado nesta semana.':'Este poder já foi usado neste encontro.');
  return ()=>item.actor.setFlag(MODULE_ID,path,period);
}

export function powerAnchor(c,scene,anchorId,sender){
  if(!anchorId)return null;
  const token=scene.tokens.get(anchorId);
  if(!c.powerAnchor||!token?.object?.center||token.hidden&&!sender.isGM)
    throw Error('Selecione a árvore da dríade nesta cena.');
  return token.object;
}
