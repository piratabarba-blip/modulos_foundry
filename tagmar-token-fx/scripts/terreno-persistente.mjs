import {fxEnabled} from './fx-enabled.mjs';
import {blessedMedicine} from './campo-abencoado.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {dominationSteps} from './dominacao-animal.mjs';
import {bloodFuryDegrees} from './furia-de-sangue.mjs';
import {domeSenses} from './silencio-effects.mjs';
import {potionEmotionShift} from './pocoes-sonhadores-effects.mjs';
import {tensionDifficulty} from './tensao-effects.mjs';
import {center} from './resistance-areas.mjs';

const path = 'flags.'+MODULE_ID+'.spellTimer';
const normal = value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const difficulty = ['Rotineiro','Fácil','Médio','Difícil','Muito Difícil','Absurdo','Impossível'];
const results = ['branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
const escape = value=>foundry.utils.escapeHTML(String(value));

function inZone(scene, origin, token, radius){
  const point=center(token),scale=scene.grid.size/scene.grid.distance;
  return point && Number.isFinite(scale) && scale>0 &&
    Math.hypot(point.x-origin.x,point.y-origin.y)<=radius*scale+0.001;
}

export function activeTerrainZones(scene){
  const actors=new Map([...game.actors,...scene.tokens.map(token=>token.actor)].filter(Boolean).map(actor=>[actor.uuid,actor]));
  return [...actors.values()].flatMap(actor=>Array.from(actor.effects).flatMap(effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer');
    if(!state?.terrainZone||effect.disabled||effect.isSuppressed||state.expired||state.scenePoint?.sceneId!==scene.id)return [];
    const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
    return Number.isFinite(now)&&now<state.endsAt?[{effect,state,zone:state.terrainZone}]:[];
  }));
}

export function prepareTerrainZone(scene, origin, profile, source, known, force, whisper){
  const occupied=scene.tokens.filter(token=>token.actor&&inZone(scene,origin,token,profile.radius)).map(token=>token.id);
  const informed=Array.isArray(known)?known.filter(id=>scene.tokens.get(id)?.actor):[];
  if(profile.editable&&profile.kind==='toxic'&&fxEnabled()){
    return {...profile,source:source.id,force:profile.fa||force,whisper:Array.from(whisper),occupied,
      exempt:[...new Set([...(profile.owner?[source.id]:[]),...(profile.marked?informed:[])])]};
  }
  if(profile.editable&&profile.kind==='hostile'&&fxEnabled()){
    return {...profile,source:source.id,force:profile.fa||force,whisper:Array.from(whisper),occupied:[],affected:[],
      exempt:[...new Set([...(profile.owner?[source.id]:[]),...(profile.marked?informed:[]),...(profile.present?occupied:[])])]};
  }
  return {...profile,source:source.id,force,whisper,occupied,
    exempt:['shadow','web'].includes(profile.kind)?[]:[...new Set([source.id,...informed,...(profile.kind==='hostile'?occupied:[])])]};
}

async function visitHostile(token,effect,state,zone,contains){
  const entered=zone.occupied.includes(token.id);
  if(entered===contains)return;
  const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):zone.whisper;
  let applied=false;
  if(contains&&!zone.exempt.includes(token.id)){
    const rf=zone.roll?await spellResistance(token.actor,zone.force,'Física',{token,whisper}):null;
    if(zone.roll&&typeof rf?.success!=='boolean')throw Error('Confira o resultado da RF em Terreno Hostil.');
    applied=!rf?.success;
  }
  const current=effect.getFlag(MODULE_ID,'spellTimer');
  if(effect.disabled||current?.expired||current?.requestId!==state.requestId||!effect.parent?.effects.has(effect.id))return;
  const occupied=new Set(current.terrainZone.occupied),affected=new Set(current.terrainZone.affected);
  if(contains)occupied.add(token.id);else occupied.delete(token.id);
  if(applied)affected.add(token.id);else affected.delete(token.id);
  await effect.update({[path+'.terrainZone.occupied']:[...occupied],[path+'.terrainZone.affected']:[...affected]});
  if(applied&&zone.aggressive)await ChatMessage.create({whisper,content:'<p>Terreno Hostil · '+escape(token.name)+
    ' entrou na área. O mestre decide a reação das criaturas locais.</p>'});
}
export async function startHostileTerrain(scene,item){
  for(const entry of activeTerrainZones(scene)){
    if(entry.state.source!==item.uuid||entry.zone.kind!=='hostile'||!entry.zone.editable)continue;
    for(const token of scene.tokens){
      if(!['NPC','Personagem'].includes(token.actor?.type)||!inZone(scene,entry.state.scenePoint,token,entry.zone.radius))continue;
      await visitHostile(token,entry.effect,entry.state,entry.zone,true);
    }
  }
}

