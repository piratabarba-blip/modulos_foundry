import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

export const shieldRoundNote = 'Some manualmente os danos ao domo nesta rodada. Se a soma superar a absorção, encerre o escudo. Na rodada seguinte, a absorção volta ao máximo.';
const oldNote = 'Registre cada golpe separadamente. Só um golpe superior à absorção quebra este escudo.';
export const isMysticShield = item => item?.type === 'Magia' && item.name?.trim().normalize('NFC').toLocaleLowerCase('pt-BR') === 'escudo místico';
export function isShieldNotice(effect, state) {
  return !!state?.protectionPool && (state.mysticDome || state.shieldVisual || /^Escudo Místico \d+$/iu.test(effect.name));
}
export function shieldNote(effect, state) {
  return isShieldNotice(effect,state) ? state.note?.replace(oldNote,shieldRoundNote) : state.note;
}

// O relógio e a ficha comandam o domo mesmo quando o jogador desativa a animação.
export function sceneShields(scene) {
  const domes = [];
  for (const token of scene.tokens) {
    const actor=token.actor;
    if (!actor) continue;
    for (const effect of actor.effects) {
      const state=effect.getFlag(MODULE_ID,'spellTimer');
      if (!isShieldNotice(effect,state) || effect.disabled || effect.isSuppressed || state.expired) continue;
      const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
      if (Number.isFinite(now) && Number.isFinite(state.endsAt) && now>=state.endsAt) continue;
      // Um aviso de uma versão antiga pode conservar o raio apenas no texto.
      const geometry=state.mysticDome ?? state.shieldVisual;
      if (geometry?.tokenUuid && geometry.tokenUuid!==token.uuid) continue;
      const item=actor.items.find(i=>i.uuid===state.source || i.uuid===effect.origin);
      if ((item?.getFlag(MODULE_ID,'interceptArea') ?? state.mysticDome?.enabled) === false) continue;
      const legacyRadius=state.note?.match(/Raio escolhido:\s*([\d.,]+)\s*m/i)?.[1]?.replace(',','.');
      const radius=Number(geometry?.radius??legacyRadius);
      if (!(radius>0)) continue;
      if (!geometry?.tokenUuid && actor.getActiveTokens().length>1) continue;
      const unit=String(scene.grid.units??'').trim().toLowerCase();
      const metersPerUnit=['ft','ft.','feet','pés','pes'].includes(unit)?0.3048:1;
      domes.push({effect,center:center(token),radius:radius*scene.grid.size/(scene.grid.distance*metersPerUnit)});
    }
  }
  return domes;
}

export function shelterFor(domes, target, source, origin) {
  const inside=(point,dome)=>point && Math.hypot(point.x-dome.center.x,point.y-dome.center.y)<=dome.radius+0.001;
  return domes.find(dome=>inside(target,dome)&&(!inside(source,dome)||!inside(origin,dome)));
}
