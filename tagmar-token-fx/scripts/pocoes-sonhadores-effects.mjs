import {fxEnabled} from './fx-enabled.mjs';
import {queueSizePotion} from './pocao-tamanho-effects.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase('pt-BR');
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const clock=state=>state.clock==='world'?game.time.worldTime:calendarNow(game);

export const timedPotion=effect=>effect?.kind==='timed-potion';
export const influencePotionSkills=['Empatia','Extrair Informação','Liderança','Negociação','Persuasão','Enganação','Língua','Línguas'];

export function potionEmotionShift(item){
  if(normalize(item.system.tipo)!=='influencia')return 0;
  const targets=[...game.user.targets];
  if(targets.length!==1)return 0;
  let degrees=0;
  for(const effect of targets[0].actor?.effects??[]){
    const state=timer(effect),now=state?clock(state):null;
    if(!effect.disabled&&!effect.isSuppressed&&!state?.expired&&state?.potionEmotion&&Number.isFinite(now)&&now<state.endsAt)
      degrees=Math.max(degrees,state.potionDegrees??1);
  }
  return degrees?-degrees:0;
}

function ancestry(actor){
  const race=actor.system.raca;
  const value=normalize(typeof race==='string'?race:race?.nome??race?.name??race?.value);
  return ({humana:'humano',elfa:'elfo',ana:'anao',pequenina:'pequenino'})[value]??value;
}

export async function applyTimedPotion({effect,target,source,level,dose,data,message,request,applyMarker}){
  const actor=target.actor;
  if(!['NPC','Personagem'].includes(actor.type))throw Error('Marque uma ficha de criatura ou personagem.');
  if(effect.sizePotion)return queueSizePotion({effect,actor,source,level,data,message,request,
    token:target.token??actor.getActiveTokens()[0],applyMarker});
  let seconds=effect.seconds,note=effect.note;
  let emotion=Boolean(effect.emotion);
  if(emotion&&(effect.degrees!=null||fxEnabled())){
    note+=' Influência contra o alvo: '+(effect.degrees??1)+' grau(s) de facilidade.';
  }else if(emotion){
    const expected=normalize(data.ritual),actual=ancestry(actor);
    if(!expected)throw Error('A dose está sem o registro da raça escolhida.');
    if(actual&&actual!==expected){
      seconds=21600;emotion=false;note='A raça é diferente da escolhida. Enjoo e gosto ruim por seis horas.';
    }else if(!actual){
      emotion=false;note+=' A raça da ficha não está preenchida. Confirme a reação com a mestragem.';
    }
  }
  const suffix=actor.type==='NPC'?'_npc':'';
  const shell=effect.astral?Math.max(0,Number(actor.system['eh'+suffix]?.max)||0)+
    Math.max(0,Number(actor.system['ef'+suffix]?.max)||0)*effect.astral.efMultiple:0;
  if(effect.astral)note+=' EH da projeção nesta ficha: '+shell+'.';
  await applyMarker(actor,source,{
    effectName:dose.name,reviewedLevel:level,useKey:effect.family,unit:'seconds',duration:seconds,
    ...(fxEnabled()&&effect.astral?.wakeRounds!=null?
      {markerKey:message.id,imageBody:{eh:shell,remaining:shell,note,dose:dose.uuid}}:{}),
    effectNote:note,potionEmotion:emotion,potionDegrees:effect.degrees??1,projectionWake:effect.astral?.dazed===true?(effect.astral.wakeRounds??true):false,
    ...(effect.communication?{sightFx:{communication:true,contactRM:effect.contactRM,speechRange:effect.speechRange},fa:data.fa}:{}),
    ...(effect.speechBonus?{influenceSkill:{names:effect.skills??influencePotionSkills,value:effect.speechValue??1,trained:effect.speechBonus==='level'}}:{}),
    ...(effect.trance?{conditionStatus:'unconscious',globalMovementBlock:true,blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true}:{})
  },target.token,message.id,message.whisper,{castKarma:data.castKarma});
  return actor.name+' · '+note;
}

export async function finishPotionProjection(actor,effect,state,applyMarker){
  const rounds=Number.isSafeInteger(state.projectionWake)&&state.projectionWake>0?state.projectionWake:1;
  await applyMarker(actor,{name:'Poção de Projeção Astral',uuid:state.source,img:effect.img},{
    effectName:'Projeção Astral · atordoamento',reviewedLevel:state.effectLevel,useKey:'projecao-atordoamento',
    duration:rounds,unit:'rounds',conditionStatus:'stun',blocksSpells:true,blocksWeaponAttacks:true,globalMovementBlock:true,
    blocksTraining:true,effectNote:'Atordoado por '+rounds+' rodada(s) ao retomar os sentidos.'
  },null,effect.id,[]);
}
