import {MODULE_ID} from './core.mjs';

const PATH='system.absorcao.value';
const FLAG='flags.'+MODULE_ID+'.armorRestoration';
const INTERNAL='tagmarArmorRestoration';
const empty=()=>({used:{},grants:[]});
const state=actor=>foundry.utils.deepClone(actor.getFlag(MODULE_ID,'armorRestoration')??empty());
const fold=name=>name.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
const esc=value=>foundry.utils.escapeHTML(String(value));

function category(item){
  if(item.type!=='Defesa'||!item.system.equipado||!(Number(item.system.absorcao)>0))return null;
  if(['L','M','P'].includes(item.system.defesa_base?.tipo))return item.system.defesa_base.tipo;
  const name=fold(item.name);
  if(name.startsWith('escudo pequeno'))return 'escudo-pequeno';
  if(name.startsWith('escudo grande'))return 'escudo-grande';
  if(name.startsWith('escudo '))return 'escudo-outro';
  if(name.startsWith('elmo aberto'))return 'elmo-aberto';
  if(name.startsWith('elmo '))return 'elmo-outro';
  return null;
}

export function armorRepairFields(item,rule){
  const repair=rule.restoreArmor??Object.values(rule.variants??{}).find(variant=>variant.restoreArmor)?.restoreArmor;
  if(!repair)return '';
  const target=[...game.user.targets][0]?.actor??item.actor;
  const eligible=target.items.filter(item=>repair.categories.includes(category(item)));
  const options='<option value="">Selecione o equipamento</option>'+eligible.map(item=>
    '<option value="'+esc(item.id)+'">'+esc(item.name)+' · '+Number(item.system.absorcao)+' de Absorção original</option>').join('');
  const field=index=>'<div data-armor-repair><label>Equipamento '+index+'<select data-armor-item>'+options+
    '</select></label><label>Pontos a restaurar<input data-armor-points type="number" min="1" max="'+repair.cap+
    '" step="1" value="1"></label><label><input type="checkbox" data-armor-repaired> Foi reparado por meios convencionais desde a última Restauração</label></div>';
  return '<div data-armor-repair-fields>'+field(1)+field(2)+'</div>';
}

export function readArmorRepairFields(row){
  return [...row.querySelectorAll('[data-armor-repair]')].map(field=>({
    itemId:field.querySelector('[data-armor-item]').value,
    points:field.querySelector('[data-armor-points]').valueAsNumber,
    repaired:field.querySelector('[data-armor-repaired]').checked
  })).filter(entry=>entry.itemId);
}

export function prepareArmorRepair(actor,repair,choices){
  if(!Array.isArray(choices)||choices.length<1||choices.length>2||
    new Set(choices.map(choice=>choice?.itemId)).size!==choices.length)
    throw Error('Escolha um ou dois equipamentos distintos.');
  const data=state(actor);
  const requested=choices.map(choice=>{
    const item=actor.items.get(choice.itemId);
    if(!item||!repair.categories.includes(category(item)))throw Error('Confira a categoria do equipamento equipado.');
    if(!Number.isSafeInteger(choice.points)||choice.points<1||choice.points>Number(item.system.absorcao))
      throw Error(item.name+' permite de 1 a '+item.system.absorcao+' pontos de Absorção. Valor recebido: '+(choice.points??'vazio')+'.');
    return {...choice,item};
  });
  const points=requested.reduce((total,entry)=>total+entry.points,0);
  if(points>repair.cap)throw Error('Este nível restaura até '+repair.cap+' pontos.');
  const tried=requested.find(({item,repaired})=>data.used[item.id]&&repaired!==true||
    data.grants.some(grant=>grant.items.includes(item.id)));
  if(tried)return {blocked:tried.item.name};
  const {value,max}=actor.system.absorcao;
  if(![value,max].every(Number.isFinite)||value>=max)throw Error('A ficha precisa ter Absorção reduzida.');
  const delivered=Math.min(points,max-value);
  return {value,delivered,data,items:requested.map(entry=>entry.item),temporary:!repair.permanent};
}

