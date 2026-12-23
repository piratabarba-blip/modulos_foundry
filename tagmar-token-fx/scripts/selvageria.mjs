import {nilromOption} from './nilrom-effects.mjs';
import {MODULE_ID,edgeDistance} from './core.mjs';
import {secondsFor} from './cast-rules.mjs';
import {calendarNow} from './timers.mjs';
import {animalTrainingTargets} from './animal-bonds.mjs';

const flag='flags.'+MODULE_ID+'.spellTimer';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const esc=value=>foundry.utils.escapeHTML(String(value));
const clock=state=>state.clock==='world'?game.time.worldTime:calendarNow(game);
const controls=new Set(['undead','demon-service','demon-servitude']);
const healing=item=>item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode;
const readyEffect=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;

function governed(actor,source,token){
  const owner=source.actor.uuid,summon=actor.getFlag(MODULE_ID,'summon');
  if(summon?.casterUuid===owner&&summon.tokenId&&!summon.independent&&!summon.hostile&&
    token.disposition===source.disposition&&(!Number.isFinite(summon.endsAt)||clock(summon)<summon.endsAt))return true;
  return actor.effects.some(effect=>{
    const state=timer(effect);
    if(!state||!readyEffect(effect))return false;
    const now=clock(state);
    if(Number.isFinite(state.endsAt)&&now>=state.endsAt)return false;
    return state.animalBond?.owner===owner||state.controller===owner&&controls.has(state.controlKind);
  });
}

