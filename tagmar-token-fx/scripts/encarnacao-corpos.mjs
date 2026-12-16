import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const key='incarnatedSoul';
const wandering='summonedWanderingSpirits';
const gemKey='capturedCivilizedSouls';
const lost='lostIncarnatedSoul';
const itemKey='incarnatedTalent';
const day=86400;
const normalize=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=text=>foundry.utils.escapeHTML(String(text));
const stamp=()=>calendarNow(game)??game.time.worldTime;
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const field=(actor,key)=>key+(actor.type==='NPC'?'_npc':'');
const active=effect=>{
  const data=timer(effect),clock=data?.clock==='world'?game.time.worldTime:calendarNow(game);
  return !effect.disabled&&!effect.isSuppressed&&!data?.expired&&(!Number.isFinite(data?.endsAt)||!Number.isFinite(clock)||clock<data.endsAt);
};
const alive=actor=>actor?.system?.[field(actor,'ef')]?.value>0&&!actor.statuses.has(CONFIG.specialStatusEffects.DEFEATED);
const stage=actor=>Number(actor.system.estagio)||0;
const byId=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const abilities=new Set(['Habilidade','Tecnica_Combate','Magia','Combate']);
const isCivilized=actor=>actor?.type==='Personagem'||['civilizada','civilizado','humanoide'].includes(normalize(
  actor?.getFlag(MODULE_ID,'bodyClassification')?.kind??actor?.flags?.tagmarSync?.bodyClassification?.kind));

function heldByGem(actor,row){
  if(!row.tracked)return true;
  return actor?.effects.some(e=>active(e)&&timer(e)?.capturedCivilizedSoul?.id===row.id)??false;
}

export function soulGemChoices(caster){
  const actors=byId(),now=stamp(),choices=[];
  for(const gem of caster.items.filter(item=>item.type==='Pertence')){
    for(const soul of gem.getFlag(MODULE_ID,gemKey)??[]){
      if(soul.used||soul.until!==null&&soul.until<=now)continue;
      const actor=actors.get(soul.uuid);
      if(!actor||!heldByGem(actor,soul)||!actor.testUserPermission(game.user,'OBSERVER'))continue;
      choices.push({value:'gema:'+gem.id+':'+soul.id,label:actor.name+' · '+gem.name});
    }
  }
  return choices;
}

async function chooseSoul(name,sender){
  let actor;
  const allowed=entry=>entry?.documentName==='Actor'&&(sender.isGM||entry.testUserPermission(sender,'OBSERVER'));
  if(game.actors.has(name))actor=game.actors.get(name);
  else if(/^(Actor|Compendium|Scene)\./u.test(name))actor=await fromUuid(name);
  else{
    const matches=[...byId().values()].filter(entry=>allowed(entry)&&normalize(entry.name)===normalize(name));
    if(matches.length===1)actor=matches[0];
    else if(matches.length>1)throw Error('Há mais de uma ficha com esse nome. Informe o UUID da alma.');
    else{
      const pack=game.packs.get(game.system.id+'.criaturas-t3er');
      const entries=(await pack?.getIndex())?.filter(entry=>normalize(entry.name)===normalize(name))??[];
      if(entries.length===1)actor=await pack.getDocument(entries[0]._id);
    }
  }
  if(!allowed(actor))throw Error('Escolha a ficha da alma pelo nome ou UUID, com permissão de Observador.');
  return actor;
}

async function capturedSoulMark(actor){
  for(const effect of actor.effects.filter(active)){
    const data=timer(effect);
    if(data?.capturedCivilizedSoul)return effect;
    if(!data?.source||!/^carcere de almas\b/u.test(normalize(effect.name)))continue;
    const source=await fromUuid(data.source);
    if(normalize(source?.name)==='carcere de almas')return effect;
  }
  return null;
}

