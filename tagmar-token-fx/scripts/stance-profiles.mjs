export const stanceNames=[
 ['postura defensiva','stanceDef'],['postura ofensiva','stanceOff'],['acurar','focusEnemy'],
 ['furia','rage'],['concentracao','concentrate'],['imprevisibilidade','unpredictable']
];
const duration={stanceTurns:['Rodadas (0 até encerrar)',1,0,100]};
const indirect={indirect:['Ajustar também o dano recebido de magias indiretas',true]};
export const stances={
 stanceDef:{...duration,shieldSteps:['Dano recebido em faixas de 25%',-1,-8,8],...indirect,reversal:['Oferecer troca da falha crítica do atacante',true],selfSteps:['Dano no próprio atacante em faixas de 25%',1,0,8]},
 stanceOff:{...duration,criticalAt:['Crítico no d20 a partir de',19,2,20],outSteps:['Dano causado em faixas de 25%',1,-8,8],inSteps:['Dano recebido em faixas de 25%',1,-8,8],...indirect},
 focusEnemy:{...duration,perCol:['Somar PER à coluna contra o alvo',true],perDamage:['Somar PER em pontos de dano contra o alvo',true],focusCol:['Ajuste de coluna',0,-50,50],flatDamage:['Ajuste de dano em pontos',0,-100,100],expose:['Outros adversários recebem parte da PER',true],divisor:['Divisor da PER (arredonda para cima)',2,1,20],exposure:['Ajuste de coluna dos outros adversários',0,-50,50],improvedSteps:['Aprimoramento em faixas de 25% (0 desliga)',0,0,8],improvedUses:['Acertos aprimorados por rodada',1,1,30]},
 rage:{stanceTurns:['Rodadas (0 até o fim do combate)',0,0,100],rageCol:['Bônus de coluna',3,-50,50],efLimit:['EF mínima para continuar lutando',-10,-100,0],fearWard:['Imune a medo, covardia e terror',true],painWard:['Imune a efeitos de dor',true],lastTurn:['Agir por último na rodada de ativação',true],exitRank:['Teste de saída (1 fácil a 6 impossível)',1,1,6],exitCol:['Ajuste de coluna para sair da Fúria',0,-50,50]},
 concentrate:{stanceTurns:['Limite de rodadas (0 até concluir a evocação)',0,0,100],linkCast:['Encerrar junto com a evocação',true],walking:['Caminhar até a VB',true],mental:['Testes mentais e sensoriais',true],shocks:['Tremores e solavancos',false],skills:['Outras habilidades',false],jog:['Corrida de fundo',false],ehHit:['Dano de 100% ou mais na EH',false],sprint:['Corrida curta',false],efHit:['Dano na EF',false],conscious:['Qualquer situação enquanto consciente',false]},
 unpredictable:{...duration,fightDef:['Defesa Ativa em combate',0,-30,30],flightDef:['Defesa Ativa em fuga',2,-30,30],flee:['Sugerir fuga ao ativar',false]}
};
export const stanceHelp={
 stanceDef:'Substitui a Postura Ofensiva. Uma faixa negativa reduz o dano sem mudar a cor do acerto. A troca da falha é opcional.',
 stanceOff:'Substitui a Postura Defensiva. Os ajustes de dano valem para golpes que acertam. O crítico usa a tabela do sistema.',
 focusEnemy:'Escolha um oponente. A mesa confere o estágio. O aprimoramento aumenta só o dano dos acertos escolhidos.',
 rage:'A mesa define os inimigos e o ataque obrigatório. Use o teste para sair depois da vitória. Se falhar, tente na rodada seguinte.',
 concentrate:'Ative no começo da evocação. Marque o que preserva o foco. Na ficha, confira situações que dependem da decisão da mesa.',
 unpredictable:'Escolha combate ou fuga ao ativar. O bônus só altera a Defesa Ativa.'
};
export const isStance=k=>Object.hasOwn(stances,k);
export function stanceDefaults(k){
 const base=Object.fromEntries(Object.entries(stances[k]).map(([key,s])=>[key,s[1]]));
 if(!['rage','concentrate','unpredictable'].includes(k))return [{level:1,...base}];
 return [1,2,4,6,8,10].map((level,i)=>{
  const r={level,...base};
  if(k==='rage')r.note=['Inimigo pessoal odiado.','Inimigo declarado em batalha.','Oponente neutro em batalha ou odiado fora dela.','Desconhecido mesmo fora de combate.','Até uma pessoa querida.','Qualquer situação.'][i];
  if(k==='concentrate')Object.assign(r,{shocks:i>=1,skills:i>=2,jog:i>=3,ehHit:i>=3,sprint:i>=4,efHit:i>=4,conscious:i>=5});
  if(k==='unpredictable')Object.assign(r,{fightDef:[0,2,2,3,3,4][i],flightDef:[2,2,3,3,4,4][i],flee:i===0});
  return r;
 });
}
export function stanceSummary(r){
 if(r.shieldSteps!=null)return 'Dano recebido '+r.shieldSteps*25+'%';
 if(r.criticalAt!=null)return 'Crítico em '+r.criticalAt+' ou mais';
 if(r.perCol!=null)return 'Foco em um adversário';
 if(r.rageCol!=null)return 'Colunas '+r.rageCol+' · EF até '+r.efLimit;
 if(r.linkCast!=null)return r.conscious?'Enquanto consciente':r.efHit?'Até dano na EF':r.ehHit?'Até dano na EH':'Manter a evocação';
 if(r.fightDef!=null)return 'Combate '+r.fightDef+' · Fuga '+r.flightDef;
}
