import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

export function checkDimensionalWards(scene,origin,request) {
  const scale=scene.grid.size/scene.grid.distance;
  const points=[origin,request.origin,...(request.summonPoints??[])].filter(Boolean);
  const actors=new Map([...game.actors,...scene.tokens.map(token=>token.actor)].filter(Boolean).map(actor=>[actor.uuid,actor]));
  for(const actor of actors.values())for(const effect of actor.effects){
    const timer=effect.getFlag(MODULE_ID,'spellTimer'),point=timer?.scenePoint;
    if(effect.disabled||timer?.expired||point?.sceneId!==scene.id||!timer.wardRadius)continue;
    if(points.some(p=>Math.hypot(p.x-point.x,p.y-point.y)<=timer.wardRadius*scale+0.001))
      throw Error('A Interdição Dimensional impede a evocação neste ponto.');
  }
}

export function checkProjectionCooldown(actor) {
  const saved=actor.getFlag(MODULE_ID,'projectionCooldown');
  if(!saved)return;
  const now=saved.clock==='world'?game.time.worldTime:calendarNow(game);
  if(now===null||now<saved.until)throw Error('Projeção Temporal só pode ser usada novamente após uma semana.');
}

export async function recordProjectionCooldown(actor,days) {
  const calendar=calendarNow(game);
  await actor.setFlag(MODULE_ID,'projectionCooldown',{clock:calendar===null?'world':'tagmar',
    until:(calendar??game.time.worldTime)+days*86400});
}
