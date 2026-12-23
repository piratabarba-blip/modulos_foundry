export const positionNames=new Map([
 ['resguardar','protect'],['escolta','escort'],['ocupar espaco','occupy'],
 ['posicionamento','position'],['inibir ataque','suppress'],['duelar','duel']
]);
const wards=['Máximo de protegidos',1,1,50],column=['Ajuste de coluna',0,-100,100];
const check=['Permitir exceção decidida em mesa',true];
export const positions={
 protect:{wards,uses:['Ataques que pode reduzir',1,1,50],adjust:column,scale:['Dano da resposta usado na proteção (%)',100,0,500]},
 escort:{wards:[wards[0],2,1,50],def:['Bônus de Defesa',1,-100,100],range:['Distância entre os espaços ocupados (m)',2,0,100],limit:['Verificar distância',true],cover:['Permitir receber o golpe no lugar de um protegido',true],whole:['Manter até o fim do combate',true]},
 occupy:{width:['Largura central (m)',2,1,100],sides:['Metros adicionais de cada lado',2,0,100],move:['Movimento do guarda sugerido (m)',2,0,100],divide:['Divisor do nível para a penalidade (0 usa só o valor fixo)',2,0,100],slow:['Penalidade fixa adicional de VB',0,0,100],tight:['Penalidade em colunas no espaço apertado',0,0,100]},
 position:{close:['Adversários impedidos no corpo a corpo',1,0,50],far:['Destes, quantos também a distância',0,0,50],mutual:['Impedir também os ataques de volta',true],exception:check},
 suppress:{adjust:column,below:['Níveis de 25% abaixo do acerto permitidos',1,0,12],gray:['Valor do cinza para comparação (%)',150,0,500]},
 duel:{adjust:column,per:['Usar o atributo da técnica na redução',true],flat:['Redução adicional de Defesa',0,-100,100],skill:['Aplicar a redução também à FA defensiva',true],levels:['Redução de nível das técnicas defensivas',0,0,100],failure:['Bônus dos adversários no verde',3,0,100],exception:check,
 ...Object.fromEntries(['Branco','Amarelo','Laranja','Vermelho','Azul','Roxo','Cinza'].map((color,i)=>['limit'+i,[color,[-1,4,3,2,1,1,0][i],-1,50]]))}
};
export const positionHelp={
 protect:'Antes da rolagem, escolha se quer intervir. A resposta reduz o dano no protegido sem ferir o atacante.',
 escort:'Fora da distância, o bônus e a cobertura ficam suspensos. Voltam ao se reaproximar.',
 occupy:'Marque os adversários sujeitos à barreira. A redução de VB vale dentro da faixa e arredonda a divisão para baixo. A mesa decide o deslocamento do guarda.',
 position:'Escolha os adversários ao preparar. Deixe pelo menos um oponente livre. A mesa decide quem está em alcance.',
 suppress:'Ao acertar, protege apenas você contra aquele adversário até a rodada seguinte. Use 0 para exigir resultado igual ou maior.',
 duel:'Adversários autorizados por cor. −1 libera todos. No verde o duelo falha. O aprimoramento reduz um nível defensivo.'
};
export const isPosition=k=>Object.hasOwn(positions,k);
export function positionDefaults(k){
 const row=Object.fromEntries(Object.entries(positions[k]).map(([key,s])=>[key,s[1]]));
 if(k==='position')return [1,2,4,6,8,10].map((level,i)=>({...row,level,close:[1,1,2,2,3,3][i],far:[0,1,1,2,2,3][i]}));
 if(k==='escort')return [1,3,5,7,9].map((level,i)=>({...row,level,def:i+1}));
 if(k==='protect')return [1,3,5,7,9].map((level,i)=>({...row,level,wards:[1,1,2,2,3][i],uses:[1,2,2,3,3][i]}));
 return [{level:1,...row}];
}
export function positionSummary(r){
 if(r.wards!=null)return r.wards+' protegido(s) · '+(r.scale!=null?r.uses+' defesa(s)':'Defesa '+(r.def>=0?'+':'')+r.def);
 if(r.sides!=null)return 'Barreira · '+(r.width+2*r.sides)+' m';
 if(r.close!=null)return r.close+' corpo a corpo · '+r.far+' a distância';
 if(r.below!=null)return 'Margem de '+(25*r.below)+'%';
 if(r.limit6!=null)return 'Duelar · '+r.levels+' nível(is) de redução';
}

