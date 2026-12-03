import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');

export async function parasiteTrial(actor,force,castId) {
  const whisper=game.users.filter(user=>user.isGM).map(user=>user.id);
  const result=await actor._rollResistencia(force,'Física',{whisper});
  if(typeof result?.success!=='boolean')throw Error('A RF secreta da Biogerminação não retornou resultado.');
  if(result.success)return;
  const calendar=calendarNow(game);
  await ChatMessage.create({whisper,content:'<p>Biogerminação 10: a RF falhou. Confira o efeito no terceiro dia.</p>',
    flags:{[MODULE_ID]:{parasiteReminder:{at:(calendar??game.time.worldTime)+3*86400,
      clock:calendar===null?'world':'tagmar',actorUuid:actor.uuid,castId}}}});
}

export function registerPlantEffects(enqueue,isGM) {
  Hooks.on('updateToken',(token,change)=>{
    if(!isGM()||!token.actor||(!Object.hasOwn(change,'x')&&!Object.hasOwn(change,'y')))return;
    enqueue(async()=>{
      const ended=token.actor.effects.filter(effect=>{
        const origin=timer(effect)?.endOnMovement;
        return !effect.disabled&&origin?.sceneId===token.parent.id&&origin.tokenId===token.id;
      });
      if(ended.length)await token.actor.deleteEmbeddedDocuments('ActiveEffect',ended.map(effect=>effect.id));
    });
  });
  const remind=()=>{
    if(!isGM())return;
    enqueue(async()=>{
      const calendar=calendarNow(game);
      for(const message of game.messages){
        const due=message.getFlag(MODULE_ID,'parasiteReminder');
        if(!due||due.sent)continue;
        const now=due.clock==='world'?game.time.worldTime:calendar;
        if(!Number.isFinite(now)||now<due.at)continue;
        const actor=await fromUuid(due.actorUuid);
        const active=actor?.effects.some(e=>!e.disabled&&timer(e)?.parasiteTrialId===due.castId);
        await message.update({[`flags.${MODULE_ID}.parasiteReminder.sent`]:true});
        if(!active)continue;
        const esc=foundry.utils.escapeHTML;
        await ChatMessage.create({whisper:message.whisper,content:`<p><strong>Biogerminação 10 · ${esc(actor.name)}</strong>: passou o prazo de três dias após a falha na RF. Aplique a consequência prevista na regra.</p>`});
      }
    });
  };
  Hooks.on('updateWorldTime',remind);
  Hooks.on('canvasReady',remind);
  Hooks.on('updateSetting',setting=>{if(setting.key?.startsWith('tagmar-calendario.'))remind();});
}
