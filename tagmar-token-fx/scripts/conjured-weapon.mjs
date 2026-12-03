import {ganisWeaponRank} from './ganis-weapon.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const quarterstaff={tipo:'EL',bonus:'AGI',forca_min:-1,def_l:2,def_m:-1,def_p:-3};
const quarterstaffLevel=actor=>Math.max(0,Number(actor.system.grupos?.EL)||0);
const marker=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const weaponState=item=>item?.getFlag(MODULE_ID,'conjuredWeapon');
const currentTime=timer=>timer.clock==='world'?game.time.worldTime:calendarNow(game);
const expired=(effect,state)=>effect.disabled||state.expired||!Number.isFinite(state.endsAt)||
  (currentTime(state)!==null&&state.endsAt<=currentTime(state));

export function activeConjuration(item){
  const projected=weaponState(item);
  if(!projected)return null;
  const effect=item.actor?.effects.get(projected.effectId),state=marker(effect);
  if(!state?.conjuredWeapon||state.source!==projected.source||expired(effect,state))
    throw Error('A arma conjurada já se dissipou.');
  if(currentTime(state)===null)throw Error('Ative o calendário para conferir a duração da arma conjurada.');
  const attack=state.conjuredWeapon.attacks[projected.index];
  if(!attack)throw Error('Ataque conjurado indisponível.');
  return {effect,attack,target:state.conjuredWeapon.target,consumeOnHit:state.conjuredWeapon.consumeOnHit,force:state.conjuredWeapon.force??state.effectLevel};
}

function addAttributeDamage(damage,actor,attack){
  if(!attack.bonusDamage)return damage;
  const modifier=Number(actor.system.atributos?.[attack.bonusDamage])||0;
  return Object.fromEntries(Object.entries(damage).map(([key,value])=>[key,Math.max(0,value+modifier)]));
}

export async function refreshConjuredDamage(item,state){
  const attack=state?.attack;
  if(attack?.profile==='quarterstaff'&&item.system.nivel!==quarterstaffLevel(item.actor))
    await item.update({'system.nivel':quarterstaffLevel(item.actor)});
  if(attack?.weaponProfile){
    const rank=ganisWeaponRank(item.actor,attack.weaponProfile);
    if(rank<=0&&!attack.allowUntrained)throw Error('O evocador precisa saber manejar a arma de Ganis.');
    if(item.system.nivel!==rank)await item.update({'system.nivel':rank});
  }
  if(attack?.requiresProjectiles&&!(Number(item.system.municao)>0))throw Error('Carregue munição na arma de mana antes de disparar.');
  if(!attack?.bonusDamage)return;
  const expected=addAttributeDamage(damageTable(attack.damage),item.actor,attack);
  if(Object.entries(expected).some(([key,value])=>item.system.dano[key]!==value))await item.update({'system.dano':expected});
}

function damageTable(values){
  const table=Object.fromEntries([...values].reverse().map((value,i)=>['d'+((i+1)*25),value]));
  for(let percent=125;percent<=300;percent+=25)table['d'+percent]=table.d100+(percent/25-4)*(table.d50-table.d25);
  return table;
}

