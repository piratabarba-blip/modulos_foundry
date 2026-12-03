import {MODULE_ID} from './core.mjs';

const flag='flags.'+MODULE_ID+'.spellTimer';
const acuteSeconds=450;

export async function advancePoisonDust(actor,effect,state,now,applyMarker){
  const dust=state.affliction;
  const ends=Math.min(dust.acuteEnd,state.endsAt);
  if(!Number.isFinite(ends)||dust.late||now>=state.endsAt)return;
  const due=Math.min(now,ends);
  let tick=dust.nextAt, latestFailure=null;
  if(!Number.isFinite(tick))return;
  while(tick<=due){
    const scheduled=tick;
    tick+=45;
    await effect.update({[flag+'.affliction.nextAt']:tick});
    const result=await actor._rollResistencia(3,'Física',{whisper:dust.whisper});
    if(typeof result?.success!=='boolean')throw Error('A RF do Pó Venenoso não retornou resultado.');
    if(!result.success&&scheduled+15>now)latestFailure=scheduled;
  }
  if(latestFailure!==null){
    await applyMarker(actor,{name:'Pó Venenoso',uuid:state.source,img:effect.img},{
      effectName:'Pó Venenoso · cãibras',reviewedLevel:state.effectLevel,markerKey:'po-venenoso-caibras',
      duration:1,unit:'rounds',blocksWeaponAttacks:true,blocksPhysicalSkills:true,globalMovementBlock:true,
      onlyInstantSpells:true,nonmagicalPower:true,
      effectNote:'Sem ações físicas por uma rodada. Magia instantânea continua disponível.'
    },null,effect.id,dust.whisper,{clock:state.clock,endsAt:latestFailure+15});
  }
  if(now>=ends)await effect.update({
    changes:[],[flag+'.adjustments.combat']:0,[flag+'.affliction.late']:true,
    [flag+'.note']:'Fase posterior de Peçonha 5. A mestragem aplica −4 nos testes que dependem da visão até a recuperação.'
  });
}

export function poisonDustSchedule(profile,now,whisper){
  return profile?.poisonDust?{acuteEnd:now+acuteSeconds,whisper:[...whisper]}:{};
}
