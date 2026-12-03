import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const flag = 'copiedSpell';
const timer = effect => effect.getFlag(MODULE_ID, 'spellTimer');
const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toUpperCase();
const escape = value => foundry.utils.escapeHTML(String(value));

function active(effect) {
  const data = timer(effect);
  if (!data || effect.disabled || effect.isSuppressed || data.expired) return false;
  const now = data.clock === 'world' ? game.time.worldTime : calendarNow(game);
  return Number.isFinite(now) && now < data.endsAt;
}

export function copiedEffects(actor) {
  return Array.from(actor?.effects ?? []).filter(effect => active(effect) && timer(effect)[flag]);
}

export function copiedLevels(item) {
  const cast = item.getFlag(MODULE_ID, flag);
  if (item.type !== 'Magia' || !cast) return null;
  const effect = copiedEffects(item.actor).find(effect => {
    const copy = timer(effect)[flag];
    return copy.cast === cast && copy.itemId === item.id;
  });
  return effect ? [timer(effect)[flag].tier] : [];
}

export function spendableCopy(item) {
  return copiedEffects(item.actor).find(effect => {
    const copy = timer(effect)[flag];
    return copy.cast === item.getFlag(MODULE_ID, flag) && copy.itemId === item.id && copy.stored;
  });
}

export function prepaidCopy(item) {
  const cast = item.getFlag(MODULE_ID, flag);
  if (!cast) return null;
  return copiedEffects(item.actor).find(effect => {
    const copy = timer(effect)[flag];
    return copy.cast === cast && copy.itemId === item.id && Number.isSafeInteger(copy.uses) && copy.uses > 0;
  }) ?? null;
}

export async function spendPrepaidCopy(effect, karma) {
  const data = timer(effect)[flag];
  const uses = karma / data.tier;
  if (!active(effect) || !effect.parent.effects.has(effect.id) || !Number.isSafeInteger(uses) || uses < 1 || uses > data.uses)
    throw Error('O Karma reservado para a cópia não cobre esta evocação.');
  if (uses === data.uses) await effect.delete();
  else await effect.update({
    ['flags.' + MODULE_ID + '.spellTimer.copiedSpell.uses']: data.uses - uses,
    ['flags.' + MODULE_ID + '.spellTimer.note']: 'Efeito ' + data.tier + ' · ' + (data.uses - uses) + ' uso(s) restante(s)'
  });
}

export function assimilationLink(item) {
  return item.actor.effects.find(effect => active(effect) && timer(effect).source === item.uuid &&
    timer(effect).assimilationLink);
}

function eligible(item, tier, rule, effectLevels) {
  if (item.type !== 'Magia' || item.getFlag(MODULE_ID, flag) || normalize(item.name).startsWith('ASSIMILACAO')) return false;
  const hierarchy = String(item.flags?.tagmarSync?.acquisitionList ?? '').split('/').map(normalize);
  const mage = hierarchy.includes('MAGO');
  const alchemy = hierarchy.includes('COLEGIO ALQUIMICO');
  const basic = hierarchy.includes('BASICA');
  const college = hierarchy.some(group => group.startsWith('COLEGIO '));
  const accepted = rule.group === 'alchemy' ? alchemy :
    rule.group === 'basic' ? alchemy || mage && basic :
      mage && (basic || college) || rule.group === 'wide' && (hierarchy.includes('BARDO') || hierarchy.includes('BARDOS') || hierarchy.includes('RASTREADOR'));
  return accepted && (rule.exact ? tier === rule.cap : tier >= 1 && tier <= rule.cap) &&
    effectLevels(item).includes(tier);
}

export async function chooseAssimilatedCopies(item, link) {
  const data = timer(link).assimilationLink;
  const target = await fromUuid(data.target);
  const slots = Math.min(3, 3 - copiedEffects(item.actor).length);
  if (!target?.actor || slots <= 0) throw Error('Alvo indisponível ou três magias já estão assimiladas.');
  const {spellEffectLevels} = await import('/systems/' + game.system.id + '/modules/spellEffectLevels.mjs');
  const choices = Array.from(target.actor.items).flatMap(spell => spell.type === 'Magia' ?
    spellEffectLevels(spell).filter(tier => eligible(spell, tier, data.rule, spellEffectLevels))
      .map(tier => ({spell, tier})) : []);
  if (!choices.length) throw Error('A ficha do alvo não contém uma magia elegível com origem cadastrada.');
  const options = choices.map(({spell, tier}) => '<option value="' + escape(spell.id + ':' + tier) + '">' +
    escape(spell.name) + ' · efeito ' + tier + '</option>').join('');
  return foundry.applications.api.DialogV2.wait({
    window: {title: 'Assimilação · ' + target.name},
    content: '<p>Escolha até ' + slots + ' magias cuja evocação começou e terminou durante o elo. Confirme os efeitos usados com a mesa.</p>' +
      Array.from({length: slots}, (_, i) => '<label>Magia ' + (i + 1) + '<select name="copy"><option value="">Nenhuma</option>' + options + '</select></label>').join('') +
      '<label><input type="checkbox" name="observed" required> As evocações escolhidas começaram e terminaram dentro do elo.</label>',
    buttons: [
      {action: 'copy', label: 'Assimilar e encerrar o elo', callback: (_event, button) => {
        const choices = [...button.form.querySelectorAll('select[name="copy"]')].map(select => select.value).filter(Boolean);
        if (!button.form.elements.observed.checked || !choices.length) throw Error('Escolha e confirme as evocações observadas.');
        return choices;
      }},
      {action: 'cancel', label: 'Cancelar', callback: () => null}
    ],
    rejectClose: false
  });
}

