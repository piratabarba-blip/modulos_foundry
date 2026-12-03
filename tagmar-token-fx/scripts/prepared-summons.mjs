import {MODULE_ID,SYSTEM_IDS} from './core.mjs';
import {resolveSummonForm,approveSummon,approvedSummons,summonState} from './summoning.mjs';
import {reviewedRule,reviewedTiers} from './reviewed-spells.mjs';
import {validateAnimalGroup} from './animal-bonds.mjs';

const key='preparedSummons';
const saved=actor=>actor.getFlag(MODULE_ID,key)??[];
const esc=value=>foundry.utils.escapeHTML(String(value));
const dialog=options=>foundry.applications.api.DialogV2.wait({...options,rejectClose:false});
const standardId=uuid=>{
  const prefix='Compendium.'+game.system.id+'.criaturas-t3er.Actor.';
  return uuid.startsWith(prefix)?uuid.slice(prefix.length):undefined;
};

export async function addPreparedSummon(actor,reference){
  if(!actor.isOwner)throw Error('Abra uma ficha que você controla.');
  const text=String(reference??'').trim();
  if(!text)throw Error('Informe o nome, ID ou UUID da criatura.');
  const normalize=name=>String(name).normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
  let uuid=text;
  if(!/^(Actor|Compendium)\./.test(text)){
    const world=game.actors.get(text)??game.actors.find(a=>a.type==='NPC' && !summonState(a) && normalize(a.name)===normalize(text) && (game.user.isGM || (a.testUserPermission(game.user,'OBSERVER') && approvedSummons().includes(a.uuid))));
    if(world)uuid=world.uuid;
    else {
      const pack=game.packs.get(game.system.id+'.criaturas-t3er');
      const index=pack?.testUserPermission(game.user,'OBSERVER')?await pack.getIndex():[];
      const entry=index.find(row=>row.type==='NPC' && (row._id===text || normalize(row.name)===normalize(text)));
      if(!entry)throw Error('Criatura não encontrada. Confira o nome ou arraste a ficha para o campo.');
      uuid=pack.getUuid(entry._id);
    }
  }
  const form=await resolveSummonForm(uuid,game.user,standardId(uuid));
  if(game.user.isGM&&!standardId(form.uuid))await approveSummon(form.uuid);
  if(!saved(actor).some(r=>r.uuid===form.uuid))
    await actor.setFlag(MODULE_ID,key,[...saved(actor),{uuid:form.uuid,name:form.name}]);
}

export async function managePreparedSummons(actor,allowCast=true){
  const ganis=allowCast && actor.items.find(item=>item.type==='Magia' && /^ajuda de ganis(?: \(cr\))?$/i.test(item.name) && reviewedTiers(item)?.length);
  while(actor.isOwner){
    const entries=[...saved(actor)].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
    const rows=entries.map(r=>{
      const uuid=r.uuid;
      const portrait=uuid.startsWith('Actor.')?game.actors.get(uuid.slice(6))?.img:
        game.packs.get(uuid.split('.').slice(1,-2).join('.'))?.index.get(uuid.split('.').at(-1))?.img;
      return `<label class="tagmar-prepared-row"><input type="radio" name="preparedCreature" value="${esc(uuid)}">
        <img alt="" loading="lazy" src="${esc(portrait||'icons/svg/mystery-man.svg')}"><span>${esc(r.name)}</span></label>`;
    }).join('');
    const result=await dialog({window:{title:'Criaturas preparadas · '+actor.name},
      content:`<label>Adicionar criatura<input name="creature" type="text" placeholder="Nome da criatura, ID ou UUID"></label>
        <p>Você também pode arrastar a ficha para o campo acima.</p>
        ${game.user.isGM?'':'<p>Para usar uma ficha do mundo, peça ao mestre que a adicione uma vez. As criaturas do compêndio padrão exigem acesso de observador.</p>'}
        <fieldset class="tagmar-prepared-list"><legend>Preparadas (${entries.length})</legend>
        ${rows?`<div class="tagmar-prepared-scroll">${rows}</div>`:'<p>Nenhuma criatura preparada.</p>'}</fieldset>`,
      render:(_event,app)=>{
        const field=app.element.querySelector('[name="creature"]');
        const remove=app.element.querySelector('[data-action="remove"]');
        const use=app.element.querySelector('[data-action="ganis"]');
        if(use)use.disabled=true;
        if(remove){
          remove.disabled=true;
          app.element.querySelector('.tagmar-prepared-list').addEventListener('change',()=>{remove.disabled=false;if(use)use.disabled=false;});
        }
        field.addEventListener('dragover',e=>e.preventDefault());
        field.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();
          try{
            const data=JSON.parse(e.dataTransfer.getData('text/plain'));
            if(data.type!=='Actor'||!data.uuid)throw Error();
            field.value=data.uuid;
          }catch{ui.notifications.warn('Arraste uma ficha de criatura ou PNJ.');}
        });
      },
      buttons:[{action:'add',label:'Adicionar',callback:(_e,b)=>({add:b.form.elements.creature.value})},
        ...(ganis&&rows?[{action:'ganis',label:'Usar com Ajuda de Ganis',callback:(_e,b)=>({use:b.form.querySelector('[name="preparedCreature"]:checked')?.value})}]:[]),
        ...(rows?[{action:'remove',label:'Retirar da lista',callback:(_e,b)=>({remove:b.form.querySelector('[name="preparedCreature"]:checked')?.value})}]:[]),
        {action:'done',label:'Concluir',callback:()=>false}]});
    if(!result)return;
    try{
      if(result.use){
        const {handleItemUse}=await import('./casts.mjs');
        await handleItemUse(ganis,{preparedCreature:result.use});
        return;
      }
      if(Object.hasOwn(result,'add'))await addPreparedSummon(actor,result.add);
      else if(result.remove)await actor.setFlag(MODULE_ID,key,saved(actor).filter(r=>r.uuid!==result.remove));
    }catch(error){ui.notifications.warn(error.message);}
  }
}

