export const strikeNames=new Map([
 ['desequilibrar','unbalance'],['sangramento','bleed'],['incapacitar','disable'],
 ['desarmar','disarm'],['estilhacar','shatter'],['golpe sujo','dirty']
]);
export const moves={
 ribs:'Costelas ou rins',knee:'Joelho ou pé',elbow:'Cotovelo',taunt:'Dedada ou beliscão',eyes:'Dedada nos olhos',
 sand:'Jogar areia',groin:'Virilha ou mamas',ear:'Ouvido',hair:'Puxar cabelo ou barba',trip:'Rasteira'
};
export const colors=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
const fields={
 unbalance:{threshold:['Dano mínimo antes do acréscimo (%)',50,0,500,25],aggravated:['Usar Dano Agravado da ficha',true],extraHit:['Acréscimo sem a técnica na ficha (%)',25,0,300,25],resist:['Testar RF',true],attackFA:['Ajuste de FA',0,-100],byFA:['Somar a FA à penalidade',true],loss:['Penalidade base em colunas',0],duration:['Rodadas disponíveis se já atacou',1,1]},
 bleed:{duration:['Rodadas',1,1],loss:['Dano na EF por rodada',1,1],increment:['Dano adicional ao repetir',1],restart:['Reiniciar duração ao repetir',true]},
 disable:{test:['Ajuste no teste da técnica',0,-100],keep:['Dano mantido (%) · aprimorado usa 50',0],divisor:['Divisor do total da técnica',4,1],duration:['Rodadas de penalidade',3,1],speed:['Movimento restante (%)',50],second:['VB ao atingir outra perna',1],stunTime:['Rodadas de atordoamento',1,1]},
 disarm:{test:['Ajuste no teste de Desarmar',0,-100],defend:['Ajuste no teste para segurar',0,-100],distance:['Distância da queda (m)',3],improved:['Aprimorado · permitir ataque contra EH',false],threshold:['Dano mínimo na EH (%)',100,0,500,25]},
 shatter:{yellow:['Amarelo (%)',0],orange:['Laranja (%)',0],red:['Vermelho (%)',0],blue:['Azul (%)',25],purple:['Roxo (%)',25],self:['Verde · dano à própria arma (%)',25],critical:['Cinza quebra imediatamente',true],normal:['Limite comum (%)',100,1,1000],magic:['Limite mágico (%)',200,1,1000]},
 dirty:{attackFA:['Ajuste de FA e coluna da técnica',0,-100],resist:['Rolar RF nas manobras que permitem',true],ribs:['Costelas · níveis de penalidade',1,0,7],ribTime:['Costelas · rodadas',4,1],speed:['Joelho · movimento restante (%)',50],kneeTime:['Joelho · rodadas',4,1],arm:['Cotovelo · penalidade em colunas',3],armTime:['Cotovelo · rodadas',4,1],anger:['Beliscão · penalidade de ataque',2],blind:['Olhos · minutos de cegueira',5,1],permanent:['Olhos · crítico permanente',true],sand:['Areia · rodadas de cegueira total',1,1],partial:['Areia · rodadas de cegueira parcial',2],pain:['Virilha · rodadas sem agir',1,1],more:['Virilha · rodadas extras se falhar na RF',3],dizzy:['Ouvido · penalidade em colunas',5],dizzyTime:['Ouvido · rodadas',1,1],hearing:['Ouvido · níveis de dificuldade para escutar',1,0,7],minutes:['Ouvido · minutos de zumbido',2,1],escape:['Cabelo · resultado mínimo de Escapar (1 fácil)',1,1,6],prone:['Rasteira · marcar como caído',true]}
};
export function strikeRows(kind){
 const spec=fields[kind];if(!spec)return;
 const row={level:1,...Object.fromEntries(Object.entries(spec).map(([k,v])=>[k,v[1]]))};
 if(kind==='bleed')return [1,3,5,7,9].map((level,i)=>({...row,level,duration:i+1}));
 if(kind==='shatter')return [1,2,4,6,8,10].map((level,i)=>{
   const [yellow,orange,red,blue]=[[0,0,0,25],[0,0,25,25],[0,25,50,50],[25,25,50,50],[25,50,50,75],[50,50,50,75]][i];
   return {...row,level,yellow,orange,red,blue,purple:blue};
 });
 return [row];
}
export function validStrike(kind,r){
 if(!fields[kind])return false;
 return Object.entries(fields[kind]).every(([k,[,v,min=0,max=100,step=1]])=>
  typeof v==='boolean'?typeof r[k]==='boolean':Number.isInteger(r[k])&&r[k]>=min&&r[k]<=max&&r[k]%step===0);
}
const groups={ribs:['ribs','ribTime'],knee:['speed','kneeTime'],elbow:['arm','armTime'],taunt:['anger'],
 eyes:['blind','permanent'],sand:['sand','partial'],groin:['pain','more'],ear:['dizzy','dizzyTime','hearing','minutes'],hair:['escape'],trip:['prone']};
export function strikeFields(kind,r){
 function control(k){
  const [label,v,min=0,max=100,step=1]=fields[kind][k];
  return typeof v==='boolean'?'<label class="check"><input name="'+k+'" type="checkbox" '+(r[k]?'checked':'')+'>'+label+'</label>':
   '<label>'+label+'<input type="number" name="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+(Number.isInteger(r[k])?r[k]:v)+'" required></label>';
 }
 if(kind!=='dirty')return Object.keys(fields[kind]).map(control).join('');
 return control('attackFA')+control('resist')+Object.entries(groups).map(([move,keys])=>
   '<details data-move="'+move+'"><summary>'+moves[move]+'</summary><fieldset>'+keys.map(control).join('')+'</fieldset></details>').join('');
}
export function strikeSummary(r){
 if(r.increment!=null)return r.loss+' EF por rodada · '+r.duration+(r.duration===1?' rodada':' rodadas');
 if(r.aggravated!=null)return 'A partir de '+r.threshold+'% · '+(r.resist?'RF':'sem RF');
 if(r.divisor)return 'Manter '+r.keep+'% do dano · '+r.duration+' rodada(s)';
 if(r.improved!=null)return 'Queda a '+r.distance+' m'+(r.improved?' · aprimorado':'');
 if(r.normal)return 'Quebra em '+r.normal+'% · mágico '+r.magic+'%';
 if(r.kneeTime)return '10 manobras · ajuste de FA '+r.attackFA;
}
export function strikeExtras(kind){
 if(kind==='dirty')return '<label>Manobra<select name="move">'+Object.entries(moves).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label><small>Substitui o dano quando o golpe alcança a EF.</small>';
 if(kind==='disable')return '<small>Ao atingir a EF, role a técnica e escolha um resultado até a cor obtida.</small>';
 if(kind==='bleed')return '<small>Só inicia se houver perda de EF. A perda por rodada ignora a absorção.</small>';
 return '';
}
export function strikeRule(item,kind,row,fa,aggravate,move){
 const params=Object.fromEntries(Object.keys(fields[kind]).map(k=>[k,row[k]]));
 const strike={kind,params,move,fa:Math.trunc(fa)+(row.attackFA??0),source:item.actor.uuid};
 const rule={strike};
 if(kind==='unbalance'&&row.aggravated)Object.assign(rule,{minimum:aggravate?.minimum??row.threshold,extra:aggravate?.extra??row.extraHit});
 return rule;
}
export function shatterPercent(row,color){
 return [row.self,0,row.yellow,row.orange,row.red,row.blue,row.purple,row.critical?Infinity:row.blue][colors.indexOf(color)]??0;
}
