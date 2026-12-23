import {readingNames,readingFields,readingDefaults,readingHelp,readingSummary,isReading} from './reading-profiles.mjs';
import {energyNames,energyFields,energyDefaults,energyHelp,energySummary,isEnergy} from './energy-profiles.mjs';
import {environmentNames,environments,environmentDefaults,environmentHelp,environmentSummary,isEnvironment} from './environment-profiles.mjs';
import {stanceNames,stances,stanceDefaults,stanceHelp,stanceSummary,isStance} from './stance-profiles.mjs';
import {movementNames,movements,movementDefaults,movementHelp,movementSummary,isMovement} from './movement-profiles.mjs';
import {positionNames,positions,positionDefaults,positionHelp,positionSummary,isPosition} from './position-profiles.mjs';
import {defenseNames,defenses,defenseDefaults,defenseHelp,defenseSummary} from './defense-profiles.mjs';
export const reactionNames=new Map([...defenseNames,...positionNames,...movementNames,...stanceNames,...environmentNames,...energyNames,...readingNames,
 ['contra-ataque','counter'],['expectativa','watch'],['inibir ataques','inhibit'],
 ['ripostar','riposte'],['ataque oportuno','opportunity'],['guardar posicao','guard']
]);
const column=['Ajuste de coluna',0,-100,100];
const uses=['Usos por rodada',1,1,30];
const counter={column,uses,tie:['Interromper também em empate',false],margin:['Vantagem mínima em pontos',1,1,100]};
const bonus={column,addFA:['Somar a FA da técnica às colunas',true]};
const fields={...defenses,...positions,...movements,...stances,...environments,...energyFields,...readingFields,
 counter,
 watch:{...counter,allies:['Reagir a ataques contra terceiros',true],spells:['Reagir a magias',true]},
 inhibit:{...counter,firstOnly:['Exigir anulação do primeiro ataque',true],stopRest:['Inibir os ataques seguintes do mesmo adversário',true]},
 riposte:{uses,column:['Ajuste no teste de Ripostar',0,-100,100],dodge:['Ajuste no teste de Desviar',0,-100,100],extraSteps:['Níveis de dano adicionais (25% cada)',0,0,12],minimumSteps:['Diferença mínima em níveis',1,1,12]},
 opportunity:{...bonus,direct:['Sugerir dano direto na EF',false]},
 guard:{...bonus,attacks:['Ataques com bônus por rodada (0 para todos)',0,0,30],shield:['Permitir golpe extra com escudo',false],shieldColumn:['Ajuste de coluna do escudo',0,-100,100]}
};
const help={...defenseHelp,...positionHelp,...movementHelp,...stanceHelp,...environmentHelp,...energyHelp,...readingHelp,
 counter:'Prepare a arma e aguarde o ataque contra você. O contra-ataque sai primeiro. Compare os danos em pontos.',
 watch:'Marque o adversário observado. Para uma magia direta ou prolongada, a mesa decide a interrupção pela Concentração.',
 inhibit:'Prepare este contra-ataque contra um adversário. A inibição termina ao mudar de rodada.',
 riposte:'Em Desviar, use a diferença dos resultados. Após Defletir, role a FA de Ripostar. Cada nível vale 25% da arma.',
 opportunity:'O bônus vale só para este ataque. Ao usar, confirme com a mesa a surpresa ou a condição do alvo.',
 guard:'Marque quem se aproximou e ataque pela ficha. O bônus não concede ataques. O golpe de escudo é opcional e só aparece uma vez.'
};
export const isReaction=k=>Object.hasOwn(fields,k);
export function reactionRows(k){
 if(isReading(k))return readingDefaults(k);
 if(isEnergy(k))return energyDefaults(k);
 if(isEnvironment(k))return environmentDefaults(k);
 if(isStance(k))return stanceDefaults(k);
 if(isMovement(k))return movementDefaults(k);
 if(isPosition(k))return positionDefaults(k);
 if(Object.hasOwn(defenses,k))return defenseDefaults(k);
 if(isReaction(k))return [{level:1,...Object.fromEntries(Object.entries(fields[k]).map(([id,t])=>[id,t[1]]))}];
}
export function validReaction(k,row){
 return (k!=="position"||row.far<=row.close)&&isReaction(k)&&Object.entries(fields[k]).every(([id,[,d,min,max]])=>typeof d==='boolean'?
  typeof row[id]==='boolean':Number.isInteger(row[id])&&row[id]>=min&&row[id]<=max);
}
export function reactionFields(k,row){
 const render=([id,[label,v,min,max]])=>typeof v==='boolean'?
  '<label class="check"><input type="checkbox" name="'+id+'" '+(row[id]?'checked':'')+'>'+label+'</label>':
  '<label>'+label+'<input type="number" name="'+id+'" min="'+min+'" max="'+max+'" step="1" required value="'+(Number.isInteger(row[id])?row[id]:v)+'"></label>'
 ;
 const list=Object.entries(fields[k]),hint='<small>'+help[k]+'</small>';
 if(k==='withdraw'||k==='immobilize')return list.filter(([id])=>!id.startsWith('score')).map(render).join('')+'<div class="pair">'+list.filter(([id])=>id.startsWith('score')).map(render).join('')+'</div>'+hint;
 if(k==='duel')return list.slice(0,7).map(render).join('')+'<small>'+help[k]+'</small><div class="pair">'+list.slice(7).map(render).join('')+'</div>';
 if(k==='shield'){
  let html=list.slice(0,9).map(render).join('');
  for(const [id,title] of [['small','Escudo pequeno'],['large','Escudo grande'],['tower','Escudo torre']]){
   const inputs=list.filter(([key])=>key.startsWith(id)).map(([name,[label,...rest]])=>render([name,[label.split(' · ').at(-1).replace('dano a ',''),...rest]]));
   html+='<fieldset><legend>'+title+'</legend><small>Colunas de ataque</small><div style="display:grid;gap:6px;grid-template-columns:repeat(3,minmax(0,1fr))">'+inputs.slice(0,3).join('')+'</div><small>Dano base</small><div style="display:grid;gap:6px;grid-template-columns:repeat(4,minmax(0,1fr))">'+inputs.slice(3).join('')+'</div></fieldset>';
  }
  return html+hint;
 }
 if(k==='evade')return list.slice(0,5).map(render).join('')+'<small>Golpes por cor · −1 para todos</small><div class="pair">'+list.slice(5).map(([name,[label,...rest]])=>render([name,[label.split(' · ')[0],...rest]])).join('')+'</div>'+hint;
 return list.map(render).join('')+hint;
}
export function reactionSummary(r){
 if(r.column===undefined)return readingSummary(r)??energySummary(r)??environmentSummary(r)??stanceSummary(r)??movementSummary(r)??positionSummary(r)??defenseSummary(r);
 if(r.minimumSteps!=null)return 'Ripostar · '+r.uses+' uso(s) · +'+r.extraSteps*25+'%';
 return (r.addFA?'FA ':'Coluna ')+(r.column>=0?'+':'')+r.column+(r.uses?' · '+r.uses+' uso(s)':'')+(r.shield?' · escudo':'');
}
export function beats(r,reply,original){
 return reply>0&&(reply-original>=r.margin||r.tie&&reply===original);
}
export function ripostePercent(r,defense,original){
 const delta=defense-original;
 return delta>=25*r.minimumSteps?delta+25*r.extraSteps:0;
}
export function points(weapon,percent){
 if(percent<=0)return 0;
 const d=weapon.system.dano;
 return Math.max(0,Number(d['d'+percent]??(Number(d.d25)+(percent/25-1)*(d.d50-d.d25)))||0);
}
