import {fxEnabled} from './fx-enabled.mjs';
import {commitPuppetProxy,puppetProxyContext} from './marionetes-misticas.mjs';
import {commitGuideProxy,guideProxyContext,rollbackGuideProxy} from './criado-guia.mjs';
import {replicaKarmaOwner} from './clones-arcanos.mjs';
import {duetKarmaCost,withDuetDebit,mutualLenders} from './dueto-mistico.mjs';
import {availableSeedBed,prepareSeedDebit} from './muda-de-karma.mjs';
import {karmaSurcharge,creditStolenKarma} from './karma-interference.mjs';
import {powerDiscount} from './centro-de-poder.mjs';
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
  return Math.max(0,pool.balance-(pool.loss??1)*Math.max(0,Math.floor((now-pool.started)/pool.decay)));
}

export const activeKarmaSphere=actor=>actor?.effects.find(e=>{
  const t=e.getFlag(MODULE_ID,'spellTimer'),p=t?.karmaSphere;
  if(e.disabled||!p||t.expired||p.editable&&!sphereBalance(t))return false;
  if(!p.reach)return true;
  const scene=canvas.scene;
  return scene?.id===p.sceneId&&scene.tokens.some(d=>d.actor?.uuid===actor.uuid&&
    Math.hypot(d.x-p.x,d.y-p.y)<=p.reach*scene.grid.size/scene.grid.distance+0.001);
});

const conversionKey='convertedKarma';
const conversionPath='flags.'+MODULE_ID+'.'+conversionKey;
const manaPath=a=>'system.'+(a.type==='NPC'?'karma_npc':'karma');
const charge=e=>e?.getFlag(MODULE_ID,'spellTimer')?.conversionField;

export function conversionReady(actor,kind){
  return actor.effects.find(e=>{
    if(e.disabled||!charge(e)?.[kind])return false;
    const t=e.getFlag(MODULE_ID,'spellTimer'),now=t.clock==='world'?game.time.worldTime:calendarNow(game);
    return !t.expired&&Number.isFinite(now)&&now<t.endsAt;
  });
}

export async function convertIncoming(actor,kind,spent,seen){
  const effect=conversionReady(actor,kind);
  if(!effect||!Number.isSafeInteger(spent)||spent<=0||seen.has(actor.uuid))return '';
  const rule=charge(effect),path=manaPath(actor),pool=foundry.utils.getProperty(actor,path);
  const current=Number(pool?.value),max=Number(pool?.max);
  if(!Number.isFinite(current)||!Number.isFinite(max)||max<1)return '';
  const free=Math.max(0,max-current);
  const gain=Math.min(rule.cap,spent,rule.overflow?spent:free);
  if(!gain)return '';
  const changes={[path+'.value']:current+gain};
  if(gain>free)changes[conversionPath]=(actor.getFlag(MODULE_ID,conversionKey)??0)+gain-free;
  await actor.update(changes);
  seen.add(actor.uuid);
  return ' · Conversão Energética +'+gain+' Karma';
}

export function registerConversion(enqueue,isGM){
  if(!fxEnabled())return;
  Hooks.on('preUpdateActor',(actor,changes)=>{
    const extra=actor.getFlag(MODULE_ID,conversionKey);
    if(!extra||foundry.utils.getProperty(changes,conversionPath)===0)return;
    const path=manaPath(actor)+'.value',read=foundry.utils.getProperty;
    const spent=Number(read(actor,path))-Number(read(changes,path));
    if(spent>0)foundry.utils.setProperty(changes,conversionPath,Math.max(0,extra-spent));
  });
  const release=e=>{
    if(!isGM()||!charge(e))return;
    const a=e.parent;
    void enqueue(async()=>{
      if(!a||a.effects.some(f=>!f.disabled&&charge(f)&&!f.getFlag(MODULE_ID,'spellTimer').expired))return;
      const extra=a.getFlag(MODULE_ID,conversionKey);
      if(!extra)return;
      const path=manaPath(a),pool=foundry.utils.getProperty(a,path);
      const loss=Math.min(extra,Math.max(0,Number(pool.value)-Number(pool.max)));
      await a.update({[conversionPath]:0,...(loss?{[path+'.value']:pool.value-loss}:{})});
    });
  };
  Hooks.on('deleteActiveEffect',release);
  Hooks.on('updateActiveEffect',e=>{if(e.disabled||e.getFlag(MODULE_ID,'spellTimer')?.expired)release(e)});
}

function imprintContext(item,level){
  const stamp=item?.getFlag?.(MODULE_ID,'animatedSpell');
  const effect=item?.actor?.effects.find(e=>!e.disabled&&e.getFlag(MODULE_ID,'imprint')?.itemId===item.id&&e.getFlag(MODULE_ID,'spellTimer')?.markerKey===stamp?.id);
  const link=effect?.getFlag(MODULE_ID,'imprint'),timer=effect?.getFlag(MODULE_ID,'spellTimer');
  const now=timer?.clock==='world'?game.time.worldTime:calendarNow(game);
  if(!stamp||!link||level!==link.level||level!==stamp.level||!Number.isFinite(now)||timer.expired||Number.isFinite(timer.endsAt)&&timer.endsAt<=now)
    throw Error('A magia gravada não está ativa neste nível.');
  if(link.readyAt>now)throw Error('Aguarde o intervalo da Animação Mágica.');
  return {effect,link,now};
}

