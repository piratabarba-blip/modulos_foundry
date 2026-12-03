import {alturas} from './alturas-catalogo.mjs';
const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const profiles = {
  humano: [1.70, 70], anao: [1.35, 65], pequenino: [1.05, 25], 'meio elfo': [1.65, 60],
  'elfo dourado': [1.75, 60], 'elfo florestal': [1.65, 55], 'elfo sombrio': [1.55, 45],
  goura: [1.80, 90], 'meio orco': [1.70, 70], napoi: [1.65, 40], napol: [1.65, 40], sekbete: [2.10, 170]
};
function belongs(folder) {
  while (folder) {
    if (normalize(folder.name).replace(/\s*[-–—]\s*/g, '-') === 'pjm-variados') return true;
    folder = folder.folder;
  }
  return false;
}
export function pjmMeasurements(actor, folder) {
  if (actor.type !== 'NPC') return null;
  const s = actor.system;
  const race = normalize(s.raca).replace(/-/g,' ');
  const profile = profiles[race] ?? Object.entries(profiles).find(([key]) => normalize(actor.name).split(/\s+[—–-]\s+/).includes(key))?.[1];
  const catalogHeight = alturas[normalize(actor.name)];
  const [baseHeight, baseWeight] = profile ?? [];
  const fis = Math.max(-5, Math.min(7, Number(s.atributos?.FIS) || 0));
  const updates = {};
  const rawHeight = String(s.altura ?? '').trim();
  const height = Number(rawHeight.replace(/\s*m$/i,'').replace(',','.'));
  if (!rawHeight || height === 0) {
    // Para PNJs personalizados sem referência, o porte do token dá uma estimativa de mesa.
    const footprint = Number(actor.prototypeToken?.height) || 1;
    const estimated = baseHeight ?? Math.max(.10, 1.5 * footprint);
    updates['system.altura'] = catalogHeight ?? estimated.toFixed(2).replace('.',',');
  }
  const priorEstimate = String(s.descricao ?? '').match(/<p>Peso estimado para a mesa: (\d+) kg\.<\/p>/);
  const oldEstimate = !actor.getFlag('tagmar-token-fx','medidasEstimadasPJM')?.peso &&
    priorEstimate && Number(priorEstimate[1]) === Number(s.peso);
  if (profile && belongs(folder) && (!s.peso || Number(s.peso) === 0 || oldEstimate)) {
    const ratio = height > 0 && height < 4 ? height / baseHeight : 1;
    updates['system.peso'] = Math.round(baseWeight * ratio ** 2 * (1 + .05 * fis));
  }
  if (!Object.keys(updates).length) return null;
  updates['flags.tagmar-token-fx.medidasEstimadasPJM'] = {
    ...actor.getFlag('tagmar-token-fx','medidasEstimadasPJM'),
    ...Object.fromEntries(Object.entries(updates).map(([k,v]) => [k.slice(7), v]))
  };
  if (oldEstimate && updates['system.peso']) {
    updates['system.descricao'] = s.descricao.replace(priorEstimate[0], '<p>Peso estimado para a mesa: '+updates['system.peso']+' kg.</p>');
  }
  return updates;
}
async function fill(actor, folder) {
  const updates = pjmMeasurements(actor, folder);
  if (updates) await actor.update(updates);
}
export async function fillPjmWorld() {
  if (!game.user.isActiveGM) return;
  for (const actor of game.actors) await fill(actor,actor.folder);
  for (const scene of game.scenes) for (const token of scene.tokens) {
    if (token.actorLink || !token.actor) continue;
    await fill(token.actor,game.actors.get(token.actorId)?.folder);
  }
}
Hooks.once('ready',fillPjmWorld);
Hooks.on('preCreateActor',actor => {
  const updates = pjmMeasurements(actor,actor.folder);
  if (updates) actor.updateSource(updates);
});
Hooks.on('updateActor',(actor,change) => {
  if (game.user.isActiveGM && 'folder' in change) return fill(actor,actor.folder);
});