export async function grantCopiedSpell(item, spell, tier, rule, token, message, applyMarker) {
  const raw = spell.toObject();
  delete raw._id;
  delete raw.folder;
  const [copy] = await item.actor.createEmbeddedDocuments('Item', [{
    ...raw, effects: [],
    system: {...raw.system, nivel: 0},
    flags: {...raw.flags, [MODULE_ID]: {[flag]: message.id}}
  }]);
  try {
    await applyMarker(item.actor, item, {
      effectName: rule.title + ' · ' + spell.name,
      effectNote: 'Efeito ' + tier + (rule.uses ? ' · ' + rule.uses + ' uso(s) reservado(s)' : rule.stored ? ' · um uso' : ''),
      reviewedLevel: rule.level, markerKey: copy.id, duration: rule.minutes, unit: 'minutes',
      copiedSpell: {itemId: copy.id, tier, cast: message.id, stored: rule.stored, uses: rule.uses,...(rule.prepaidForce?{prepaidForce:rule.prepaidForce}:{}),...(Number.isFinite(rule.storedExactForce)?{storedExactForce:rule.storedExactForce}:{}),...(rule.freeStored?{freeStored:true}:{}),...(rule.encore?{encore:rule.encore}:{})}
    }, token, message.id, message.whisper);
    const effect = copiedEffects(item.actor).find(mark => timer(mark)[flag].itemId === copy.id);
    if (!effect) throw Error('O efeito da cópia não pôde ser registrado.');
    return {copy, effect};
  } catch (error) {
    await copy.delete();
    throw error;
  }
}

export async function resolveAssimilatedCopies(item, link, choices, message, applyMarker) {
  if (!link || !active(link)) throw Error('O elo de Assimilação expirou.');
  const data = timer(link).assimilationLink;
  const target = await fromUuid(data.target), source = await fromUuid(data.source);
  if (!target?.actor || source?.actor?.uuid !== item.actor.uuid) throw Error('Os tokens do elo estão indisponíveis.');
  if (!Array.isArray(choices) || !choices.length || choices.length + copiedEffects(item.actor).length > 3)
    throw Error('É permitido manter até três magias assimiladas.');
  const {spellEffectLevels} = await import('/systems/' + game.system.id + '/modules/spellEffectLevels.mjs');
  const plans = choices.map(value => {
    const [id, tier, extra] = String(value).split(':');
    const spell = target.actor.items.get(id);
    if (extra !== undefined || !spell || !eligible(spell, Number(tier), data.rule, spellEffectLevels))
      throw Error('A magia ou o nível não pertence às listas permitidas.');
    return {spell, tier: Number(tier)};
  });
  if (new Set(plans.map(({spell}) => normalize(spell.name))).size !== plans.length)
    throw Error('Escolha magias distintas.');
  const created = [];
  try {
    for (const {spell, tier} of plans) {
      const {copy} = await grantCopiedSpell(item, spell, tier, {
        level: data.level, minutes: data.rule.minutes, stored: data.rule.stored, title: 'Assimilação'
      }, source.object, message, applyMarker);
      created.push(copy);
    }
    await link.delete();
  } catch (error) {
    const ids = new Set(created.map(copy => copy.id));
    const effects = copiedEffects(item.actor).filter(effect => ids.has(timer(effect)[flag].itemId));
    if (effects.length) await item.actor.deleteEmbeddedDocuments('ActiveEffect', effects.map(effect => effect.id));
    if (created.length) await item.actor.deleteEmbeddedDocuments('Item', created.map(copy => copy.id).filter(id => item.actor.items.has(id)));
    throw error;
  }
  return plans.map(({spell, tier}) => spell.name + ' ' + tier);
}

export function registerCopiedSpells(enqueue, primary) {
  const clean = effect => {
    const copy = timer(effect)?.[flag], actor = effect.parent;
    if (!copy || primary()?.id !== game.user.id) return;
    void enqueue(async () => {
      const item = actor.items.get(copy.itemId);
      if (item?.getFlag(MODULE_ID, flag) === copy.cast && !copiedLevels(item)?.length) await item.delete();
    });
  };
  Hooks.on('updateActiveEffect', clean);
  Hooks.on('deleteActiveEffect', clean);
}
