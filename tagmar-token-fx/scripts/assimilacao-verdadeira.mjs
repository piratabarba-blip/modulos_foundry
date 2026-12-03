import {MODULE_ID} from './core.mjs';
import {copiedEffects, grantCopiedSpell} from './magia-copiada.mjs';
import {textOf, spellFingerprint} from './catalogue-spell-text.mjs';

const escape = value => foundry.utils.escapeHTML(String(value));
const normalize = value => String(value ?? '').normalize('NFC').trim().toLocaleLowerCase('pt-BR');
const familiarity = [
  ['Rotineiro', 'O evocador já assimilou esta magia.'],
  ['Fácil', 'Já viu a magia ser evocada.'],
  ['Médio', 'É da mesma especialização.'],
  ['Difícil', 'É da mesma profissão.'],
  ['Muito difícil', 'É da lista básica de outra profissão.'],
  ['Absurdo', 'É de uma especialização de outra profissão.']
];

export function trueAssimilationFields(item) {
  const reserves = copiedEffects(item.actor);
  const options = reserves.map(effect => '<option value="' + escape(effect.id) + '">' +
    escape(effect.name) + '</option>').join('');
  const difficulties = familiarity.map(([name, description], i) =>
    '<option value="' + i + '">' + escape(name + ' · ' + description) + '</option>').join('');
  return '<fieldset data-true-assimilation><legend>Evocação observada</legend>' +
    '<label>Origem<select name="copyOrigin"><option value="creature">Criatura marcada na cena</option>' +
    '<option value="item">Objeto mágico tocado</option></select></label>' +
    '<label>Magia em evocação<input name="copySpell" maxlength="120" placeholder="Nome exato na ficha da criatura"></label>' +
    '<label>UUID da magia, para objeto<input name="copyUuid" maxlength="240" placeholder="UUID da magia evocada pelo objeto"></label>' +
    '<label>Efeito observado, confirmado pela mesa<input type="number" name="copyTier" min="1" step="1"></label>' +
    '<label>Usos para reservar<input type="number" name="copyUses" value="1" min="1" step="1"></label>' +
    '<label>Dificuldade de Misticismo<select name="copyDifficulty"><option value="">Escolha com a mesa</option>' + difficulties + '</select></label>' +
    '<label>Resultado do teste<select name="copyMysticism"><option value="">Escolha</option><option value="pass">Passou</option>' +
    '<option value="guess">Falhou e vai arriscar o nível escolhido</option></select></label>' +
    (reserves.length >= 3 ? '<label>Cópia antiga a esquecer<select name="copyReplace"><option value="">Escolha</option>' +
      options + '</select></label>' : '') +
    '<label><input type="checkbox" name="copyObserved"> A mesa confirmou que a evocação foi acompanhada do início ao fim, sem ritual.</label></fieldset>';
}

export function readTrueAssimilation(row) {
  const field = name => row.querySelector('[name="' + name + '"]');
  return {
    origin: field('copyOrigin').value,
    name: field('copySpell').value.trim(),
    uuid: field('copyUuid').value.trim(),
    tier: field('copyTier').valueAsNumber,
    uses: field('copyUses').valueAsNumber,
    difficulty: field('copyDifficulty').value,
    mysticism: field('copyMysticism').value,
    replace: field('copyReplace')?.value,
    observed: field('copyObserved').checked
  };
}

