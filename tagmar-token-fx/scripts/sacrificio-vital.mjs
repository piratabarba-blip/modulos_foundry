import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const path='flags.'+MODULE_ID+'.';
const debtFlag='sacrificeDebt';
const reserveFlag='sacrificeKarma';
const status=path+'castRequest.status';
const stamp=()=>calendarNow(game)??game.time.worldTime;
const ef=actor=>actor.type==='NPC'?'ef_npc':'ef';
const esc=value=>foundry.utils.escapeHTML(String(value));
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const clean=actor=>(actor?.getFlag(MODULE_ID,reserveFlag)??[]).filter(entry=>entry.ends>stamp()&&entry.points>0&&(!entry.fx||actor.effects.some(e=>!e.disabled&&!timer(e)?.expired&&timer(e)?.markerKey===entry.id)));
const preserving=new Set();
const debt=actor=>Number(actor.getFlag(MODULE_ID,debtFlag)?.points)||0;

export function sacrificeBalance(actor){
  return clean(actor).reduce((sum,entry)=>sum+entry.points,0);
}

export function sacrificeDebit(actor,used){
  if(!used)return {};
  let points=used;
  const rows=clean(actor).sort((a,b)=>a.ends-b.ends).map(entry=>{
    const take=Math.min(entry.points,points);
    points-=take;
    return {...entry,points:entry.points-take};
  }).filter(entry=>entry.points>0);
  if(points)throw Error('A reserva de Sacrifício expirou ou já foi usada.');
  return {[path+reserveFlag]:rows};
}

function baseBody(actor,declared){
  const race=actor.items.find(item=>item.type==='Raca');
  const basic=Number(race?.system.ef_base);
  const physical=Number(actor.system.atributos?.FIS),strength=Number(actor.system.atributos?.FOR);
  const max=actor.system[ef(actor)]?.max;
  if(Number.isFinite(basic)&&Number.isFinite(physical)&&Number.isFinite(strength))return Math.max(1,basic+physical+strength);
  if(Number.isSafeInteger(declared)&&declared>0&&declared<=max)return declared;
  if(actor.type==='NPC'&&Number.isFinite(max)&&max>0)return max;
  throw Error('Informe a EF física básica da ficha sem armadura, elmo ou escudo.');
}

export function allowedSacrificeSpellHealing(actor,points){
  if(!debt(actor)||!Number.isFinite(points))return points;
  const pool=actor.system[ef(actor)];
  return Math.min(points,Math.max(0,pool.max-pool.value-debt(actor)));
}

export async function preserveSacrificeDebt(actor,heal){
  if(!debt(actor))return heal();
  preserving.add(actor.uuid);
  try{return await heal();}
  finally{preserving.delete(actor.uuid);}
}

