import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const lifeFlag='spiritFamiliar';
const ownerFlag='activeFamiliar';
const borrowedFlag='familiarProxySpell';
const WEEK=7*86400;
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

function spellSelection(owner,item,text,count){
  const words=String(text??'').split('|').map(fold).filter(Boolean);
  if(words.length===1&&words[0]==='nenhuma')return [];
  if(words.length>count||new Set(words).size!==words.length)throw Error('Escolha até '+count+' magias diferentes.');
  return words.map(word=>{
    const match=owner.items.filter(candidate=>candidate.type==='Magia'&&candidate.id!==item.id&&
      candidate.system.nivel>0&&(fold(candidate.name)===word||fold(candidate.uuid)===word));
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
  const spec=String(record?.subject??'').trim().split('|').map(field=>field.trim());
  const [formUuid,centimeters]=spec,size=Number(centimeters?.replace(',','.'));
  if(spec.length!==2||!Number.isFinite(size)||size<10||size>40)
    throw Error('Informe o UUID da ficha do animal e seu tamanho de 10 a 40 cm, separados por |.');
  const form=await fromUuid(formUuid);
  if(form?.documentName!=='Actor'||form.type!=='NPC'||!form.testUserPermission(sender,'OBSERVER')||
    form.flags?.tagmarSync?.categoryCode&&!['AD','AG'].includes(form.flags.tagmarSync.categoryCode))
    throw Error('Selecione uma ficha de animal que você possa consultar.');
  const choices=spellSelection(owner,item,record?.trigger,c.familiar.slots);
  const old=owner.getFlag(MODULE_ID,ownerFlag);
  const id=message.id,state={id,owner:owner.uuid,source:source.id,spell:item.uuid,sceneId:scene.id,ends:stamp()+WEEK,whisper:message.whisper,level:c.reviewedLevel};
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
        ef_npc:{value:1,max:1},eh_npc:{value:hp,max:hp},altura:size/100,
        d_passiva:form.system.d_passiva,d_ativa:form.system.d_ativa,vb:form.system.vb},
      items:choices.map(familiarItem)},{renderSheet:false});
    const grid=scene.grid.size;
    [token]=await scene.createEmbeddedDocuments('Token',[{...proto,name,actorId:familiar.id,actorLink:true,
      x:source.x+(source.width-sizeX)*grid/2,y:source.y+(source.height-sizeY)*grid/2,elevation:source.elevation,
      disposition:source.disposition,hidden:source.hidden}]);
    await applyMarker(owner,item,{...c,effectName:item.name+' · '+form.name,markerKey:id,
      effectNote:'Vínculo telepático. Distância máxima de 1 m. '+choices.length+' magia(s) vinculada(s).'},
      source.object,id,message.whisper);
    marker=owner.effects.find(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.markerKey===id);
    if(!marker)throw Error('O vínculo do familiar não pôde ser aplicado.');
    await pay(owner,karma,{['flags.'+MODULE_ID+'.'+ownerFlag]:{...state,actorId:familiar.id,tokenId:token.id}});
  }catch(error){
    if(token)await token.delete();
    if(familiar)await familiar.delete();
    if(marker)await marker.delete();
    throw error;
  }
  if(old)await removeFamiliar(owner,old);
  await message.update({[status]:'done',content:'<p>'+esc(name)+' · 1 EF e '+hp+' EH. '+choices.length+
    ' magia(s) disponíveis por sete dias. As evocações usam o Karma e a ficha do místico.</p>'});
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
    scene?.id!==canvas.scene?.id||distance(scene,scene.tokens.get(active.source),scene.tokens.get(active.tokenId))>1.00001)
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
        if(!marker||marker.disabled||state.ends<=stamp()||destroyed||distance(scene,source,scene?.tokens.get(state.tokenId))>1.00001){
          await removeFamiliar(owner,state);
          if(destroyed){
            const item=await fromUuid(state.spell);
            if(item)await applyMarker(owner,item,{effectName:'Familiar · Atordoamento',reviewedLevel:state.level,duration:1,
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
