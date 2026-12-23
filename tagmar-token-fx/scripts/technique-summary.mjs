const signed=n=>n>0?'+'+n:String(n);
const esc=s=>foundry.utils.escapeHTML(String(s));
const attack=n=>signed(n)+' na coluna de ataque';
const damage=n=>signed(n*25)+'%';

// O texto acompanha os valores da faixa escolhida no FX.
export function techniqueDetail(t,a){
 const r=t.row??{},per=Number(a.system?.atributos?.PER)||0;
 switch(t.kind){
  case 'dodge':return 'Ao sofrer um ataque, role Desviar na coluna '+(t.fa+r.adjust)+' para reduzir o acerto.';
  case 'parry':return 'Absorve até '+t.pool+' pontos de dano enquanto houver saldo.';
  case 'evade':return 'Defesa '+signed(r.bonus+(r.addFA?t.fa:0))+' contra '+(t.left<0?'todos os golpes':t.left+' golpe(s)')+'.';
  case 'highGuard':return 'Reduz a coluna do crítico recebido em '+Math.trunc((r.bonus+(r.addFA?t.fa:0))*(t.surprised?r.surprise:100)/100)+'.';
  case 'shield':return 'Reduz o dano em '+r.reduce+'% e a velocidade base em '+r.slow+'.';
  case 'redirect':return 'Permite devolver '+r.ratio+'% do dano evitado ao aparar.';
  case 'guard':return attack(r.column+(r.addFA?t.fa:0))+' contra o adversário observado.';
  case 'counter':return 'Prepara um contra-ataque quando o adversário agir.';
  case 'watch':return 'Permite reagir antes que a ação observada termine.';
  case 'inhibit':return 'A reação pode interromper o golpe e inibir os ataques seguintes.';
  case 'riposte':return 'Usa o resultado da defesa para calcular o golpe de resposta.';
  case 'stanceDef':return 'Dano recebido '+damage(r.shieldSteps)+'.';
  case 'stanceOff':return 'Dano causado '+damage(r.outSteps)+' e recebido '+damage(r.inSteps)+'. Crítico a partir de '+r.criticalAt+'.';
  case 'rage':return attack(r.rageCol)+'. Pode lutar até '+r.efLimit+' EF.';
  case 'focusEnemy':return 'Contra o alvo em foco, '+attack(r.focusCol+(r.perCol?per:0))+' e '+signed(r.flatDamage+(r.perDamage?per:0))+' no dano.';
  case 'concentrate':return 'Ajuda a manter a evocação quando ocorre uma interrupção.';
  case 'painTolerance':return 'Pode continuar lutando até '+t.limit+' EF.';
  case 'relief':return 'Compensa penalidades de movimento na velocidade base.';
  case 'heroism':return 'Permite recuperar energia heroica ao fim do prazo.';
  case 'extreme':return 'Após falhar na RM, pode gastar EF para anular a magia.';
  case 'blindFight':return 'Compensa a penalidade de visibilidade '+(t.enemy?'contra o alvo escolhido.':'contra qualquer adversário.');
  case 'battleRead':return 'Permite interromper uma técnica observada durante o combate.';
  case 'mounted':return 'Cavaleiro e montaria usam uma reserva de EH conforme a proteção escolhida.';
  case 'centaur':return 'Montaria com '+attack(r.mountCol)+' e '+signed(r.mountDamage)+' no dano.';
  case 'weakness':return 'Contra o adversário estudado, '+attack(r.weakCol)+' e Defesa '+signed(r.weakDef)+'.';
  case 'position':return 'Restringe os ataques dos adversários selecionados nesta rodada.';
  case 'escort':return 'Protege os aliados indicados enquanto estiverem ao alcance.';
  case 'protect':return 'Permite intervir antes da rolagem contra um protegido.';
  case 'occupy':return 'Ataques na faixa ocupada recebem '+signed(-r.tight)+' na coluna.';
  default:return r.envCol&&!t.failed?attack(r.envCol)+'.':'';
 }
}

export async function announce(item,description,duration='',t){
 if(!globalThis.ChatMessage?.create||!item?.actor)return;
 const actor=item.actor;
 const detail=t?techniqueDetail(t,actor):'';
 const text=description===item.name?'':description?.startsWith(item.name+' · ')?description.slice(item.name.length+3):description;
 const lines=[text,detail,duration].filter(Boolean);
 if(!lines.length)return;
 const content='<div class="tagmar-technique-summary"><strong>'+esc(item.name)+'</strong>'+
  lines.map(line=>'<div>'+esc(line)+'</div>').join('')+'</div>';
 const data={speaker:ChatMessage.getSpeaker({actor}),content};
 try{
  ChatMessage.applyRollMode?.(data,game.settings.get('core','rollMode'));
  return await ChatMessage.create(data);
 }catch(error){
  console.warn('Tagmar | Resumo da técnica',error);
  ui.notifications.warn('A técnica foi ativada, mas o chat não recebeu o resumo.');
 }
}
