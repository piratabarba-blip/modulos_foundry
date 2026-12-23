export const readingNames=[
 ['explorar fraqueza','weakness'],['explorar ponto fraco','weakPoint'],['leitura da batalha','battleRead'],
 ['confundir oponentes','confuse'],['intimidar','intimidate'],['provocar','taunt'],['voz de comando','commandVoice']
];
const turns=['Rodadas (0 até o fim do combate)',0,0,100];
const adjust=['Ajuste de FA no teste de Moral',0,-100,100];
export const readingFields={
 weakness:{weakCol:['Colunas contra o adversário',1,-50,50],weakDef:['Defesa contra o adversário',0,-50,50],missOpens:['Abrir Ataque Oportuno após erro ou dano zero',true],critEH:['Crítico · parcela máxima em EH (%)',0,0,100],readTurns:turns},
 weakPoint:{observe:['Rodadas de observação',1,0,100],pointDivisor:['Divisor da FA (arredonda para cima)',3,1,100],pointAdjust:['Ajuste nas colunas de ataque',0,-50,50],bright:['Boa iluminação · dificuldade',2,0,6],dim:['Pouca iluminação · dificuldade',4,0,6],darkPoint:['Escuro · dificuldade',6,0,6],senseAdjust:['Ajuste no teste de Usar os Sentidos',0,-50,50],retrySense:['Aprimorado · nova tentativa em caso de falha',false],readTurns:turns},
 battleRead:{readTargets:['Adversários por rodada',1,1,50],readTurns:['Duração em rodadas',1,1,100],interrupts:['Anulações por adversário por rodada',1,1,20],meleeOnly:['Oferecer anulação apenas em corpo a corpo',true]},
 confuse:{trickCol:['Ajuste no teste da técnica',0,-50,50],trickRank:['Aprimoramento em níveis de resultado',0,0,6],backfire:['Verde · provocados',2,0,50],noticedGreen:['Verde · percebem o truque',5,0,50],noticedWhite:['Branco · percebem o truque',3,0,50],lateYellow:['Amarelo · perdem iniciativa',1,0,50],lateOrange:['Laranja · perdem iniciativa',2,0,50],lateRed:['Vermelho · perdem iniciativa',3,0,50],mislead:['Azul · atacar um aliado',1,0,50],surrender:['Cinza · rendição ou fuga (0 todos)',0,0,50],lateTurns:['Rodadas com iniciativa atrasada',1,1,100]},
 intimidate:{moraleAdjust:adjust,loseFA:['Descontar a FA da EH',true],loseAdjust:['Ajuste da perda de EH',0,-100,100],fearInit:['Ajuste de iniciativa',-4,-50,50],readTurns:turns},
 taunt:{moraleAdjust:adjust,tauntTargets:['Adversários',1,1,50],readTurns:['Duração em rodadas',2,1,100],loseActions:['Adversários sem ação',0,0,50],inactiveTurns:['Rodadas sem ação',1,1,100],suggestRange:['Alcance de referência em metros',20,0,5000]},
 commandVoice:{groupInit:['Bônus de iniciativa',1,-50,50],groupSize:['Participantes incluindo o líder',6,1,50],readTurns:['Duração em rodadas',1,1,100]}
};
export const readingHelp={
 weakness:'A mesa confirma a observação prévia. Trocar de adversário encerra a vantagem anterior. Para o crítico, selecione a vítima e aplique o dano pelo cartão.',
 weakPoint:'0 dispensa o teste. 1 fácil, 2 médio, 3 difícil, 4 muito difícil, 5 absurdo e 6 impossível. O bônus vale após a observação.',
 battleRead:'Escolha os oponentes em cada rodada. A mesa confirma se a técnica já foi usada. Anular retira a técnica do confronto e preserva o ataque comum.',
 confuse:'Escolha quem percebeu ou sofreu o truque após a rolagem. O atraso vale a partir da próxima rodada. A mesa conduz ações, fuga e rendição.',
 intimidate:'Use ao entrar em combate corpo a corpo. Cada adversário rola Moral uma vez por combate. Quem passa fica imune à nova tentativa.',
 taunt:'Cada escolhido testa Moral. A mesa decide quem perde a ação entre os que falharam e pode confirmar exceções ao atacar.',
 commandVoice:'Use no início da rodada. O líder já entra na conta. A mesa avalia se houve surpresa.'
};
export const isReading=k=>Object.hasOwn(readingFields,k);
export function readingDefaults(k){
 const base=Object.fromEntries(Object.entries(readingFields[k]).map(([id,s])=>[id,s[1]]));
 const levels=k==='battleRead'?[1,2,4,6,8,10]:['weakness','commandVoice','taunt'].includes(k)?[1,3,5,7,9]:[1];
 return levels.map((level,i)=>{
  const r={level,...base};
  if(k==='weakness')Object.assign(r,{weakCol:[1,3,3,5,5][i],weakDef:i>=2?2:0,critEH:i===4?50:0});
  if(k==='battleRead')Object.assign(r,{readTargets:[1,2,2,2,3,3][i],readTurns:[1,1,2,3,3,4][i]});
  if(k==='taunt')Object.assign(r,{tauntTargets:i+1,readTurns:2*(i+1),loseActions:Math.max(0,i-2)});
  if(k==='commandVoice')r.groupInit=i+1;
  return r;
 });
}
export function readingSummary(r){
 if(r.weakCol!=null)return 'Ataque '+r.weakCol+' · Defesa '+r.weakDef+' · Crítico '+r.critEH+'%';
 if(r.pointDivisor!=null)return 'FA ÷ '+r.pointDivisor+' · Observação '+r.observe;
 if(r.readTargets!=null)return r.readTargets+' alvo(s) · '+r.readTurns+' rodada(s)';
 if(r.trickRank!=null)return 'Truque · Avanço '+r.trickRank;
 if(r.fearInit!=null)return 'Iniciativa '+r.fearInit+' · Moral';
 if(r.tauntTargets!=null)return r.tauntTargets+' alvo(s) · '+r.readTurns+' rodada(s)';
 if(r.groupInit!=null)return 'Iniciativa '+r.groupInit+' · Até '+r.groupSize;
}
export const pointBonus=(r,fa)=>Math.ceil(fa/r.pointDivisor)+r.pointAdjust;
export function trickResult(r,color){
 const table=['verde','branco','amarelo','laranja','vermelho','azul','cinza'];
 const idx=table.indexOf(color==='roxo'?'azul':color);
 const rank=Math.min(6,Math.max(0,idx)+r.trickRank);
 return {color:table[rank],notice:rank===0?r.noticedGreen:rank===1?r.noticedWhite:0,
  amount:[r.backfire,0,r.lateYellow,r.lateOrange,r.lateRed,r.mislead,r.surrender||Infinity][rank],
  mode:['backfire','none','late','late','late','mislead','flee'][rank]};
}
