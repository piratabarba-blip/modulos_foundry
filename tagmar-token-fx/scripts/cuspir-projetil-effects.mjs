import {MODULE_ID} from './core.mjs';
import {battleInScene} from './battle-grants.mjs';
import {applyAmuletLoss} from './amulet.mjs';
import {enforcePeace} from './peace-area.mjs';
import {center} from './resistance-areas.mjs';

const flag='flags.'+MODULE_ID+'.spellTimer.spitShots';
const energy=(actor,key)=>key+(actor.type==='NPC'?'_npc':'');

function roundKey(scene){
  const combat=battleInScene(scene);
  return combat?combat.id+':'+combat.round:'world:'+Math.floor(game.time.worldTime/15);
}

export async function spendSpitShot(conjured,scene){
  const shot=conjured?.attack.spit;
  if(!shot)return;
  const round=roundKey(scene),old=conjured.effect.getFlag(MODULE_ID,'spellTimer')?.spitShots;
  const count=old?.round===round?old.count:0;
  if(count>=shot.shots)throw Error('Você atingiu o limite de dardos desta rodada.');
  await conjured.effect.update({[flag]:{round,count:count+1}});
}

export async function resistSpit(actor,force,whisper){
  const result=await actor._rollResistencia(force,'Magía',{whisper});
  if(typeof result?.success!=='boolean')throw Error('A ficha não retornou o resultado da RM do dardo.');
  return result.success;
}

export function spitSecondaryTargets(source,target,scene,reach=2){
  const scale=scene.grid.size/scene.grid.distance,radius=reach*scale;
  const origin=center(source.document),hit=center(target.document);
  if(!origin||!hit)return [];
  const dx=hit.x-origin.x,dy=hit.y-origin.y,length=Math.hypot(dx,dy);
  if(!(radius>0&&length>0))return [];
  const ux=dx/length,uy=dy/length,result=[];
  for(const document of scene.tokens){
    if(!document.actor||document.actor.uuid===target.actor.uuid||document.actor.uuid===source.actor.uuid)continue;
    const position=center(document);
    if(!position)continue;
    const rx=position.x-hit.x,ry=position.y-hit.y;
    const along=rx*ux+ry*uy;
    const width=(Math.abs(uy)*document.width+Math.abs(ux)*document.height)*scene.grid.size/2;
    if(along>0&&along<=radius+0.001&&Math.abs(rx*uy-ry*ux)<=width+0.001)result.push({token:document,along});
  }
  const dedup=new Map();
  for(const {token} of result.sort((a,b)=>a.along-b.along))if(!dedup.has(token.actor.uuid))dedup.set(token.actor.uuid,token);
  return [...dedup.values()];
}

export async function spitAfterHit({source,target,scene,damage,result,beforeEF,beforeEH,force,message,shot={}}){
  const actor=target.actor,ef=energy(actor,'ef'),eh=energy(actor,'eh');
  const hitBody=actor.system[ef].value<beforeEF,hitHeroic=result.percent>=100&&actor.system[eh].value<beforeEH;
  if(!(damage>0&&(hitBody||hitHeroic)))return null;
  if(shot.pierceEF!==0)await actor.update(applyAmuletLoss(actor,{['system.'+ef+'.value']:actor.system[ef].value-(shot.pierceEF??3)}));
  const reduced=Math.floor(damage*(shot.piercePercent??75)/100);
  if(!reduced)return 0;
  const secondary=spitSecondaryTargets(source,target,scene,shot.pierceLength);
  const peace=await enforcePeace(scene,source.document,secondary,{attack:true,whisper:message.whisper});
  let affected=0;
  for(const token of secondary){
    if(peace.has(token.id)||await resistSpit(token.actor,force,message.whisper))continue;
    await token.actor._aplicarDano({valor:reduced,isCura:false,curaTipo:null,isCritico:false},token.object);
    affected++;
  }
  if(affected){
    await ChatMessage.create({whisper:message.whisper,speaker:ChatMessage.getSpeaker({actor:source.actor}),
      content:'<p>Cuspir Projétil · '+reduced+' de dano em '+affected+' alvo(s) atrás do primeiro.</p>'});
  }
  return affected;
}
