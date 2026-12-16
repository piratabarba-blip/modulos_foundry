import {spellStartLevel} from './spell-start-level.mjs';
import {grantItem,grantPanel} from './ability-grants.mjs';
import {objectPanel,objectItem} from './object-editor.mjs';
import {enchantmentItem,enchantmentPanel} from './enchantment-editor.mjs';
import {healingItem,healingPanel} from './healing-editor.mjs';
import {defenseItem,defensePanel,inDefenseLab} from './defense-editor.mjs';
import {damageSteps,isEditorSpell} from './editor-damage-rule.mjs';
import {baseSpellDefinition} from './reviewed-spells.mjs';
import {cataloguePanel,collectDamageEdits,laboratoryDamageItem} from './damage-catalogue-editor.mjs';
import {MODULE_ID} from './core.mjs';
import {animationChoices,animationConfiguration} from './jb2a.mjs';
import {animationCatalog} from './animation-labels.mjs';
import {bindAnimationPicker} from './animation-picker.mjs';
import {bindSpellChoiceHelp} from './spell-choice-help.mjs';
import {fireballElements,fireballSettings,MAX_FX_LEVEL} from './laboratorio-regra.mjs';

export const spellFamilies = {
  damage:'Dano', defense:'Defesa', absorption:'Absorção', healing:'Cura e restauração',
  enchantment:'Encantamento e alteração', control:'Controle', summoning:'Invocação e criação',
  transformation:'Transformação', movement:'Movimento e transporte', perception:'Percepção, comunicação e ilusão'
};

const damageUses = {
  single:'Atacar um alvo selecionado', multiple:'Atacar vários alvos selecionados',
  projectiles:'Distribuir projéteis', area:'Marcar o ponto de uma explosão',
  direction:'Mirar uma direção', aroundCaster:'Atingir ao redor do evocador',
  zone:'Criar uma zona persistente', trap:'Criar barreiras e armadilhas',
  apply:'Aplicar um efeito à vítima', sustain:'Manter o efeito sobre a vítima',
  touch:'Tocar, golpear ou drenar', prepare:'Preparar algo para atacar depois',
  react:'Marcar, reagir ou devolver dano', variant:'Escolher um uso que causa dano',
  creature:'Usar um poder de criatura'
};
const damageTimings = {
  cast:'Ao concluir a evocação',
  enter:'Ao entrar na área', stay:'Ao permanecer na área', leave:'Ao sair da área',
  roundStart:'No início da rodada', roundEnd:'No fim da rodada', touch:'Ao tocar',
  trigger:'Ao acionar a armadilha ou marca', receive:'Ao receber dano',
  activate:'Ao ativar o efeito preparado', delayed:'Após um atraso', end:'Quando o efeito terminar'
};
const damageResolutions={none:'Dano automático',attack:'Ataque individual contra cada alvo',rm:'Se o alvo falhar na Resistência à Magia'};
const usesRadius = use => ['area','aroundCaster','zone'].includes(use);
const editorElements={...fireballElements,cold:'Gelo/frio',heat:'Calor',magic:'Energia mágica',infernal:'Energia infernal',
  light:'Luz',impact:'Impacto',ordinaryWeapon:'Arma comum',magicWeapon:'Arma mágica',nature:'Magia da natureza'};
// Optional draft fields. A blank value leaves the decision to the table.
const damageDetails = [
  {key:'projectiles',label:'Quantidade de projéteis',uses:['projectiles'],min:1},
  {key:'extraDamage',label:'Bônus por projétil extra no mesmo alvo',uses:['projectiles'],min:0},
  {key:'targetLimit',label:'Máximo de alvos (opcional)',uses:['multiple'],min:1},
  {key:'shape',label:'Formato',uses:['direction'],choices:{cone:'Cone',line:'Linha'}},
  {key:'length',label:'Comprimento (m)',uses:['direction','trap'],min:0.1,step:'any'},
  {key:'width',label:'Largura (m)',uses:['direction','trap'],min:0.1,step:'any'},
  {key:'durationRounds',label:'Duração em rodadas (opcional)',uses:['zone','trap','apply','sustain','prepare','react'],min:1},
  {key:'contact',label:'Forma de contato',uses:['touch'],choices:{touch:'Toque',strike:'Golpe',drain:'Dreno'}},
  {key:'prepared',label:'O que fica preparado?',uses:['prepare'],text:true},
  {key:'condition',label:'Condição para causar dano',uses:['trap','apply','sustain','react','variant','creature'],text:true},
  {key:'delay',label:'Quantas rodadas esperar?',timings:['delayed'],min:1},
  {key:'interval',label:'Repetir a cada quantas rodadas?',timings:['roundStart','roundEnd','stay'],min:1}
];

