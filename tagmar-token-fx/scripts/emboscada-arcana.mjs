import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID,edgeDistance} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const key='arcaneLures';
const received='arcaneLureState';
const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const day=86400;
const normalize=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const category=actor=>actor.getFlag(MODULE_ID,'bodyClassification')??actor.flags?.tagmarSync?.bodyClassification??{};
const animal=actor=>category(actor).kind==='animal'||['AD','AG'].includes(actor.flags?.tagmarSync?.categoryCode)||category(actor).rational===false;
const diets=new Set(['onivoros','carnivoros','herbivoros']);
const esc=text=>foundry.utils.escapeHTML(String(text));
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const st=(scene,point,token)=>{const origin=center(token);return origin?Math.hypot(origin.x-point.x,origin.y-point.y)*scene.grid.distance/scene.grid.size:Infinity;};
const stamp=()=>calendarNow(game)??game.time.worldTime;
const list=scene=>scene.getFlag(MODULE_ID,key)??[];
const entry=(actor,id)=>actor?.effects.find(effect=>!effect.disabled&&!timer(effect)?.expired&&timer(effect)?.[received]?.field===id);

function conditions(profile,input){
  const [count,size,filter,resistance,...extra]=String(input??'').split('|').map(value=>value.trim());
  const capacity=Number(count),captureRadius=Number(size),match=normalize(filter);
  if(extra.length||!Number.isSafeInteger(capacity)||capacity<1||capacity>250||!Number.isFinite(captureRadius)||captureRadius<1||
    captureRadius>1000||profile.mode==='diet'&&!diets.has(match)||profile.mode==='species'&&!match)
    throw Error('Informe capacidade e raio, mais o grupo alimentar ou a espécie quando solicitado.');
  return {capacity,captureRadius,match,grouped:normalize(resistance)==='grupo'||normalize(filter)==='grupo'&&
    ['rational','chosen'].includes(profile.mode)};
}

export async function prepareArcaneLure({item,c,source,scene,request,targetIds,record,message,karma,pay,applyMarker}){
  const edited=c.arcaneLure.edited;
  if(edited&&!karma)throw Error('Confirme o Karma de Emboscada.');
  if(!edited&&(!karma||!item.actor.items.some(doc=>doc.type==='Magia'&&normalize(doc.name)==='cacada'&&Number(doc.system.nivel)>=10)))
    throw Error('Emboscada requer Caçada 10 e o Karma do efeito.');
  const profile=c.arcaneLure,point=request.origin,scale=scene.grid.size/scene.grid.distance;
  if(!point||!canvas.dimensions.sceneRect.contains(point.x,point.y)||!(scale>0))
    throw Error('Escolha o centro da emboscada dentro da cena e confira a escala.');
  if(edited&&Number.isFinite(c.scenePointRange)&&edgeDistance(scene,source,point,{point:true})>c.scenePointRange+0.00001)
    throw Error('Confira a distância ao local da emboscada.');
  if(!edited&&profile.mode==='rational'&&st(scene,point,source)>profile.trip)
    throw Error('O destino fica fora do alcance de '+profile.trip+' metros.');
  const details=edited?{capacity:profile.slots,captureRadius:profile.capture,grouped:profile.group}:conditions(profile,record?.subject),ids=profile.scan?[]:profile.mode==='rational'||profile.mode==='chosen'?targetIds:[];
  if(!edited&&(profile.mode==='rational'||profile.mode==='chosen')&&(!ids.length||ids.length>details.capacity||
    ids.some(id=>{const token=scene.tokens.get(id);return !token?.actor||token.actor.uuid===source.actor.uuid||
      (profile.mode==='rational'?animal(token.actor):!animal(token.actor));})))
    throw Error('Marque apenas alvos do tipo escolhido em número que caiba na armadilha.');
  const duration=edited?c.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:day})[c.unit]:30*day;
  if(!Number.isFinite(duration)||duration<=0)throw Error('Confira a duração de Emboscada.');
  const start=stamp()+(edited?0:45),field={id:message.id,caster:item.actor.uuid,source:source.id,item:item.uuid,point,scale,
    profile,...details,selected:ids,ready:start,ends:start+duration,force:profile.force||karma.force,config:c,whisper:message.whisper,visited:[]};
  await pay(item.actor,karma);
  const [region]=await scene.createEmbeddedDocuments('Region',[{name:'Emboscada · armadilha',
    color:'#c79563',visibility:CONST.REGION_VISIBILITY.GAMEMASTER,
    shapes:[{type:'ellipse',x:point.x,y:point.y,radiusX:details.captureRadius*scale,radiusY:details.captureRadius*scale}],
    flags:{[MODULE_ID]:{lureField:field.id}}}]);
  field.region=region.id;
  try{
    if(!edited)await scene.setFlag(MODULE_ID,key,[...list(scene),field]);
    await applyMarker(item.actor,item,{...c,markerKey:message.id,duration:duration+(edited?0:45),unit:'seconds',
      effectName:'Emboscada · local preparado',effectNote:edited?c.effectNote:'Três rodadas antes de atrair vítimas. A mesa conduz o percurso.',
      effectCondition:null},source.object,message.id,message.whisper,{scenePoint:{sceneId:scene.id,...point},...(edited?{endsAt:field.ends}:{})});
    if(edited){
      const live=await activate(field,scene,applyMarker);
      await scene.setFlag(MODULE_ID,key,[...list(scene),live]);
    }
  }catch(error){
    if(edited)await clearLure(field,scene);
    await scene.setFlag(MODULE_ID,key,list(scene).filter(row=>row.id!==field.id));
    await region.delete();
    throw error;
  }
  await message.update({[status]:'done',content:edited?'<p>Emboscada ativa. A mesa conduz o percurso até o local.</p>':'<p>Emboscada preparada. Entrará em vigor após três rodadas.</p>'});
}

