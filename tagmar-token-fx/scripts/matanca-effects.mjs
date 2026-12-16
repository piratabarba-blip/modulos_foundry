import {spellRuleName} from './catalogue-spell-text.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {battleInScene} from './battle-grants.mjs';
import {validLivingTarget} from './attack-aftermath.mjs';

const stateFlag='flags.'+MODULE_ID+'.spellTimer';
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const clock=state=>state.clock==='world'?game.time.worldTime:calendarNow(game);
const key=(actor,resource)=>resource+(actor.type==='NPC'?'_npc':'');
const defenses=new Set(['aparar','esquiva','defletir ataque','guarda alta','postura defensiva']);
const defensiveSpells=new Set([
  'armadura elemental','armadura espectral','armadura natural','armadura de musgos','armadura de sangue',
  'escudo espiritual','escudo de karma','escudo térmico','escudo místico','escudo protetor',
  'proteção vegetal','proteção animal','proteção divina','proteção elemental','proteção infernal',
  'proteção natural','proteção translúcida','proteção mental','proteção de sangue','égide'
]);

function active(effect,state){
  return state&&!effect.disabled&&!effect.isSuppressed&&!state.expired&&
    (state.endsAt==null||clock(state)<state.endsAt);
}

export function matancaEffect(actor,combatId){
  return actor?.effects.find(effect=>{
    const state=timer(effect);
    return state?.killFrenzy&&(!combatId||state.killFrenzy.combatId===combatId||state.killFrenzy.editable&&!state.killFrenzy.combatId&&state.killFrenzy.sceneId===game.combats.get(combatId)?.scene?.id)&&active(effect,state);
  });
}

export function matancaDefenseBlocked(item){
  const blocked=item.type==='Tecnica_Combate'?defenses:item.type==='Magia'?defensiveSpells:null;
  if(!blocked?.has(spellRuleName(item.name)))return false;
  return item.actor?.effects.some(effect=>{
    const state=timer(effect);
    return state?.killFrenzy&&!state.killFrenzy.editable&&game.combats.get(state.killFrenzy.combatId)?.started&&(!effect.disabled||state.expired);
  })??false;
}

function combatActors(combat){
  return [...new Map(Array.from(combat.combatants).flatMap(entry=>entry.actor?[[entry.actor.uuid,entry.actor]]:[])).values()];
}

export function matancaCast(item,scene,config){
  const fight=battleInScene(scene);
  if(config?.editable){
    if(matancaEffect(item.actor))throw Error('Matança já está ativa nesta ficha.');
    return {combatId:fight?.id??null,sceneId:scene.id,wounded:[]};
  }
  if(!fight||!combatActors(fight).some(actor=>actor.uuid===item.actor.uuid))
    throw Error('Matança exige que o sacerdote participe de um combate iniciado.');
  if(matancaEffect(item.actor,fight.id))throw Error('Matança já está ativa nesta ficha.');
  return {combatId:fight.id,wounded:[]};
}

function physicalWeapon(item){
  return item?.type==='Combate'&&Boolean(item.system.tipo)&&item.system.tipo!=='MAG'&&
    !item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode;
}

export const matancaWeapon=item=>physicalWeapon(item)&&Boolean(matancaEffect(item.actor)||
  item.actor.effects.some(e=>timer(e)?.killFrenzyGrant&&active(e,timer(e))));

export function matancaDamageBonus(item,scene){
  const fight=scene&&battleInScene(scene);
  if(!fight||!physicalWeapon(item))return 0;
  return item.actor.effects.reduce((sum,effect)=>{
    const state=timer(effect);
    return state?.killFrenzyGrant?.combatId===fight.id&&active(effect,state)?sum+state.killFrenzyGrant.damage:sum;
  },0);
}

export async function recordMatancaHit({weapon,source,target,scene,result,beforeEF,beforeEH,requestId,whisper,applyMarker,combatId}){
  if(!matancaWeapon(weapon)||result.critical)return false;
  const fight=battleInScene(scene),victim=target?.actor;
  if(!fight||combatId&&fight.id!==combatId||!victim||victim.uuid===weapon.actor.uuid)return false;
  const effect=matancaEffect(weapon.actor,fight.id),state=effect&&timer(effect),frenzy=state?.killFrenzy;
  if(!frenzy||frenzy.once!==false&&frenzy.wounded.includes(victim.uuid))return false;
  if(!frenzy.editable&&(!validLivingTarget(victim)||target.document.disposition===source.document.disposition||
    target.document.disposition===CONST.TOKEN_DISPOSITIONS.NEUTRAL))return false;
  const targetEF=victim.system[key(victim,'ef')]?.value;
  const targetEH=victim.system[key(victim,'eh')]?.value;
  const threshold=frenzy.percent??100;
  if(!(frenzy.efHit!==false&&targetEF<beforeEF||threshold>0&&result.percent>=threshold&&targetEH<beforeEH))return false;
  const now=clock(state);
  if(!Number.isFinite(now))throw Error('O relógio da Matança não está disponível.');
  const spell=await fromUuid(state.source);
  if(spell?.actor?.uuid!==weapon.actor.uuid)return false;
  const updates={[stateFlag+'.killFrenzy.combatId']:fight.id};
  if(frenzy.once!==false)updates[stateFlag+'.killFrenzy.wounded']=[...frenzy.wounded,victim.uuid];
  if(state.endsAt===null){
    updates[stateFlag+'.endsAt']=now+15*frenzy.duration;
    updates[stateFlag+'.condition']=null;
    updates.duration={startTime:game.time.worldTime,seconds:15*frenzy.duration,rounds:null,turns:null};
  }
  await effect.update(updates);
  await applyMarker(weapon.actor,spell,{
    effectName:'Matança · '+victim.name,
    effectNote:'Bônus por adversário abatido.',
    reviewedLevel:state.effectLevel,markerKey:'matanca-'+fight.id+'-'+victim.uuid+(frenzy.once===false?'-'+requestId:''),
    duration:frenzy.rounds,unit:'rounds',resourceMode:'bonuses',
    bonuses:[{attribute:'EH',value:frenzy.eh},{attribute:'COMBAT',value:frenzy.columns}],
    temporaryEH:frenzy.eh,killFrenzyGrant:{combatId:fight.id,damage:frenzy.damage}
  },source,requestId,whisper);
  if(frenzy.ef){
    const field=key(weapon.actor,'ef'),physical=weapon.actor.system[field];
    if(Number.isFinite(physical?.value)&&physical.value<physical.max)
      await weapon.actor.update({['system.'+field+'.value']:Math.min(physical.max,physical.value+frenzy.ef)});
  }
  return true;
}

export function registerMatanca(enqueue,primary){
  const end=combat=>{
    if(primary()?.id!==game.user.id)return;
    void enqueue(async()=>{
      for(const actor of combatActors(combat)){
        const ids=actor.effects.filter(effect=>{
          const state=timer(effect);
          return state?.killFrenzy?.combatId===combat.id||state?.killFrenzyGrant?.combatId===combat.id||
            state?.killFrenzy?.editable&&!state.killFrenzy.combatId&&state.killFrenzy.sceneId===combat.scene?.id;
        }).map(effect=>effect.id);
        if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
      }
    });
  };
  Hooks.on('deleteCombat',end);
  Hooks.on('updateCombat',(combat,change)=>{if(Object.hasOwn(change,'round')&&!combat.started)end(combat);});
}
