import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const historyFlag='rewindResources';
const startedFlag='rewindEffectCreated';
const fpath='flags.'+MODULE_ID+'.';
const eventLimit=24,maxAge=45;
const stamp=()=>calendarNow(game)??game.time.worldTime;
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const timer=e=>e.getFlag(MODULE_ID,'spellTimer');
const field=(actor,key)=>key+(actor.type==='NPC'?'_npc':'');
const stateOf=actor=>actor.getFlag(MODULE_ID,historyFlag)??[];
const esc=value=>foundry.utils.escapeHTML(String(value));
const conditions=[
  {tier:1,id:'atordoamento',matches:effect=>effect.statuses.has('stun')||effect.statuses.has('stunned')||/atordo/u.test(fold(effect.name))},
  {tier:2,id:'sono',matches:effect=>effect.statuses.has('sleep')||timer(effect)?.asleep===true},
  {tier:4,id:'veneno',matches:effect=>Number.isInteger(timer(effect)?.venomRank)||['poison','poisoned'].some(key=>effect.statuses.has(key))},
  {tier:6,id:'sentidos',matches:effect=>timer(effect)?.blindness||effect.statuses.has('blind')||effect.statuses.has('deaf')||
    effect.statuses.has('unconscious')||/privacao de sentidos|perda dos sentidos|desmaio|cegueira|surdez/u.test(fold(effect.name))},
  {tier:8,id:'maldicao',matches:effect=>timer(effect)?.curse===true||/maldicao|amaldicoa/u.test(fold(effect.name))},
  {tier:10,id:'critico',matches:effect=>effect.flags?.tagmarSync?.critical===true||/critico/u.test(fold(effect.name))}
];

export function registerRewindHistory(){
  Hooks.on('preUpdateActor',(actor,change,options)=>{
    if(options.tagmarRewind)return;
    const flat=foundry.utils.flattenObject(change);
    const now=stamp(),events=[];
    for(const energy of ['ef','eh']){
      const p=field(actor,energy);
      const value=flat['system.'+p+'.value'],before=actor.system[p]?.value;
      if(!Number.isFinite(value)||!Number.isFinite(before)||value===before||
        Object.hasOwn(flat,'system.'+p+'.max'))continue;
      const difference=value-before;
      events.push({id:foundry.utils.randomID(),energy,kind:difference<0?'dano':'cura',
        at:now,remaining:Math.abs(difference)});
    }
    if(!events.length)return;
    const previous=stateOf(actor).filter(event=>event.remaining>0&&(event.kind==='cura'||now-event.at<=maxAge));
    foundry.utils.setProperty(change,fpath+historyFlag,[...previous,...events].slice(-eventLimit));
  });
  Hooks.on('preCreateActiveEffect',effect=>{
    if(effect.parent?.documentName==='Actor')effect.updateSource({[fpath+startedFlag]:stamp()});
  });
}

function resourcePlan(actor,c,kind,energy,amount){
  const name=field(actor,energy),current=actor.system[name]?.value,max=actor.system[name]?.max;
  if(!Number.isFinite(current)||!Number.isFinite(max))throw Error('Confira a reserva de '+energy.toUpperCase()+'.');
  if(!Number.isSafeInteger(amount)||amount<1||amount>c.rewind.max)throw Error('Escolha entre 1 e '+c.rewind.max+' pontos.');
  const now=stamp(),list=stateOf(actor),event=list.findLast(row=>row.energy===energy&&row.kind===kind&&row.remaining>0&&
    (kind==='cura'||now>=row.at&&now-row.at<=maxAge));
  if(!event)throw Error('Nenhuma alteração elegível desta energia foi registrada no histórico recente.');
  const altered=Math.min(amount,event.remaining),bound=kind==='dano'?max:energy==='eh'?0:-10000;
  const next=kind==='dano'?Math.min(bound,current+altered):Math.max(bound,current-altered);
  const applied=Math.abs(next-current);
  if(!applied)throw Error('Sem pontos disponíveis para reverter na reserva escolhida.');
  const updated=list.map(row=>row.id===event.id?{...row,remaining:row.remaining-applied}:row);
  return {name,energy,next,applied,updated,current};
}

