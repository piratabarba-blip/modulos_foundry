import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';

const normalized=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const groups=new Set(['CI','CL','CLD','EL','CmE','CmM','EM','PmA','PmL','CpE','CpM','EP','PP','PpA','PpB']);
const rangedGroups=new Set(['CLD','PmA','PpA','PpB']);
const metres=value=>{
  const match=String(value??'').trim().match(/^(\d+(?:[,.]\d+)?)\s*m?$/i);
  return match?Number(match[1].replace(',','.')):0;
};

export function ganisWeaponRank(actor,profile){
  const rank=Number(actor.system.grupos?.[profile.tipo]);
  return Number.isFinite(rank)&&rank>0?rank:profile.npcRank??0;
}

function weaponProfile(weapon){
  const {tipo,bonus,def_l,def_m,def_p,nivel,forca_min}=weapon.system;
  return {tipo,bonus,def_l,def_m,def_p,forca_min,
    ...(weapon.actor.type==='NPC'&&Number(nivel)>0?{npcRank:Number(nivel)}:{})};
}

const lab=()=>fxEnabled();
function trained(weapon){
  return weapon.type==='Combate'&&groups.has(weapon.system.tipo)&&!weapon.getFlag(MODULE_ID,'conjuredWeapon')&&
    (lab()||ganisWeaponRank(weapon.actor,weaponProfile(weapon))>0);
}

export function ganisWeaponField(item,rule,escape){
  if(!rule.ganisWeapon)return '';
  const options=item.actor.items.filter(trained).map(weapon=>
    '<option value="'+escape(weapon.id)+'">'+escape(weapon.name)+'</option>');
  return '<label>Arma de referência<select data-ganis-weapon required><option value="">Escolha uma arma</option>'+options.join('')+'</select></label>';
}

export function weaponMeleeReach(weapon){
  const race=normalized(weapon.actor.system.raca?.value??weapon.actor.system.raca);
  const reachText=normalized(weapon.system.descricao).match(/alcance corporal por raca:\s*([^<]*(?:<[^>]+>[^<]*)*)/i)?.[1]??'';
  const matches=[...reachText.matchAll(/(?:^|[;>])\s*(pequenino|anao|elfo|meio[- ]elfo|humano)\s+(x|\d+(?:[,.]\d+)?)\s*m?/g)];
  const reach=matches.find(match=>match[1].replace(' ','-')===race)?.[2];
  if(reach==='x'&&!lab())throw Error('O tamanho dessa arma é incompatível com a raça da ficha.');
  return metres(reach)||2;
}

export function ganisAttacks(actor,id,attack){
  const weapon=typeof id==='string'?actor.items.get(id):null;
  if(!weapon||!trained(weapon))throw Error('Escolha na ficha uma arma que o evocador sabe manejar.');
  const custom=attack.unlimitedRange||attack.inheritReach===false;
  const range=custom?attack.range:weaponMeleeReach(weapon);
  const ranged=custom&&rangedGroups.has(weapon.system.tipo)?attack.range:metres(weapon.system.alcance),profile=weaponProfile(weapon);
  const base={...attack,weaponProfile:profile,label:weapon.name+' de '+attack.material};
  if(rangedGroups.has(profile.tipo)){
    if(!ranged&&!custom)throw Error('Informe o alcance à distância na arma de referência.');
    return [{...base,range:ranged,projectile:true}];
  }
  const melee={...base,range};
  return ranged?[melee,{...base,label:base.label+' · arremesso',range:custom?range:ranged,projectile:true}]:[melee];
}
