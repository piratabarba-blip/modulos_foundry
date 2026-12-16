import {bodyShape,relatedBodyResources,carryBodyResources} from './corpo-e-formas.mjs';
import {changeTokenActor} from './token-actor-lifecycle.mjs';
import {MODULE_ID} from './core.mjs';
import {markShapePain} from './pocoes-forma.mjs';
import {calendarNow} from './timers.mjs';
import {secondsFor} from './cast-rules.mjs';
let applyReturnMarker;
const docs=c=>Array.from(c?.contents??c??[]);
const primary=()=>game.users.filter(u=>u.active&&u.isGM).sort((a,b)=>a.id.localeCompare(b.id))[0]?.id===game.user.id;
const escape=s=>foundry.utils.escapeHTML(String(s));
export const transformationState=token=>token?.getFlag?.(MODULE_ID,'transformation');
export function physicalEnergy(actor){
  const value=actor?.system?.[actor.type==='NPC'?'ef_npc':'ef']?.value;
  return value!==null&&value!==undefined&&Number.isFinite(Number(value))?Number(value):null;
}
export async function resolveForm(uuid,user){
  const actor=typeof uuid==='string'&&uuid?await fromUuid(uuid):null;
  if(actor?.documentName!=='Actor'||actor.type!=='NPC')throw Error('Escolha uma criatura ou Não Jogador (PNJ) para a transformação.');
  if(!user.isGM&&!actor.testUserPermission(user,'OBSERVER'))throw Error('Você não tem acesso à ficha da forma escolhida.');
  if(physicalEnergy(actor)===null||physicalEnergy(actor)<=0)throw Error('A forma escolhida precisa ter EF atual maior que zero. Confira a ficha da criatura.');
  return actor;
}
// O ActorDelta do Foundry aceita tipo, atributos, itens e efeitos próprios.
// Tombstones ocultam os itens do ator-base somente nesta cópia do token.
export function formDelta(token,form,item,profile){
  const shaped=profile?bodyShape(token.actor,form,profile):null;
  const base=token.baseActor.toObject(),data=form.toObject(),original=token.actor.toObject();
  const items=shaped?.items??structuredClone(data.items??[]);
  for(const entry of items){
    if(entry.flags?.[MODULE_ID]){delete entry.flags[MODULE_ID].activeJb2a;}
  }
  // Num token desvinculado, conserva a magia de origem para que seu UUID e
  // temporizador visual continuem resolvíveis durante a transformação.
  if(item.actor?.isToken&&item.actor.uuid===token.actor.uuid){
    const index=items.findIndex(i=>i._id===item.id);
    if(index>=0)items.splice(index,1);
    items.push(item.toObject());
  }
  const effects=profile?structuredClone(original.effects??[]):structuredClone(data.effects??[]).filter(e=>!e.flags?.[MODULE_ID]?.spellTimer);
  const replace=(existing,chosen)=>[...chosen,...existing.filter(e=>!chosen.some(c=>c._id===e._id)).map(e=>({_id:e._id,_tombstone:true}))];
  return {_id:token.toObject().delta?._id??token.id,type:profile?original.type:'NPC',name:profile?.copyName?data.name:`${original.name} — ${data.name}`,img:data.img,
    system:shaped?.system??structuredClone(data.system),ownership:structuredClone(original.ownership??base.ownership),
    items:replace(base.items??[],items),effects:replace(base.effects??[],effects),flags:structuredClone((profile?original:data).flags??{})};
}

