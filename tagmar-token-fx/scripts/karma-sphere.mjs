import {commitPuppetProxy,puppetProxyContext} from './marionetes-misticas.mjs';
import {commitGuideProxy,guideProxyContext,rollbackGuideProxy} from './criado-guia.mjs';
import {replicaKarmaOwner} from './clones-arcanos.mjs';
import {duetKarmaCost,withDuetDebit} from './dueto-mistico.mjs';
import {availableSeedBed,prepareSeedDebit} from './muda-de-karma.mjs';
import {karmaSurcharge,creditStolenKarma} from './karma-interference.mjs';
import {MODULE_ID} from './core.mjs';
import {prepaidCopy,spendableCopy,spendPrepaidCopy} from './magia-copiada.mjs';
import {sacrificeBalance,sacrificeDebit} from './sacrificio-vital.mjs';
import {fieldModifiers,modulatedFA,modulatedPayment,nominalCapacity} from './modulacao-mistica.mjs';
import {calendarNow} from './timers.mjs';

export function sphereBalance(timer) {
  const pool=timer?.karmaSphere;
  if(!pool)return 0;
  const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
  if(!Number.isFinite(now))return 0;
  return Math.max(0,pool.balance-Math.max(0,Math.floor((now-pool.started)/pool.decay)));
}

export const activeKarmaSphere=actor=>actor?.effects.find(e=>!e.disabled&&e.getFlag(MODULE_ID,'spellTimer')?.karmaSphere);

export function fxKarmaLimits(native,item,excludeSphere=false) {
  const guide=guideProxyContext(item)??puppetProxyContext(item);
  if(guide){
    const limits=native.spellKarmaLimits(guide.original);
    const spellLimit=Number(guide.original.system.nivel)||0;
    const actorLimit=guide.original.type==='NPC'?spellLimit:Math.min(limits.stage,spellLimit);
    return {...limits,max:Math.min(actorLimit,nominalCapacity(item,limits.available)),guide};
  }
  const limits=native.spellKarmaLimits(item);
  const owner=replicaKarmaOwner(item.actor);
  if(owner){
    const path=owner.type==='NPC'?'system.karma_npc.value':'system.karma.value';
    const available=native.personalPools?.(owner).available??(Number(foundry.utils.getProperty(owner,path))||0);
    const spellLimit=Number(item.system.nivel)||0;
    const actorLimit=owner.type==='NPC'?spellLimit:Math.min(limits.stage,spellLimit);
    return {...limits,max:Math.min(actorLimit,nominalCapacity(item,available)),available,path,replicaOwner:owner.uuid};
  }
  const effect=excludeSphere?null:activeKarmaSphere(item.actor);
  const sphere=sphereBalance(effect?.getFlag(MODULE_ID,'spellTimer'));
  const seed=availableSeedBed(item.actor);
  const bed=seed?.bed.balance??0,reserve=sacrificeBalance(item.actor);
  const spellLimit=Number(item.system.nivel)||0;
  const actorLimit=item.actor?.type==='NPC'?spellLimit:Math.min(limits.stage,spellLimit);
  return {...limits,effect,sphere,seed,reserve,max:Math.min(actorLimit,nominalCapacity(item,limits.available+sphere+bed+reserve))};
}

