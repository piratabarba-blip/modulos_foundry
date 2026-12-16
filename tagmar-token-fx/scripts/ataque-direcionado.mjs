import {verminPenalty} from './campos-devastadores.mjs';
import {MODULE_ID} from './core.mjs';
import {blindnessAttackColumn} from './cegar-effects.mjs';
import {calendarNow} from './timers.mjs';

function liveTimers(actor){
  return Array.from(actor?.effects??[]).flatMap(effect=>{
    const timer=effect.getFlag(MODULE_ID,'spellTimer');
    if(!timer||effect.disabled||effect.isSuppressed||timer.expired)return [];
    const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
    return Number.isFinite(timer.endsAt)&&now!==null&&now>=timer.endsAt?[]:[timer];
  });
}

export function prepareRush(rule,source,tokens,scale){
  const targets=tokens.filter(token=>token.actor.uuid!==source.actor.uuid);
  if(!targets.length)return {column:0,targets:[]};
  if(rule.checkPath!==false){
    const speed=Number(source.actor.type==='NPC'?source.actor.system.v_base:source.actor.system.vb);
    if(!Number.isFinite(speed)||speed<=0||!Number.isFinite(scale)||scale<=0)throw Error('Confira a VB e a escala da cena.');
    for(const token of targets){
      const height=token.document.elevation-source.elevation;
      const horizontal=Math.hypot(source.object.center.x-token.center.x,source.object.center.y-token.center.y)/scale;
      if(height<0||height>rule.height||Math.hypot(horizontal,height)>speed*rule.multiplier+0.001)
        throw Error(token.name+' está fora do alcance da investida.');
    }
  }
  const combat=game.combat;
  return {column:rule.column,rounds:rule.rounds??1,targets:targets.map(token=>token.actor.uuid),sceneId:source.parent.id,
    ...(combat?.started&&combat.scene?.id===source.parent.id?{combatId:combat.id,round:combat.round}:{})};
}

export function attackAgainst(item,target,scene){
  if(item.type!=='Combate'||!item.actor||!target)return {column:0,blocked:false};
  const timers=liveTimers(item.actor),type=item.system.tipo;
  if(item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return {column:0,blocked:false};
  const rush=type&&type!=='MAG'?timers.reduce((highest,{rush})=>{
    if(!rush?.targets.includes(target.uuid)||rush.sceneId!==scene?.id||
      (rush.combatId&&(game.combat?.id!==rush.combatId||game.combat.round<rush.round||game.combat.round>=rush.round+(rush.rounds??1))))return highest;
    return Math.max(highest,rush.column);
  },0):0;
  const posture=timers.map(t=>t.imposingPosture).filter(state=>state?.source===target.uuid);
  return {column:rush-Math.max(0,...posture.map(state=>state.penalty))+blindnessAttackColumn(item,target)-verminPenalty(item,target,scene),blocked:posture.some(state=>state.block)};
}

export function moraleDefense(actor){
  return actor.type==='NPC'?Number(actor.system.moral):Number(actor.system.estagio)+Number(actor.system.atributos?.CAR);
}

export function moraleThreshold(defense,force,table){
  if(!Number.isInteger(defense)||!Number.isInteger(force)||force<1)throw Error('Confira o Moral do alvo e o Estágio do evocador.');
  if(defense>=-2&&defense<=20&&force<=20){
    const required=table.find(row=>row[0]===defense)?.[force];
    if(!Number.isFinite(required))throw Error('Tabela de resistência indisponível.');
    return required;
  }
  const difference=defense-force;
  if(difference>=0)return Math.max(1,11-Math.min(4,difference)-Math.floor(Math.max(0,difference-4)/2));
  const deficit=-difference;
  return Math.min(20,11+Math.min(3,deficit-1)+Math.floor(Math.max(0,deficit-4)/2));
}

export async function resistPosture(actor,force,whisper){
  const defense=moraleDefense(actor),threshold=moraleThreshold(defense,force,game.tagmar.table_resFisMag);
  const roll=await new Roll('1d20').evaluate();
  const success=roll.total>1&&(roll.total>=threshold||roll.total===20);
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),whisper,
    flavor:'<strong>Teste de Moral</strong> · Moral '+defense+' · FA '+force+' · '+(success?'Sucesso':'Fracasso')});
  return {success};
}
