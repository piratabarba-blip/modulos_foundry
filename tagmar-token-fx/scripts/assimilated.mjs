import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const groups=['CD','CI','CL','CLD','EL','CmE','CmM','EM','PmA','PmL','CpE','CpM','EP','PP','PpA','PpB'];
const fields={
  1:[],3:['profissional','profissional','profissional'],
  5:['profissional','profissional','conhecimento','conhecimento','tecnica'],
  7:Array(5).fill('any'),9:Array(5).fill('any')
};
const labels={profissional:'Habilidade Profissional',conhecimento:'Habilidade de Conhecimento',
  tecnica:'Técnica de Combate',any:'Habilidade, técnica ou grupo de armas'};
const escape=value=>foundry.utils.escapeHTML(String(value));
const eligible=(slot,item)=>slot==='tecnica'?item.type==='Tecnica_Combate':
  slot==='any'?['Habilidade','Tecnica_Combate'].includes(item.type):item.type==='Habilidade'&&item.system.tipo===slot;

function slotsFor(level,settings){
  if(!settings?.editable)return fields[level];
  return Object.keys(labels).flatMap(key=>Array(settings[key]).fill(key));
}

export function assimilatedFields(rule,item){
  if(!rule.assimilated)return '';
  return slotsFor(rule.reviewedLevel,rule.assimilated).map((slot,i)=>{
    const options=item.actor.items.filter(doc=>eligible(slot,doc)).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))
      .map(doc=>'<option value="item:'+escape(doc.id)+'">'+escape(doc.name)+'</option>');
    if(slot==='any')for(const code of groups)options.push('<option value="group:'+code+'">Grupo de armas '+code+'</option>');
    return '<label>'+escape(labels[slot])+' '+(i+1)+'<select data-assimilated-choice><option value="">Escolha</option>'+options.join('')+'</select></label>';
  }).join('');
}

export function readAssimilatedFields(row){
  return [...row.querySelectorAll('[data-assimilated-choice]')].map(select=>select.value);
}

export function validateAssimilation(actor,level,targets,choices,settings,minimum=6){
  const audience=[...new Set(targets.map(token=>token.actor?.uuid))];
  if(targets.some(token=>!token.actor||!settings?.editable&&!['Personagem','NPC'].includes(token.actor.type))||audience.length<minimum)
    throw Error('Marque pelo menos '+minimum+' fichas distintas para a plateia.');
  const slots=slotsFor(level,settings);
  if(!slots.length&&choices==null)choices=[];
  if(!Array.isArray(choices)||choices.length!==slots.length||new Set(choices).size!==choices.length)
    throw Error('Escolha instruções distintas para preencher todas as opções.');
  const selections=choices.map((value,i)=>{
    const [type,id,extra]=String(value).split(':');
    if(extra!==undefined)throw Error('Seleção inválida.');
    if(type==='group'&&slots[i]==='any'&&groups.includes(id))return {group:id,name:'Grupo '+id};
    const item=type==='item'?actor.items.get(id):null;
    if(!item||!eligible(slots[i],item))throw Error('A seleção não pertence à categoria pedida.');
    return {itemId:item.id,name:item.name};
  });
  return {audience,selections,level,...(settings?.editable?{settings}:{})};
}

export function assimilatedTraining(item){
  let rank=0,weapon=0,column=null;
  for(const effect of item.actor.effects){
    const timer=effect.getFlag(MODULE_ID,'spellTimer'),memory=timer?.assimilated;
    if(!memory||timer.expired||effect.disabled)continue;
    const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
    if(now!==null&&now>=timer.endsAt)continue;
    const cfg=memory.settings;
    if((cfg?cfg.influence>0:memory.level===1)&&item.type==='Habilidade'&&item.system.tipo==='influencia'){
      const current=[...(game.user?.targets??[])];
      if(current.length&&current.every(target=>memory.audience.includes(target.actor?.uuid)))rank=Math.max(rank,cfg?.influence??1);
    }
    if(memory.selections.some(choice=>choice.itemId===item.id))rank=Math.max(rank,cfg?.rank??(memory.level===9?2:1));
    if(item.type==='Combate'&&memory.selections.some(choice=>choice.group===item.system.tipo)){
      const learned=Number(item.actor.system.grupos?.[item.system.tipo]??item.system.nivel)>0;
      if(learned)weapon=Math.max(weapon,cfg?.weapon??memory.level);
      else column=Math.max(column??0,cfg?.untrained??(memory.level===9?9:0));
    }
  }
  return {rank,weapon,column};
}
