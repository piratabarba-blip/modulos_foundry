import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const key='flags.'+MODULE_ID+'.spellTimer.tension';
const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');

export function tensionFields(rule,tokens,escape){
  if(!rule.tension)return '';
  tokens=tokens.filter(token=>token.actor?.testUserPermission(game.user,'OWNER'));
  if(!tokens.length)return '';
  return '<fieldset><legend>Quem aceita falhar na RM</legend>'+tokens.map(token=>
    '<label><input type="checkbox" data-tension-willing="'+escape(token.id)+'">'+escape(token.name)+'</label>').join('')+'</fieldset>';
}

export async function finishTension(actor,effect,state,applyMarker){
  const profile=state.tension;
  if(profile.finished)return;
  const pool=actor.type==='NPC'?'eh_npc':'eh';
  const eh=Number(actor.system[pool]?.value);
  if(!Number.isFinite(eh))throw Error('Confira a EH de '+actor.name+'.');
  const after=Math.max(0,eh-profile.loss);
  await effect.update({[key+'.finished']:true});
  if(after!==eh)await actor.update({['system.'+pool+'.value']:after});
  if(after>0)return;
  const whisper=state.tension.whisper??[];
  const result=await actor._rollResistencia(state.reviewedTier??state.effectLevel,'Física',{whisper});
  if(typeof result?.success!=='boolean')throw Error('A RF de Tensão não retornou resultado.');
  if(result.success)return;
  await applyMarker(actor,{name:'Tensão',uuid:state.source,img:effect.img},{
    reviewedLevel:state.reviewedTier??state.effectLevel,markerKey:'tensao-cansaco',
    effectName:'Tensão · cansaço',effectCondition:'Até dormir ou receber Curas Espirituais',
    endWhenAsleep:true,nonmagicalPower:true,combatModifier:-3,skillModifier:-3,
    tensionFatigue:profile.loss,effectNote:'−3 nas colunas de combate e habilidades. Curas Espirituais precisa recuperar mais EH que o dano deste nível.'
  },null,effect.id,whisper);
}

export async function removeTensionFatigue(actor,item,restored){
  if(normalize(item.name)!=='curas espirituais'||!(restored>0))return;
  const ids=actor.effects.filter(effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer');
    return !effect.disabled&&state?.tensionFatigue>0&&restored>state.tensionFatigue;
  }).map(effect=>effect.id);
  if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
}

export function tensionDifficulty(item){
  if(normalize(item.name)!=='usar os sentidos'||!item.actor)return 0;
  return item.actor.effects.some(effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer');
    const now=state?.clock==='world'?game.time.worldTime:calendarNow(game);
    return !effect.disabled&&!effect.isSuppressed&&!state?.expired&&state?.tension?.senses&&Number.isFinite(now)&&now<state.endsAt;
  })?-1:0;
}