export const sacrificeBodyUnavailable=actor=>actor?.effects.some(effect=>!effect.disabled&&timer(effect)?.useKey==='sacrifice-selimom');
export async function resolveVitalSacrifice({item,c,source,target,request,record,message,karma,pay,applyMarker}){
  const priest=item.actor,profile=c.vitalSacrifice,donor=priest.system[ef(priest)],receiver=target?.actor;
  if(!donor||!Number.isFinite(donor.value)||(!profile.fx&&donor.value<=-16))throw Error('A ficha do sacerdote precisa estar apta a evocar.');
  const basis=baseBody(priest,Number(record?.subject)),loss=Math.ceil(profile.percent*basis/100);
  const key='system.'+ef(priest)+'.value',shield=Math.max(0,donor.max-basis);
  const bodyBefore=Math.min(basis,donor.value-shield);
  const bodyAfter=bodyBefore-loss;
  const next=donor.value-loss;
  const seconds=profile.seconds??3600,limit=profile.limit??15;
  const span=profile.fx?{duration:seconds,unit:'seconds',longDuration:true}:{duration:1,unit:'hours'};
  const time=profile.fx?seconds+' s':'uma hora';
  const now=stamp(),entry={id:message.id,points:profile.karma,ends:now+seconds,fx:!!profile.fx};
  const prior=debt(priest);
  const contribution={[key]:next,[path+debtFlag]:{points:prior+(profile.debt===false?0:loss),basis}};
  if(profile.mode!=='self'&&(!receiver||receiver.uuid===priest.uuid))
    throw Error('Marque outro personagem para receber a doação.');
  const recipientMark=receiver?.effects.find(effect=>!effect.disabled&&!timer(effect)?.expired&&
    timer(effect)?.useKey==='vital-sacrifice-donation'&&timer(effect)?.endsAt>now);
  if(profile.mode==='ef'&&(!karma||recipientMark))throw Error('A criatura já tem uma doação de EF ativa ou falta o Karma da evocação.');
  const donation=profile.mode==='karma'?Number(request.amount):0;
  if(profile.mode==='karma'&&(!Number.isSafeInteger(donation)||donation<1||donation>profile.karma||
      (!profile.fx&&!receiver.items.some(spell=>spell.type==='Magia'&&spell.system.nivel>0))))throw Error('Confira o destinatário e o total de Karma gerado.');
  await message.update({[status]:'running'});
  if(profile.mode==='ef'){
    const pool=receiver.system[ef(receiver)];
    if(!pool||!Number.isFinite(pool.value)||(!profile.fx&&pool.value<=-16))throw Error('A doação exige uma criatura viva.');
    await pay(priest,karma,contribution);
    const permanent=allowedSacrificeSpellHealing(receiver,Math.min(profile.ef,Math.max(0,pool.max-pool.value)));
    const over=profile.over===false?0:Math.max(0,profile.ef-Math.max(0,pool.max-pool.value));
    if(permanent)await receiver.update({['system.'+ef(receiver)+'.value']:pool.value+permanent},{sacrificeSpellHeal:true});
    await applyMarker(receiver,item,{effectName:'Sacrifício · EF doada',reviewedLevel:c.reviewedLevel,...span,
      useKey:'vital-sacrifice-donation',resourceMode:'bonuses',temporaryEF:over,strictTemporaryEF:true,
      effectNote:permanent+' EF restaurada. '+over+' EF temporária por '+time+'.'},target.object,message.id,message.whisper);
  }else{
    contribution[path+reserveFlag]=[...clean(priest),{...entry,points:entry.points-donation}].filter(row=>row.points>0);
    await priest.update(contribution);
    if(donation)await receiver.setFlag(MODULE_ID,reserveFlag,[...clean(receiver),{...entry,points:donation}]);
    for(const actor of new Set([priest,receiver].filter(Boolean))){
      if(!actor.getFlag(MODULE_ID,reserveFlag)?.some(row=>row.id===entry.id))continue;
      await applyMarker(actor,item,{effectName:'Reserva de Karma · Sacrifício',reviewedLevel:c.reviewedLevel,
        markerKey:entry.id,...span,effectNote:'Karma temporário de Sacrifício para magias conhecidas.'},
        actor===priest?source.object:target.object,message.id,message.whisper);
    }
  }
  if(profile.coma!==false&&bodyAfter<0&&bodyAfter>=-limit){
    await applyMarker(priest,item,{effectName:'Coma · Sacrifício',reviewedLevel:c.reviewedLevel,
      useKey:'sacrifice-coma',effectCondition:'Até voltar a EF física maior que zero',
      conditionStatus:'unconscious',blocksSpells:true,blocksTraining:true,blocksWeaponAttacks:true,blocksMovement:true,
      effectNote:'Estável. Acorda quando recuperar EF física acima de zero.'},source.object,message.id,message.whisper);
  }else if(profile.gone!==false&&bodyAfter< -limit){
    await priest.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
    await applyMarker(priest,item,{effectName:'Sacrifício · corpo levado por Selimom',reviewedLevel:c.reviewedLevel,
      effectCondition:'Corpo e alma levados',useKey:'sacrifice-selimom',effectNote:'O corpo deixa de estar disponível para ressurreição.'},
      source.object,message.id,message.whisper);
    await source.update({hidden:true,alpha:0});
  }
  await message.update({[status]:'done',content:'<p>Sacrifício '+c.reviewedLevel+' · '+loss+' EF de '+esc(priest.name)+'. '+
    (profile.mode==='ef'?profile.ef+' EF doada a '+esc(receiver.name)+'.':
      profile.karma+' Karma por '+time+(donation?' · '+donation+' doado a '+esc(receiver.name):'')+'.')+(profile.fx?' '+esc(c.effectNote??''):'')+'</p>'});
}

export function registerVitalSacrifice(enqueue,isGM){
  Hooks.on('preUpdateActor',(actor,changes,options)=>{
    if(options.sacrificeSpellHeal||options.tagmarTemporaryEH||preserving.has(actor.uuid)||!debt(actor))return;
    const key='system.'+ef(actor)+'.value',value=foundry.utils.flattenObject(changes)[key];
    const previous=actor.system[ef(actor)]?.value;
    if(!Number.isFinite(value)||!Number.isFinite(previous)||value<=previous)return;
    const state=actor.getFlag(MODULE_ID,debtFlag),loss=Math.max(0,state.points-(value-previous));
    foundry.utils.setProperty(changes,path+debtFlag,{...state,points:loss});
  });
  Hooks.on('updateActor',(actor,changes)=>{
    if(!isGM()||!Object.hasOwn(foundry.utils.flattenObject(changes),'system.'+ef(actor)+'.value'))return;
    const coma=actor.effects.find(effect=>!effect.disabled&&timer(effect)?.useKey==='sacrifice-coma');
    const pool=actor.system[ef(actor)],basis=actor.getFlag(MODULE_ID,debtFlag)?.basis;
    if(!coma||!(pool.value-Math.max(0,pool.max-basis)>0))return;
    void enqueue(()=>coma.delete());
  });
}