export async function createConjuredWeapons(actor,spell,configuration,target,requestId,whisper,applyMarker,pay,force){
  const {attacks,consumeOnHit}=configuration.armament;
  const key='conjured:'+spell.name.normalize('NFC').toLocaleLowerCase('pt-BR');
  const state={key,attacks,consumeOnHit,force,target:target?.document.uuid??null};
  let column=force;
  if(configuration.armament.columnFromEffect)column=configuration.reviewedLevel;
  else if(configuration.manaBlade||configuration.armament.totalFromSpell)
      column=Number(spell.system.nivel)+(Number(actor.system.atributos?.AUR)||0)+(Number(spell.system.total?.valorKarma)||0);
  const previous=actor.effects.filter(effect=>!effect.disabled&&marker(effect)?.conjuredWeapon?.key===key);
  await applyMarker(actor,spell,{...configuration,markerKey:requestId,armamentState:state},null,requestId,whisper);
  const effect=actor.effects.find(entry=>marker(entry)?.markerKey===requestId&&entry.origin===spell.uuid);
  const items=attacks.map((attack,index)=>{
    const damage=damageTable(attack.damage);
    const adjusted=addAttributeDamage(damage,actor,attack);
    const profile=attack.profile==='quarterstaff'
      ?{...quarterstaff,nivel:quarterstaffLevel(actor),bonus_magico:attack.magicBonus}
      :attack.weaponProfile?{...attack.weaponProfile,nivel:ganisWeaponRank(actor,attack.weaponProfile),bonus_magico:0}
      :{tipo:'MAG',nivel:column??configuration.reviewedLevel};
    return {name:spell.name+(attack.label?' · '+attack.label:''),type:'Combate',img:spell.img,
      system:{...profile,bonus_dano:attack.bonusDamage??'',dano:adjusted,dano_base:damage,alcance:attack.range,
        ...(attack.dragonGrip?{descricao:configuration.effectNote}:{})},
      flags:{[MODULE_ID]:{conjuredWeapon:{effectId:effect.id,source:spell.uuid,index,...(attack.mundane?{mundane:true}:{})},
        ...(attack.spit?{jb2aFx:{enabled:true,automatic:true,file:'jb2a.arrow.physical.white.01',
          mode:'projectile',scale:0.65,opacity:80}}:{}),
        cast:{enabled:true,useType:attack.projectile?'ranged':'melee',resolution:'attack',shape:'targets',damageElement:attack.element}}}};
  });
  try{
    await actor.createEmbeddedDocuments('Item',items);
    await pay();
  }catch(error){
    await effect.delete();
    await pruneConjuredWeapons(actor);
    throw error;
  }
  if(previous.length){
    await actor.deleteEmbeddedDocuments('ActiveEffect',previous.map(entry=>entry.id));
    await pruneConjuredWeapons(actor);
  }
}

export function lightWeaponEligibility(actor,kind){
  const category=actor.flags?.tagmarSync?.categoryCode;
  if(['DE','MV'].includes(category))return true;
  if(kind==='divineArrow'&&['CC','AO'].includes(category))return true;
  if(actor.type==='Personagem'||['RC','AD','RS','RG','AG'].includes(category))return false;
  if(kind==='lightBlade'&&['CC','AO','EL','DR','DI','LI','CV','CM','CDT','HI'].includes(category))return false;
  if(kind==='divineArrow'&&['EL','CM','CDT','HI'].includes(category))return false;
  return null;
}

export async function validateConjuredTarget(state,source,targets,scene){
  if(!state)return;
  if(targets.length!==1||targets[0].actor.uuid===source.actor.uuid)throw Error('Marque um alvo para atacar com a arma conjurada.');
  const [target]=targets;
  if(state.target&&state.target!==target.document.uuid)throw Error('A lança só pode atacar o alvo escolhido na evocação.');
  const scale=scene.grid.size/scene.grid.distance;
  if(!Number.isFinite(scale)||scale<=0)throw Error('Confira a escala da cena.');
  if(Math.hypot(source.center.x-target.center.x,source.center.y-target.center.y)>state.attack.range*scale+0.001)
    throw Error('O alvo deve estar a até '+state.attack.range+' m.');
  const kind=state.attack.eligible;
  if(!kind)return;
  const eligible=lightWeaponEligibility(target.actor,kind);
  if(eligible===true)return;
  if(eligible===null){
    const name=foundry.utils.escapeHTML(target.name);
    const groups=kind==='lightBlade'?'demônio ou morto-vivo':'morto-vivo, sombrio, infernal ou artificial';
    const approved=await foundry.applications.api.DialogV2.confirm({window:{title:'Confirmar alvo da arma de luz'},
      content:'<p>'+name+' é '+groups+'?</p>',rejectClose:false});
    if(approved===true)return;
  }
  throw Error('A arma de luz não afeta este alvo.');
}

export async function pruneConjuredWeapons(actor){
  if(!actor?.items)return;
  const orphaned=actor.items.filter(item=>{
    const projected=weaponState(item);
    if(!projected)return false;
    const effect=actor.effects.get(projected.effectId),state=marker(effect);
    return !state?.conjuredWeapon||state.source!==projected.source||expired(effect,state);
  });
  if(orphaned.length)await actor.deleteEmbeddedDocuments('Item',orphaned.map(item=>item.id));
}
