import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {blockIntellect} from './furia-de-sangue.mjs';
import {wildFrenzyHeavySkill} from './selvageria.mjs';

const readTimer=e=>e.getFlag(MODULE_ID,'spellTimer');
const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const now=timer=>timer.clock==='world'?game.time.worldTime:calendarNow(game);
const active=(effect,timer)=>timer&&!effect.disabled&&!timer.expired&&(timer.endsAt==null||now(timer)<timer.endsAt);
const energy=(actor,key)=>actor.system[key+(actor.type==='NPC'?'_npc':'')];
const deity=actor=>normalize(actor.system.deus?.value??actor.system.deus??actor.system.divindade);

export function eligibleInfluenceTarget(source,actor,config){
  if(config.onePledge&&actor.getFlag(MODULE_ID,'piedadeJuramento'))return false;
  if(config.dailyResistance&&actor.effects.some(e=>{
    const timer=readTimer(e);
    return (timer?.dailyResistance===true?"desatinar":timer?.dailyResistance)===config.dailyResistanceKey&&active(e,timer);
  }))return false;
  if(config.terror&&!config.terrorLoss){
    const god=deity(source);
    if(god&&deity(actor)===god)return false;
  }
  return true;
}

export async function applyTerror(actor,item,c,token,requestId,whisper,passed,applyMarker) {
  if(!c.terror)return false;
  const hero=energy(actor,'eh');
  const withoutEH=Number(hero?.max)===0&&Number(hero?.value)===0;
  if(passed&&!withoutEH)return false;
  if(passed)return applyMarker(actor,item,{...c,effectName:item.name+' · fuga após RM',terror:false},token,requestId,whisper);
  if(withoutEH&&c.terrorLoss?.defeat!==false){
    await actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true,overlay:false});
    return null;
  }
  const before=Number(hero?.value);
  if(!Number.isFinite(before))throw Error('Confira a EH de '+actor.name+'.');
  const loss=Math.min(Math.max(0,before),Math.max(c.terrorLoss?.minimum??60,Math.floor(before*(c.terrorLoss?.percent??50)/100)));
  if(loss){
    const path='system.eh'+(actor.type==='NPC'?'_npc':'')+'.value';
    await actor.update({[path]:before-loss});
  }
  return loss;
}

export function registerInfluenceRolls() {
  const proto=CONFIG.Item.documentClass?.prototype;
  const original=proto?.rollHabilidade;
  if(!original||original.tagmarInfluence)return;
  async function roll(...args){
    if(!this.actor)return original.apply(this,args);
    if(blockIntellect(this.actor,this.system.ajuste?.atributo))return;
    if(wildFrenzyHeavySkill(this)){ui.notifications.warn('Descanse antes de usar '+this.name+' sob o cansaço de Selvageria.');return;}
    const physical=['FOR','FIS','AGI'].includes(this.system.ajuste?.atributo);
    const blocked=this.actor.effects.find(effect=>{
      const timer=readTimer(effect);
      return active(effect,timer)&&((timer.blocksSkills??timer.blocksTraining)||timer.blocksNonphysicalSkills&&!physical);
    });
    if(blocked){
      ui.notifications.warn(blocked.name+' impede o uso de '+this.name+'.');
      return;
    }
    if(physical&&this.actor.effects.some(effect=>{
      const timer=readTimer(effect);
      return timer?.blocksPhysicalSkills&&active(effect,timer);
    })){
      ui.notifications.warn('As raízes impedem o uso de habilidades físicas enquanto o alvo está imobilizado.');
      return;
    }
    return original.apply(influenceSkillForRoll(this),args);
  }
  roll.tagmarInfluence=true;
  proto.rollHabilidade=roll;
}

export function influenceSkillForRoll(skill){
  let adjustment=0,temporaryLevel=false;
  for(const effect of skill.actor.effects){
    const timer=readTimer(effect),scope=timer?.influenceSkill;
    if(!scope||!active(effect,timer))continue;
    if(scope.except&&normalize(skill.name)===normalize(scope.except))continue;
    if(scope.name&&normalize(skill.name)!==normalize(scope.name))continue;
    if(scope.names&&!scope.names.some(name=>normalize(name)===normalize(skill.name)))continue;
    if(scope.group&&normalize(skill.system.tipo)!==normalize(scope.group))continue;
    if(scope.attribute&&skill.system.ajuste?.atributo!==scope.attribute)continue;
    if(scope.attributes&&!scope.attributes.includes(skill.system.ajuste?.atributo))continue;
    if(scope.trained)temporaryLevel=true;
    adjustment+=scope.value;
  }
  if(!adjustment||skill.system.nivel<=0&&!temporaryLevel)return skill;
  const data=skill.toObject();
  if(data.system.nivel<=0){
    data.system.nivel=1;
    data.system.total=adjustment+(Number(skill.actor.system.atributos?.[skill.system.ajuste?.atributo])||0);
  }else data.system.total+=adjustment;
  return new CONFIG.Item.documentClass(data,{parent:skill.actor});
}

export async function endLinkedEnmity(dead) {
  const actors=new Map(game.actors.map(a=>[a.uuid,a]));
  for(const scene of game.scenes)for(const token of scene.tokens)if(!token.actorLink&&token.actor)actors.set(token.actor.uuid,token.actor);
  for(const actor of actors.values())for(const effect of actor.effects){
    const timer=readTimer(effect);
    if(!effect.disabled&&timer?.enmityPartner===dead.uuid)
      await effect.update({disabled:true,[`flags.${MODULE_ID}.spellTimer.expired`]:true});
  }
}
