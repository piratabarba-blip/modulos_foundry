import {secondsFor} from './cast-rules.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const key='sandDragonStorms';
const sceneryKey='sandDragonStormWeather';
const stormPreset='rainStorm';
const status='flags.'+MODULE_ID+'.castRequest.status';
const weatherSteps=['tornado','tempestade','chuva','muito nublado','normal','ceu limpo','calor seco','seca menor','seca maior'];
const activeTime=clock=>clock==='world'?game.time.worldTime:calendarNow(game);
const normalize=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const storms=scene=>scene.getFlag(MODULE_ID,key)??[];
const active=entry=>activeTime(entry.clock)<entry.expires;
const ready=entry=>activeTime(entry.clock)>=entry.ready;

async function synchronizeWeather(scene,entries){
  const receipt=scene.getFlag(MODULE_ID,sceneryKey);
  const activeStorm=entries.some(e=>e.weather!==false&&ready(e));
  if(activeStorm&&!receipt){
    if(!Object.hasOwn(CONFIG.weatherEffects??{},stormPreset)||scene.weather===stormPreset)return;
    await scene.update({weather:stormPreset,['flags.'+MODULE_ID+'.'+sceneryKey]:{previous:scene.weather??null}});
  }else if(!activeStorm&&receipt){
    await scene.update({...(scene.weather===stormPreset?{weather:receipt.previous}:{}),
      ['flags.'+MODULE_ID+'.-='+sceneryKey]:null});
  }
}

export function duneStormReady(scene,source){
  const entry=storms(scene).find(row=>row.sourceId===source.id&&active(row));
  if(!entry||!ready(entry))throw Error('Convoque a tempestade e aguarde o fim da evocação.');
  if(entry.struck)throw Error('Os relâmpagos deste uso já foram lançados.');
  return entry;
}

export async function callDuneStorm({source,scene,record,item,c,message,applyMarker}){
  const current=weatherSteps.indexOf(normalize(record?.subject));
  if(!c.sandFx&&(current<0||Math.abs(current-1)>4))throw Error('O clima atual precisa estar a até quatro passos de Tempestade.');
  const list=storms(scene).filter(active);
  if(list.some(row=>row.sourceId===source.id))throw Error('A tempestade deste dragão ainda está em curso.');
  const clock=calendarNow(game)===null?'world':'tagmar',start=activeTime(clock);
  const delay=c.sandFx?.delay??45,duration=c.sandFx?secondsFor(c):3600;
  const state={sourceId:source.id,id:message.id,clock,ready:start+delay,expires:start+delay+duration,struck:false,
    uses:c.sandFx?.uses??1,used:0,weather:c.sandFx?.weather!==false};
  const mark={...c,duration:delay+duration,unit:'seconds',markerKey:message.id,effectName:'Tempestade Elétrica',
    effectNote:c.sandFx?'Espera de '+delay+' s. '+c.effectNote:'Evocação de três rodadas. Depois, o tempo fica tempestuoso por uma hora a até 10 km, sujeito às condições da região.'};
  await applyMarker(item.actor,item,mark,source.object,message.id,message.whisper,{clock,endsAt:state.expires});
  await scene.setFlag(MODULE_ID,key,[...list,state]);
  if(delay===0)await synchronizeWeather(scene,[...list,state]);
  await message.update({[status]:'done',content:'<p>Tempestade Elétrica evocada. '+(delay?'Aguarde '+delay+' s para lançar relâmpagos.':'Os relâmpagos estão disponíveis.')+'</p>'});
}

export function registerDuneStorms(enqueue,isGM){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const scene of game.scenes){
        const old=storms(scene),remaining=old.filter(row=>active(row)&&scene.tokens.has(row.sourceId));
        if(remaining.length!==old.length)await scene.setFlag(MODULE_ID,key,remaining);
        if(old.length||scene.getFlag(MODULE_ID,sceneryKey))await synchronizeWeather(scene,remaining);
      }
    });
  };
  for(const hook of ['updateWorldTime','canvasReady','deleteToken'])Hooks.on(hook,sweep);
}

export async function markDuneLightning(scene,entry){
  await scene.setFlag(MODULE_ID,key,storms(scene).map(row=>{
    if(row.id!==entry.id)return row;
    const used=(row.used??0)+1;
    return {...row,used,struck:row.uses!==0&&used>=(row.uses??1)};
  }));
}
