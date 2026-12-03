import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {summonPosition} from './summoning.mjs';

const path='flags.'+MODULE_ID+'.',status=path+'castRequest.status';
const ownerFlag='guideServantBond',servantFlag='guideServant',proxyFlag='guideServantSpell',ritualGrant='guideServantRitual';
const tranceFlag='guideServantTrance',sacrificeFlag='guideServantOffering';
const statNames=['INT','AUR','CAR','FOR','FIS','AGI','PER'];
const round=15,day=86400;
const now=()=>calendarNow(game)??game.time.worldTime;
const today=()=>Math.floor(now()/day);
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const activeTrance=actor=>actor?.effects.find(effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired&&timer(effect)?.guideTrance);
const attrKey=(actor,key)=>key+(actor.type==='NPC'?'_npc':'');
const ef=actor=>actor?Number(actor.system[attrKey(actor,'ef')]?.value):NaN;
const dead=actor=>!actor||actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||ef(actor)<=-16;
const awake=actor=>!dead(actor)&&!actor.statuses.has('sleep')&&!actor.statuses.has('unconscious');
const guideState=actor=>actor?.getFlag(MODULE_ID,servantFlag);
const tell=(message,text)=>message.update({[status]:'done',content:'<p>'+esc(text)+'</p>'});
const actorDocument=uuid=>typeof uuid==='string'?fromUuidSync(uuid):null;
const clockOf=mark=>timer(mark)?.clock==='world'?game.time.worldTime:calendarNow(game);
const ownerCharges=(state,key)=>state?.day===today()?Number(state[key])||0:0;

function physicalGap(a,b){
  if(!a||!b||a.parent!==b.parent)return Infinity;
  const p=center(a),q=center(b),ratio=a.parent.grid.distance/a.parent.grid.size;
  return p&&q?Math.hypot((p.x-q.x)*ratio,(p.y-q.y)*ratio,a.elevation-b.elevation):Infinity;
}
function remoteContext(actor){
  const anchor=guideState(actor),owner=anchor?actorDocument(anchor.owner):actor;
  const state=owner?.getFlag(MODULE_ID,ownerFlag),guide=state?game.actors.get(state.actor):null;
  const token=game.scenes.get(state?.guideScene)?.tokens.get(state?.token);
  const ownerToken=game.scenes.get(state?.ownerScene)?.tokens.get(state?.ownerToken);
  if(!state||!guide||guideState(guide)?.id!==state.id||anchor&&anchor.id!==state.id||token?.actor?.uuid!==guide.uuid)
    return null;
  return {owner,state,guide,token,ownerToken,separation:physicalGap(ownerToken,token)};
}
function assertGuide(ctx,needsLink=true){
  if(!ctx||dead(ctx.guide))throw Error('O místico precisa de um criado-guia vivo.');
  if(needsLink&&(!awake(ctx.owner)||!awake(ctx.guide)||ctx.separation>10000))
    throw Error('O elo requer ambos acordados e a até 10 km. A mesa deve representar os dois na mesma cena para medir a distância.');
  return ctx;
}
export function guideProxyContext(item){
  const spellId=item?.getFlag(MODULE_ID,proxyFlag);
  if(!spellId)return null;
  const ctx=assertGuide(remoteContext(item.actor));
  if(ctx.guide.uuid!==item.actor.uuid||!ctx.state.extension||ownerCharges(ctx.state,'uses')>=2)
    throw Error('A Extensão está indisponível ou já foi usada duas vezes hoje.');
  const original=ctx.owner.items.get(spellId);
  if(!original||original.type!=='Magia'||Number(original.system.nivel)<Number(item.system.nivel))
    throw Error('A magia de origem mudou. Prepare a Extensão novamente.');
  return {...ctx,original};
}
export async function commitGuideProxy(ctx,ownerChanges){
  const latest=assertGuide(remoteContext(ctx.guide));
  const used=ownerCharges(latest.state,'uses');
  if(used>=2||!latest.state.extension)throw Error('A Extensão já foi usada duas vezes hoje.');
  await latest.owner.update({...ownerChanges,[path+ownerFlag]:{...latest.state,day:today(),uses:used+1,
    rounds:ownerCharges(latest.state,'rounds'),call:ownerCharges(latest.state,'call'),dismiss:ownerCharges(latest.state,'dismiss')}});
  return latest.state;
}