export async function storeSoulCapture({item,actor,c,record,message}){
  const editable=c.soulCapture?.editable;
  if(!editable&&(!alive(actor)||!isCivilized(actor)||actor.getFlag(MODULE_ID,key)))throw Error('Marque um ser de raça civilizada com sua própria alma.');
  if(editable&&await capturedSoulMark(actor))throw Error('Esta alma já está aprisionada.');
  const captures=item.actor.items.filter(doc=>doc.type==='Pertence'&&normalize(doc.name)===normalize(record?.subject));
  if(captures.length!==1)throw Error('Identifique uma gema com nome único no inventário antes de capturar uma alma.');
  const crystal=captures[0],list=crystal.getFlag(MODULE_ID,gemKey)??[];
  if(list.length>=(editable?c.soulCapture.capacity:3)||!editable&&list.some(row=>!row.used&&row.uuid===actor.uuid))
    throw Error('A gema já atingiu sua capacidade de almas.');
  const capture={id:message.id,uuid:actor.uuid,crystal:crystal.uuid,until:c.effectCondition?null:stamp()+c.duration*day,used:false};
  if(editable){
    capture.tracked=true;
    capture.until=null;
  }
  return {capture,commit:async()=>{
    if(!editable)return crystal.setFlag(MODULE_ID,gemKey,[...list,capture]);
    const mark=actor.effects.find(e=>timer(e)?.capturedCivilizedSoul?.id===capture.id);
    if(!mark)throw Error('Confira o vínculo da alma antes de registrar a gema.');
    const current=crystal.getFlag(MODULE_ID,gemKey)??[];
    try{
      if(current.length>=c.soulCapture.capacity)throw Error('Gema sem usos restantes.');
      await crystal.setFlag(MODULE_ID,gemKey,[...current,{...capture,until:timer(mark).endsAt}]);
    }catch(error){
      await mark.delete();
      throw error;
    }
  }};
}

function requireKnowledge(actor){
  for(const name of ['possessao','necroconhecimento']){
    if(!actor.items.some(item=>item.type==='Magia'&&normalize(item.name).replace(/\s+/gu,'')===name&&Number(item.system.nivel)>=10))
      throw Error('A Encarnação requer Possessão 10 e Necroconhecimento 10 na ficha.');
  }
}

function localSpirits(scene){
  return scene.tokens.filter(token=>token.actor&&(['fantasma','espirito','alma'].includes(normalize(token.actor.getFlag(MODULE_ID,'bodyClassification')?.kind))||
    /fantasma|espectro|espirito/u.test(normalize(token.actor.name))&&Number(token.actor.system[field(token.actor,'ef')]?.max)===0));
}

function records(actor){return actor.getFlag(MODULE_ID,wandering)??[];}
async function summonWanderer({item,scene,record,sender,message,karma,pay}){
  const caster=item.actor;
  const [name,relation,...more]=String(record?.subject??'').split('|').map(word=>word.trim());
  const will=normalize(relation);
  if(!name||more.length||(relation&&!['aceita','recusa'].includes(will)))throw Error('Informe o nome do espírito.');
  const spirit=await chooseSoul(name,sender);
  if(alive(spirit)&&!localSpirits(scene).some(token=>token.actor.uuid===spirit.uuid)&&!spirit.getFlag(MODULE_ID,'bodyClassification')?.wandering)
    throw Error('Escolha uma ficha de espírito vagante ou falecido.');
  const time=stamp(),prior=records(caster).filter(entry=>entry.until>time);
  if(prior.some(entry=>entry.spirit===spirit.uuid))throw Error('Esse espírito já está convocado ou protegido de nova convocação.');
  await pay(caster,karma);
  const resisted=(await spellResistance(spirit,karma.force,'Magía',{whisper:message.whisper,card:message}))?.success===true;
  await caster.setFlag(MODULE_ID,wandering,[...prior,{spirit:spirit.uuid,id:message.id,blocked:resisted,
    until:time+(resisted?361:1)*day}]);
  await message.update({[status]:'done',content:'<p>'+esc(spirit.name)+(resisted?' resistiu e ficará livre por um ano.':' acompanhará o evocador por um dia.')+'</p>'});
}

function originalPools(actor){
  return Object.fromEntries(['eh','karma'].map(key=>{
    const resource=actor.system[field(actor,key)];
    return [key,{value:Number(resource?.value)||0,max:Number(resource?.max)||0}];
  }));
}
function poolUpdate(actor,pools){
  return Object.fromEntries(Object.entries(pools).flatMap(([key,data])=>Object.entries(data).map(([name,value])=>
    ['system.'+field(actor,key)+'.'+name,value])));
}
function bodyTalents(spirit,body,id,types=abilities){
  const racial=body.system.mod_racial??{};
  const original=spirit.system.mod_racial??{};
  return spirit.items.filter(doc=>types.has(doc.type)).map(doc=>{
    const data=doc.toObject();
    for(const key of ['_id','_stats','folder','sort','ownership'])delete data[key];
    data.effects=[];
    data.flags={...data.flags,[MODULE_ID]:{...data.flags?.[MODULE_ID],[itemKey]:id}};
    const affected=data.system.ajuste?.atributo??data.system.bonus;
    const delta=(Number(racial[affected])||0)-(Number(original[affected])||0);
    if(typeof data.system.total==='number')data.system.total+=delta;
    if(doc.type==='Combate'&&data.system.tipo!=='MAG')data.flags[MODULE_ID].incarnatedAttackLevel=Number(data.system.nivel);
    return data;
  });
}

