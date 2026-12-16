import {edgeDistance} from './core.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarMonthsSeconds,calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {castConfiguration} from './cast-rules.mjs';
import {reviewedRecord,reviewedRule,reviewedTiers} from './reviewed-spells.mjs';
import {fxKarmaCost,payFxKarma} from './karma-sphere.mjs';
import {grantCopiedSpell,prepaidCopy} from './magia-copiada.mjs';

const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const trapsKey='soundSpellTraps',vesselKey='spellVessel',carrierKey='vesselItem';
const suspensionKey='vesselSuspension',debitStamp='vesselBreakRound',storedKey='storedSpellRouting';
const day=86400,round=15;
const now=()=>calendarNow(game)??game.time.worldTime;
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const esc=value=>foundry.utils.escapeHTML(String(value??''));
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const vessel=effect=>timer(effect)?.spellVessel;
const traps=scene=>scene.getFlag(MODULE_ID,trapsKey)??[];
const alive=token=>['NPC','Personagem'].includes(token?.actor?.type);
const stamp=(actor,scene)=>{
  const fight=game.combats.find(combat=>combat.started&&combat.scene?.id===scene.id&&combat.combatants.some(row=>row.actor?.uuid===actor.uuid));
  return fight?fight.id+':'+fight.round:'time:'+Math.floor(now()/round);
};
const clockValue=clock=>clock==='tagmar'?calendarNow(game):game.time.worldTime;
const expiry=seconds=>({clock:calendarNow(game)===null?'world':'tagmar',endsAt:now()+seconds});
const inTime=entry=>entry.endsAt===null||clockValue(entry.clock)!==null&&clockValue(entry.clock)<entry.endsAt;
const tell=(message,text)=>message.update({[status]:'done',content:'<p>'+esc(text)+'</p>'});
const parts=record=>String(record?.subject??'').split('|').map(value=>value.trim());
const karmaPath=actor=>'system.'+(actor.type==='NPC'?'karma_npc':'karma')+'.value';
const read=(object,key)=>foundry.utils.getProperty(object,key);
const resource=(actor,name)=>'system.'+(name+(actor.type==='NPC'?'_npc':''))+'.value';
const solid=(token,origin,meters)=>{
  const target=center(token),grid=token.parent.grid,scale=grid.size/grid.distance;
  return origin&&target&&scale>0&&Math.hypot((target.x-origin.x)/scale,(target.y-origin.y)/scale,(token.elevation??0)-(origin.elevation??0))<=meters+0.001;
};
const actors=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor])).values();
const currentVessels=actor=>actor.effects.filter(effect=>vessel(effect)&&!vessel(effect).closed&&!timer(effect).expired&&inTime(timer(effect)));

export function assertNotStoredCreature(item){
  if(item.actor?.getFlag(MODULE_ID,suspensionKey))throw Error('A criatura está em suspensão dentro de um Receptáculo.');
}

function updateVessel(effect,row){
  return effect.update({[path+'spellTimer']:{...timer(effect),spellVessel:row}},{diff:false,recursive:false});
}

function lookupVessel(actor,name){
  const item=actor.items.find(item=>item.getFlag(MODULE_ID,carrierKey)&&(item.id===name||fold(item.name)===fold(name)));
  const vault=item&&currentVessels(actor).find(effect=>vessel(effect).id===item.getFlag(MODULE_ID,carrierKey));
  if(!vault||Number(item.system.quant)<1||item.system.inTransport)throw Error('Informe o nome ou ID de um Receptáculo ativo que o evocador esteja carregando.');
  return {vault,row:vessel(vault)};
}