export async function prepareTrueAssimilation(item, config, data, source, targets, scene, native) {
  if (!data?.observed || !/^[0-5]$/.test(data.difficulty) || !['pass', 'guess'].includes(data.mysticism))
    throw Error('Confirme a evocação observada e registre o resultado de Misticismo com a mesa.');
  if (!Number.isSafeInteger(data.tier) || data.tier < 1 || !Number.isSafeInteger(data.uses) || data.uses < 1)
    throw Error('Informe o efeito observado e o número de usos a reservar.');
  let spell;
  if (data.origin === 'creature') {
    const [target] = targets;
    if (targets.length !== 1 || !target?.actor || target.actor.uuid === item.actor.uuid || !target.object?.center || !source.object?.center)
      throw Error('Marque a outra criatura que está evocando.');
    const scale = scene.grid.size / scene.grid.distance;
    const distance = Math.hypot(target.object.center.x - source.object.center.x, target.object.center.y - source.object.center.y) / scale;
    if (!Number.isFinite(distance) || distance > 20) throw Error('A criatura precisa estar a até 20 metros.');
    const candidates = target.actor.items.filter(doc => doc.type === 'Magia' && normalize(doc.name) === normalize(data.name)
      && !doc.getFlag(MODULE_ID, 'copiedSpell') && !doc.getFlag(MODULE_ID, 'ancestralBorrowed'));
    const unique = new Map(candidates.map(candidate => [spellFingerprint(candidate.system.efeito?.trim() || candidate.system.descricao), candidate]));
    if (unique.size !== 1) throw Error('A ficha marcada precisa ter uma regra identificável para essa magia.');
    spell = [...unique.values()][0];
  } else if (data.origin === 'item' && typeof data.uuid === 'string' && data.uuid.length <= 240) {
    spell = await fromUuid(data.uuid);
    if (!spell?.pack?.startsWith(game.system.id + '.') || !['criando-fichas-t3er','terras-selvagens-t3er'].some(pack => spell.pack.endsWith('.' + pack)))
      throw Error('Informe o UUID da magia efetivamente evocada pelo objeto tocado, no compêndio do sistema.');
  }
  const text = textOf(spell?.system?.efeito?.trim() || spell?.system?.descricao).slice(0, 5);
  if (spell?.type !== 'Magia' || normalize(spell.name).startsWith('assimilação') ||
      text.some(line => /^evocaç[aã]o\s*:\s*ritual\b/iu.test(line)) || !native.spellEffectLevels(spell).includes(data.tier))
    throw Error('Escolha uma magia com o efeito informado e uma evocação elegível.');
  if (data.tier > config.reviewedLevel) {
    if (data.mysticism === 'pass') throw Error('O teste revelou que o nível de Assimilação Verdadeira precisa ser pelo menos ' + data.tier + '.');
    return null;
  }
  const reserves = copiedEffects(item.actor);
  const replace = reserves.length >= 3 ? reserves.find(effect => effect.id === data.replace) : null;
  if (reserves.length >= 3 && !replace) throw Error('Escolha uma das três magias assimiladas para esquecer.');
  const reserve = data.tier * data.uses;
  if (!Number.isSafeInteger(reserve)) throw Error('A reserva de Karma é inválida.');
  return {spell, tier: data.tier, uses: data.uses, reserve, replace};
}

export async function resolveTrueAssimilation(item, config, plan, cost, source, message, applyMarker, pay) {
  if (!plan) {
    await pay(item.actor, cost);
    return 'O nível escolhido foi insuficiente. O Karma da tentativa foi gasto.';
  }
  const balance = cost.available - (cost.spent - (cost.sphereDraw ?? 0));
  if (plan.reserve > balance) throw Error('O Karma disponível precisa cobrir a evocação e a reserva de todos os usos.');
  const {copy, effect} = await grantCopiedSpell(item, plan.spell, plan.tier, {
    level: config.reviewedLevel, minutes: 480, uses: plan.uses,
    title: 'Assimilação Verdadeira'
  }, source.object, message, applyMarker);
  try {
    await pay(item.actor, cost, {}, plan.reserve);
  } catch (error) {
    await effect.delete();
    if (item.actor.items.has(copy.id)) await copy.delete();
    throw error;
  }
  if (plan.replace) await plan.replace.delete();
  return plan.spell.name + ' ' + plan.tier + ' · ' + plan.uses + ' uso(s) reservado(s) por oito horas.';
}
