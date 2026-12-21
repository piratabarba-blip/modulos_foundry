import {MODULE_ID} from './core.mjs';
import {managedHydraRule,managedAffinity} from './damage-affinities.mjs';
import {calendarNow} from './timers.mjs';
import {reviewedRule} from './reviewed-spells.mjs';

const interval=8*3600;
const flag='flags.'+MODULE_ID+'.spellTimer';
const escape=value=>foundry.utils.escapeHTML(String(value));
const timer=e=>e?.getFlag(MODULE_ID,'spellTimer');
const now=t=>t?.clock==='world'?game.time.worldTime:calendarNow(game)??game.time.worldTime;
const active=e=>{
  const t=timer(e);
  return !!t&&!e.disabled&&!e.isSuppressed&&!t.expired&&(!Number.isFinite(t.endsAt)||now(t)<t.endsAt);
};
const rankOf=t=>Number(t?.venomRank??(t?.affliction?.hydraVenom?5:0));

export function venomRF(actor,rank){
  if(!Number.isInteger(rank)||rank<1)return 0;
  return Math.max(0,...actor.effects.filter(e=>timer(e)?.venomWard&&active(e)).map(e=>{
    const s=timer(e).venomWard;
    return rank<=Number(s.wardRank)?s.wardBonus:0;
  }));
}

export async function resumePoisons(actor){
  for(const e of actor.effects){
    const t=timer(e),pause=t?.poisonPause;
    if(!pause)continue;
    const ward=actor.effects.get(pause.ward);
    if(ward&&active(ward)&&timer(ward)?.venomWard&&now(t)<pause.until)continue;
    const at=Math.min(now(t),pause.until);
    const expired=t.expired||Number.isFinite(t.endsAt)&&t.endsAt<=now(t);
    const update={disabled:!!expired,[flag+'.-=poisonPause']:null};
    if(expired)update[flag+'.expired']=true;
    for(const key of ['affliction','creatureState']){
      const next=t[key]?.nextAt;
      if(Number.isFinite(next))update[flag+'.'+key+'.nextAt']=next+Math.max(0,at-pause.start);
    }
    await e.update(update);
  }
}

export async function retestPoisons(actor,whisper){
  const ward=actor.effects.find(e=>timer(e)?.venomWard&&active(e));
  const w=timer(ward),s=w?.venomWard;
  if(!w)return;
  for(const e of actor.effects){
    const t=timer(e),rank=rankOf(t);
    if(!rank||(!active(e)&&!t.poisonPause)||t.expired)continue;
    const force=s.wardForce||t.affliction?.initialForce||t.affliction?.force||t.creatureState?.fx?.first||
      (t.creatureState?.kind==='pazuzu-venom'?9:0);
    let passed=false;
    if(s.wardRetest&&rank<=Number(s.wardRank)&&force>0){
      const answer=await actor._rollResistencia(force,'Física',{whisper,venomRank:rank});
      passed=answer?.success===true;
    }
    const linked=t.affliction?.hydraVenom&&t.source?actor.effects.filter(child=>
      timer(child)?.useKey==='veneno-hidra-paralisia'&&timer(child).source===t.source&&
      (active(child)||timer(child).poisonPause)):[];
    if(passed){
      for(const part of [e,...linked]){
        const clock=timer(part);
        await part.update({disabled:true,[flag+'.poisonPause']:{
          ward:ward.id,start:clock.poisonPause?.start??now(clock),until:now(clock)+w.endsAt-now(w)}});
      }
      await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper,content:'<p>Mitridatismo · '+escape(e.name)+' suspenso durante a proteção.</p>'});
    }else if(t.poisonPause){
      for(const part of [e,...linked])if(timer(part)?.poisonPause)await part.update({[flag+'.poisonPause.until']:now(timer(part))});
    }
  }
  await resumePoisons(actor);
}

export function hydraVenomForce(heads,s={}){
  if(!Number.isSafeInteger(heads)||heads<1||heads>100)throw Error('Informe de 1 a 100 cabeças ativas.');
  return (s.hydraBase??8)+(s.hydraPlus??2)*Math.max(0,heads-(s.hydraHeads??5));
}

