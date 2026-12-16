import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {rollSkillRank} from './seducao-effects.mjs';
import {shadowRound} from './prisao-sombras.mjs';
import {commitWallMovement} from './muralhas.mjs';
import {activeTerrainZones,prepareTerrainZone} from './terreno-persistente.mjs';

const path='flags.'+MODULE_ID+'.spellTimer.terrainZone';
const escape=value=>foundry.utils.escapeHTML(String(value));
const position=(token,changes={})=>({x:changes.x??token._source.x,y:changes.y??token._source.y});
function center(token){
  const {x,y}=position(token),size=token.parent.grid.size;
  return {x:x+token.width*size/2,y:y+token.height*size/2};
}
const combatFor=scene=>game.combats.find(combat=>combat.started&&(combat.scene?.id??combat.sceneId)===scene.id);

export function prepareInviolable(scene,profile,source,radius,known,level,whisper){
  const start=profile.initial??5;
  if(!Number.isSafeInteger(radius)||radius<start||radius>profile.maxRadius)throw Error('Escolha um raio de '+start+' a '+profile.maxRadius+' metros.');
  const expense=Math.ceil((radius-start)/(profile.step??10))*(profile.cost??level);
  const combat=combatFor(scene),origin=center(source);
  const zone=prepareTerrainZone(scene,origin,{...profile,radius,level},source,known,level,whisper);
  return {expense,zone:{...zone,
    ...(profile.initial!=null?{began:calendarNow(game)??game.time.worldTime}:{}),
    exempt:[...new Set([...(profile.spare?[source.id]:[]),...(profile.marked!==false&&Array.isArray(known)?known.filter(id=>scene.tokens.get(id)?.actor):[])])],
    combat:combat?.id??null,startRound:combat?.round??null,checks:[]}};
}

function distanceToPath(from,to,origin){
  const dx=to.x-from.x,dy=to.y-from.y,squared=dx*dx+dy*dy;
  const fraction=squared===0?0:Math.min(1,Math.max(0,((origin.x-from.x)*dx+(origin.y-from.y)*dy)/squared));
  return Math.hypot(from.x+dx*fraction-origin.x,from.y+dy*fraction-origin.y);
}

function roundsElapsed(state,zone,combat){
  if(combat?.id&&combat.id===zone.combat)return Math.max(0,combat.round-zone.startRound);
  const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  return Math.max(0,Math.floor((now-(zone.began??(state.endsAt-86400)))/15));
}

export function movementRegions(token,destination){
  if(!['NPC','Personagem'].includes(token.actor?.type))return [];
  const scene=token.parent,origin=center(token),from=position(token);
  const scale=scene.grid.size/scene.grid.distance;
  const end={x:origin.x+destination.x-from.x,y:origin.y+destination.y-from.y};
  if(!Number.isFinite(scale)||scale<=0)return [];
  const combat=combatFor(scene);
  return activeTerrainZones(scene).flatMap(entry=>{
    const {state,zone}=entry;
    const shadows=zone.kind==='shadow'&&zone.slow>0;
    const web=zone.kind==='web';
    if((!web&&!shadows&&zone.kind!=='inviolable')||zone.exempt.includes(token.id))return [];
    const elapsed=web||shadows?null:roundsElapsed(state,zone,combat);
    const radius=web||shadows?zone.radius:Math.min(zone.radius,(zone.initial??5)+elapsed*(zone.step??10));
    if(distanceToPath(origin,end,state.scenePoint)>radius*scale+0.001)return [];
    const occurrence=web||shadows?shadowRound(scene,state):combat?.id?'c:'+combat.id+':'+combat.round:'t:'+elapsed;
    return [{...entry,occurrence,scale,shadows}];
  });
}

function baseMovement(actor){
  const value=Number(actor.system.vb);
  if(!Number.isFinite(value)||value<0)throw Error('Confira a velocidade base da criatura.');
  return value;
}

async function recordCheck(effect,zone,entry){
  const others=zone.checks.filter(check=>check.token!==entry.token&&(zone.kind==='web'||check.occurrence===entry.occurrence));
  await effect.update({[path+'.checks']:[...others,entry]});
}