export function wildFrenzyTargets(scene,source,manual=[],config={}){
  const seen=new Set([source.actor.uuid]),origin=source.object?.center;
  const scale=scene.grid.size/scene.grid.distance;
  if(!origin||!Number.isFinite(scale)||scale<=0)throw Error('Confira a escala da cena.');
  const companions=new Set(animalTrainingTargets(source.actor).map(actor=>actor.uuid));
  const targets=config.self===false?[]:[source];
  for(const token of scene.tokens){
    const actor=token.actor,center=token.object?.center;
    const indicated=config.manual!==false&&manual.includes(token.id);
    if(!actor||!center||seen.has(actor.uuid))continue;
    if(!(config.editable&&indicated)&&(actor.type!=='NPC'||actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')))continue;
    if(config.editable){
      if(config.range!=null&&edgeDistance(scene,source,token)>config.range+0.001)continue;
    }else if(Math.hypot(center.x-origin.x,center.y-origin.y)>20*scale+0.001)continue;
    if(!indicated&&(config.companions===false||!companions.has(actor.uuid)&&!governed(actor,source,token)))continue;
    seen.add(actor.uuid);
    targets.push(token);
  }
  return targets;
}

function effectsInWorld(){
  const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const scene of game.scenes)for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
  return Array.from(actors.values()).flatMap(actor=>actor.effects.contents);
}

function participants(combat){
  return new Set(combat.combatants.map(entry=>entry.actor?.uuid));
}

function frenzyEffects(actor){
  return Array.from(actor?.effects??[]).filter(effect=>{
    const state=timer(effect),frenzy=state?.wildFrenzy;
    return frenzy&&readyEffect(effect)&&clock(state)<state.endsAt&&
      (frenzy.battle===false||frenzy.combatId&&game.combats.get(frenzy.combatId)?.started);
  });
}

export function wildFrenzyLevel(actor){
  return Math.max(0,...frenzyEffects(actor).map(effect=>timer(effect).wildFrenzy.level));
}

export function wildFrenzyBonus(item){
  if(!['Combate','Magia'].includes(item.type)||healing(item))return 0;
  return Math.max(0,...frenzyEffects(item.actor).map(effect=>timer(effect).wildFrenzy.bonus));
}

const effects=actor=>frenzyEffects(actor).map(e=>timer(e).wildFrenzy);
export function wildFrenzyDamage(item){
  if(!['Combate','Magia'].includes(item.type)||healing(item))return 0;
  return Math.max(0,...effects(item.actor).map(f=>f.damage??f.bonus));
}
export function wildFrenzyMagic(item){
  return item.type==='Combate'&&!healing(item)&&effects(item.actor).some(f=>f.magic??f.level>=7);
}
export const wildFrenzyEFMinimum=actor=>-Math.max(0,...effects(actor).map(f=>f.negative??(f.level>=5?15:0)));
export const wildPainImmune=actor=>globalThis.game?.modules?.get(MODULE_ID)?.api?.rangedTechniques?.painImmune?.(actor)||effects(actor).some(f=>f.pain!==false)||nilromOption(actor,'pain')||!!actor?.effects?.some(e=>{
  const t=timer(e);
  return t?.paint?.pain&&readyEffect(e)&&clock(t)<t.endsAt;
});
export const wildFrenzyFearImmune=actor=>effects(actor).some(f=>f.fear??f.level>=3);
const canEnd=f=>f.early??f.level===9;

export function wildFrenzyHeavySkill(item){
  return ['aplicar esforço','corrida'].includes(item.name.toLocaleLowerCase('pt-BR'))&&
    item.actor.effects.some(effect=>readyEffect(effect)&&timer(effect)?.wildFatigue&&!timer(effect).wildFatigue.editable);
}

export async function applyWildFrenzy(item,c,scene,targets,message,applyMarker){
  const ids=new Set(targets.map(token=>token.actor.uuid));
  const fight=game.combats.find(combat=>combat.started&&combat.scene?.id===scene.id&&
    [...participants(combat)].some(id=>ids.has(id)));
  const time=calendarNow(game),clockName=time===null?'world':'tagmar',start=time??game.time.worldTime;
  const seconds=c.wildFrenzy.editable?secondsFor(c):1200;
  const frenzy={...c.wildFrenzy,seconds,castId:message.id,caster:item.actor.uuid,sceneId:scene.id,start,
    combatId:fight?.id??null};
  for(const token of targets){
    await applyMarker(token.actor,item,{...c,markerKey:message.id},token.object,message.id,message.whisper,
      {clock:clockName,endsAt:start+seconds,wildFrenzy:frenzy});
  }
  return '<p>Aliados sob Selvageria: '+targets.map(token=>esc(token.name)).join(', ')+'.</p>'+
    (canEnd(c.wildFrenzy)?'<button type="button" data-wild-frenzy="end">Encerrar Selvageria</button>':'')+
    (frenzy.fatigue===false?'':'<button type="button" data-wild-frenzy="rest">Registrar descanso dos alvos marcados</button>');
}

async function syncPhysicalLimit(actor){
  const suffix=actor.type==='NPC'?'_npc':'';
  const ef=actor.system['ef'+suffix]?.value;
  if(!Number.isFinite(ef)||ef>=0)return;
  const minimum=game.modules.get(MODULE_ID)?.api?.bloodFuryEFMinimum?.(actor)??0;
  const defeated=CONFIG.specialStatusEffects?.DEFEATED??'dead';
  if(ef<minimum&&!actor.statuses.has(defeated))await actor.toggleStatusEffect(defeated,{active:true,overlay:false});
}

async function endFrenzy(effect,applyMarker,early=false,{alreadyDeleted=false}={}){
  const state=timer(effect),frenzy=state?.wildFrenzy,actor=effect.parent;
  if(!frenzy||!actor?.effects)return;
  const noFatigue=frenzy.fatigue===false||early&&canEnd(frenzy)&&clock(state)-frenzy.start<(frenzy.seconds??1200)*(frenzy.grace??50)/100;
  if(!noFatigue&&!actor.effects.some(entry=>timer(entry)?.wildFatigue?.castId===frenzy.castId)){
    const spell={uuid:state.source,name:'Selvageria',img:effect.img};
    await applyMarker(actor,spell,{reviewedLevel:frenzy.level,nonmagicalPower:true,
      effectName:'Selvageria · cansaço',effectCondition:'Até descansar o suficiente',
      effectNote:'Evite atividades pesadas até a mesa confirmar o descanso.',markerKey:'fatigue-'+frenzy.castId},
      null,frenzy.castId,[],{wildFatigue:{castId:frenzy.castId,editable:!!frenzy.editable},indicatorOnly:true});
  }
  if(!alreadyDeleted&&actor.effects.has(effect.id)){
    await effect.update({[flag+'.wildFrenzy.closed']:true});
    await effect.delete();
  }
  await syncPhysicalLimit(actor);
}

export function registerWildFrenzy(enqueue,primary,applyMarker){
  const isGM=()=>primary()?.id===game.user.id;
  const queue=task=>{if(isGM())void enqueue(task);};
  const combatChanged=(combat,ending)=>queue(async()=>{
    const candidates=effectsInWorld().filter(effect=>timer(effect)?.wildFrenzy&&readyEffect(effect));
    if(ending){
      for(const effect of candidates.filter(entry=>timer(entry).wildFrenzy.combatId===combat.id))
        await endFrenzy(effect,applyMarker);
      return;
    }
    const members=participants(combat);
    const groups=new Set(candidates.filter(effect=>{
      const state=timer(effect),frenzy=state.wildFrenzy;
      return !frenzy.combatId&&frenzy.sceneId===combat.scene?.id&&members.has(effect.parent.uuid)&&clock(state)<state.endsAt;
    }).map(effect=>timer(effect).wildFrenzy.castId));
    for(const effect of candidates.filter(entry=>groups.has(timer(entry).wildFrenzy.castId)))
      await effect.update({[flag+'.wildFrenzy.combatId']:combat.id});
  });
  Hooks.on('updateCombat',(combat,changes)=>{
    if(Object.hasOwn(changes,'round')&&(!combat.started||changes.round===1))combatChanged(combat,!combat.started);
  });
  Hooks.on('deleteCombat',combat=>combatChanged(combat,true));
  Hooks.on('createCombatant',entry=>{if(entry.parent.started)combatChanged(entry.parent,false);});
  Hooks.on('updateActiveEffect',(effect,changes)=>{
    const frenzy=timer(effect)?.wildFrenzy;
    if(frenzy&&!frenzy.closed&&changes.disabled===true)
      queue(async()=>{if(effect.parent.effects.has(effect.id))await endFrenzy(effect,applyMarker);});
  });
  Hooks.on('deleteActiveEffect',effect=>{
    const frenzy=timer(effect)?.wildFrenzy;
    if(frenzy&&!frenzy.closed)queue(()=>endFrenzy(effect,applyMarker,false,{alreadyDeleted:true}));
  });

  async function resolve(castId,action,sender,targets=[]){
    const rows=effectsInWorld();
    if(action==='rest'&&sender.isGM){
      for(const effect of rows.filter(entry=>timer(entry)?.wildFatigue?.castId===castId&&targets.includes(entry.parent.uuid)))await effect.delete();
      return;
    }
    if(action!=='end')return;
    const message=game.messages.get(castId),request=message?.getFlag(MODULE_ID,'castRequest');
    if(request?.status!=='done')return;
    const item=await fromUuid(request.itemUuid);
    if(!item?.actor?.testUserPermission(sender,'OWNER'))return;
    for(const effect of rows.filter(entry=>timer(entry)?.wildFrenzy?.castId===castId&&canEnd(timer(entry).wildFrenzy)))
      await endFrenzy(effect,applyMarker,true);
  }
  Hooks.on('createChatMessage',message=>{
    const command=message.getFlag(MODULE_ID,'wildFrenzyCommand');
    if(command)queue(()=>resolve(command.castId,command.action,message.author));
  });
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const root=html instanceof HTMLElement?html:html?.[0];
    for(const button of root?.querySelectorAll('[data-wild-frenzy]')??[]){
      const action=button.dataset.wildFrenzy;
      if(!game.user.isGM&&(action==='rest'||message.author?.id!==game.user.id)){button.remove();continue;}
      button.addEventListener('click',async()=>{
        if(isGM()){
          const targets=[...game.user.targets].map(token=>token.actor?.uuid);
          queue(()=>resolve(message.id,action,game.user,targets));
        }else if(action==='end'&&primary()){
          await ChatMessage.create({whisper:[primary().id,game.user.id],content:'<p>Pedido para encerrar Selvageria.</p>',
            flags:{[MODULE_ID]:{wildFrenzyCommand:{castId:message.id,action}}}});
        }
      });
    }
  });
}
