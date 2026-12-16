import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const key='animalTattoo';
const pendingKey='animalTattooPending';
const loanKey='animalTattooLoan';
const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const stamp=()=>calendarNow(game)??game.time.worldTime;
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const normalize=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=text=>foundry.utils.escapeHTML(String(text));
const tattoo=actor=>actor?.getFlag(MODULE_ID,key);
const bucket=actor=>'ef'+(actor.type==='NPC'?'_npc':'');
const alive=actor=>actor&&actor.system[bucket(actor)]?.value>0&&!actor.statuses.has(CONFIG.specialStatusEffects.DEFEATED);
const actorTokens=()=>game.scenes.contents.flatMap(scene=>scene.tokens.contents);
const rows=actor=>actor.getFlag(MODULE_ID,key+'.animals')??[];
const trapped=entry=>entry && Number.isFinite(entry.storedAt);
export const tattooTimeStops=actor=>trapped(tattoo(actor)?.held);

function loanDocs(animal,owner,id,settings){
  const types=[settings?.inkSkills!==false&&'Habilidade',settings?.inkArts!==false&&'Tecnica_Combate'];
  const best=new Map();
  for(const item of animal.items){
    if(!types.includes(item.type)||!(Number(item.system.nivel)>0))continue;
    const id=item.type+':'+normalize(item.name);
    if(Number(item.system.nivel)>Number(best.get(id)?.system.nivel??0))best.set(id,item);
  }
  return [...best.values()].filter(item=>
    !owner.items.some(old=>old.type===item.type&&!old.getFlag(MODULE_ID,loanKey)&&normalize(old.name)===normalize(item.name)&&
      Number(old.system.nivel)>=Number(item.system.nivel))).map(item=>{
    const doc=item.toObject();
    for(const field of ['_id','_stats','folder','sort','ownership'])delete doc[field];
    doc.flags={...doc.flags,[MODULE_ID]:{...doc.flags?.[MODULE_ID],[loanKey]:id}};
    return doc;
  });
}

export function tattooTrainedItem(item){
  if(!['Habilidade','Tecnica_Combate'].includes(item.type)||!item.actor)return item;
  const candidates=item.actor.items.filter(entry=>entry.type===item.type&&normalize(entry.name)===normalize(item.name)&&
    entry.getFlag(MODULE_ID,loanKey));
  return candidates.reduce((highest,next)=>Number(next.system.nivel)>Number(highest.system.nivel)?next:highest,item);
}

export async function startAnimalTattoo({item,c,source,scene,targetIds,record,message,karma,pay,applyMarker}){
  const owner=item.actor,settings=c.animalTattoo,token=scene.tokens.get(targetIds[0]),animal=token?.actor;
  if(!karma||!source||!animal||animal.uuid===owner.uuid||!owner.system[bucket(owner)]||!alive(owner))
    throw Error('Marque outra ficha para guardar na tatuagem e confira a EF e o Karma do evocador.');
  if(trapped(tattoo(animal)?.held)||token.getFlag(MODULE_ID,pendingKey)||rows(animal).length)
    throw Error('Há outra tatuagem em andamento nesta ficha.');
  if(settings.inkRest!==0&&tattoo(animal)?.cooldown>stamp())throw Error('Aguarde o intervalo entre usos da tatuagem.');
  const known=Math.max(1,Number(item.system.nivel)||Number(c.reviewedLevel)||1);
  const seconds=(settings.seconds??28800)*(settings.inkScale===false?1:known);
  if(!(seconds>0&&Number.isFinite(seconds)))throw Error('Confira o tempo na tatuagem.');
  const pending={id:message.id,owner:owner.uuid,ownerToken:source.uuid,item:item.uuid,due:stamp(),seconds,
    tattoo:record?.subject??'',config:c,whisper:message.whisper};
  await finishTattoo(token,pending,applyMarker,()=>pay(owner,karma));
  await message.update({[status]:'done',content:'<p>'+esc(animal.name)+' na tatuagem por até '+seconds+' s. '+esc(c.effectNote??'')+'</p>'+
    '<button type="button" data-tagmar-tattoo-release="'+esc(token.uuid)+'">Libertar criatura</button>'});
}

