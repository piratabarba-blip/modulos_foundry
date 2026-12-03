import {spellResistance} from './spell-resistance.mjs';
import {advanceNecroDragonDisease} from './dragoes-efeitos.mjs';
import {advanceHydraVenom} from './veneno-hidra.mjs';
import {advancePoisonDust} from './po-venenoso-effects.mjs';
import {MODULE_ID} from './core.mjs';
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

async function resolveColdDrain(source,item,damage,message,applyMarker) {
  const key=energyKey(source.actor,'EH'),{value,max}=source.actor.system[key];
  const normal=Math.min(damage,Math.max(0,max-value+temporaryEHRemaining(source.actor)));
  if(normal)await source.actor._aplicarDano({valor:normal,isCura:true,curaTipo:'EH',isCritico:false},source.object);
  const temporary=damage-normal;
  if(temporary)await applyMarker(source.actor,item,{
    effectName:item.name+' · EH excedente',effectNote:'O excedente de EH dura duas horas.',
    reviewedLevel:1,markerKey:message.id,duration:2,unit:'hours',
    resourceMode:'bonuses',bonuses:[{attribute:'EH',value:temporary}],temporaryEH:temporary
  },source.object,message.id,message.whisper);
}

export async function resolveAfterHit(source,item,c,token,previousEF,result,damage,message,applyMarker,karmaCost) {
  if(!c.afterHit||!damage||result.critical)return;
  const actor=token.actor,hitEF=ef(actor).value<previousEF;
  if(!hitEF&&result.percent<100)return;
  const mode=c.afterHit.kind;
  if(mode==='decay'&&wildPainImmune(actor))return;
  if(mode==='cold')await resolveColdDrain(source,item,Math.floor(c.damage/4),message,applyMarker);
  if(defeated(actor)||mode==='cold'&&!hitEF)return;
  const kind=mode==='acid'?'Física':'Magía';
  const resistance=await spellResistance(actor,karmaCost?.force??c.fa,kind,{whisper:message.whisper,card:message});
  if(typeof resistance?.success!=='boolean')throw Error('O teste adicional de '+kind+' não retornou resultado.');
  if(resistance.success)return;
  const note=mode==='acid'?'Dano direto na EF a cada rodada, durante três rodadas.':
    mode==='cold'?'A vítima foge do evocador durante dez rodadas.':'Uma rodada de agonia.';
  await applyMarker(actor,item,{
    effectName:item.name+' · '+({acid:'corrosão',cold:'fuga',decay:'agonia'}[mode]),
    effectNote:note,reviewedLevel:c.reviewedLevel,markerKey:mode,duration:({acid:3,cold:10,decay:1}[mode]),
    unit:'rounds',conditionStatus:mode==='decay'?'stun':undefined,
    affliction:mode==='acid'?{amount:c.afterHit.amount,interval:15,remaining:3}:undefined
  },token,message.id,message.whisper);
}

export async function advanceAffliction(actor,effect,state,now,applyMarker) {
  const affliction=state.affliction;
  if(!affliction||effect.disabled||state.expired||!Number.isFinite(now))return;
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
  const steps=Math.min(affliction.remaining??Infinity,periods,
    Math.floor(ef(actor).value/affliction.amount)+1);
  if(!Number.isSafeInteger(steps)||steps<=0)return;
  await directPhysicalDamage(actor,steps*affliction.amount);
  const remaining=affliction.remaining===undefined?undefined:affliction.remaining-steps;
  const expired=remaining===0||defeated(actor);
  const update={[flag+'.affliction.nextAt']:affliction.nextAt+steps*affliction.interval,
    ...(remaining===undefined?{}:{[flag+'.affliction.remaining']:remaining}),
    ...(expired?{disabled:true,[flag+'.expired']:true}:{})};
  if(affliction.worsens&&!expired){
    const penalty=(state.adjustments?.combat??-7)-steps;
    Object.assign(update,{[flag+'.adjustments.combat']:penalty,[flag+'.adjustments.skill']:penalty});
    update.changes=penaltyChanges({combatModifier:penalty,skillModifier:penalty});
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