export async function resolveHydraVenom({item,target,heads,message,applyMarker,settings:s={}}){
  if(!target?.actor)throw Error('Marque uma ficha para o veneno.');
  const actor=target.actor,force=hydraVenomForce(heads,s),rank=Number(s.poisonRank??5);
  const path='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[path]:'running'});
  try{
    const result=s.hydraTest===false?{success:false}:await actor._rollResistencia(force,'Física',{whisper:message.whisper,venomRank:rank});
    if(typeof result?.success!=='boolean')throw Error('O teste inicial de RF não retornou resultado.');
    const current=actor.effects.find(e=>timer(e)?.affliction?.hydraVenom&&(active(e)||timer(e)?.poisonPause));
    const change=result.success?s.hydraPass??-3:s.hydraMiss??-6;
    const duration=result.success?s.hydraDizzy??86400:s.duration??7;
    if(!current||!result.success)await applyMarker(actor,item,{
      effectName:'Veneno da Hidra · '+(result.success?'tontura':'envenenamento'),reviewedLevel:1,useKey:'veneno-hidra',
      duration,unit:result.success?'seconds':s.unit??'days',nonmagicalPower:true,
      combatModifier:change,influenceSkill:{value:change,attributes:['FOR','FIS','AGI']},
      ...(result.success?{}:{venomRank:rank,conditionStatus:'poisoned',affliction:{hydraVenom:true,
        interval:s.hydraRepeat===false?null:s.hydraPeriod??interval,force:s.hydraAfter??16,initialForce:force,
        rise:s.hydraRise??1,limit:s.hydraLimit??3,failures:timer(current)?.affliction.failures??0,whisper:[...message.whisper]}}),
      effectNote:'Ajuste físico · '+change+'. '+(s.note??'A mesa acompanha o descanso e a cura.')
    },target,message.id,message.whisper);
    if(!result.success&&(s.hydraFreeze??1)>0)await applyMarker(actor,item,{
      effectName:'Veneno da Hidra · paralisia',reviewedLevel:1,useKey:'veneno-hidra-paralisia',duration:s.hydraFreeze??1,unit:'rounds',
      conditionStatus:'paralysis',blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,blocksMovement:true,nonmagicalPower:true
    },target,message.id,message.whisper);
    const verdict=s.hydraTest===false?'sem RF inicial':(result.success?'passou':'falhou')+' na RF contra FA '+force;
    await message.update({[path]:'done',content:'<p>'+escape(target.name)+' · Veneno da Hidra · '+verdict+'.</p>'});
  }catch(error){
    await message.update({[path]:'interrupted'});throw error;
  }
}

export async function advanceHydraVenom(actor,effect,state,now){
  const venom=state.affliction;
  if(actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))return;
  let {nextAt,force,failures}=venom;
  const period=venom.interval??interval;
  if(!(period>0)||venom.interval===null)return;
  while(Number.isFinite(nextAt)&&nextAt<=now&&nextAt<=state.endsAt){
    const result=await actor._rollResistencia(force,'Física',{whisper:venom.whisper,venomRank:rankOf(state)});
    if(typeof result?.success!=='boolean')throw Error('A RF da Hidra não retornou resultado.');
    failures+=result.success?0:1;
    force+=venom.rise??1;
    nextAt+=period;
    await effect.update({[flag+'.affliction.nextAt']:nextAt,[flag+'.affliction.force']:force,[flag+'.affliction.failures']:failures});
    if((venom.limit??3)>0&&failures>=(venom.limit??3)){
      await actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
      await effect.update({disabled:true,[flag+'.expired']:true});
      await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper:venom.whisper,
        content:'<p>'+escape(actor.name)+' morreu após '+failures+' falhas de RF contra o Veneno da Hidra.</p>'});
      return;
    }
  }
}

export function hydraHeadCount(actor,fallback=5){
  const recorded=actor?.getFlag(MODULE_ID,'hydraHeads');
  const original=Number(actor?.name.match(/\bhidra\s*\(?(\d+)\s+cabeças\b/iu)?.[1]);
  return Number.isSafeInteger(recorded)?recorded:Number.isSafeInteger(original)?original:fallback;
}

function hydraReduction(actor){
  const managed=managedHydraRule(actor);
  if(managed!==undefined)return !managed?0:managed.mode==='weak'?-managed.percent:managed.percent;
  const item=actor?.items?.find(i=>i.type==='Magia'&&/^resistência \(pe - hidra\)$/iu.test(i.name.trim()));
  if(!item)return 0;
  const s=reviewedRule(item,1)?.hydraArmor;
  if(!s&&actor.type!=='NPC')return 0;
  return hydraHeadCount(actor,s?.shellDefault??5)>=(s?.shellStart??9)?s?.shellPercent??25:0;
}
export const hasHydraArmor=actor=>hydraReduction(actor)>0;
export const reduceHydraDamage=(actor,damage)=>damage>0&&!managedAffinity(actor,'allAttacks')?Math.ceil(damage*(100-hydraReduction(actor))/100):damage;
export async function setHydraHeads(item,heads,message){
  hydraVenomForce(heads);
  await item.actor.setFlag(MODULE_ID,'hydraHeads',heads);
  const pct=hydraReduction(item.actor);
  await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',
    content:'<p>Hidra com '+heads+' cabeças. '+(pct?(pct>0?'Redução de ':'Aumento de ')+Math.abs(pct)+'% no dano dos ataques.':'As escamas não reduzem o dano dos ataques.')+'</p>'});
}