export function fxKarmaCost(native,item,level,spent,excludeSphere=false) {
  const field=fieldModifiers(item),guide=guideProxyContext(item)??puppetProxyContext(item);
  if(guide){
    const {guide:_validated,...limits}=fxKarmaLimits(native,item,excludeSphere);
    if(!native.availableSpellEffects(item).includes(level)||!Number.isSafeInteger(spent)||spent<level||spent>limits.max)
      throw Error('Confira o efeito e o saldo do místico vinculado ao criado-guia.');
    return {...limits,guide,spent:modulatedPayment(item,spent),effectLevel:level,force:modulatedFA(item,native.spellAttackForce(guide.original,spent))};
  }
  if(replicaKarmaOwner(item.actor)){
    const limits=fxKarmaLimits(native,item,excludeSphere);
    if(!native.availableSpellEffects(item).includes(level)||!Number.isSafeInteger(spent)||spent<level||spent>limits.max)
      throw Error('Confira o efeito, o Estágio e o Karma do evocador original.');
    return {...limits,effectLevel:level,spent:modulatedPayment(item,spent),force:modulatedFA(item,native.spellAttackForce(item,spent))};
  }
  if((field.cost||sacrificeBalance(item.actor))&&!prepaidCopy(item)){
    const limits=fxKarmaLimits(native,item,excludeSphere);
    if(!native.availableSpellEffects(item).includes(level)||!Number.isSafeInteger(spent)||spent<level||spent>limits.max)
      throw Error('Confira efeito, Estágio e o Karma com a interferência da área.');
    const payment=modulatedPayment(item,spent),sacrificeDraw=Math.min(payment,limits.reserve),seedDraw=Math.min(payment-sacrificeDraw,limits.seed?.bed.balance??0);
    return duetKarmaCost(item,{...limits,copy:spendableCopy(item),effectLevel:level,nominal:spent,spent:payment,sacrificeDraw,
      force:modulatedFA(item,native.spellAttackForce(item,spent)),seedDraw,sphereDraw:Math.max(0,payment-sacrificeDraw-seedDraw-limits.available)});
  }
  const cost=baseFxKarmaCost(native,item,level,spent,excludeSphere);
  return field.force?{...cost,force:modulatedFA(item,cost.force)}:cost;
}

function baseFxKarmaCost(native,item,level,spent,excludeSphere=false) {
  const limits=fxKarmaLimits(native,item,excludeSphere);
  const prepaid=prepaidCopy(item);
  if(prepaid){
    const data=prepaid.getFlag(MODULE_ID,'spellTimer').copiedSpell;
    if(level!==data.tier||spent!==data.tier)throw Error('A cópia usa o Karma reservado para o efeito observado.');
    return {...limits,prepaid,effectLevel:level,available:data.uses*data.tier,force:data.storedExactForce??native.spellAttackForce(item,data.prepaidForce??spent),spent};
  }
  const copy=spendableCopy(item);
  if(limits.seed){
    if(!native.availableSpellEffects(item).includes(level)||!Number.isSafeInteger(spent)||spent<level||spent>limits.max)
      throw Error('Confira nível, Karma e Estágio do evocador.');
    const seedDraw=Math.min(spent,limits.seed.bed.balance);
    return duetKarmaCost(item,{...limits,copy,effectLevel:level,spent,force:native.spellAttackForce(item,spent),seedDraw});
  }
  if(spent<=limits.available||!limits.sphere)return duetKarmaCost(item,{...native.spellCastCost(item,level,spent),copy,effectLevel:level});
  if(!native.availableSpellEffects(item).includes(level)||!Number.isSafeInteger(spent)||spent<level||spent>limits.max)
    throw Error('Confira o nível do efeito, o saldo de Karma e o Estágio do evocador.');
  return duetKarmaCost(item,{...limits,force:native.spellAttackForce(item,spent),spent,effectLevel:level,sphereDraw:spent-limits.available,copy});
}

async function debitPlan(actor, cost, total) {
  const native=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
  if(native.paymentPlan)return native.paymentPlan(actor,total,cost.paymentMode);
  const value=Number(foundry.utils.getProperty(actor,cost.path));
  if(!Number.isFinite(value)||value<total)throw Error('Karma insuficiente.');
  return {changes:{[cost.path]:value-total},before:{[cost.path]:value}};
}

