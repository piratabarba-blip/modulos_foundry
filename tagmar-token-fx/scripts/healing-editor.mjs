const id='tagmar-token-fx';
const names=new Set(('Avivar|Curas Espirituais|Curas Físicas|Curas Naturais|Curas Heroicas|Recuperação Física|Revitalizar|Motivação|Carinho de Lena|Mesmerizar|Melodia Zen|Herbologia|Sangue Fervente|Dádiva da Natureza|Nutrição Natural|Tempestade Vitoriosa|Purificação|Restauração|Ressurreição|Regeneração|Recuperação Natural|Recuperação Acelerada|Sono Restaurador|Recuperação Divina|Manjar de Lena|Bálsamo Restaurador|Poção da Restauração|Restauração Vegetal').toLocaleLowerCase('pt-BR').split('|'));
names.add('unguento');
export const healingItem=(item,base)=>Boolean(base?.levels)&&(item.getFlag?.(id,'spellFamily')==='healing'||names.has(item.name.replace(/\s*\(CR\)$/iu,'').trim().toLocaleLowerCase('pt-BR')));
const natural={1:[1,2,600],3:[1,3,600],5:[2,4,600],7:[2,5,300],9:[3,6,300]};
const accelerated={1:2,2:3,4:5,6:7,8:9,10:12};
const sleep={1:[4,4],3:[3,5],5:[2,6],7:[1,7],9:[1,9]};
export function healingDefaults(item,base){
  const name=item.name.replace(/\s*\(CR\)$/iu,'').trim().toLocaleLowerCase('pt-BR');
  if(!['recuperação natural','recuperação acelerada','sono restaurador','recuperação divina','regeneração','revitalizar','recuperação física'].includes(name))return base;
  const copy=structuredClone(base);
  for(const [level,row] of Object.entries(copy.levels)){
    let pulses;
    if(name==='revitalizar'&&!row.regeneration){
      row.regeneration={criticalHours:level==='1'?12:level==='3'?1:0,restoreInjury:Number(level)>=5};
      if(row.regeneration.restoreInjury){row.recordSubject='Lesão ou membro a regenerar';row.recordOptional=true;}
    }
    if(name==='recuperação física'&&[3,6,9].includes(Number(level))&&row.cureVenomRank===undefined){
      row.cureVenomRank=Number(level)===9?5:0;
      row.recordOptional=true;
      row.recordSubject='Veneno a neutralizar';
    }
    if(name==='recuperação divina'&&!row.variants){
      row.variants=Object.fromEntries([['repouso','Descanso ou esforço leve',2,14400],['sono','Dormindo',4,7200]].map(([key,variantLabel,eh,interval])=>[key,{variantLabel,affliction:{pulses:{EH:{amount:eh,interval:3600},EF:{amount:1,interval}},roundUp:true,endOnCombat:true,stabilize:true}}]));
    }
    if(name==='recuperação divina')for(const variant of Object.values(row.variants??{})){
      if(variant.affliction)variant.affliction.preventDisease??=true;
    }
    if(name==='regeneração'&&!row.regeneration){
      if(Number(level)<=2){
        row.regeneration={criticalHours:Number(level)===1?12:1};
        row.instant=true;
      }else{
        row.regeneration={restoreInjury:true};
        row.recordSubject='Lesão, cicatriz ou membro a regenerar';
      }
    }
    if(name==='recuperação natural'&&natural[level]){
      const [ef,eh,interval]=natural[level];
      pulses={EF:{amount:ef,interval},EH:{amount:eh,interval}};
    }else if(name==='recuperação acelerada'&&accelerated[level])pulses={EF:{amount:1,interval:3600},EH:{amount:accelerated[level],interval:3600}};
    else if(name==='sono restaurador'&&sleep[level]){
      const [hours,eh]=sleep[level];
      pulses={EF:{amount:1,interval:hours*3600},EH:{amount:eh,interval:3600}};
    }
    if(pulses&&!row.affliction)row.affliction={pulses,selfFactor:name==='recuperação natural'?3:1};
    if(name==='recuperação acelerada'&&row.affliction)row.affliction.endOnDamage??=true;
  }
  return copy;
}
const resources=['EF','EH','KARMA'];
const labels={duration:'Duração',range:'Alcance (m)',distance:'Raio (m)',maxTargets:'Máximo de alvos',stabilizeEF:'Estabilizar EF em',revivalFloor:'EF mínima para reviver',healByRoll:'Rolar para determinar a cura',overhealEH:'Conceder EH excedente',healingMissing:'Calcular sobre os pontos perdidos',healingCooldown:'Intervalo por alvo (s)',casterHealingCooldown:'Intervalo por evocador (s)',fixedHealingScale:'Multiplicador da cura',curePazuzuVenom:'Neutralizar veneno do Pazuzu',chooseHealingCompletion:'Considerar tempo de execução',note:'Efeito do nível',condition:'Condição de término',confirm:'Confirmação da mesa',extraNote:'Observação da modalidade',healingNote:'Observação da cura',deathRite:'Rito',limitSeconds:'Prazo (s)',floor:'EF mínima',potion:'Preparo',effect:'Efeito',quantity:'Quantidade',price:'Preço',hours:'Horas',fraction:'Fração',amount:'Pontos',components:'Ingredientes',restHours:'Horas de descanso',ef:'EF',restoreArmor:'Reparação',permanent:'Permanente',purifySoul:'Purificação da alma',purityWard:'Proteção da alma',cureDisease:'Tipos de doenças',antidotes:'Tipos de veneno'};
Object.assign(labels,{affliction:'Recuperação periódica',pulses:'Por intervalo',interval:'Intervalo (s)',selfFactor:'Multiplicador do intervalo no evocador',roundUp:'Arredondar frações para cima',endOnCombat:'Terminar ao entrar em combate',stabilize:'Estabilizar EF negativa durante a recuperação',regeneration:'Regeneração',criticalHours:'Tempo máximo restante de um crítico (h)',restoreInjury:'Restaurar a lesão indicada ao concluir',recordSubject:'O que indicar na evocação'});
Object.assign(labels,{cureVenomRank:'Neutralizar venenos até o tipo',bonuses:'Bônus',attribute:'Atributo',value:'Valor',cap:'Limite de pontos',categories:'Categorias de equipamento',amountMin:'Quantidade mínima',amountMax:'Quantidade máxima',includeCaster:'Incluir evocador',requireTargets:'Exigir alvo',unlimitedTargets:'Sem limite de alvos',instant:'Instantâneo',persistHealingMarker:'Manter efeito após a cura',freeActivation:'Evocação gratuita',ferventBlood:'Aplicar limites de Sangue Fervente',symbiosisExorcism:'Permitir exorcismo da simbiose',unit:'Unidade da duração',shape:'Formato',targetMode:'Escolha dos alvos',resolution:'Resolução',targetFilter:'Quem pode receber',rank:'Graduação',accelerate:'Redução do tratamento (h)',rest:'Exigir repouso',recordOptional:'Indicação opcional'});
const choices={unit:{seconds:'Segundos',rounds:'Rodadas',minutes:'Minutos',hours:'Horas',days:'Dias',weeks:'Semanas'},resolution:{none:'Sem teste',rm:'Resistência à magia',attack:'Ataque'},shape:{self:'Evocador',targets:'Alvos',circle:'Círculo',point:'Ponto'},targetMode:{self:'Evocador',targets:'Selecionar alvos','touch-choice':'Por toque','source-area':'Área ao redor do evocador','placed-area':'Área marcada','self-and-targets':'Evocador e alvos','self-or-one':'Evocador ou um alvo'},targetFilter:{all:'Todos',allies:'Aliados',enemies:'Inimigos'}};
Object.assign(labels,{endOnDamage:'Terminar ao sofrer dano',preventDisease:'Impedir novas doenças e infecções'});
const keys=new Set(Object.keys(labels));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function rows(base){
  return Object.entries(base.levels).flatMap(([level,entry])=>Object.entries(entry.variants??{'':{}}).map(([variant,mode])=>({level,variant,rule:{...base,...entry,...mode}})));
}
function assign(row,path,value){
  if(path.some(k=>['constructor','prototype','__proto__'].includes(k)))return;
  let obj=row;
  for(const key of path.slice(0,-1))obj=obj[key];
  obj[path.at(-1)]=structuredClone(value);
}
export function healingRule(base,patches=[]){
  if(!Array.isArray(patches)||!patches.length)return base;
  const result=structuredClone(base);
  for(const {level,variant,path,value} of patches){
    const entry=result.levels[level],row=variant?entry?.variants?.[variant]:entry;
    if(!row||!Array.isArray(path)||!(keys.has(path[0])||path[0]==='healing'))continue;
    if(path.length>1&&!Object.hasOwn(row,path[0]))row[path[0]]=structuredClone(entry[path[0]]??result[path[0]]);
    assign(row,path,value);
  }
  return result;
}
function fieldsFor(row){
  const fields=[];
  function visit(path,value){
    if(value==null)return;
    if(Array.isArray(value)){
      if(value.every(Number.isFinite))fields.push({path,value,type:'list'});
      else if(value.every(x=>typeof x==='string'))fields.push({path,value,type:'strings'});
      else value.forEach((entry,index)=>visit([...path,String(index)],entry));
      return;
    }
    if(typeof value==='object'){for(const [k,v] of Object.entries(value))visit([...path,k],v);return}
    if(path.length>1&&typeof value==='string'&&!['label','note','attribute'].includes(path.at(-1)))return;
    fields.push({path,value,type:typeof value});
  }
  for(const k of keys)if(Object.hasOwn(row,k))visit([k],row[k]);
  return fields;
}
export function healingPanel(item,base){
  base=healingDefaults(item,base);
  const originals=rows(base),current=rows(healingRule(base,item.getFlag(id,'healingEdits')));
  const bindings=[];
  function renderRow({level,variant,rule},index){
    const original=originals[index].rule;
    const resourceFields=resources.map(key=>{
      const grant=rule.healing?.[key],unit=typeof grant==='object'?'percent':'points';
      return '<div class="heal-resource"><span>'+key+'</span><select aria-label="Unidade de '+key+'" data-unit="'+key+'"><option value="points">Pontos</option><option value="percent" '+(unit==='percent'?'selected':'')+'>Percentual</option></select><input type="number" min="0" step="any" aria-label="Quantidade de '+key+'" data-grant="'+key+'" value="'+esc(unit==='percent'?Number((grant.fraction*100).toFixed(8)):grant)+'"></div>';
    }).join('');
    const extras=fieldsFor(rule).map(({path,type,value})=>{
      const ix=bindings.length;
      bindings.push({level,variant,path,type,initial:path.reduce((obj,k)=>obj?.[k],original)});
      const label=path.map(k=>labels[k]??k).join(' · ')+(path[0]==='duration'?' ('+(rule.unit??'rodadas')+')':'');
      const attrs=' data-heal-setting="'+ix+'"';
      const control=type==='boolean'?'<input type="checkbox"'+attrs+(value?' checked':'')+'>':type==='string'?'<textarea'+attrs+'>'+esc(value)+'</textarea>':'<input '+(type==='number'?'type="number" step="any" required':'type="text"')+attrs+' value="'+esc(Array.isArray(value)?value.join(', '):value)+'">';
      const options=choices[path.at(-1)];
      const select=options?'<select'+attrs+'>'+Object.entries({...options,...(!Object.hasOwn(options,value)?{[value]:value}:{})}).map(([k,v])=>'<option value="'+esc(k)+'" '+(k===value?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>':null;
      return type==='boolean'&&!select?'<label>'+control+esc(label)+'</label>':'<label>'+esc(label)+(select??control)+'</label>';
    }).join('');
    return '<details data-heal-row="'+index+'"><summary>Nível '+level+(variant?' · '+esc(rule.variantLabel??variant):'')+'</summary><fieldset><legend>Recuperação imediata</legend>'+resourceFields+'</fieldset><div class="heal-fields">'+extras+'</div></details>';
  }
  return {family:'healing',html:'<details open><summary>Configuração da magia · Cura e restauração</summary>'+current.map(renderRow).join('')+'</details>',collect(form){
    const patches=[];
    for(const node of form.querySelectorAll('[data-heal-row]')){
      const {level,variant,rule}=originals[Number(node.dataset.healRow)],healing={};let changed=false;
      for(const key of resources){
        const input=node.querySelector('[data-grant="'+key+'"]'),percent=node.querySelector('[data-unit="'+key+'"]').value==='percent';
        const n=input.valueAsNumber;
        if(input.value!==''){
          if(!Number.isFinite(n)||n<0||percent&&n>100||!percent&&!Number.isSafeInteger(n))throw Error('Confira a recuperação de '+key+' no nível '+level+'.');
          healing[key]=percent?{fraction:n/100}:n;
        }
        const prev=rule.healing?.[key],next=healing[key];
        if(typeof prev!==typeof next||(typeof prev==='object'?Math.abs(prev.fraction-next.fraction)>1e-9:prev!==next))changed=true;
      }
      if(changed)patches.push({level,variant,path:['healing'],value:Object.keys(healing).length?healing:null});
    }
    for(const node of form.querySelectorAll('[data-heal-setting]')){
      const {level,variant,path,type,initial}=bindings[Number(node.dataset.healSetting)];
      const value=type==='boolean'?node.checked:type==='number'?node.valueAsNumber:type==='strings'?node.value.split(',').map(s=>s.trim()).filter(Boolean):type==='list'?(node.value.trim()?node.value.split(',').map(s=>Number(s.trim())):[]):node.value;
      if(type==='number'&&!Number.isFinite(value)||type==='list'&&value.some(n=>!Number.isSafeInteger(n)||n<0))throw Error('Confira os valores no nível '+level+'.');
      if(type==='number'&&(['interval','selfFactor'].includes(path.at(-1))&&value<=0||['duration','amount','criticalHours','cureVenomRank'].includes(path.at(-1))&&value<0))throw Error('Confira '+(labels[path.at(-1)]??path.at(-1))+' no nível '+level+'.');
      if(JSON.stringify(value)!==JSON.stringify(initial))patches.push({level,variant,path,value});
    }
    const changes={['flags.'+id+'.healingEdits']:patches};
    if(JSON.stringify(item.getFlag(id,'healingTemplate'))!==JSON.stringify(base))changes['flags.'+id+'.healingTemplate']=structuredClone(base);
    return changes;
  }};
}
