import {MODULE_ID} from './core.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {catalogueSpellData} from './catalogue-spell-data.mjs';

const shared={
  'desintegração':10,'escuridão':10,paralisia:6,'maldições':10,covardia:10
};
const profiles=new Map([
  ['demônio tipo iv (lorde do caos)',{fingerprint:'172:42db33e0b7e41621',uses:10,spells:shared}],
  ['demônio tipo v (inquisidor da dor)',{fingerprint:'256:cc13c9225f1b9938',uses:15,spells:{
    ...shared,refletir:7,'transformação':8,telecinese:9,'armadura elemental':10,'energia infernal':10
  }}]
]);
const normalize=value=>String(value??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const budget=uses=>({powerLimit:'day',powerUses:uses,powerKey:'reserva-demoniaca'});
const descriptions={
  'desintegração':'Defina os volumes e resolva na mesa o que é destruído. Objetos sem aura usam a opção na mesa.',
  'maldições':'Escolha a maldição e aplique a regra do efeito no texto.',
  'transformação':'Defina a forma elegível e aplique a regra de transformação e duração do texto.',
  telecinese:'Escolha objetos elegíveis e controle o deslocamento pela regra do texto.'
};

function demonProfile(item){
  const profile=profiles.get(normalize(item?.name));
  return item?.type==='Magia'&&item.actor?.type==='NPC'&&profile&&
    item.getFlag(MODULE_ID,'customSpellRule')!==true&&
    spellFingerprint(item.system.efeito?.trim()||item.system.descricao)===profile.fingerprint?profile:null;
}

export function isDemonReserve(item){return Boolean(demonProfile(item));}

export function demonSpell(item){
  if(!['Magia','Combate'].includes(item?.type)||item.actor?.type!=='NPC')return null;
  const name=normalize(item.name);
  const key=name.replace(/\s*(?:\(e\)|\d{1,2})$/u,'').trim();
  for(const spell of item.actor.items){
    const profile=demonProfile(spell),level=profile?.spells[key];
    if(!Number.isInteger(level))continue;
    if(Number(item.system.nivel)!==level&&name!==key+' '+level)continue;
    return {key,level,...budget(profile.uses)};
  }
  return null;
}

export function demonSpellDefinition(item){
  const innate=demonSpell(item);
  if(!innate)return null;
  const {key,level,...limits}=innate;
  const definition=Object.values(catalogueSpellData[key]??{}).find(entry=>entry.levels[level]);
  const {levels,...base}=definition??{};
  let rule=levels?{...base,...levels[level]}:{};
  if(['maldições','transformação','escuridão'].includes(key))
    rule={targetMode:'self',resolution:'none',instant:true,demonManual:true,
      confirm:'Confirme a evocação para registrar um uso da reserva diária.',note:descriptions[key]};
  if(key==='desintegração')rule={...rule,manualLabel:'Resolver objeto ou alvo sem aura na mesa',allowManualObject:true,
    extraNote:descriptions[key]};
  if(key==='covardia')rule={...rule,targetMode:'source-area',shape:'circle',distance:30,maxTargets:undefined,
    confirm:'Confirme a área de 30 metros em torno do demônio. Todos os outros alvos na área são elegíveis.'};
  return {innatePower:true,levels:{[level]:{...rule,...limits,powerLevel:level}}};
}

export async function chooseDemonSpell(book){
  const profile=demonProfile(book);
  if(!profile)return null;
  const found=new Map();
  for(const item of book.actor.items){
    if(item.type!=='Magia')continue;
    const choice=demonSpell(item);
    if(choice&&!found.has(choice.key))found.set(choice.key,{item,level:choice.level});
  }
  if(!found.size)throw Error('A ficha precisa das magias listadas no poder para usar a reserva.');
  const entries=[...found.values()],remaining=profile.uses;
  const escape=s=>foundry.utils.escapeHTML(s);
  const selected=await foundry.applications.api.DialogV2.prompt({
    window:{title:'Reserva diária · '+book.name},
    content:'<p>Até '+remaining+' evocações por dia, somando as magias desta lista.</p><label>Magia<select name="demonSpell">'+
      entries.map(({item,level},index)=>'<option value="'+index+'">'+escape(item.name)+' · efeito '+level+'</option>').join('')+
      '</select></label>',
    ok:{label:'Escolher magia',callback:(_event,button)=>Number(button.form.elements.demonSpell.value)},rejectClose:false
  });
  return Number.isInteger(selected)?entries[selected]??null:null;
}
