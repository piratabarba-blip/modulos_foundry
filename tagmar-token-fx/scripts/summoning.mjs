import {closeActorApplications,changeTokenActor} from './token-actor-lifecycle.mjs';
import {MODULE_ID,edgeDistance} from './core.mjs';
import {envoyTokenName} from './apelo.mjs';
import {calendarNow} from './timers.mjs';
import {checkWaterLink} from './ser-de-agua.mjs';
import {secondsFor} from './cast-rules.mjs';
const docs=c=>Array.from(c?.contents??c??[]);
const primary=()=>game.users.filter(u=>u.active&&u.isGM).sort((a,b)=>a.id.localeCompare(b.id))[0]?.id===game.user.id;
const esc=s=>foundry.utils.escapeHTML(String(s));
export const summonState=doc=>doc?.getFlag?.(MODULE_ID,'summon');
export const approvedSummons=()=>game.settings.get(MODULE_ID,'summonForms')??[];
export async function resolveSummonForm(uuid,user,blueprint){
  const standard=blueprint&&uuid==="Compendium."+game.system.id+".criaturas-t3er.Actor."+blueprint;
  const envoy=blueprint===uuid && [game.system.id+'.personagens-xxx','tagmar-token-fx.enviados'].some(pack=>uuid?.startsWith('Compendium.'+pack+'.Actor.'));
  if(!user.isGM&&!standard&&!envoy&&!approvedSummons().includes(uuid))throw Error('O mestre precisa salvar esta criatura na configuração de Invocar criatura antes do primeiro uso.');
  const actor=typeof uuid==='string'&&uuid?await fromUuid(uuid):null;
  if(actor?.documentName!=='Actor'||actor.type!=='NPC'||summonState(actor))throw Error('Escolha uma criatura / PNJ original do mundo ou de um compêndio.');
  if(!user.isGM&&!actor.testUserPermission(user,'OBSERVER'))throw Error('Peça ao mestre acesso de observador à criatura ou ao compêndio.');
  if(!(Number(actor.system.ef_npc?.value)>0))throw Error('A criatura precisa ter EF atual maior que zero.');
  return actor;
}
export async function resolveCreatureModel(id,sender){
  const pack='Compendium.'+game.system.id+'.criaturas-t3er.Actor.';
  const uuid=id.includes('.')?id:game.actors.has(id)?'Actor.'+id:pack+id;
  return resolveSummonForm(uuid,sender,uuid.startsWith(pack)?uuid.slice(pack.length):undefined);
}
export async function approveSummon(uuid){
  await resolveSummonForm(uuid,game.user);
  if(game.user.isGM&&!approvedSummons().includes(uuid))await game.settings.set(MODULE_ID,'summonForms',[...approvedSummons(),uuid]);
}
export function summonPosition(scene,point,width,height){
  const size=scene.grid.size,d=scene.dimensions;
  const x=point.x-width*size/2,y=point.y-height*size/2;
  if(![x,y,width,height,size].every(Number.isFinite)||size<=0||width<=0||height<=0||width>100||height>100)throw Error('Tamanho ou posição da criatura inválido.');
  const left=d?.sceneX??0,top=d?.sceneY??0,w=d?.sceneWidth??scene.width,h=d?.sceneHeight??scene.height;
  if(Number.isFinite(w)&&Number.isFinite(h)&&(x<left||y<top||x+width*size>left+w||y+height*size>top+h))throw Error('Posicione a criatura inteiramente dentro do mapa.');
  return {x,y};
}
export async function beginSummon(item,c,request,message,sender,{entryId='0',startsAt=null,generatedForm=null,generatedKind='water'}={}){
  if(!primary())throw Error('A invocação precisa de um mestre ativo.');
  const scene=game.scenes.get(request.sceneId),source=scene?.tokens.get(request.sourceId);
  if(!scene||!source?.actor||source.actor.uuid!==item.actor.uuid||!item.actor.testUserPermission(sender,'OWNER'))throw Error('Evocador sem permissão.');
  const form=generatedForm??await resolveSummonForm(c.formUuid,sender,c.summonBlueprint),clock=c.worldClock||generatedForm&&calendarNow(game)===null?'world':'calendar';
  const now=clock==='world'?game.time.worldTime:calendarNow(game),seconds=secondsFor(c);
  if(now===null||!Number.isFinite(seconds)||seconds<=0||seconds>(c.summonLong?361*5:365)*86400)throw Error('Confira o calendário e a duração da invocação.');
  // Cada solicitação é única, inclusive depois de reconectar/trocar de mestre.
  if(docs(game.actors).some(a=>{const s=summonState(a);return s?.castId===message.id&&(s.entryId??'0')===entryId;}))throw Error('Esta invocação já foi criada; confira a cena antes de repetir.');
  const proto=form.prototypeToken.toObject(),width=Number(proto.width)||1,height=Number(proto.height)||1;
  const position=summonPosition(scene,request.origin,width,height);
  const state={id:foundry.utils.randomID(),actorId:foundry.utils.randomID(),castId:message.id,source:item.uuid,casterUuid:item.actor.uuid,
    sceneId:scene.id,sourceId:source.id,formUuid:form.uuid,formName:form.name,userId:sender.id,
    entryId,clock,...(c.editedSummon?{editedSummon:true}:{}),...(c.leashMeters?{leashMeters:c.leashMeters}:{}),chronogenesis:c.chronogenesis?.kind,chronogenesisDeath:c.chronogenesis?.death,independent:c.summonIndependent===true,hostile:c.summonHostile===true,waterCreature:generatedForm&&generatedKind==='water'?true:undefined,
    ...(c.waterCreature?.cap!=null?{waterLimit:c.waterCreature.follow?c.waterCreature.range:0,
      waterProtect:c.waterCreature.protect,waterEndsOnDeath:c.waterCreature.breakOnDeath}:{}),beastLeash:c.summonedBeast?.leash,beastWard:c.summonedBeast?.ward,
    ...(c.summonedBeast?.kind==='armor'?{animatedKind:'armor',repair:c.summonedBeast.repair,collapse:c.summonedBeast.collapse}:{}),
    ...(c.riteFx?{animatedKind:c.riteFx.kind,beastLeash:c.riteFx.limited?c.riteFx.control:0,beastWard:false,
      fallSeconds:(c.riteFx.fall??0)*15,fallOnDeath:!!c.riteFx.endOnDeath}:{}),dreamFriend:c.dreamFriendState,cloud:c.cloud===true,summonTier:c.reviewedLevel??null,lastingCreation:c.lastingCreation===true,order:c.summonOrder??null,permanent:c.permanentSummon===true,endsOnDeath:c.summonEndsOnDeath===true,startsAt:startsAt??now,endsAt:c.permanentSummon?null:(startsAt??now)+seconds,tokenId:null,visualId:null};
  const data=form.toObject();data._id=state.actorId;delete data.folder;delete data._stats;
  data.name=form.name+(c.lastingCreation?" — criação":" — invocação");data.ownership=c.summonIndependent?{default:0}:{default:0,[sender.id]:3};
  for(const user of game.users)if(!c.summonIndependent&&!user.isGM&&item.actor.testUserPermission(user,'OWNER'))data.ownership[user.id]=3;
  data.flags=structuredClone(data.flags??{});data.flags[MODULE_ID]={summon:state};
  data.effects=(data.effects??[]).filter(e=>!e.flags?.[MODULE_ID]?.spellTimer);
  for(const entry of data.items??[])if(entry.flags?.[MODULE_ID])delete entry.flags[MODULE_ID].activeJb2a;
  const disposition=c.summonHostile?CONST.TOKEN_DISPOSITIONS.HOSTILE:c.summonIndependent?0:source.disposition;
  data.prototypeToken={...proto,actorLink:false,hidden:false,disposition,flags:{},delta:{}};
  const actor=await Actor.create(data,{renderSheet:false,keepId:true});
  try{
    const tokenName=c.envoyCategory===undefined?data.name:envoyTokenName(form,data.name);
    const doc=await actor.getTokenDocument({...position,actorLink:false,hidden:false,name:tokenName,
      disposition,flags:{[MODULE_ID]:{summon:{...state,actorId:actor.id}}}},{parent:scene});
    const raw=doc.toObject();delete raw._id;
    const [token]=await scene.createEmbeddedDocuments('Token',[raw]);
    if(!token)throw Error('O token não foi criado.');
    await actor.setFlag(MODULE_ID,'summon',{...state,actorId:actor.id,tokenId:token.id});
    return {actor,token,state:{...state,actorId:actor.id,tokenId:token.id}};
  }catch(error){
    // Não remover a ficha caso o token tenha sido criado antes de uma falha posterior.
    if(!docs(scene.tokens).some(t=>t.actorId===actor.id))await actor.delete();
    throw error;
  }
}
const dismissing=new Set();
export async function dismissSummon(actor,reason='encerrada pelo mestre',whisper=[]){
  if(!primary())return;
  const state=summonState(actor);if(!state||state.actorId!==actor.id)return;
  if(dismissing.has(actor.id)||!game.actors.has(actor.id))return;
  dismissing.add(actor.id);
  try{
    for(const scene of game.scenes){
      const ids=docs(scene.tokens).filter(t=>t.actorId===actor.id&&summonState(t)?.id===state.id).map(t=>t.id);
      for(const id of ids){
        const token=scene.tokens.get(id);
        await changeTokenActor(token,()=>scene.deleteEmbeddedDocuments('Token',[id]));
      }
    }
    if(actor.getFlag(MODULE_ID,'deformedUndead')){
      const {releaseDeformedBodies}=await import('./criaturas-disformes.mjs');
      await releaseDeformedBodies(actor,state);
    }
    const item=await fromUuid(state.source),visual=item?.getFlag(MODULE_ID,'activeJb2a');
    if(state.visualId&&visual?.id===state.visualId){
      const targets=visual.targets?.filter(id=>id!==state.tokenId)??[];
      if(targets.length&&visual.config?.mode==='targets')await item.setFlag(MODULE_ID,'activeJb2a',{...visual,targets});
      else await item.unsetFlag(MODULE_ID,'activeJb2a');
    }
    // Um token extra sem a marca é preservado, assim como a ficha à qual ele se refere.
    if(!docs(game.scenes).some(s=>docs(s.tokens).some(t=>t.actorId===actor.id))){await closeActorApplications(actor);await actor.delete();}
    else await actor.unsetFlag(MODULE_ID,'summon');
    await ChatMessage.create({speaker:ChatMessage.getSpeaker(),whisper,flags:{[MODULE_ID]:{summonEnded:state.sceneId}},content:`<p>Invocação de <strong>${esc(state.formName)}</strong>: ${esc(reason)}.</p>`});
  }finally{dismissing.delete(actor.id);}
}
function outsideLeash(state){
  const scene=game.scenes.get(state.sceneId),source=scene?.tokens.get(state.sourceId),token=scene?.tokens.get(state.tokenId);
  if(!token?.actor||!source?.actor||source.actor.uuid!==state.casterUuid||summonState(token)?.id!==state.id)return false;
  const free=token.actor.effects.some(effect=>{
    const t=effect.getFlag(MODULE_ID,'spellTimer');
    if(!t?.releaseLeash||t.expired||effect.disabled||effect.isSuppressed)return false;
    const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
    return now===null||now<t.endsAt;
  });
  if(free)return false;
  const {size,distance}=scene.grid;
  if(!(size>0&&distance>0))return false;
  const gap=(axis,dim)=>((source[axis]-token[axis])/size+(source[dim]-token[dim])/2)*distance;
  const meters=state.leashMeters===1?edgeDistance(scene,source,token,{elevation:true}):
    Math.hypot(gap('x','width'),gap('y','height'),(source.elevation??0)-(token.elevation??0));
  return meters>state.leashMeters+0.001;
}
async function checkLivingArmor(actor,state,time){
  const token=game.scenes.get(state.sceneId)?.tokens.get(state.tokenId);
  if(!token?.actor||summonState(token)?.id!==state.id||token.actorId!==actor.id)return;
  const pool=token.actor.system.ef_npc;
  if(!pool||!Number.isFinite(pool.value))return;
  if(state.collapse&&pool.value<=-state.collapse){
    await dismissSummon(actor,'estrutura destruída');
    return;
  }
  if(!state.repair||time==null||time>=state.endsAt)return;
  const path='flags.'+MODULE_ID+'.summon.repairSince';
  if(pool.value>=pool.max){
    if(state.repairSince!=null)await actor.update({[path]:null});
  }else if(state.repairSince==null||time<state.repairSince)await actor.update({[path]:time});
  else{
    const hours=Math.floor((time-state.repairSince)/3600);
    if(!hours)return;
    const ef=Math.min(pool.max,pool.value+hours*state.repair);
    await token.actor.update({'system.ef_npc.value':ef});
    await actor.update({[path]:ef===pool.max?null:state.repairSince+3600*hours});
  }
}
export async function checkSummons(){
  if(!primary())return;
  const now=calendarNow(game);
  for(const actor of docs(game.actors)){
    const state=summonState(actor);if(!state||state.actorId!==actor.id)continue;
    const exists=docs(game.scenes).some(s=>docs(s.tokens).some(t=>t.actorId===actor.id&&summonState(t)?.id===state.id));
    if(exists&&state.leashMeters&&outsideLeash(state)){
      await dismissSummon(actor,'fora do alcance do evocador');continue;
    }
    if(state.waterCreature&&exists){
      const reason=await checkWaterLink(actor,state);
      if(reason){await dismissSummon(actor,reason);continue;}
    }
    if(!exists&&!state.lastingCreation)await dismissSummon(actor,'token removido');
    else if(state.chronogenesisDeath??(state.chronogenesis==='permanent')){
      const token=game.scenes.get(state.sceneId)?.tokens.get(state.tokenId);
      const defeated=CONFIG.specialStatusEffects?.DEFEATED??'dead';
      if(actor.statuses.has(defeated)||token?.actor?.statuses.has(defeated)||token?.actor?.system.ef_npc?.value<=-16){
        await dismissSummon(actor,'Cronomante destruído');continue;
      }
    }
    else if(!state.lastingCreation&&(state.permanent&&!state.editedSummon||state.endsOnDeath)){
      const caster=await fromUuid(state.casterUuid),token=game.scenes.get(state.sceneId)?.tokens.get(state.tokenId);
      if((state.permanent&&caster?.statuses.has('dead'))||actor.statuses.has('dead')||token?.actor?.statuses.has('dead')){
        await dismissSummon(actor,'morte do evocador ou do Enviado');continue;
      }
    }
    const time=state.clock==='world'?game.time.worldTime:now;
    if(exists&&state.animatedKind==='armor')await checkLivingArmor(actor,state,time);
    if(exists&&Number.isFinite(state.endsAt)&&time!==null){
      let end=state.endsAt;
      if(state.fallOnDeath&&time<end){
        const caster=game.scenes.get(state.sceneId)?.tokens.get(state.sourceId)?.actor;
        if(caster?.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')){
          end=time;
          await actor.update({['flags.'+MODULE_ID+'.summon.endsAt']:time});
        }
      }
      if(time>=end+(state.fallSeconds??0))await dismissSummon(actor,'duração encerrada');
    }
  }
}
export function canDismissSummon(actor,user=game.user){
  const state=summonState(actor);
  const caster=state?.waterCreature&&game.scenes.get(state.sceneId)?.tokens.get(state.sourceId)?.actor;
  return !!user&&(user.isGM||!!caster?.testUserPermission(user,'OWNER'));
}
export async function requestDismissSummon(actor){
  if(!canDismissSummon(actor))throw Error('Você não tem permissão para encerrar esta invocação.');
  const state=summonState(actor);if(!state)return;
  await ChatMessage.create({user:game.user.id,whisper:game.users.filter(u=>u.isGM).map(u=>u.id),
    content:`<p>Encerrar invocação: ${esc(state.formName)}.</p>`,
    flags:{[MODULE_ID]:{dismissSummon:{actorId:actor.id,id:state.id,status:'pending'}}}});
}
export function registerSummons(enqueue){
  const check=()=>{if(primary())enqueue(checkSummons);};
  Hooks.on('updateWorldTime',check);
  Hooks.on('createActiveEffect',check);
  Hooks.on('updateActiveEffect',check);
  Hooks.on('deleteActiveEffect',effect=>{if(effect.getFlag(MODULE_ID,'spellTimer')?.releaseLeash)check();});
  Hooks.on('updateToken',(_token,change)=>{if(['x','y','elevation'].some(key=>key in change))check();});
  Hooks.on('updateActor',check);Hooks.on('canvasReady',check);Hooks.on('deleteToken',check);Hooks.on('deleteScene',check);
  Hooks.on('updateSetting',s=>{if(s.key?.startsWith('tagmar-calendario.'))check();});
  Hooks.on('createChatMessage',message=>{
    const request=message.getFlag(MODULE_ID,'dismissSummon');
    if(!primary()||request?.status!=='pending')return;
    enqueue(async()=>{
      if(message.getFlag(MODULE_ID,'dismissSummon')?.status!=='pending')return;
      const sender=game.users.get(message.author?.id??message.user?.id),actor=game.actors.get(request.actorId);
      if(!canDismissSummon(actor,sender??null)||summonState(actor)?.id!==request.id)throw Error('Solicitação de encerramento inválida.');
      await message.update({[`flags.${MODULE_ID}.dismissSummon.status`]:'done'});
      await dismissSummon(actor);
    });
  });
  check();
}
