import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {animalBondActive} from './desenvolvimento-animal.mjs';

const mark='animalMimic', borrowed='animalMimicItem',path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const stamp=()=>calendarNow(game)??game.time.worldTime;
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=text=>foundry.utils.escapeHTML(String(text));
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const distance=(scene,a,b)=>Math.hypot((a.object.center.x-b.object.center.x)*scene.grid.distance/scene.grid.size,
  (a.object.center.y-b.object.center.y)*scene.grid.distance/scene.grid.size,(a.elevation??0)-(b.elevation??0));
const dead=actor=>actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||actor.system.ef_npc?.value<=-16;
const candidates=actor=>actor.type==='NPC'&&(!actor.flags?.tagmarSync?.categoryCode||['AD','AG'].includes(actor.flags.tagmarSync.categoryCode));
const mundane=item=>item.type==='Combate'&&item.system.tipo!=='MAG'&&!item.flags?.tagmarSync?.healTarget;
const valid=(effect,id)=>{
  const data=timer(effect),now=data?.clock==='world'?game.time.worldTime:stamp();
  return !effect.disabled&&!data?.expired&&data?.[mark]?.id===id&&data.endsAt>now;
};

function donorSelection(scene,owner,source,target,spec,quota,sender){
  const entries=String(spec).split(/\r?\n/u).map(line=>line.trim()).filter(Boolean);
  if(!entries.length||entries.length>quota.capabilities)throw Error('Escolha até '+quota.capabilities+' capacidades naturais.');
  const seen=new Set(), donors=new Map();
  for(const line of entries){
    const [name,ability,hours,...unexpected]=line.split('|').map(value=>value.trim());
    if(!name||!ability||unexpected.length||seen.has(fold(ability)))throw Error('Use uma linha por capacidade, como Doador | Capacidade.');
    const matches=scene.tokens.filter(token=>token.id===name||fold(token.name)===fold(name));
    const token=matches.length===1?matches[0]:null,actor=token?.actor;
    if(!actor||!token.object||actor.uuid===target.actor.uuid||actor.uuid===owner.uuid||token.hidden&&!sender.isGM||
      !candidates(actor)||distance(scene,source,token)>2.001)
      throw Error('Confira se '+name+' é um animal distinto e está ao lado do evocador.');
    const deceased=dead(actor);
    if(deceased&&(!hours||!Number.isFinite(Number(hours))||Number(hours)<0||Number(hours)>24))
      throw Error('Informe quantas horas se passaram desde a morte do doador, até 24.');
    if(!donors.has(token.id))donors.set(token.id,{actor,deceased,abilities:[]});
    donors.get(token.id).abilities.push(ability);
    seen.add(fold(ability));
  }
  if(donors.size>quota.donors)throw Error('Este nível aceita até '+quota.donors+' animais doadores.');
  return donors.values();
}

function adaptedAttack(donor,item,recipient){
  const data=foundry.utils.deepClone(item.toObject().system);
  const maximum=recipient.items.filter(mundane).reduce((max,entry)=>Math.max(max,Number(entry.system.dano?.d100)||0),0);
  if(!maximum)throw Error('A ficha receptora precisa de um ataque de referência para calcular o dano.');
  const loss=Math.max(0,Number(donor.system.estagio)-Number(recipient.system.estagio));
  const attr=Number(donor.system.atributos?.[data.bonus])||0;
  for(const suffix of ['l','m','p'])data['def_'+suffix]=(Number(data['def_'+suffix])||0)+attr-loss;
  data.bonus='';
  for(const key of Object.keys(data.dano??{}))if(/^d\d+$/.test(key))
    data.dano[key]=Math.ceil(maximum*Number(key.slice(1))/100);
  return data;
}

function pickAbility(donor,recipient,ability,id){
  if(fold(ability)==='vb'){
    const vb=Number(donor.system.vb);
    if(!Number.isFinite(vb)||vb<1)throw Error('Confira a velocidade base do doador.');
    return {speed:vb,name:'Velocidade base '+vb};
  }
  if(/^especial:\s*\S/iu.test(ability))return {name:ability.replace(/^especial:\s*/iu,''),special:true};
  const sources=donor.items.filter(item=>(['Habilidade','Tecnica_Combate'].includes(item.type)||mundane(item))&&
    Number(item.system.nivel)>0&&fold(item.name)===fold(ability));
  if(sources.length!==1)throw Error('A capacidade '+ability+' precisa constar da ficha do doador.');
  const item=sources[0],data=item.toObject();
  for(const field of ['_id','folder','_stats','ownership','sort'])delete data[field];
  data.flags={...data.flags,[MODULE_ID]:{[borrowed]:id}};
  if(mundane(item))data.system=adaptedAttack(donor,item,recipient);
  return {doc:data,name:item.name};
}

