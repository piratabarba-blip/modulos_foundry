import {adjustmentPreview} from './technique-preview.mjs';
const signed=n=>n<0?'−'+Math.abs(n):n>0?'+'+n:'0';
function adjustmentFields(field,kind){
  let group=field.closest('[data-tagmar-adjustment]');if(group)return group;
  const cell=field.parentElement,row=field.closest('.row.dados');
  const oldLabel=cell.previousElementSibling;
  if(row&&oldLabel&&/Bônus\s*\/\s*Penalidade/i.test(oldLabel.textContent)&&!oldLabel.querySelector('input,select'))oldLabel.remove();
  group=document.createElement('div');group.dataset.tagmarAdjustment=kind;group.className='tagmar-fx-adjustments';
  group.style.justifyContent='flex-end';
  field.insertAdjacentElement('beforebegin',group);
  for(const [key,text] of [['manual','Bônus/Penalidade:'],['effect','Efeito:'],['technique','Técnica:'],['total','Total:']]){
    const label=document.createElement('label');label.className='mediaeval';
    const caption=document.createElement('span');caption.textContent=text;label.append(caption);
    const input=key==='manual'?field:document.createElement('input');
    if(key!=='manual'){
      input.type='number';input.readOnly=true;input.tabIndex=-1;input.className=field.className;
      input.dataset.adjustmentOutput=key;input.setAttribute('aria-label',`${text} ${kind==='combat'?'combate':'habilidades'}`);
    }
    label.append(input);group.append(label);
  }
  if(row){row.classList.add('tagmar-fx-adjustment-row');cell.classList.add('tagmar-fx-adjustments-cell');}
  if(globalThis.getComputedStyle){
    const style=getComputedStyle(field);
    for(const output of group.querySelectorAll('[data-adjustment-output]'))for(const key of ['backgroundColor','color','borderTop','borderRight','borderBottom','borderLeft','borderRadius','fontFamily','fontSize','fontWeight'])output.style[key]=style[key];
  }
  return group;
}
const chosen=new WeakMap();
const sum=entries=>entries.reduce((n,e)=>n+e.value,0);
const origins=entries=>entries.map(e=>signed(e.value)+' · '+e.name).join('\n');
function show(input,value,hint){
  input.value=String(value||0);
  input.title=hint;
  input.parentElement.title=hint;
  input.setAttribute('aria-description',hint);
}
function context(group,preview,kind,refresh){
  let bar=group.querySelector('[data-preview-context]');
  if(!bar){
    bar=document.createElement('div');bar.dataset.previewContext='';
    bar.style.cssText='flex:1 0 100%;display:flex;gap:6px;align-items:center;justify-content:flex-end;font-size:12px;flex-wrap:wrap';
    group.append(bar);
  }
  bar.replaceChildren();
  const {choices,selected,extra}=preview;
  if(choices.length){
    const select=document.createElement('select');
    select.style.cssText='width:auto;max-width:190px;min-width:0;height:24px;font-size:inherit';
    select.setAttribute('aria-label',kind==='combat'?'Prévia do ataque':'Prévia da habilidade');
    select.title='Muda apenas a prévia. Clique na linha da ficha para rolar.';
    for(const item of choices)select.add(new Option(item.name,item.id,false,item.id===selected.id));
    select.addEventListener('change',event=>{
      event.stopPropagation();
      chosen.set(group,select.value);
      refresh();
    });
    bar.append('Prévia',select);
  }
  if(extra.length){
    const text=document.createElement('span');
    text.textContent=extra[0]+(extra.length>1?' · +'+(extra.length-1)+' '+(extra.length===2?'detalhe':'detalhes'):'');
    text.style.cssText='max-width:320px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    text.title=extra.join('\n');bar.append(text);
  }
  bar.style.display=bar.childNodes.length?'flex':'none';
}
export function renderSheetAdjustments(actor,root){
  for(const [kind,name] of [['skill','system.bonus_habil'],['combat','system.inf_ataque.bonus']]){
    const field=root.querySelector(`input[name="${name}"]`);if(!field)continue;
    const group=adjustmentFields(field,kind),manual=Number(field.value)||0;
    const preview=adjustmentPreview(actor,kind,manual,chosen.get(group));
    const {effects,techniques,extra,choices,selected}=preview;
    const effect=sum(effects),technique=sum(techniques),total=manual+effect+technique;
    const output=key=>group.querySelector('[data-adjustment-output="'+key+'"]');
    const detail=extra.length?'\n\nDetalhes\n'+extra.join('\n'):'';
    const scope=choices.length?' · '+selected.name:'';
    show(output('effect'),effect,origins(effects)||'Nenhum outro ajuste temporário de coluna.');
    show(output('technique'),technique,(origins(techniques)||'Nenhum ajuste de técnica na coluna.')+detail);
    show(output('total'),total,['Ajuste de coluna'+scope,signed(manual)+' · Manual',origins(effects),origins(techniques),
      signed(total)+(kind==='combat'?' · Ajuste antes da defesa e de reações':' · Ajuste de habilidade')].filter(Boolean).join('\n')+detail);
    context(group,preview,kind,()=>renderSheetAdjustments(actor,root));
    if(!field.dataset.tagmarAdjustmentBound){field.dataset.tagmarAdjustmentBound='true';
      field.addEventListener('input',()=>renderSheetAdjustments(actor,root));}
  }
}