export async function payFxKarma(actor,cost,otherChanges={},reserve=0){
  const extra=karmaSurcharge(actor,cost.effectLevel??cost.spent);
  if(cost.guide){
    const {guide}=cost,payment=cost.spent+extra;
    const plan=await debitPlan(guide.owner,cost,payment+reserve),paymentChanges=plan.changes;
    const before=guide.unlimited?await commitPuppetProxy(guide,paymentChanges):await commitGuideProxy(guide,paymentChanges);
    try{if(Object.keys(otherChanges).length)await actor.update(otherChanges);}
    catch(error){
      if(guide.unlimited)await guide.owner.update(plan.before);
      else await rollbackGuideProxy(guide.owner,before,plan.before);
      throw error;
    }
    await creditStolenKarma(actor,payment);
    return;
  }
  if(cost.replicaOwner){
    const owner=replicaKarmaOwner(actor);
    const payment=cost.spent+extra;
    if(owner?.uuid!==cost.replicaOwner)
      throw Error('O Karma do evocador original é insuficiente.');
    const plan=await debitPlan(owner,cost,payment+reserve);
    if(Object.keys(plan.changes).length)await owner.update(plan.changes);
    try{if(Object.keys(otherChanges).length)await actor.update(otherChanges);}
    catch(error){await owner.update(plan.before);throw error;}
    await creditStolenKarma(actor,payment);
    return;
  }
  const sacrificeDraw=cost.prepaid?0:cost.sacrificeDraw??0;
  if(sacrificeDraw)otherChanges={...otherChanges,...sacrificeDebit(actor,sacrificeDraw)};
  let payment=sacrificeDraw?{...cost,spent:cost.spent-sacrificeDraw}:cost;
  if(extra||cost.seedDraw){
    if(cost.prepaid){
      otherChanges={...otherChanges,...(await debitPlan(actor,cost,extra)).changes};
    }else{
      const needed=cost.spent+extra-sacrificeDraw-(cost.seedDraw??0);
      const effect=cost.effect??activeKarmaSphere(actor);
      const available=cost.available,sphere=effect?sphereBalance(effect.getFlag(MODULE_ID,'spellTimer')):0;
      const draw=Math.max(0,needed-available);
      if(draw>sphere||reserve>available-(needed-draw))
        throw Error('Karma insuficiente para a interferência (+ '+extra+').');
      payment={...cost,spent:needed,effect,sphereDraw:draw};
    }
  }
  await withDuetDebit(actor,cost,otherChanges,changes=>
    cost.seedDraw?prepareSeedDebit(actor,cost.seed.bed.id,cost.seedDraw,()=>payBaseKarma(actor,payment,changes,reserve)):
      payBaseKarma(actor,payment,changes,reserve));
  await creditStolenKarma(actor,(cost.prepaid?0:cost.spent)+extra);
}

async function payBaseKarma(actor,cost,otherChanges,reserve){
  if(!Number.isSafeInteger(reserve)||reserve<0||reserve>cost.available-(cost.spent-(cost.sphereDraw??0)))
    throw Error('Karma insuficiente para reservar os usos.');
  if(cost.prepaid){
    if(reserve)throw Error('Uma magia copiada não pode gerar uma nova reserva.');
    if(Object.keys(otherChanges).length)await actor.update(otherChanges);
    await spendPrepaidCopy(cost.prepaid,cost.spent);
    return;
  }
  if(cost.copy&&(!actor.effects.has(cost.copy.id)||cost.copy.disabled))throw Error('A magia armazenada já foi usada.');
  if(!cost.sphereDraw){
    const changes={...otherChanges,...(await debitPlan(actor,cost,cost.spent+reserve)).changes};
    if(Object.keys(changes).length)await actor.update(changes);
    if(cost.copy)await cost.copy.delete();
    return;
  }
  const flag=`flags.${MODULE_ID}.spellTimer.karmaSphere.balance`;
  const timer=cost.effect?.getFlag(MODULE_ID,'spellTimer');
  if(!timer||cost.effect.disabled||sphereBalance(timer)<cost.sphereDraw)throw Error('O saldo da esfera mudou antes da evocação.');
  await cost.effect.update({[flag]:timer.karmaSphere.balance-cost.sphereDraw});
  try{
    const changes={...otherChanges,...(await debitPlan(actor,cost,cost.spent-cost.sphereDraw+reserve)).changes};
    if(Object.keys(changes).length)await actor.update(changes);
  }
  catch(error){await cost.effect.update({[flag]:timer.karmaSphere.balance});throw error;}
  if(cost.copy)await cost.copy.delete();
}
