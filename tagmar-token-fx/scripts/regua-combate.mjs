import {SYSTEM_IDS} from './core.mjs';

function movementColor(token,waypoint){
  if(!['Personagem','NPC'].includes(token.actor?.type))return;
  const speed=Number(token.actor.system.vb);
  const spent=waypoint.measurement?.cost;
  if(!(speed>0) || !Number.isFinite(spent) || waypoint.unreachable || waypoint.actionConfig.teleport)return;
  if(spent<=speed/2)return 0x32c766;
  if(spent<=speed)return 0xffcf33;
  return 0xff4949;
}

Hooks.once('setup',()=>{
  const Base=CONFIG.Token.rulerClass;
  if(!SYSTEM_IDS.has(game.system.id)||!Base)return;
  CONFIG.Token.rulerClass=class TagmarCombatRuler extends Base{
    _shouldRenderWaypoint(point){
      if(super._shouldRenderWaypoint(point))return true;
      return !!point.next && movementColor(this.token,point)!==movementColor(this.token,point.next);
    }

    _getSegmentStyle(point){
      const style=super._getSegmentStyle(point);
      return {...style,color:movementColor(this.token,point)??style.color};
    }

    _getGridHighlightStyle(point,offset){
      const style=super._getGridHighlightStyle(point,offset);
      return {...style,color:movementColor(this.token,point)??style.color};
    }
  };
});


Hooks.once('init',()=>{
  if(!SYSTEM_IDS.has(game.system.id))return;
  const Base=CONFIG.Combat.documentClass;
  CONFIG.Combat.documentClass=class TagmarMovementCombat extends Base{
    async _clearMovementHistoryOnStartTurn(combatant){
      await this.clearMovementHistories([combatant]);
    }
  };
});