export async function deliverArmorRepair(actor,plan,effect){
  for(const item of plan.items)plan.data.used[item.id]=true;
  if(effect)plan.data.grants.push({effectId:effect.id,remaining:plan.delivered,items:plan.items.map(item=>item.id)});
  await actor.update({[PATH]:plan.value+plan.delivered,[FLAG]:plan.data},{[INTERNAL]:true});
}

export function metalProtectionEquipped(actor,id){
  const item=actor.items.get(id);
  return item?.type==='Defesa'&&(actor.type==='NPC'||item.system.equipado===true);
}

export async function grantTemporaryAbsorption(actor,item,effect,amount){
  if(!effect||!Number.isFinite(actor.system.absorcao.value))throw Error('Confira a Absorção na ficha.');
  const data=state(actor),active=metalProtectionEquipped(actor,item.id);
  data.grants.push({effectId:effect.id,remaining:amount,items:[],equippedItem:item.id,active});
  await actor.update({[PATH]:actor.system.absorcao.value+(active?amount:0),[FLAG]:data},{[INTERNAL]:true});
}

export function registerArmorRepair(enqueue,isGM,sync){
  Hooks.on('preUpdateActor',(actor,changes,options)=>{
    if(options[INTERNAL])return;
    const next=foundry.utils.flattenObject(changes)[PATH];
    if(!Number.isFinite(next)||!actor.getFlag(MODULE_ID,'armorRestoration')?.grants?.length)return;
    const data=state(actor);
    let spent=actor.system.absorcao.value-next;
    if(spent<=0)return;
    for(const grant of data.grants){
      if(grant.active===false)continue;
      const consumed=Math.min(spent,grant.remaining);
      grant.remaining-=consumed;
      spent-=consumed;
      if(!spent)break;
    }
    changes[FLAG]=data;
  });
  const reconcile=actor=>{
    if(!isGM()||actor?.documentName!=='Actor'||!actor.getFlag(MODULE_ID,'armorRestoration')?.grants?.length)return;
    enqueue(async()=>{
      const data=state(actor),remaining=[];
      let delta=0;
      for(const grant of data.grants){
        const effect=actor.effects.get(grant.effectId);
        const enabled=effect&&!effect.disabled&&!effect.getFlag(MODULE_ID,"spellTimer")?.expired;
        const wasActive=grant.active!==false;
        if(enabled){
          const active=!grant.equippedItem||metalProtectionEquipped(actor,grant.equippedItem);
          if(active!==wasActive)delta+=active?grant.remaining:-grant.remaining;
          remaining.push(grant.equippedItem?{...grant,active}:grant);
        }else if(wasActive)delta-=grant.remaining;
      }
      if(JSON.stringify(remaining)===JSON.stringify(data.grants))return;
      data.grants=remaining;
      await actor.update({[PATH]:Math.max(0,actor.system.absorcao.value+delta),[FLAG]:data},{[INTERNAL]:true});
    });
  };
  const all=()=>{
    if(!isGM())return;
    const actors=new Set(game.actors);
    for(const scene of game.scenes)for(const token of scene.tokens)if(!token.actorLink&&token.actor)actors.add(token.actor);
    for(const actor of actors)reconcile(actor);
  };
  Hooks.on('deleteActiveEffect',effect=>reconcile(effect.parent));
  Hooks.on('updateActiveEffect',effect=>{if(effect.disabled)reconcile(effect.parent);});
  const equipmentChanged=item=>{
    const actor=item.actor;
    if(!isGM()||!actor?.getFlag(MODULE_ID,'armorRestoration')?.grants?.some(g=>g.equippedItem===item.id))return;
    enqueue(()=>sync(actor));
    reconcile(actor);
  };
  Hooks.on('updateItem',(item,change)=>{if(Object.hasOwn(foundry.utils.flattenObject(change),'system.equipado'))equipmentChanged(item);});
  Hooks.on('deleteItem',equipmentChanged);
  Hooks.on('canvasReady',all);
  all();
}
