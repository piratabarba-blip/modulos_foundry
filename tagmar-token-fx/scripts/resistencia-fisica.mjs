import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {resolveCrystallizationRounds} from './cristalizacao.mjs';
import {harmonyPulse,endHarmonyExposure} from './dor-sonora.mjs';
import {syncTemporaryEH} from './temporary-eh.mjs';

const root='flags.'+MODULE_ID+'.spellTimer';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const roundSeconds=15;
const actorSet=()=>new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const resource=(actor,name)=>name+(actor.type==='NPC'?'_npc':'');

const physicalResolutions=new Map();

export async function resolvePhysicalRounds(actor,effect,applyMarker){
  const pending=physicalResolutions.get(effect.uuid);
  if(pending)return pending;
  const resolution=resolvePhysicalRoundState(actor,effect,applyMarker);
  physicalResolutions.set(effect.uuid,resolution);
  try{return await resolution;}
  finally{physicalResolutions.delete(effect.uuid);}
}

async function resolvePhysicalRoundState(actor,effect,applyMarker){
  const flags=timer(effect),state=flags?.physicalRounds;
  if(!state||effect.disabled||flags.expired)return;
  const now=flags.clock==='world'?game.time.worldTime:calendarNow(game);
  if(!Number.isFinite(now))return;
  if(state.kind==='crystal')return resolveCrystallizationRounds(actor,effect,flags,state,now,applyMarker);
  const reached=Math.min(state.rounds,1+Math.floor((now-state.start)/roundSeconds));
  for(let round=state.processed+1;round<=reached;round++){
    if(!actor.effects.has(effect.id)||effect.disabled)break;
    const next={...timer(effect).physicalRounds,processed:round};
    const updates={[root+'.physicalRounds']:next};
    if(state.kind==='point'){
      const bonuses=flags.bonuses.filter(row=>row.attribute!=='DEF');
      updates[root+'.bonuses']=[...bonuses,{attribute:'DEF',value:round*(state.defenseStep??-1)}];
    }
    // Marca a rodada antes do dado, inclusive quando o relógio avança em lote.
    await effect.update(updates);
    if(state.kind==='harmony'){
      await harmonyPulse(actor,state.harmony.pulse);
      continue;
    }
    if(state.kind==='point'){
      await syncTemporaryEH(actor);
      if(round===1)continue;
    }
    const result=await actor._rollResistencia(state.force,'Física',{whisper:state.whisper});
    if(typeof result?.success!=='boolean')throw Error('A RF não retornou resultado.');
    if(state.kind==='point'){
      if(!result.success){
        const key=resource(actor,'ef');
        await actor.update({['system.'+key+'.value']:actor.system[key].value-(state.efLoss??1)});
      }
      continue;
    }
    if(state.kind==='lead'){
      const resultNote=result.success?'RF desta rodada bem-sucedida.':'RF desta rodada falhou. Largue os objetos nas mãos ou baixe a guarda.';
      await effect.update({[root+'.note']:state.note+' '+resultNote});
      continue;
    }
    next.breath=result.success?0:next.breath+1;
    const physique=Number(actor.system.atributos?.FIS);
    const breathMax=Math.max(0,4+(Number.isFinite(physique)?physique:0));
    const excess=next.breath-breathMax;
    let note=state.note;
    if(next.breath>0)note+=' Sem ar por '+next.breath+' rodada(s).';
    if(excess>0)note+=' Asfixia: aumente a dificuldade dos testes em um grau.';
    if(excess>2){
      const key=resource(actor,'ef'),ef=actor.system[key].value;
      if(excess===3)await actor.update({['system.'+key+'.value']:Math.min(ef,-11)});
      else if((excess-3)%Math.max(1,(Number.isFinite(physique)?physique:0)+1)===0)
        await actor.update({['system.'+key+'.value']:ef-1});
      note+=' Incapacitado. A mesa acompanha socorro e retorno da respiração.';
    }
    await effect.update({[root+'.physicalRounds']:next,[root+'.note']:note});
  }
  if(state.kind==='harmony')await endHarmonyExposure(actor,effect,timer(effect).physicalRounds,now,applyMarker);
}

export function leadEffects(actor){
  return Array.from(actor?.effects??[]).flatMap(effect=>{
    const flags=timer(effect);
    if(effect.disabled||effect.isSuppressed||flags?.expired||flags?.physicalRounds?.kind!=='lead')return [];
    const now=flags.clock==='world'?game.time.worldTime:calendarNow(game);
    return Number.isFinite(now)&&now<flags.endsAt?[flags]:[];
  });
}

export function leadAttackPenalty(item){
  const group=String(item.system.tipo??'').trim().toUpperCase();
  if(item.type!=='Combate'||!group||group==='MAG')return 0;
  return leadEffects(item.actor).reduce((max,{physicalRounds:{leadAttack}})=>
    leadAttack&&(!leadAttack.unarmedOnly||group==='CD')?Math.max(max,leadAttack.penalty):max,0);
}

export async function chooseLeadGesture(){
  return foundry.applications.api.DialogV2.wait({
    window:{title:'Braços de Chumbo'},
    content:'<p>A evocação exige gestos com as mãos? Se exigir, faça RF antes de concluir a magia.</p>',
    buttons:[
      {action:'gestures',label:'Exige gestos',default:true,callback:()=>true},
      {action:'no-gestures',label:'Sem gestos',callback:()=>false},
      {action:'cancel',label:'Cancelar',callback:()=>null}
    ],
    rejectClose:false
  });
}

export async function canLeadGesture(actor,whisper){
  const effect=leadEffects(actor).sort((a,b)=>b.physicalRounds.force-a.physicalRounds.force)[0];
  if(!effect)return true;
  const result=await actor._rollResistencia(effect.physicalRounds.force,'Física',{whisper});
  if(typeof result?.success!=='boolean')throw Error('A RF da evocação não retornou resultado.');
  return result.success;
}

export async function endPointConcentration(effect){
  const state=timer(effect)?.pointChannel;
  if(!state)return;
  for(const actor of actorSet().values()){
    const active=actor.effects.filter(entry=>!entry.disabled&&timer(entry)?.physicalRounds?.castId===state);
    if(active.length)await actor.deleteEmbeddedDocuments('ActiveEffect',active.map(entry=>entry.id));
  }
}