export function fxKarmaLimits(native,item,excludeSphere=false) {
  const stamp=item.getFlag?.(MODULE_ID,'animatedSpell');
  if(stamp)return {max:stamp.level,available:stamp.level,stage:stamp.level};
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

// The native preview assumes that all of the nominal Karma comes from the personal pool.
export function previewCenterDebit(root,item,spent,automatic){
  const active=automatic&&powerDiscount(item)>0&&!item.getFlag?.(MODULE_ID,'animatedSpell')&&!prepaidCopy(item);
  const preview=root.querySelector('[data-payment-preview]');
  if(preview&&active){preview.hidden=true;preview.dataset.centerPreview='1'}
  else if(preview?.dataset.centerPreview){preview.hidden=false;delete preview.dataset.centerPreview}
  return active&&Number.isSafeInteger(spent)?' · Centro de Poder · débito '+modulatedPayment(item,spent):'';
}

export function mutualEligible(item,rule){
  return item?.type==='Magia'&&rule&&!rule.sphere&&!rule.manualOnly&&!rule.innatePower&&!rule.freeActivation&&!rule.enchantment&&
    !rule.terrainZone&&!rule.transport&&!rule.mutualPool&&!item.getFlag?.(MODULE_ID,'animatedSpell')&&!prepaidCopy(item)&&
    !guideProxyContext(item)&&!puppetProxyContext(item)&&!replicaKarmaOwner(item.actor);
}
export function mutualKarmaCost(native,item,level,spent,rule,source,id){
  const partner=mutualLenders(item.actor,source,level).find(p=>p.id===id);
  const limits=native.spellKarmaLimits(item);
  if(!partner||!mutualEligible(item,rule)||!native.availableSpellEffects(item).includes(level)||!Number.isSafeInteger(spent)||
      spent<level||spent>Math.min(partner.available,Number(item.system.nivel),item.actor.type==='NPC'?Infinity:limits.stage))
    throw Error('Confira nível, alcance e saldo da Mutualidade.');
  return {...limits,available:partner.available,spent:modulatedPayment(item,spent),effectLevel:level,
    force:modulatedFA(item,native.spellAttackForce(item,spent)),mutual:{id,token:source.id}};
}

export function fxKarmaCost(native,item,level,spent,excludeSphere=false) {
  if(item.getFlag?.(MODULE_ID,'animatedSpell')){
    if(level!==spent)throw Error('Use o nível gravado na ficha.');
    imprintContext(item,level);
    return {spent,force:native.spellAttackForce(item,level),effectLevel:level,imprint:{itemId:item.id}};
  }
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
  const discount=powerDiscount(item);
  if((discount||field.cost||sacrificeBalance(item.actor))&&!prepaidCopy(item)){
    const limits=fxKarmaLimits(native,item,excludeSphere);
    if(!native.availableSpellEffects(item).includes(level)||!Number.isSafeInteger(spent)||spent<level||spent>limits.max)
      throw Error('Confira efeito, Estágio e o Karma com a interferência da área.');
    const payment=modulatedPayment(item,spent),sacrificeDraw=Math.min(payment,limits.reserve),seedDraw=Math.min(payment-sacrificeDraw,limits.seed?.bed.balance??0);
    return duetKarmaCost(item,{...limits,copy:spendableCopy(item),effectLevel:level,nominal:spent,spent:payment,sacrificeDraw,...(discount?{centerUsed:Math.min(discount,Math.ceil(spent*(1-(field.cost??0)*0.5)))}:{}),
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
  if(cost.imprint){
    const {effect,link,now}=imprintContext(actor.items.get(cost.imprint.itemId),cost.effectLevel);
    await effect.setFlag(MODULE_ID,'imprint',{...link,readyAt:now+link.cooldown*15});
    try{if(Object.keys(otherChanges).length)await actor.update(otherChanges)}
    catch(error){await effect.setFlag(MODULE_ID,'imprint',{...link,readyAt:link.readyAt??0});throw error}
    return;
  }
  const extra=karmaSurcharge(actor,cost.effectLevel??cost.spent);
  if(cost.mutual){
    const p=mutualLenders(actor,{id:cost.mutual.token},cost.effectLevel).find(p=>p.id===cost.mutual.id);
    const total=cost.spent+extra;
    if(!p||!Number.isSafeInteger(total)||total<0||p.available<total||reserve)
      throw Error('Confira o elo e o saldo do parceiro. Reservas extras exigem pagamento próprio.');
    const path=manaPath(p.actor)+'.value';
    if(total)await p.actor.update({[path]:p.available-total});
    try{if(Object.keys(otherChanges).length)await actor.update(otherChanges)}
    catch(err){if(total)await p.actor.update({[path]:p.available});throw err}
    await creditStolenKarma(actor,total);return;
  }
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
  if(timer.karmaSphere.editable&&!sphereBalance(cost.effect.getFlag(MODULE_ID,'spellTimer')))await cost.effect.delete();
  if(cost.copy)await cost.copy.delete();
}