export function renderPreparedSummons(sheet,html){
  const actor=sheet.actor;
  if(!SYSTEM_IDS.has(game.system.id)||!actor?.isOwner||!['NPC','Personagem'].includes(actor.type))return;
  const tab=(html[0]??html).querySelector('.tab[data-tab="magia"]');
  if(!tab||tab.querySelector('[data-prepared-summons]'))return;
  const button=document.createElement('button');
  button.type='button';button.dataset.preparedSummons='';button.textContent='Criaturas preparadas';
  button.style.cssText='width:auto;max-width:100%;margin-bottom:4px';
  button.addEventListener('click',()=>managePreparedSummons(actor).catch(e=>ui.notifications.error(e.message)));
  const pointsRow=tab.querySelector('[name="system.pontos_mag"]')?.closest('.row');
  const slot=pointsRow && [...pointsRow.children].find(cell=>!cell.children.length && !cell.textContent.trim() && !cell.classList.contains('hiddenT'));
  if(actor.type==='NPC'){
    button.style.whiteSpace='nowrap';
    button.style.width='max-content';
    button.style.maxWidth='none';
    if(slot)slot.classList.replace('col-md-2','col-auto');
  }
  if(slot)slot.append(button);
  else tab.prepend(button);
}

async function eligible(actor,c,uuid,user){
  if(typeof uuid!=='string')throw Error('Escolha uma criatura da lista.');
  const blueprint=standardId(uuid);
  if(!(c.ganisAid && /^[a-zA-Z0-9]{16}$/.test(blueprint??'')) && !saved(actor).some(r=>r.uuid===uuid))throw Error('Escolha uma criatura preparada nesta ficha.');
  const form=await resolveSummonForm(uuid,user,blueprint);
  validateForm(actor,c,form);
  return {formUuid:uuid,formName:form.name,stage:form.system.estagio,quantity:1,blueprint};
}
function validateForm(actor,c,form){
  if(c.ganisAid && form.flags?.tagmarSync?.categoryCode==='DE')throw Error('Demônios não podem ser escolhidos para Ajuda de Ganis.');
  if(c.animalGroup)validateAnimalGroup(actor,[{actor:form}],{...c,animalGroup:{...c.animalGroup,count:1}});
}
async function ganisCandidates(actor,preferred){
  const candidates=new Map();
  for(const row of saved(actor)){
    if(preferred && preferred!==row.uuid)continue;
    try{
      const form=await resolveSummonForm(row.uuid,game.user,standardId(row.uuid));
      candidates.set(row.uuid,{uuid:row.uuid,form,prepared:true});
    }catch{continue;}
  }
  const pack=game.packs.get(game.system.id+'.criaturas-t3er');
  if(!preferred && pack?.testUserPermission(game.user,'OBSERVER')){
    const index=await pack.getIndex({fields:['system.estagio','system.atributos.INT','system.deus','system.ef_npc.value','flags.tagmarSync.categoryCode','flags.tagmarSync.normalizedName','flags.'+MODULE_ID+'.summon']});
    for(const form of index){
      const uuid=pack.getUuid(form._id);
      if(form.type==='NPC' && Number(form.system?.ef_npc?.value)>0 && !form.flags?.[MODULE_ID]?.summon && !candidates.has(uuid))
        candidates.set(uuid,{uuid,form,prepared:false});
    }
  }
  return [...candidates.values()];
}
export async function ganisModes(item,levels,preferred){
  const forms=await ganisCandidates(item.actor,preferred);
  const modes=new Map();
  for(const level of levels){
    const keys=Object.keys(reviewedRule(item,level).variants).filter(key=>{
      const rule=reviewedRule(item,level,key);
      return forms.some(({form})=>{
        try{validateForm(item.actor,rule,form);return true;}catch{return false;}
      });
    });
    if(keys.length)modes.set(level,keys);
  }
  return modes;
}
export async function preparedEntries(actor,c,uuids,user){
  const count=c.animalGroup?.count??c.preparedCount;
  if(!Array.isArray(uuids)||uuids.length!==count)throw Error('Escolha '+count+' criatura(s) para esta evocação.');
  return Promise.all(uuids.map(uuid=>eligible(actor,c,uuid,user)));
}

