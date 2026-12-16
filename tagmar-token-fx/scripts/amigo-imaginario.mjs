import {MODULE_ID,edgeDistance} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {beginSummon,dismissSummon,summonState,summonPosition} from './summoning.mjs';
import {checkDimensionalWards} from './dimensional-wards.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const root='flags.'+MODULE_ID;
const registry='dreamFriends';
const normalize=value=>String(value??'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value??''));
const day=()=>Math.floor((calendarNow(game)??game.time.worldTime)/86400);
const sleeping=actor=>['sleep','unconscious','dead'].some(status=>actor?.statuses?.has(status));
const ef=actor=>Number(actor?.system?.[actor.type==='NPC'?'ef_npc':'ef']?.value);
const dataOf=actor=>actor.getFlag(MODULE_ID,registry)??{};
const distance=(scene,a,b)=>Math.hypot(a.x-b.x,a.y-b.y)*scene.grid.distance/scene.grid.size;
const owned=(actor,sender)=>sender.isGM||actor?.testUserPermission(sender,'OWNER');

function typeMatch(actor,form,id){
  const name=normalize(actor?.name);
  const rank=normalize(form);
  const flagged=actor?.getFlag?.(MODULE_ID,'dreamFriendTemplate')===id;
  return actor?.type==='NPC'&&(flagged||name.startsWith('amigo imaginario')&&
    (rank==='menor'?/\bmenor\b/.test(name):name.match(/\btipo\s+([ivx]+)\b/)?.[0]===rank));
}

async function template(rank,tier,requested,sender){
  if(requested){
    const actor=game.actors.get(requested)??(/^(?:Actor|Scene|Compendium)\./.test(requested)?await fromUuid(requested):null);
    if(actor?.documentName!=='Actor'||!owned(actor,sender)&&!actor.testUserPermission(sender,'OBSERVER'))
      throw Error('Escolha uma ficha de personagem ou criatura acessível por ID ou UUID.');
    return actor;
  }
  for(const pack of game.packs.filter(pack=>pack.documentName==='Actor'&&pack.collection.startsWith(game.system.id+'.'))){
    const row=(await pack.getIndex()).find(entry=>typeMatch({...entry,type:entry.type??'NPC'},rank,tier));
    if(row)return pack.getDocument(row._id);
  }
  throw Error('Não há uma ficha-modelo identificada neste compêndio. Informe o UUID de Amigo Imaginário '+rank+'.');
}

function snapshot(actor){
  const raw=actor.toObject();
  for(const key of ['_id','folder','_stats','ownership','sort'])delete raw[key];
  if(raw.flags)delete raw.flags[MODULE_ID];
  raw.effects=(raw.effects??[]).filter(effect=>!effect.flags?.[MODULE_ID]?.spellTimer);
  if(raw.prototypeToken)delete raw.prototypeToken._id;
  return raw;
}

function matching(actor,name,tier){
  const found=Object.values(dataOf(actor)).filter(entry=>normalize(entry.name)===normalize(name)&&entry.tier===tier);
  if(found.length!==1)throw Error('Informe o nome de um Amigo Imaginário criado neste nível.');
  return found[0];
}

export async function resolveDreamFriend({item,c,record,scene,source,sender,request,message,karma,pay}){
  const actor=item.actor,tier=c.reviewedLevel,rule=c.dreamFriend,action=rule.kind;
  if(action==='create'){
    if(!karma)throw Error('Informe o Karma da criação.');
    const [name,personality='',uuid,...extra]=record.subject.split('|').map(text=>text.trim());
    if(!name||name.length>70||extra.length)throw Error('Informe um nome de até 70 caracteres, com personalidade e modelo opcionais separados por |.');
    if(Object.values(dataOf(actor)).some(entry=>normalize(entry.name)===normalize(name)))throw Error('Já existe um Amigo Imaginário com esse nome.');
    const form=await template(rule.form,tier,uuid||rule.model,sender),raw=snapshot(form),mo=Number(actor.system.dinheiro?.mo);
    const price=rule.charge?rule.gold:0;
    if(price&&!(mo>=price))throw Error('A criação exige '+price+' moeda(s) de ouro.');
    const id=foundry.utils.randomID(),row={id,name,personality,tier,form:raw};
    await message.update({[status]:'running'});
    await pay(actor,karma,{[root+'.'+registry+'.'+id]:row,...(price?{'system.dinheiro.mo':mo-price}:{})});
    await message.update({[status]:'done',content:'<p>'+esc(name)+' foi criado como Amigo Imaginário '+esc(rule.form)+'.</p><p>'+esc(personality)+'</p>'});
    return;
  }
  const entry=matching(actor,record.subject,tier);
  const existing=game.actors.filter(doc=>summonState(doc)?.casterUuid===actor.uuid&&summonState(doc)?.dreamFriend?.id);
  const current=existing.find(doc=>summonState(doc).dreamFriend.id===entry.id);
  if(action==='save'){
    if(!sender.isGM||!current||summonState(current).dreamFriend.mode!=='long')throw Error('A mestragem aprova a evolução de uma convocação longa ativa.');
    const active=summonState(current),doc=game.scenes.get(active.sceneId)?.tokens.get(active.tokenId)?.actor;
    if(!doc)throw Error('A ficha da convocação longa não está na cena.');
    await actor.setFlag(MODULE_ID,registry+'.'+entry.id,{...entry,form:snapshot(doc)});
    await message.update({[status]:'done',content:'<p>Evolução de '+esc(entry.name)+' salva.</p>'});
    return;
  }
  if(!karma)throw Error('Informe o Karma da convocação.');
  if(rule.sleep&&(sleeping(actor)||ef(actor)<-5))throw Error('O Sonhador precisa estar acordado e consciente.');
  if(current)throw Error('Este Amigo já está no Plano Material.');
  const uses=actor.getFlag(MODULE_ID,'dreamFriendLongDay')===day()?actor.getFlag(MODULE_ID,'dreamFriendLongUses')??1:0;
  if(action==='long'&&rule.uses&&uses>=rule.uses)throw Error('Limite de convocações longas atingido hoje.');
  const shortLimit=rule.aura?Math.max(0,Number(actor.system.atributos?.AUR)||0):rule.maximum||Infinity;
  if(action==='brief'&&existing.filter(doc=>summonState(doc).dreamFriend.mode==='brief').length>=shortLimit)
    throw Error('O limite de convocações breves é '+shortLimit+'.');
  const origin=request.origin;
  if(!Number.isFinite(origin?.x)||!Number.isFinite(origin?.y))throw Error('Posicione o Amigo na cena.');
  const meters=rule.distance===1?edgeDistance(scene,source,origin,{point:true}):distance(scene,center(source),origin);
  if(rule.limited&&meters>rule.distance+0.00001)throw Error('Posicione o Amigo a até '+rule.distance+' m.');
  checkDimensionalWards(scene,center(source),{origin},'summon');
  const form=structuredClone(entry.form),proto=form.prototypeToken??{};
  const width=Number(proto.width)||1,height=Number(proto.height)||1;
  summonPosition(scene,origin,width,height);
  const pool=form.type==='NPC'?'eh_npc':'eh';
  const prepared={uuid:item.uuid,name:entry.name,prototypeToken:{toObject:()=>({...proto,width,height})},
    toObject:()=>({...form,name:entry.name,system:{...form.system,
      [pool]:{...form.system[pool],value:form.system[pool]?.max??form.system[pool]?.value}}})};
  await message.update({[status]:'running'});
  const result=await beginSummon(item,{...c,permanentSummon:!rule.timed,editedSummon:true,
    dreamFriendState:{id:entry.id,mode:action,sleep:rule.sleep,empty:rule.empty,leash:rule.leashed?rule.leash:0}},request,message,sender,{generatedForm:prepared,generatedKind:'dream'});
  try{await pay(actor,karma,action==='long'?{[root+'.dreamFriendLongDay']:day(),[root+'.dreamFriendLongUses']:uses+1}:{});}
  catch(error){
    await dismissSummon(result.actor,'a evocação não pôde ser paga',message.whisper);
    await message.update({[status]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
    return;
  }
  await message.update({[status]:'done',content:'<p>'+esc(entry.name)+' foi convocado '+(rule.timed?'com a duração definida no FX.':'sem prazo fixo.')+'</p>'});
}

export function registerDreamFriends(enqueue,activeGM){
  const check=()=>{
    if(!activeGM())return;
    void enqueue(async()=>{
      for(const actor of game.actors.filter(doc=>summonState(doc)?.dreamFriend?.id)){
        const state=summonState(actor),scene=game.scenes.get(state.sceneId);
        const source=scene?.tokens.get(state.sourceId),token=scene?.tokens.get(state.tokenId);
        const f=state.dreamFriend,limit=f.leash??100;
        if(!source?.actor||!token?.actor||f.sleep!==false&&(sleeping(source.actor)||ef(source.actor)<-5)||
          f.empty!==false&&Number(token.actor.system[token.actor.type==='NPC'?'eh_npc':'eh']?.value)<=0||
          limit>0&&(limit===1?edgeDistance(scene,source,token):distance(scene,center(source),center(token)))>limit+0.00001)
          await dismissSummon(actor,'o vínculo com o Plano Material se encerrou');
      }
    });
  };
  Hooks.on('updateToken',check);Hooks.on('deleteToken',check);
  Hooks.on('updateActor',check);Hooks.on('createActiveEffect',check);Hooks.on('updateActiveEffect',check);
}
