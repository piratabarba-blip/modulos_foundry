import {MODULE_ID} from './core.mjs';
import {dragonProfile} from './poderes-draconianos.mjs';
import {center} from './resistance-areas.mjs';
import {calendarNow} from './timers.mjs';
import {beginSummon,resolveSummonForm} from './summoning.mjs';
import {validLivingTarget} from './attack-aftermath.mjs';
import {itemAttackResult} from './item-attack.mjs';
import {attackToChat} from './attack-chat.mjs';

const flags='flags.'+MODULE_ID+'.',status=flags+'castRequest.status',timed=flags+'spellTimer';
const auraFlag='ghostDragonAura',phaseFlag='ghostDragonPhase',infection='necroDragonWound';
const clock=()=>calendarNow(game)??game.time.worldTime;
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const live=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const esc=value=>foundry.utils.escapeHTML(String(value));
const norm=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const pool=(actor,key)=>key+(actor.type==='NPC'?'_npc':'');
const read=(actor,key)=>Number(actor.system[pool(actor,key)]?.value);
const at=(actor,key)=>'system.'+pool(actor,key)+'.value';
const whisper=token=>token?.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):[];
const marks=(actor,match)=>actor.effects.filter(effect=>live(effect)&&match(timer(effect)));
const auraAt=(actor,origin)=>marks(actor,data=>data?.ghostDragonAura?.source===origin)[0];