function detailMarkup(detail){
  const name='detail_'+detail.key;
  let control;
  if(detail.choices)control=`<select name="${name}"><option value="">Escolher</option>${optionsFor(detail.choices,'')}</select>`;
  else if(detail.text)control=`<input name="${name}" maxlength="300">`;
  else control=`<input name="${name}" type="number" min="${detail.min}" step="${detail.step??1}">`;
  return `<label data-detail="${detail.key}" hidden>${detail.label}${control}</label>`;
}

export function projectileExample(count,bonus,base,targets){
  const perTarget=Math.floor(count/targets), extra=count%targets;
  const damage=base+(perTarget-1)*bonus;
  const part=(n,d)=>n===1?`1 alvo recebe até ${d}`:`${n} alvos recebem até ${d} cada`;
  return [extra&&part(extra,damage+bonus),part(targets-extra,damage)].filter(Boolean).join(' · ');
}
function optionsFor(choices,value){
  return Object.entries(choices).map(([key,label])=>
    `<option value="${key}" ${key===value?'selected':''}>${label}</option>`).join('');
}

function levelRow(level,{radius='',damage=''}={}) {
  return `<tr data-level="${level}"><th scope="row">${level}</th>
    <td data-radius><input aria-label="Raio do nível ${level}, em metros" name="radius${level}" type="number" value="${radius}" min="0.1" max="10000" step="any"></td>
    <td><input aria-label="Dano máximo do nível ${level}" name="damage${level}" type="number" value="${damage}" min="0" max="1000000" step="1"></td>
    <td><button type="button" data-remove aria-label="Remover nível ${level}">×</button></td></tr>`;
}

