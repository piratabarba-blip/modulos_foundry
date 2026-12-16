import {fxEnabled} from './fx-enabled.mjs';
import {clearSpiritField,isSpiritField,reconcileSpiritField,spiritFieldControls} from './invocar-espiritos.mjs';
import {clearDestructiveField,destructiveField,destructiveFieldNote,destructiveRadius,reconcileDestructiveField} from './campos-devastadores.mjs';
import {registerWinterAttacks,natureField,reconcileNature,removeNatureMarker} from './nature-fields.mjs';
import {MODULE_ID} from './core.mjs';
import {attackResult,secondsFor} from './cast-rules.mjs';
import {center} from './resistance-areas.mjs';
import {fieldExposureStamp} from './persistent-fields.mjs';
import {absorbElement} from './elemental-protection.mjs';
import {applyAmuletLoss} from './amulet.mjs';
import {applySlipperyPenalty,removeSlipperyPenalty} from './secrecao-effects.mjs';
import {calendarNow} from './timers.mjs';
import {clearPressureMarker,pressureField,reconcilePressure} from './pressure-fields.mjs';

const key='weatherFields',timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const fields=scene=>scene.getFlag(MODULE_ID,key)??[];
const current=field=>field.clock==='tagmar'?calendarNow(game):game.time.worldTime;
const escape=value=>foundry.utils.escapeHTML(String(value));
const actorKey=uuid=>uuid.replaceAll('.','_');

async function cleanup(scene,field){
  const region=scene.regions.get(field.regionId);
  if(region)await region.delete();
  if(isSpiritField(field))await clearSpiritField(field);
  if(destructiveField(field))await clearDestructiveField(field);
  if(natureField(field))for(const uuid of field.inside)await removeNatureMarker(uuid,field);
  if(pressureField(field))for(const uuid of field.inside)await clearPressureMarker(uuid,field);
  if(field.physical)for(const uuid of field.inside)await removeHailPenalty(uuid,field);
  if(field.kind==='slippery')for(const uuid of field.inside)await removeSlipperyPenalty(await fromUuid(uuid),field);
}

async function removeHailPenalty(uuid,field){
  const actor=await fromUuid(uuid);
  const effect=actor?.effects.find(e=>!e.disabled&&timer(e)?.useKey==='granizo-'+field.id);
  if(effect)await effect.delete();
}