function sourceEffect(field,scene){
  return scene.tokens.get(field.source)?.actor?.effects.find(e=>timer(e)?.source===field.item&&timer(e)?.markerKey===field.id);
}
async function clearLure(field,scene){
  const effects=new Set([sourceEffect(field,scene),...scene.tokens.map(token=>entry(token.actor,field.id))]);
  for(const effect of effects)if(effect?.parent?.effects.has(effect.id))await effect.delete();
}

function catches(field,scene,token){
  if(!token?.actor||token.actor.uuid===field.caster||token.hidden)return false;
  const {mode,radius}=field.profile;
  if(field.profile.edited)return field.profile.scan?st(scene,field.point,token)<=radius:field.selected.includes(token.id);
  if(mode==='rational'||mode==='chosen')return field.selected.includes(token.id)&&(!radius||st(scene,field.point,token)<=radius);
  if(!animal(token.actor)||st(scene,field.point,token)>radius)return false;
  const profile=category(token.actor);
  if(mode==='species')return normalize(profile.species??profile.especie)===field.match;
  const diet=normalize(profile.diet??profile.alimentacao);
  return diet===field.match||diet+'s'===field.match;
}

async function markToken(field,scene,token,item,message,applyMarker,sleep){
  const marker={...field.config,duration:field.ends-stamp(),effectCondition:null,unit:'seconds',markerKey:field.id,
    effectName:sleep?'Emboscada · sono na armadilha':'Emboscada · atraído ao local',
    effectNote:sleep?field.profile.edited?'Alvo adormecido no local da emboscada.':'Animal capturado. Enquanto dorme, não ataca.':
      'Os sentidos indicam que esta posição é favorável. A mesa orienta o percurso e a reação.',
    asleep:sleep,conditionStatus:sleep?'sleep':undefined,blocksTraining:sleep,blocksSpells:sleep,blocksWeaponAttacks:sleep,
    blocksMovement:sleep,arcaneLureState:{field:field.id,sleep}};
  return applyMarker(token.actor,item,marker,token.object,message.id,field.whisper,{scenePoint:{sceneId:scene.id,...field.point},...(field.profile.edited?{endsAt:field.ends}:{})});
}

async function activate(field,scene,applyMarker){
  if(stamp()<field.ready||field.ends<=stamp())return field;
  const item=await fromUuid(field.item),message=game.messages.get(field.id)??(field.profile.edited?{id:field.id}:null);
  if(!item||!message)return field;
  let changed=false;
  const visited=field.profile.edited?field.visited.slice():field.visited.slice(0,250),assigned=visited.filter(row=>row.lured).length;
  const candidates=scene.tokens.contents.filter(token=>token.object&&catches(field,scene,token)&&!visited.some(row=>row.token===token.id))
    .slice(0,Math.max(0,field.capacity-assigned));
  const groupSave=field.profile.test===false?false:field.grouped&&candidates.length?
    (await spellResistance(candidates[0].actor,field.force,'Magía',{whisper:field.whisper,token:candidates[0]}))?.success===true:null;
  for(const token of candidates){
    const passed=groupSave??((await spellResistance(token.actor,field.force,'Magía',{whisper:field.whisper,token:token}))?.success===true);
    if(!passed)await markToken(field,scene,token,item,message,applyMarker,false);
    else if(field.profile.mode==='rational')await ChatMessage.create({whisper:field.whisper,
      content:'<p>'+esc(token.name)+' percebeu a tentativa de manipular seus sentidos.</p>'});
    visited.push({token:token.id,lured:!passed});
    changed=true;
  }
  if(field.profile.edited?field.profile.sleep:field.profile.mode!=='rational'){
    for(const row of visited.filter(row=>row.lured)){
      const token=scene.tokens.get(row.token),effect=entry(token?.actor,field.id);
      if(!token?.object||!effect||timer(effect)[received].sleep||st(scene,field.point,token)>field.captureRadius)continue;
      await markToken(field,scene,token,item,message,applyMarker,true);
    }
  }
  return changed?{...field,visited}:field;
}

export function registerArcaneLures(enqueue,isGM,applyMarker){
  const sweep=()=>{
    if(!isGM()||!canvas.ready)return;
    const scene=canvas.scene;
    if(!scene||!list(scene).length)return;
    void enqueue(async()=>{
      const old=list(scene),next=[];
      for(const field of old){
        const origin=field.profile.edited?sourceEffect(field,scene):null;
        if(stamp()>=field.ends||!scene.tokens.has(field.source)||field.profile.edited&&(!origin||origin.disabled||timer(origin)?.expired||!scene.regions.has(field.region))){
          if(field.profile.edited)await clearLure(field,scene);
          const remove=scene.regions.get(field.region);
          if(remove)await remove.delete();
          continue;
        }
        next.push(await activate(field,scene,applyMarker));
      }
      if(old.length!==next.length||old.some((field,index)=>field!==next[index]))await scene.setFlag(MODULE_ID,key,next);
    });
  };
  for(const hook of ['updateWorldTime','canvasReady','createToken','deleteToken'])Hooks.on(hook,sweep);
  Hooks.on('deleteActiveEffect',effect=>{
    if(timer(effect)?.markerKey&&canvas?.scene&&list(canvas.scene).some(f=>f.profile.edited&&f.id===timer(effect).markerKey))sweep();
  });
  Hooks.on('deleteRegion',region=>{if(region.getFlag(MODULE_ID,'lureField'))sweep();});
  Hooks.on('updateToken',(_token,changes)=>{
    if(Object.hasOwn(changes,'x')||Object.hasOwn(changes,'y'))sweep();
  });
}