async function resistance(actor,force,kind,recipients){
  const answer=await actor._rollResistencia(force,kind,{whisper:recipients});
  if(typeof answer?.success!=='boolean')throw Error('O sistema não retornou o teste de resistência.');
  return answer.success;
}
async function commitAura(source,applyMarker){
  const {actor,parent:scene}=source,state=source.getFlag(MODULE_ID,auraFlag),origin=center(source);
  if(!actor||!state||!origin)return;
  const scale=scene.grid.size/scene.grid.distance;
  const power=dragonProfile(actor)?.item,fx=state.fx,radius=fx?.radius??1000;
  if(!power)return;
  const tokens=scene.tokens.filter(token=>token.actor&&token.actor.uuid!==actor.uuid);
  const next=new Map();
  for(const target of tokens){
    const point=center(target),previous=auraAt(target.actor,source.uuid);
    const inside=!state.off&&point&&Math.hypot(point.x-origin.x,point.y-origin.y)<=radius*scale+0.001&&(fx||validLivingTarget(target.actor));
    const seen=next.get(target.actor.uuid);
    if(seen!==undefined)continue;
    if(!inside){
      if(tokens.some(other=>other.id!==target.id&&other.actor?.uuid===target.actor.uuid&&center(other)&&
        Math.hypot(center(other).x-origin.x,center(other).y-origin.y)<=radius*scale)&&!state.off)continue;
      if(previous)await previous.delete();
      continue;
    }
    const prior=state.seen.find(([id])=>id===target.actor.uuid)?.[1];
    const passed=prior??(fx?.roll===false?false:await resistance(target.actor,fx?.force??25,'Magía',whisper(target)));
    next.set(target.actor.uuid,passed);
    if(passed||previous)continue;
    const frenzy=state.mode==='raging';
    await applyMarker(target.actor,power,{reviewedLevel:1,conditionStatus:(fx?.fright??!frenzy)?'fear':null,
      combatModifier:fx?.combat??(frenzy?5:-5),skillModifier:fx?.skill??(frenzy?0:-5),
      effectName:frenzy?'Dragão Fantasma · aura de fúria':'Dragão Fantasma · aura de medo',
      effectCondition:'Enquanto permanecer na aura de '+radius+' m',markerKey:source.uuid,
      ghostDragonAura:{source:source.uuid},effectNote:fx?'A mesa conduz as reações à aura.':frenzy?'Frenesi: ataque as pessoas ao redor.':'−5 nas ações. A mestragem conduz a queda da Moral.'
    },target.object??{document:target},null,whisper(target));
  }
  if(state.off)await source.unsetFlag(MODULE_ID,auraFlag);
  else if(JSON.stringify([...next])!==JSON.stringify(state.seen))
    await source.setFlag(MODULE_ID,auraFlag,{...state,seen:[...next]});
}
async function setAura(source,mode,applyMarker,fx){
  const previous=source.getFlag(MODULE_ID,auraFlag);
  if(previous){
    await source.setFlag(MODULE_ID,auraFlag,{...previous,off:true});
    await commitAura(source,applyMarker);
  }
  if(mode==='off')return;
  await source.setFlag(MODULE_ID,auraFlag,{mode,seen:[],...(fx?{fx}:{})});
  await commitAura(source,applyMarker);
}
async function phase(source,item,applyMarker,visible,context){
  const actor=source.actor,existing=marks(actor,data=>data?.ghostDragonPhase?.source===source.uuid);
  for(const entry of existing)await entry.delete();
  if(visible)return;
  await applyMarker(actor,item,{reviewedLevel:1,conditionStatus:'invisible',invisible:true,markerKey:source.uuid,
    ghostDragonPhase:{source:source.uuid},effectName:'Dragão Fantasma · invisível',
    effectCondition:'Até escolher ficar visível',effectNote:'A forma incorpórea pode atravessar matéria.'
  },source.object,context.id,context.whisper);
}
const spawned=(source,key)=>game.actors.find(actor=>actor.getFlag(MODULE_ID,key)?.origin===source);
async function undeadTemplate(name){
  for(const actor of game.actors){
    if(norm(actor.name)===name&&!actor.getFlag(MODULE_ID,'summon')&&Number(actor.system.ef_npc?.value)>0)return actor;
  }
  const pack=game.packs.get(game.system.id+'.criaturas-t3er'),index=await pack?.getIndex();
  const entry=index?.find(row=>norm(row.name)===name);
  if(entry)return pack.getDocument(entry._id);
  throw Error('Adicione ao mundo uma ficha-base de '+(name==='zumbi'?'Zumbi':'Desalmado Comum')+' para esta criação.');
}
async function createUndead(item,scene,source,target,template,key,message,sender){
  const saved=spawned(target.uuid,key);
  if(saved)return saved;
  const origin=center(target);
  const {actor}=await beginSummon(item,{duration:1,unit:'rounds',permanentSummon:true},
    {sceneId:scene.id,sourceId:source.id,origin},message,sender,{generatedForm:template,generatedKind:'dragon-undead'});
  await actor.setFlag(MODULE_ID,key,{origin:target.uuid,caster:item.actor.uuid});
  return actor;
}
export async function ghostDragonAction({item,c,source,scene,targetIds,sender,request,message,applyMarker}){
  if(dragonProfile(item.actor)?.kind!=='ghost')throw Error('Este poder pertence ao Dragão Fantasma.');
  const mode=c.ghostDragonAction,fx=c.dragonFx;
  let summary;
  if(['fear','raging','off'].includes(mode)){
    await setAura(source,mode,applyMarker,fx);
    summary=mode==='off'?'A aura foi encerrada.':'Aura ativa no raio de '+(fx?.radius??1000)+' m'+(fx?.roll===false?' sem RM.':' com RM contra FA '+(fx?.force??25)+'.');
  }else if(mode==='appear'||mode==='vanish'){
    await phase(source,item,applyMarker,mode==='appear',message);
    summary=mode==='appear'?'O dragão ficou visível.':'O dragão tornou-se invisível.';
  }else if(mode==='through'){
    const point=request.origin,{width,height}=source,origin=center(source),scale=scene.grid.size/scene.grid.distance;
    const reach=c.scenePointRange;
    if(!point||!origin||!scene.dimensions.rect.contains(point.x,point.y)||Number.isFinite(reach)&&Math.hypot(point.x-origin.x,point.y-origin.y)>reach*scale+0.001)
      throw Error('Posicione o espectro dentro da cena'+(Number.isFinite(reach)?', a até '+reach+' m.':'.'));
    await source.update({x:Math.round(point.x-width*scene.grid.size/2),y:Math.round(point.y-height*scene.grid.size/2)},
      {animate:false,tagmarFxForcedMovement:true});
    summary='O dragão atravessou a matéria. Confirme o trajeto com a mestragem.';
  }else if(mode==='possession'){
    const target=scene.tokens.get(targetIds[0]);
    if(!sender.isGM||!target?.actor||target.actor.uuid===item.actor.uuid||!fx&&!validLivingTarget(target.actor)||
      fx?.spawn!==false&&spawned(target.uuid,'ghostDragonVictim')||marks(target.actor,t=>t?.markerKey==='ghost-possession').length)
      throw Error('A mestragem deve marcar outra ficha sem possessão ativa.');
    const force=fx?.force??30;
    if(fx?.roll!==false&&await resistance(target.actor,force,'Magía',message.whisper))summary='A vítima passou na RM contra FA '+force+'.';
    else{
      const id=fx?.form?.trim();
      const template=fx?.spawn===false?null:id?await resolveSummonForm(id.includes('.')?id:'Actor.'+id,sender):await undeadTemplate('desalmado comum');
      const result=template?await createUndead(item,scene,source,target,template,'ghostDragonVictim',message,sender):null;
      const hide=fx?.hide!==false&&!target.hidden;
      await applyMarker(target.actor,item,{reviewedLevel:1,effectName:'Possessão dracônica · alma despedaçada',
        markerKey:'ghost-possession',effectCondition:c.effectCondition||'Até a restituição da alma',
        blocksSpells:fx?.spells??true,blocksWeaponAttacks:fx?.attacks??true,
        blocksTraining:fx?.training??true,blocksMovement:fx?.movement??true,
        ...(fx&&hide?{ghostDragonPhase:{restore:target.uuid}}:{}),
        effectNote:'A mesa conduz a restituição da alma.'
      },target.object,message.id,message.whisper);
      if(hide)await target.update({hidden:true});
      summary=result?'A alma foi despedaçada e surgiu '+esc(result.name)+'.':'Possessão aplicada.';
    }
  }else throw Error('Ação desconhecida.');
  await message.update({[status]:'done',content:'<p>'+summary+'</p>'});
}
export function ghostEHOnly(actor){
  return dragonProfile(actor)?.kind==='ghost';
}
export async function reserveNecroTerror(source,actor){
  const seen=source.getFlag(MODULE_ID,'necroDragonContacts')??[];
  if(seen.includes(actor.uuid))return false;
  await source.setFlag(MODULE_ID,'necroDragonContacts',[...seen,actor.uuid]);
  return true;
}
export async function resolveNecroBreath(item,target,message){
  const weapon=item.actor.items.find(doc=>doc.type==='Combate'&&/halito/u.test(norm(doc.name)));
  if(!weapon)throw Error('A ficha do Necrodragão precisa da entrada de ataque Hálito.');
  const roll=await new Roll('1d20').evaluate();
  const result=itemAttackResult(weapon,target.actor,game.tagmar.tabela_resol,roll.total,0);
  const base=Math.ceil(1.25*Number(weapon.system.dano?.d100||0));
  if(!result.critical&&result.damage>0){
    result.damage=Math.ceil(result.damage*1.25);
    if(ghostEHOnly(target.actor))result.damage=await applyGhostDamage(target.actor,result.damage);
    else await target.actor._aplicarDano({valor:result.damage,isCura:false,curaTipo:null,isCritico:false},target);
  }
  await attackToChat(item,target,roll,result,{whisper:message.whisper,requestId:message.id,damageApplied:!result.critical&&result.damage>0,
    criticalDamageBase:base,useNativeCard:false,criticalKind:'Magia'});
  return result;
}
export async function applyGhostDamage(actor,damage){
  const position=read(actor,'eh');
  if(!Number.isFinite(position))throw Error('Confira a EH do Dragão Fantasma.');
  const applied=Math.min(position,damage),remaining=Math.max(0,position-applied);
  await actor.update({[at(actor,'eh')]:remaining});
  if(remaining===0){
    await actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
    for(const scene of game.scenes){
      for(const token of scene.tokens.filter(row=>row.actor?.uuid===actor.uuid))await token.update({hidden:true});
    }
  }
  return applied;
}
export function registerGhostDragons(enqueue,isGM,applyMarker){
  Hooks.on('deleteActiveEffect',effect=>{
    const uuid=timer(effect)?.ghostDragonPhase?.restore;
    if(!uuid||!isGM())return;
    void enqueue(async()=>{
      const target=await fromUuid(uuid);
      if(target?.hidden&&target.actor?.uuid===effect.parent?.uuid)await target.update({hidden:false});
    });
  });
  Hooks.on('updateToken',(token,change)=>{
    if(!isGM()||!['x','y','elevation'].some(key=>key in change))return;
    const sources=token.parent.tokens.filter(entry=>entry.getFlag(MODULE_ID,auraFlag));
    if(sources.length)void enqueue(async()=>{for(const source of sources)await commitAura(source,applyMarker);});
  });
  Hooks.on('deleteToken',source=>{
    if(!isGM()||!source.getFlag(MODULE_ID,auraFlag))return;
    void enqueue(async()=>{
      for(const token of source.parent.tokens){
        const previous=token.actor&&auraAt(token.actor,source.uuid);
        if(previous)await previous.delete();
      }
    });
  });
}