export function fireballEditorContent(settings,panel=null,defensive=null,healing=null,enchant=null) {
  const elements=Object.entries(editorElements).map(([key,label])=>
    `<option value="${key}" ${key===settings.element?'selected':''}>${label}</option>`).join('');
  const rows=Object.entries(settings.levels).map(([level,row])=>levelRow(level,row)).join('');
  return `<div class="fx-visual-panel"><div class="tagmar-animation-picker" data-animation-picker>
      <span>Efeito visual</span>
      <div class="tagmar-animation-search"><input name="jbFile" type="search" role="combobox" aria-label="Efeito visual" aria-autocomplete="list" aria-expanded="false" autocomplete="off" placeholder="Busque por nome, cor ou efeito">
      <button type="button" data-animation-toggle aria-label="Mostrar ou recolher efeitos visuais">▾</button></div>
      <div class="tagmar-animation-list" role="listbox" aria-label="Efeitos visuais" hidden></div>
      <p class="hint" data-animation-count aria-live="polite" hidden></p></div>
    <label>Duração do visual <select name="visualTime">
      <option value="animation">Instantâneo</option><option value="calendar">Até a magia acabar</option>
    </select></label></div>
    <label>Nível inicial da magia <input type="number" name="spellStartLevel" min="1" max="1000" step="1" required value="${settings.startLevel??1}"></label>
    ${panel?panel.html:`<details data-rules ${settings.configured?'':'open'}><summary>Configuração da magia${spellFamilies[settings.family]?' · '+spellFamilies[settings.family]:''}</summary>
    <label>Tipo da magia <select name="family" required><option value="">Escolha o tipo da magia</option>
    ${Object.entries(spellFamilies).map(([key,label])=>
      `<option value="${key}" ${key===settings.family?'selected':''}>${label}</option>`).join('')}</select></label>
    ${defensive?'<fieldset data-defense-branch '+(['defense','absorption'].includes(settings.family)?'':'disabled hidden')+'>'+defensive.html+'</fieldset>':''}
    ${enchant?'<fieldset data-enchant-branch '+(settings.family==='enchantment'?'':'disabled hidden')+'>'+enchant.html+'</fieldset>':''}
    ${healing?'<fieldset data-healing-branch '+(settings.family==='healing'?'':'disabled hidden')+'>'+healing.html+'</fieldset>':''}
    <fieldset data-damage ${settings.family==='damage'?'':'hidden disabled'}><legend>Dano</legend>
    <label>Tipo de dano <select name="element">${elements}</select></label>
    <label>Como se usa <select name="mode"><option value="">Escolha o uso</option>${optionsFor(damageUses,settings.use)}</select></label>
    ${damageDetails.filter(d=>d.uses).map(detailMarkup).join('')}
    <label data-after-use>Quando causa dano? <select name="timing"><option value="">Escolha o momento</option>${optionsFor(damageTimings,settings.timing)}</select></label>
    ${damageDetails.filter(d=>d.timings).map(detailMarkup).join('')}
    <label data-after-timing>Como se resolve? <select name="resolution"><option value="">Escolha a resolução</option>${optionsFor(damageResolutions,settings.resolution)}</select></label>
    <label><input type="checkbox" name="excludeAllies" ${settings.excludeAllies?'checked':''}> Poupar companheiros</label>
    <label><input type="checkbox" name="excludeCaster" ${settings.excludeCaster?'checked':''}> Poupar evocador</label>
    <label><input type="checkbox" name="limitRange" ${settings.limitRange?'checked':''}> <span data-range-label>Limitar a distância até o centro da área</span></label>
    <label>Alcance em metros <input type="number" name="range" value="${settings.range}" min="0" max="10000" step="any" required ${settings.limitRange?'':'disabled'}></label>
    <fieldset data-levels><legend>Dano por nível</legend>
    <p>Cadastre o dano máximo de cada nível. Para projéteis, informe o dano de um projétil.</p>
    <table><thead><tr><th>Nível</th><th data-radius>Raio (m)</th><th data-damage-heading>Dano máximo</th><th></th></tr></thead><tbody>${rows}</tbody></table>
    <label>Novo nível (1–${MAX_FX_LEVEL}) <input type="number" name="newLevel" min="1" max="${MAX_FX_LEVEL}" step="1"></label>
    <button type="button" data-add>Adicionar nível</button></fieldset>
    <fieldset data-preview hidden><legend>Prévia de projéteis</legend>
      <label>Nível <select data-preview-level></select></label>
      <label>Quantidade de alvos <input data-preview-targets type="number" min="1" step="1" value="1"></label>
      <output data-example aria-live="polite"></output>
    </fieldset></fieldset></details>`}`;
}