function numberedAttributes(values){
  if(values.length!==7||values.slice().sort((a,b)=>a-b).join()!=='-1,0,0,1,1,1,2')
    throw Error('Distribua 2, 1, 1, 1, −1, 0 e 0 na ordem INT, AUR, CAR, FOR, FIS, AGI, PER.');
  return Object.fromEntries(statNames.map((name,index)=>[name,values[index]]));
}
const copyData=item=>{
  const copy=item.toObject();
  for(const field of ['_id','folder','_stats','ownership','sort'])delete copy[field];
  copy.effects=[];
  return copy;
};
async function training(name,type){
  const wanted=fold(name),packs=game.packs.filter(pack=>pack.documentName==='Item'&&pack.collection.startsWith(game.system.id+'.'));
  if(!wanted)throw Error('Informe o nome da habilidade ou técnica.');
  for(const pack of packs){
    const index=await pack.getIndex();
    const entry=index.find(row=>row.type===type&&fold(row.name)===wanted);
    if(!entry)continue;
    const document=await pack.getDocument(entry._id);
    const data=copyData(document);
    if(type==='Habilidade'&&(document.system.restrita===true||['sim','true','1'].includes(fold(document.system.restrita))||
      /restrita\s*:\s*(?:<\/[^>]+>\s*)?sim\b/iu.test(String(document.system.efeito??document.system.descricao??''))))
      throw Error('Selecione uma habilidade não restrita.');
    data.system.nivel=1;
    if(type==='Habilidade')data.system.total=1;
    return data;
  }
  throw Error('Não encontrei '+name+' no compêndio de habilidades e técnicas.');
}
function connectedState(ctx,change){
  return {...ctx.state,day:today(),uses:ownerCharges(ctx.state,'uses'),rounds:ownerCharges(ctx.state,'rounds'),
    call:ownerCharges(ctx.state,'call'),dismiss:ownerCharges(ctx.state,'dismiss'),...change};
}
async function conjureGuide({item,scene,source,targetIds,sender,record,message,karma,pay,applyMarker}){
  const owner=item.actor,prior=owner.getFlag(MODULE_ID,ownerFlag),due=owner.getFlag(MODULE_ID,sacrificeFlag);
  if(!karma||guideState(owner)||prior)throw Error('Só o místico original pode convocar um criado-guia, e apenas um por vez.');
  const corpse=scene.tokens.get(targetIds[0]),form=corpse?.actor;
  const mass=Number(String(form?.system.peso??'').replace(/\s*kg\b/iu,'').replace(',','.'));
  if(form?.type!=='NPC'||!dead(form)||!(mass>0&&mass<=20)||physicalGap(source,corpse)>9.001)
    throw Error('Marque uma carcaça de criatura de até 20 kg a até 9 m.');
  if(corpse.getFlag(MODULE_ID,'guideServantCorpse'))throw Error('Esse corpo já foi utilizado como criado-guia.');
  const [patron,movement,attributeText,skillText,technique,...extra]=String(record?.subject??'').split('|').map(value=>value.trim());
  const mode=fold(movement),skillNames=skillText?.split(',').map(name=>name.trim()).filter(Boolean)??[];
  const stats=numberedAttributes(String(attributeText??'').split(',').map(Number));
  if(!patron||!['solo','voo','nado'].includes(mode)||skillNames.length!==4||new Set(skillNames.map(fold)).size!==4||!technique||extra.length)
    throw Error('Informe patrono, locomoção, atributos, quatro habilidades não restritas e uma técnica.');
  const moves=await Promise.all([...skillNames.map(name=>training(name,'Habilidade')),training(technique,'Tecnica_Combate')]);
  const gold=Number(owner.system.dinheiro?.mo),price=2+(Number(due)||0);
  if(!Number.isFinite(gold)||gold<price)throw Error('São necessárias '+price+' moedas de ouro, incluindo a oferenda de reposição.');
  const grant=copyData(item);
  grant.flags={...grant.flags,[MODULE_ID]:{[ritualGrant]:item.uuid}};
  const attacks=form.items.filter(doc=>doc.type==='Combate'&&doc.system.tipo!=='MAG').map(copyData);
  const id=message.id,name='Criado-guia · '+form.name;
  const data={id,owner:owner.uuid,patron,mode,spell:item.uuid,sender:sender.id};
  const ownership={default:0,[sender.id]:CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER};
  for(const user of game.users)if(owner.testUserPermission(user,'OWNER')&&!user.isGM)ownership[user.id]=3;
  const physical=10+stats.FOR+stats.FIS,heroic=10+stats.FIS,vb=mode==='solo'?30:15;
  const proto={width:corpse.width,height:corpse.height,texture:foundry.utils.deepClone(corpse._source.texture)};
  let guide,token,mark;
  const wasHidden=corpse.hidden;
  try{
    guide=await Actor.create({name,type:'NPC',img:form.img,ownership,prototypeToken:proto,
      flags:{[MODULE_ID]:{[servantFlag]:data}},
      system:{estagio:1,atributos:stats,d_passiva:form.system.d_passiva,d_ativa:form.system.d_ativa,peso:mass,
        altura:form.system.altura,v_base:vb,vb,ef_npc:{value:physical,max:physical},eh_npc:{value:heroic,max:heroic},karma_npc:{value:0,max:0}},
      items:[...moves,...attacks,grant]
    },{renderSheet:false});
    [token]=await scene.createEmbeddedDocuments('Token',[{...proto,actorId:guide.id,actorLink:true,name,
      x:corpse.x,y:corpse.y,elevation:corpse.elevation,disposition:source.disposition,hidden:source.hidden}]);
    await applyMarker(owner,item,{reviewedLevel:1,markerKey:id,effectName:'Criado-guia · elo com '+form.name,
      effectCondition:'Enquanto o criado-guia viver',effectNote:'Elo de até 10 km se ambos estiverem acordados. O místico e o criado-guia acompanham a EF um do outro.'
    },source.object,message.id,message.whisper);
    mark=owner.effects.find(effect=>timer(effect)?.markerKey===id);
    await corpse.update({hidden:true,[path+'guideServantCorpse']:id});
    await pay(owner,karma,{'system.dinheiro.mo':gold-price,[path+ownerFlag]:{
      id,actor:guide.id,token:token.id,guideScene:scene.id,ownerScene:scene.id,ownerToken:source.id,
      marker:mark?.id,day:today(),rounds:0,uses:0,call:0,dismiss:0
    },[path+'-='+sacrificeFlag]:null});
  }catch(error){
    if(token)await token.delete();
    if(guide)await guide.delete();
    if(mark)await mark.delete();
    if(corpse.getFlag(MODULE_ID,'guideServantCorpse')===id)await corpse.update({hidden:wasHidden,[path+'-=guideServantCorpse']:null});
    throw error;
  }
  await tell(message,name+' criado com '+physical+' EF e '+heroic+' EH. VB em solo: '+vb+
    (mode==='solo'?'.':mode==='voo'?' m. VB em voo: 25 m.':' m. VB na água: 25 m.'));
}

