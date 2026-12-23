export const environmentNames=[
 ['combate aquatico','waterFight'],['combate aereo','airFight'],['combate montado','mounted'],
 ['centaurizar','centaur'],['luta as cegas','blindFight'],['combate as cegas','blindFight']
];
export const conditions={
 waterFight:['Correnteza moderada','Correnteza forte','Múltiplos oponentes'],
 airFight:['Chuva ou vento moderado','Vento forte ou nuvens','Ataque pesado']
};
export const ranks=['Sem teste','Fácil','Médio','Difícil','Muito difícil','Absurdo','Impossível'];
const duration=n=>['Rodadas (0 até encerrar)',n,0,100];
function terrain(k,turns){
 const [low,mid,high]=conditions[k];
 return {
  envTurns:duration(1),testAdjust:['Ajuste no teste',0,-50,50],untrainedCol:['Coluna sem nível',-7,-7,100],
  low:[low,1,0,6],mid:[mid,2,0,6],high:[high,3,0,6],
  improvedEnv:['Aprimorado · dispensar o teste',false],
  failureRounds:['Rodadas sem atacar na falha (inclui a atual)',turns,0,100],
  envCol:['Colunas de ataque em caso de sucesso',0,-50,50]
 };
}
export const environments={
 waterFight:terrain('waterFight',1),airFight:terrain('airFight',2),
 mounted:{envTurns:duration(0),poolEH:['EH extra compartilhada',15,0,5000],protectRider:['Proteger cavaleiro',true],protectMount:['Proteger montaria',true]},
 centaur:{envTurns:duration(0),mountEH:['EH extra da montaria',5,0,5000],mountCol:['Colunas da montaria',1,-50,50],mountDamage:['Dano adicional em pontos',0,-100,100],rideLimit:['Manter-se na montaria · sucesso até',0,0,6],mountWard:['Montaria imune a medo',false]},
 blindFight:{envTurns:duration(1),blindFA:['Reduzir pela FA',true],blindAdjust:['Ajuste da redução',0,-100,100],partial:['Escuridão parcial · penalidade',0,0,100],dark:['Escuridão total · penalidade',0,0,100],invisible:['Inimigo invisível · penalidade',0,0,100]}
};
const difficulty='0 sem teste, 1 fácil, 2 médio, 3 difícil, 4 muito difícil, 5 absurdo e 6 impossível.';
const weather='A mesa escolhe as condições e as técnicas compatíveis. '+difficulty;
export const environmentHelp={
 waterFight:weather,airFight:weather,
 mounted:'Escolha a montaria no combate. A mesma reserva protege os dois até desmontar ou terminar o combate.',
 centaur:'A EH exclusiva da montaria é consumida antes da reserva compartilhada. Para Montar Animais, 0 desliga o sucesso automático e 1 a 6 indicam a dificuldade máxima.',
 blindFight:'Use valores positivos para as penalidades. A redução para em zero e só se aplica a ataques. A visão e as habilidades continuam iguais.'
};
export const isEnvironment=k=>Object.hasOwn(environments,k);
export function environmentDefaults(k){
 const base=Object.fromEntries(Object.entries(environments[k]).map(([key,s])=>[key,s[1]]));
 if(!['centaur','mounted'].includes(k))return [{level:1,...base}];
 return [1,2,4,6,8,10].map((level,i)=>k==='mounted'?{level,...base,poolEH:15*level}:
  {level,...base,mountEH:(i+1)*5,mountCol:i+1,mountDamage:[0,1,3,4,5,6][i],rideLimit:[0,0,2,3,4,4][i],mountWard:i===5});
}
export function environmentSummary(r){
 if(r.poolEH!=null)return r.poolEH+' EH compartilhada';
 if(r.mountEH!=null)return r.mountEH+' EH · Colunas '+r.mountCol+' · Dano '+r.mountDamage;
 if(r.blindFA!=null)return 'Redução '+(r.blindFA?'pela FA · ':'')+'Ajuste '+r.blindAdjust;
 if(r.failureRounds!=null)return r.improvedEnv?'Sem teste':'Falha · '+r.failureRounds+' rodada(s)';
}
export function training(row,fa){
 return Math.max(0,(row.blindFA?Number(fa)||0:0)+row.blindAdjust);
}
