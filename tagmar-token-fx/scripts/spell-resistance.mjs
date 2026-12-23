import {markedWard} from './protecao.mjs';
const queryName = 'tagmar-token-fx.chooseResistance';
const timeout = 300_000;

function controller(actor) {
  const owners = game.users.filter(user => user.active && !user.isGM && actor.testUserPermission(user, 'OWNER'));
  return owners.find(user => user.character?.id === actor.id) ?? owners[0] ?? game.users.activeGM;
}

async function promptChoice({name, spell, force, friendly, retry}, {user, timeout: limit} = {}) {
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
      buttons: retry ? [
        {action:'retry',label:'Marca Antimagia · Rolar de novo e usar o novo resultado'},
        {action:'keep',label:'Manter a falha',default:true}
      ] : [recommended, friendly ? 'resist' : 'accept'].map(action => ({
        action, label: label(action), default: action === recommended
      })),
      render: (_event, dialog) => {
        if (limit) timer = setTimeout(() => dialog.close(), limit - 1000);
      }
    });
  } finally { clearTimeout(timer); }
}

const extremeQuery='tagmar-token-fx.chooseExtreme';
async function askExtreme({name,spell,cost,before},{user}={}){
  if(user&&!user.isGM)throw Error('A consulta deve partir do mestre.');
  const esc=foundry.utils.escapeHTML;
  return foundry.applications.api.DialogV2.wait({
    window:{title:'Resistência Extrema'},rejectClose:false,
    content:'<p>'+esc(name)+' falhou na RM de '+esc(spell)+'.</p><p>EF de '+Number(before)+' para '+(before-cost)+'.</p>',
    buttons:[{action:'sacrifice',label:'Anular por '+Number(cost)+' EF'},{action:'keep',label:'Manter a falha',default:true}]
  });
}
export async function confirmExtreme(actor,data){
  const owner=controller(actor);
  if(!owner||(!owner.isSelf&&!game.user.isGM))return false;
  try{
    const choice=owner.isSelf?await askExtreme(data):await owner.query(extremeQuery,data,{timeout});
    return choice==='sacrifice'&&controller(actor)?.id===owner.id;
  }catch(error){console.warn('Tagmar FX | Resistência Extrema · RM mantida',error);return false}
}

const poolQuery='tagmar-token-fx.chooseNegation';
async function choosePool({name,damage},{user}={}){
  if(user&&!user.isGM)throw Error('A consulta deve partir do mestre.');
  return foundry.applications.api.DialogV2.wait({
    window:{title:'Negação Mística'},rejectClose:false,
    content:'<p>'+foundry.utils.escapeHTML(name)+' · Descontar '+Number(damage)+' de qual reserva? Fechar usa EH.</p>',
    buttons:[{action:'eh',label:'EH',default:true},{action:'karma',label:'Karma'}]
  });
}
Hooks.once('init', () => { CONFIG.queries[queryName] = promptChoice; CONFIG.queries[extremeQuery]=askExtreme; CONFIG.queries[poolQuery]=choosePool; });
export async function negationPool(actor,damage,pool){
  if(pool!=='ask')return pool;
  const data={name:actor.name,damage},owner=controller(actor);
  let reply;
  try{reply=!owner||owner.isSelf?await choosePool(data):await owner.query(poolQuery,data,{timeout})}
  catch(error){console.warn('Tagmar FX | Negação Mística',error);reply=await choosePool(data)}
  return reply==='karma'?'karma':'eh';
}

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
    if (answer === 'resist') {
      const result=await roll();
      if(result?.success!==false)return result;
      const effect=markedWard(actor);
      if(!effect?.getFlag('tagmar-token-fx','spellTimer')?.antiMark?.retry)return result;
      await effect.update({'flags.tagmar-token-fx.spellTimer.antiMark.retry':false});
      const retry={...data,retry:true};
      let choice;
      try{choice=owner.isSelf?await promptChoice(retry):await owner.query(queryName,retry,{timeout})}
      catch(error){console.warn('Tagmar FX | Marca Antimagia · RM mantida',error)}
      return choice==='retry'?roll():result;
    }
    // Fechar a janela jamais concede o efeito. O dono continua podendo escolher.
  }
}