export async function resolveRegionMovement(message){
  const data=message.getFlag(MODULE_ID,'regionMovement');
  const sender=game.users.get(message.author?.id??message.user?.id);
  const scene=game.scenes.get(data?.sceneId),token=scene?.tokens.get(data?.tokenId);
  if(!sender||!token?.actor||!token.actor.testUserPermission(sender,'OWNER')||data.status!=='pending'||!canvas.ready||canvas.scene.id!==scene.id)
    throw Error('O deslocamento precisa partir de uma ficha sob seu controle, na cena aberta pela mestragem.');
  const dest=data.destination,rect=canvas.dimensions.sceneRect;
  if(!Number.isFinite(dest?.x)||!Number.isFinite(dest?.y)||!rect.contains(dest.x,dest.y))throw Error('Destino de movimento inválido.');
  const from=position(token);
  if(from.x!==data.origin?.x||from.y!==data.origin?.y)throw Error('A posição do token mudou. Tente mover novamente.');
  const regions=movementRegions(token,dest);
  const update='flags.'+MODULE_ID+'.regionMovement.status';
  await message.update({[update]:'running'});
  let fraction=1;
  const checks=[],notes=[];
  for(const region of regions){
    const {zone,effect,occurrence,scale,shadows}=region;
    const requested=Math.hypot(dest.x-from.x,dest.y-from.y)/scale;
    if(requested===0)continue;
    let check=zone.checks.find(entry=>entry.token===token.id&&entry.occurrence===occurrence);
    const web=zone.kind==='web';
    if(!check&&web){
      const previous=zone.checks.find(c=>c.token===token.id);
      let failures=previous?.failures??0,success=false;
      if(!zone.failureLimit||failures<zone.failureLimit){
        const skill=token.actor.items.find(it=>it.type==='Habilidade'&&it.name.trim().toLowerCase()==='escapar');
        success=skill?await rollSkillRank(skill)>=zone.escapeRank:await foundry.applications.api.DialogV2.confirm({window:{title:'Teia Viscosa · Escapar'},content:'<p>O alvo '+escape(token.name)+' passou no teste de Escapar resolvido pela mesa?</p>'});
        failures=success?0:failures+1;
      }
      check={token:token.id,occurrence,success,spent:0,failures};
      await recordCheck(effect,zone,check);
    }
    if(!check){
      const outcome=shadows||zone.roll===false?{success:true}:await token.actor._rollResistencia(zone.testForce??zone.level,'Física',{whisper:message.whisper});
      if(typeof outcome?.success!=='boolean')throw Error('O sistema não retornou o resultado de RF.');
      check={token:token.id,occurrence,success:outcome.success,spent:0};
      await recordCheck(effect,zone,check);
    }
    if(!check.success)fraction=0;
    else{
      const base=baseMovement(token.actor),cap=web||shadows?base-zone.slow:base*zone.percent/100;
      fraction=Math.min(fraction,Math.max(0,cap-check.spent)/requested);
    }
    checks.push({effect,zone,check,requested});
    notes.push(web?(check.success?'Escapou nesta rodada · movimento −'+zone.slow+' m':'Preso na teia · falhas seguidas: '+check.failures):shadows?'Prisão das Sombras · movimento −'+zone.slow+' m':check.success?(zone.roll===false?'Sem teste · VB a ':'RF bem-sucedida · VB a ')+zone.percent+'%':'Falhou na RF · sem movimento nesta rodada');
  }
  if(fraction>0){
    await commitWallMovement(token,{x:from.x+(dest.x-from.x)*fraction,y:from.y+(dest.y-from.y)*fraction},{tagmarRegionResolved:true});
    const arrived=position(token);
    const actual=Math.hypot(arrived.x-from.x,arrived.y-from.y);
    const intended=Math.hypot(dest.x-from.x,dest.y-from.y);
    if(actual>0)for(const {effect,zone,check,requested} of checks)
      await recordCheck(effect,zone,{...check,spent:check.spent+requested*(actual/intended)});
  }
  await message.update({[update]:'done',content:'<p>'+escape(token.name)+' · '+escape(notes.join(' · ')||'movimento liberado')+'</p>'});
}

export function registerInviolableMovement(enqueue,primary){
  Hooks.on('preUpdateToken',(token,changes,options)=>{
    if(!token.actor||token.parent?.id!==canvas.scene?.id||!['x','y'].some(key=>Object.hasOwn(changes,key))||
      game.user.isGM&&(options?.tagmarRegionResolved||options?.fairyRayPush||options?.teleport))return;
    const destination=position(token,changes);
    const areas=movementRegions(token,destination);
    if(!areas.length)return;
    const label=areas.some(entry=>entry.zone.kind==='web')?'Teia Viscosa':areas.every(entry=>entry.shadows)?'Prisão das Sombras':'Região Inviolável';
    const gm=primary();
    if(!gm){ui.notifications.warn('O mestre precisa estar conectado para resolver '+label+'.');return false;}
    void ChatMessage.create({
      content:'<p>'+label+' · aguardando resolução de movimento.</p>',
      whisper:[...new Set([game.user.id,...game.users.filter(user=>user.isGM).map(user=>user.id)])],
      flags:{[MODULE_ID]:{regionMovement:{sceneId:token.parent.id,tokenId:token.id,
        origin:position(token),destination,status:'pending'}}}
    }).catch(error=>ui.notifications.error(error.message));
    return false;
  });
  Hooks.on('createChatMessage',message=>{
    if(message.getFlag(MODULE_ID,'regionMovement')?.status!=='pending'||primary()?.id!==game.user.id)return;
    void enqueue(async()=>{
      try{await resolveRegionMovement(message);}
      catch(error){await message.update({['flags.'+MODULE_ID+'.regionMovement.status']:'rejected',content:'<p>'+escape(error.message)+'</p>'});}
    });
  });
}