async function moveGuide(ctx,dest,point){
  const token=ctx.token,{width,height}=token,x=summonPosition(dest,point,width,height);
  const scale=dest.grid.size/dest.grid.distance;
  const next={x:Math.round(x.x),y:Math.round(x.y),elevation:point.elevation??0};
  if(!Number.isFinite(scale)||scale<=0)throw Error('Confira a escala da cena de destino.');
  if(token.parent===dest){
    await token.update(next,{animate:false,tagmarFxForcedMovement:true});
    return {token:token.id,guideScene:dest.id};
  }
  const raw=token.toObject();
  delete raw._id;
  const [placed]=await dest.createEmbeddedDocuments('Token',[{...raw,...next}]);
  try{await token.delete();}
  catch(error){await placed.delete();throw error;}
  return {token:placed.id,guideScene:dest.id};
}
function nearOwner(ctx){
  if(!ctx.ownerToken)throw Error('A ficha do místico precisa de um token de referência.');
  const scene=ctx.ownerToken.parent,point=center(ctx.ownerToken),delta=scene.grid.size/scene.grid.distance;
  const positions=[[1,0],[-1,0],[0,1],[0,-1],[0,0]].map(([x,y])=>({
    x:point.x+x*delta,y:point.y+y*delta,elevation:ctx.ownerToken.elevation
  }));
  const safe=positions.find(position=>{
    try{summonPosition(scene,position,ctx.token.width,ctx.token.height);return true;}catch{return false;}
  });
  if(!safe)throw Error('Deixe uma posição livre a até 2 m do místico.');
  return {scene,point:safe};
}
function safePoint(record,sender){
  if(!sender.isGM)throw Error('Peça à mestragem para indicar o lugar seguro.');
  const [name,x,y,z=0,...extra]=String(record?.subject??'').split('|').map(value=>value.trim());
  const matches=game.scenes.filter(scene=>scene.id===name||fold(scene.name)===fold(name));
  if(matches.length!==1||extra.length||!x||!y||![x,y,z].map(Number).every(Number.isFinite))throw Error('Use cena | x | y | elevação opcional.');
  return {scene:matches[0],point:{x:Number(x),y:Number(y),elevation:Number(z)}};
}
async function growGuide(ctx,{item,c,record,message,karma,pay}){
  if(!karma||item.actor.uuid!==ctx.owner.uuid||ctx.separation>9.001)throw Error('O Fortalecimento requer o místico e o criado-guia a até 9 m.');
  const {owner,guide}=ctx,level=Number(guide.system.estagio)+1,gold=Number(owner.system.dinheiro?.mo);
  if(level>Number(owner.system.estagio)||!(gold>=2))throw Error('O Estágio do criado-guia está limitado ao do místico, e o ritual custa 2 M.O.');
  const [skillName,techName,attributeText='',...extra]=String(record?.subject??'').split('|').map(value=>value.trim());
  const added=attributeText.split(',').map(name=>name.trim().toUpperCase()).filter(Boolean);
  const max=level===20?2:[5,9,13,17].includes(level)?1:0,limit=level===20?3:2;
  if(extra.length||!skillName||!techName||added.length>max||new Set(added).size!==added.length||
    added.some(name=>!statNames.includes(name)||Number(guide.system.atributos[name])>=limit))
    throw Error('Informe uma habilidade, uma técnica e somente os aumentos de atributo permitidos neste Estágio.');
  const selections=[{name:skillName,type:'Habilidade'},{name:techName,type:'Tecnica_Combate'}],updateItems=[],createItems=[];
  for(const {name,type} of selections){
    const entry=guide.items.find(item=>item.type===type&&fold(item.name)===fold(name));
    if(entry)updateItems.push({_id:entry.id,'system.nivel':Number(entry.system.nivel)+1,
      ...(type==='Habilidade'?{'system.total':Number(entry.system.total||0)+1}:{})});
    else createItems.push(await training(name,type));
  }
  for(const weapon of guide.items.filter(doc=>doc.type==='Combate'))
    updateItems.push({_id:weapon.id,'system.bonus_magico':(Number(weapon.system.bonus_magico)||0)+1});
  const physical=Number(added.includes('FIS'))+Number(added.includes('FOR')),heroic=Number(added.includes('FIS'));
  const changes={'system.estagio':level,'system.eh_npc.max':guide.system.eh_npc.max+4+heroic,
    'system.eh_npc.value':guide.system.eh_npc.value+4+heroic,'system.ef_npc.max':guide.system.ef_npc.max+physical,
    'system.ef_npc.value':guide.system.ef_npc.value+physical,
    ...Object.fromEntries(added.map(attr=>['system.atributos.'+attr,Number(guide.system.atributos[attr])+1]))};
  await pay(owner,karma,{'system.dinheiro.mo':gold-2});
  await guide.update(changes);
  if(updateItems.length)await guide.updateEmbeddedDocuments('Item',updateItems);
  if(createItems.length)await guide.createEmbeddedDocuments('Item',createItems);
  const proxies=guide.items.filter(doc=>doc.getFlag(MODULE_ID,proxyFlag)).map(doc=>doc.id);
  if(proxies.length)await guide.deleteEmbeddedDocuments('Item',proxies);
  await tell(message,'O criado-guia alcançou o Estágio '+level+'. +4 EH, +1 coluna de ataque, uma habilidade e uma técnica evoluídas.');
}

