import {MODULE_ID} from './core.mjs';
import {limitImbuementRecovery} from './imbuir-espirito.mjs';
import {calendarNow} from './timers.mjs';

const day=86400;
const stamp=()=>({calendar:calendarNow(game),world:game.time.worldTime});
const keyFor=(actor,resource)=>resource.toLowerCase()+(actor.type==='NPC'?'_npc':'');
const at=(from,clock)=>Number.isFinite(from.calendar)&&Number.isFinite(clock.calendar)?[from.calendar,clock.calendar]:[from.world,clock.world];

export function assertRestorationDay(actor) {
  const previous=actor.getFlag(MODULE_ID,'ferventBlood');
  if(!previous)return;
  const [started,now]=at(previous,stamp());
  if(Math.floor(now/day)<=Math.floor(started/day))throw Error('Sangue Fervente já foi usado neste dia.');
}

export function preventRecovery(actor,changes,options) {
  if(options?.tagmarTemporaryEH)return;
  limitImbuementRecovery(actor,changes);
  const previous=actor.getFlag(MODULE_ID,'ferventBlood');
  if(!previous)return;
  const [started,now]=at(previous,stamp());
  const blocked=[];
  for(const [resource,days] of [['Karma',1],['EH',2]]){
    if(now-started>=days*day)continue;
    const key=keyFor(actor,resource),path='system.'+key+'.value';
    const amount=Object.hasOwn(changes,path)?changes[path]:foundry.utils.getProperty(changes,path);
    const current=actor.system[key]?.value;
    if(!Number.isFinite(current)||!Number.isFinite(Number(amount))||Number(amount)<=current)continue;
    if(Object.hasOwn(changes,path))changes[path]=current;
    if(foundry.utils.hasProperty(changes,path))foundry.utils.setProperty(changes,path,current);
    blocked.push(resource);
  }
  if(blocked.length)ui.notifications.warn('Sangue Fervente impede recuperar '+blocked.join(' e ')+'.');
}

export async function registerRestorationLocks(actor,item,token,id,whisper,applyMarker,tier) {
  const now=stamp();
  await actor.setFlag(MODULE_ID,'ferventBlood',now);
  for(const [resource,duration] of [['Karma',1],['EH',2]]){
    await applyMarker(actor,item,{
      effectName:'Sangue Fervente · recuperação de '+resource+' bloqueada',
      markerKey:'sangue-fervente-'+resource,duration,unit:'days',reviewedLevel:tier
    },token,id,whisper);
  }
}

export function scaleHeroicReserve(actor,config) {
  const maximum=Number(actor.system[keyFor(actor,'EH')]?.max);
  if(!Number.isFinite(maximum)||maximum<0)throw Error('Confira a EH máxima do evocador.');
  const amount=Math.floor(maximum*config.heroicPercent/100);
  return {...config,resourceMode:'bonuses',bonuses:[{attribute:'EH',value:amount}],temporaryEH:amount};
}

export function secondsToDayEnd() {
  const now=calendarNow(game)??game.time.worldTime;
  return day-((now%day+day)%day);
}