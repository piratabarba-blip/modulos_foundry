import {techniqueKind} from './technique-identity.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {fieldExposureStamp} from './persistent-fields.mjs';
import {spellWard} from './protecao.mjs';
import {spectralSensoryImmunity} from './aura-espectral.mjs';
import {rollSkillRank} from './seducao-effects.mjs';
import {badLuckDifficulty} from './azar-effects.mjs';

const root='flags.'+MODULE_ID+'.spellTimer';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const normalized=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const colors=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
const clock=field=>field.clock==='world'?game.time.worldTime:calendarNow(game);
const kind=field=>field?.kind;
export const pressureField=field=>['illusory-fog','earthquake'].includes(kind(field));

function profiles(actor,scene){
  return (actor?.effects?.contents??[]).filter(effect=>{
    const state=timer(effect),p=state?.pressureField;
    return p&&(!scene||p.sceneId===scene.id)&&!effect.disabled&&!effect.isSuppressed&&!state.expired&&clock(state)<state.endsAt;
  });
}

function onGround(token){
  return (token._source?.elevation??token.elevation??0)<=0&&!token.actor.statuses.has('flying')&&
    !token.actor.statuses.has('swimming')&&!token.actor.statuses.has('underwater');
}

function pressurePlan(field,token){
  if(field.kind==='illusory-fog')return {penalty:field.penalty,exposed:field.exposed,blindFight:field.blindFight};
  if(field.editedWeather){
    if((field.spareCaster&&token.actor.uuid===field.casterUuid)||(field.onlyGround&&!onGround(token)))return null;
    const kg=Number(String(token.actor.system.peso??'').replace(',','.').match(/\d+(?:\.\d+)?/u)?.[0]);
    if(field.weight&&kg>0&&kg>=field.weight)return null;
    const acrobatics=kg>0?field.acrobatics.find(([threshold])=>kg<threshold)?.[1]??0:0;
    return {penalty:field.penalty,acrobatics,difficultyPhysical:field.physicalDifficulty?1:0};
  }
  if(!onGround(token))return null;
  if(field.physicalDifficulty)return {difficultyPhysical:1};
  const raw=token.actor.system.peso,kg=Number(String(raw??'').replace(',','.').match(/\d+(?:\.\d+)?/u)?.[0]);
  if(!Number.isFinite(kg)||kg<=0||kg>=field.weight)return null;
  const acrobatics=(field.acrobatics??[]).find(([weight])=>kg<weight)?.[1]??0;
  return {penalty:field.penalty,acrobatics};
}

function eligible(token,field,item,scene){
  const actor=token.actor,point=center(token),scale=scene.grid.size/scene.grid.distance;
  if(field.spareCaster&&actor?.uuid===field.casterUuid)return false;
  if(!['Personagem','NPC'].includes(actor?.type)||actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||
    !point||Math.hypot(point.x-field.x,point.y-field.y)>field.radius*scale+0.001)return false;
  return field.editedWeather||field.kind!=='illusory-fog'||!spectralSensoryImmunity(actor,{name:'Amizade'}, {})&&!spellWard(actor,item,field);
}

export async function clearPressureMarker(uuid,field){
  const actor=await fromUuid(uuid);
  if(!actor)return;
  const ids=actor.effects.filter(effect=>timer(effect)?.pressureField?.id===field.id).map(effect=>effect.id);
  if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
}

