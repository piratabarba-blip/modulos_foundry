import {tacticalModifiers} from './observacao-tatica.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

function activeGazes(actor){
  return Array.from(actor?.effects??[]).flatMap(effect=>{
    const timer=effect.getFlag(MODULE_ID,'spellTimer');
    if(!timer?.frighteningGaze||effect.disabled||effect.isSuppressed||timer.expired)return [];
    const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
    return Number.isFinite(timer.endsAt)&&now>=timer.endsAt?[]:[{effect,...timer.frighteningGaze}];
  });
}

export function gazeAttack(item,target){
  const tactics=tacticalModifiers(item,target);
  if(item.type!=='Combate'||!item.actor||!target)return tactics;
  const attacker=item.actor.uuid,victim=target.uuid;
  return {
    column:tactics.column+(activeGazes(target).filter(gaze=>gaze.includeCaster||gaze.caster!==attacker).map(gaze=>gaze.gazeBonus??2).sort((a,b)=>b-a)[0]??0),
    blocked:tactics.blocked||activeGazes(item.actor).some(gaze=>gaze.block&&gaze.caster===victim)
  };
}

export async function endGazeTurn(combat,previous,current){
  if(previous.round<1||!Number.isInteger(previous.turn)||previous.turn<0||
    !Number.isInteger(current.turn)||current.turn<0||current.round<previous.round||
    (current.round===previous.round&&current.turn<=previous.turn))return;
  const scene=combat.scene??game.scenes.get(combat.sceneId);
  const ended=combat.combatants.get(previous.combatantId);
  const victim=ended?.token;
  if(!victim?.actor||!scene)return;
  for(const gaze of activeGazes(victim.actor)){
    if(!gaze.proximity||gaze.scene!==scene.id||gaze.victim!==victim.id)continue;
    const source=scene.tokens.get(gaze.source);
    if(!source||source.actor?.uuid!==gaze.caster||source.level!==victim.level)continue;
    const x=token=>token.x+scene.grid.size*token.width/2,y=token=>token.y+scene.grid.size*token.height/2;
    const distance=Math.hypot((x(source)-x(victim))*scene.grid.distance/scene.grid.size,
      (y(source)-y(victim))*scene.grid.distance/scene.grid.size,source.elevation-victim.elevation);
    if(distance>=(gaze.gazeRadius??4))continue;
    const key=victim.actor.type==='NPC'?'eh_npc':'eh',value=victim.actor.system[key]?.value;
    if(!Number.isFinite(value)||value<=0)continue;
    const occurrence=combat.id+':'+previous.round+':'+previous.turn;
    if(gaze.effect.getFlag(MODULE_ID,'lastGazeTurn')===occurrence)continue;
    await gaze.effect.setFlag(MODULE_ID,'lastGazeTurn',occurrence);
    await victim.actor.update({['system.'+key+'.value']:Math.max(0,value-(gaze.gazeLoss??4))});
  }
}
