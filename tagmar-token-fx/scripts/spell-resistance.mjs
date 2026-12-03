const queryName = 'tagmar-token-fx.chooseResistance';
const timeout = 300_000;

function controller(actor) {
  const owners = game.users.filter(user => user.active && !user.isGM && actor.testUserPermission(user, 'OWNER'));
  return owners.find(user => user.character?.id === actor.id) ?? owners[0] ?? game.users.activeGM;
}

async function promptChoice({name, spell, force, friendly}, {user, timeout: limit} = {}) {
  if (user && !user.isGM) throw Error('A consulta de RM deve partir do mestre.');
  const escape = foundry.utils.escapeHTML;
  const recommended = friendly ? 'accept' : 'resist';
  const label = action => (action === 'accept' ? 'Aceitar efeito' : 'Resistir (RM)') +
    (action === recommended ? ' · sugerido' : '');
  let timer;
  try {
    return await foundry.applications.api.DialogV2.wait({
      window: {title: 'Resistência à Magia'},
      position: {width: 420},
      rejectClose: false,
      content: '<p><strong>' + escape(name) + '</strong> · ' + escape(spell) + ' · FA ' + Number(force) + '</p>',
      buttons: [recommended, friendly ? 'resist' : 'accept'].map(action => ({
        action, label: label(action), default: action === recommended
      })),
      render: (_event, dialog) => {
        if (limit) timer = setTimeout(() => dialog.close(), limit - 1000);
      }
    });
  } finally { clearTimeout(timer); }
}

Hooks.once('init', () => { CONFIG.queries[queryName] = promptChoice; });

/** Only spell saves use this entry point. Manual rolls still go straight to the system. */
export async function spellResistance(actor, force, kind, {whisper, token, card, spell, magical = true, rollAs = actor} = {}) {
  const roll = () => actor._rollResistencia.call(rollAs, force, kind, {whisper});
  if (kind !== 'Magía' || !magical) return roll();
  const request = card?.flags?.['tagmar-token-fx']?.castRequest;
  const item = request?.itemUuid ? await fromUuid(request.itemUuid) : null;
  const tokens = actor.getActiveTokens?.(false, true) ?? [];
  const supplied = token?.document ?? token;
  const target = (supplied?.documentName === 'Token' ? supplied : null) ?? actor.token ?? (tokens.length === 1 ? tokens[0] : actor.prototypeToken);
  const data = {name: target?.name ?? actor.name, spell: spell ?? item?.name ?? 'Efeito mágico',
    force, friendly: target?.disposition === CONST.TOKEN_DISPOSITIONS.FRIENDLY};
  let owner = controller(actor);
  if (!owner) throw Error('Conecte o mestre ou o jogador que controla o alvo para decidir a RM.');
  for (;;) {
    let answer;
    if (owner.isSelf) answer = await promptChoice(data);
    else {
      if (!game.user.isGM) throw Error('Encaminhe a evocação pelo mestre conectado para consultar o controlador do alvo.');
      try { answer = await owner.query(queryName, data, {timeout}); }
      catch (error) {
        if (owner.active && actor.testUserPermission(owner, 'OWNER')) {
          await foundry.applications.api.DialogV2.prompt({window: {title: 'Resistência à Magia'},
            content: '<p>A resposta de ' + foundry.utils.escapeHTML(owner.name) + ' não chegou.</p>',
            ok: {label: 'Consultar novamente'}});
        }
      }
    }
    const activeOwner = controller(actor);
    if (!activeOwner) throw Error('O controlador do alvo se desconectou antes de decidir a RM.');
    if (activeOwner.id !== owner.id) { owner = activeOwner; continue; }
    if (answer === 'accept') {
      const escape = foundry.utils.escapeHTML;
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({actor, token: target?.documentName === 'Token' ? target : undefined}),
        whisper: [...new Set([owner.id, ...game.users.filter(u => u.isGM).map(u => u.id), ...(whisper ?? [])])],
        content: '<p>' + escape(data.name) + ' aceitou o efeito de ' + escape(data.spell) + ' sem rolar RM.</p>'
      });
      return {success: false, waived: true};
    }
    if (answer === 'resist') return roll();
    // Fechar a janela jamais concede o efeito. O dono continua podendo escolher.
  }
}
