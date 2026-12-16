import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {weaponMeleeReach} from './ganis-weapon.mjs';

const cataloguePacks=['criando-fichas-t3er','terras-selvagens-t3er'];
const rangedGroups=new Set(['PpA','PpB']);
const thrownGroups=new Set(['CLD','PmA']);
const physicalGroups=new Set(['CI','CL','CLD','EL','CmE','CmM','EM','PmA','PmL','CpE','CpM','EP','PP','PpA','PpB']);
const escape=value=>foundry.utils.escapeHTML(String(value));

function isTemplate(weapon){
  return weapon.type==='Combate'&&physicalGroups.has(weapon.system?.tipo)&&!thrownGroups.has(weapon.system.tipo)&&
    (!rangedGroups.has(weapon.system.tipo)||/arco|besta/iu.test(weapon.name))&&
    !weapon.flags?.[MODULE_ID]?.conjuredWeapon&&!weapon.flags?.tagmarSync?.healTarget;
}

export async function manaWeaponCatalogue(actor){
  const groups=await Promise.all(cataloguePacks.map(async name=>{
    const pack=game.packs.get(game.system.id+'.'+name);
    if(!pack)return [];
    const index=await pack.getIndex({fields:['system.tipo']});
    return Array.from(index).filter(isTemplate).map(row=>({uuid:row.uuid??'Compendium.'+pack.collection+'.Item.'+row._id,name:row.name}));
  }));
  const names=new Map();
  for(const row of [...actor.items.filter(isTemplate),...groups.flat()]){
    const key=row.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR');
    if(!names.has(key))names.set(key,{uuid:row.uuid,name:row.name});
  }
  return [...names.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}

export function manaTemplatesField(rule,catalogue){
  const max=Math.max(0,...Object.values(rule.variants??{}).map(mode=>mode.manaBlade?.kind==='create'?mode.manaBlade.weapons:0));
  if(!max)return '';
  const choices=['<option value="">Escolha uma arma</option>',...catalogue.map(row=>
    '<option value="'+escape(row.uuid)+'">'+escape(row.name)+'</option>')].join('');
  return '<fieldset data-mana-templates hidden><legend>Formas das armas de mana</legend>'+
    Array.from({length:max},(_,i)=>'<label>Arma '+(i+1)+'<select data-mana-template>'+choices+'</select></label>').join('')+
    '</fieldset>';
}

export function manaTemplateSelection(row,profile){
  if(profile?.kind!=='create')return [];
  return [...row.querySelectorAll('[data-mana-template]')].slice(0,profile.weapons).map(field=>field.value);
}

export async function manaWeaponAttacks(item,profile,templates){
  if(!Array.isArray(templates)||templates.length!==profile.weapons)throw Error('Confira as formas das armas.');
  const table=[100,75,50,25].map(percent=>Math.ceil(profile.damage*percent/100));
  const chosen=await Promise.all(templates.map(uuid=>typeof uuid==='string'&&uuid?fromUuid(uuid):null));
  return chosen.map(weapon=>{
    if(!weapon||!isTemplate(weapon)||(weapon.actor?.uuid!==item.actor.uuid&&
      !cataloguePacks.some(name=>weapon.pack===game.system.id+'.'+name)))
      throw Error('Escolha uma arma de referência autorizada.');
    const tipo=weapon.system.tipo,projectile=rangedGroups.has(tipo);
    const ranged=Number(String(weapon.system.alcance??'').match(/\d+(?:[,.]\d+)?/)?.[0]?.replace(',','.'));
    if(projectile&&(!Number.isFinite(ranged)||ranged<=0))throw Error('Informe o alcance da arma de disparo.');
    return {
      label:weapon.name,damage:table,bonusDamage:profile.bonusDamage==='none'?'':(profile.bonusDamage??'AUR'),projectile,
      range:projectile?ranged:weaponMeleeReach({system:weapon.system,actor:item.actor}),
      useCastForce:true,
      requiresProjectiles:projectile
    };
  });
}


export async function spectralArmorDuration(item,level){
  let remaining=0;
  for(const effect of item.actor.effects){
    const timer=effect.getFlag(MODULE_ID,'spellTimer');
    if(effect.disabled||effect.isSuppressed||timer?.expired||!Number.isSafeInteger(timer?.effectLevel)||
      timer.effectLevel<level||!Number.isFinite(timer?.endsAt))continue;
    const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
    if(!Number.isFinite(now)||timer.endsAt<=now)continue;
    const source=timer.source?await fromUuid(timer.source):null;
    if(source?.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR')==='armadura espectral')
      remaining=Math.max(remaining,timer.endsAt-now);
  }
  return remaining;
}
