import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID,edgeDistance} from './core.mjs';
import {secondsFor} from './cast-rules.mjs';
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

function within(scene,entry,token,radius=entry.radius){
  const position=token&&center(token.document??token);
  const scale=scene.grid.size/scene.grid.distance;
  const origin=entry.follows?center(scene.tokens.get(entry.carrierId)):entry.origin;
  return !!(position&&origin&&scale>0&&Math.hypot(origin.x-position.x,origin.y-position.y)<=radius*scale+0.001);
}

export function silenceContains(scene,token,casting=false){
  return !!scene&&read(scene).some(entry=>entry.silent!==false&&(!casting||entry.instantOnly!==false)&&
    isActive(scene,entry)&&within(scene,entry,token));
}

export function domeSenses(scene,token){
  const senses={hearing:0,vision:0,blackout:false,silent:false};
  for(const entry of read(scene)){
    if(!entry.dome||!isActive(scene,entry)||!within(scene,entry,token))continue;
    senses.silent||=entry.silent;
    senses.blackout||=entry.blackout;
    senses.hearing=Math.max(senses.hearing,entry.hearing);
    senses.vision=Math.max(senses.vision,entry.vision);
  }
  return senses;
}

async function checkAlarm(token){
  const scene=token.parent;
  if(!token.actor||!scene?.tokens.has(token.id))return;
  const list=foundry.utils.deepClone(read(scene));
  let changed=false;
  for(const entry of list){
    if(!entry.alarm||!isActive(scene,entry))continue;
    const near=within(scene,entry,token,entry.alarm);
    if(near===entry.near.includes(token.id))continue;
    changed=true;
    if(!near){entry.near=entry.near.filter(id=>id!==token.id);continue}
    entry.near.push(token.id);
    const inside=scene.tokens.filter(t=>t.actor&&within(scene,entry,t));
    if(!inside.length)continue;
    const whisper=game.users.filter(u=>u.active&&(u.isGM||inside.some(t=>t.actor.testUserPermission(u,'OWNER')))).map(u=>u.id);
    if(whisper.length)await ChatMessage.create({whisper,content:'<p><strong>Santuário do Sono</strong> · O alarme soou dentro do domo.</p>'});
  }
  if(changed)await scene.setFlag(MODULE_ID,key,list);
}

export function verifySilenceEvocation(item,scene,source,delay){
  if(item.type!=='Magia')return;
  const silent=silenceContains(scene,source,true);
  const blocked=source?.actor?.effects?.some(effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer'),time=now(state??{});
    return !effect.disabled&&!effect.isSuppressed&&!state?.expired&&state?.onlyInstantSpells&&Number.isFinite(time)&&time<state.endsAt;
  });
  if(!silent&&!blocked)return;
  const text=normalize(item.system.evocacao||String(item.system.efeito??'').replace(/<[^>]*>/g,' ')
    .match(/Evoca[çc][aã]o\s*:\s*([^\n.]{1,60})/iu)?.[1]).trim();
  if(Number.isFinite(delay)?delay>0:text&&!/^instantane[ao]\b/u.test(text))
    throw Error(silent?'Dentro de Silêncio, só é possível usar magias de evocação instantânea.':
      'Sob as cãibras de Pó Venenoso, só é possível usar magias de evocação instantânea.');
}

