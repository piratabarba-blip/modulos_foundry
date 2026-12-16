import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID,edgeDistance} from './core.mjs';
import {secondsFor} from './cast-rules.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const root='flags.'+MODULE_ID+'.spellTimer';
const escape=value=>foundry.utils.escapeHTML(String(value));
const active=(effect,state)=>!effect.disabled&&!effect.isSuppressed&&state&&!state.expired;

function sameCombat(source){
  return game.combats.some(combat=>combat.started&&combat.scene?.id===source.parent.id);
}

function withinRange(source,target,settings){
  const range=settings.edited?settings.range:10;
  if(range==null)return true;
  if(range===1||range===1.5)return edgeDistance(source.parent,source,target)<=range+0.00001;
  const a=center(source),b=center(target);
  const scale=source.parent.grid.size/source.parent.grid.distance;
  return Boolean(a&&b&&a.x!==undefined&&Math.hypot(a.x-b.x,a.y-b.y)<=range*scale+0.001);
}

async function affect(item,token,aura,endsAt,clock,applyMarker){
  await applyMarker(token.actor,item,{
    reviewedLevel:aura.level,effectName:'Esplendor '+aura.level+' · fascínio',
    effectNote:aura.note,useKey:'esplendor-fascinio:'+aura.id,
    socialGlowLink:aura.id
  },token.object,aura.id,aura.whisper,{clock,endsAt});
}

export async function startEsplendor({item,c,source,scene,targetIds,message,karmaCost,pay,applyMarker}){
  const settings=c.socialGlow,interval=settings.interval??60;
  if(!karmaCost)throw Error('Confira o Karma de Esplendor.');
  if(!settings.edited&&sameCombat(source))throw Error('Esplendor deve ser evocado fora de combate.');
  const targets=targetIds.map(id=>scene.tokens.get(id));
  if(targets.some(token=>!token?.actor||token.actor.uuid===source.actor.uuid||!withinRange(source,token,settings)))
    throw Error('Confira o alcance e os alvos de Esplendor.');
  if(new Set(targets.map(token=>token.actor.uuid)).size!==targets.length)
    throw Error('Marque somente um token por ficha.');
  const calendar=calendarNow(game),clock=calendar===null?'world':'tagmar';
  const now=calendar??game.time.worldTime,endsAt=now+(settings.edited?secondsFor(c):settings.seconds);
  const aura={id:message.id,sceneId:scene.id,sourceId:source.id,level:c.reviewedLevel,
    ...settings,note:c.effectNote,force:settings.force??karmaCost.force,whisper:message.whisper,pending:[],next:now+interval};
  const status='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[status]:'running'});
  try{
    await pay(item.actor,karmaCost);
    for(const token of targets){
      const result=settings.roll===false?{success:false}:await spellResistance(token.actor,aura.force,'Magía',{whisper:aura.whisper,token:token});
      if(typeof result?.success!=='boolean')throw Error('A RM de Esplendor não retornou resultado.');
      if(result.success)aura.pending.push(token.id);
      else await affect(item,token,aura,endsAt,clock,applyMarker);
    }
    await applyMarker(item.actor,item,{...c,effectName:'Esplendor '+aura.level+' · aura',
      useKey:'esplendor-aura:'+aura.id,socialGlow:aura},source.object,message.id,aura.whisper,{clock,endsAt});
    await message.update({[status]:'done',content:'<p>Esplendor · '+(targets.length-aura.pending.length)+
      ' alvo(s) afetado(s) · '+aura.pending.length+' resistiram.'+(interval&&aura.pending.length?' Nova RM a cada '+interval+' s.':'')+'</p>'});
  }catch(error){await message.update({[status]:'interrupted'});throw error;}
}

export async function finishEsplendor(effect,state){
  const aura=state.socialGlow,scene=game.scenes.get(aura.sceneId);
  const actors=new Set(scene?.tokens.map(token=>token.actor).filter(Boolean)??[]);
  for(const actor of actors){
    const ids=actor.effects.filter(effect=>timer(effect)?.socialGlowLink===aura.id).map(effect=>effect.id);
    if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
  }
}

export async function advanceEsplendor(effect,state,now,applyMarker){
  if(!active(effect,state)||!Number.isFinite(now))return;
  const aura=state.socialGlow,scene=game.scenes.get(aura.sceneId),source=scene?.tokens.get(aura.sourceId);
  if(!source||!aura.edited&&sameCombat(source)){await effect.delete();return;}
  const interval=aura.interval??60;
  if(!interval||now>=state.endsAt||now<aura.next||!aura.pending.length)return;
  const item=await fromUuid(state.source);
  if(!item){await effect.delete();return;}
  const pending=[...aura.pending];
  // Um salto de calendário não deve abrir milhares de diálogos de RM.
  const first=aura.edited?aura.next+Math.floor((now-aura.next)/interval)*interval:aura.next;
  for(let next=first;next<=now;next+=interval){
    await effect.update({[root+'.socialGlow.next']:next+interval});
    for(const id of [...pending]){
      const token=scene.tokens.get(id);
      if(!token?.actor||!withinRange(source,token,aura))continue;
      const result=await spellResistance(token.actor,aura.force,'Magía',{whisper:aura.whisper,token:token});
      if(result?.success!==false)continue;
      await affect(item,token,aura,state.endsAt,state.clock,applyMarker);
      pending.splice(pending.indexOf(id),1);
      await effect.update({[root+'.socialGlow.pending']:pending});
    }
    if(!pending.length)break;
  }
}

export async function endEsplendorForAttack(actor,reason='endAttack'){
  const ids=actor.effects.filter(effect=>active(effect,timer(effect))&&timer(effect).socialGlow&&timer(effect).socialGlow[reason]!==false).map(effect=>effect.id);
  if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
}

export function registerEsplendor(enqueue,primaryGM){
  const clean=effect=>{
    const state=timer(effect);
    if(primaryGM()?.id===game.user.id&&state?.socialGlow)enqueue(()=>finishEsplendor(effect,state));
  };
  Hooks.on('deleteActiveEffect',clean);
  Hooks.on('updateActiveEffect',effect=>{if(effect.disabled)clean(effect);});
  Hooks.on('combatStart',combat=>{
    if(primaryGM()?.id!==game.user.id)return;
    const actors=new Set(combat.scene?.tokens.map(token=>token.actor).filter(Boolean)??[]);
    for(const actor of actors)enqueue(()=>endEsplendorForAttack(actor,'endCombat'));
  });
}