export async function beginTransformation(token,item,c,form,castId,profile){
  if(!primary())throw Error('A transformação precisa ser aplicada pelo mestre conectado.');
  if(transformationState(token))throw Error(`${token.name} já está transformado. Volte à forma original antes de transformar novamente.`);
  const tagmar=calendarNow(game),clock=tagmar===null&&profile?'world':'tagmar';
  const now=clock==='world'?game.time.worldTime:tagmar,seconds=profile&&c.effectCondition?null:secondsFor(c);
  if(now===null||seconds!==null&&(!Number.isFinite(seconds)||seconds<=0||seconds>365*86400))throw Error('Confira o calendário e a duração da transformação.');
  if(!token.actor||!token.baseActor)throw Error('O token precisa de uma ficha de origem válida.');
  const raw=token.toObject();
  const original=Object.fromEntries(['actorId','actorLink','delta','name','texture','width','height','bar1','bar2'].map(k=>[k,structuredClone(raw[k]??null)]));
  const state={id:foundry.utils.randomID(),castId,source:item.uuid,formUuid:form.uuid,formName:form.name,
    startsAt:now,endsAt:seconds===null?null:now+seconds,clock,original,visualId:null};
  const prototype=form.prototypeToken?.toObject?.()??{};
  const image=prototype.texture?.src||form.img;
  const delta=formDelta(token,form,item,profile);
  if(profile)state.body={...profile,resources:relatedBodyResources(token.actor,delta.system)};
  const flags={...raw.flags,[MODULE_ID]:{...raw.flags?.[MODULE_ID],transformation:state}};
  try {
    await changeTokenActor(token,()=>token.update({actorLink:false,delta,name:delta.name,
      texture:{...raw.texture,src:image,scaleX:prototype.texture?.scaleX??1,scaleY:prototype.texture?.scaleY??1},
      width:profile?.onlyAppearance?raw.width:Math.max(0.25,Number(prototype.width)||1),height:profile?.onlyAppearance?raw.height:Math.max(0.25,Number(prototype.height)||1),
      bar1:{attribute:delta.type==='NPC'?'ef_npc':'ef'},bar2:{attribute:delta.type==='NPC'?'eh_npc':'eh'},flags},{recursive:false,diff:false}));
    if(profile){
      const synthetic=token.actor;
      if(!synthetic?.isToken||token.actorLink)throw Error('O ActorDelta da transformação não foi ativado.');
      const missingItems=delta.items.filter(entry=>!entry._tombstone&&!synthetic.items.has(entry._id));
      const missingEffects=delta.effects.filter(entry=>!entry._tombstone&&!synthetic.effects.has(entry._id));
      if(missingItems.length)await synthetic.createEmbeddedDocuments('Item',missingItems,{keepId:true});
      if(missingEffects.length)await synthetic.createEmbeddedDocuments('ActiveEffect',missingEffects,{keepId:true});
    }
    if(token.actor?.type!==delta.type||physicalEnergy(token.actor)===null)throw Error('A ficha da nova forma não foi carregada corretamente.');
  }catch(error){
    if(transformationState(token)?.id===state.id)await returnTransformation(token,'falha ao aplicar a forma',state.id);
    throw error;
  }
  return state;
}

async function endVisual(token,state){
  if(!state.visualId)return;
  const item=await fromUuid(state.source),timer=item?.getFlag(MODULE_ID,'activeJb2a');
  if(!timer||timer.id!==state.visualId)return;
  if(timer.config.mode==='area'){
    const other=docs(token.parent.tokens).some(t=>t.id!==token.id&&
      (transformationState(t)?.visualId===timer.id||docs(t.actor?.effects).some(e=>!e.disabled&&e.getFlag(MODULE_ID,'spellTimer')?.visualId===timer.id)));
    if(other)return;
  }else {
    const targets=timer.targets.filter(id=>id!==token.id);
    if(targets.length){await item.setFlag(MODULE_ID,'activeJb2a',{...timer,targets});return;}
  }
  await item.unsetFlag(MODULE_ID,'activeJb2a');
}