async function extend(ctx,item,message){
  if(item.actor.uuid!==ctx.owner.uuid)throw Error('O místico prepara as magias que serão canalizadas.');
  const stage=Number(ctx.guide.system.estagio),spells=ctx.owner.items.filter(doc=>doc.type==='Magia'&&doc.id!==item.id&&Number(doc.system.nivel)>0&&
    !doc.getFlag(MODULE_ID,proxyFlag));
  const previous=ctx.guide.items.filter(doc=>doc.getFlag(MODULE_ID,proxyFlag));
  const data=spells.map(spell=>{
    const raw=copyData(spell);
    return {...raw,system:{...raw.system,nivel:Math.min(stage,Number(spell.system.nivel))},
      flags:{...raw.flags,[MODULE_ID]:{[proxyFlag]:spell.id}}};
  });
  const created=data.length?await ctx.guide.createEmbeddedDocuments('Item',data):[];
  try{await ctx.owner.setFlag(MODULE_ID,ownerFlag,connectedState(ctx,{extension:true}));}
  catch(error){
    if(created.length)await ctx.guide.deleteEmbeddedDocuments('Item',created.map(doc=>doc.id));
    throw error;
  }
  if(previous.length)await ctx.guide.deleteEmbeddedDocuments('Item',previous.map(doc=>doc.id));
  await tell(message,'Extensão disponível na ficha do criado-guia. Efeitos até o Estágio '+stage+' e duas evocações por dia usando o Karma do místico.');
}

