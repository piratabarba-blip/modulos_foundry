import {MODULE_ID} from './core.mjs';

const flag='flags.'+MODULE_ID+'.spellTimer.physicalRounds';
const stateOf=effect=>effect.getFlag(MODULE_ID,'spellTimer');

export async function harmonyPulse(actor,amount){
  const pools=actor.type==='NPC'?['eh_npc','karma_npc']:['eh','karma'];
  const updates=Object.fromEntries(pools.map(key=>{
    const value=actor.system[key]?.value;
    if(!Number.isFinite(value))throw Error('Confira EH e Karma de '+actor.name+'.');
    return ['system.'+key+'.value',Math.max(0,value-amount)];
  }));
  await actor.update(updates);
}

export function harmonyDamagePenalty(actor){
  return Math.max(0,...Array.from(actor.effects).map(effect=>{
    const timer=stateOf(effect);
    return effect.disabled||effect.isSuppressed||timer?.expired?0:timer?.physicalRounds?.harmony?.damagePenalty??0;
  }));
}

export async function endHarmonyExposure(actor,effect,state,now,applyMarker){
  if(state.kind!=='harmony'||state.processed!==state.rounds||state.completed||now<state.start+state.rounds*15)return;
  if(effect.disabled||!actor.effects.has(effect.id))return;
  await effect.update({[flag+'.completed']:true});
  const result=await actor._rollResistencia(state.force,'Física',{whisper:state.whisper});
  if(typeof result?.success!=='boolean')throw Error('A RF não retornou resultado.');
  if(result.success)return;
  const markerSource={name:'Rompimento de Harmonia',uuid:effect.origin,img:effect.img};
  await applyMarker(actor,markerSource,{
    effectName:'Rompimento de Harmonia · surdez',effectCondition:'Até a mesa resolver a recuperação',
    effectNote:'Surdez após dez rodadas de exposição. A regra não indica prazo de recuperação.',
    markerKey:'surdez-rompimento',conditionStatus:'deaf',reviewedLevel:state.level
  },null,state.castId,state.whisper);
}

export async function applyDegenerationOnset(actor,item,c,token,message,applyMarker){
  const onset={
    effectName:item.name+' · sem ação',markerKey:'degeneracao-sem-acao',reviewedLevel:c.reviewedLevel,
    duration:1,unit:'rounds',conditionStatus:'stunned',blocksSpells:true,blocksWeaponAttacks:true,
    blocksTraining:true,blocksMovement:true,effectNote:'Não pode agir durante a primeira rodada.'
  };
  await applyMarker(actor,item,onset,token,message.id,message.whisper);
}
