import {spellResistance} from './spell-resistance.mjs';
import {advanceNecroDragonDisease} from './dragoes-efeitos.mjs';
import {advanceHydraVenom} from './veneno-hidra.mjs';
import {advancePoisonDust} from './po-venenoso-effects.mjs';
import {MODULE_ID} from './core.mjs';
import {damageAdjustment} from './elemental-protection.mjs';
import {wildPainImmune} from './selvageria.mjs';
import {penaltyChanges} from './resistance-penalties.mjs';
import {temporaryEHRemaining,temporaryResourceRemaining} from './temporary-eh.mjs';


const flag='flags.'+MODULE_ID+'.spellTimer';
const energyKey=(actor,resource)=>resource.toLowerCase()+(actor.type==='NPC'?'_npc':'');
const ef=actor=>actor.system[energyKey(actor,'EF')];
const defeated=actor=>actor.statuses?.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||ef(actor)?.value<0;

async function directPhysicalDamage(actor,amount) {
  const key=energyKey(actor,'EF'),value=actor.system[key]?.value;
  if(!Number.isFinite(value))throw Error('Confira a EF de '+actor.name+'.');
  await actor.update({['system.'+key+'.value']:value-amount});
}

async function resolveColdDrain(source,item,damage,message,applyMarker,hours=2) {
  const key=energyKey(source.actor,'EH'),{value,max}=source.actor.system[key];
  const normal=Math.min(damage,Math.max(0,max-value+temporaryEHRemaining(source.actor)));
  if(normal)await source.actor._aplicarDano({valor:normal,isCura:true,curaTipo:'EH',isCritico:false},source.object);
  const temporary=damage-normal;
  if(temporary)await applyMarker(source.actor,item,{
    effectName:item.name+' · EH excedente',effectNote:'O excedente de EH dura '+hours+' h.',
    reviewedLevel:1,markerKey:message.id,duration:hours,unit:'hours',
    resourceMode:'bonuses',bonuses:[{attribute:'EH',value:temporary}],temporaryEH:temporary
  },source.object,message.id,message.whisper);
}

async function infernalBodyLoss(actor,item,loss,level,late,applyMarker){
  const end=late?'Até a recompra do atributo':'Até Quebra de Encantos';
  await applyMarker(actor,item,{
    effectName:item.name+' · perda de Físico',effectNote:end,effectCondition:end,
    reviewedLevel:level,useKey:'infernal-body',markerKey:'infernal-body',
    resourceMode:'bonuses',bonuses:[{attribute:'FIS',value:-loss}]
  },null,null,[]);
}

async function adhereInfernal(item,c,token,automatic,message,applyMarker,karmaCost){
  const a=c.afterHit,actor=token.actor;
  if(!a.adhesion||defeated(actor))return;
  if(!automatic&&a.secondaryTest!=='none'){
    const kind=a.secondaryTest==='rf'?'Física':'Magía';
    const test=await spellResistance(actor,karmaCost?.force??c.fa,kind,{whisper:message.whisper,card:message});
    if(typeof test?.success!=='boolean')throw Error('Confira a resistência ao efeito secundário.');
    if(test.success)return;
  }
  const note='Perda de '+a.bleedEF+' EF por rodada. Se a EF ficar negativa, a mesa decide o socorro e a continuação da hemorragia.'+
    (a.offenseReminder?' A mesa verifica a restrição a ações ofensivas.':'');
  const applied=await applyMarker(actor,item,{
    effectName:item.name+' · hemorragia',effectNote:note,reviewedLevel:c.reviewedLevel,
    highestTierOnly:true,useKey:'infernal-bleed',markerKey:'infernal-bleed',
    duration:a.rounds,unit:'rounds',skillModifier:-a.actionLoss,combatModifier:-a.actionLoss,
    affliction:{infernal:true,amount:a.bleedEF,remaining:a.rounds,interval:15,damageElement:c.damageElement??'infernal',
      delayedLoss:a.bodyTiming==='end'?a.bodyLoss:0}
  },token,message.id,message.whisper);
  if(applied&&a.bodyLoss&&a.bodyTiming==='now')await infernalBodyLoss(actor,item,a.bodyLoss,c.reviewedLevel,false,applyMarker);
}