async function finishTattoo(token,pending,applyMarker,pay){
  const animal=token.actor,source=await fromUuid(pending.ownerToken),owner=source?.actor,item=await fromUuid(pending.item);
  const message=game.messages.get(pending.id);
  if(!pay)await token.unsetFlag(MODULE_ID,pendingKey);
  if(!message||!item||!owner||!animal||!alive(owner)){
    if(pay)throw Error('Confira a ficha e o token da tatuagem.');
    return;
  }
  const startsAt=pending.due,endsAt=startsAt+(pending.seconds??3600*pending.hours);
  if(endsAt<=stamp()){
    if(pay)throw Error('A duração da tatuagem já terminou.');
    return;
  }
  const settings=pending.config.animalTattoo,cost=settings?.inkEF??1;
  const marker={...pending.config,duration:endsAt-stamp(),unit:'seconds',markerKey:pending.id,
    effectName:'Tatuagem Animal · '+animal.name,effectNote:pending.tattoo+' · '+cost+' EF indisponível. '+(settings?.note??'')};
  const current=stamp(),calendar=calendarNow(game),delay=current-startsAt;
  const state={id:pending.id,owner:owner.uuid,ownerToken:source.uuid,token:token.uuid,storedAt:startsAt,
    endsAt,delay:settings?.inkDelay??75,rest:settings?.inkRest??25,calendar:calendar===null?null:calendar-delay,world:game.time.worldTime-delay,hidden:token.hidden};
  const made=[];
  try{
    await animal.setFlag(MODULE_ID,key+'.held',state);
    await token.update({hidden:true},{tagmarTattooInternal:true});
    const loans=loanDocs(animal,owner,pending.id,settings);
    if(loans.length)made.push(...await owner.createEmbeddedDocuments('Item',loans));
    await applyMarker(owner,item,marker,source.object,message.id,message.whisper);
    const ef=Number(owner.system[bucket(owner)]?.value);
    await owner.update({['system.'+bucket(owner)+'.value']:ef-cost,[path+key+'.animals']:[...rows(owner),{token:token.uuid,id:state.id,cost}]});
    if(pay)await pay();
  }catch(error){
    if(rows(owner).some(r=>r.id===state.id))await owner.update({['system.'+bucket(owner)+'.value']:Number(owner.system[bucket(owner)].value)+cost,
      [path+key+'.animals']:rows(owner).filter(r=>r.id!==state.id)},{tagmarTattooInternal:true});
    if(made.length)await owner.deleteEmbeddedDocuments('Item',made.map(doc=>doc.id));
    const mark=owner.effects.find(effect=>timer(effect)?.markerKey===state.id);
    if(mark)await mark.delete();
    await token.update({hidden:state.hidden},{tagmarTattooInternal:true});
    await animal.unsetFlag(MODULE_ID,key+'.held');
    throw error;
  }
}

const clockFields=new Set(['endsAt','startsAt','startAt','appliedAt','nextAt','due','ready','startedAt','nextCheck','lastCheck',
  'castWorldTime','timedStart','nextTick','nextTickAt','lastTickAt','readyAt','releaseAt','triggerAt','crystalDeadline']);
function shiftClock(value,delta,worldDelta,field){
  if(Number.isFinite(value)&&clockFields.has(field))return value+(field==='castWorldTime'?worldDelta:delta);
  if(Array.isArray(value))return value.map(entry=>shiftClock(entry,delta,worldDelta));
  if(value&&Object.getPrototypeOf(value)===Object.prototype)return Object.fromEntries(Object.entries(value)
    .map(([key,item])=>[key,shiftClock(item,delta,worldDelta,key)]));
  return value;
}

async function restoreAnimal(token,state,end){
  const animal=token.actor,owner=await fromUuid(state.owner),source=await fromUuid(state.ownerToken);
  const spent=Math.max(0,end-state.storedAt),worldDelta=game.time.worldTime-state.world;
  const updates=animal.effects.filter(effect=>timer(effect)).map(effect=>{
    const t=timer(effect);
    const elapsed=t.clock==='world'?worldDelta:state.calendar===null||calendarNow(game)===null?worldDelta:calendarNow(game)-state.calendar;
    return {_id:effect.id,[path+'spellTimer']:shiftClock(t,elapsed,worldDelta)};
  });
  if(updates.length)await animal.updateEmbeddedDocuments('ActiveEffect',updates,{tagmarTattooInternal:true});
  if(owner){
    const ids=owner.items.filter(doc=>doc.getFlag(MODULE_ID,loanKey)===state.id).map(doc=>doc.id);
    if(ids.length)await owner.deleteEmbeddedDocuments('Item',ids);
    const mark=owner.effects.find(effect=>timer(effect)?.markerKey===state.id);
    if(mark)await mark.delete();
    await owner.setFlag(MODULE_ID,key+'.animals',rows(owner).filter(entry=>entry.id!==state.id));
  }
  await animal.update({[path+key+'.-=held']:null,[path+key+'.cooldown']:end+spent*(state.rest??25)/100},{tagmarTattooInternal:true});
  const x=source?.parent?.id===token.parent.id?source.x:token.x;
  const y=source?.parent?.id===token.parent.id?source.y:token.y;
  await token.update({hidden:state.hidden,x,y},{tagmarTattooInternal:true,animate:false});
}