export async function mimicAnimals({item,c,source,target,scene,record,message,sender,karma,pay,applyMarker}){
  const owner=item.actor,recipient=target?.actor,quota=c.animalMimic;
  if(!recipient||!candidates(recipient)||dead(recipient)||recipient.uuid===owner.uuid||!animalBondActive(recipient,owner)||
    !karma||distance(scene,source,target)>2.001)throw Error('Marque um animal vivo com Elo Animal, ao lado do evocador.');
  const donors=[...donorSelection(scene,owner,source,target,record?.subject,quota,sender)];
  const planned=donors.map(donor=>({...donor,picks:donor.abilities.map(ability=>pickAbility(donor.actor,recipient,ability,message.id))}));
  const accepted=[];
  await message.update({[status]:'running'});
  await pay(owner,karma);
  for(const donor of planned){
    if(!donor.deceased&&!animalBondActive(donor.actor,owner)){
      const rm=await spellResistance(donor.actor,karma.force,'Magía',{whisper:message.whisper,card:message});
      if(rm?.success!==false)continue;
    }
    accepted.push(...donor.picks);
  }
  const docs=accepted.filter(entry=>entry.doc).map(entry=>entry.doc);
  if(!accepted.length){
    await message.update({[status]:'done',content:'<p>Nenhuma capacidade transferida. Os doadores resistiram.</p>'});
    return;
  }
  let created=[];
  try{
    if(docs.length)created=await recipient.createEmbeddedDocuments('Item',docs);
    await applyMarker(recipient,item,{...c,markerKey:message.id,effectName:'Mimetismo Animal · '+recipient.name,
      animalMimicState:{id:message.id,owner:owner.uuid},vbOverride:accepted.find(entry=>entry.speed)?.speed,
      effectNote:'Capacidades copiadas: '+accepted.map(entry=>entry.name).join(', ')+'. A mestragem conduz adaptações narrativas.'},
      target.object,message.id,message.whisper);
    if(!recipient.effects.some(effect=>valid(effect,message.id)))throw Error('Não foi possível registrar o Mimetismo Animal.');
  }catch(error){
    if(created.length)await recipient.deleteEmbeddedDocuments('Item',created.map(entry=>entry.id));
    throw error;
  }
  await message.update({[status]:'done',content:'<p>Mimetismo Animal · '+esc(accepted.map(entry=>entry.name).join(', '))+
    '.</p><button type=button data-tagmar-clear-mimic="'+esc(target.uuid)+'">Encerrar Mimetismo</button>'});
}

export async function endAnimalMimic(item,sender,request,message){
  if(!sender||!item?.actor?.testUserPermission(sender,'OWNER'))throw Error('Mimetismo ativo indisponível.');
  const token=await fromUuid(request.target),actor=token?.actor;
  const effect=actor?.effects.find(entry=>valid(entry,request.original)&&timer(entry)[mark].owner===item.actor.uuid);
  if(!effect)throw Error('Mimetismo ativo indisponível.');
  await effect.delete();
  await message.update({[status]:'done',content:'<p>Mimetismo Animal encerrado.</p>'});
}

export function registerMimicAnimals(enqueue,isGM){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      const actors=new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.filter(token=>!token.actorLink).map(token=>token.actor))]
        .filter(Boolean).map(actor=>[actor.uuid,actor]));
      for(const actor of actors.values()){
        const ids=actor.items.filter(item=>{
          const id=item.getFlag(MODULE_ID,borrowed);
          return id&&!actor.effects.some(effect=>valid(effect,id));
        }).map(item=>item.id);
        if(ids.length)await actor.deleteEmbeddedDocuments('Item',ids);
      }
    });
  };
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('canvasReady',sweep);
  Hooks.on('deleteActiveEffect',effect=>{if(timer(effect)?.[mark])sweep();});
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    for(const button of html.querySelectorAll('[data-tagmar-clear-mimic]'))button.addEventListener('click',async()=>{
      const item=await fromUuid(message.getFlag(MODULE_ID,'castRequest')?.itemUuid);
      if(!item?.isOwner)return;
      await ChatMessage.create({whisper:[...new Set([game.user.id,...game.users.filter(user=>user.isGM).map(user=>user.id)])],
        content:'<p>Encerrando Mimetismo Animal.</p>',flags:{[MODULE_ID]:{castRequest:{
          kind:'end-animal-mimic',status:'pending',itemUuid:item.uuid,target:button.dataset.tagmarClearMimic,original:message.id}}}});
    });
  });
}