async function activateBody({body,spirit,target,item,c,message,applyMarker,origin,capture}){
  const rite=c.soulRite,mode=rite.mode;
  const types=rite.edited?new Set(rite.types):mode==='gem'?abilities:new Set();
  const pools=data=>Object.fromEntries(Object.entries(originalPools(data)).filter(([k])=>rite.edited?rite.pools.includes(k):mode==='gem'));
  const original=pools(body);
  const record={id:message.id,kind:mode,spirit:spirit.uuid,original,source:item.actor.uuid,...(rite.edited?{edited:true}:{}),
    emptyBody:origin?.id??null,spiritName:spirit.name};
  const stats=Object.fromEntries((rite.edited?rite.attributes:['INT','AUR','CAR',...(mode==='wanderer'?['PER']:[])]).map(key=>[key,Number(spirit.system.atributos?.[key])||0]));
  const effect={...c,markerKey:record.id,bodySoul:record,spiritAttributes:stats,effectName:(mode==='gem'?'Incorporar':'Encarnação')+' · '+spirit.name,
    effectNote:rite.edited?c.effectNote:mode==='gem'?'A alma ocupa o corpo até o fim do prazo. Renove antes do término.':
      'O espírito conserva a personalidade e serve ao invocador. A mestragem conduz o controle.'};
  let created=[],marker;
  try{
    if(types.size)created=await body.createEmbeddedDocuments('Item',bodyTalents(spirit,body,record.id,types));
    if(Object.keys(original).length)await body.update(poolUpdate(body,pools(spirit)));
    await applyMarker(body,item,effect,target.object,message.id,message.whisper);
    marker=body.effects.find(e=>timer(e)?.bodySoul?.id===record.id);
    if(!marker)throw Error('Não foi possível registrar a alma no corpo.');
    await body.setFlag(MODULE_ID,key,record);
    if(origin&&!origin.disabled)await origin.update({disabled:true});
    if(capture){
      const list=capture.crystal.getFlag(MODULE_ID,gemKey)??[];
      await capture.crystal.setFlag(MODULE_ID,gemKey,list.map(row=>row.id===capture.row.id?{...row,used:true}:row));
      const mark=await capturedSoulMark(spirit);
      if(mark)await mark.update({[path+'spellTimer.endsAt']:null,[path+'spellTimer.condition']:'Alma transferida para outro corpo',
        'duration.seconds':null,'duration.rounds':null});
    }
  }catch(error){
    if(created.length)await body.deleteEmbeddedDocuments('Item',created.map(doc=>doc.id));
    if(Object.keys(original).length)await body.update(poolUpdate(body,original));
    await body.unsetFlag(MODULE_ID,key);
    if(origin?.disabled&&!timer(origin)?.expired)await origin.update({disabled:false});
    if(marker)await marker.delete();
    throw error;
  }
}

