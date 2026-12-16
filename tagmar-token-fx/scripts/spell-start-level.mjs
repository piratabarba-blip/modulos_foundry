import {MODULE_ID} from './core.mjs';

export function spellStartLevel(item, levels = {}) {
  const configured = item.getFlag(MODULE_ID, 'spellStartLevel');
  if (Number.isSafeInteger(configured) && configured >= 1) return configured;
  const tiers = Object.keys(levels).map(Number).filter(level => Number.isSafeInteger(level) && level >= 1);
  return tiers.length ? Math.min(...tiers) : 1;
}

export function variableSpellLevels(first, known) {
  const last = Math.min(1000, Math.floor(known));
  return Array.from({length: Math.max(0, last - first + 1)}, (_, index) => first + index);
}