async function checkWeatherExposure(scene,field,applyMarker){
  if(isSpiritField(field))return reconcileSpiritField(scene,field,applyMarker);
  if(destructiveField(field))return reconcileDestructiveField(scene,field,applyMarker);
  if(natureField(field))return reconcileNature(scene,field,current(field),applyMarker);
  if(pressureField(field))return reconcilePressure(scene,field,applyMarker);
  const scale=scene.grid.size/scene.grid.distance;
  if(!(scale>0))return;
  const round=fieldExposureStamp(scene,field.started);
  const candidates=new Map();
  for(const token of scene.tokens){
    if(field.exemptions?.includes(token.id)||field.editedWeather&&field.spareCaster&&token.actor?.uuid===field.casterUuid)continue;
    if(!['NPC','Personagem'].includes(token.actor?.type)||field.kind==='hail'&&field.spareCaster!==false&&token.actor.uuid===field.casterUuid)continue;
    const point=center(token);
    const within=point&&(field.kind==='slippery'?Math.max(Math.abs(point.x-field.x),Math.abs(point.y-field.y)):
      Math.hypot(point.x-field.x,point.y-field.y))<=field.radius*scale+0.001;
    if(within)
      if(!candidates.has(token.actor.uuid))candidates.set(token.actor.uuid,token);
  }
  if(field.physical){
    for(const uuid of field.inside.filter(id=>!candidates.has(id)))await removeHailPenalty(uuid,field);
  }
  if(field.kind==='slippery'){
    const previous=field.inside;
    field.inside=[...candidates.keys()];
    for(const uuid of previous.filter(id=>!candidates.has(id)))await removeSlipperyPenalty(await fromUuid(uuid),field);
    const original=await fromUuid(field.itemUuid);
    const source=original??{uuid:field.itemUuid,name:field.name,img:field.img};
    for(const [uuid,token] of candidates){
      const position=center(token),id=actorKey(uuid),before=field.hits[id];
      const moved=!previous.includes(uuid)||before?.x!==position.x||before?.y!==position.y;
      const crossing=moved&&before?.round!==round;
      if(moved)field.hits[id]={round:crossing?round:before.round,x:position.x,y:position.y};
      if(crossing){
        await scene.setFlag(MODULE_ID,key,fields(scene).map(entry=>entry.id===field.id?field:entry));
      }
      await applySlipperyPenalty({actor:token.actor,token:token.object??{document:token,center:position},source,field,
        crossing,applyMarker,whisper:token.hidden?game.users.filter(u=>u.isGM).map(u=>u.id):field.whisper});
    }
    return;
  }
  let damage=field.damage,critical=false;
  if(!candidates.size){field.inside=[];return;}
  if(field.kind==='hail'){
    if(field.attack?.round!==round){
      const roll=await new Roll('1d20').evaluate(),result=attackResult(game.tagmar.tabela_resol,field.force,roll.total,field.damage);
      field.attack={round,damage:result.damage,critical:result.color==='cinza'};
      await roll.toMessage({whisper:field.whisper,flavor:'<p>Granizo · um ataque para a área · '+escape(result.color)+'</p>'});
    }
    ({damage,critical}=field.attack);
  }
  const original=await fromUuid(field.itemUuid);
  const source=original??{uuid:field.itemUuid,name:field.name,img:field.img};
  const jobs=[...candidates].filter(([uuid])=>field.zoneTrigger==='enter'?!field.inside.includes(uuid):field.hits[actorKey(uuid)]!==round);
  const first=field.inside;
  field.inside=[...candidates.keys()];
  for(const [uuid] of jobs)field.hits[actorKey(uuid)]=round;
  // Grava a rodada antes de aplicar dano para que uma interrupção não repita o impacto.
  if(jobs.length)await scene.setFlag(MODULE_ID,key,fields(scene).map(entry=>entry.id===field.id?field:entry));
  for(const [uuid,token] of jobs){
    const actor=token.actor,view=token.object??{document:token,center:center(token)};
    const whisper=token.hidden?game.users.filter(u=>u.isGM).map(u=>u.id):field.whisper;
    if(field.kind==='inferno'){
      const fire=await absorbElement(actor,'fire',damage);
      const absorption=Math.max(0,Number(actor.system.absorcao?.value)||0);
      const blocked=Math.min(fire.damage,absorption);
      const efPath=actor.type==='NPC'?'ef_npc':'ef';
      const ef=Number(actor.system[efPath]?.value);
      if(!Number.isFinite(ef))throw Error('Confira a EF de '+actor.name+'.');
      const updates={};
      if(blocked)updates['system.absorcao.value']=absorption-blocked;
      if(fire.damage>blocked)updates['system.'+efPath+'.value']=ef-(fire.damage-blocked);
      if(Object.keys(updates).length)await actor.update(applyAmuletLoss(actor,updates));
    }else if(damage>0){
      const element=field.kind==='acid'?'acid':field.kind==='hail'?'cold':null;
      const hit=await absorbElement(actor,element,damage,element?['nature','indirect']:[]);
      if(hit.damage)await actor._aplicarDano({valor:hit.damage,isCura:false,curaTipo:null,isCritico:false},view);
    }
    if(critical)await ChatMessage.create({whisper,content:'<p>Granizo · crítico contra '+escape(token.name)+'. A mesa resolve o efeito do crítico.</p>'});
  }
  if(field.physical)for(const [uuid,token] of candidates){
    if(first.includes(uuid))continue;
    const actor=token.actor,view=token.object??{document:token,center:center(token)};
    const whisper=token.hidden?game.users.filter(u=>u.isGM).map(u=>u.id):field.whisper;
    const id=actorKey(uuid);
    if(!Object.hasOwn(field.resistance,id)){
      const result=await actor._rollResistencia(field.force,'Física',{whisper});
      if(typeof result?.success!=='boolean')throw Error('A RF de '+actor.name+' não retornou resultado.');
      field.resistance[id]=result.success;
    }
    if(!field.resistance[id])await applyMarker(actor,source,{
        effectName:'Granizo · chuva torrencial',reviewedLevel:field.level,useKey:'granizo-'+field.id,
        duration:1,unit:'rounds',combatModifier:-(field.hailPenalty??2),influenceSkill:{attributes:['FOR','FIS','AGI'],value:-(field.hailPenalty??2)},
        effectNote:'−'+(field.hailPenalty??2)+' em testes puramente físicos, incluindo combate. Confira com a mesa a penalidade de deslocamento pela visibilidade.'
    },view,field.id,whisper,{clock:field.clock,endsAt:field.endsAt});
  }
}

