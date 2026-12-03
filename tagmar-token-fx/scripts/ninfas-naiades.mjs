import {MODULE_ID} from './core.mjs';
import {center} from './resistance-areas.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const field='waterSpiritSource';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const marker='naiad-source';
const coord=point=>Number.isFinite(point?.x)&&Number.isFinite(point?.y);
const markerOn=actor=>actor.effects.find(effect=>!effect.disabled&&timer(effect)?.markerKey===marker);

export function sourcePenalty(scene,anchor,token){
  const location=center(token);
  if(!anchor||anchor.sceneId!==scene.id||!coord(location))return null;
  return Math.floor(Math.hypot(location.x-anchor.x,location.y-anchor.y)*scene.grid.distance/scene.grid.size/25);
}

async function applySource(token,anchor,scene,item,id,whisper,applyMarker){
  const actor=token.actor,penalty=sourcePenalty(scene,anchor,token)??0,mark=markerOn(actor);
  if(mark&&-(timer(mark).adjustments?.skill??0)===penalty)return;
  await applyMarker(actor,item,{reviewedLevel:1,markerKey:marker,useKey:marker,effectName:'Náiade · fonte principal',
    effectCondition:'Enquanto a fonte estiver vinculada',combatModifier:-penalty,skillModifier:-penalty,
    effectNote:penalty?'−'+penalty+' colunas pela distância da fonte.':'A menos de 25 m da fonte.'
  },token.object,id,whisper);
}

export async function resolveWaterSpirit({item,c,scene,source,request,message,applyMarker}){
  if(c.waterSpirit==='breath'){
    await applyMarker(item.actor,item,{reviewedLevel:1,markerKey:'natural-aquatic-breath',useKey:'natural-aquatic-breath',
      effectName:'Respiração subaquática',effectCondition:'Característica natural da criatura',nonmagicalPower:true,
      effectNote:'Respira normalmente debaixo d’água.'
    },source.object,message.id,message.whisper);
    await message.update({[status]:'done',content:'<p>Respiração subaquática registrada na ficha.</p>'});
    return;
  }
  const origin=request.origin;
  if(!coord(origin)||!scene.dimensions.sceneRect.contains(origin.x,origin.y))throw Error('Posicione a fonte dentro da cena.');
  const anchor={sceneId:scene.id,x:origin.x,y:origin.y,item:item.uuid,tokenId:source.id,requestId:message.id};
  await item.actor.setFlag(MODULE_ID,field,anchor);
  await applySource(source,anchor,scene,item,message.id,message.whisper,applyMarker);
  await message.update({[status]:'done',content:'<p>Fonte registrada. A náiade perde uma coluna a cada 25 m de distância.</p>'});
}

async function breakOnAction(item,variant){
  if(!item?.actor||!['Magia','Combate','Tecnica_Combate'].includes(item.type)||
    item.name==='Ninfa Efeitos Especiais (COS)'&&variant==='invis')return;
  const actor=item.actor;
  const marks=actor.effects.filter(effect=>!effect.disabled&&timer(effect)?.useKey==='ninfa-invisibilidade');
  if(marks.length)await actor.deleteEmbeddedDocuments('ActiveEffect',marks.map(effect=>effect.id));
}

export async function endNymphInvisibility(message){
  const request=message.getFlag(MODULE_ID,'castRequest');
  if(request?.itemUuid)await breakOnAction(await fromUuid(request.itemUuid),request.variant);
}

export function registerWaterSpirits(enqueue,activeGM,applyMarker){
  Hooks.on('tagmar_itemRoll',item=>{
    if(activeGM()||item?.actor?.isOwner)void breakOnAction(item).catch(error=>console.warn(MODULE_ID,error));
  });
  Hooks.on('updateToken',(token,changes)=>{
    if(!activeGM()||!token.actor||!Object.hasOwn(changes,'x')&&!Object.hasOwn(changes,'y'))return;
    const anchor=token.actor.getFlag(MODULE_ID,field);
    if(anchor?.tokenId!==token.id)return;
    void enqueue(async()=>{
      const item=await fromUuid(anchor.item);
      if(item)await applySource(token,anchor,token.parent,item,anchor.requestId,[],applyMarker);
    });
  });
}
