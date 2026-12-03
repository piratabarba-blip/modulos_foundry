import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const flag='flags.'+MODULE_ID+'.spellTimer.distortion';
const physical=['FOR','FIS','AGI'];
const escape=value=>foundry.utils.escapeHTML(String(value));

function active(effect){
  const state=timer(effect);
  if(!state?.distortion||effect.disabled||effect.isSuppressed||state.expired)return false;
  const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(now)&&now<state.endsAt;
}

export function distortionMarker(c,actor,source,scene){
  const vb=Number(actor.system.vb);
  if(!Number.isFinite(vb))throw Error('Confira a VB de '+actor.name+'.');
  const amount=Math.sign(c.distortion.speed)*Math.round(Math.abs(vb*c.distortion.speed/100));
  const combat=game.combats.find(entry=>entry.started&&entry.scene?.id===scene.id&&
    entry.combatants.some(combatant=>combatant.actor?.uuid===actor.uuid));
  return {...c,resourceMode:'bonuses',
    bonuses:[{attribute:'VB',value:amount},{attribute:'COMBAT',value:c.distortion.physical}],
    influenceSkill:{attributes:physical,value:c.distortion.physical},
    initiativeModifier:c.distortion.physical,
    distortion:{...c.distortion,caster:source.actor.uuid,level:c.reviewedLevel,
      combatId:combat?.id??null,firstRound:combat?.round??null,reported:null}};
}

function worldActors(){
  const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const scene of game.scenes)for(const token of scene.tokens){
    if(token.actor&&!actors.has(token.actor.uuid))actors.set(token.actor.uuid,token.actor);
  }
  return actors.values();
}

export function distortionsToReplace(item,c,targets){
  const old=[];
  for(const actor of worldActors())for(const effect of actor.effects){
    if(!active(effect))continue;
    const state=timer(effect).distortion;
    if(state.caster===item.actor.uuid&&state.level===c.reviewedLevel)old.push(effect);
    else if(targets.some(token=>token.actor.uuid===actor.uuid))
      throw Error(actor.name+' já está sob outro nível de Distorção.');
  }
  return old;
}

export async function replaceDistortion(old,sync){
  for(const effect of old){
    const actor=effect.parent;
    await effect.delete();
    await sync(actor);
  }
}

export function distortionAttributeChanges(c){
  if(!c.distortion)return [];
  return physical.map(attribute=>({
    key:'system.valor_teste.'+attribute,mode:2,value:String(c.distortion.physical),priority:20
  }));
}

export function registerDistortion(enqueue,primary){
  Hooks.on('updateCombat',(combat,changes)=>{
    if(primary()?.id!==game.user.id||!Object.hasOwn(changes,'round')||!combat.started)return;
    void enqueue(async()=>{
      const combatants=new Map(combat.combatants.filter(combatant=>combatant.actor).map(combatant=>[combatant.actor.uuid,combatant.actor]));
      for(const actor of combatants.values())for(const effect of actor.effects){
        if(!active(effect))continue;
        const state=timer(effect).distortion;
        if(!state.action)continue;
        if(state.combatId!==combat.id){
          await effect.update({[flag+'.combatId']:combat.id,[flag+'.firstRound']:combat.round,[flag+'.reported']:null});
          continue;
        }
        const elapsed=combat.round-state.firstRound;
        if(elapsed<5||elapsed%5!==0||state.reported===combat.round)continue;
        await effect.update({[flag+'.reported']:combat.round});
        await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),
          content:'<p><strong>Distorção '+state.level+'</strong> · '+escape(actor.name)+
            (state.action>0?' ganha uma ação extra':' perde uma ação')+' nesta rodada.</p>'});
      }
    });
  });
}