export async function invokeSoulRite({item,c,source,scene,target,record,message,sender,karma,pay,applyMarker}){
  if(!karma)throw Error('Confirme o Karma do efeito.');
  const caster=item.actor,body=target?.actor,mode=c.soulRite.mode;
  const rite=c.soulRite,edited=rite.edited;
  if(!edited&&mode!=='gem')requireKnowledge(caster);
  if(mode==='sense'){
    const count=localSpirits(scene).length;
    await pay(caster,karma);
    await message.update({[status]:'done',content:'<p>'+(count?'Há presença espiritual na cena.':'Nenhuma presença espiritual cadastrada na cena.')+'</p>'});
    return;
  }
  if(mode==='summon'&&edited){
    const spirit=await chooseSoul(String(record?.subject??'').trim(),sender);
    const result=rite.test?await spellResistance(spirit,rite.force||karma.force,'Magía',{whisper:message.whisper,card:message}):{success:false};
    if(typeof result?.success!=='boolean')throw Error('Confira a RM da convocação.');
    await pay(caster,karma);
    const duration=result.success?rite.free:rite.stay;
    const description=result.success?'Resistiu · liberdade de referência':'Acompanha o evocador';
    await applyMarker(caster,item,{...c,instant:false,effectCondition:null,duration,unit:'seconds',markerKey:message.id,effectName:description+' · '+spirit.name,
      effectNote:c.effectNote},source.object,message.id,message.whisper);
    await message.update({[status]:'done',content:'<p>'+esc(spirit.name+' · '+description+' · '+duration+' s')+'</p>'});
    return;
  }
  if(mode==='summon')return summonWanderer({item,scene,record,sender,message,karma,pay});
  if(!body)throw Error('Marque o corpo receptor.');
  if(!edited&&(!alive(body)||!isCivilized(body)))throw Error('Marque um corpo vivo de raça civilizada ao toque.');
  const current=body.getFlag(MODULE_ID,key),input=String(record?.subject??'').trim();
  const renewal=mode==='gem'&&normalize(input)==='renovar';
  const moneyField=mode==='gem'?'mp':'mo',price=edited?(rite.debit?rite.price:0):mode==='gem'?15*c.reviewedLevel:c.soulRite.price;
  const balance=Number(caster.system.dinheiro?.[moneyField]);
  if(price&&(!Number.isFinite(balance)||balance<price))throw Error('O ritual exige '+price+' '+moneyField.toUpperCase()+'.');
  const cost=price?{['system.dinheiro.'+moneyField]:balance-price}:{};
  const previous=body.effects.find(effect=>active(effect)&&timer(effect)?.bodySoul?.id===current?.id);
  if(renewal){
    if(!current||!previous||current.kind!=='gem'||current.source!==caster.uuid||!edited&&stage(body)>c.soulRite.maxStage)
      throw Error('O corpo precisa ter uma incorporação vigente preparada pelo próprio evocador e dentro do limite.');
    const base=path+'spellTimer',state=timer(previous),now=state.clock==='world'?game.time.worldTime:calendarNow(game);
    if(!Number.isFinite(state.endsAt))throw Error('A incorporação já dura até o encerramento pela mesa.');
    const seconds=edited?c.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:day})[c.unit]:c.duration*day;
    const endsAt=edited&&c.effectCondition?null:Math.max(state.endsAt,now+seconds);
    if(endsAt!==null&&!Number.isFinite(endsAt))throw Error('Confira a duração da incorporação.');
    await pay(caster,karma,cost);
    await previous.update({[base+'.endsAt']:endsAt,[base+'.condition']:endsAt===null?c.effectCondition:null,'duration.seconds':endsAt===null?null:endsAt-now,'duration.startTime':game.time.worldTime});
    await message.update({[status]:'done',content:'<p>O prazo de Incorporar foi renovado.</p>'});
    return;
  }
  if(current)throw Error('Este corpo já está ocupado.');
  const emptyMark=await capturedSoulMark(body);
  if(!edited&&!emptyMark&&!(sender.isGM&&body.getFlag(MODULE_ID,'bodyClassification')?.emptySoul===true))
    throw Error('O corpo receptor precisa estar sem alma pela regra de Cárcere de Almas.');
  const pick=mode==='gem'&&/^gema:([a-zA-Z0-9]+):([a-zA-Z0-9]+)$/.exec(input);
  const selectedGem=pick&&caster.items.get(pick[1]);
  const selectedSoul=selectedGem?.getFlag?.(MODULE_ID,gemKey)?.find(row=>row.id===pick[2]);
  if(pick&&(!selectedSoul||selectedGem.type!=='Pertence'))throw Error('A alma selecionada já não está disponível nessa gema.');
  const [name,gemName,...more]=pick?[selectedSoul.uuid,selectedGem.name]:input.split('|').map(word=>word.trim());
  if(!name||more.length||!edited&&mode==='gem'&&!gemName||mode!=='gem'&&gemName)throw Error('Confira a identificação da alma e da gema, quando for o caso.');
  const spirit=await chooseSoul(name,sender);
  if(spirit.uuid===body.uuid)throw Error('Selecione uma ficha de origem diferente da ficha receptora.');
  if(!edited&&(spirit.getFlag(MODULE_ID,lost)||stage(mode==='gem'?body:spirit)>c.soulRite.maxStage))
    throw Error('Confira a alma e o Estágio máximo do efeito.');
  let capture;
  if(mode==='gem'&&(!edited||gemName)){
    const crystal=selectedGem||caster.items.find(doc=>doc.type==='Pertence'&&normalize(doc.name)===normalize(gemName));
    const row=crystal?.getFlag(MODULE_ID,gemKey)?.find(entry=>(!pick||entry.id===pick[2])&&entry.uuid===spirit.uuid&&heldByGem(spirit,entry)&&!entry.used&&(entry.until===null||entry.until>stamp()));
    if(!row||!await capturedSoulMark(spirit))throw Error('A alma precisa estar aprisionada na gema do inventário.');
    capture={crystal,row};
  }else if(!edited&&!records(caster).some(entry=>entry.spirit===spirit.uuid&&!entry.blocked&&entry.until>stamp()))
    throw Error('Convoque esse espírito antes. Ele permanece à disposição por um dia.');
  await pay(caster,karma,cost);
  await activateBody({body,spirit,target,item,c,message,applyMarker,origin:emptyMark,capture});
  if(!edited&&mode==='wanderer')await caster.setFlag(MODULE_ID,wandering,records(caster).filter(entry=>entry.spirit!==spirit.uuid));
  await message.update({[status]:'done',content:'<p>'+esc(spirit.name)+' ocupa o corpo de '+esc(body.name)+'.</p>'});
}