export async function reconcileWeatherFields(scene,applyMarker){
  const original=fields(scene);
  if(!original.length)return;
  const remaining=[];
  for(const field of structuredClone(original)){
    const now=current(field);
    if(field.heatSkin&&!field.canceled){
      const caster=scene.tokens.get(field.sourceId),point=caster&&center(caster);
      if(!point)field.canceled=true;
      else if(field.x!==point.x||field.y!==point.y){
        Object.assign(field,point);
        const region=scene.regions.get(field.regionId);
        if(region)await region.update({shapes:[{type:'ellipse',...point,radiusX:field.radius*scene.grid.size/scene.grid.distance,
          radiusY:field.radius*scene.grid.size/scene.grid.distance}]});
      }
    }
    if(field.kind==='winter'&&field.stopOnMove){
      const caster=scene.tokens.get(field.sourceId),point=caster&&center(caster);
      if(!point||Math.hypot(point.x-field.x,point.y-field.y)>0.001){
        field.canceled=true;
        const actor=await fromUuid(field.casterUuid);
        const origin=actor?.effects.find(e=>timer(e)?.weatherOrigin?.id===field.id);
        if(origin)await origin.delete();
      }
    }
    if(now!==null&&(field.canceled||now>=field.endsAt)){await cleanup(scene,field);continue;}
    if(now!==null){
      try{await checkWeatherExposure(scene,field,applyMarker);}
      catch(error){
        console.error('Tagmar FX | chuva',error);
        ui.notifications.warn('Confira '+field.name+' no chat e na ficha antes de retomar os impactos da rodada.');
      }
    }
    remaining.push(field);
  }
  if(JSON.stringify(remaining)!==JSON.stringify(original))await scene.setFlag(MODULE_ID,key,remaining);
}