export async function choosePreparedSummons(actor,c,preferred){
  for(;;){
    const options=[];

    if(c.ganisAid){
      const groups=[[],[]];
      const candidates=await ganisCandidates(actor);
      candidates.sort((a,b)=>a.form.name.localeCompare(b.form.name,'pt-BR'));
      for(const {form,uuid,prepared} of candidates){
        try{validateForm(actor,c,form);}catch{continue;}
        groups[prepared?0:1].push(`<option value="${esc(uuid)}" ${uuid===preferred?'selected':''}>${esc(form.name)} · estágio ${Number(form.system.estagio)}</option>`);
      }
      for(const [i,group] of groups.entries())if(group.length)
        options.push(`<optgroup label="${i?'Compêndio':'Criaturas preparadas'}">${group.join('')}</optgroup>`);
    }else{
      for(const row of [...saved(actor)].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))){
        try{const entry=await eligible(actor,c,row.uuid,game.user);
          options.push(`<option ${entry.formUuid===preferred?"selected":""} value="${esc(entry.formUuid)}">${esc(entry.formName)}${c.animalGroup?.ganisRational?' · estágio '+Number(entry.stage):''}</option>`);
  
        }catch{ /* Fichas removidas ou incompatíveis continuam disponíveis no cadastro. */ }
      }
    }
    const count=c.animalGroup?.count??c.preparedCount;
    const kind={animal:'animal',rational:'criatura racional',creature:'criatura',any:'criatura ou animal'}[c.animalGroup?.kind];
    const requirements=kind?`<p>Escolha para cada posição uma ficha do tipo ${kind}, de Estágio ${c.animalGroup.exactStage??(c.animalGroup.stageMin+" a "+c.animalGroup.stageMax)}.</p>`:'';
    const choices=Array.from({length:count},(_,i)=>`<label>Criatura ${i+1}<select name="form">${options.join('')}</select></label>`).join('');
    const result=await dialog({window:{title:'Escolher criaturas · '+actor.name},
      content:requirements+(options.length?choices:'<p>Nenhuma criatura disponível atende a esta invocação.</p>'),
      buttons:[...(options.length?[{action:'cast',label:'Posicionar no mapa',default:true,
        callback:(_e,b)=>Array.from(b.form.querySelectorAll('[name="form"]'),field=>field.value)}]:[]),
        {action:'manage',label:'Preparar criaturas',callback:()=>'manage'},{action:'cancel',label:'Cancelar',callback:()=>false}]});
    if(!result)return null;
    if(result==='manage'){await managePreparedSummons(actor,false);continue;}
    return preparedEntries(actor,c,result,game.user);
  }
}