async function startTrance(ctx,item,record,message,applyMarker){
  const rounds=Number(record?.subject),used=ownerCharges(ctx.state,'rounds');
  if(!Number.isSafeInteger(rounds)||rounds<1||rounds>20-used||activeTrance(ctx.owner))
    throw Error('Informe a quantidade de rodadas do transe. Restam '+(20-used)+' de 20 hoje.');
  const original=await fromUuid(guideState(ctx.guide).spell);
  await applyMarker(ctx.owner,original??item,{reviewedLevel:1,duration:rounds,unit:'rounds',
    effectName:'Criado-guia · transe',markerKey:message.id,conditionStatus:'stunned',
    blocksSpells:true,blocksTraining:true,blocksWeaponAttacks:true,blocksMovement:true,guideTrance:{day:today(),rounds,prior:used,started:now()},
    effectNote:'O místico permanece indefeso e usa os sentidos do criado-guia. Ataques atingem sua EF. Remova o efeito para voltar.'
  },ctx.ownerToken.object,message.id,message.whisper);
  const mark=ctx.owner.effects.find(effect=>timer(effect)?.markerKey===message.id);
  try{await ctx.owner.setFlag(MODULE_ID,ownerFlag,connectedState(ctx,{rounds:used+rounds}));}
  catch(error){
    if(mark)await mark.delete();
    throw error;
  }
  await tell(message,'Transe por '+rounds+' rodada(s). Selecione o token do criado-guia para usar sua visão e falar por ele.');
}

export function rollbackGuideProxy(actor,state,changes){
  return actor.update({...changes,[path+ownerFlag]:state});
}

