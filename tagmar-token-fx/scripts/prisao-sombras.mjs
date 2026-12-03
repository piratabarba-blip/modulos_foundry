import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {activeTerrainZones} from './terreno-persistente.mjs';
import {center} from './resistance-areas.mjs';
import {fieldCombat} from './persistent-fields.mjs';
import {calendarNow} from './timers.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const path='flags.'+MODULE_ID+'.spellTimer';
const escape=value=>foundry.utils.escapeHTML(String(value));

export function shadowRound(scene,state){
  const combat=fieldCombat(scene);
  if(combat)return 'c:'+combat.id+':'+combat.round;
  const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  return 't:'+Math.floor((now-(state.endsAt-450))/15);
}

function occupants(scene,point,radius){
  const scale=scene.grid.size/scene.grid.distance;
  if(!Number.isFinite(scale)||scale<=0)return [];
  return scene.tokens.filter(token=>['Personagem','NPC'].includes(token.actor?.type)).map(token=>{
    const position=center(token);
    return {token,distance:position?Math.hypot(position.x-point.x,position.y-point.y)/scale:Infinity};
  }).filter(row=>row.distance<=radius+0.001)
    .sort((a,b)=>a.distance-b.distance||a.token.id.localeCompare(b.token.id)).map(row=>row.token);
}

async function reconcileShadows(scene,applyMarker){
  const zones=activeTerrainZones(scene).filter(({zone})=>zone.kind==='shadow');
  const owners=new Map([...game.actors,...scene.tokens.map(token=>token.actor)].filter(Boolean).map(actor=>[actor.uuid,actor]));
  const activeIds=new Set(zones.map(({effect})=>effect.uuid));
  const children=new Map();
  for(const actor of owners.values())for(const effect of actor.effects){
    const subject=timer(effect)?.shadowSubject;
    if(!subject||effect.disabled||subject.scene!==scene.id)continue;
    if(!activeIds.has(subject.area)){await effect.update({disabled:true});continue;}
    const entries=children.get(subject.area)??new Map();
    entries.set(actor.uuid,effect);
    children.set(subject.area,entries);
  }
  for(const {zone,state,effect} of zones){
    const entries=children.get(effect.uuid)??new Map();
    const inside=occupants(scene,state.scenePoint,zone.radius);
    const actors=new Set(inside.map(token=>token.actor.uuid));
    for(const [id,mark] of entries){
      if(actors.has(id)||timer(mark).shadowSubject.captured)continue;
      await mark.update({disabled:true});
      entries.delete(id);
    }
    const stamp=shadowRound(scene,state),tests=new Set(
      zone.lastTest?.stamp===stamp?zone.lastTest.actors:[]);
    let prisoners=[...entries.values()].filter(mark=>timer(mark).shadowSubject.captured).length;
    const seen=new Set();
    for(const token of inside){
      const actor=token.actor,id=actor.uuid;
      if(seen.has(id))continue;
      seen.add(id);
      const old=entries.get(id),alreadyCaptured=old&&timer(old).shadowSubject.captured;
      if(alreadyCaptured)continue;
      let captured=false;
      if(prisoners<zone.capacity&&!tests.has(id)){
        tests.add(id);
        await effect.update({[path+'.terrainZone.lastTest']:{stamp,actors:[...tests]}});
        const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):zone.whisper;
        const result=await spellResistance(actor,zone.force,'Magía',{whisper});
        if(typeof result?.success!=='boolean')throw Error('A RM de Prisão das Sombras precisa retornar o resultado.');
        captured=!result.success;
        if(captured)prisoners++;
        await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor,token}),whisper,
          content:'<p>Prisão das Sombras · '+escape(token.name)+(captured?' falhou na RM e está aprisionado.':' passou na RM e continua livre para sair.')+'</p>'});
      }
      if(!old||captured){
        const item={uuid:state.source,name:'Prisão das Sombras',img:effect.img};
        await applyMarker(actor,item,{
          reviewedLevel:state.effectLevel,markerKey:effect.uuid,effectName:captured?'Prisão das Sombras · aprisionado':'Prisão das Sombras · penumbra',
          effectNote:'−'+zone.penalty+' nas habilidades motoras e colunas de ataque.'+(captured?' Preso até terminar o encanto.':''),
          combatModifier:-zone.penalty,influenceSkill:{value:-zone.penalty,attributes:['AGI','FOR','FIS']},
          blocksMovement:captured,shadowSubject:{scene:scene.id,area:effect.uuid,captured}
        },token.object??{id:token.id,document:token},effect.id,zone.whisper,{clock:state.clock,endsAt:state.endsAt});
      }
    }
  }
}

export function registerShadowPrisons(enqueue,primary,applyMarker){
  const gm=()=>primary()?.id===game.user.id;
  const scenes=new Set();
  const reconcile=scene=>{if(scene&&gm()&&scenes.has(scene.id))void enqueue(()=>reconcileShadows(scene,applyMarker));};
  const scan=()=>{
    if(!gm())return;
    for(const scene of game.scenes)if(activeTerrainZones(scene).some(({zone})=>zone.kind==='shadow'))scenes.add(scene.id);
    for(const id of scenes)reconcile(game.scenes.get(id));
  };
  Hooks.on('canvasReady',scan);
  Hooks.on('updateWorldTime',()=>{for(const id of scenes)reconcile(game.scenes.get(id));});
  Hooks.on('updateSetting',setting=>{
    if(setting.key?.startsWith('tagmar-calendario.'))for(const id of scenes)reconcile(game.scenes.get(id));
  });
  Hooks.on('combatTurnChange',combat=>reconcile(combat.scene??game.scenes.get(combat.sceneId)));
  Hooks.on('updateToken',(token,changes)=>{
    if(['x','y','width','height'].some(key=>Object.hasOwn(changes,key)))reconcile(token.parent);
  });
  Hooks.on('createToken',token=>reconcile(token.parent));
  Hooks.on('deleteToken',token=>reconcile(token.parent));
  Hooks.on('deleteScene',scene=>scenes.delete(scene.id));
  const marker=(effect,changes)=>{
    const state=timer(effect);
    if(!gm()||state?.terrainZone?.kind!=='shadow'||changes&&!Object.hasOwn(changes,'disabled'))return;
    const scene=game.scenes.get(state.scenePoint?.sceneId);
    if(!scene)return;
    scenes.add(scene.id);
    reconcile(scene);
  };
  Hooks.on('createActiveEffect',effect=>marker(effect));
  Hooks.on('deleteActiveEffect',effect=>marker(effect));
  Hooks.on('updateActiveEffect',(effect,changes)=>marker(effect,changes));
  if(canvas.ready)scan();
}
