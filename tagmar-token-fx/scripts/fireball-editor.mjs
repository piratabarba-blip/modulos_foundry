import {MODULE_ID} from './core.mjs';
import {fireballElements,fireballSettings} from './fireball-rule.mjs';

export function fireballEditorContent(settings) {
  const elements=Object.entries(fireballElements).map(([key,label])=>
    `<option value="${key}" ${key===settings.element?'selected':''}>${label}</option>`).join('');
  const rows=Object.entries(settings.levels).map(([level,{radius,damage}])=>
    `<tr><th scope="row">${level}</th>
      <td><input aria-label="Raio do nível ${level}, em metros" name="radius${level}" type="number" value="${radius}" min="0.1" max="10000" step="any" required></td>
      <td><input aria-label="Dano máximo do nível ${level}" name="damage${level}" type="number" value="${damage}" min="0" max="1000000" step="1" required></td></tr>`).join('');
  return `<fieldset><legend>Dano em área</legend>
    <label>Tipo de dano <select name="element">${elements}</select></label>
    <label><input type="checkbox" name="limitRange" ${settings.limitRange?'checked':''}> Limitar a distância até o centro da área</label>
    <label>Alcance em metros <input type="number" name="range" value="${settings.range}" min="0" max="10000" step="any" required ${settings.limitRange?'':'disabled'}></label>
    <table><thead><tr><th>Nível</th><th>Raio (m)</th><th>Dano máximo</th></tr></thead><tbody>${rows}</tbody></table></fieldset>`;
}

export async function editFireball(item,advanced) {
  const settings=fireballSettings(item);
  const result=await foundry.applications.api.DialogV2.wait({
    window:{title:'Bola de Fogo · Dano'},position:{width:440},classes:['tagmar-fireball-editor'],content:fireballEditorContent(settings),
    render:(_event,dialog)=>{
      const limit=dialog.element.querySelector('[name="limitRange"]');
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
        record('element',settings.element,fields.element.value);
        record('limitRange',settings.limitRange,fields.limitRange.checked);
        if(fields.limitRange.checked)record('range',settings.range,fields.range.valueAsNumber);
        for(const [level,values] of Object.entries(settings.levels)){
          for(const key of ['radius','damage'])record(`levels.${level}.${key}`,values[key],fields[key+level].valueAsNumber);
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