export async function resolveGuideServant({item,c,scene,source,targetIds,sender,record,message,karma,pay,applyMarker}){
  const action=c.guideServant;
  if(action==='conjure')return conjureGuide({item,scene,source,targetIds,sender,record,message,karma,pay,applyMarker});
  const ctx=assertGuide(remoteContext(item.actor),!['call','grow'].includes(action));
  if(!ctx.owner.testUserPermission(sender,'OWNER')&&!sender.isGM)throw Error('Confira o acesso ao místico vinculado.');
  if(action==='grow')return growGuide(ctx,{item,c,record,message,karma,pay});
  if(action==='extend')return extend(ctx,item,message);
  if(action==='trance')return startTrance(ctx,item,record,message,applyMarker);
  if(action==='link'){
    const patron=guideState(ctx.guide).patron;
    await tell(message,ctx.owner.name+' · EF '+ef(ctx.owner)+' / '+ctx.guide.name+' · EF '+ef(ctx.guide)+
      '. Elo acordado. A mesa apresenta mensagens de '+patron+' quando couber.');
    return;
  }
  if(['call','dismiss','safe'].includes(action)){
    const mode=action==='call'?'call':'dismiss';
    if(ownerCharges(ctx.state,mode)>0)throw Error('Este poder do criado-guia já foi usado hoje.');
    const destination=action==='safe'?safePoint(record,sender):nearOwner(ctx);
    const link=await moveGuide(ctx,destination.scene,destination.point);
    await ctx.owner.setFlag(MODULE_ID,ownerFlag,connectedState(ctx,{...link,[mode]:1}));
    await tell(message,(mode==='call'?'Chamado':'Dispensa')+' · o criado-guia chegou a '+destination.scene.name+'.');
    return;
  }
  throw Error('Poder de criado-guia desconhecido.');
}

async function finishTrance(effect){
  const data=timer(effect)?.guideTrance,actor=effect.parent;
  if(!data||!actor||data.day!==today())return;
  const state=actor.getFlag(MODULE_ID,ownerFlag);
  if(!state)return;
  const spent=Math.min(data.rounds,Math.max(0,Math.ceil((now()-data.started)/round)));
  const used=ownerCharges(state,'rounds');
  if(used===data.prior+data.rounds&&spent<data.rounds)
    await actor.setFlag(MODULE_ID,ownerFlag,{...state,rounds:data.prior+spent});
}
export function registerGuideServants(enqueue,isGM){
  Hooks.on('preUpdateActor',(actor,changes)=>{
    const trance=activeTrance(actor);
    if(!trance||clockOf(trance)>=timer(trance).endsAt)return;
    const hero='system.'+attrKey(actor,'eh')+'.value',body='system.'+attrKey(actor,'ef')+'.value';
    const original=Number(actor.system[attrKey(actor,'eh')]?.value),incoming=changes[hero]??foundry.utils.getProperty(changes,hero);
    if(!Number.isFinite(original)||!Number.isFinite(incoming)||incoming>=original)return;
    const updated=Number(changes[body]??foundry.utils.getProperty(changes,body)??ef(actor))-(original-incoming);
    if(Object.hasOwn(changes,hero))changes[hero]=original;
    else foundry.utils.setProperty(changes,hero,original);
    if(Object.hasOwn(changes,body))changes[body]=updated;
    else foundry.utils.setProperty(changes,body,updated);
  });
  Hooks.on('deleteActiveEffect',effect=>{
    if(isGM()&&timer(effect)?.guideTrance)void enqueue(()=>finishTrance(effect));
  });
  Hooks.on('updateActor',actor=>{
    const state=guideState(actor);
    if(!isGM()||!state||!dead(actor))return;
    void enqueue(async()=>{
      const owner=await fromUuid(state.owner),link=owner?.getFlag(MODULE_ID,ownerFlag);
      if(link?.id!==state.id)return;
      const ownerMark=owner.effects.find(effect=>timer(effect)?.markerKey===state.id);
      await owner.update({[path+sacrificeFlag]:Math.max(1,Number(actor.system.estagio)||1)*10,[path+'-='+ownerFlag]:null});
      if(ownerMark)await ownerMark.delete();
      if(activeTrance(owner))await activeTrance(owner).delete();
    });
  });
}
