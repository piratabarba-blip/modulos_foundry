import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

function fragilePrisons(actor){
  return actor?.effects?.filter(effect=>{
    const t=effect.getFlag(MODULE_ID,'spellTimer');
    return t?.illusionPrison?.release&&!effect.disabled&&!effect.isSuppressed&&!t.expired;
  })??[];
}
export const hasFragilePrison=actor=>fragilePrisons(actor).length>0;
export async function breakPrisonOnAttack(actor){
  const ids=fragilePrisons(actor).map(effect=>effect.id);
  if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
}

export function registerMysticPrison(){
  Hooks.on('preUpdateToken',(token,changes,options)=>{
    if(!['x','y','elevation','level'].some(key=>Object.hasOwn(changes,key)))return;
    if(game.user.isGM&&options?.tagmarRestoreDeparture&&token.getFlag(MODULE_ID,'planeDeparture')?.castId===options.tagmarRestoreDeparture)return;
    const calendar=calendarNow(game);
    const activeLink=(doc,id)=>doc?.actor?.effects?.some(effect=>{
      const timer=effect.getFlag(MODULE_ID,'spellTimer'),r=timer?.ropeLink;
      if(!r||effect.disabled||effect.isSuppressed||timer.expired||r.token!==doc.id||r.scene!==doc.parent.id)return false;
      const now=timer.clock==='world'?game.time.worldTime:calendar;
      if(Number.isFinite(timer.endsAt)&&Number.isFinite(now)&&now>=timer.endsAt)return false;
      if(id)return r.id===id;
      const scene=doc.parent,grid=scene.grid;
      const peer=r.peer?scene.tokens.get(r.peer):null;
      if(r.peer&&!activeLink(peer,r.id))return false;
      const center=t=>({x:t.x+t.width*grid.size/2,y:t.y+t.height*grid.size/2});
      const anchor=peer?center(peer):r,origin=center(doc);
      const dx=origin.x-anchor.x,dy=origin.y-anchor.y;
      const after=Math.hypot(dx+((changes.x??doc.x)-doc.x),dy+((changes.y??doc.y)-doc.y));
      return after>Math.max(Math.hypot(dx,dy),r.length*grid.size/grid.distance)+1e-6;
    });
    if(activeLink(token)){
      ui.notifications.warn('O laço impede esse deslocamento. Encerre o efeito na ficha se o laço se rompeu.');
      return false;
    }
    const prisoner=token.actor?.effects.find(effect=>{
      const timer=effect.getFlag(MODULE_ID,'spellTimer');
      const now=timer?.clock==='world'?game.time.worldTime:calendar;
      if(game.user.isGM&&timer?.illusionPrison?.carry)return false;
      const imprisoned=timer?.mysticPrison?.tokenUuid===token.uuid;
      const stunned=(timer?.blocksMovement?.tokenUuid===token.uuid||timer?.blocksMovement?.all===true)&&!(game.user.isGM&&options?.fairyRayPush);
      return !effect.disabled&&!timer?.expired&&(imprisoned||stunned)&&
        (!Number.isFinite(timer.endsAt)||!Number.isFinite(now)||now<timer.endsAt);
    });
    if(!prisoner)return;
    const timer=prisoner.getFlag(MODULE_ID,'spellTimer');
    ui.notifications.warn(timer.illusionPrison?'A Prisão Imaginária impede o deslocamento.':timer.shadowSubject?'A Prisão das Sombras impede o deslocamento.':timer.prisonShell?'Aprisionar impede o deslocamento. Rompa ou encerre a prisão.':timer.mysticRootEF?'As raízes prendem o token. Encerre cada raiz após se soltar.':timer.mysticPrison
      ?'O Pentagrama Místico prende este token. Encerre o efeito na ficha para libertá-lo.'
      :timer.blocksMovement?.all?'A paralisia impede o deslocamento deste token.':'O token está atordoado e não pode se deslocar.');
    return false;
  });
}
