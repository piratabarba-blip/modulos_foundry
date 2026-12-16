import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {wildPainImmune} from './selvageria.mjs';

const senses={vision:'Visão',smell:'Olfato',hearing:'Audição',touch:'Tato',taste:'Paladar'};
const extras={distance:['vision','Confundir distâncias'],nausea:['smell','Cheiro nauseante'],pain:['touch','Aumentar a sensibilidade à dor']};
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const live=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;

export function sensoryFields(limit){
  if(!limit)return '';
  const checks=Object.entries(senses).map(([id,label])=>'<label><input type="checkbox" data-sensory="'+id+'"> '+label+'</label>').join(' ');
  const options=Object.entries(extras).map(([id,[sense,label]])=>'<label data-sensory-optional="'+sense+'" hidden><input type="checkbox" data-sensory-extra="'+id+'"> '+label+'</label>').join(' ');
  return '<fieldset><legend>Sentidos afetados (até '+limit+')</legend>'+checks+' '+options+'</fieldset>';
}

export function validateSensory(choice,limit){
  if(!Array.isArray(choice?.senses)||!Array.isArray(choice?.extras)||
    choice.senses.length<1||choice.senses.length>limit||new Set(choice.senses).size!==choice.senses.length||
    new Set(choice.extras).size!==choice.extras.length||choice.senses.some(id=>!Object.hasOwn(senses,id))||
    choice.extras.some(id=>!Object.hasOwn(extras,id)||!choice.senses.includes(extras[id][0])))
    throw Error('Selecione os sentidos e apenas as opções correspondentes a este nível.');
  return choice;
}

export function readSensory(row,limit){
  if(!limit)return undefined;
  const selected=[...row.querySelectorAll('[data-sensory]:checked')].map(input=>input.dataset.sensory);
  const extra=[];
  for(const label of row.querySelectorAll('[data-sensory-optional]')){
    label.hidden=!selected.includes(label.dataset.sensoryOptional);
    const input=label.querySelector('input');
    if(label.hidden)input.checked=false;
    if(input.checked)extra.push(input.dataset.sensoryExtra);
  }
  return {senses:selected,extras:extra};
}

export function sensoryMarker(config,choice){
  const {senses:affected,extras:options}=choice;
  const {distance:penalty=4,hearing=4,pain=25,perception=2}=config.sensory??{};
  const descriptions=[
    'Sentidos: '+affected.map(id=>senses[id]).join(', ')+'. −'+perception+' em testes de percepção que usem um desses sentidos.',
    affected.includes('hearing')?'−'+hearing+' para evitar ataques surpresa.':'',
    options.includes('distance')?'Distâncias alteradas: −'+penalty+' em testes que dependam da visão. O combate e a Defesa recebem o redutor. Em Luta às Cegas, a mesa ajusta esses valores conforme a técnica.':'',
    options.includes('pain')?'Dano acima de 100% na EH ou dano na EF aumenta '+pain+'%.':'',
    config.effectNote
  ].filter(Boolean);
  const distance=options.includes('distance');
  return {...config,effectNote:descriptions.join(' '),sensoryState:{pain:options.includes('pain'),painPercent:pain},
    ...(distance?{combatModifier:-penalty,resourceMode:'bonuses',bonuses:[{attribute:'DEF',value:-penalty}]}:{})};
}

export async function resolveSensoryNausea(actor,item,config,choice,token,message,applyMarker){
  const parent=actor.effects.find(e=>live(e)&&timer(e)?.source===item.uuid&&timer(e)?.sensoryState);
  if(!parent)return;
  const prior=actor.effects.find(e=>live(e)&&timer(e)?.sensoryLink===parent.id);
  if(prior)await prior.delete();
  if(!choice.extras.includes('nausea'))return;
  const result=await spellResistance(actor,config.fa,'Magía',{whisper:message.whisper,card:message});
  if(typeof result?.success!=='boolean')throw Error('A segunda RM não retornou resultado.');
  if(result.success)return;
  await applyMarker(actor,item,{...config,
    effectName:item.name+' · náusea',effectNote:'−'+(config.sensory?.nausea??4)+' em todas as ações. Encerre se a vítima sair do cheiro ou afastá-lo.',
    sensoryLink:parent.id,markerKey:'nausea-sensorial',combatModifier:-(config.sensory?.nausea??4),skillModifier:-(config.sensory?.nausea??4)
  },token,message.id,message.whisper);
}

export function sensoryPainDamage(actor,damage,percent,directEF){
  const suffix=actor.type==='NPC'?'_npc':'';
  const eh=actor.system['eh'+suffix]?.value;
  if(wildPainImmune(actor)||!(damage>0)||!(directEF||eh===0||eh>0&&percent>100))return damage;
  const modifiers=actor.effects.filter(effect=>live(effect)&&timer(effect)?.sensoryState?.pain).map(effect=>timer(effect).sensoryState.painPercent??25);
  return modifiers.length?Math.ceil(damage*(100+Math.max(...modifiers))/100):damage;
}

export function registerSensoryEffects(enqueue,primary){
  const clear=effect=>{
    if(!primary()||!timer(effect)?.sensoryState)return;
    enqueue(async()=>{
      const actor=effect.parent,current=actor.effects.get(effect.id);
      if(current&&live(current))return;
      const ids=actor.effects.filter(e=>timer(e)?.sensoryLink===effect.id).map(e=>e.id);
      if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
    });
  };
  Hooks.on('deleteActiveEffect',clear);
  Hooks.on('updateActiveEffect',effect=>{if(!live(effect))clear(effect);});
}
