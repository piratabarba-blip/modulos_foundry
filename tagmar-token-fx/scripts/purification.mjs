import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const known = new Set(['modificar espirito','odio','maldicoes','azar','possessao','amizade']);
const fold = value => String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase('pt-BR');

function active(effect) {
  const timer=effect.getFlag(MODULE_ID,'spellTimer');
  if(!timer||effect.disabled||effect.isSuppressed||timer.expired||timer.endedByRM||timer.nonmagicalPower)return null;
  const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(timer.endsAt)&&(!Number.isFinite(now)||now>=timer.endsAt)?null:timer;
}

const stamp=e=>e.getFlag(MODULE_ID,'spellTimer');
const fPath='flags.'+MODULE_ID+'.spellTimer.';
const current=t=>t.clock==='world'?game.time.worldTime:calendarNow(game);
const hexNames=new Set(['azar','pesadelo','maldicoes','maldicao da justica','pocao da maldicao']);
function ailment(t,name){
  if(!t||t.natureClean||t.ritualRequest)return;
  const poison=t.venomRank??(t.affliction?.hydraVenom?5:null);
  if(Number.isInteger(poison)&&poison>0)return {poison};
  const ill=t.diseaseRank??t.disease;
  if(ill||t.affliction?.infection)return {ill:typeof ill==='number'?ill:true};
  if(t.curse||t.bloodCurseHit||t.badLuck||t.badLuckPending||hexNames.has(fold(name).replace(/\s+\d+$/,'')))
    return {hex:Number.isFinite(t.endsAt)||t.duration&&!t.effectCondition?'timed':'all'};
}
function covers(rule,meta){
  if(!rule||!meta)return false;
  if(meta.poison)return meta.poison<=rule.poison;
  if(meta.ill)return rule.ill===true||Array.isArray(rule.ill)&&rule.ill.includes(meta.ill);
  return rule.hex==='all'||rule.hex==='timed'&&meta.hex==='timed';
}
export function natureProtection(actor,c,item){
  const info=ailment(c,item?.name);
  return !!info&&actor.effects.some(e=>covers(active(e)?.natureClean?.ward,info));
}
export async function expelNatural(actor,clear){
  const ids=actor.effects.filter(e=>{
    const t=stamp(e);
    if(!t||t.expired||e.disabled||e.isSuppressed||!covers(clear,ailment(t,e.name)))return false;
    return !Number.isFinite(t.endsAt)||current(t)<t.endsAt;
  }).map(e=>e.id);
  if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
}
export async function stallNatural(actor,id,seconds){
  for(const e of actor.effects){
    const t=stamp(e);
    if(!ailment(t,e.name)||e.disabled||e.isSuppressed||t.expired||t.natureDelay)continue;
    const start=current(t);
    if(!Number.isFinite(start)||!['affliction','creatureState'].some(k=>Number.isFinite(t[k]?.nextAt)))continue;
    await e.update({[fPath+'natureDelay']:{id,start,seconds}});
  }
}
export async function releaseNatural(e,cancel=false){
  const t=stamp(e),pause=t?.natureDelay;
  if(!pause)return false;
  const msg=game.messages.get(pause.id),now=current(t);
  if(!cancel&&msg?.getFlag(MODULE_ID,'castRequest')?.status==='preparing'&&now<pause.start+pause.seconds)return true;
  const delay=Number.isFinite(now)?Math.max(0,Math.min(pause.seconds,now-pause.start)):0;
  const patch={[fPath+'-=natureDelay']:null};
  for(const key of ['affliction','creatureState'])if(Number.isFinite(t[key]?.nextAt))patch[fPath+key+'.nextAt']=t[key].nextAt+delay;
  await e.update(patch);return false;
}
export function registerNatureProtection(){
  Hooks.on('preCreateActiveEffect',e=>{
    const actor=e.parent,t=stamp(e);
    if(t&&actor?.documentName==='Actor'&&natureProtection(actor,t,e))return false;
  });
}

export async function soulEffects(actor, level) {
  const result=[];
  for(const effect of actor.effects) {
    const timer=active(effect);
    if(!timer||typeof timer.source!=='string')continue;
    const original=await fromUuid(timer.source);
    if(original?.type!=='Magia')continue;
    const tier=timer.effectLevel??timer.reviewedTier;
    if(level===undefined||Number.isSafeInteger(tier)&&tier<=level&&known.has(fold(original.name)))
      result.push(effect);
  }
  return result;
}

export function protectedSoul(actor, item, tier) {
  if(item.type!=='Magia'||!Number.isSafeInteger(tier)||!known.has(fold(item.name)))return false;
  return actor.effects.some(effect=>{
    const ward=active(effect)?.purityWard;
    return Number.isSafeInteger(ward)&&tier<=ward;
  });
}