const partnerKey='fusionPartner';
export async function releasePartner(token,id){
  const backup=token?.getFlag(MODULE_ID,partnerKey);
  if(!backup||backup.id!==id)return;
  await token.update({hidden:backup.hidden,['flags.'+MODULE_ID+'.-='+partnerKey]:null});
}
async function separatePair(token,state,remaining,reason){
  const p=state.body,partner=token.parent.tokens.get(p.partner);
  const other=partner?.actor?.uuid===p.partnerActor?partner.actor:null;
  const first=token.actor;
  await releasePartner(partner,state.castId);
  if(reason==='falha ao aplicar a forma')return;
  const left={},right={};
  for(const [key,entry] of Object.entries(p.resources)){
    const name=key.replace(/_npc$/,''),value=remaining[key];
    if(!Number.isFinite(value)||!Number.isFinite(entry.transformed))continue;
    const change=value-entry.transformed;
    if(!change)continue;
    const secondKey=name+(other?.type==='NPC'?'_npc':'');
    const share=other?.system[secondKey],pool=first.system[key];
    if(!Number.isFinite(pool?.value))continue;
    const ratio=name==='karma'?p.joinKarma/100:p[name];
    let split=ratio&&p.splitLoss&&Number.isFinite(share?.value)?Math.trunc(change/2):0;
    if(split){
      split=Math.min(split,share.max-share.value);
      if(name!=='ef')split=Math.max(-share.value,Math.min(split,change+pool.value));
      right['system.'+secondKey+'.value']=share.value+split;
    }
    const next=Math.min(pool.max,pool.value+change-split);
    left['system.'+key+'.value']=name==='ef'?next:Math.max(0,next);
  }
  if(Object.keys(left).length)await first.update(left);
  if(Object.keys(right).length)await other.update(right);
  if(!p.stunValue||!p.stunSeconds||!applyReturnMarker)return;
  const item=await fromUuid(state.source);
  for(const member of [token,...(other?[partner]:[])]){
    const origin=item??member.actor.items.get(p.item);
    if(!origin)continue;
    await applyReturnMarker(member.actor,origin,{reviewedLevel:p.level,duration:p.stunSeconds,unit:'seconds',
      markerKey:state.castId+'-stun',effectName:'Fusão Corpórea · Atordoamento',combatModifier:p.stunValue,
      skillModifier:p.stunValue,fusionFA:p.stunValue,effectNote:'Ajuste em ataques, habilidades e FA: '+p.stunValue},
      member.object,state.castId,p.whisper);
  }
}

export async function returnTransformation(token,reason='retorno manual',expectedId=null){
  if(!primary())return false;
  const state=transformationState(token);
  if(!state||(expectedId&&state.id!==expectedId))return false;
  if(!state.original?.actorId||!game.actors.get(state.original.actorId))throw Error(`Não foi possível voltar ${token.name}: a ficha original não existe mais. O backup da transformação foi preservado no token.`);
  // Apenas os campos trocados são restaurados. Posição, rotação, visão, luz
  // própria, disposição e alterações nos demais tokens não são sobrescritas.
  const flags=structuredClone(token.toObject().flags??{});
  delete flags[MODULE_ID].transformation;
  // Retorno tem prioridade: uma biblioteca visual ausente não pode prendê-lo.
  try {await endVisual(token,state);}catch(error){console.warn('Tagmar FX | visual da transformação',error);}
  const remaining=state.body?Object.fromEntries(Object.keys(state.body.resources).map(name=>[name,token.actor.system[name]?.value])):null;
  await changeTokenActor(token,()=>token.update({...structuredClone(state.original),flags},{recursive:false,diff:false}));
  if(state.body?.kind==='pair')await separatePair(token,state,remaining,reason);
  else if(remaining)await carryBodyResources(state.original.actorLink?game.actors.get(state.original.actorId):token.actor,state.body.resources,remaining,state.body);
  if(state.body?.returnPain&&applyReturnMarker){
    const item=await fromUuid(state.source);
    if(item)await markShapePain(token.actor,item,state.body.level,token.object,state.castId,state.body.whisper,applyReturnMarker,state.body.shapePain);
  }
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:token.actor,token}),
    whisper:token.hidden?game.users.filter(u=>u.isGM).map(u=>u.id):[],
    content:`<p><strong>${escape(token.name)}</strong> voltou à forma original: ${escape(reason)}. ${state.body?'As mudanças de EF, EH e Karma foram transportadas.':'A EF original foi preservada; dano excedente da forma não é transferido.'}</p>`});
  return true;
}

export async function checkTransformation(token){
  const state=transformationState(token);if(!state||!primary())return;
  if(state.body?.kind==='pair'&&token.parent.tokens.get(state.body.partner)?.actor?.uuid!==state.body.partnerActor)
    return returnTransformation(token,'parceiro ausente',state.id);
  const ef=physicalEnergy(token.actor),now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  if(state.body?.fromPotion&&ef!==null&&ef<=-16)return returnTransformation(token,'morte na forma assumida',state.id);
  if(state.body?.untilSleep&&(['sleep','unconscious','dead'].some(status=>token.actor.statuses.has(status))||ef!==null&&ef<-5))
    return returnTransformation(token,'sono ou perda de consciência',state.id);
  if((!state.body||state.body.shapeConcentration&&state.body.breakZero!==false)&&ef!==null&&ef<=0)return returnTransformation(token,'EF da forma chegou a zero',state.id);
  if(now!==null&&Number.isFinite(state.endsAt)&&now>=state.endsAt)return returnTransformation(token,'duração encerrada',state.id);
}

