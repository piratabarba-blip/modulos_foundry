import {MODULE_ID} from './core.mjs';

export const motions={cut:'Corte',thrust:'Perfuração',strike:'Pancada',projectile:'Projétil',bite:'Mordida',claw:'Garra',target:'Direto no alvo'};
export const actions={
  cut:'jb2a.greatsword.melee.standard.white',thrust:'jb2a.spear.melee.01.white.0',
  strike:'jb2a.greatclub.standard.white',projectile:'jb2a.arrow.physical.white.01',
  bite:'jb2a.bite.400px.red',claw:'jb2a.claws.400px.red',target:''
};
export const elements=['ordinaryWeapon','magicWeapon','livingStrike','impact','fire','heat','cold','lightning','acid','water','earth','air','infernal','light','magic','nature','mineral','plant'];
export const physical={auto:'Conforme a arma',boneCut:'Corte',pierce:'Perfuração',boneCrush:'Esmagamento',none:'Nenhum'};
export const isAttack=item=>item?.type==='Combate'&&!item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode;
export const optionsFor=item=>isAttack(item)?item.getFlag(MODULE_ID,'attackFx'):null;
export function attackElement(item){
  const type=optionsFor(item)?.element;
  return elements.includes(type)?type:null;
}
export function applyPhysical(item,traits){
  const type=optionsFor(item)?.physical;
  if(!Object.hasOwn(physical,type)||type==='auto')return traits;
  const rest=traits.filter(t=>!Object.hasOwn(physical,t));
  if(type!=='none')rest.push(type);
  return rest;
}
const profile=(motion,action=actions[motion])=>({
  motion,action,projectile:motion==='projectile',impact:['bite','claw'].includes(motion)?'':'jb2a.impact.001.blue',
  critical:'jb2a.impact.004.blue',miss:'',scale:1
});
export function physicalProfile(item){
  const name=item.name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
  if(/^(mordida|morder|presas?|picada|bicada)\b/.test(name))return profile('bite');
  if(/^(garras?|arranhar|patada)\b/.test(name))return profile('claw');
  if(/^(machadinha|machado|axa)\b/.test(name))return profile('cut',name.startsWith('machadinha')?'jb2a.handaxe.melee.standard.white':'jb2a.greataxe.melee.standard.white');
  if(/^(adaga|punhal|faca|katar)\b/.test(name))return profile('thrust','jb2a.dagger.melee.02.white');
  if(/^(martelo|marreta)\b/.test(name))return profile('strike','jb2a.hammer.melee.01.white.0');
  if(/^(maca|mangual)\b/.test(name))return profile('strike','jb2a.mace.melee.01.white.0');
  if(/^(tridente|lanca|arpao)\b/.test(name))return profile('thrust');
  if(/^(besta|balesta|balestra)\b/.test(name))return profile('projectile','jb2a.bolt.physical.orange');
  if(/^(arco|zarabatana)\b/.test(name))return profile('projectile');
  if(/^(combate desarmado|punho|soco|chute|manopla|coice|cabecada)\b/.test(name))return profile('strike','jb2a.unarmed_strike.physical.01.blue');
  if(/^(halito|sopro) /.test(name)){
    if(/fogo|flamejante|infernal/.test(name))return profile('projectile','jb2a.breath_weapons.fire.cone.orange.01');
    if(/gelado|congelante|frio/.test(name))return profile('projectile','jb2a.breath_weapons.cold.cone.blue');
    if(/eletrico/.test(name))return profile('projectile','jb2a.breath_weapons.lightning.line.blue');
    if(/acido/.test(name))return profile('projectile','jb2a.breath_weapons.acid.line.green');
  }
  if(/\b(espad\w*|montante|cimitarra|gladio|sabre|florete|rapieira|sax|alfanje|katana)\b/.test(name))return profile('cut');
  const group=item.system.tipo?.split('/')[0];
  if(['CmE','CpE','CL'].includes(group))return profile('cut');
  if(['CmM','CpM'].includes(group))return profile('cut','jb2a.greataxe.melee.standard.white');
  if(['EL','EM','EP'].includes(group))return profile('strike');
  if(['PmA','PpA','PpB'].includes(group))return profile('projectile');
  if(group==='PmL')return profile('thrust');
  // Ataques especiais sem animação própria usam somente o impacto.
  return profile('target');
}
