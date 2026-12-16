import {MODULE_ID,edgeDistance} from './core.mjs';
import {calendarNow} from './timers.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const lifeFlag='spiritFamiliar';
const ownerFlag='activeFamiliar';
const borrowedFlag='familiarProxySpell';
export function familiarWard(actor){
  const state=actor?.getFlag(MODULE_ID,lifeFlag);
  return !!state&&state.ward!==false;
}
const stamp=()=>calendarNow(game)??game.time.worldTime;
const esc=value=>foundry.utils.escapeHTML(String(value));
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();


const owners=()=>new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
export const isSpiritFamiliar=actor=>Boolean(actor?.getFlag(MODULE_ID,lifeFlag));

function distance(scene,first,second){
  if(!scene||!first||!second)return Infinity;
  const size=scene.grid.size,unit=scene.grid.distance;
  return Math.hypot(
    (first.x+(first.width??1)*size/2-second.x-(second.width??1)*size/2)*unit/size,
    (first.y+(first.height??1)*size/2-second.y-(second.height??1)*size/2)*unit/size,
    (first.elevation??0)-(second.elevation??0)
  );
}

function disconnected(scene,source,token,state){
  if(!scene||!source||!token)return true;
  if(state.leashed===false)return false;
  const limit=state.leash??1;
  const gap=limit===1?edgeDistance(scene,source,token,{elevation:true}):distance(scene,source,token);
  return gap>limit+0.00001;
}

function spellSelection(owner,item,text,count){
  const words=String(text??'').split('|').map(fold).filter(Boolean);
  if(words.length===1&&words[0]==='nenhuma')return [];
  if(words.length>count||new Set(words).size!==words.length)throw Error('Escolha até '+count+' magias diferentes.');
  return words.map(word=>{
    const match=owner.items.filter(candidate=>candidate.type==='Magia'&&candidate.id!==item.id&&
      candidate.system.nivel>0&&(fold(candidate.name)===word||fold(candidate.uuid)===word||fold(candidate.id)===word));
    if(match.length!==1)throw Error('Informe o nome exato ou o UUID de cada magia conhecida, separado por |.');
    return match[0];
  });
}

function familiarItem(item){
  const data=item.toObject();
  delete data._id;
  delete data._stats;
  data.effects=[];
  data.flags={...data.flags,[MODULE_ID]:{[borrowedFlag]:item.uuid}};
  return data;
}

export async function evokeFamiliar({item,c,scene,source,record,message,sender,karma,pay,applyMarker}){
  const owner=item.actor;
  if(!karma||isSpiritFamiliar(owner))throw Error('O familiar só pode ser evocado pelo místico original.');
  const f=c.familiar;
  const [key,cm]=String(record?.subject||f.model||'').split('|').map(x=>x.trim());
  const size=cm?Number(cm.replace(',','.')):f.size??20;
  if(!Number.isFinite(size)||size<=0)throw Error('Informe uma altura positiva em cm.');
  const named=game.actors.filter(a=>fold(a.name)===fold(key)&&a.testUserPermission(sender,'OBSERVER'));
  const form=game.actors.get(key)??(named.length===1?named[0]:/^(Actor|Scene|Compendium)\./.test(key)?await fromUuid(key):null);
  if(form?.documentName!=='Actor'||!form.testUserPermission(sender,'OBSERVER'))
    throw Error('Escolha uma ficha de aparência acessível por ID, UUID ou nome único.');
  const choices=spellSelection(owner,item,f.slots?(f.spells||record?.trigger):'',f.slots);
  if(new Set(choices.map(x=>x.id)).size!==choices.length)throw Error('Selecione cada magia apenas uma vez.');
  const old=owner.getFlag(MODULE_ID,ownerFlag);
  const id=message.id,state={id,owner:owner.uuid,source:source.id,spell:item.uuid,sceneId:scene.id,ward:f.ward!==false,leashed:f.leashed!==false,leash:f.leash??1,stun:f.stun??1,whisper:message.whisper,level:c.reviewedLevel};
  const ownership={default:0,[sender.id]:CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER};
  for(const user of game.users)if(!user.isGM&&owner.testUserPermission(user,'OWNER'))ownership[user.id]=CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
  const img=form.img,texture=form.prototypeToken.texture?.src??img,name='Familiar · '+form.name;
  const [sizeX,sizeY]=[0.5,0.5];
  const proto={width:sizeX,height:sizeY,texture:{src:texture}};
  const hp=c.familiar.eh;
  let familiar,token,marker;
  await message.update({[status]:'running'});
  try{
    familiar=await Actor.create({name,img,type:'NPC',ownership,flags:{[MODULE_ID]:{[lifeFlag]:state}},
      prototypeToken:proto,system:{estagio:owner.system.estagio,atributos:form.system.atributos,
        ef_npc:{value:f.ef??1,max:f.ef??1},eh_npc:{value:hp,max:hp},altura:size/100,
        d_passiva:form.system.d_passiva,d_ativa:form.system.d_ativa,vb:form.system.vb},
      items:choices.map(familiarItem)},{renderSheet:false});
    const grid=scene.grid.size;
    [token]=await scene.createEmbeddedDocuments('Token',[{...proto,name,actorId:familiar.id,actorLink:true,
      x:source.x+(source.width-sizeX)*grid/2,y:source.y+(source.height-sizeY)*grid/2,elevation:source.elevation,
      disposition:source.disposition,hidden:source.hidden}]);
    await applyMarker(owner,item,{...c,effectName:item.name+' · '+form.name,markerKey:id,
      effectNote:'Vínculo telepático. '+(state.leashed?'Distância máxima de '+state.leash+' m. ':'')+choices.length+' magia(s) vinculada(s).'},
      source.object,id,message.whisper);
    marker=owner.effects.find(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.markerKey===id);
    if(!marker)throw Error('O vínculo do familiar não pôde ser aplicado.');
    state.ends=marker.getFlag(MODULE_ID,'spellTimer').endsAt;
    if(!Number.isFinite(state.ends))throw Error('Confira o prazo do familiar.');
    await pay(owner,karma,{['flags.'+MODULE_ID+'.'+ownerFlag]:{...state,actorId:familiar.id,tokenId:token.id}});
  }catch(error){
    if(token)await token.delete();
    if(familiar)await familiar.delete();
    if(marker)await marker.delete();
    throw error;
  }
  if(old)await removeFamiliar(owner,old);
  await message.update({[status]:'done',content:'<p>'+esc(name)+' · '+(f.ef??1)+' EF e '+hp+' EH. '+choices.length+
    ' magia(s) disponíveis durante o vínculo. As evocações usam o Karma e a ficha do místico.</p>'});
}

