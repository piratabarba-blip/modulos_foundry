export const movementNames=[
 ['atravessar o oponente','traverse'],['conduzir o oponente','drive'],['imobilizar','immobilize'],
 ['prender','pin'],['pressionar o oponente','press'],['recuo estrategico','withdraw']
];
export const colors=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
const byColor=(label,last)=>Object.fromEntries(colors.map((c,i)=>['score'+i,[label+' · '+c,[0,0,1,2,3,4,4,last][i],0,50]]));
const test={resist:['Rolar RF por padrão',true],offset:['Ajuste de FA',0,-40,40]};
const improve={raise:['Aprimoramento em faixas de cor',0,0,6]};
const duration={turns:['Duração em rodadas',1,1,99]};
const adjust=['Ajuste de coluna',0,-40,40];
export const movements={
 traverse:{extra:['Adversários extras',1,1,2],adjust,firstStep:['Primeiro golpe · faixas de 25%',-2,-6,6],secondStep:['Segundo golpe · faixas de 25%',0,-6,6]},
 drive:{...test,useFA:['Usar FA total em vez do nível',false],meters:['Deslocamento máximo (m)',1,0,100],freeDir:['Qualquer direção',false],pushOnly:['Somente para trás',false],trip:['Permitir derrubar',false],combine:['Derrubar junto com o deslocamento',false]},
 immobilize:{...improve,...byColor('Bônus',5),attackBonus:['Aplicar bônus ao atacar o imobilizado',true],holdBonus:['Aplicar bônus à FA para manter a imobilização',true],offset:['Ajuste à FA de manutenção',0,-40,40]},
 pin:{adjust,blue:['Prender no azul',true],dark:['Prender no azul escuro (roxo)',true],onEF:['Prender se tirar EF',true],stopVB:['Zerar VB',true],heavy:['Ajuste para armas pesadas',-5,-40,40],escapeRank:['Escapar · dificuldade de 1 a 6',3,1,6],opportunist:['Permitir Ataque Oportuno ao captor',true]},
 press:{...test,...duration,opponents:['Máximo de oponentes',1,1,50],retreat:['Recuo em metros',2,0,100],together:['Se um falhar, todos recuam',false],blockAdvance:['Impedir avanço',true],noMulti:['Inibir ataques múltiplos',false],noBonus:['Inibir técnicas de bônus na coluna',false],mishap:['Falha crítica · 0 nenhuma, 1 primeira, 2 todas',0,0,2]},
 withdraw:{...duration,...improve,...byColor('Pessoas protegidas',10),selfGray:['No cinza, incluir o protetor sem gastar vaga',true],stopOpportunity:['Neutralizar Ataque Oportuno pela fuga',true]}
};
export const movementHelp={
 traverse:'Use a mesma arma após incapacitar o primeiro adversário. A mesa confere o trajeto e a VB. Cada faixa negativa reduz o dano em 25%.',
 drive:'A mesa avalia obstáculos e perigos. A RF usa o nível aprendido ou a FA total, mais o ajuste.',
 immobilize:'Use depois de prender. O bônus vale contra o alvo escolhido até a soltura. Zero indica falha.',
 pin:'Só conta a perda efetiva de EF. Escapar vai de fácil (1) a impossível (6). A mesa pode ajustar ao tentar.',
 press:'A RF usa a FA da técnica. Mesmo quem resiste não pode avançar enquanto a pressão durar, se a opção estiver ativa.',
 withdraw:'Zero indica falha. Os aliados fogem e o protetor os defende antes de recuar. A mesa coordena a ordem.'
};
export const isMovement=k=>Object.hasOwn(movements,k);
export function movementDefaults(k){
 const r=Object.fromEntries(Object.entries(movements[k]).map(([key,s])=>[key,s[1]]));
 if(k==='traverse')return [1,2,4,6,8,10].map((level,i)=>({...r,level,extra:i<3?1:2,firstStep:Math.min(0,i-2),secondStep:i<3?0:i-5}));
 if(k==='drive')return [1,2,4,6,8,10].map((level,i)=>({...r,level,meters:[1,2,3,4,2,4][i],freeDir:[2,3,5].includes(i),pushOnly:i===4,trip:i>=4,combine:i===5}));
 if(k==='press')return [1,3,5,7,9].map((level,i)=>({...r,level,opponents:Math.min(i+1,3),together:i>=1,noMulti:i>=1,noBonus:i>=2,mishap:Math.max(0,i-2)}));
 return [{level:1,...r}];
}
export function movementSummary(r){
 if(r.firstStep!=null)return r.extra+' ataque(s) extra(s)';
 if(r.freeDir!=null)return r.meters+' m'+(r.trip?' · queda':'');
 if(r.holdBonus!=null)return 'Manter imobilização · bônus por cor';
 if(r.escapeRank!=null)return 'Escapar '+r.escapeRank+' · armas pesadas '+r.heavy;
 if(r.mishap!=null)return r.opponents+' oponente(s) · '+r.retreat+' m';
 if(r.selfGray!=null)return 'Cobertura por cor · '+r.turns+' rodada(s)';
}
export const pinColor=(r,c)=>c==='azul'&&r.blue||c==='roxo'&&r.dark;
export function grade(r,color){
 const raw=colors.indexOf(color);
 const rank=raw<0?0:Math.min(7,raw+r.raise+(r.raise>0&&raw<=5&&raw+r.raise>=6?1:0));
 return {score:r['score'+rank],rank};
}