export function assertIncarnatedUse(item){
  const record=item.actor?.getFlag(MODULE_ID,key);
  if(!record&&abilities.has(item.type)&&item.actor?.effects.some(effect=>active(effect)&&timer(effect)?.capturedCivilizedSoul))
    throw Error('Este corpo está sem alma.');
  if(!record?.edited&&record?.kind==='gem'&&abilities.has(item.type)&&item.getFlag(MODULE_ID,itemKey)!==record.id)
    throw Error('Use os conhecimentos da alma incorporada na ficha.');
}

async function releaseBody(body,record,destroyed){
  const ids=body.items.filter(doc=>doc.getFlag(MODULE_ID,itemKey)===record.id).map(doc=>doc.id);
  if(ids.length)await body.deleteEmbeddedDocuments('Item',ids);
  if((record.kind==='gem'||record.edited)&&Object.keys(record.original).length)await body.update(poolUpdate(body,record.original));
  await body.unsetFlag(MODULE_ID,key);
  const empty=body.effects.get(record.emptyBody);
  if(empty&&!timer(empty)?.expired)await empty.update({disabled:false});
  if(!record.edited&&record.kind==='gem'&&destroyed){
    const spirit=await fromUuid(record.spirit);
    if(spirit&&!spirit.pack)await spirit.setFlag(MODULE_ID,lost,true);
  }
}

export function registerSoulRites(enqueue,isGM){
  Hooks.on('deleteItem',gem=>{
    if(!isGM()||gem.type!=='Pertence'||!gem.getFlag(MODULE_ID,gemKey)?.some(r=>r.tracked))return;
    void enqueue(async()=>{
      const actors=byId();
      for(const row of gem.getFlag(MODULE_ID,gemKey)){
        if(!row.tracked||row.crystal!==gem.uuid||row.used)continue;
        const mark=actors.get(row.uuid)?.effects.find(e=>timer(e)?.capturedCivilizedSoul?.id===row.id);
        if(mark&&active(mark))await mark.delete();
      }
    });
  });
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const body of byId().values()){
        const record=body.getFlag(MODULE_ID,key);
        if(!record)continue;
        const mark=body.effects.find(effect=>timer(effect)?.bodySoul?.id===record.id);
        const original=body.effects.get(record.emptyBody),originalReturned=record.emptyBody&&(!original||timer(original)?.expired);
        if(mark&&active(mark)&&(record.edited||alive(body))&&!originalReturned)continue;
        const expired=mark&&Number.isFinite(timer(mark)?.endsAt)&&!active(mark);
        if(mark)await mark.delete();
        await releaseBody(body,record,expired||!alive(body));
      }
    });
  };
  for(const hook of ['updateWorldTime','canvasReady','deleteActiveEffect'])Hooks.on(hook,sweep);
}
