import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID,edgeDistance} from './core.mjs';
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

async function donorSelection(scene,owner,source,target,spec,quota,sender){
  const entries=String(spec).split(/\r?\n/u).map(line=>line.trim()).filter(Boolean);
  if(!entries.length||entries.length>quota.capabilities)throw Error('Escolha até '+quota.capabilities+' capacidades naturais.');
  const seen=new Set(), donors=new Map();
  for(const line of entries){
    if(quota.beast&&quota.copyText&&!line.includes('|')&&/^especial:\s*\S/iu.test(line)){
      if(!donors.has(owner.uuid))donors.set(owner.uuid,{actor:owner,deceased:false,abilities:[]});
      donors.get(owner.uuid).abilities.push(line);continue;
    }
    const [name,ability,hours,...unexpected]=line.split('|').map(value=>value.trim());
    if(!name||!ability||unexpected.length||seen.has(fold(ability)))throw Error('Use uma linha por capacidade, como Doador | Capacidade.');
    if(quota.edited){
      const visible=scene.tokens.filter(t=>t.actor&&(!t.hidden||sender.isGM));
      const perfect=visible.filter(t=>[t.id,t.uuid,t.actor.id,t.actor.uuid].includes(name));
      const choices=perfect.length?perfect:visible.filter(t=>fold(t.name)===fold(name)||fold(t.actor.name)===fold(name));
      if(choices.length>1)throw Error('Há mais de uma ficha com esse nome. Use o ID do token.');
      const t=choices[0];
      let donor=t?.actor;
      if(!donor&&!quota.limited){
        donor=game.actors.get(name)??(/^Actor\.|^Compendium\./.test(name)?await fromUuid(name):null);
        if(donor?.documentName!=='Actor'||!sender.isGM&&!donor.testUserPermission(sender,'OBSERVER'))donor=null;
      }
      if(!donor||donor.uuid===target.actor.uuid)throw Error('Informe um doador distinto e acessível. Com alcance limitado, use uma ficha da cena.');
      if(quota.limited&&edgeDistance(scene,source,t)>quota.reach+.00001)throw Error('Doador fora do alcance configurado.');
      if(!donors.has(donor.uuid))donors.set(donor.uuid,{actor:donor,deceased:dead(donor),abilities:[]});
      donors.get(donor.uuid).abilities.push(ability);
      seen.add(fold(ability));continue;
    }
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

function adaptedAttack(donor,item,recipient,quota){
  const data=foundry.utils.deepClone(item.toObject().system);
  const maximum=recipient.items.filter(mundane).reduce((max,entry)=>Math.max(max,Number(entry.system.dano?.d100)||0),0);
  if(!maximum&&!quota.edited)throw Error('A ficha receptora precisa de um ataque de referência para calcular o dano.');
  const loss=quota.adjustColumns===false?0:Math.max(0,(Number(donor.system.estagio)||0)-(Number(recipient.system.estagio)||0))*(quota.stageLoss??1);
  const attr=Number(donor.system.atributos?.[data.bonus])||0;
  for(const suffix of ['l','m','p'])data['def_'+suffix]=(Number(data['def_'+suffix])||0)+attr-loss;
  data.bonus='';
  if(maximum&&quota.adaptDamage!==false){
    for(const key of Object.keys(data.dano??{}))if(/^d\d+$/.test(key))
      data.dano[key]=Math.ceil(maximum*Number(key.slice(1))/100);
    if(quota.edited)data.dano_base={...data.dano};
  }
  return data;
}

function pickAbility(donor,recipient,ability,id,quota){
  if(fold(ability)==='vb'){
    if(quota.copySpeed===false)throw Error('Ative Velocidade Base no FX deste nível.');
    const vb=Number(donor.system.v_base||donor.system.vb);
    if(!Number.isFinite(vb)||vb<1)throw Error('Confira a velocidade base do doador.');
    return {speed:vb,name:'Velocidade base '+vb};
  }
  if(quota.copyText!==false&&/^especial:\s*\S/iu.test(ability))return {name:ability.replace(/^especial:\s*/iu,''),special:true};
  const sources=donor.items.filter(item=>(['Habilidade','Tecnica_Combate'].includes(item.type)||mundane(item))&&
    (!quota.edited||quota[({Habilidade:'copyTraits',Tecnica_Combate:'copyTech',Combate:'copyAttacks'})[item.type]])&&
    Number(item.system.nivel)>0&&fold(item.name)===fold(ability));
  if(sources.length!==1)throw Error('A capacidade '+ability+' precisa constar da ficha do doador.');
  const item=sources[0],data=item.toObject();
  for(const field of ['_id','folder','_stats','ownership','sort'])delete data[field];
  data.flags={...data.flags,[MODULE_ID]:{[borrowed]:id}};
  if(quota.edited)data.effects=[];
  if(mundane(item))data.system=adaptedAttack(donor,item,recipient,quota);
  else if(quota.beast&&quota.beastLevel!=='source'){
    const level=quota.beastLevel==='tier'?quota.level:quota.beastLevel==='custom'?quota.beastValue:recipient.system.estagio;
    data.system.nivel=Math.max(1,Math.floor(Number(level)||1));
  }
  return {doc:data,name:item.name};
}

export async function mimicAnimals({item,c,source,target,scene,record,message,sender,karma,pay,applyMarker}){
  const owner=item.actor,recipient=target?.actor,quota={...c.animalMimic,level:c.reviewedLevel};
  const label=quota.beast?'Bestializar':'Mimetismo Animal';
  if(!recipient||!karma)throw Error('Marque uma ficha para receber a capacidade.');
  if(!quota.edited&&(!candidates(recipient)||dead(recipient)||recipient.uuid===owner.uuid||!animalBondActive(recipient,owner)||distance(scene,source,target)>2.001))throw Error('Marque um animal vivo com Elo Animal, ao lado do evocador.');
  const donors=[...await donorSelection(scene,owner,source,target,record?.subject,quota,sender)];
  const planned=donors.map(donor=>({...donor,picks:donor.abilities.map(ability=>pickAbility(donor.actor,recipient,ability,message.id,quota))}));
  const accepted=[];
  await message.update({[status]:'running'});
  await pay(owner,karma);
  for(const donor of planned){
    if(!donor.deceased&&donor.actor.uuid!==owner.uuid&&(quota.edited?quota.rm:!animalBondActive(donor.actor,owner))){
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
    await applyMarker(recipient,item,{...c,markerKey:message.id,effectName:label+' · '+recipient.name,
      animalMimicState:{id:message.id,owner:owner.uuid},vbOverride:accepted.find(entry=>entry.speed)?.speed,
      effectNote:(quota.beast?quota.note+' ':'')+'Capacidades copiadas: '+accepted.map(entry=>entry.name).join(', ')+'. A mestragem conduz adaptações narrativas.'},
      target.object,message.id,message.whisper);
    if(!recipient.effects.some(effect=>valid(effect,message.id)))throw Error('Não foi possível registrar o Mimetismo Animal.');
  }catch(error){
    if(created.length)await recipient.deleteEmbeddedDocuments('Item',created.map(entry=>entry.id));
    throw error;
  }
  await message.update({[status]:'done',content:'<p>'+label+' · '+esc(accepted.map(entry=>entry.name).join(', '))+
    '.</p><button type=button data-tagmar-clear-mimic="'+esc(target.uuid)+'">Encerrar '+label+'</button>'});
}

export async function endAnimalMimic(item,sender,request,message){
  if(!sender||!item?.actor?.testUserPermission(sender,'OWNER'))throw Error('Mimetismo ativo indisponível.');
  const token=await fromUuid(request.target),actor=token?.actor;
  const effect=actor?.effects.find(entry=>valid(entry,request.original)&&timer(entry)[mark].owner===item.actor.uuid);
  if(!effect)throw Error('Mimetismo ativo indisponível.');
  await effect.delete();
  await message.update({[status]:'done',content:'<p>'+esc(item.name)+' encerrado.</p>'});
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
        content:'<p>Encerrando '+esc(item.name)+'.</p>',flags:{[MODULE_ID]:{castRequest:{
          kind:'end-animal-mimic',status:'pending',itemUuid:item.uuid,sceneId:message.getFlag(MODULE_ID,'castRequest')?.sceneId,target:button.dataset.tagmarClearMimic,original:message.id}}}});
    });
  });
}