export async function proxyFamiliarSpell(item,options){
  const uuid=item.getFlag(MODULE_ID,borrowedFlag);
  if(!uuid)return false;
  const actor=item.actor,life=actor?.getFlag(MODULE_ID,lifeFlag);
  const owner=life&&await fromUuid(life.owner);
  const active=owner?.getFlag(MODULE_ID,ownerFlag);
  const original=await fromUuid(uuid);
  const scene=game.scenes.get(active?.sceneId);
  if(!item.isOwner||!owner?.isOwner||!original||original.actor?.uuid!==owner.uuid||original.type!=='Magia'||
    life?.id!==active?.id||actor.id!==active?.actorId||active.ends<=stamp()||actor.system.ef_npc.value<=0||
    scene?.id!==canvas.scene?.id||disconnected(scene,scene.tokens.get(active.source),scene.tokens.get(active.tokenId),active))
    throw Error('A magia do familiar está indisponível. Confira o vínculo e a distância do místico.');
  await original.rollTagmarItem(options);
  return true;
}

async function removeFamiliar(owner,state){
  const scene=game.scenes.get(state.sceneId);
  const token=scene?.tokens.get(state.tokenId),familiar=game.actors.get(state.actorId);
  if(token?.actorId===state.actorId)await token.delete();
  if(familiar?.getFlag(MODULE_ID,lifeFlag)?.id===state.id)await familiar.delete();
  const marker=owner.effects.find(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.markerKey===state.id);
  if(marker)await marker.delete();
  if(owner.getFlag(MODULE_ID,ownerFlag)?.id===state.id)await owner.unsetFlag(MODULE_ID,ownerFlag);
}

export function registerFamiliar(enqueue,isGM,applyMarker){
  const tick=doc=>{
    if(!isGM())return;
    const possible=owners();
    const relevant=[...possible.values()].filter(actor=>{
      const state=actor.getFlag(MODULE_ID,ownerFlag);
      return state&&(!doc||state.sceneId===doc.parent?.id&&(state.source===doc.id||state.tokenId===doc.id));
    });
    if(!relevant.length)return;
    void enqueue(async()=>{
      for(const owner of relevant){
        const state=owner.getFlag(MODULE_ID,ownerFlag);if(!state)continue;
        const scene=game.scenes.get(state.sceneId),source=scene?.tokens.get(state.source),familiar=game.actors.get(state.actorId);
        const marker=owner.effects.find(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.markerKey===state.id);
        const destroyed=familiar?.system.ef_npc.value<=0;
        if(!marker||marker.disabled||state.ends<=stamp()||destroyed||disconnected(scene,source,scene?.tokens.get(state.tokenId),state)){
          await removeFamiliar(owner,state);
          if(destroyed&&state.stun!==0){
            const item=await fromUuid(state.spell);
            if(item)await applyMarker(owner,item,{effectName:'Familiar · Atordoamento',reviewedLevel:state.level,duration:state.stun??1,
              unit:'rounds',conditionStatus:'stunned',blocksSpells:true,blocksTraining:true,blocksWeaponAttacks:true,
              markerKey:state.id+'-stun',effectNote:'O familiar foi destruído.'},source?.object,state.id,state.whisper);
          }
        }
      }
    });
  };
  for(const event of ['updateWorldTime','canvasReady'])Hooks.on(event,()=>tick());
  Hooks.on('updateToken',(doc,changes)=>{if(['x','y','elevation'].some(key=>Object.hasOwn(changes,key)))tick(doc);});
  Hooks.on('deleteToken',doc=>tick(doc));
  Hooks.on('updateActor',actor=>{if(isSpiritFamiliar(actor))tick();});
  Hooks.on('deleteActiveEffect',effect=>{if(effect.parent?.getFlag?.(MODULE_ID,ownerFlag))tick();});
}
