import {MODULE_ID} from './core.mjs';
import {secondsFor} from './cast-rules.mjs';
import {calendarNow} from './timers.mjs';
import {blocksSleepRecovery} from './sleep-rules.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const spellFlag='forestGuardian';
const cloneFlag='forestProjection';
const expiry=8*3600;
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const key=(actor,kind)=>kind+(actor.type==='NPC'?'_npc':'');
const worldActors=()=>new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const esc=value=>foundry.utils.escapeHTML(String(value));
const now=clock=>clock==='tagmar'?calendarNow(game):game.time.worldTime;

function copyData(actor,c,sender,id,index){
  const data=actor.toObject(),ratio=c.guardianWeight;
  const ef=key(actor,'ef'),eh=key(actor,'eh'),karma=key(actor,'karma');
  const values=[actor.system[ef]?.max,actor.system[eh]?.max];
  if(values.some(value=>!Number.isFinite(value)||value<0)||values[0]<1)
    throw Error('Confira a EF e a EH máximas do guardião.');
  for(const field of ['_id','_stats','folder','sort'])delete data[field];
  data.name=actor.name+' · Corpo etéreo '+index;
  data.ownership={default:0,[sender.id]:CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER};
  for(const user of game.users)if(!user.isGM&&actor.testUserPermission(user,'OWNER'))
    data.ownership[user.id]=CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
  const maxima=values.map((value,i)=>c.watchFx?Math.max(i?0:1,Math.floor(value*(i?c.watchFx.eh:c.watchFx.ef)/100)):Math.floor(value*ratio));
  data.system[ef]={...data.system[ef],value:maxima[0],max:maxima[0]};
  data.system[eh]={...data.system[eh],value:maxima[1],max:maxima[1],deficitFis:0};
  data.system[karma]={...data.system[karma],value:0,max:0};
  data.items=data.items.filter(item=>['Combate','Defesa','Tecnica_Combate'].includes(item.type)&&item.system.tipo!=='MAG');
  data.effects=[];
  data.flags={...data.flags,[MODULE_ID]:{[cloneFlag]:{owner:actor.uuid,id}}};
  return data;
}

function usableSlots(scene,source,count){
  const step=scene.grid.size,dx=step*source.width,dy=step*source.height;
  return [[dx,0],[-dx,0],[0,dy],[0,-dy],[dx,dy],[-dx,dy],[dx,-dy],[-dx,-dy]].map(([x,y])=>({x:source.x+x,y:source.y+y}))
    .filter(({x,y})=>scene.dimensions.rect.contains(x,y)&&scene.dimensions.rect.contains(x+dx-1,y+dy-1)).slice(0,count);
}

export async function evokeForestGuardian({item,c,scene,source,record,message,sender,karma,pay,applyMarker}){
  const owner=item.actor;
  const f=c.watchFx,count=f?.count??4,sleep=f?.sleep??true,duration=f?secondsFor(c):expiry;
  const place=record?.subject||'a área da vigília';
  if(!karma||!f&&!record?.subject)throw Error('Informe a floresta natal e o Karma do guardião.');
  if(owner.getFlag(MODULE_ID,spellFlag))throw Error('Já existe uma vigília de Guardião Espiritual ativa.');
  if(owner.getFlag(MODULE_ID,cloneFlag))throw Error('Somente o corpo original inicia essa vigília.');
  const positions=usableSlots(scene,source,count);
  if(positions.length!==count)throw Error('Deixe espaço para '+count+' corpo(s) ao redor do guardião.');
  const id=message.id,created=[],createdTokens=[],clock=calendarNow(game)===null?'world':'tagmar',started=now(clock);
  await message.update({[status]:'running'});
  try{
    for(const [index,pos] of positions.entries()){
      const projection=await Actor.create(copyData(owner,c,sender,id,index+1),{renderSheet:false});
      created.push(projection);
      const [token]=await scene.createEmbeddedDocuments('Token',[{...source.toObject(),...pos,
        _id:undefined,delta:{},effects:[],actorId:projection.id,actorLink:true,name:projection.name,alpha:f?f.opacity/100:0.65,hidden:source.hidden}]);
      createdTokens.push(token);
    }
    await applyMarker(owner,item,{...c,markerKey:id,asleep:sleep,wakeByDamage:sleep&&(f?.wake??true),blocksSpells:f?.magic??true,blocksWeaponAttacks:f?.attacks??true,
      effectName:(sleep?'Sono':'Vigília')+' · Guardião Espiritual',effectNote:count+' corpo(s) etéreo(s) em '+place+'.'},
      source.object,id,message.whisper);
    if(!owner.effects.some(effect=>timer(effect)?.markerKey===id))
      throw Error('O sono do guardião não pôde ser registrado.');
    const state={id,sceneId:scene.id,bodyActorIds:created.map(actor=>actor.id),tokenIds:createdTokens.map(token=>token.id),
      sourceTokenId:source.id,clock,started,ends:started+duration,regen:sleep?(f?.regen??2):0,interrupt:f?.interrupt??true,whisper:message.whisper,forest:place};
    await pay(owner,karma,{['flags.'+MODULE_ID+'.'+spellFlag]:state});
  }catch(error){
    if(createdTokens.length)await scene.deleteEmbeddedDocuments('Token',createdTokens.map(token=>token.id));
    if(created.length)await Actor.deleteDocuments(created.map(actor=>actor.id));
    const mark=owner.effects.find(effect=>timer(effect)?.markerKey===id);
    if(mark)await mark.delete();
    throw error;
  }
  await message.update({[status]:'done',content:'<p>Guardião Espiritual '+c.reviewedLevel+' · '+esc(place)+
    '. Corpos etéreos criados: '+count+'.</p>'});
}

