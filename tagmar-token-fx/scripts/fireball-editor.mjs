import {MODULE_ID} from './core.mjs';
import {fireballElements,fireballSettings,MAX_FX_LEVEL} from './fireball-rule.mjs';

function levelRow(level,{radius='',damage=''}={}) {
  return `<tr data-level="${level}"><th scope="row">${level}</th>
    <td><input aria-label="Raio do nível ${level}, em metros" name="radius${level}" type="number" value="${radius}" min="0.1" max="10000" step="any"></td>
    <td><input aria-label="Dano máximo do nível ${level}" name="damage${level}" type="number" value="${damage}" min="0" max="1000000" step="1"></td>
    <td><button type="button" data-remove aria-label="Remover nível ${level}">×</button></td></tr>`;
}

export function fireballEditorContent(settings) {
  const elements=Object.entries(fireballElements).map(([key,label])=>
    `<option value="${key}" ${key===settings.element?'selected':''}>${label}</option>`).join('');
  const rows=Object.entries(settings.levels).map(([level,row])=>levelRow(level,row)).join('');
  return `<label>Família <select name="family" required><option value="">Escolha a família</option>
    <option value="damage" ${settings.family?'selected':''}>Dano</option></select></label>
    <fieldset data-damage ${settings.family?'':'hidden disabled'}><legend>Dano em área</legend>
    <label>Tipo de dano <select name="element">${elements}</select></label>
    <label><input type="checkbox" name="limitRange" ${settings.limitRange?'checked':''}> Limitar a distância até o centro da área</label>
    <label>Alcance em metros <input type="number" name="range" value="${settings.range}" min="0" max="10000" step="any" required ${settings.limitRange?'':'disabled'}></label>
    <p>Cadastre os níveis com efeito. Ao evocar, aparecem os que a ficha já alcançou.</p>
    <table><thead><tr><th>Nível</th><th>Raio (m)</th><th>Dano máximo</th><th></th></tr></thead><tbody>${rows}</tbody></table>
    <label>Novo nível (1–${MAX_FX_LEVEL}) <input type="number" name="newLevel" min="1" max="${MAX_FX_LEVEL}" step="1"></label>
    <button type="button" data-add>Adicionar nível</button></fieldset>`;
}

export async function editFireball(item,advanced) {
  const settings=fireballSettings(item);
  const result=await foundry.applications.api.DialogV2.wait({
    window:{title:'Bola de Fogo · Automação'},position:{width:440},classes:['tagmar-fireball-editor'],content:fireballEditorContent(settings),
    render:(_event,dialog)=>{
      const limit=dialog.element.querySelector('[name="limitRange"]');
      const root=dialog.element,family=root.querySelector('[name="family"]'),branch=root.querySelector('[data-damage]');
      family.addEventListener('change',()=>{branch.hidden=branch.disabled=family.value!=='damage';});
      const tbody=branch.querySelector('tbody'),input=branch.querySelector('[name="newLevel"]');
      branch.querySelector('[data-add]').addEventListener('click',()=>{
        const level=input.valueAsNumber;
        if(!Number.isInteger(level)||level<1||level>MAX_FX_LEVEL){input.focus();return;}
        let row=tbody.querySelector(`[data-level="${level}"]`);
        if(!row){
          const after=[...tbody.rows].find(el=>Number(el.dataset.level)>level);
          if(after)after.insertAdjacentHTML('beforebegin',levelRow(level));
          else tbody.insertAdjacentHTML('beforeend',levelRow(level));
          row=tbody.querySelector(`[data-level="${level}"]`);
        }
        input.value='';
        row.querySelector('input').focus();
      });
      tbody.addEventListener('click',event=>event.target.closest('[data-remove]')?.closest('tr')?.remove());
      limit.addEventListener('change',()=>{dialog.element.querySelector('[name="range"]').disabled=!limit.checked;});
    },
    buttons:[
      {action:'save',label:'Salvar',default:true,callback:(_event,button)=>{
        const form=button.form;
        if(!form.reportValidity())throw Error('Confira os valores da magia.');
        const fields=form.elements,changes={};
        function record(path,original,next){
          if(original!==next)changes[`flags.${MODULE_ID}.fireballSettings.${path}`]=next;
        }
        if(fields.family.value!=='damage')throw Error('Escolha a família da magia.');
        record('family',settings.family,fields.family.value);
        record('element',settings.element,fields.element.value);
        record('limitRange',settings.limitRange,fields.limitRange.checked);
        if(fields.limitRange.checked)record('range',settings.range,fields.range.valueAsNumber);
        for(let level=1;level<=MAX_FX_LEVEL;level++){
          const old=settings.levels[level],radius=fields['radius'+level]?.valueAsNumber,damage=fields['damage'+level]?.valueAsNumber;
          if(!Number.isFinite(radius)&&!Number.isFinite(damage)){
            if(old)record(`levels.${level}`,old,null);
            continue;
          }
          if(!Number.isFinite(radius)||!Number.isFinite(damage))throw Error(`Preencha raio e dano do nível ${level}.`);
          if(old?.radius!==radius||old?.damage!==damage)changes[`flags.${MODULE_ID}.fireballSettings.levels.${level}`]={radius,damage};
        }
        return {changes};
      }},
      {action:'advanced',label:'Editor avançado',callback:()=>'advanced'},
      {action:'cancel',label:'Cancelar',callback:()=>null}
    ],rejectClose:false
  });
  if(result==='advanced')return advanced();
  if(result?.changes&&Object.keys(result.changes).length)await item.update(result.changes);
}
