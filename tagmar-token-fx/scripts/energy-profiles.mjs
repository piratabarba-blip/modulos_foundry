export const energyNames=[
 ['animosidade','animosity'],['heroismo','heroism'],['segundo folego','secondWind'],
 ['resistencia extrema','extreme'],['resistencia a dor','painTolerance'],['remover debilitacoes','relief']
];
const turns={energyTurns:['Rodadas (0 até o fim do combate)',0,0,100]};
export const penalties={sightVB:'Visão',loadVB:'Carga',terrainVB:'Terreno',specialVB:'Especial'};
export const energyFields={
 animosity:{extraEH:['EH concedida',6,1,5000],...turns},
 heroism:{heroEH:['Recuperar até (EH)',10,1,5000],heroDelay:['Rodadas até recuperar',1,1,100],autoHero:['Confirmar ao anunciar e recuperar automaticamente',false]},
 secondWind:{windEH:['Recuperar até (EH)',2,1,5000],windLast:['Agir por último na rodada',true]},
 extreme:{efDivisor:['Divisor da EF máxima',3,1,100],efAdjust:['Ajuste no custo em EF',0,-500,500],roundUpEF:['Arredondar a fração para cima',true],usesExtreme:['Usos (0 sem limite)',0,0,100],...turns},
 painTolerance:{painFA:['Usar a FA da técnica',true],painBonus:['Pontos adicionais de EF negativa',0,-100,100],...turns},
 relief:{...Object.fromEntries(Object.entries(penalties).map(([key,name])=>[key,[name+' · reduzir até (VB)',key==='sightVB'?1:0,0,100]])),reliefAir:['Ajustar também a VBE',false],...turns}
};
export const energyHelp={
 animosity:'Ative antes de começar ou na primeira rodada. Ao encerrar, só o excedente da EH normal desaparece.',
 heroism:'Anuncie no início da rodada. A mesa confirma se os requisitos foram cumpridos. Só recupera EH perdida neste combate.',
 secondWind:'Só recupera EH perdida na rodada anterior, até o máximo normal. A mesa confere a combinação com outras técnicas de recuperação.',
 extreme:'Prepare em combate. Depois de falhar na RM de uma magia, você pode gastar EF para anular o efeito. O custo pode levar a EF abaixo de zero.',
 painTolerance:'O limite negativo equivale à FA mais os pontos adicionais. Ao encerrar, volta a valer o limite normal da ficha.',
 relief:'Informe as penalidades de movimento ao ativar. Apenas as parcelas informadas são compensadas, sem retirar as condições da ficha.'
};
export const isEnergy=k=>Object.hasOwn(energyFields,k);
export function energyDefaults(k){
 const base=Object.fromEntries(Object.entries(energyFields[k]).map(([id,d])=>[id,d[1]]));
 const levels=['animosity','heroism'].includes(k)?[1,2,4,6,8,10]:['relief','secondWind'].includes(k)?[1,3,5,7,9]:[1];
 return levels.map((level,i)=>{
  const r={level,...base};
  if(k==='animosity')r.extraEH=[6,8,12,16,20,24][i];
  if(k==='heroism')r.heroEH=10*(i+1);
  if(k==='secondWind')r.windEH=2*(i+1);
  if(k==='relief')Object.assign(r,{sightVB:i>=3?2:1,loadVB:i===4?2:i>=1?1:0,terrainVB:i>=2?1:0,specialVB:i===4?1:0});
  return r;
 });
}
export function energySummary(r){
 if(r.extraEH!=null)return '+'+r.extraEH+' EH';
 if(r.heroEH!=null)return 'Até '+r.heroEH+' EH · fim da rodada';
 if(r.windEH!=null)return 'Até '+r.windEH+' EH · rodada anterior';
 if(r.efDivisor!=null)return 'Custo · EF máxima ÷ '+r.efDivisor+(r.efAdjust?' ('+(r.efAdjust>0?'+':'')+r.efAdjust+')':'');
 if(r.painFA!=null)return 'EF negativa · '+(r.painFA?'FA ':'')+(r.painBonus>0?'+':'')+r.painBonus;
 if(r.sightVB!=null)return Object.entries(penalties).filter(([k])=>r[k]).map(([k,n])=>n+' '+r[k]).join(' · ')||'Sem redução';
}
export const extremeCost=(r,max)=>Math.max(1,(r.roundUpEF?Math.ceil:Math.floor)(max/r.efDivisor)+r.efAdjust);
export const painMinimum=(r,fa)=>-Math.max(0,(r.painFA?fa:0)+r.painBonus);
export function movementDelta(r,amounts,applied){
 return Object.keys(penalties).reduce((sum,k)=>{
  const amount=Number(amounts[k]??0);
  return sum+Math.min(amount,r[k])-(applied?0:amount);
 },0);
}