export async function resolveAfterHit(source,item,c,token,previousEF,result,damage,message,applyMarker,karmaCost) {
  if(!c.afterHit||!damage||result.critical)return;
  const actor=token.actor,hitEF=ef(actor).value<previousEF;
  if(c.afterHit.kind==='infernal')return adhereInfernal(item,c,token,hitEF||result.percent>=100,message,applyMarker,karmaCost);
  if(!hitEF&&result.percent<100)return;
  const mode=c.afterHit.kind;
  if(mode==='decay'&&wildPainImmune(actor))return;
  if(mode==='cold')await resolveColdDrain(source,item,Math.floor(c.damage*(c.afterHit.drainPercent??25)/100),message,applyMarker,c.afterHit.excessHours);
  if(defeated(actor)||mode==='cold'&&!hitEF)return;
  const test=c.afterHit.secondaryTest??(mode==='acid'?'rf':'rm');
  if(test!=='none'){
    const kind=test==='rf'?'Física':'Magía';
    const resistance=await spellResistance(actor,karmaCost?.force??c.fa,kind,{whisper:message.whisper,card:message});
    if(typeof resistance?.success!=='boolean')throw Error('O teste adicional de '+kind+' não retornou resultado.');
    if(resistance.success)return;
  }
  const rounds=mode==='acid'?(c.afterHit.corrosionRounds??3):mode==='cold'?(c.afterHit.fleeRounds??10):(c.afterHit.rounds??1);
  const note=mode==='acid'?'Dano direto na EF a cada rodada, durante '+rounds+' rodada(s).':
    mode==='cold'?'A vítima foge do evocador durante '+rounds+' rodada(s).':rounds+' rodada(s) de agonia.';
  await applyMarker(actor,item,{
    effectName:item.name+' · '+({acid:'corrosão',cold:'fuga',decay:'agonia'}[mode]),
    effectNote:note,reviewedLevel:c.reviewedLevel,markerKey:mode,duration:rounds,
    unit:'rounds',conditionStatus:mode==='decay'?'stun':undefined,
    affliction:mode==='acid'?{amount:c.afterHit.amount,interval:15,remaining:rounds,damageElement:c.damageElement??'acid'}:undefined
  },token,message.id,message.whisper);
}