const infectionMark=actor=>marks(actor,data=>data?.affliction?.[infection])[0];
const dead=actor=>actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||read(actor,'ef')<=-16;
export async function necroDragonHit({weapon,target,previousEF,result,message,applyMarker}){
  const {actor}=target;
  if(!validLivingTarget(actor)||ghostEHOnly(actor)||!(result.percent>=100||read(actor,'ef')<previousEF))return;
  const profile=dragonProfile(weapon.actor);
  if(profile?.kind!=='necro')return;
  const available=read(weapon.actor,'karma'),max=Number(weapon.actor.system.karma_npc?.max);
  await actor._aplicarDano({valor:5,isCura:false,curaTipo:null,isCritico:false},target);
  if(Number.isFinite(available)&&Number.isFinite(max)&&available<max)
    await weapon.actor.update({[at(weapon.actor,'karma')]:Math.min(max,available+5)});
  if(!/garra/u.test(norm(weapon.name))||dead(actor)||infectionMark(actor))return;
  if(await resistance(actor,18,'Física',message.whisper))return;
  await applyMarker(actor,profile.item,{reviewedLevel:1,markerKey:infection,conditionStatus:'poisoned',
    effectName:'Necrodragão · moléstia degenerativa',effectCondition:'Até Recuperação Física 9 ou retorno como Zumbi',
    effectNote:'Perde 10 EH por dia e, quando não houver EH, 2 EF por dia. As perdas ficam bloqueadas até a cura.',
    affliction:{[infection]:true,interval:86400,eh:0,ef:0,origin:target.document.uuid,dragon:weapon.actor.uuid,
      caster:message.author?.id,whisper:message.whisper}
  },target,message.id,message.whisper);
}
export async function clearNecroDragonDisease(actor,item,tier){
  if(norm(item.name)!=='recuperacao fisica'||tier<9)return false;
  const effect=infectionMark(actor);
  if(!effect||dead(actor))return false;
  const loss=timer(effect).affliction,updates={};
  for(const key of ['eh','ef'])if(loss[key]){
    const max=Number(actor.system[pool(actor,key)].max);
    if(Number.isFinite(max))updates[at(actor,key)]=Math.min(max,read(actor,key)+loss[key]);
  }
  if(Object.keys(updates).length)await actor.update(updates,{tagmarFxNecroDiseaseCure:true});
  await effect.delete();
  return true;
}
async function raiseInfected(actor,effect,state){
  const data=state.affliction,victim=await fromUuid(data.origin),item=await fromUuid(state.source);
  if(!victim?.parent||!item?.actor||spawned(victim.uuid,infection))return;
  const scene=victim.parent,source=scene.tokens.find(token=>token.actor?.uuid===data.dragon);
  if(!source)return;
  const template=await undeadTemplate('zumbi');
  const note=await ChatMessage.create({whisper:data.whisper,content:'<p>'+esc(actor.name)+' ergueu-se como Zumbi.</p>'});
  const undead=await createUndead(item,scene,source,victim,template,infection,note,game.user);
  if(!undead)return;
  await victim.update({hidden:true});
  await effect.delete();
}
export async function advanceNecroDragonDisease(actor,effect,state,now){
  const data=state.affliction;
  if(!Number.isFinite(now))return;
  if(dead(actor)){
    const rise=data.rise??now+7*86400;
    if(!data.rise)await effect.update({[timed+'.affliction.rise']:rise});
    if(now>=rise)await raiseInfected(actor,effect,state);
    return;
  }
  const days=Math.floor((now-data.nextAt)/86400)+1;
  if(!Number.isSafeInteger(days)||days<1)return;
  const eh=read(actor,'eh'),ef=read(actor,'ef');
  if(!Number.isFinite(eh)||!Number.isFinite(ef))return;
  const heroLoss=Math.min(Math.max(0,eh),days*10),
    physicalDays=Math.min(Math.max(0,days-Math.ceil(Math.max(0,eh)/10)),Math.ceil(Math.max(0,ef+16)/2));
  const bodyLoss=Math.min(physicalDays*2,Math.max(0,ef+16));
  const updates={[at(actor,'eh')]:eh-heroLoss,[at(actor,'ef')]:ef-bodyLoss};
  await actor.update(updates);
  const raisedAt=ef-bodyLoss<=-16?data.nextAt+(Math.ceil(Math.max(0,eh)/10)+physicalDays-1)*86400+7*86400:null;
  await effect.update({[timed+'.affliction.eh']:data.eh+heroLoss,[timed+'.affliction.ef']:data.ef+bodyLoss,
    [timed+'.affliction.nextAt']:data.nextAt+days*86400,...(raisedAt?{[timed+'.affliction.rise']:raisedAt}:{})});
  if(raisedAt){
    await actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
    if(now>=raisedAt)await raiseInfected(actor,effect,timer(effect));
  }
}
export function registerNecroDragonDisease(){
  Hooks.on('preUpdateActor',(actor,changes,options)=>{
    if(options.tagmarFxNecroDiseaseCure)return;
    const infection=infectionMark(actor);
    const data=infection&&timer(infection)?.affliction;
    if(!data)return;
    for(const key of ['eh','ef']){
      const path=at(actor,key),incoming=changes[path]??foundry.utils.getProperty(changes,path);
      if(!data[key]||!Number.isFinite(incoming)||incoming<=read(actor,key))continue;
      const maximum=Number(actor.system[pool(actor,key)].max);
      if(!Number.isFinite(maximum))continue;
      const capped=Math.max(read(actor,key),Math.min(incoming,maximum-data[key]));
      if(Object.hasOwn(changes,path))changes[path]=capped;
      else foundry.utils.setProperty(changes,path,capped);
    }
  });
}