export async function resolveSilence({item,c,scene,source,target,point,message,karma,applyMarker,pay}){
  if(!karma&&!c.powerLimit&&!c.innatePower)throw Error('Informe o Karma de Silêncio.');
  const profile=c.silenceArea,carrier=profile.mobile?target:source;
  if(!carrier?.actor)throw Error('Marque o alvo que carregará a área de Silêncio.');
  if(!profile.mobile){
    if(profile.edited&&c.limitRange&&Number.isFinite(c.range)){
      const a=center(source);
      const distance=c.range===1?edgeDistance(scene,source,point,{point:true}):Math.hypot(a.x-point.x,a.y-point.y)*scene.grid.distance/scene.grid.size;
      if(distance>c.range+0.00001)throw Error('Escolha o centro da área a até '+c.range+' m.');
    }
    const bounds=scene.dimensions;
    if(point.x<bounds.sceneX||point.y<bounds.sceneY||point.x>bounds.sceneX+bounds.sceneWidth||point.y>bounds.sceneY+bounds.sceneHeight)
      throw Error('Posicione Silêncio dentro dos limites do mapa.');
  }
  const flag='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[flag]:'running'});
  if(karma)await pay(item.actor,karma);
  if(profile.mobile&&profile.roll!==false){
    const saved=await spellResistance(carrier.actor,karma?.force??c.fa,'Magía',{whisper:message.whisper,card:message,token:carrier});
    if(typeof saved?.success!=='boolean')throw Error('Confira o resultado da RM do alvo.');
    if(saved.success){
      await message.update({[flag]:'done',content:'<p>'+escape(carrier.name)+' passou na RM contra Silêncio.</p>'});
      return null;
    }
  }
  const seconds=profile.edited?secondsFor(c):75;
  const time=calendarNow(game),clock=time===null?'world':'tagmar',endsAt=(time??game.time.worldTime)+seconds;
  const label=profile.dome?'Santuário do Sono':'Silêncio';
  const entry={id:message.id,carrierId:carrier.id,follows:profile.mobile,origin:point,radius:profile.radius,clock,endsAt,
    silent:profile.silent!==false,instantOnly:profile.instantOnly!==false};
  const notes=[profile.radius+' m de raio',seconds+' s',profile.mobile?'acompanha '+carrier.name:'ponto fixo'];
  if(profile.dome){
    Object.assign(entry,{dome:true,blackout:profile.blackout,alarm:profile.alarm,
      hearing:profile.silent?0:profile.hearing,vision:profile.blackout?0:profile.vision});
    if(entry.silent)notes.push('silêncio total');
    else if(entry.hearing)notes.push('escutar +'+entry.hearing+' grau(s) de dificuldade');
    if(entry.blackout)notes.push('escuridão total');
    else if(entry.vision)notes.push('enxergar +'+entry.vision+' grau(s) de dificuldade');
    if(entry.alarm){
      notes.push('alarme a '+entry.alarm+' m');
      entry.near=scene.tokens.filter(t=>t.actor&&within(scene,entry,t,entry.alarm)).map(t=>t.id);
    }
  }
  if(entry.instantOnly)notes.push('apenas magias instantâneas');
  await applyMarker(carrier.actor,item,{...c,effectName:label+' '+c.reviewedLevel,effectNote:notes.join(' · '),markerKey:message.id},
    carrier.object,message.id,message.whisper,{clock,endsAt});
  await scene.setFlag(MODULE_ID,key,[...read(scene).filter(area=>isActive(scene,area)),entry]);
  await message.update({[flag]:'done',content:'<p>'+label+' · '+escape(notes.join(' · '))+'</p>'});
  return entry;
}

export function registerSilenceAreas(enqueue,primary){
  const alarm=token=>{
    if(primary()?.id===game.user.id&&read(token.parent).some(e=>e.alarm))void enqueue(()=>checkAlarm(token));
  };
  Hooks.on('createToken',alarm);
  Hooks.on('updateToken',(token,change)=>{if('x' in change||'y' in change)alarm(token)});
  const refresh=()=>{
    if(primary()?.id!==game.user.id)return;
    void enqueue(async()=>{
      for(const scene of game.scenes){
        const list=read(scene),current=list.filter(entry=>isActive(scene,entry));
        if(current.length!==list.length)await scene.setFlag(MODULE_ID,key,current);
      }
    });
  };
  Hooks.on('updateWorldTime',refresh);
  Hooks.on('deleteActiveEffect',effect=>{
    const id=effect.getFlag(MODULE_ID,'spellTimer')?.markerKey;
    if(id&&game.scenes.some(scene=>read(scene).some(e=>e.id===id)))refresh();
  });
}
