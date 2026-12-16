import {fxEnabled} from './fx-enabled.mjs';
import {ganisWeaponRank} from './ganis-weapon.mjs';
import {MODULE_ID,edgeDistance} from './core.mjs';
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
  const previous=actor.effects.filter(effect=>!effect.disabled&&(marker(effect)?.conjuredWeapon?.key===key||
    configuration.immaterialForm?.fluid&&marker(effect)?.immaterialForm?.fluid));
  await applyMarker(actor,spell,{...configuration,markerKey:requestId,armamentState:state},null,requestId,whisper);
  const effect=actor.effects.find(entry=>marker(entry)?.markerKey===requestId&&entry.origin===spell.uuid);
  const items=attacks.map((attack,index)=>{
    const damage=damageTable(attack.damage);
    const adjusted=addAttributeDamage(damage,actor,attack);
    const f=attack.claw;
    const profile=f?{tipo:'CL',nivel:Number(spell.system.nivel),bonus:f.clawAttr==='none'?'':f.clawAttr,
      def_l:f.clawL,def_m:f.clawM,def_p:f.clawP,bonus_magico:0}
      :attack.profile==='quarterstaff'
      ?{...quarterstaff,nivel:quarterstaffLevel(actor),bonus_magico:attack.magicBonus}
      :attack.weaponProfile?{...attack.weaponProfile,nivel:ganisWeaponRank(actor,attack.weaponProfile),bonus_magico:0}
      :{tipo:'MAG',nivel:(configuration.immaterialForm?.fluid?attack.column:undefined)??column??configuration.reviewedLevel};
    return {name:spell.name+(attack.label?' · '+attack.label:''),type:'Combate',img:spell.img,
      system:{...profile,bonus_dano:attack.bonusDamage??'',dano:adjusted,dano_base:damage,alcance:attack.range,
        ...(attack.dragonGrip||attack.claw?{descricao:configuration.effectNote}:{})},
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

export async function validateConjuredTarget(state,source,targets,scene){
  if(!state)return;
  if(targets.length!==1||targets[0].actor.uuid===source.actor.uuid)throw Error('Marque um alvo para atacar com a arma conjurada.');
  const [target]=targets;
  if(state.target&&state.target!==target.document.uuid)throw Error('A lança só pode atacar o alvo escolhido na evocação.');
  const scale=scene.grid.size/scene.grid.distance;
  if(!Number.isFinite(scale)||scale<=0)throw Error('Confira a escala da cena.');
  const laboratory=fxEnabled();
  if(laboratory&&state.attack.range==null)return;
  const distance=laboratory&&[1,1.5].includes(state.attack.range)?edgeDistance(scene,source.document,target.document)*scale:
    Math.hypot(source.center.x-target.center.x,source.center.y-target.center.y);
  if(distance>state.attack.range*scale+0.001)
    throw Error('O alvo deve estar a até '+state.attack.range+' m.');
}


export async function clawHit(weapon,token,beforeEF,beforeEH,percent,combatId,message,applyMarker){
  let state;
  try{state=activeConjuration(weapon)}catch{return ''}
  const f=state?.attack.claw;
  if(!f)return '';
  const actor=token.actor,suffix=actor.type==='NPC'?'_npc':'';
  if(!(Number(actor.system['ef'+suffix]?.value)<beforeEF||
       percent>=100&&Number(actor.system['eh'+suffix]?.value)<beforeEH))return '';
  const t=marker(state.effect),spell=await fromUuid(t.source);
  if(!spell)return '';
  const previous=t.clawVictims?.combatId===combatId?t.clawVictims.targets:[];
  if(f.onceInFight&&combatId&&previous.includes(actor.uuid))return ' · Extra das garras já usado.';
  const common={reviewedLevel:t.level||1,markerKey:'claw-'+weapon.actor.id};
  const disarm=f.dropWeapon&&await foundry.applications.api.DialogV2.confirm({
    window:{title:'Garras · desarme'},content:'<p>Desarmar '+foundry.utils.escapeHTML(actor.name)+' a '+f.dropMeters+' m? Se não houver arma, escolha Não para aplicar a penalidade.</p>'
  });
  const penalty=f.clawLoss&&!disarm?{...common,effectName:'Garras · ferimento',duration:f.clawTurns*15,unit:'seconds',
    combatModifier:-f.clawLoss,skillModifier:-f.clawLoss}:null;
  if(f.clawStun){
    await applyMarker(actor,spell,{...common,effectName:f.clawFall?'Garras · queda':'Garras · paralisia',
      duration:f.clawStun,unit:'rounds',conditionStatus:f.clawFall?'prone':'stunned',
      blocksMovement:true,blocksSpells:true,blocksTraining:true,blocksWeaponAttacks:true,
      ...(penalty?{catalogueAfter:penalty}:{})},token,message.id,message.whisper);
  }else if(penalty)await applyMarker(actor,spell,penalty,token,message.id,message.whisper);
  if(f.onceInFight&&combatId)await state.effect.update({['flags.'+MODULE_ID+'.spellTimer.clawVictims']:{combatId,targets:[...previous,actor.uuid]}});
  const note=(disarm?'Desarme a '+f.dropMeters+' m. ':'')+(f.clawStun?(f.clawFall?'Queda':'Paralisia')+' por '+f.clawStun+' rodada(s). ':'')+
    (penalty?'Penalidade de '+f.clawLoss+' por '+f.clawTurns+' rodada(s).':'');
  if(note)await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper:message.whisper,content:'<p>Garras · '+note+'</p>'});
  return note?' · '+note:'';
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
