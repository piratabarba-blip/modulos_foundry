import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {preventGriefBond} from './lagrimas-de-nil.mjs';
import {calendarNow} from './timers.mjs';

const flag='flags.'+MODULE_ID+'.spellTimer';
const timer=e=>e.getFlag(MODULE_ID,'spellTimer');
const energy=a=>a.system[a.type==='NPC'?'ef_npc':'ef'];
const active=(e,t)=>{
  const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
  return !e.disabled&&!t.expired&&(!Number.isFinite(t.endsAt)||now===null||now<t.endsAt);
};
function actorSet(){
  return new Map([...game.actors,...Array.from(game.scenes).flatMap(s=>s.tokens.map(t=>t.actor))]
    .filter(Boolean).map(actor=>[actor.uuid,actor]));
}

export function validateAnimalGroup(source,targets,c) {
  const group=c.animalGroup;
  if(!group)return;
  preventGriefBond(source,c);
  if(group.count&&targets.length!==group.count)throw Error('Marque '+group.count+' fichas distintas.');
  const limit=group.doubleStage?2*Number(source.system.estagio):group.stageMax;
  for(const {actor} of targets){
    if(!actor)throw Error('Marque um alvo com ficha.');
    if(group.chosenByTable)continue;
    if(!group.kind && ['elo-animal','elo-sombrio','convocacao-animal'].includes(group.bond))continue;
    const stage=Number(actor.system.estagio),category=actor.flags?.tagmarSync?.categoryCode;
    if(actor.type!=='NPC'||!Number.isInteger(stage)||stage<(group.stageMin??0)||stage>limit||group.exactStage!==undefined&&stage!==group.exactStage)
      throw Error('Estágio incompatível para '+actor.name+'.');
    if(group.ganisRational){
      const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
      const family=normalize(actor.flags?.tagmarSync?.normalizedName??actor.name);
      const intelligence=actor.system.atributos?.INT;
      const seaAlly=/^(?:tritao|tritoes|sereias?)(?: |$)/.test(family);
      const related=seaAlly||/^(ninfas?|naiades?|draquaes?)(?: |$)/.test(family)||normalize(actor.system.deus)==='ganis';
      if(!category||['DE','MV','CC'].includes(category)||(category==='MO'&&!seaAlly)||!related||
        intelligence==null||String(intelligence).trim()===''||!(Number(intelligence)>-6))
        throw Error(actor.name+' não é uma criatura racional elegível para Ganis.');
    }
    if(group.kind==='shadow-animal'&&category&&category!=='AO')
      throw Error(actor.name+' não é um animal sombrio elegível.');
    if(group.kind==='aquatic'&&(category&&!['AD','AG'].includes(category)||actor.getFlag(MODULE_ID,'aquatic')===false))
      throw Error(actor.name+' não é um animal aquático elegível.');
    if(group.kind==='animal'&&category&&!['AD','AG'].includes(category))
      throw Error(actor.name+' não é um animal elegível.');
    if(['rational','creature','mystic'].includes(group.kind)&&['AD','AG'].includes(category))
      throw Error('Marque uma criatura da categoria indicada no efeito.');
    if(group.kind==='living'&&['MV','EL'].includes(category))
      throw Error('Marque criaturas vivas do plano material.');
  }
  if(group.bond){
    if(group.allowExisting)return;
    let current=0;
    const families=group.permanent&&['elo-animal','elo-sombrio'].includes(group.bond)
      ?['elo-animal','elo-sombrio']:[group.bond];
    for(const actor of actorSet().values())for(const effect of actor.effects){
      const state=timer(effect),bond=state?.animalBond;
      if(!bond||bond.owner!==source.uuid||!families.includes(bond.family)||bond.permanent!==!!group.permanent||!active(effect,state))continue;
      if(targets.some(t=>t.actor.uuid===actor.uuid))throw Error(actor.name+' já tem um vínculo ativo dessa modalidade.');
      current++;
    }
    if(group.cap&&current+targets.length>group.cap)throw Error('O evocador já atingiria mais de '+group.cap+' vínculos nessa modalidade.');
  }
}

export function animalTrainingTargets(source){
  const legacySources=new Set(source.items.filter(item=>item.name.normalize('NFC').toLowerCase()==='convocação animal')
    .map(item=>item.uuid));
  return [...actorSet().values()].filter(actor=>actor.uuid!==source.uuid&&actor.type==='NPC'&&
    !actor.effects.some(effect=>!effect.disabled&&effect.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))&&
    !(Number(energy(actor)?.value)<0)&&actor.effects.some(effect=>{
      const state=timer(effect);
      if(!state||!active(effect,state))return false;
      const bond=state.animalBond;
      return bond?bond.owner===source.uuid&&['elo-animal','convocacao-animal'].includes(bond.family):
        state.condition==='Até cumprir o pedido'&&legacySources.has(state.source);
    }));
}

export function animalTrainingBonus(item){
  if(!['Habilidade','Tecnica_Combate'].includes(item.type)||!(Number(item.system.nivel)>0))return 0;
  let bonus=0;
  for(const effect of item.actor.effects){
    const state=timer(effect);
    if(Number.isFinite(state?.animalTraining)&&active(effect,state))bonus=Math.max(bonus,state.animalTraining);
  }
  return bonus;
}

export function animalBondState(c,actor,source,whisper) {
  const group=c.animalGroup;
  if(!group?.bond)return null;
  return {family:group.bond,owner:source.uuid,permanent:!!group.permanent,wounds:group.wounds,threshold:group.threshold??50,
    startedAt:calendarNow(game)??game.time.worldTime,eff:energy(actor)?.value,fa:c.fa,whisper};
}

async function onWound(actor) {
  const value=energy(actor)?.value,max=energy(actor)?.max;
  if(!Number.isFinite(value)||!Number.isFinite(max))return;
  for(const effect of actor.effects){
    const state=timer(effect),bond=state?.animalBond;
    if(!bond||!active(effect,state))continue;
    if(bond.permanent&&value<0||bond.wounds==='any'&&value<bond.eff){
      await effect.update({disabled:true,[flag+'.expired']:true});
    }else if(bond.wounds==='half'&&value!==bond.eff){
      await effect.update({[flag+'.animalBond.eff']:value});
      const threshold=max*(bond.threshold??50)/100;
      if(value<=threshold&&bond.eff>threshold){
        const outcome=await spellResistance(actor,bond.fa,'Magía',{whisper:bond.whisper});
        if(outcome?.success===true)await effect.update({disabled:true,[flag+'.expired']:true});
      }
    }
  }
  if(value<0)await endBondsOnDeath(actor);
}

async function endBondsOnDeath(actor){
  for(const other of actorSet().values())for(const effect of other.effects){
    const state=timer(effect),bond=state?.animalBond;
    if(bond?.permanent&&(bond.owner===actor.uuid||other.uuid===actor.uuid)&&active(effect,state))
      await effect.update({disabled:true,[flag+'.expired']:true});
  }
}

export function registerAnimalBonds(enqueue,isGM){
  Hooks.on('updateActor',(actor,changes)=>{
    const path=actor.type==='NPC'?'system.ef_npc.value':'system.ef.value';
    if(isGM()&&Object.hasOwn(foundry.utils.flattenObject(changes),path))void enqueue(()=>onWound(actor));
  });
  const defeat=effect=>{
    const actor=effect.parent;
    if(isGM()&&actor?.documentName==='Actor'&&!effect.disabled&&
      effect.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))
      void enqueue(()=>endBondsOnDeath(actor));
  };
  Hooks.on('createActiveEffect',defeat);
  Hooks.on('updateActiveEffect',defeat);
}