export async function requestReturn(token){
  const state=transformationState(token);if(!state)return;
  if(state.body?.ownerCanEnd===false&&!game.user.isGM)throw Error('Esta transformação precisa ser desfeita pela mestragem.');
  if(!token.actor?.isOwner)throw Error('Você precisa controlar esse personagem para encerrar a transformação.');
  if(!game.users.some(u=>u.active&&u.isGM))throw Error('É necessário um mestre conectado para voltar à forma original.');
  await ChatMessage.create({user:game.user.id,speaker:ChatMessage.getSpeaker({actor:token.actor,token}),
    whisper:game.users.filter(u=>u.isGM).map(u=>u.id),content:'<p>Solicitação de retorno à forma original.</p>',
    flags:{[MODULE_ID]:{returnForm:{sceneId:token.parent.id,tokenId:token.id,id:state.id,status:'pending'}}}});
}
export async function resolveReturn(message){
  if(!primary())return;
  const request=message.getFlag(MODULE_ID,'returnForm');if(request?.status!=='pending')return;
  const sender=game.users.get(message.author?.id??message.user?.id);
  const token=game.scenes.get(request.sceneId)?.tokens.get(request.tokenId);
  if(!sender||!token?.actor?.testUserPermission(sender,'OWNER'))throw Error('Solicitação de retorno sem permissão sobre o personagem.');
  if(transformationState(token)?.body?.ownerCanEnd===false&&!sender.isGM)throw Error('Esta transformação precisa ser desfeita pela mestragem.');
  await message.update({[`flags.${MODULE_ID}.returnForm.status`]:'done'});
  return returnTransformation(token,'retorno manual',request.id);
}

export function registerTransformations(enqueue,applyMarker){
  applyReturnMarker=applyMarker;
  const tracked=new Map();
  const check=token=>{
    if(!token?.uuid)return;
    if(transformationState(token))tracked.set(token.uuid,token);else tracked.delete(token.uuid);
    if(primary()&&transformationState(token))enqueue(()=>checkTransformation(token));
  };
  const scan=()=>{tracked.clear();for(const scene of game.scenes)for(const token of scene.tokens)check(token);};
  const tick=()=>{if(primary())for(const token of tracked.values())check(token);};
  Hooks.on('updateActor',actor=>{if(actor.isToken)check(actor.token);});
  Hooks.on('updateToken',check);Hooks.on('createToken',check);
  Hooks.on('createActiveEffect',effect=>{if(effect.parent?.isToken)check(effect.parent.token);});
  Hooks.on('deleteToken',token=>{
    tracked.delete(token.uuid);
    if(!primary())return;
    const s=transformationState(token);
    if(s?.body?.kind==='pair')enqueue(()=>releasePartner(token.parent.tokens.get(s.body.partner),s.castId));
    if(token.getFlag(MODULE_ID,partnerKey))tick();
  });
  Hooks.on('canvasReady',scan);Hooks.on('updateWorldTime',tick);
  Hooks.on('updateSetting',setting=>{if(setting.key?.startsWith('tagmar-calendario.'))tick();});
  const effectEnded=effect=>{
    const token=effect.parent?.token,state=transformationState(token);
    if(primary()&&state&&effect.getFlag(MODULE_ID,'spellTimer')?.transformationId===state.id)
      enqueue(()=>returnTransformation(token,'efeito encerrado',state.id));
  };
  Hooks.on('deleteActiveEffect',effectEnded);
  Hooks.on('updateActiveEffect',effect=>{if(effect.disabled)effectEnded(effect);});
  Hooks.on('createChatMessage',message=>{if(primary()&&message.getFlag(MODULE_ID,'returnForm'))enqueue(()=>resolveReturn(message));});
  scan();
}
