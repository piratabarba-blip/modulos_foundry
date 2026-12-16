import {SYSTEM_IDS} from './core.mjs';
export const fxEnabled=()=>SYSTEM_IDS.has(globalThis.game?.system?.id);