function conditionPlan(actor,c,text,sender){
  const fields=text.split('|').map(value=>value.trim()),name=fold(fields[0]),guard=fields[1]?Number(fields[1]):null;
  const matches=actor.effects.filter(effect=>!effect.disabled&&!timer(effect)?.expired&&
    (effect.id===fields[0]||fold(effect.name)===name));
  if(matches.length!==1)throw Error('Informe o nome exato ou o ID de um efeito ativo da ficha.');
  const effect=matches[0],category=conditions.find(entry=>entry.matches(effect));
  if(!category||category.tier>c.reviewedLevel)throw Error('Este nível não pode retroceder '+effect.name+'.');
  const appliedAt=effect.getFlag(MODULE_ID,startedFlag),manual=fields[2]?Number(fields[2]):null;
  if(Number.isFinite(appliedAt)?stamp()-appliedAt>maxAge:!sender.isGM||!Number.isSafeInteger(manual)||manual<0||manual>3)
    throw Error('O efeito deve ter começado há no máximo três rodadas. Para efeitos anteriores ao histórico, a mestragem informa a idade.');
  if(guard!==null&&(!sender.isGM||!Number.isSafeInteger(guard)||guard<1||guard>120))
    throw Error('Somente a mestragem pode declarar a FA do efeito original.');
  return {effect,guard};
}

async function resistance(actor,force,original,whisper){
  if(original===null)return spellResistance(actor,force,'Magía',{whisper});
  const proxy=new Proxy(actor,{get(document,key){
    if(key==='system')return {...document.system,rm:original};
    const value=Reflect.get(document,key,document);
    return typeof value==='function'&&key!=='_rollResistencia'?value.bind(document):value;
  }});
  return spellResistance(actor,force,'Magía',{whisper,rollAs:proxy});
}

export async function applyRewind({item,c,record,target,message,sender,karma,pay}){
  const actor=target?.actor;
  if(!actor||!karma)throw Error('Marque a ficha que sofreu a alteração e informe o Karma.');
  const raw=String(record?.subject??'').trim();
  const points=/^(dano|cura)\s+(eh|ef)\s+(\d+)$/iu.exec(raw);
  const effectInput=/^efeito\s+(.+)$/iu.exec(raw);
  if(!points&&!effectInput)throw Error('Use Dano EF 6, Cura EH 4 ou Efeito seguido do nome exato.');
  const resource=points?resourcePlan(actor,c,fold(points[1]),fold(points[2]),Number(points[3])):null;
  const condition=effectInput?conditionPlan(actor,c,effectInput[1],sender):null;
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  if(condition){
    const rm=await resistance(actor,karma.force,condition.guard,message.whisper);
    if(typeof rm?.success!=='boolean')throw Error('Confira a resistência do efeito original.');
    if(!rm.success)await condition.effect.delete();
    await message.update({[status]:'done',content:'<p>'+esc(condition.effect.name)+
      (rm.success?' resistiu a Retroceder.':' foi desfeito por Retroceder.')+'</p>'});
    return;
  }
  const {name,energy,next,updated,applied,current}=resource;
  await actor.update({['system.'+name+'.value']:next,[fpath+historyFlag]:updated},{tagmarRewind:true});
  const defeated=CONFIG.specialStatusEffects?.DEFEATED??'dead';
  if(energy==='ef'&&next>=-15&&current<=-16&&actor.statuses.has(defeated))
    await actor.toggleStatusEffect(defeated,{active:false});
  if(energy==='ef'&&next<=-16&&current>=-15&&!actor.statuses.has(defeated))
    await actor.toggleStatusEffect(defeated,{active:true});
  await message.update({[status]:'done',content:'<p>Retroceder · '+applied+' ponto(s) de '+energy.toUpperCase()+' revertidos na ficha de '+esc(actor.name)+'.</p>'});
}
