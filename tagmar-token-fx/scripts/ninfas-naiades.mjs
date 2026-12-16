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
  return Math.floor(Math.hypot(location.x-anchor.x,location.y-anchor.y)*scene.grid.distance/scene.grid.size/(anchor.step??25))*(anchor.penalty??1);
}

async function applySource(token,anchor,scene,item,id,whisper,applyMarker){
  const actor=token.actor,penalty=sourcePenalty(scene,anchor,token)??0,mark=markerOn(actor);
  if(mark&&-(timer(mark).adjustments?.skill??0)===penalty&&timer(mark).condition===(anchor.condition??'Enquanto a fonte estiver vinculada'))return;
  await applyMarker(actor,item,{reviewedLevel:1,markerKey:marker,useKey:marker,effectName:'Náiade · fonte principal',
    effectCondition:anchor.condition??'Enquanto a fonte estiver vinculada',combatModifier:-penalty,skillModifier:-penalty,
    effectNote:penalty?'−'+penalty+' colunas pela distância da fonte.':anchor.penalty===0?'Sem penalidade de distância.':'A menos de '+(anchor.step??25)+' m da fonte.'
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
  const anchor={sceneId:scene.id,x:origin.x,y:origin.y,item:item.uuid,tokenId:source.id,requestId:message.id,...(c.waterFx?{...c.waterFx,condition:c.effectCondition}:{})};
  await item.actor.setFlag(MODULE_ID,field,anchor);
  await applySource(source,anchor,scene,item,message.id,message.whisper,applyMarker);
  await message.update({[status]:'done',content:'<p>Fonte registrada. ' + (c.waterFx?'Penalidade de '+anchor.penalty+' por faixa de '+anchor.step+' m.':'A náiade perde uma coluna a cada 25 m de distância.') + '</p>'});
}

const veilOf=effect=>!effect.disabled&&!timer(effect)?.expired&&timer(effect)?.sightFx?.veilId?timer(effect).sightFx:null;
async function revealGroup(fx){
  const scene=game.scenes.get(fx.veilScene);
  if(!scene)return;
  const actors=new Set(scene.tokens.map(t=>t.actor).filter(Boolean));
  for(const actor of actors){
    const ids=actor.effects.filter(e=>veilOf(e)?.veilId===fx.veilId).map(e=>e.id);
    if(ids.length&&actor.isOwner)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
  }
}

async function checkVeilDistance(token){
  const scene=token.parent;
  for(const target of scene.tokens){
    for(const e of target.actor?.effects??[]){
      const f=veilOf(e);
      if(!f?.veilGroup||!f.groupLimit||f.veilScene!==scene.id||target.id!==f.veilTarget||
        token.id!==f.veilSource&&token.id!==target.id)continue;
      const source=scene.tokens.get(f.veilSource);
      if(!source)continue;
      const a=center(source),b=center(target);
      if(a&&b&&Math.hypot(a.x-b.x,a.y-b.y)*scene.grid.distance>=f.groupLimit*scene.grid.size)
        await revealGroup(f);
    }
  }
}

async function breakOnAction(item,variant,castId){
  if(!item?.actor||!['Magia','Combate','Tecnica_Combate'].includes(item.type)||
    item.name==='Ninfa Efeitos Especiais (COS)'&&variant==='invis')return;
  const actor=item.actor;
  const key={Combate:'breakStrike',Magia:'breakSpell',Tecnica_Combate:'breakTechnique'}[item.type];
  for(const e of [...actor.effects]){
    const f=veilOf(e);
    if(!f?.[key]||f.veilId===castId||item.type==='Magia'&&timer(e).source===item.uuid)continue;
    if(f.breakGroup&&f.veilGroup){
      if(game.users.activeGM&&game.users.activeGM.id!==game.user.id)await e.delete({tagmarRevealVeil:true});
      else await revealGroup(f);
    }
    else await e.delete();
  }
  const marks=actor.effects.filter(effect=>!effect.disabled&&timer(effect)?.useKey==='ninfa-invisibilidade');
  if(marks.length)await actor.deleteEmbeddedDocuments('ActiveEffect',marks.map(effect=>effect.id));
}

export async function endNymphInvisibility(message){
  const request=message.getFlag(MODULE_ID,'castRequest');
  if(request?.itemUuid)await breakOnAction(await fromUuid(request.itemUuid),request.variant,message.id);
}

export function registerWaterSpirits(enqueue,activeGM,applyMarker){
  Hooks.on('deleteActiveEffect',(effect,options)=>{
    if(!activeGM()||!options?.tagmarRevealVeil)return;
    const veil=veilOf(effect);
    if(veil?.breakGroup&&veil.veilGroup)void enqueue(()=>revealGroup(veil));
  });
  Hooks.on('tagmar_itemRoll',item=>{
    if(activeGM())void enqueue(()=>breakOnAction(item));
    else if(item?.actor?.isOwner)void breakOnAction(item).catch(error=>console.warn(MODULE_ID,error));
  });
  Hooks.on('updateToken',(token,changes)=>{
    if(!activeGM()||!token.actor||!Object.hasOwn(changes,'x')&&!Object.hasOwn(changes,'y'))return;
    void enqueue(()=>checkVeilDistance(token));
    const anchor=token.actor.getFlag(MODULE_ID,field);
    if(anchor?.tokenId!==token.id)return;
    void enqueue(async()=>{
      const item=await fromUuid(anchor.item);
      if(item&&(!anchor.step||markerOn(token.actor)))await applySource(token,anchor,token.parent,item,anchor.requestId,[],applyMarker);
    });
  });
}
