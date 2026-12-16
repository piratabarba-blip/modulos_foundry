import {MODULE_ID} from './core.mjs';
import {fieldDamage} from './persistent-fields.mjs';
import {sensoryPainDamage} from './alteracao-sensorial.mjs';

const flag='flags.'+MODULE_ID+'.spellTimer';
const read=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const secondsPerRound=15;
const day=86400;
const active=(actor,effect,id)=>actor.effects.has(effect.id)&&!effect.disabled&&read(effect)?.physicalRounds?.castId===id;

export async function resolveCrystallizationRounds(actor,effect,timer,state,now,applyMarker){
  const reached=Math.min(state.rounds,Math.floor((now-state.start)/secondsPerRound));
  for(let round=state.processed+1;round<=reached;round++){
    if(!active(actor,effect,state.castId))return;
    const current=read(effect).physicalRounds;
    await effect.update({[flag+'.physicalRounds.processed']:round});
    const result=await actor._rollResistencia(state.force,'Física',{whisper:state.whisper});
    if(typeof result?.success!=='boolean')throw Error('A RF não retornou resultado.');
    if(!active(actor,effect,state.castId))return;
    if(result.success){
      await effect.update({disabled:true,[flag+'.expired']:true,[flag+'.physicalRounds.endedByRF']:true});
      return;
    }
    const amount=sensoryPainDamage(actor,state.crystalPulse,undefined,true);
    await fieldDamage(actor,amount,'direct-ef');
    const failures=current.crystalFailures+1;
    await effect.update({[flag+'.physicalRounds.crystalFailures']:failures});
    if(failures===(state.crystalThreshold??3)){
      const days=state.crystalDays??5;
      const source={name:'Cristalização',uuid:effect.origin,img:effect.img};
      const dueAt=state.start+round*secondsPerRound+days*day;
      await applyMarker(actor,source,{
        effectName:'Cristalização · necrose',markerKey:'cristalizacao-necrose-'+state.castId,
        reviewedLevel:state.level,nonmagicalPower:true,effectCondition:'Até cura mágica · prazo de '+days+' dias',
        effectNote:failures+' falha(s) na RF. A necrose exige intervenção mágica em até '+days+' dias. A mesa avalia o local afetado.',
        crystalDeadline:dueAt,crystalWhisper:state.whisper
      },null,state.castId,state.whisper,{clock:timer.clock});
    }
  }
}

export async function checkCrystalDeadline(actor,effect,state,now){
  if(effect.disabled||state.expired||state.crystalDeadlineReached||!Number.isFinite(now)||now<state.crystalDeadline)return;
  await effect.update({[flag+'.crystalDeadlineReached']:true,[flag+'.condition']:'Prazo de cura vencido',
    [flag+'.note']:'O tempo para a cura mágica terminou. A mesa determina a consequência conforme a região atingida.'});
  const whisper=[...new Set([...(state.crystalWhisper??[]),...game.users.filter(user=>user.isGM).map(user=>user.id)])];
  await ChatMessage.create({whisper,content:'<p>O prazo de cura da necrose por Cristalização venceu. Confira o efeito na ficha.</p>'});
}
