import {MODULE_ID} from './core.mjs';

const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const escape=text=>foundry.utils.escapeHTML(String(text));
const list=text=>String(text??'').split(/[,;\n]/).map(fold).filter(Boolean);
const data=effect=>effect?.flags?.[MODULE_ID]?.embeddedArrows;
const find=actor=>actor?.effects?.find(e=>data(e)?.length);
const queue=new WeakMap();
const expanded=new WeakSet();

export const arrowDefaults={
  cap:8, weapons:'Arco, Arco Simples, Arco Composto, Arco Longo, Arco Curto',
  movement:'Acrobacias, Escapar, Escalar, Montar, Natação, Saltar, Desviar, Esquiva, Recuo estratégico'
};

export function isBow(item,config){
  if(item.type!=='Combate'||item.system.tipo==='MAG'||item.flags?.tagmarSync?.healingMode||item.flags?.tagmarSync?.healTarget)return false;
  const names=list(config.weapons);
  return [item.name,item.flags?.tagmarSync?.sourceName].some(name=>{
    const text=fold(name);
    return names.includes(text)||(names.includes('arco')&&/^arco\b/.test(text));
  });
}

function total(rows){
  return Math.min(Math.max(0,...rows.map(r=>r.cap)),rows.reduce((n,r)=>n+r.penalty,0));
}
export function movementPenalty(item){
  const effect=find(item.actor);
  if(!effect||effect.disabled||effect.isSuppressed)return 0;
  return total(data(effect).filter(row=>list(row.movement).includes(fold(item.name))));
}

function serial(actor,fn){
  const prior=queue.get(actor)??Promise.resolve();
  const task=prior.catch(()=>{}).then(fn);
  queue.set(actor,task);
  return task.finally(()=>{if(queue.get(actor)===task)queue.delete(actor)});
}

async function save(actor,effect,rows){
  if(!rows.length)return effect?.delete();
  const penalty=total(rows);
  const fields={name:'Disparo Certeiro · '+rows.length+(rows.length===1?' flecha':' flechas')+' · −'+penalty,
    changes:[{key:'system.tagmarFxCombatPenalty',mode:2,value:String(penalty),priority:20}],
    flags:{[MODULE_ID]:{embeddedArrows:rows}}};
  if(effect)return effect.update(fields);
  return actor.createEmbeddedDocuments('ActiveEffect',[{...fields,img:'icons/svg/target.svg'}]);
}

export function removeArrow(actor,id){
  if(!actor?.isOwner)return;
  return serial(actor,async()=>{
    const effect=find(actor),rows=data(effect);
    if(!rows?.some(r=>r.id===id))return;
    await save(actor,effect,rows.filter(r=>r.id!==id));
  });
}

const valid=n=>Number.isInteger(n)&&n>=0&&n<=100;
export function applyArrow(actor,shot,id,applyDamage){
  if(!actor?.isOwner||!id||!valid(shot?.penalty)||!valid(shot?.cap)||!['Personagem','NPC'].includes(actor.type))return applyDamage();
  return serial(actor,async()=>{
    if(data(find(actor))?.some(r=>r.id===id)){
      ui.notifications.info('Este disparo já foi aplicado a este alvo.');return;
    }
    const suffix=actor.type==='NPC'?'_npc':'';
    const energy=key=>Number(actor.system[key+suffix]?.value);
    const eh=energy('eh'),ef=energy('ef');
    await applyDamage();
    const physical=energy('ef')<ef;
    if(!physical&&!(energy('eh')<eh))return;
    const effect=find(actor);
    const row={id,penalty:shot.penalty,cap:shot.cap,source:String(shot.source??'').slice(0,100),
      movement:String(shot.movement??'').slice(0,2000),note:String(shot.note??'').slice(0,350),physical};
    const rows=[...data(effect)??[],row];
    try{
      await save(actor,effect,rows);
      ui.notifications.info(escape(actor.name)+' · Disparo Certeiro · −'+total(rows)+(row.note?' · '+escape(row.note):''));
    }catch(error){
      console.error('Disparo Certeiro',error);
      ui.notifications.error('Dano aplicado. Não foi possível registrar a flecha na ficha. Confira o efeito antes de continuar.');
    }
  });
}

export function renderArrows(sheet,root){
  const actor=sheet.actor,effect=find(actor),rows=data(effect);
  if(!rows?.length){expanded.delete(sheet);return}
  if(root.querySelector('[data-embedded-arrows]'))return;
  const tab=root.querySelector('.tab[data-tab="combate"]')??root.querySelector('.prim-tabs')?.parentElement;
  if(!tab)return;
  const box=document.createElement('details');
  box.dataset.embeddedArrows='';
  box.open=expanded.has(sheet);
  box.ontoggle=()=>{if(box.isConnected)box.open?expanded.add(sheet):expanded.delete(sheet)};
  box.style.cssText='padding:7px 10px;margin:5px 0;border:1px solid #ae8161;border-radius:5px;background:#aa56341a;grid-column:1/-1';
  const title=document.createElement('summary');
  title.style.cssText='font-weight:bold;cursor:pointer';
  title.textContent=effect.name+(effect.disabled||effect.isSuppressed?' (inativo)':'')+' · Retirar flechas';
  box.append(title);
  for(const [index,row] of rows.entries()){
    const line=document.createElement('div');
    line.style.cssText='display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid #aa876644';
    const label=document.createElement('span');
    label.style.cssText='flex:1;min-width:0;overflow-wrap:anywhere';
    label.textContent=(index+1)+' · '+row.source+' · '+(row.physical?'EF':'EH')+' · −'+row.penalty+
      (row.note?' · '+row.note:'')+(row.physical?' · Conferir perda de EF por rodada com o mestre.':'');
    label.title='Testes afetados além dos ataques: '+(row.movement||'nenhum');
    line.append(label);
    if(actor.isOwner&&sheet.isEditable!==false){
      const button=document.createElement('button');
      button.type='button';button.dataset.removeArrow='';button.textContent='Retirar flecha';button.style.width='auto';
      button.onclick=async ev=>{
        ev.stopPropagation();button.disabled=true;
        try{await removeArrow(actor,row.id)}
        catch(error){button.disabled=false;console.error(error);ui.notifications.error('Não foi possível retirar a flecha.')}
      };
      line.append(button);
    }
    box.append(line);
  }
  tab.prepend(box);
}