export async function releaseTattoo(item,sender,request,message){
  const token=await fromUuid(request.token),animal=token?.actor,held=tattoo(animal)?.held;
  if(!sender||!item.actor.testUserPermission(sender,'OWNER')||!trapped(held)||held.id!==request.original||held.owner!==item.actor.uuid)
    throw Error('O animal não está numa tatuagem desta ficha.');
  if(held.releaseAt)throw Error('A libertação já está em curso.');
  const delay=held.delay??75;
  if(delay)await animal.setFlag(MODULE_ID,key+'.held.releaseAt',stamp()+delay);
  else await restoreAnimal(token,held,stamp());
  await message.update({[status]:'done',content:delay?'<p>Libertação em '+delay+' s.</p>':'<p>Criatura libertada.</p>'});
}

export function registerAnimalTattoos(enqueue,isGM,applyMarker){
  const tick=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const token of actorTokens()){
        const pending=token.getFlag(MODULE_ID,pendingKey);
        if(pending && pending.due<=stamp())await finishTattoo(token,pending,applyMarker);
        const held=tattoo(token.actor)?.held;
        if(!trapped(held)||held.token!==token.uuid)continue;
        const owner=await fromUuid(held.owner),end=Math.min(held.endsAt,held.releaseAt??Infinity);
        if(!alive(owner)||stamp()>=end)await restoreAnimal(token,held,Math.min(stamp(),end));
      }
    });
  };
  for(const hook of ['updateWorldTime','canvasReady','deleteToken'])Hooks.on(hook,tick);
  // A exclusão manual do marcador também encerra a estase.
  Hooks.on('deleteActiveEffect',effect=>{
    const id=timer(effect)?.markerKey,owner=effect.parent;
    if(!id||!isGM()||owner?.documentName!=='Actor')return;
    const link=rows(owner).find(row=>row.id===id);
    if(!link)return;
    void enqueue(async()=>{
      const token=await fromUuid(link.token),held=tattoo(token?.actor)?.held;
      if(held?.id===id&&held.owner===owner.uuid)await restoreAnimal(token,held,Math.min(stamp(),held.endsAt));
    });
  });
  Hooks.on('preUpdateToken',(token,data,options)=>{
    if(tattooTimeStops(token.actor)&&!options.tagmarTattooInternal&&['x','y','hidden'].some(key=>Object.hasOwn(data,key)))return false;
  });
  Hooks.on('preUpdateActor',(actor,change,options)=>{
    if(options.tagmarTattooInternal)return;
    const flat=foundry.utils.flattenObject(change),key='system.'+bucket(actor);
    if(tattooTimeStops(actor)&&Object.keys(flat).some(field=>/^system\.(ef|eh|karma)(?:_npc)?\./u.test(field)))return false;
    const amount=rows(actor).reduce((sum,r)=>sum+(r.cost??1),0),value=Number(flat[key+'.value']),limit=Number(actor.system[bucket(actor)]?.max)-amount;
    if(amount&&value>limit&&value>actor.system[bucket(actor)].value){
      if(Object.hasOwn(change,key+'.value'))change[key+'.value']=limit;
      else foundry.utils.setProperty(change,key+'.value',limit);
    }
  });
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    for(const button of html.querySelectorAll('[data-tagmar-tattoo-release]'))button.addEventListener('click',async()=>{
      const item=await fromUuid(message.getFlag(MODULE_ID,'castRequest')?.itemUuid);
      if(!item?.isOwner)return;
      await ChatMessage.create({whisper:[...new Set([game.user.id,...game.users.filter(user=>user.isGM).map(user=>user.id)])],
        content:'<p>Libertando animal da tatuagem.</p>',flags:{[MODULE_ID]:{castRequest:{kind:'release-tattoo-animal',
          status:'pending',itemUuid:item.uuid,token:button.dataset.tagmarTattooRelease,original:message.id}}}});
    });
  });
}
