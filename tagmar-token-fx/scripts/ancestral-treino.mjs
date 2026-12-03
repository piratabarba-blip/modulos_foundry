import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spiritCatalogue} from './espirito-treino.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const fold=value=>String(value??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const prefix='ancestralBorrowed';
const esc=value=>foundry.utils.escapeHTML(String(value));
const magical=item=>item.type==='Magia'&&
  item.flags?.tagmarSync?.acquisitionList?.split('/').map(fold).includes('berserker');
const weapon=item=>item.type==='Combate'&&item.system.tipo&&!['MAG','CURA'].includes(item.system.tipo)&&
  !item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode;

function active(effect){
  const data=timer(effect);
  if(!data?.ancestralTrainingState||effect.disabled||effect.isSuppressed||data.expired)return null;
  const now=data.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(now)&&now>=data.endsAt?null:data.ancestralTrainingState;
}

export async function ancestralCatalogue(){
  const groups=await spiritCatalogue();
  const pack=game.packs.get(game.system.id+'.terras-selvagens-t3er');
  if(!pack)return groups;
  const index=await pack.getIndex({fields:['type','flags.tagmarSync.acquisitionList']});
  return [...groups,...index.filter(magical).map(item=>({
    id:'Compendium.'+pack.collection+'.Item.'+item._id,name:item.name,type:'Magia'
  }))];
}

function inputs(level){
  return ['Habilidade',...(level>=3?['Combate']:[]),...(level>=5?['Tecnica_Combate']:[]),...(level>=7?['Magia']:[])];
}

export function ancestralFields(rule,item,library){
  if(!rule.ancestralTraining)return '';
  const level=rule.reviewedLevel,kinds=inputs(level);
  const display={Habilidade:'Habilidade',Combate:'Arma da ficha',Tecnica_Combate:'Técnica de combate',Magia:'Rito de berserker'};
  const entries=kinds.map(type=>{
    const owned=item.actor.items.filter(doc=>doc.type===type&&type!=='Magia'&&
      (type!=='Combate'||weapon(doc))&&!doc.getFlag(MODULE_ID,prefix));
    const options=new Map(library.filter(doc=>doc.type===type&&fold(doc.name)!==fold(item.name))
      .map(doc=>[fold(doc.name),{name:doc.name,id:doc.id}]));
    for(const doc of owned)options.set(fold(doc.name),{name:doc.name,id:'owned:'+doc.id});
    return '<optgroup label="'+display[type]+'">'+[...options.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))
      .map(doc=>'<option value="'+esc(doc.id)+'">'+esc(doc.name)+'</option>').join('')+'</optgroup>';
  }).join('');
  return '<fieldset data-ancestral-form><legend>Capacidade convocada</legend><label>Capacidade<select data-ancestral-entry>'+
    '<option value="">Escolha</option>'+entries+'</select></label>'+
    (level>=7?'<label>Nível do rito, se escolheu uma magia<input type=number min=1 max='+ (level===7?'7':'10')+
      ' value='+ (level===7?'7':'10')+' data-ancestral-tier></label>':'')+'</fieldset>';
}
export function readAncestralFields(row){
  return {selection:row.querySelector('[data-ancestral-entry]')?.value,tier:row.querySelector('[data-ancestral-tier]')?.valueAsNumber};
}

export async function ancestralPlan(item,c,input,parser){
  const actor=item.actor,level=c.reviewedLevel,id=input?.selection;
  if(typeof id!=='string'||!id)throw Error('Escolha a capacidade a convocar.');
  const owned=id.startsWith('owned:'),chosen=owned?actor.items.get(id.slice(6)):await fromUuid(id);
  if(!chosen||!inputs(level).includes(chosen.type)||(!owned&&!['criando-fichas-t3er','terras-selvagens-t3er'].some(name=>chosen.pack===game.system.id+'.'+name))||
    (chosen.type==='Combate'&&(!owned||!weapon(chosen)))||chosen.getFlag(MODULE_ID,prefix))
    throw Error('Esta capacidade não está disponível para o nível escolhido.');
  let tier;
  if(chosen.type==='Magia'){
    tier=input.tier;
    if(owned||!magical(chosen)||fold(chosen.name)===fold(item.name)||!Number.isSafeInteger(tier)||
      (level===7?tier!==7:tier<1||tier>10)||!parser(chosen).includes(tier))
      throw Error('Escolha um efeito disponível de um rito de berserker para este nível.');
  }
  const ritual=c.ancestralTraining==='ritual';
  const existing=actor.effects.map(active).filter(Boolean);
  const key=chosen.type+':'+(chosen.type==='Combate'?chosen.id:fold(chosen.name));
  if(existing.some(entry=>entry.key===key))throw Error('Esta capacidade já está convocada.');
  if(ritual&&existing.filter(entry=>entry.ritual).length>=3)throw Error('Só é possível manter três capacidades canalizadas.');
  const target=owned?chosen:chosen.type==='Magia'?null:actor.items.find(doc=>doc.type===chosen.type&&fold(doc.name)===fold(chosen.name)&&
    !doc.getFlag(MODULE_ID,prefix));
  return {chosen,target,ritual,key,tier,rank:level+2};
}

export async function applyAncestral(item,c,plan,token,message,applyMarker){
  const actor=item.actor,{chosen,ritual,key,tier,rank}=plan;
  const state={ritual,key,rank,tier: tier??null,cast:message.id};
  let target=plan.target;
  if(!target){
    const raw=chosen.toObject();delete raw._id;delete raw.folder;
    [target]=await actor.createEmbeddedDocuments('Item',[{...raw,system:{...raw.system,nivel:0},
      flags:{...raw.flags,[MODULE_ID]:{[prefix]:message.id}}}]);
    state.created=target.id;
  }
  state.itemId=target.id;
  try{
    await applyMarker(actor,item,{...c,markerKey:key,effectName:'Evocar Habilidade · '+chosen.name,
      effectNote:c.effectNote+(tier?' Efeito convocado: '+tier+'.':' Graduação convocada: '+rank+'.'),
      ancestralTrainingState:state},token,message.id,message.whisper);
  }catch(error){
    if(state.created)await target.delete();
    throw error;
  }
}

function granting(item){
  return Array.from(item.actor?.effects??[]).map(active).filter(state=>state?.itemId===item.id);
}

export function ancestralRank(item){
  if(!item.actor||!['Habilidade','Tecnica_Combate','Combate'].includes(item.type))return 0;
  const rank=Math.max(0,...granting(item).map(state=>state.rank));
  return Math.max(0,rank-(Number(item.system.nivel)||0));
}

export function ancestralLevels(item){
  if(item.type!=='Magia'||!item.getFlag(MODULE_ID,prefix))return null;
  return granting(item).filter(state=>state.cast===item.getFlag(MODULE_ID,prefix)&&Number.isSafeInteger(state.tier)).map(state=>state.tier);
}

export function registerAncestralTraining(enqueue,primary){
  const clean=effect=>{
    if(primary()?.id!==game.user.id||!timer(effect)?.ancestralTrainingState)return;
    const actor=effect.parent;
    void enqueue(async()=>{
      const activeIds=new Set(actor.effects.map(active).filter(Boolean).map(entry=>entry.created));
      const ids=actor.items.filter(item=>item.getFlag(MODULE_ID,prefix)&&!activeIds.has(item.id)).map(item=>item.id);
      if(ids.length)await actor.deleteEmbeddedDocuments('Item',ids);
    });
  };
  Hooks.on('updateActiveEffect',clean);
  Hooks.on('deleteActiveEffect',clean);
}
