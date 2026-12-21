import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {auraDamageAt,auraDamageOn,absorbElement} from './elemental-protection.mjs';
import {applyAmuletLoss} from './amulet.mjs';
import {calendarNow} from './timers.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const resource=(actor,key)=>key+(actor.type==='NPC'?'_npc':'');
const valid=(effect,time)=>{
  const state=timer(effect);
  return !effect.disabled&&!state?.expired&&(!Number.isFinite(state?.endsAt)||state.endsAt>(state.clock==='world'?game.time.worldTime:time));
};

export async function fieldDamage(actor,damage,mode) {
  const eh=resource(actor,'eh'),ef=resource(actor,'ef'),hero=Number(actor.system[eh]?.value);
  if(!Number.isFinite(hero))return 0;
  const key=mode==='direct-ef'?ef:hero>0?eh:mode==='toxic'?ef:null;
  if(!key)return 0;
  const old=Number(actor.system[key]?.value);
  if(!Number.isFinite(old))return 0;
  const cover=game.modules.get('tagmar-token-fx')?.api?.redirectCoverage;
  if(cover&&damage>0)damage=await cover(actor,damage);
  const loss=key===eh?Math.min(old,damage):damage;
  if(loss>0){
    const changes={['system.'+key+'.value']:old-loss};
    await actor.update(mode==='direct-ef'?applyAmuletLoss(actor,changes):changes);
    return old-Number(actor.system[key]?.value);
  }
  return loss;
}

// Entrada e pulsos recebem o dano bruto. O acerto inicial em casts.mjs já foi ajustado.
export async function pulseFieldDamage(actor,token,rule) {
  const mode=rule.darkField||rule.followDarkField?'direct-ef':rule.periodicDamageMode;
  const element=rule.damageElement;
  const traits=[...(rule.damageTraits??[]),...(rule.nonmagicalPower?[]:['spell'])];
  const hit=element?await absorbElement(actor,element,rule.damage,traits):{damage:rule.damage};
  if(hit.damage>0){
    if(mode)hit.damage=await fieldDamage(actor,hit.damage,mode);
    else await actor._aplicarDano({valor:hit.damage,resolvedDamageType:element,isCura:false,curaTipo:null,isCritico:false},token.object??token);
  }
  return hit;
}

export function fieldCombat(scene){
  return game.combats.find(combat=>combat.started&&(combat.scene?.id??combat.sceneId)===scene?.id);
}
export function fieldExposureStamp(scene,start){
  const combat=fieldCombat(scene);
  return combat?combat.id+':'+combat.round:'world:'+Math.floor((game.time.worldTime-start)/15);
}

export async function pulseElementalAura(area,scene,token,sourcePoint,targetPoint){
  const scale=scene.grid.size/scene.grid.distance;
  const aura=area.config.auraElemental;
  if(!aura||!(scale>0)||!sourcePoint||!targetPoint)return {damage:0,absorbed:0};
  const distance=Math.hypot(targetPoint.x-sourcePoint.x,targetPoint.y-sourcePoint.y)/scale;
  const damage=auraDamageAt(distance,area.config.distance,aura.damage,aura);
  return auraDamageOn(token.actor,token.object??{document:token,center:targetPoint},aura.element,damage);
}

function wards(scene) {
  const calendar=calendarNow(game);
  const actors=new Map([...game.actors,...scene.tokens.map(token=>token.actor)].filter(Boolean).map(a=>[a.uuid,a]));
  return [...actors.values()].flatMap(actor=>actor.effects.filter(e=>{
    const state=timer(e);
    return state?.scenePoint?.sceneId===scene.id&&state.antimagic?.radius&&valid(e,calendar);
  }).map(timer));
}

export function checkAntimagicSpacing(scene,point,spacing=20) {
  if(!spacing)return;
  const scale=scene.grid.size/scene.grid.distance;
  if(wards(scene).some(ward=>Math.hypot(ward.scenePoint.x-point.x,ward.scenePoint.y-point.y)<=spacing*scale+0.001))
    throw Error('O novo campo deve ficar a mais de '+spacing+' metros de outro campo de Anulação Mística.');
}

export function antimagicAt(scene,token,actor,name,level) {
  const breaker=name.trim().normalize('NFC').toLocaleLowerCase('pt-BR')==='quebra de encantos';
  const blocks=rule=>breaker&&rule.allowBreak!==false?level<rule.level:level<=rule.level;
  const calendar=calendarNow(game),scale=scene.grid.size/scene.grid.distance;
  if(actor.effects.some(e=>{
    const rule=timer(e)?.antimagic;
    return rule&&!rule.radius&&valid(e,calendar)&&blocks(rule);
  }))return true;
  return wards(scene).some(({scenePoint,antimagic})=>blocks(antimagic)&&
    Math.hypot(scenePoint.x-token.center.x,scenePoint.y-token.center.y)<=antimagic.radius*scale+0.001);
}

export async function drawCataclysmKarma(targets,force,whisper) {
  let drained=0;
  for(const token of targets){
    const actor=token.actor,key=resource(actor,'karma'),available=Number(actor.system[key]?.value);
    if(!Number.isFinite(available)||available<1)continue;
    const result=await spellResistance(actor,force,'Magía',{whisper});
    if(typeof result?.success!=='boolean')throw Error('A RM do doador não retornou resultado.');
    if(result.success)continue;
    await actor.update({['system.'+key+'.value']:available-1});
    drained++;
  }
  return drained;
}