async function visitTerrain(token,applyMarker){
  const scene=token.parent;
  if(!token.actor||!['NPC','Personagem'].includes(token.actor.type)||!token.object||canvas.scene?.id!==scene.id)return;
  for(const {effect,state,zone} of activeTerrainZones(scene)){
    if(['inviolable','shadow','web'].includes(zone.kind))continue;
    const contains=inZone(scene,state.scenePoint,token,zone.radius),wasHere=zone.occupied.includes(token.id);
    if(contains===wasHere)continue;
    if(zone.kind==='hostile'&&zone.editable){await visitHostile(token,effect,state,zone,contains);continue}
    const occupied=contains?[...zone.occupied,token.id]:zone.occupied.filter(id=>id!==token.id);
    await effect.update({[path+'.terrainZone.occupied']:occupied});
    if(!contains||zone.exempt.includes(token.id))continue;
    const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):zone.whisper;
    if(zone.kind==='hostile'){
      if(zone.aggressive)await ChatMessage.create({whisper,content:'<p>Terreno Hostil · '+escape(token.name)+
        ' entrou na área. As criaturas locais se tornam hostis e atacam se o forasteiro se aproximar.</p>'});
      continue;
    }
    const automatic=zone.kind==='toxic'&&zone.editable&&zone.roll===false;
    const roll=automatic?{success:false}:await spellResistance(token.actor,zone.force,'Magía',{whisper,token});
    if(zone.editable&&!activeTerrainZones(scene).some(a=>a.effect.uuid===effect.uuid))continue;
    if(typeof roll?.success!=='boolean')throw Error('O teste da Planta Venenosa precisa retornar o resultado de RM.');
    if(roll.success)continue;
    const item=await fromUuid(state.source)??{name:'Planta Venenosa',uuid:state.source,img:effect.img,actor:effect.parent};
    await applyMarker(token.actor,item,{
      reviewedLevel:state.effectLevel,effectName:'Planta Venenosa · Tipo '+zone.poison,
      markerKey:effect.id,conditionStatus:'poisoned',effectCondition:'Até resolver o veneno',
      venomRank:zone.rank,effectNote:(automatic?'Sem RM. ':'Falha na RM. ')+'A mestragem aplica o veneno do Tipo '+zone.poison+'.'
    },token.object,effect.id,whisper);
    await ChatMessage.create({whisper,content:'<p>'+escape(token.name)+' foi envenenado pela Planta Venenosa. Tipo '+
      escape(zone.poison)+'. Aplique os efeitos do veneno definido pela mesa.</p>'});
  }
}

export function hostileTerrainDifficulty(item){
  if(item?.type!=='Habilidade'||!item.actor||!canvas.ready||!canvas.scene)return 0;
  const scene=canvas.scene,actor=item.actor;
  const matches=scene.tokens.filter(token=>token.actor?.uuid===actor.uuid);
  const [linked]=matches;
  const token=actor.token?.parent?.id===scene.id?actor.token:
    canvas.tokens.controlled.find(object=>object.actor?.uuid===actor.uuid)?.document??(matches.length===1?linked:null);
  if(!token)return 0;
  const name=normal(item.name);
  return Math.max(0,...activeTerrainZones(scene).filter(({state,zone})=>zone.kind==='hostile'&&!zone.exempt.includes(token.id)&&(!zone.editable||zone.affected.includes(token.id))&&
    inZone(scene,state.scenePoint,token,zone.radius)).map(({zone})=>zone.difficulties[name]??0));
}

export function registerPersistentTerrain(enqueue,isGM,applyMarker){
  const trigger=token=>{if(isGM()&&token?.parent)void enqueue(()=>visitTerrain(token,applyMarker));};
  Hooks.on('createToken',trigger);
  Hooks.on('updateToken',(token,change)=>{if(Object.hasOwn(change,'x')||Object.hasOwn(change,'y'))trigger(token);});

  const proto=CONFIG.Item.documentClass?.prototype,evalHab=proto?.evalHab;
  if(typeof evalHab!=='function'||evalHab.tagmarTerrain)return;
  async function terrainResult(result,...args){
    const {shift,scent}=bloodFuryDegrees(this),tame=dominationSteps(this);
    const terrain=hostileTerrainDifficulty(this),tension=tensionDifficulty(this),emotion=potionEmotionShift(this),medicine=blessedMedicine(this),adjustment=terrain+tension+emotion+shift-tame-medicine;
    let original=await evalHab.call(this,result,...args);
    if(normal(this.name)==='usar os sentidos'&&this.actor&&canvas?.ready){
      const tokens=canvas.scene.tokens.filter(t=>t.actor?.uuid===this.actor.uuid);
      const token=this.actor.token??canvas.tokens.controlled.find(t=>t.actor?.uuid===this.actor.uuid)?.document??(tokens.length===1?tokens[0]:null);
      const senses=domeSenses(canvas.scene,token);
      const check=penalty=>difficulty[results.indexOf(result)-adjustment-penalty]??'nenhuma';
      const lines=[];
      if(senses.silent||senses.hearing)lines.push('Escutar: '+(senses.silent?'silêncio total':check(senses.hearing)));
      if(senses.blackout||senses.vision)lines.push('Enxergar: '+(senses.blackout?'escuridão total':check(senses.vision)));
      if(lines.length)original+='<p><strong>Santuário do Sono</strong> · '+lines.join(' · ')+'</p>';
    }
    if(scent){
      const rank=result==='verde'?-1:Math.min(difficulty.length-1,results.indexOf(result)-adjustment+scent);
      original+='<p><strong>Fúria de Sangue</strong> · Ao rastrear quem perdeu EF, supera até '+(difficulty[rank]??'nenhuma')+'.</p>';
    }
    if(!medicine&&!terrain&&!tension&&!emotion&&!shift&&!tame)return original;
    const achieved=result==='verde'?-1:Math.min(difficulty.length-1,results.indexOf(result)-adjustment);
    const sources=[medicine?'Campo abençoado −'+medicine:'',tame?'Dominação Animal −'+tame:'',shift?'Fúria de Sangue '+(shift>0?'+':'')+shift:'',terrain?'Terreno Hostil +'+terrain:'',tension?'Tensão −1':'',emotion?'Poção das Emoções −'+Math.abs(emotion):''].filter(Boolean).join(', ');
    return original+'<p class="mediaeval rola"><strong>'+sources+'</strong>'+ 
      '. Dificuldade original superada: '+(achieved>=0?difficulty[achieved]:'nenhuma')+'.</p>';
  }
  terrainResult.tagmarTerrain=true;
  proto.evalHab=terrainResult;
}