function parsedRange(spell,override,configuration){
  const source=String(spell.system.efeito??spell.system.descricao??'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/\s+/g,' ').trim();
  const range=/\balcance\s*:\s*([^:]+?)(?=\b(?:duracao|evocacao|resistencia)\s*:|$)/u.exec(fold(source))?.[1]?.trim();
  if(/^(?:toque|pessoal)\b/u.test(range??''))return 2;
  const numeric=/^(\d+(?:[.,]\d+)?)\s*(metro|quilometro|m\b|km\b)/u.exec(range??'');
  const value=Number(override?.replace(',','.'));
  const reported=numeric?Number(numeric[1].replace(',','.'))*(numeric[2][0]==='q'||numeric[2]==='km'?1000:1):configuration.range;
  if(Number.isFinite(reported)&&reported>0)return reported;
  if(!Number.isFinite(value)||value<0.1)throw Error('O encanto tem alcance variável. Informe o alcance deste efeito em metros.');
  return value;
}

async function payload(item,parts,cap,owner){
  const [name,tierInput,karmaInput,variantInput,subject,trigger,range]=parts;
  const found=owner.items.filter(entry=>entry.type==='Magia'&&entry.id!==item.id&&
    (entry.id===name||fold(entry.name)===fold(name))&&!entry.getFlag(MODULE_ID,'copiedSpell')&&!entry.getFlag(MODULE_ID,storedKey));
  if(found.length!==1)throw Error('Informe o nome ou ID exato da magia aprendida. Evite outra cópia armazenada.');
  const [spell]=found,tier=Number(tierInput),spent=Number(karmaInput||tierInput),variant=variantInput&&variantInput!=='-'?variantInput:undefined;
  const native=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
  if(!Number.isSafeInteger(tier)||tier<1||tier>cap||!native.availableSpellEffects(spell).includes(tier))
    throw Error('Este receptáculo ou armadilha aceita efeito aprendido de nível até '+cap+'.');
  const choices=reviewedRule(spell,tier);
  if(choices?.variants&&!Object.hasOwn(choices.variants,variant))throw Error('Escolha a modalidade do efeito no campo Variante.');
  const rule=reviewedRule(spell,tier,variant),c=castConfiguration(spell,tier,variant);
  if(rule?.innatePower||c.innatePower||rule?.storageAction)throw Error('Armazene um encanto que possa ser evocado e consuma Karma.');
  const prepared=rule&&reviewedRecord(rule,subject,trigger),cost=fxKarmaCost(native,spell,tier,spent);
  const radius=parsedRange(spell,range,c);
  const snapshot=spell.toObject();
  for(const key of ['_id','_stats','folder','ownership','sort'])delete snapshot[key];
  snapshot.effects=[];
  return {spell:spell.uuid,name:spell.name,tier,variant,force:cost.force,spent,radius,cost,prepared,
    snapshot,rangeText:radius+' m ('+spell.name+')'};
}
const withoutCost=({cost,...row})=>row;

async function pickedTargets(scene,origin,radius,selected,quantity,allowSort,source){
  const pool=scene.tokens.filter(token=>alive(token)&&!token.hidden&&token.id!==source?.id&&solid(token,origin,radius));
  const found=[...new Map(selected.map(id=>pool.find(token=>token.id===id)).filter(Boolean).map(token=>[token.actor.uuid,token])).values()];
  if(selected.length&&found.length!==new Set(selected).size)throw Error('Confira se todos os alvos estão dentro do alcance do encanto.');
  if(found.length>quantity)throw Error('A magia admite até '+quantity+' alvos nesta situação.');
  if(found.length||!allowSort)return found;
  const slots=Math.min(quantity,pool.length),chosen=[];
  for(let index=0;index<slots;index++){
    const roll=pool.length===1?0:(await new Roll('1d'+pool.length).evaluate()).total-1;
    chosen.push(pool.splice(roll,1)[0]);
  }
  return chosen;
}

function needsTable(item,stored,c,rule){
  return !reviewedTiers(item)?.includes(stored.tier)||rule?.manualOnly||c.shape==='point'||c.transform||c.summon||c.dimensional||
    rule?.requireAmount||rule?.sensoryLimit||rule?.durationFromAmount||rule?.deathRite||rule?.ritual||c.transport||c.enchantment||
    ['oriented-area','opposing-area-lowest'].includes(c.targetMode);
}

async function emission(scene,ownerToken,point){
  if(!point)return ownerToken;
  const recent=scene.tokens.find(token=>token.getFlag(MODULE_ID,'storedSpellOwner')===ownerToken.actor.uuid&&
    !token.getFlag(MODULE_ID,'storedSpellBusy')&&solid(token,point,0.01));
  if(recent)return recent;
  // Um token oculto do mesmo ator conserva a origem e o vínculo dos efeitos contínuos.
  if(!ownerToken.actorLink)throw Error('Para a magia sair do ponto da armadilha, use o token vinculado do evocador.');
  const raw=ownerToken.toObject();
  delete raw._id;delete raw.delta;
  const width=raw.width*scene.grid.size,height=raw.height*scene.grid.size;
  const [token]=await scene.createEmbeddedDocuments('Token',[{...raw,name:'Origem de encanto armazenado',hidden:true,
    actorId:ownerToken.actor.id,actorLink:true,
    x:Math.round(point.x-width/2),y:Math.round(point.y-height/2),elevation:point.elevation??0,
    sight:{enabled:false},light:{dim:0,bright:0},flags:{[MODULE_ID]:{storedSpellOwner:ownerToken.actor.uuid}}}]);
  return token;
}

async function trapSource(row,scene){
  const source=await fromUuid(row.source);
  if(source?.parent?.id===scene.id&&source.actor?.uuid===row.owner)return source;
  const actor=await fromUuid(row.owner);
  if(actor?.documentName!=='Actor'||actor.isToken)return null;
  return {actor,actorLink:true,disposition:row.disposition,toObject:()=>actor.prototypeToken.toObject()};
}

async function fireStored({stored,ownerSpell,source,origin,targetIds,scene,message,applyMarker,randomize}){
  const original=new CONFIG.Item.documentClass(stored.snapshot,{parent:ownerSpell.actor});
  if(original.type!=='Magia'||original.name!==stored.name)throw Error('A descrição original do encanto não está registrada.');
  const c=castConfiguration(original,stored.tier,stored.variant),rule=reviewedRule(original,stored.tier,stored.variant);
  const area=['circle','cone','ray'].includes(c.shape);
  const quantity=area?Math.max(1,scene.tokens.size):Number.isInteger(c.maxTargets)?c.maxTargets:1;
  const chosen=await pickedTargets(scene,origin??center(source),stored.radius,targetIds??[],quantity,randomize,source);
  if(!area&&!chosen.length&&origin&&randomize)throw Error('Ainda não há alvos potenciais no alcance da armadilha.');
  if(c.requireTargets&&!chosen.length)throw Error('Marque os alvos antes de liberar o encanto.');
  const sourcePoint=await emission(scene,source,origin);
  const {copy,effect}=await grantCopiedSpell(ownerSpell,original,stored.tier,{
    title:'Encanto armazenado',level:stored.tier,minutes:10,uses:1,storedExactForce:stored.force
  },sourcePoint.object,message,applyMarker);
  const preserved={...original.flags[MODULE_ID]};
  try{
    await copy.update(Object.fromEntries(Object.entries({...preserved,[storedKey]:{
      source:sourcePoint.uuid,original:stored.spell,tier:stored.tier,variant:stored.variant,prepared:stored.prepared
    }}).map(([key,value])=>[path+key,value])));
    if(needsTable(original,stored,c,rule)||origin&&c.shape==='self'){
      await tell(message,stored.name+' '+stored.tier+' está liberada por uma carga sem novo Karma. A mestragem resolve a modalidade pelo botão da cópia.'+
        (stored.variant?' Modalidade guardada: '+stored.variant+'.':'')+(stored.prepared?.subject?' Comando: '+stored.prepared.subject+'.':''));
      return;
    }
    const fireball=fold(original.name)==='bola de fogo';
    const point=c.targetMode==='source-area'?center(sourcePoint):origin??center(sourcePoint);
    const routed={kind:'cast',itemUuid:copy.uuid,sourceId:sourcePoint.id,sceneId:scene.id,origin:{x:point.x,y:point.y},direction:0,
      targets:chosen.map(token=>token.id),reviewedLevel:stored.tier,variant:stored.variant,record:stored.prepared,
      effectLevel:stored.tier,karmaSpent:stored.tier,status:'pending',...(fireball?{fireballLevel:stored.tier}:{})};
    await ChatMessage.create({whisper:message.whisper,content:'<p>Liberando '+esc(stored.name)+' '+stored.tier+'.</p>',
      flags:{[MODULE_ID]:{castRequest:routed}}});
    await tell(message,stored.name+' '+stored.tier+' liberada. FA '+stored.force+'. O Karma já estava reservado.');
  }catch(error){
    await effect.delete();
    throw error;
  }
}

export function validateStoredRouting(item,requestedLevel,variant,record){
  const stored=item.getFlag(MODULE_ID,storedKey);
  if(!stored)return;
  if(!prepaidCopy(item)||stored.tier!==requestedLevel||stored.variant!==variant||
    stored.prepared&&JSON.stringify(stored.prepared)!==JSON.stringify(record))
    throw Error('Este encanto conserva o nível, a modalidade e o comando guardados.');
}

function lookupTrap(scene,id,item){
  return traps(scene).find(row=>row.id===id&&row.owner===item.actor.uuid&&row.rite===item.uuid&&inTime(row));
}

async function consumeTrap(scene,row){
  const remaining=(row.rechargeAt&&now()>=row.rechargeAt?row.totalUses:row.remainingUses??1)-1;
  const entries=traps(scene);
  const updated={...row,remainingUses:remaining,rechargeAt:remaining===0&&row.recharge?now()+row.recharge:null};
  await scene.setFlag(MODULE_ID,trapsKey,remaining||row.recharge?entries.map(r=>r.id===row.id?updated:r):entries.filter(r=>r.id!==row.id));
  return remaining;
}
const trapReady=row=>(row.remainingUses??1)>0||Boolean(row.rechargeAt&&now()>=row.rechargeAt);
async function soundSpellTrap(ctx){
  const {item,c,scene,source,targetIds,record,request,message,karma,pay,sender,applyMarker}=ctx;
  const rule=c.storageSpec,tier=c.reviewedLevel,action=c.storageAction;
  if(action==='arm'){
    const point=rule.kind==='inscription'?center(source):request.origin;
    if(!karma||(rule.kind!=='inscription'&&!record?.trigger)||!point||!Number.isFinite(point.x)||!Number.isFinite(point.y))
      throw Error('Posicione a armadilha, registre o gatilho e confira os custos.');
    const stored=await payload(item,parts(record),rule.cap,item.actor);
    const seconds=rule.months?calendarMonthsSeconds(rule.months):rule.days*day;
    const row={id:message.id,tier,rite:item.uuid,owner:item.actor.uuid,source:source.uuid,disposition:source.disposition,
      point:{x:point.x,y:point.y,elevation:source.elevation??0},trigger:record.trigger,stored:withoutCost(stored),
      whisper:message.whisper,kind:rule.kind,cap:rule.cap,slots:rule.slots??1,extra:[],
      totalUses:rule.uses??1,remainingUses:rule.uses??1,recharge:rule.recharge??0,
      ...(seconds>0?expiry(seconds):{endsAt:null})};
    await pay(item.actor,karma,{},stored.cost.spent);
    await scene.setFlag(MODULE_ID,trapsKey,[...traps(scene),row]);
    return tell(message,'Preparo '+row.id+' · '+row.remainingUses+' uso(s). '+stored.name+' '+stored.tier+' · '+stored.rangeText+
      ' · '+seconds/day+' dias de calendário. Gatilho registrado: '+row.trigger+'.');
  }
  const row=lookupTrap(scene,parts(record)[0],item);
  if(!row||row.tier!==tier)throw Error('Informe o código de uma Armadilha Sonora ativa deste nível na cena.');
  if(action==='inscribe'){
    if(1+(row.extra?.length??0)>=(row.slots??1))throw Error('O objeto está cheio.');
    const added=await payload(item,parts(record).slice(1),row.cap,item.actor);
    await payFxKarma(item.actor,added.cost);
    await scene.setFlag(MODULE_ID,trapsKey,traps(scene).map(r=>r.id===row.id?{...r,extra:[...(r.extra??[]),withoutCost(added)]}:r));
    return tell(message,added.name+' inscrita. Usos disponíveis: '+row.remainingUses+'.');
  }
  if(action==='remove'){
    await scene.setFlag(MODULE_ID,trapsKey,traps(scene).filter(entry=>entry.id!==row.id));
    return tell(message,'Armadilha encerrada.');
  }
  if(!trapReady(row))throw Error('O preparo aguarda recarga.');
  if(row.kind!=='inscription'&&!sender.isGM)throw Error('A mestragem confirma que o gatilho objetivo da armadilha aconteceu.');
  const origin=await trapSource(row,scene);
  if(!origin)throw Error('A ficha vinculada que preparou a armadilha precisa estar disponível.');
  const stored=[row.stored,...(row.extra??[])][Number(parts(record)[1]||1)-1];
  if(!stored)throw Error('Escolha uma magia inscrita neste preparo.');
  await fireStored({stored,ownerSpell:item,source:row.kind==='inscription'?source:origin,origin:row.kind==='inscription'?null:row.point,targetIds,scene,message,applyMarker,randomize:row.kind!=='inscription'});
  const remaining=await consumeTrap(scene,row);
  await message.update({content:message.content+'<p>Usos restantes: '+remaining+'.</p>'});
}

async function suspend(target,vault){
  const actor=target.actor;
  if(actor.getFlag(MODULE_ID,suspensionKey))throw Error('A criatura já está em suspensão.');
  const resources=['ef','eh','karma'].map(name=>[resource(actor,name),read(actor,resource(actor,name))]).filter(([,value])=>Number.isFinite(value));
  const effects=actor.effects.map(effect=>({id:effect.id,disabled:effect.disabled}));
  const state={vault,token:target.uuid,hidden:target.hidden,resources,effects,
    start:{world:game.time.worldTime,tagmar:calendarNow(game)}};
  try{
    await actor.setFlag(MODULE_ID,suspensionKey,state);
    await target.update({hidden:true});
    if(effects.length)await actor.updateEmbeddedDocuments('ActiveEffect',effects.filter(row=>!row.disabled).map(row=>({_id:row.id,disabled:true})));
  }catch(error){
    if(actor.getFlag(MODULE_ID,suspensionKey))await releaseCreature(state);
    throw error;
  }
  return state;
}

async function releaseCreature(state){
  const token=await fromUuid(state.token),actor=token?.actor;
  if(!actor)return;
  const live=actor.getFlag(MODULE_ID,suspensionKey);
  if(live?.vault!==state.vault)return;
  const updates=[];
  for(const row of state.effects){
    const effect=actor.effects.get(row.id),data=timer(effect);
    if(!effect)continue;
    const proposal={_id:effect.id,disabled:row.disabled};
    const elapsed=data?.clock==='tagmar'&&state.start.tagmar!==null?calendarNow(game)-state.start.tagmar:game.time.worldTime-state.start.world;
    if(data&&Number.isFinite(elapsed)&&elapsed>0){
      if(Number.isFinite(data.endsAt))proposal[path+'spellTimer.endsAt']=data.endsAt+elapsed;
      if(data.expired&&Number.isFinite(data.endsAt))proposal[path+'spellTimer.expired']=false;
    }
    if(Number.isFinite(effect.duration?.startTime))proposal['duration.startTime']=effect.duration.startTime+Math.max(0,game.time.worldTime-state.start.world);
    updates.push(proposal);
  }
  if(updates.length)await actor.updateEmbeddedDocuments('ActiveEffect',updates);
  await actor.update({...Object.fromEntries(state.resources),[path+'-='+suspensionKey]:null});
  await token.update({hidden:state.hidden});
}

async function closeVessel(effect,row,removeEffect=true){
  if(row.contents?.kind==='creature')await releaseCreature(row.contents.state);
  const gear=effect.parent.items.find(item=>item.getFlag(MODULE_ID,carrierKey)===row.id);
  if(gear)await gear.delete();
  if(removeEffect&&effect.parent.effects.has(effect.id)){
    await updateVessel(effect,{...row,closed:true,pending:null,contents:null});
    await effect.delete();
  }
}

function validateSlot(actor,vault,kind){
  const limit=vessel(vault).typeLimit??3;
  if(limit>0&&currentVessels(actor).filter(effect=>effect.id!==vault.id&&vessel(effect).contents?.kind===kind).length>=limit)
    throw Error('O limite de '+limit+' Receptáculos com este conteúdo foi atingido.');
}

async function useVessel(ctx){
  const {item,c,scene,source,targetIds,record,message,karma,pay,applyMarker,sender}=ctx;
  const actor=item.actor,tier=c.reviewedLevel,action=c.storageAction,values=parts(record);
  if(action==='create'){
    const [name,duration]=values,minutes=Number(duration),gold=Number(actor.system.dinheiro?.mo);
    if(!name||!karma||!Number.isSafeInteger(minutes)||minutes<1||minutes>36100*1440||!Number.isFinite(gold)||gold<(c.storageSpec.price??3))
      throw Error('Informe nome, prazo em minutos definido pela mesa e reserve o Karma e as moedas da preparação.');
    const limit=Math.min(c.storageSpec.limit??6,Math.max(1,Number(item.system.nivel)||0));
    const previous=currentVessels(actor).sort((a,b)=>vessel(a).created-vessel(b).created||a._stats.createdTime-b._stats.createdTime);
    const row={id:message.id,created:now(),tier,typeLimit:c.storageSpec.typeLimit??3,capacity:c.storageSpec.capacity||karma.force,name,contents:null,pending:null,source:source.uuid};
    let gear,effect;
    try{
      await applyMarker(actor,item,{reviewedLevel:tier,markerKey:message.id,effectName:'Receptáculo · '+name,
        effectNote:'Capacidade '+row.capacity+' em Estágio, nível de magia ou Karma. Prazo indicado pela mestragem.',
        duration:minutes,unit:'minutes',longDuration:minutes>365*1440,spellVessel:row},source.object,message.id,message.whisper);
      effect=actor.effects.find(entry=>vessel(entry)?.id===row.id);
      if(!effect)throw Error('O Receptáculo não foi registrado.');
      [gear]=await actor.createEmbeddedDocuments('Item',[{name:'Receptáculo · '+name,type:'Pertence',
        system:{quant:1,descricao:'Caixa frágil de armazenamento mágico.'},flags:{[MODULE_ID]:{[carrierKey]:row.id}}}]);
      await pay(actor,karma,{'system.dinheiro.mo':gold-(c.storageSpec.price??3)});
    }catch(error){
      if(gear)await gear.delete();
      if(effect)await effect.delete();
      throw error;
    }
    if(previous.length>=limit)await closeVessel(previous[0],vessel(previous[0]));
    return tell(message,'Receptáculo criado. Capacidade '+row.capacity+' · prazo '+minutes+' min.');
  }
  const {vault,row}=lookupVessel(actor,values[0]);
  if(action==='inspect')return tell(message,row.name+' · capacidade '+row.capacity+' · '+(row.contents?.kind??'vazio')+'.');
  if(action==='expire'){
    await closeVessel(vault,row);
    return tell(message,'Receptáculo encerrado.');
  }
  if(action==='break'){
    const current=stamp(actor,scene);
    if(c.storageSpec.onePerRound!==false&&actor.getFlag(MODULE_ID,debitStamp)===current)throw Error('Só é possível quebrar um Receptáculo por rodada.');
    if(row.contents?.kind==='spell')await fireStored({stored:row.contents.stored,ownerSpell:item,source,targetIds,scene,message,applyMarker,randomize:false});
    if(row.contents?.kind==='karma'){
      const key=karmaPath(actor),total=read(actor,key.replace('.value','.max')),current=read(actor,key);
      if(!Number.isFinite(total)||!Number.isFinite(current))throw Error('Confira a reserva de Karma da ficha.');
      await actor.update({[key]:Math.min(total,current+row.contents.amount)});
    }
    await closeVessel(vault,row);
    await actor.setFlag(MODULE_ID,debitStamp,current);
    return tell(message,row.contents?.kind==='spell'?'Receptáculo rompido e encanto liberado.':'Receptáculo rompido.');
  }
  if(row.contents)throw Error('O Receptáculo já está preenchido.');
  if(action==='spell'){
    validateSlot(actor,vault,'spell');
    const stored=await payload(item,values.slice(1),row.capacity,actor);
    await payFxKarma(actor,stored.cost);
    await updateVessel(vault,{...row,contents:{kind:'spell',stored:withoutCost(stored)},pending:null});
    return tell(message,stored.name+' '+stored.tier+' guardada. O Karma e os comandos foram fixados.');
  }
  if(action==='beginCreature'){
    validateSlot(actor,vault,'creature');
    const target=scene.tokens.get(targetIds[0]),who=target?.actor;
    if(!alive(target)||who.uuid===actor.uuid||edgeDistance(scene,source,target,{elevation:true})>(c.storageSpec.contactRange??1.5)+0.001||Number(who.system.estagio)>row.capacity)
      throw Error('Marque uma criatura ao toque que caiba no limite de Estágio do Receptáculo.');
    const choice=fold(values[1]);
    if(!['aceita','resiste'].includes(choice))throw Error('Informe aceita ou resiste após o nome do Receptáculo.');
    const accepts=choice==='aceita'&&(sender.isGM||who.testUserPermission(sender,'OWNER'));
    await updateVessel(vault,{...row,pending:{kind:'creature',target:target.uuid,accepts,contactRange:c.storageSpec.contactRange??1.5,ready:now()+(c.storageSpec.contactSeconds??60)}});
    return tell(message,'Tempo de contato: '+(c.storageSpec.contactSeconds??60)+' s.');
  }
  if(action==='beginKarma'){
    validateSlot(actor,vault,'karma');
    const amount=Number(values[1]);
    if(!Number.isSafeInteger(amount)||amount<1||amount>row.capacity||amount>Number(read(actor,karmaPath(actor))))
      throw Error('Confira a capacidade do objeto e o Karma disponível para transferência.');
    await updateVessel(vault,{...row,pending:{kind:'karma',amount,ready:now()+amount*(c.storageSpec.secondsPerKarma??round)}});
    return tell(message,'Transfira '+amount+' de Karma durante '+(amount*(c.storageSpec.secondsPerKarma??round))+' s.');
  }
  const pending=row.pending;
  if(action!=='seal'||!pending||now()<pending.ready)throw Error('O tempo de contato ou transferência ainda não terminou.');
  validateSlot(actor,vault,pending.kind);
  if(pending.kind==='karma'){
    const key=karmaPath(actor),balance=read(actor,key);
    if(balance<pending.amount)throw Error('O Karma disponível mudou durante a transferência.');
    await actor.update({[key]:balance-pending.amount});
    try{await updateVessel(vault,{...row,pending:null,contents:{kind:'karma',amount:pending.amount}});}
    catch(error){await actor.update({[key]:balance});throw error;}
    return tell(message,pending.amount+' de Karma armazenados.');
  }
  const target=await fromUuid(pending.target);
  if(!alive(target)||target.parent.id!==scene.id||edgeDistance(scene,source,target,{elevation:true})>(pending.contactRange??1.5)+0.001||
    Number(target.actor.system.estagio)>row.capacity)
    throw Error('A criatura precisa continuar ao toque e dentro da capacidade.');
  if(!pending.accepts){
    const outcome=await spellResistance(target.actor,row.capacity,'Magía',{whisper:message.whisper,card:message,token:target});
    if(outcome?.success!==false){
      await updateVessel(vault,{...row,pending:null});
      return tell(message,target.name+': Passou na RM.');
    }
  }
  const state=await suspend(target,vault.uuid);
  try{await updateVessel(vault,{...row,pending:null,contents:{kind:'creature',state}});}
  catch(error){await releaseCreature(state);throw error;}
  return tell(message,target.name+' está em suspensão no Receptáculo.');
}

export function resolveSpellStorage(ctx){
  return ['trap','inscription'].includes(ctx.c.storageSpec?.kind)?soundSpellTrap(ctx):useVessel(ctx);
}

export function registerSpellStorage(enqueue,isGM,applyMarker){
  const sweep=()=>{if(isGM())void enqueue(async()=>{
    for(const scene of game.scenes){
      const before=traps(scene),kept=before.filter(inTime);
      if(kept.length!==before.length)await scene.setFlag(MODULE_ID,trapsKey,kept);
    }
    for(const actor of actors())for(const effect of actor.effects){
      const row=vessel(effect);
      if(row&&!row.closed&&(timer(effect).expired||!inTime(timer(effect))))await closeVessel(effect,row);
    }
  });};
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('updateActiveEffect',effect=>{if(vessel(effect)&&timer(effect).expired)sweep();});
  Hooks.on('deleteActiveEffect',effect=>{const row=vessel(effect);if(row&&!row.closed&&isGM())void enqueue(()=>closeVessel(effect,row,false));});
  const last=new Map();
  Hooks.on('preUpdateToken',(token,changes)=>{
    if(isGM()&&traps(token.parent).length&&('x' in changes||'y' in changes))last.set(token.uuid,center(token));
  });
  Hooks.on('updateToken',(token,changes)=>{
    if(!isGM()||!last.has(token.uuid))return;
    const before=last.get(token.uuid),scene=token.parent;
    last.delete(token.uuid);
    if(!alive(token)||token.hidden||!('x' in changes||'y' in changes)||canvas.scene?.id!==scene.id)return;
    void enqueue(async()=>{
      for(const row of traps(scene)){
        const trigger=/^quando (uma criatura|um inimigo) entrar no alcance[.!]?$/u.exec(fold(row.trigger));
        if(!trigger||!trapReady(row)||!inTime(row)||row.owner===token.actor.uuid||!solid(token,row.point,row.stored.radius)||!before)continue;
        const size=scene.grid.size/scene.grid.distance;
        if(Math.hypot(before.x-row.point.x,before.y-row.point.y)/size<=row.stored.radius)continue;
        const source=await trapSource(row,scene),item=await fromUuid(row.rite);
        if(source?.actor?.uuid!==row.owner||item?.actor?.uuid!==row.owner)continue;
        if(trigger[1]==='um inimigo'&&!(Number(source.disposition)*Number(token.disposition)<0))continue;
        const whisper=[...new Set([...row.whisper,...game.users.filter(user=>user.isGM).map(user=>user.id)])];
        const message=await ChatMessage.create({whisper,content:'<p>Gatilho da Armadilha Sonora confirmado pela entrada no alcance.</p>'});
        await fireStored({stored:row.stored,ownerSpell:item,source,origin:row.point,targetIds:[token.id],scene,message,applyMarker,randomize:true});
        await consumeTrap(scene,row);
      }
    });
  });
}
