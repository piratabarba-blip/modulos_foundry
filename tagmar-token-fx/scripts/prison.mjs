import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

export function registerMysticPrison(){
  Hooks.on('preUpdateToken',(token,changes,options)=>{
    if(!['x','y','elevation','level'].some(key=>Object.hasOwn(changes,key)))return;
    const calendar=calendarNow(game);
    const prisoner=token.actor?.effects.find(effect=>{
      const timer=effect.getFlag(MODULE_ID,'spellTimer');
      const now=timer?.clock==='world'?game.time.worldTime:calendar;
      const imprisoned=timer?.mysticPrison?.tokenUuid===token.uuid;
      const stunned=(timer?.blocksMovement?.tokenUuid===token.uuid||timer?.blocksMovement?.all===true)&&!(game.user.isGM&&options?.fairyRayPush);
      return !effect.disabled&&!timer?.expired&&(imprisoned||stunned)&&
        (!Number.isFinite(timer.endsAt)||!Number.isFinite(now)||now<timer.endsAt);
    });
    if(!prisoner)return;
    const timer=prisoner.getFlag(MODULE_ID,'spellTimer');
    ui.notifications.warn(timer.shadowSubject?'A Prisão das Sombras impede o deslocamento.':timer.prisonShell?'Aprisionar impede o deslocamento. Rompa ou encerre a prisão.':timer.mysticRootEF?'As raízes prendem o token. Encerre cada raiz após se soltar.':timer.mysticPrison
      ?'O Pentagrama Místico prende este token. Encerre o efeito na ficha para libertá-lo.'
      :timer.blocksMovement?.all?'A paralisia impede o deslocamento deste token.':'O token está atordoado e não pode se deslocar.');
    return false;
  });
}
