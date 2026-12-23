export const defenseNames=new Map([
 ['aparar','parry'],['defletir ataque','redirect'],['desviar','dodge'],
 ['esquiva','evade'],['guarda alta','highGuard'],['combate com escudo','shield']
]);
const adjust=['Ajuste na coluna do teste',0,-100,100];
const uses=['Usos por rodada (0 para todos)',0,0,50];
const shieldStats={};
for(const [id,title,l,m,p,step] of [['small','Pequeno',2,1,0,3],['large','Grande',1,2,0,3],['tower','Torre',0,1,2,2]]){
 for(const [key,value] of Object.entries({L:l,M:m,P:p}))shieldStats[id+key]=[title+' · '+key,value,-100,100];
 for(let i=1;i<=4;i++)shieldStats[id+i]=[title+' · dano a '+(25*i)+'%',step*i,0,500];
}
export const defenses={
 parry:{adjust,extra:['Absorção adicional',5,0,999],thrown:['Aparar arremessos',false],ranged:['Aparar projéteis',false],onFail:['Conceder o adicional no verde',false]},
 redirect:{uses,ratio:['Dano prevenido a redirecionar (%)',100,0,500],partial:['Permitir quando Aparar prevenir só parte do golpe',false]},
 dodge:{uses,adjust,disarm:['Desarmar no cinza contra golpe comum',true],critical:['Permitir cinza contra crítico',true]},
 evade:{adjust,addFA:['Somar FA à Defesa',true],bonus:['Ajuste adicional de Defesa',0,-100,100],protect:['Converter crítico em dano máximo',true],penalty:['Penalidade ao atacar a partir do azul (níveis de 25%)',1,0,10],
 ...Object.fromEntries(['Verde','Branco','Amarelo','Laranja','Vermelho','Azul','Roxo','Cinza'].map((color,i)=>['max'+i,[color+' · golpes (−1 para todos)',[0,1,2,6,10,10,10,-1][i],-1,100]]))},
 highGuard:{addFA:['Subtrair FA da coluna do crítico',true],bonus:['Redução adicional da coluna',0,-100,100],surprise:['Redução mantida em surpresa (%)',0,0,100],shieldAbs:['Usar absorção do escudo contra crítico',true],abs:['Absorção do escudo (0 usa a ficha)',0,0,999],noEH:['Sem EH, limitar dano do crítico a 100%',true]},
 shield:{reduce:['Redução de dano (%)',25,0,100],slow:['Penalidade de VB',2,0,100],melee:['Corpo a corpo',false],thrown:['Arremesso',true],ranged:['Projéteis',true],spell:['Magia indireta de alvo',true],area:['Magia em área com escudo torre',true],addFA:['Somar a FA ao ataque',true],strength:['Somar Força ao dano',true],...shieldStats}
};
export function defenseDefaults(kind){
 const row=Object.fromEntries(Object.entries(defenses[kind]).map(([key,s])=>[key,s[1]]));
 return (kind==='parry'?[1,3,5,7,9]:[1]).map((level,i)=>({level,...row,...(kind==='parry'?{extra:(i+1)*5,thrown:level>=5,ranged:level>=9}:{})}));
}
export const defenseHelp={
 parry:'Role no nível da arma. A reserva é gasta antes das energias e expira na troca da rodada.',
 redirect:'Prepare junto com Aparar. Ao aplicar o dano, confirme o destino da parte prevenida. A mesa decide o alcance.',
 dodge:'Anuncie no início da rodada. Na resposta use o teste de Desviar. Para contra-atacar com a diferença, prepare Ripostar.',
 evade:'A Defesa vale contra os golpes na ordem de chegada dos adversários escolhidos. Combine movimento e fuga com a mesa.',
 highGuard:'Ative durante o combate. Para o aprimoramento, use 50% em surpresa. Ajuste a postura caso a situação mude.',
 shield:'Defesa dura até encerrar ou atacar com o escudo. O ataque extra usa a defesa do alvo e os danos da tabela abaixo.'
};
export function defenseSummary(r){
 if(r.thrown!==undefined&&r.extra!==undefined)return 'Aparar · dano + '+r.extra;
 if(r.ratio!==undefined&&r.partial!==undefined)return 'Defletir · '+r.ratio+'%';
 if(r.disarm!==undefined&&r.critical!==undefined)return 'Desviar · '+(r.uses||'todos')+' uso(s)';
 if(r.max7!==undefined)return 'Esquiva · Defesa '+(r.addFA?'FA ':'')+(r.bonus>=0?'+':'')+r.bonus;
 if(r.shieldAbs!==undefined)return 'Guarda Alta · surpresa '+r.surprise+'%';
 if(r.towerL!==undefined)return 'Escudo · −'+r.reduce+'% de dano · −'+r.slow+' VB';
}