export async function reconcilePressure(scene,field,applyMarker){
  if(clock(field)<field.ready)return;
  const realItem=await fromUuid(field.itemUuid);
  const item=realItem??{uuid:field.itemUuid,name:field.name,img:field.img};
  const affected=new Set();
  for(const token of scene.tokens){
    if(!eligible(token,field,item,scene)||affected.has(token.actor.uuid))continue;
    const actor=token.actor,plan=pressurePlan(field,token);
    if(!plan)continue;
    const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):field.whisper;
    if(field.kind==='illusory-fog'){
      const key=actor.uuid.replaceAll('.','_');
      if(!Object.hasOwn(field.resistance,key)){
        const saved=field.rollRM===false?{success:false}:await spellResistance(actor,field.force,'Magía',{whisper});
        if(typeof saved?.success!=='boolean')throw Error('Confira a RM de '+actor.name+'.');
        field.resistance[key]=saved.success;
        if(!saved.success&&field.ehLoss){
          const pool=actor.type==='NPC'?'eh_npc':'eh',value=Number(actor.system[pool]?.value);
          if(Number.isFinite(value)&&value>0)await actor.update({['system.'+pool+'.value']:Math.max(0,value-field.ehLoss)});
        }
      }
      if(field.resistance[key])continue;
    }
    affected.add(actor.uuid);
    if(profiles(actor,scene).some(effect=>timer(effect).pressureField.id===field.id))continue;
    await applyMarker(actor,item,{
      effectName:field.name+' '+field.level,reviewedLevel:field.level,markerKey:'pressure:'+field.id,
      pressureField:{...plan,id:field.id,sceneId:scene.id,started:field.started,kind:field.kind},
      combatModifier:-(plan.penalty??0),skillModifier:-(plan.penalty??0),
      effectNote:field.note
    },token.object??token,field.id,whisper,{clock:field.clock,endsAt:field.endsAt});
  }
  for(const uuid of field.inside.filter(uuid=>!affected.has(uuid)))await clearPressureMarker(uuid,field);
  field.inside=[...affected];
}

export function pressureAttack(item,target,scene){
  const actor=item.actor;
  const profilesFrom=profiles(actor,scene).map(effect=>timer(effect).pressureField);
  const blind=profilesFrom.some(p=>p.blindFight);
  const trained=blind&&actor.items.some(tech=>tech.type==='Tecnica_Combate'&&Number(tech.system.nivel)>0&&
    techniqueKind(tech)==='blindFight');
  return {blocked:blind&&!trained,acrobatics:profilesFrom.some(p=>p.acrobatics>0),
    bonus:Math.max(0,...profiles(target,scene).map(effect=>timer(effect).pressureField.exposed??0))};
}

export function pressureSpellColumn(item,scene){
  return profiles(item?.actor,scene).reduce((total,effect)=>total-(timer(effect).pressureField.penalty??0),0);
}

export async function verifyPressureAttack(item,scene){
  const attack=pressureAttack(item,null,scene);
  if(attack.blocked)throw Error('Bruma Ilusória exige Luta às Cegas para atacar.');
  if(!attack.acrobatics)return;
  const actor=item.actor;
  const effects=profiles(actor,scene).filter(effect=>timer(effect).pressureField.acrobatics);
  effects.sort((a,b)=>timer(b).pressureField.acrobatics-timer(a).pressureField.acrobatics);
  const effect=effects[0],p=timer(effect).pressureField;
  const stamp=fieldExposureStamp(scene,p.started);
  if(p.attemptStamp===stamp){
    if(!p.passed)throw Error('O teste de Acrobacias desta rodada não permitiu atacar.');
    return;
  }
  const found=actor.items.find(row=>row.type==='Habilidade'&&normalized(row.name)==='acrobacias');
  const skill=found??new CONFIG.Item.documentClass({_id:foundry.utils.randomID(),name:'Acrobacias',type:'Habilidade',
    system:{nivel:0,ajuste:{atributo:'AGI'}}},{parent:actor});
  const threshold=p.acrobatics;
  const passed=await rollSkillRank(skill)>=threshold;
  await effect.update({[root+'.pressureField.attemptStamp']:stamp,[root+'.pressureField.passed']:passed});
  if(!passed)throw Error('Terremoto exige Acrobacias '+(threshold===2?'Fácil':'Médio')+' para atacar nesta rodada.');
}

export function registerPressureSkills(){
  const proto=CONFIG.Item.documentClass?.prototype,original=proto?.evalHab;
  if(!original||original.tagmarPressure)return;
  function evaluate(result,...args){
    const attr=this.system.ajuste?.atributo,skill=normalized(this.name),rank=colors.indexOf(result);
    const physical=skill!=='natacao'&&(['FOR','FIS','AGI'].includes(attr)||['acrobacias','escalar superficies'].includes(skill));
    const penalty=physical&&profiles(this.actor,globalThis.canvas?.scene).some(effect=>timer(effect).pressureField.difficultyPhysical);
    const shift=this.type==='Habilidade'?(penalty?1:0)+badLuckDifficulty(this.actor):0;
    return original.call(this,shift&&rank>0?colors[Math.max(0,rank-shift)]:result,...args);
  }
  evaluate.tagmarPressure=true;
  proto.evalHab=evaluate;
}
