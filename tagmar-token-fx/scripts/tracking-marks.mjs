import {center} from './resistance-areas.mjs';
import {calendarNow} from './timers.mjs';
import {MODULE_ID} from './core.mjs';

function activeTimer(effect){
  const timer=effect.getFlag(MODULE_ID,'spellTimer');
  if(!timer||effect.disabled||effect.isSuppressed||timer.expired)return null;
  const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(now)&&Number.isFinite(timer.endsAt)&&now>=timer.endsAt?null:timer;
}

function tattooPresent(mark){
  const target=game.scenes.get(mark.sceneId)?.tokens.get(mark.targetId)?.actor??
    (mark.targetUuid?.startsWith('Actor.')?game.actors.get(mark.targetUuid.split('.')[1]):null);
  return !target||target.effects.some(effect=>activeTimer(effect)?.useKey===mark.tattooKey);
}

export function validateArcaneLimit(caster,profile,target){
  if(!target||target.uuid===caster.uuid)throw Error('Marque outra pessoa para criar o elo.');
  const marks=caster.effects.map(activeTimer).map(timer=>timer?.trackMark)
    .filter(mark=>mark?.kind==='arcane'&&tattooPresent(mark));
  if(marks.some(mark=>mark.targetUuid===target.uuid))return;
  if(profile.limit>0&&marks.length>=profile.limit)throw Error('Este nível permite até '+profile.limit+' elo(s) arcano(s) ativo(s).');
}

export function makeTrackMark(profile,scene,source,target){
  return {...profile,sceneId:scene.id,sourceId:source.id,targetId:target.id,targetUuid:target.actor.uuid,
    ...(profile.kind==='arcane'?{tattooKey:'arcane-tattoo-'+source.actor.uuid}:{})};
}

export function arcaneTattooConfig(config,caster){
  return {reviewedLevel:config.reviewedLevel,longDuration:config.longDuration,duration:config.duration,unit:config.unit,
    effectName:'Marca Arcana · tatuagem',effectNote:'Tatuagem vinculada ao evocador. Pode ser desfeita por Quebra de Encantos.',
    arcaneTattoo:true,useKey:'arcane-tattoo-'+caster.uuid};
}

export function canRemoveTracking(timer,user=game.user){
  return !!user?.isGM||(!timer?.arcaneTattoo&&!timer?.hunterScar&&!['arcane','hunter'].includes(timer?.trackMark?.kind));
}

function distanceStatus(mark,distance){
  if(mark.detail==='meters')return Math.round(distance)+' m.';
  if(mark.detail==='fifty')return distance<50?'A menos de 50 m.':'A aproximadamente '+Math.round(distance/50)*50+' m.';
  if(mark.detail==='km')return distance<1000?'A menos de 1 km.':'A aproximadamente '+Math.round(distance/1000)+' km.';
  if(mark.detail==='arcane')return distance<=(mark.close??50)?'Muito próximo.':distance<=(mark.far??100)?'Perto.':'Longe.';
  if(mark.detail==='coarse')return distance<=mark.near/2?'Muito perto.':distance<=mark.near?'Perto.':'Longe.';
  return '';
}

export function trackingStatus(mark) {
  if(mark.kind==='arcane'&&!tattooPresent(mark))return 'A tatuagem foi desfeita.';
  const scene=game.scenes.get(mark.sceneId);
  const source=scene?.tokens.get(mark.sourceId),target=scene?.tokens.get(mark.targetId);
  if(!source||!target)return 'Consulte a mesa para localizar o alvo fora da cena.';
  if(mark.kind==='hunter'&&!target.actor?.effects.some(effect=>activeTimer(effect)?.hunterScar?.caster===source.actor?.uuid))return 'A cicatriz não está mais ativa.';
  const origin=center(source),end=center(target),scale=scene.grid.size/scene.grid.distance;
  if(!origin||!end||!Number.isFinite(scale)||scale<=0)return 'A escala da cena não permite calcular a proximidade.';
  const dx=end.x-origin.x,dy=end.y-origin.y;
  const distance=Math.hypot(dx,dy)/scale;
  if(Number.isFinite(mark.range)&&distance>mark.range)return 'A marca está fora do alcance.';
  if(distance<0.001)return 'A marca está no mesmo ponto.';
  const details=[distanceStatus(mark,distance)];
  if(mark.near&&distance<=mark.near)details.push('Dentro do limiar de '+(mark.near>=1000?mark.near/1000+' km':mark.near+' m')+'.');
  if(mark.direction&&mark.direction!=='none'||mark.bearing){
    const degrees=(Math.round(Math.atan2(dx,-dy)*180/Math.PI)+360)%360;
    const direction=['Norte','Nordeste','Leste','Sudeste','Sul','Sudoeste','Oeste','Noroeste'][Math.round(degrees/45)%8];
    details.push('Direção da marca no mapa: '+direction+(mark.direction==='coarse'?'.':' ('+degrees+'° a partir do norte).'));
  }
  return details.filter(Boolean).join(' ')||'A marca está dentro do alcance.';
}