export async function editFireball(item,advanced,pilot=true) {
  const draft=item.getFlag(MODULE_ID,'damageDraft')??{};
  const original=pilot?item.getFlag(MODULE_ID,'fireballSettings')??{}:{};
  const combined={...original,...draft,levels:{...original.levels,...draft.levels}};
  const settings=fireballSettings({getFlag:()=>combined},pilot);
  if(Object.hasOwn(editorElements,combined.element))settings.element=combined.element;
  settings.excludeCaster=combined.excludeCaster??settings.excludeAllies;
  settings.use=draft.use??(pilot?settings.mode:draft.mode)??'';
  Object.assign(settings,damageSteps(draft));
  const savedFamily=item.getFlag(MODULE_ID,'spellFamily');
  if(Object.hasOwn(spellFamilies,savedFamily))settings.family=savedFamily;
  settings.configured=Boolean(settings.family);
  const visual=item.getFlag(MODULE_ID,'visualDraft')??{};
  const inherited=animationConfiguration(item);
  const file=visual.file??(inherited.enabled?inherited.file:'');
  const time=visual.timeMode??inherited.timeMode;
  const paths=animationChoices(globalThis.Sequencer);
  const catalog=animationCatalog(file?[...paths,file]:paths);
  catalog.unshift({value:'Sem efeito visual',path:''});
  const visualPathFor=value=>catalog.find(row=>row.value===value.trim()||row.path===value.trim())?.path;
  const damageKey='damageDraft';
  const base=laboratoryDamageItem(item)?(pilot?fireballSettings(item):baseSpellDefinition(item)):null;
  const defensive=inDefenseLab(item)?defensePanel(item,baseSpellDefinition(item)):null;
  const healingBase=inDefenseLab(item)?baseSpellDefinition(item):null;
  const healing=inDefenseLab(item)?healingPanel(item,healingBase??{targetMode:'targets',resolution:'none',maxTargets:1,levels:{1:{instant:true}}}):null;
  const enchant=inDefenseLab(item)?enchantmentPanel(item,healingBase):null;
  const object=objectItem(item)?objectPanel(item,healingBase):null;
  const grants=inDefenseLab(item)?grantPanel(item,healingBase):null;
  const panel=(grantItem(item)?grants:null)??object??(enchant&&enchantmentItem(item)?enchant:healing&&healingItem(item,healingBase)?healing:defenseItem(item)?defensive:base?cataloguePanel(base,item.getFlag(MODULE_ID,'damageCatalogueEdits')):null);
  settings.startLevel=spellStartLevel(item,(healingBase??base)?.levels??settings.levels);
  const result=await foundry.applications.api.DialogV2.wait({
    window:{title:`${item.name} · Automação`},position:{width:440},classes:['tagmar-fireball-editor'],content:fireballEditorContent(settings,panel,defensive,healing,enchant&&grants?{...enchant,html:enchant.html+grants.html}:enchant),
    render:(_event,dialog)=>{
      const limit=dialog.element.querySelector('[name="limitRange"]');
      const root=dialog.element,family=root.querySelector('[name="family"]'),branch=root.querySelector('[data-damage]');
      bindSpellChoiceHelp(root);
      const visualFile=root.querySelector('[name="jbFile"]'),visualTime=root.querySelector('[name="visualTime"]');
      visualFile.value=catalog.find(row=>row.path===file)?.value??'';
      bindAnimationPicker(root,catalog);
      visualFile.addEventListener('focus',()=>visualFile.select());
      visualTime.value=time==='calendar'?'calendar':'animation';
      visualTime.disabled=!file;
      visualFile.addEventListener('input',()=>{
        const selected=visualPathFor(visualFile.value);
        visualTime.disabled=!selected;
        visualFile.setCustomValidity(selected===undefined?'Selecione um efeito visual da lista.':'');
      });
      if(root.querySelector('[data-defense]'))defensive.bind(root);
      object?.bind?.(root);
      enchant?.bind(root);
      grants?.bind(root);
      if(panel)return;
      family.addEventListener('change',()=>{
        branch.hidden=branch.disabled=family.value!=='damage';
        const adjustment=root.querySelector('[data-enchant-branch]');if(adjustment)adjustment.hidden=adjustment.disabled=family.value!=='enchantment';
        const restoration=root.querySelector('[data-healing-branch]');if(restoration)restoration.hidden=restoration.disabled=family.value!=='healing';
        const defense=root.querySelector('[data-defense-branch]');if(defense)defense.hidden=defense.disabled=!['defense','absorption'].includes(family.value);
        root.querySelector('[data-rules] summary').textContent=family.value?'Configuração da magia · '+spellFamilies[family.value]:'Configuração da magia';
      });
      const tbody=branch.querySelector('tbody'),input=branch.querySelector('[name="newLevel"]');
      const mode=branch.querySelector('[name="mode"]');
      const timing=branch.querySelector('[name="timing"]');
      const preview=branch.querySelector('[data-preview]'), previewLevel=preview.querySelector('select');
      const targetCount=preview.querySelector('input'), example=preview.querySelector('output');
      for(const detail of damageDetails){
        branch.querySelector('[name="detail_'+detail.key+'"]').value=draft.details?.[detail.key]??'';
      }
      function refreshPreview(){
        if(preview.hidden)return;
        const selected=previewLevel.value;
        const rows=[...tbody.rows].filter(row=>Number.isFinite(row.querySelector('[name^="damage"]').valueAsNumber));
        if([...previewLevel.options].map(o=>o.value).join(',')!==rows.map(row=>row.dataset.level).join(',')){
          previewLevel.replaceChildren(...rows.map(row=>new Option(row.dataset.level,row.dataset.level)));
          if(rows.some(row=>row.dataset.level===selected))previewLevel.value=selected;
        }
        const count=branch.querySelector('[name="detail_projectiles"]').valueAsNumber;
        const bonus=branch.querySelector('[name="detail_extraDamage"]').valueAsNumber;
        const base=branch.querySelector('[name="damage'+previewLevel.value+'"]')?.valueAsNumber;
        const targets=targetCount.valueAsNumber;
        targetCount.max=Number.isSafeInteger(count)&&count>0?String(count):'';
        example.textContent=Number.isSafeInteger(count)&&Number.isSafeInteger(targets)&&targets>=1&&targets<=count
          &&Number.isSafeInteger(base)&&base>=0&&Number.isSafeInteger(bonus)&&bonus>=0
          ?projectileExample(count,bonus,base,targets)
          :'Informe projéteis, bônus, dano do nível e uma quantidade válida de alvos.';
      }
      function refreshMode(){
        const resolution=branch.querySelector('[name="resolution"]');
        branch.querySelector('[data-after-use]').hidden=!mode.value;
        branch.querySelector('[data-after-timing]').hidden=!mode.value||!timing.value;
        const showLevels=Boolean(mode.value&&timing.value&&resolution.value);
        branch.querySelector('[data-levels]').hidden=!showLevels;
        branch.querySelector('[data-damage-heading]').textContent=mode.value==='projectiles'?'Dano máximo por projétil':'Dano máximo';
        for(const detail of damageDetails){
          const label=branch.querySelector('[data-detail="'+detail.key+'"]');
          const visible=detail.uses?.includes(mode.value)||(mode.value&&detail.timings?.includes(timing.value));
          label.hidden=label.firstElementChild.disabled=!visible;
        }
        preview.hidden=preview.disabled=!showLevels||mode.value!=='projectiles';
        refreshPreview();
        const area=usesRadius(mode.value);
        for(const cell of branch.querySelectorAll('[data-radius]')){
          cell.hidden=!area;
          const radius=cell.querySelector('input');
          if(radius)radius.disabled=!area;
        }
        branch.querySelector('[data-range-label]').textContent=mode.value==='area'?'Limitar a distância até o centro da área':'Limitar o alcance da magia';
      }
      mode.addEventListener('change',refreshMode);
      timing.addEventListener('change',refreshMode);
      branch.querySelector('[name="resolution"]').addEventListener('change',refreshMode);
      branch.addEventListener('input',refreshPreview);
      refreshMode();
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
        refreshMode();
        row.querySelector('input:enabled').focus();
      });
      tbody.addEventListener('click',event=>{event.target.closest('[data-remove]')?.closest('tr')?.remove();refreshPreview();});
      limit.addEventListener('change',()=>{dialog.element.querySelector('[name="range"]').disabled=!limit.checked;});
    },
    buttons:[
      {action:'save',label:'Salvar',default:true,callback:(_event,button)=>{
        const form=button.form;
        // Preview controls are exploratory and never constrain a saved rule.
        const preview=form.querySelector('[data-preview]');
        const previewDisabled=preview?.disabled;
        if(preview)preview.disabled=true;
        const valid=form.reportValidity();
        if(preview)preview.disabled=previewDisabled;
        if(!valid)throw Error('Confira os valores da magia.');
        const fields=form.elements,changes={};
        if(fields.spellStartLevel.valueAsNumber!==settings.startLevel)changes[`flags.${MODULE_ID}.spellStartLevel`]=fields.spellStartLevel.valueAsNumber;
        function record(path,original,next){
          if(original!==next)changes[`flags.${MODULE_ID}.${damageKey}.${path}`]=next;
        }
        const family=panel?(panel.family??'damage'):fields.family.value;
        if(!Object.hasOwn(spellFamilies,family))throw Error('Escolha o tipo da magia.');
        if(family!==savedFamily)changes[`flags.${MODULE_ID}.spellFamily`]=family;
        const visualPath=visualPathFor(fields.jbFile.value);
        if(visualPath===undefined)throw Error('Selecione um efeito visual da lista.');
        if(visualPath!==file)changes[`flags.${MODULE_ID}.visualDraft.file`]=visualPath;
        if(visualPath&&fields.visualTime.value!==(time==='calendar'?'calendar':'animation'))
          changes[`flags.${MODULE_ID}.visualDraft.timeMode`]=fields.visualTime.value;
        if(panel){
          if(visualPath!==file||visualPath&&fields.visualTime.value!==time){
            changes[`flags.${MODULE_ID}.jb2aFx`]={...item.getFlag(MODULE_ID,'jb2aFx'),enabled:Boolean(visualPath),automatic:Boolean(visualPath),file:visualPath,timeMode:fields.visualTime.value};
          }
          return {changes:{...changes,...(panel.collect?panel.collect(form):collectDamageEdits(panel,form))}};
        }
        if(['defense','absorption'].includes(family)&&defensive)return {changes:{...changes,...defensive.collect(form)}};
        if(family==='enchantment'&&enchant){const additions=grants?.collect()??{};if(additions['flags.'+MODULE_ID+'.abilityGrants']?.length)return {changes:{...changes,...additions}};return {changes:{...changes,...enchant.collect(form)}};}
        if(family==='healing'&&healing)return {changes:{...changes,...healing.collect(form)}};
        if(isEditorSpell(item)){
          const area=['area','aroundCaster','direction'].includes(fields.mode.value);
          changes[`flags.${MODULE_ID}.jb2aFx`]={enabled:Boolean(visualPath),automatic:Boolean(visualPath),
            file:visualPath,mode:area?'area':'targets',timeMode:fields.visualTime.value};
        }
        if(family!=='damage')return {changes};
        for(const detail of damageDetails){
          const field=fields['detail_'+detail.key];
          if(field.disabled)continue;
          const value=field.type==='number'&&field.value!==''?field.valueAsNumber:field.value.trim();
          record('details.'+detail.key,draft.details?.[detail.key]??'',value);
        }
        for(const [key,value,choices] of [['use',fields.mode.value,damageUses],['timing',fields.timing.value,damageTimings],['resolution',fields.resolution.value,damageResolutions]]){
          if(value&&!Object.hasOwn(choices,value))throw Error('Escolha uma opção da lista.');
          if(value!==(key==='use'?settings.use:draft[key]))changes[`flags.${MODULE_ID}.damageDraft.${key}`]=value;
        }
        record('excludeCaster',draft.excludeCaster,fields.excludeCaster.checked);
        record('excludeAllies',settings.excludeAllies,fields.excludeAllies.checked);
        record('element',settings.element,fields.element.value);
        record('limitRange',settings.limitRange,fields.limitRange.checked);
        if(fields.limitRange.checked)record('range',settings.range,fields.range.valueAsNumber);
        for(let level=1;level<=MAX_FX_LEVEL;level++){
          const old=settings.levels[level],radius=usesRadius(fields.mode.value)?fields['radius'+level]?.valueAsNumber:(fields['damage'+level]?(old?.radius??1):undefined),damage=fields['damage'+level]?.valueAsNumber;
          if(!Number.isFinite(radius)&&!Number.isFinite(damage)){
            if(old)record(`levels.${level}`,old,null);
            continue;
          }
          if(!Number.isFinite(radius)||!Number.isFinite(damage))throw Error(`Preencha raio e dano do nível ${level}.`);
          if(old?.radius!==radius||old?.damage!==damage)changes[`flags.${MODULE_ID}.${damageKey}.levels.${level}`]={radius,damage};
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
