import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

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
const ownAnimal=(animal,owner)=>animal.effects.some(effect=>{
  const state=timer(effect),bond=state?.animalBond;
  return !effect.disabled&&!state?.expired&&bond?.family==='elo-animal'&&bond.owner===owner.uuid&&
    (bond.permanent===true||state.endsAt===null);
});
const alive=actor=>actor&&actor.system[bucket(actor)]?.value>0&&!actor.statuses.has(CONFIG.specialStatusEffects.DEFEATED);
const actorTokens=()=>game.scenes.contents.flatMap(scene=>scene.tokens.contents);
const rows=actor=>actor.getFlag(MODULE_ID,key+'.animals')??[];
const trapped=entry=>entry && Number.isFinite(entry.storedAt);
export const tattooTimeStops=actor=>trapped(tattoo(actor)?.held);

function loanDocs(animal,owner,id){
  return animal.items.filter(item=>['Habilidade','Tecnica_Combate'].includes(item.type)&&Number(item.system.nivel)>0&&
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

function closeEnough(scene,a,b){
  const p=center(a),q=center(b);
  return p&&q&&Math.hypot(p.x-q.x,p.y-q.y)*scene.grid.distance/scene.grid.size<=2.001;
}

export async function startAnimalTattoo({item,c,source,scene,targetIds,record,message,karma,pay}){
  const owner=item.actor,level=c.animalTattoo.limit,token=scene.tokens.get(targetIds[0]),animal=token?.actor;
  const maxStage=level===0?2*Number(owner.system.estagio):level;
  if(!karma||!alive(owner)||!alive(animal)||animal.type!=='NPC'||animal.uuid===owner.uuid||
    !ownAnimal(animal,owner)||Number(animal.system.estagio)>maxStage||!closeEnough(scene,source,token))
    throw Error('Toque um animal vivo com Elo Animal permanente e dentro do Estágio deste efeito.');
  const held=tattoo(animal)?.held;
  if(trapped(held)||tattoo(animal)?.cooldown>stamp()||token.getFlag(MODULE_ID,pendingKey))
    throw Error('O animal está guardado, aguardando o intervalo entre usos ou já está sob evocação.');
  const known=Number(item.system.nivel);
  if(!Number.isFinite(known)||known<1)throw Error('Confira o nível conhecido de Tatuagem Animal.');
  const pending={id:message.id,owner:owner.uuid,ownerToken:source.uuid,item:item.uuid,due:stamp()+150,hours:8*known,
    tattoo:record?.subject??'',config:c,whisper:message.whisper};
  await token.setFlag(MODULE_ID,pendingKey,pending);
  try{await pay(owner,karma);}catch(error){await token.unsetFlag(MODULE_ID,pendingKey);throw error;}
  await message.update({[status]:'done',content:'<p>A inscrição começará a guardar '+esc(animal.name)+' após dez rodadas.</p>'+
    '<button type="button" data-tagmar-tattoo-release="'+esc(token.uuid)+'">Libertar animal</button>'});
}

async function finishTattoo(token,pending,applyMarker){
  const animal=token.actor,source=await fromUuid(pending.ownerToken),owner=source?.actor,item=await fromUuid(pending.item);
  const message=game.messages.get(pending.id);
  await token.unsetFlag(MODULE_ID,pendingKey);
  if(!message||!item||!owner||!alive(owner)||!alive(animal)||!ownAnimal(animal,owner)||!closeEnough(token.parent,source,token))return;
  const startsAt=pending.due,endsAt=startsAt+3600*pending.hours;
  if(endsAt<=stamp())return;
  const marker={...pending.config,duration:endsAt-stamp(),unit:'seconds',markerKey:pending.id,
    effectName:'Tatuagem Animal · '+animal.name,effectNote:pending.tattoo+' · 1 EF indisponível. Use as capacidades compatíveis da ficha.'};
  const current=stamp(),calendar=calendarNow(game),delay=current-startsAt;
  const state={id:pending.id,owner:owner.uuid,ownerToken:source.uuid,token:token.uuid,storedAt:startsAt,
    endsAt,calendar:calendar===null?null:calendar-delay,world:game.time.worldTime-delay,hidden:token.hidden};
  const made=[];
  try{
    await animal.setFlag(MODULE_ID,key+'.held',state);
    await token.update({hidden:true},{tagmarTattooInternal:true});
    made.push(...await owner.createEmbeddedDocuments('Item',loanDocs(animal,owner,pending.id)));
    await applyMarker(owner,item,marker,source.object,message.id,message.whisper);
    const ef=Number(owner.system[bucket(owner)]?.value);
    await owner.update({['system.'+bucket(owner)+'.value']:ef-1,[path+key+'.animals']:[...rows(owner),{token:token.uuid,id:state.id}]});
  }catch(error){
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
  await animal.update({[path+key+'.-=held']:null,[path+key+'.cooldown']:end+spent/4},{tagmarTattooInternal:true});
  const x=source?.parent?.id===token.parent.id?source.x:token.x;
  const y=source?.parent?.id===token.parent.id?source.y:token.y;
  await token.update({hidden:state.hidden,x,y},{tagmarTattooInternal:true,animate:false});
}

export async function releaseTattoo(item,sender,request,message){
  const token=await fromUuid(request.token),animal=token?.actor,held=tattoo(animal)?.held;
  if(!sender||!item.actor.testUserPermission(sender,'OWNER')||!trapped(held)||held.id!==request.original||held.owner!==item.actor.uuid)
    throw Error('O animal não está numa tatuagem desta ficha.');
  if(held.releaseAt)throw Error('A libertação já está em curso.');
  await animal.setFlag(MODULE_ID,key+'.held.releaseAt',stamp()+75);
  await message.update({[status]:'done',content:'<p>O animal sairá após cinco rodadas de concentração.</p>'});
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
  Hooks.on('preUpdateToken',(token,data,options)=>{
    if(tattooTimeStops(token.actor)&&!options.tagmarTattooInternal&&['x','y','hidden'].some(key=>Object.hasOwn(data,key)))return false;
  });
  Hooks.on('preUpdateActor',(actor,change,options)=>{
    if(options.tagmarTattooInternal)return;
    const flat=foundry.utils.flattenObject(change),key='system.'+bucket(actor);
    if(tattooTimeStops(actor)&&Object.keys(flat).some(field=>/^system\.(ef|eh|karma)(?:_npc)?\./u.test(field)))return false;
    const amount=rows(actor).length,value=Number(flat[key+'.value']),limit=Number(actor.system[bucket(actor)]?.max)-amount;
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
