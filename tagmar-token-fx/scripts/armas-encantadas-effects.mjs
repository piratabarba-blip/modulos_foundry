import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {necropotencyWard} from './necropotency-effects.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const fold=value=>String(value??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const escape=value=>foundry.utils.escapeHTML(String(value));

export function enchantEligible(weapon){
  return weapon?.type==='Combate'&&Boolean(weapon.system.tipo)&&weapon.system.tipo!=='MAG'&&
    !weapon.flags?.tagmarSync?.healTarget&&!weapon.flags?.tagmarSync?.healingMode&&
    !weapon.getFlag(MODULE_ID,'conjuredWeapon');
}

export function enchantableWeapons(source,marked){
  const actors=new Map([[source.uuid,source]]);
  for(const token of marked){
    if(token.actor)actors.set(token.actor.uuid,token.actor);
  }
  return [...actors.values()].flatMap(actor=>actor.items.filter(enchantEligible));
}

export function justiceCarriers(source,marked,scale){
  if(!source?.center||!(scale>0))return [];
  return marked.filter(token=>{
    if(!token?.actor||!token.center||token.document.parent.id!==source.document.parent.id)return false;
    const dx=Math.max(0,Math.abs(source.center.x-token.center.x)-(source.w+token.w)/2);
    const dy=Math.max(0,Math.abs(source.center.y-token.center.y)-(source.h+token.h)/2);
    return Math.hypot(dx,dy)<=2*scale+0.001;
  });
}

export function weaponEnchantmentField(item,rule,marked,source){
  const modes=[rule,...Object.values(rule.variants??{})];
  if(!modes.some(mode=>mode.justiceWeapon||mode.deathPronouncement||mode.bloodCurse||mode.manaBlade?.kind==='enchant'||mode.imbueSpirit))return '';
  const justice=modes.some(mode=>mode.justiceWeapon);
  const carriers=justice?justiceCarriers(source,marked,canvas.scene.grid.size/canvas.scene.grid.distance):marked;
  const weapons=enchantableWeapons(item.actor,modes.some(mode=>mode.deathPronouncement)?[]:carriers);
  return '<fieldset data-weapon-enchantment hidden><legend>Armas a encantar</legend>'+(justice?'<p>Sua arma ou a de um token marcado a até 2 m da borda do evocador.</p>':'')+
    (weapons.map(weapon=>'<label><input type="checkbox" value="'+escape(weapon.uuid)+'"> '+
      escape(weapon.name)+' · '+escape(weapon.actor.name)+'</label>').join('')||'<p>Nenhuma arma elegível.</p>')+'</fieldset>';
}

export function readWeaponEnchantment(row){
  return [...row.querySelectorAll('[data-weapon-enchantment] input:checked')].map(input=>input.value);
}

export function activeWeaponEnchantments(weapon){
  if(!enchantEligible(weapon))return [];
  return Array.from(weapon.actor.effects).flatMap(effect=>{
    const state=timer(effect),enchantment=state?.weaponEnchantment;
    if(!enchantment||enchantment.id!==weapon.id||effect.disabled||effect.isSuppressed||state.expired)return [];
    const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
    return Number.isFinite(now)&&now<state.endsAt?[enchantment]:[];
  });
}

export function manaEnchantmentBonus(weapon,field){
  return activeWeaponEnchantments(weapon).reduce((bonus,enchantment)=>['mana','imbue-spirit'].includes(enchantment.kind)?
    Math.max(bonus,enchantment[field]??0):bonus,0);
}

export function weaponEnchantmentsForHit(weapon){
  return activeWeaponEnchantments(weapon).filter(effect=>effect.kind==='blood').sort((a,b)=>b.penalty-a.penalty||b.rounds-a.rounds);
}

export function cancelsMundaneDamageRestriction(weapon){
  return activeWeaponEnchantments(weapon).some(effect=>effect.kind!=='justice');
}

export function resolveWeaponIds(tokens,source,ids,limit){
  if(!Array.isArray(ids)||!ids.length||ids.length>limit||new Set(ids).size!==ids.length)
    throw Error('Escolha de uma a '+limit+' armas distintas.');
  const eligible=new Map(enchantableWeapons(source,tokens).map(weapon=>[weapon.uuid,weapon]));
  const selected=ids.map(id=>eligible.get(id));
  if(selected.some(weapon=>!weapon))throw Error('A lista inclui uma arma fora do alcance ou indisponível.');
  return selected;
}

export async function attachWeaponEnchantment(weapons,spell,profile,kind,config,message,applyMarker){
  for(const weapon of weapons){
    await applyMarker(weapon.actor,spell,{
      ...config,useKey:'enchant-'+fold(spell.name)+'-'+weapon.id,
      effectName:spell.name+' · '+weapon.name,
      weaponEnchantment:{...profile,kind,id:weapon.id,spellUuid:spell.uuid}
    },null,message.id,message.whisper);
  }
}

export async function applyBloodCurseAfterHit({target,curse,beforeEF,beforeEH,result,message,applyMarker}){
  if(!curse||result.critical)return false;
  const actor=target.actor,suffix=actor.type==='NPC'?'_npc':'';
  const hitBody=actor.system['ef'+suffix]?.value<beforeEF;
  const hitHeroic=result.percent>=100&&actor.system['eh'+suffix]?.value<beforeEH;
  if(!hitBody&&!hitHeroic)return false;
  const spell=await fromUuid(curse.spellUuid);
  if(!spell||necropotencyWard(actor,spell,{}))return false;
  const useKey='blood-curse-penalty';
  const existing=actor.effects.find(effect=>timer(effect)?.useKey===useKey&&!effect.disabled&&!timer(effect).expired);
  const current=existing&&timer(existing);
  const penalty=Math.max(curse.penalty,Math.abs(current?.adjustments?.combat??0));
  const halve=curse.halveSpeed||current?.bonuses.some(row=>row.attribute==='VB');
  const speedAdjustment=current?.bonuses.find(row=>row.attribute==='VB')?.value??0;
  const speed=Number(actor.system.vb)-speedAdjustment;
  const reduction=halve&&Number.isFinite(speed)&&speed>0?-Math.ceil(speed/2):0;
  const rounds=Math.max(curse.rounds,current?.bloodCurseHit?.rounds??0);
  return applyMarker(actor,spell,{
    reviewedLevel:1,effectName:'Maldição de Sangue · penalidade',useKey,
    effectNote:'Penalidade renovada pelo acerto. RF e RM preservadas.',
    duration:rounds,unit:'rounds',bloodCurseHit:{rounds},
    combatModifier:-penalty,skillModifier:-penalty,resourceMode:'bonuses',
    bonuses:reduction?[{attribute:'VB',value:reduction}]:[]
  },target,message.id,message.whisper);
}
