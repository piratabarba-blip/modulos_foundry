import {MODULE_ID} from './core.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const active=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const state=effect=>timer(effect)?.battleGrant;
export const battleInScene=scene=>game.combats.find(combat=>combat.scene?.id===scene.id&&combat.started);

export function challengeBonus(actor,opponent){
  const torment=Array.from(opponent?.effects??[]).reduce((highest,effect)=>{
    const t=timer(effect),rule=t?.opposedSkill;
    if(!rule?.attack||rule.sourceActor!==actor?.uuid||!active(effect)||t.endedByRM)return highest;
    const now=t.clock==='world'?game.time.worldTime:game.modules.get('tagmar-calendario')?.api?.getAbsoluteSeconds?.();
    return Number.isFinite(t.endsAt)&&Number.isFinite(now)&&now>=t.endsAt?highest:Math.max(highest,rule.attack);
  },0);
  return torment+Array.from(actor?.effects??[]).reduce((highest,effect)=>{
    const grant=state(effect);
    return active(effect)&&grant?.opponent===opponent?.uuid?Math.max(highest,grant.column??0):highest;
  },0);
}

export function challengeAvailable(actor,scene,combat){
  if(combat&&actor.getFlag(MODULE_ID,'challengeBattle')===combat.id||actor.effects.some(effect=>{
    const grant=state(effect);
    return active(effect)&&grant?.kind==='challenge'&&grant.sceneId===scene.id;
  }))throw Error('Forçar Disputa já foi usada neste combate.');
}

export function registerBattleGrants(enqueue,isGM){
  const release=combat=>{
    if(!isGM())return;
    enqueue(async()=>{
      const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
      for(const scene of game.scenes)for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
      for(const actor of actors.values()){
        const ids=actor.effects.filter(effect=>state(effect)?.combatId===combat.id).map(effect=>effect.id);
        if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
      }
    });
  };
  Hooks.on('deleteCombat',release);
  Hooks.on('updateCombat',(combat,changes)=>{if(changes.round===0)release(combat);});
  Hooks.on('updateActor',(actor,changes)=>{
    if(!isGM()||!['NPC','Personagem'].includes(actor.type))return;
    const key=actor.type==='NPC'?'eh_npc':'eh',ef=actor.type==='NPC'?'ef_npc':'ef';
    const path='system.'+key+'.value';
    if(foundry.utils.flattenObject(changes)[path]!==0||!actor.effects.some(effect=>active(effect)&&state(effect)?.refill))return;
    enqueue(async()=>{
      if(actor.system[key].value!==0||actor.system[ef].value<=0||!actor.effects.some(effect=>active(effect)&&state(effect)?.refill))return;
      const amount=Math.max(...actor.effects.filter(e=>active(e)&&state(e)?.refill).map(e=>state(e).recovery??20));
      await actor.update({[path]:amount});
    });
  });
}
