import {MODULE_ID as moduleId} from './core.mjs';
const flag='damageAffinities';
const modes={immune:'Imunidade',resist:'Resistência',weak:'Vulnerabilidade'};
const groups={
  'Elementos':['fire','cold','lightning','acid','heat','water','air','earth'],
  'Magia':['magic','infernal','light','nature'],
  'Ataques':['ordinaryWeapon','magicWeapon','impact','mineral','plant','livingStrike','boneCrush','boneCut','pierce','allAttacks']
};
const extra={boneCrush:'Esmagamento',boneCut:'Corte',pierce:'Perfuração',allAttacks:'Qualquer ataque com tipo de dano'};
const scopes={spell:'Somente magias',divine:'Exceto Fogo Divino',ice:'Magias, exceto Dardos de Gelo',ordinary:'Somente arma comum',ceil:'Arredondar para cima'};
// O registro de origem continua na ficha mesmo se o mestre remover todas as linhas.
export function managedAffinity(actor,type){
  return actor?.flags?.[moduleId]?.affinityBook?.types?.includes(type)===true;
}
// A contagem de cabeças ainda é definida pelo poder da Hidra. A ficha controla o percentual.
export function managedHydraRule(actor){
  if(!managedAffinity(actor,'allAttacks'))return undefined;
  const item=actor.items?.find(i=>i.type==='Magia'&&/^resistência \(pe - hidra\)$/iu.test(i.name.trim()));
  const min=item?.flags?.[moduleId]?.dimensionSettings?.[1]?.shellStart??9;
  const heads=actor.flags[moduleId].hydraHeads??Number(actor.name?.match(/\bhidra\s+(?:de )?\(?(\d+)\s+cabeças/iu)?.[1]);
  if(heads<min)return null;
  return rulesFor(actor).find(r=>r.type==='allAttacks')??null;
}
const types=Object.values(groups).flat();

function valid(rule){
  return types.includes(rule?.type)&&Object.hasOwn(modes,rule.mode)&&(!rule.scope||Object.hasOwn(scopes,rule.scope))&&
    Number.isSafeInteger(rule.percent)&&rule.percent>0&&
    (rule.mode==='immune'?rule.percent===100:rule.mode==='resist'?rule.percent<100:rule.percent<=1000);
}
function rulesFor(actor){
  const saved=actor?.flags?.[moduleId]?.[flag];
  return Array.isArray(saved)?saved.filter(valid):[];
}
function receivedPercent({mode,percent}){
  return mode==='weak'?100+percent:100-percent;
}
const amount=(value,rule)=>(rule.scope==='ceil'?Math.ceil:Math.round)(value*receivedPercent(rule)/100);
const typeNames=labels=>({...labels,...extra,fire:'Fogo / Ígneo',cold:'Gelo / Frio'});
export function describeAffinity(rule,labels){
  if(!valid(rule))return 'Ajuste não reconhecido';
  return typeNames(labels)[rule.type]+' · '+modes[rule.mode]+' '+rule.percent+'%'+
    (rule.scope?' · '+scopes[rule.scope]:'');
}
export {valid as validAffinity};
function applies(rule,element,traits){
  switch(rule.scope){
    case 'spell':return traits.includes('spell');
    case 'ice':return traits.includes('spell')&&!traits.includes('iceDarts');
    case 'divine':return !traits.includes('divineFire');
    case 'ordinary':return element==='ordinaryWeapon';
    default:return true;
  }
}

// O tipo explícito prevalece sobre características secundárias, sem somar regras.
export function adjustDamage(actor,element,damage,traits,labels){
  if(!element||!Number.isFinite(damage)||damage<=0)return null;
  const rules=rulesFor(actor).filter(r=>applies(r,element,traits)&&
    (r.type!=='allAttacks'||managedHydraRule(actor)!==null));
  const rule=rules.find(r=>r.type===element)??rules.find(r=>traits.includes(r.type))??rules.find(r=>r.type==='allAttacks');
  if(!rule)return null;
  const value=rule.type==='allAttacks'&&managedAffinity(actor,'allAttacks')?
    Math.ceil(damage*receivedPercent(rule)/100):amount(damage,rule);
  return {damage:value,immune:rule.mode==='immune',
    label:modes[rule.mode]+' · '+(extra[rule.type]??labels[rule.type])+' ('+rule.percent+'%) · '+damage+' → '+value};
}

export function renderAffinities(sheet,html,labels,run){
  const actor=sheet.actor??sheet.object;
  if(!['NPC','Personagem'].includes(actor?.type))return;
  const readonly=!actor.isOwner||actor.compendium?.locked||sheet.isEditable===false;
  if(readonly&&!(actor.compendium&&game.user.isGM&&actor.flags?.[moduleId]?.affinityBook))return;
  const languages=(html[0]??html).querySelector('a.idiomas');
  if(!languages||languages.parentElement.querySelector('.tagmar-affinities'))return;
  const link=document.createElement('a');
  link.className='tagmar-affinities mediaeval';
  link.style.cssText='display:block;white-space:nowrap;margin-top:4px';
  link.role='button';
  link.tabIndex=0;
  const rules=rulesFor(actor),names=typeNames(labels);
  link.innerHTML='<i class="fas fa-shield-alt"></i> Proteções'+(rules.length?' · '+rules.length:'');
  link.title=rules.length?rules.map(r=>names[r.type]+' · '+modes[r.mode]+' '+r.percent+'%').join('\n'):
    'Configurar imunidades, resistências e vulnerabilidades a dano';
  link.setAttribute('aria-label','Proteções contra dano. '+link.title);
  link.onclick=()=>run(()=>editAffinities(actor,labels,readonly));
  link.onkeydown=e=>{
    if(['Enter',' '].includes(e.key)){e.preventDefault();link.click();}
  };
  languages.after(link);
}

async function editAffinities(actor,labels,readonly){
  const names=typeNames(labels);
  const note=actor.flags?.[moduleId]?.affinityNotes??'';
  const options=Object.entries(groups).map(([name,keys])=>
    '<optgroup label="'+name+'">'+keys.map(key=>'<option value="'+key+'">'+names[key]+'</option>').join('')+'</optgroup>').join('');
  const content=`<div class="tagmar-affinity-editor">

    <p>${readonly?'Importe a criatura para editar as proteções na ficha.':'O ajuste é aplicado antes da absorção. O tipo específico tem prioridade e os ajustes não se somam.'}</p>
    <div class="ta-add"><select aria-label="Tipo de dano">${options}</select>
      <button type="button"><i class="fas fa-plus"></i> Adicionar</button></div>
    <div class="ta-rows"></div>
    <p class="ta-empty">Nenhum ajuste de dano nesta ficha.</p>
    <label style="display:grid;gap:4px">Observações da mesa (sem ajuste automático)
      <textarea class="ta-note" rows="3" style="min-height:66px;width:100%;resize:vertical"></textarea>
    </label>
  </div>`;
  const modeOptions=Object.entries(modes).map(([key,name])=>'<option value="'+key+'">'+name+'</option>').join('');
  const read=row=>{
    const scope=row.querySelector('.ta-scope')?.value;
    return {type:row.dataset.type,mode:row.querySelector('select').value,percent:row.querySelector('input').valueAsNumber,...(scope?{scope}:{})};
  };
  const result=await foundry.applications.api.DialogV2.wait({
    window:{title:'Proteções contra dano · '+actor.name},position:{width:440},content,rejectClose:false,
    render:(_event,app)=>{
      const root=app.element.querySelector('.tagmar-affinity-editor');
      root.querySelector('.ta-note').value=note;
      const style=document.createElement('style');
      style.textContent=`
      .tagmar-affinity-editor {display:grid;gap:10px;min-width:0}
      .tagmar-affinity-editor .ta-add {display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}
      .tagmar-affinity-editor .ta-rows {display:grid;gap:8px;max-height:min(46vh, calc(100vh - 280px));overflow-y:auto}
      .tagmar-affinity-editor .ta-rule {display:grid;grid-template-columns:minmax(0,1fr) 82px 32px;align-items:center;gap:6px 10px;padding:10px 12px;background:#1c1923;border:1px solid #53435f;border-radius:6px;color:#eee6dd}
      .tagmar-affinity-editor .ta-rule strong {grid-column:1/3;font-size:15px}
      .tagmar-affinity-editor .ta-rule small {grid-column:1/-1;color:#d2c6db}
      .tagmar-affinity-editor .ta-rule button {grid-column:3;grid-row:1/3;width:32px}
      .tagmar-affinity-editor .ta-rule label {display:flex;align-items:center;gap:4px}
      .tagmar-affinity-editor .ta-rule input {min-width:0;text-align:center}
      .tagmar-affinity-editor .ta-rule select,.tagmar-affinity-editor .ta-rule input {background-color:#302a38;color:#fff}
      .tagmar-affinity-editor .ta-rule option {background-color:#211d28}
      .tagmar-affinity-editor p {margin:0;line-height:1.4}
    `;
      root.append(style);
      const list=root.querySelector('.ta-rows'),picker=root.querySelector('.ta-add select'),add=root.querySelector('.ta-add button');
      function refresh(){
        const used=new Set(Array.from(list.children,row=>row.dataset.type));
        for(const option of picker.options)option.disabled=used.has(option.value);
        if(used.has(picker.value)||!picker.value)picker.value=types.find(t=>!used.has(t))??'';
        picker.disabled=add.disabled=!picker.value;
        root.querySelector('.ta-empty').hidden=used.size>0;
        app.setPosition({height:'auto'});
      }
      function append({type,mode,percent,scope}){
        const row=document.createElement('div');
        row.className='ta-rule';
        row.dataset.type=type;
        row.innerHTML=`<strong>${names[type]}</strong>
          <select aria-label="Condição de ${names[type]}">${modeOptions}</select>
          <label><input type="number" required min="1" step="1" aria-label="Porcentagem de ${names[type]}">%</label>
          <button type="button" title="Remover ${names[type]}" aria-label="Remover ${names[type]}"><i class="fas fa-trash"></i></button>
          <small aria-live="polite"></small>`;
        const select=row.querySelector('select'),input=row.querySelector('input'),preview=row.querySelector('small');
        const update=()=>{
          const rule=read(row);
          input.readOnly=rule.mode==='immune';
          input.max=rule.mode==='resist'?99:rule.mode==='immune'?100:1000;
          preview.textContent=valid(rule)?'Recebe '+receivedPercent(rule)+'% do dano · 20 → '+amount(20,rule):'Informe uma porcentagem inteira de 1 a '+input.max+'.';
        };
        const keys=['spell'];
        if(type==='fire')keys.push('divine');
        if(type==='cold')keys.push('ice');
        if(type==='pierce')keys.push('ordinary');
        if(type==='boneCrush')keys.push('ceil');
        if(scope&&!keys.includes(scope))keys.push(scope);
        const when=document.createElement('select');
        when.className='ta-scope';
        when.style.gridColumn='1/-1';
        when.setAttribute('aria-label','Aplicação de '+names[type]);
        when.add(new Option('Sempre',''));
        for(const key of keys)when.add(new Option(scopes[key],key));
        when.value=scope??'';
        when.onchange=update;
        row.insertBefore(when,preview);
        select.value=mode;
        input.value=percent;
        input.oninput=update;
        select.onchange=()=>{input.value=select.value==='immune'?100:50;update();};
        row.querySelector('button').onclick=()=>{row.remove();refresh();};
        update();
        list.append(row);
        return row;
      }
      rulesFor(actor).forEach(append);
      if(readonly){
        root.querySelector('.ta-add').remove();
        for(const el of root.querySelectorAll('input,select,textarea,button'))el.disabled=true;
      }
      refresh();
      add.onclick=()=>{
        if(!picker.value||picker.selectedOptions[0].disabled)return;
        const row=append({type:picker.value,mode:'immune',percent:100});
        refresh();
        row.querySelector('select').focus();
        list.scrollTop=list.scrollHeight;
      };
    },
    buttons:readonly?[{action:'close',label:'Fechar',callback:()=>false}]:[{action:'save',label:'Salvar',default:true,callback:(_event,b)=>({rows:Array.from(b.form.querySelectorAll('.ta-rule'),read),notes:b.form.querySelector('.ta-note').value.trim()})},
      {action:'cancel',label:'Cancelar',callback:()=>false}]
  });
  if(readonly||!Array.isArray(result?.rows))return;
  const {rows,notes}=result;
  if(!rows.every(valid)||new Set(rows.map(r=>r.type)).size!==rows.length)throw Error('Confira os tipos e as porcentagens de dano.');
  if(notes!==note)await actor.update({['flags.'+moduleId+'.affinityNotes']:notes,['flags.'+moduleId+'.'+flag]:rows});
  else if(rows.length)await actor.setFlag(moduleId,flag,rows);
  else if(rulesFor(actor).length)await actor.unsetFlag(moduleId,flag);
}
