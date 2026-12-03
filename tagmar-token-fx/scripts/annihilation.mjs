import {weaponMeleeReach} from './ganis-weapon.mjs';

const meleeGroups=new Set(['CI','CL','EL','CmE','CmM','EM','PmL','CpE','CpM','EP','PP']);
const isMeleeWeapon=item=>item?.type==='Combate'&&meleeGroups.has(item.system.tipo);

export function meleeSpellWeaponField(item,rule,escape){
  if(!rule.annihilation&&!rule.spiritDrain)return '';
  const options=item.actor.items.filter(isMeleeWeapon).map(weapon=>
    '<option value="'+escape(weapon.id)+'">'+escape(weapon.name)+'</option>');
  return '<label hidden>Arma corpo a corpo<select data-melee-spell-weapon data-annihilation-weapon><option value="">Escolha uma arma</option>'+options.join('')+'</select></label>';
}

export function selectMeleeSpellWeapon(actor,id){
  const weapon=typeof id==='string'?actor.items.get(id):null;
  if(!isMeleeWeapon(weapon))throw Error('Escolha uma arma corpo a corpo da ficha do evocador.');
  return weapon;
}

export function assertMeleeReach(source,target,scale,reach){
  if(!source||!target?.center||Math.hypot(source.center.x-target.center.x,source.center.y-target.center.y,
    (source.document.elevation-target.document.elevation)*scale)>reach*scale+0.001)
    throw Error('O alvo precisa estar ao alcance corpo a corpo de '+reach+' m.');
}

export function annihilationAttack(actor,mode,weaponId,source,target,scale){
  const deity=String(actor.system.deus?.value??actor.system.deus??'').trim().toLocaleLowerCase('pt-BR');
  if(deity!=='crezir')throw Error('Aniquilação exige um sacerdote com Crezir como divindade na ficha.');
  if(mode==='wave')return null;
  let weapon;
  if(mode==='armed'){
    weapon=selectMeleeSpellWeapon(actor,weaponId);
  }else{
    weapon=actor.items.find(item=>item.type==='Combate'&&item.system.tipo==='CD'&&item.name.trim().toLocaleLowerCase('pt-BR')==='combate desarmado');
    weapon??={type:'Combate',actor,system:{tipo:'CD',nivel:actor.system.grupos?.CD??0,bonus:'AGI',bonus_magico:0,def_l:3,def_m:-1,def_p:-4}};
  }
  assertMeleeReach(source,target,scale,Math.min(8,mode==='armed'?weaponMeleeReach(weapon):2));
  return weapon;
}