async function finish(owner,state){
  const projectionScene=game.scenes.get(state.sceneId);
  const gone=state.tokenIds.filter(id=>projectionScene?.tokens.has(id));
  if(gone.length)await projectionScene.deleteEmbeddedDocuments('Token',gone);
  const actors=state.bodyActorIds.filter(id=>game.actors.get(id)?.getFlag(MODULE_ID,cloneFlag)?.id===state.id);
  if(actors.length)await Actor.deleteDocuments(actors);
  const effect=owner.effects.find(entry=>timer(entry)?.markerKey===state.id);
  if(effect)await effect.delete();
  const ehKey=key(owner,'eh'),eh=owner.system[ehKey];
  const elapsed=Math.min(state.ends-state.started,Math.max(0,(now(state.clock)??state.started)-state.started));
  const recovered=(state.regen??2)*Math.floor(elapsed/3600);
  if(recovered>0&&!blocksSleepRecovery(owner)&&Number.isFinite(eh?.value)&&eh.value<eh.max)
    await owner.update({['system.'+ehKey+'.value']:Math.min(eh.max,eh.value+recovered)});
  await owner.unsetFlag(MODULE_ID,spellFlag);
  await ChatMessage.create({speaker:{scene:state.sceneId,actor:owner.id,token:state.sourceTokenId},whisper:state.whisper,content:'<p>Guardião Espiritual · '+esc(owner.name)+
    ' encerrou a vigília. Os corpos etéreos retornaram.</p>'});
}

export function registerForestGuardian(enqueue,isGM){
  const tick=()=>{
    if(!isGM())return;
    const active=[...worldActors().values()].filter(actor=>actor.getFlag(MODULE_ID,spellFlag));
    if(!active.length)return;
    void enqueue(async()=>{
      for(const owner of active){
        const state=owner.getFlag(MODULE_ID,spellFlag);
        if(!state)continue;
        const mark=owner.effects.find(effect=>timer(effect)?.markerKey===state.id);
        const scene=game.scenes.get(state.sceneId);
        const depleted=state.bodyActorIds.some(id=>{
          const projection=game.actors.get(id);
          return !projection||state.interrupt!==false&&projection.system[key(projection,'ef')]?.value<=0;
        });
        if(!mark||mark.disabled||timer(mark).expired||(now(state.clock)??0)>=state.ends||depleted||
          !scene?.tokens.has(state.sourceTokenId)||state.tokenIds.some(id=>!scene.tokens.has(id)))await finish(owner,state);
      }
    });
  };
  Hooks.on('updateWorldTime',tick);
  Hooks.on('canvasReady',tick);
  Hooks.on('updateActor',(actor,changes)=>{
    if(actor.getFlag(MODULE_ID,cloneFlag)&&Object.hasOwn(foundry.utils.flattenObject(changes),'system.'+key(actor,'ef')+'.value'))tick();
  });
  Hooks.on('updateActiveEffect',effect=>{if(effect.parent?.getFlag?.(MODULE_ID,spellFlag))tick();});
  Hooks.on('deleteActiveEffect',effect=>{if(effect.parent?.getFlag?.(MODULE_ID,spellFlag))tick();});
  Hooks.on('deleteToken',tick);
}