export async function resolveWeatherField({item,c,rule,scene,source,request,message,karmaCost,applyMarker,payFxKarma,record,allowDesignation=false,allowExemptions=false}){
  const inferno=c.weatherField.kind==='inferno',acid=c.weatherField.kind==='acid';
  const destructive=destructiveField(c.weatherField),amountRadius=inferno||acid||destructiveRadius(c.weatherField),placed=amountRadius||destructive;
  const radius=amountRadius?request.amount:c.distance,nature=natureField(c.weatherField);
  const spirits=isSpiritField(c.weatherField);
  const designated=(nature||spirits&&allowDesignation)&&Array.isArray(request.terrainKnown)?request.terrainKnown.filter(id=>allowDesignation||!scene.tokens.get(id)?.hidden):[];
  if(designated.some(id=>!scene.tokens.get(id)?.actor))throw Error('Confira os alvos marcados nesta cena.');
  const slippery=c.weatherField.kind==='slippery';
  const origin=placed||slippery?request.origin:center(source),scale=scene.grid.size/scene.grid.distance;
  if(!origin||!karmaCost||!(scale>0)||(pressureField(c.weatherField)||c.weatherField.editedWeather?!Number.isFinite(radius):!Number.isSafeInteger(radius))||radius<(slippery&&c.weatherField.editedWeather?0.5:1)||
     amountRadius&&(radius<rule.amountMin||radius>rule.amountMax))throw Error('Confira a posição, o raio e o Karma da área.');
  if(!canvas.dimensions.sceneRect.contains(origin.x,origin.y))throw Error('Posicione o centro da chuva dentro do mapa.');
  const status='flags.'+MODULE_ID+'.castRequest.status';
  const calendar=calendarNow(game),clock=calendar===null?'world':'tagmar',started=game.time.worldTime;
  const delay=(c.weatherField.preparation??0)*15;
  const ends=(calendar??started)+secondsFor(c)+delay;
  const field={...c.weatherField,...(spirits?{ready:(calendar??started)+delay,sourceId:source.id,designated}:{}),...(destructive?{ready:(calendar??started)+delay,sourceId:source.id,originalEnds:ends}:{}),...(pressureField(c.weatherField)?{ready:(calendar??started)+delay}:{}),...(nature?{ready:(calendar??started)+delay,sourceId:source.id,karma:karmaCost.spent,designated}:{}),id:message.id,itemUuid:item.uuid,name:item.name,img:item.img,level:c.reviewedLevel,
    casterUuid:item.actor.uuid,force:karmaCost.force,clock,started,endsAt:ends,
    ...(inferno&&allowExemptions&&Array.isArray(request.terrainKnown)?{exemptions:request.terrainKnown.filter(id=>scene.tokens.has(id))}:{}),
    radius,x:origin.x,y:origin.y,inside:[],hits:{},resistance:{},whisper:[...message.whisper]};
  await message.update({[status]:'running'});
  let region;
  try{
    await payFxKarma(item.actor,karmaCost);
    [region]=await scene.createEmbeddedDocuments('Region',[{name:item.name,color:inferno?'#db682c':acid?'#819e51':'#94ccf6',
      visibility:CONST.REGION_VISIBILITY.ALWAYS,shapes:slippery||field.kind==='weeds'?
        [{type:'rectangle',x:origin.x-radius*scale,y:origin.y-radius*scale,width:2*radius*scale,height:2*radius*scale,rotation:0}]:
        [{type:'ellipse',x:origin.x,y:origin.y,radiusX:radius*scale,radiusY:radius*scale}],
      flags:{[MODULE_ID]:{weatherCast:field.id}}}]);
    if(!region)throw Error('A região da chuva não foi gravada.');
    field.regionId=region.id;
    await scene.setFlag(MODULE_ID,key,[...fields(scene),field]);
    await applyMarker(item.actor,item,{...c,weatherOrigin:{sceneId:scene.id,id:field.id},markerKey:field.id},
      source.object,message.id,message.whisper,{clock,endsAt:field.endsAt,scenePoint:{sceneId:scene.id,...origin},castKarma:karmaCost.spent});
    await reconcileWeatherFields(scene,applyMarker);
    await message.update({[status]:'done',content:'<p>'+escape(item.name)+(slippery?' · '+field.side+' × '+field.side+' m por ':' · raio '+radius+' m por ')+(spirits||field.editedWeather&&c.unit!=='rounds'?secondsFor(c)+' s':c.duration+' rodadas')+(delay?' após '+delay/15+' rodada(s) de evocação':'')+'.</p>'+(field.editedWeather?'<p>'+escape(field.note)+'</p>':spirits?spiritFieldControls(field):destructiveFieldNote(field))});
    return field;
  }catch(error){
    if(region&&!fields(scene).some(entry=>entry.id===field.id))await region.delete();
    await message.update({[status]:'interrupted',content:'<p>Confira o Karma e a chuva registrada no mapa.</p>'});
    throw error;
  }
}

export function registerWeatherFields(enqueue,applyMarker,isPrimary){
  if(fxEnabled())registerWinterAttacks();
  const reconcile=scene=>{
    if(scene&&fields(scene).length&&isPrimary())enqueue(()=>{
      const currentScene=game.scenes.get(scene.id);
      if(currentScene)return reconcileWeatherFields(currentScene,applyMarker);
    });
  };
  const all=()=>{for(const scene of game.scenes)reconcile(scene);};
  Hooks.on('updateWorldTime',all);
  Hooks.on('combatTurnChange',combat=>reconcile(combat.scene??game.scenes.get(combat.sceneId)));
  Hooks.on('updateToken',(token,changes)=>{if('x' in changes||'y' in changes)reconcile(token.parent);});
  Hooks.on('createToken',token=>reconcile(token.parent));
  Hooks.on('deleteToken',token=>reconcile(token.parent));
  Hooks.on('canvasReady',all);
  const cancel=effect=>{
    const origin=timer(effect)?.weatherOrigin;
    if(!origin||!isPrimary())return;
    enqueue(async()=>{
      const scene=game.scenes.get(origin.sceneId);
      if(!scene)return;
      const entries=fields(scene);
      if(!entries.some(field=>field.id===origin.id))return;
      await scene.setFlag(MODULE_ID,key,entries.map(field=>field.id===origin.id?{...field,canceled:true}:field));
      await reconcileWeatherFields(scene,applyMarker);
    });
  };
  Hooks.on('deleteActiveEffect',cancel);
  Hooks.on('updateActiveEffect',effect=>{if(effect.disabled||timer(effect)?.expired)cancel(effect);});
}

