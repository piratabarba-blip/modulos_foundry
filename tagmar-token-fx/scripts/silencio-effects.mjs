import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const key='silenceAreas';
const read=scene=>scene?.getFlag(MODULE_ID,key)??[];
const escape=value=>foundry.utils.escapeHTML(String(value));
const now=entry=>entry.clock==='world'?game.time.worldTime:calendarNow(game);
const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');

function isActive(scene,entry){
  const clock=now(entry);
  const owner=scene.tokens.get(entry.carrierId)?.actor;
  return Number.isFinite(clock)&&clock<entry.endsAt&&owner?.effects.some(effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer');
    return !effect.disabled&&!effect.isSuppressed&&!state?.expired&&state?.markerKey===entry.id;
  });
}

export function silenceContains(scene,token){
  if(!scene||!token)return false;
  const position=center(token?.document??token);
  const scale=scene?.grid.size/scene?.grid.distance;
  if(!position||!(scale>0))return false;
  return read(scene).some(entry=>{
    if(!isActive(scene,entry))return false;
    const origin=entry.follows?center(scene.tokens.get(entry.carrierId)):entry.origin;
    return origin&&Math.hypot(origin.x-position.x,origin.y-position.y)<=entry.radius*scale+0.001;
  });
}

export function verifySilenceEvocation(item,scene,source){
  if(item.type!=='Magia')return;
  const silent=silenceContains(scene,source);
  const blocked=source?.actor?.effects?.some(effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer'),time=now(state??{});
    return !effect.disabled&&!effect.isSuppressed&&!state?.expired&&state?.onlyInstantSpells&&Number.isFinite(time)&&time<state.endsAt;
  });
  if(!silent&&!blocked)return;
  const text=normalize(item.system.evocacao||String(item.system.efeito??'').replace(/<[^>]*>/g,' ')
    .match(/Evoca[çc][aã]o\s*:\s*([^\n.]{1,60})/iu)?.[1]).trim();
  if(text&&!/^instantane[ao]\b/u.test(text))
    throw Error(silent?'Dentro de Silêncio, só é possível usar magias de evocação instantânea.':
      'Sob as cãibras de Pó Venenoso, só é possível usar magias de evocação instantânea.');
}

export async function resolveSilence({item,c,scene,source,target,point,message,karma,applyMarker,pay}){
  if(!karma&&!c.powerLimit)throw Error('Informe o Karma de Silêncio.');
  const profile=c.silenceArea,carrier=profile.mobile?target:source;
  if(!carrier?.actor)throw Error('Marque o alvo que carregará a área de Silêncio.');
  if(!profile.mobile){
    const bounds=scene.dimensions;
    if(point.x<bounds.sceneX||point.y<bounds.sceneY||point.x>bounds.sceneX+bounds.sceneWidth||point.y>bounds.sceneY+bounds.sceneHeight)
      throw Error('Posicione Silêncio dentro dos limites do mapa.');
  }
  const flag='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[flag]:'running'});
  if(karma)await pay(item.actor,karma);
  if(profile.mobile){
    const saved=await spellResistance(carrier.actor,karma?.force??c.fa,'Magía',{whisper:message.whisper,card:message,token:carrier});
    if(typeof saved?.success!=='boolean')throw Error('Confira o resultado da RM do alvo.');
    if(saved.success){
      await message.update({[flag]:'done',content:'<p>'+escape(carrier.name)+' passou na RM contra Silêncio.</p>'});
      return null;
    }
  }
  const time=calendarNow(game),clock=time===null?'world':'tagmar',endsAt=(time??game.time.worldTime)+75;
  await applyMarker(carrier.actor,item,{...c,effectName:'Silêncio '+c.reviewedLevel,markerKey:message.id},
    carrier.object,message.id,message.whisper,{clock,endsAt});
  const entry={id:message.id,carrierId:carrier.id,follows:profile.mobile,origin:point,radius:profile.radius,clock,endsAt};
  await scene.setFlag(MODULE_ID,key,[...read(scene).filter(area=>isActive(scene,area)),entry]);
  await message.update({[flag]:'done',content:'<p>Silêncio · '+profile.radius+' m de raio por cinco rodadas'+
    (profile.mobile?', acompanhando '+escape(carrier.name):' no ponto escolhido')+'.</p>'});
  return entry;
}

export function registerSilenceAreas(enqueue,primary){
  Hooks.on('updateWorldTime',()=>{
    if(primary()?.id!==game.user.id)return;
    void enqueue(async()=>{
      for(const scene of game.scenes){
        const list=read(scene),current=list.filter(entry=>isActive(scene,entry));
        if(current.length!==list.length)await scene.setFlag(MODULE_ID,key,current);
      }
    });
  });
}