export async function advanceAffliction(actor,effect,state,now,applyMarker) {
  const affliction=state.affliction;
  if(!affliction||effect.disabled||state.expired||!Number.isFinite(now))return;
  // Arredonde cada pulso antes de somar as rodadas que passaram no calendário.
  const perTick=()=>damageAdjustment(actor,affliction.damageElement,affliction.amount,affliction.damageTraits)?.damage??affliction.amount;
  if(affliction.infernal){
    const due=Math.min(affliction.remaining,Math.floor((now-affliction.nextAt)/affliction.interval)+1);
    if(!Number.isSafeInteger(due)||due<1)return;
    const remaining=affliction.remaining-due;
    if(affliction.amount&&!defeated(actor)){
      const amount=perTick();
      if(amount>0)await directPhysicalDamage(actor,Math.min(due,Math.floor(ef(actor).value/amount)+1)*amount);
    }
    await effect.update({[flag+'.affliction.remaining']:remaining,[flag+'.affliction.nextAt']:affliction.nextAt+due*affliction.interval});
    if(!remaining&&affliction.delayedLoss&&!defeated(actor)){
      const item=await fromUuid(state.source);
      if(item)await infernalBodyLoss(actor,item,affliction.delayedLoss,state.reviewedTier,true,applyMarker);
    }
    return;
  }
  if(affliction.pulses){
    if(!Number.isFinite(state.endsAt)||!Number.isFinite(state.startedAt)||actor.statuses?.has('dead')||(!affliction.stabilize&&defeated(actor)))return;
    const elapsed=Math.max(0,Math.min(now,state.endsAt)-state.startedAt);
    const changes={},ticks={...affliction.ticks};
    for(const [resource,pulse] of Object.entries(affliction.pulses)){
      const interval=pulse.interval*(state.sourceActor===actor.uuid?(affliction.selfFactor??1):1);
      if(!Number.isFinite(interval)||interval<=0||!(pulse.amount>=0))continue;
      const periods=affliction.roundUp?Math.ceil(elapsed/interval):Math.floor(elapsed/interval),due=periods-(ticks[resource]??0);
      if(due<=0)continue;
      ticks[resource]=periods;
      const key=energyKey(actor,resource),pool=actor.system[key];
      if(pool&&pool.value<pool.max)changes['system.'+key+'.value']=Math.min(pool.max,pool.value+due*pulse.amount);
    }
    if(Object.keys(ticks).some(k=>ticks[k]!==affliction.ticks?.[k])){
      await effect.update({[flag+'.affliction.ticks']:ticks});
      if(Object.keys(changes).length)await actor.update(changes);
    }
    return;
  }
  if(affliction.necroDragonWound)return advanceNecroDragonDisease(actor,effect,state,now);
  if(affliction.hydraVenom)return advanceHydraVenom(actor,effect,state,now);
  if(affliction.poisonDust)return advancePoisonDust(actor,effect,state,now,applyMarker);
  if(affliction.magmaRecovery){
    if(!Number.isFinite(affliction.nextAt)||now<affliction.nextAt)return;
    const pool=ef(actor);
    if(Number.isFinite(pool?.value)&&Number.isFinite(pool?.max)&&pool.value>-16&&pool.value<pool.max)
      await actor.update({['system.'+energyKey(actor,'EF')+'.value']:Math.min(pool.max,pool.value+affliction.magmaRecovery)});
    await effect.delete();
    return;
  }
  if(affliction.infection){
    if(ef(actor).value>=ef(actor).max||defeated(actor))await effect.delete();
    return;
  }
  if(defeated(actor)){await effect.update({disabled:true,[flag+'.expired']:true});return;}
  if(affliction.after&&now>=state.endsAt){
    await effect.update({disabled:true,[flag+'.expired']:true});
    if(ef(actor).value>=ef(actor).max)return;
    const source={uuid:state.source,name:effect.name,img:effect.img};
    const penalty=-affliction.after;
    await applyMarker(actor,source,{effectName:'Carne em Vermes · infecção',reviewedLevel:state.reviewedTier??1,
      markerKey:'infection',effectCondition:'Até recuperar toda a EF',effectNote:'A ferida continua infeccionada até recuperar toda a EF.',
      skillModifier:penalty,combatModifier:penalty,affliction:{infection:true}},
    null,null,[]);
    return;
  }
  const periods=Math.floor((now-affliction.nextAt)/affliction.interval)+1;
  if(affliction.recovery){
    if(!Number.isSafeInteger(periods)||periods<=0)return;
    const changes={};
    for(const [resource,perRound] of Object.entries(affliction.recovery)){
      const key=energyKey(actor,resource), pool=actor.system[key];
      if(!Number.isFinite(pool?.value)||!Number.isFinite(pool?.max))continue;
      const max=pool.max+temporaryResourceRemaining(actor,resource);
      if(pool.value<max)changes['system.'+key+'.value']=Math.min(max,pool.value+periods*perRound);
    }
    await effect.update({[flag+'.affliction.nextAt']:affliction.nextAt+periods*affliction.interval});
    if(Object.keys(changes).length)await actor.update(changes);
    return;
  }
  const amount=perTick();
  const steps=Math.min(affliction.remaining??Infinity,periods,
    amount>0?Math.floor(ef(actor).value/amount)+1:Infinity);
  if(!Number.isSafeInteger(steps)||steps<=0)return;
  if(amount>0)await directPhysicalDamage(actor,steps*amount);
  const remaining=affliction.remaining===undefined?undefined:affliction.remaining-steps;
  const expired=remaining===0||defeated(actor);
  const update={[flag+'.affliction.nextAt']:affliction.nextAt+steps*affliction.interval,
    ...(remaining===undefined?{}:{[flag+'.affliction.remaining']:remaining}),
    ...(expired?{disabled:true,[flag+'.expired']:true}:{})};
  if(affliction.worsens&&!expired){
    const combatModifier=(state.adjustments?.combat??-7)-steps;
    const skillModifier=(state.adjustments?.skill??-7)-steps;
    Object.assign(update,{[flag+'.adjustments.combat']:combatModifier,[flag+'.adjustments.skill']:skillModifier});
    update.changes=penaltyChanges({combatModifier,skillModifier});
  }
  await effect.update(update);
}

export function validLivingTarget(actor) {
  const {categoryCode,syncKey}=actor.flags?.tagmarSync??{};
  if(['MV','EL'].includes(categoryCode))return false;
  if(categoryCode!=='CC')return true;
  const identity=syncKey?.split(':')[1]?.normalize('NFD').replace(/\p{M}/gu,'');
  return !/^(arvores animadas|estatua animada|golem|eetam|monstro de argila)\b/.test(identity??'');
}
