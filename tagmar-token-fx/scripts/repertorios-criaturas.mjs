import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';

import {configureGoldenPowers,goldenSelection} from './poderes-draconianos.mjs';

const key='creatureSpellRepertoire';
const generated='creatureRepertoireItem';
const formFlag='sidheAppearance';
const status='flags.'+MODULE_ID+'.castRequest.status';
const norm=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=text=>foundry.utils.escapeHTML(String(text));
const purpleNames=new Set([
  'Aeroataque','Amizade','Armadura Elemental','Canção de Alento','Canção do Ânimo','Canção do Medo','Canção do Sono','Canção do Tormento',
  'Contatos Musicais','Controle da Voz','Ventriloquismo','Curas Físicas','Curas Heroicas','Detecção de Magia','Empatia','Força Sentimental',
  'Hidrotolerância','Ilusões','Ligação Afetiva','Paralisia','Persistência','Presença Divina','Quebra de Encantos','Regeneração','Ressurreição','Telecinese'
].map(norm));
const sidheFixed=new Set(['Invisibilidade','Curas Físicas','Curas Espirituais','Ressurreição','Controle Climático','Recuperação Física','Regeneração'].map(norm));
const packIds=['criando-fichas-t3er','terras-selvagens-t3er','o-imperio-t3er'];
const scarletHeads=[
  [['Piromanipulação',8]],[['Meteoros',4]],[['Bola de Fogo',5]],[['Raio Elétrico',6]],
  [['Escuridão',8],['Visão Noturna',4]],[['Amizade',2],['Covardia',2]],
  [['Transporte Dimensional',10],['Energia Infernal',5]]
];
const scarletPicks=scarletHeads.flatMap((spells,index)=>spells.map(([name,level])=>({name,level,head:index+1})));
const scarletNames=new Set(scarletPicks.map(pick=>norm(pick.name)));
const fireStages={23:{10:10,15:5,20:5,25:1,30:1},27:{10:10,15:5,20:5,25:5,30:1},33:{10:5,15:10,20:5,25:5,30:5},40:{10:4,15:5,20:5,25:10,30:10}};

export function repertoireQuota(actor,species){
  const stage=Number(actor.system.estagio),label=norm(actor.name);
  if(species==='sidhe')return {counts:{10:10,15:5,20:3,25:2},extras:0};
  if(species==='purple'){
    const adult=stage>8||/\badulto\b/u.test(label);
    return {counts:adult?{10:10}:{8:5},extras:adult?2:0};
  }
  if(species==='imperial-golden'){
    const age=Object.entries({jovem:25,adulto:30,maduro:35,ancestral:50}).find(([word])=>new RegExp('\\b'+word+'\\b','u').test(label));
    const actual=age?.[1]??stage;
    const rows={25:[{15:15,20:5,25:1,30:1},2],30:[fireStages[27],3],35:[fireStages[33],4],50:[fireStages[40],6]};
    if(rows[actual])return {counts:rows[actual][0],extras:0,powers:rows[actual][1]};
  }
  if(species==='imperial-fire'){
    const age=Object.entries({jovem:23,adulto:27,maduro:33,ancestral:40}).find(([word])=>new RegExp('\\b'+word+'\\b','u').test(label));
    const counts=fireStages[age?.[1]??stage];
    if(counts)return {counts,extras:0};
  }
  throw Error('Confira o estágio ou a idade desta criatura no campo de nome da ficha.');
}

function folderPath(pack,entry){
  let id=entry.folder?.id??entry.folder;
  const names=[],seen=new Set();
  while(id&&!seen.has(id)){
    seen.add(id);
    const folder=pack.folders.get(id);
    if(!folder)break;
    names.push(norm(folder.name));
    id=folder.folder?.id??folder._source?.folder;
  }
  return names;
}

function choiceAllowed(row,species,extra,golden){
  if(extra)return row.path.some(f=>/perdid|ancestral/u.test(f));
  if(species==='necro-dragon')return row.path.some(f=>/^colegio /u.test(f)&&!f.includes('necromantico'));
  if(species==='purple')return purpleNames.has(norm(row.entry.name));
  if(species==='scarlet')return scarletNames.has(norm(row.entry.name));
  const mage=row.path.some(f=>/^magos?$|colegio elemental/u.test(f));
  if(species==='imperial-fire'||species==='imperial-golden'){
    const college=row.path.find(f=>f.startsWith('colegio '));
    const additional=golden?.college&&college?.includes(golden.college);
    const priest=golden?.powers.includes(2)&&row.path.some(f=>/^sacerdot/u.test(f))&&row.path.some(f=>/basica|ordem guerreira/u.test(f));
    return mage&&(!college||college.includes('elemental')||additional)||additional||priest;
  }
  return mage||row.path.some(f=>/^bardos?$|^rastreador(?:es)?$|colegio/u.test(f));
}

async function catalogue(){
  const rows=[];
  for(const id of packIds){
    const pack=game.packs.get(game.system.id+'.'+id);
    if(pack?.documentName!=='Item')continue;
    const index=await pack.getIndex({fields:['folder']});
    for(const entry of index)if(entry.type==='Magia')rows.push({pack,entry,path:folderPath(pack,entry)});
  }
  return rows;
}

export async function findPlandisMiracle(name,origin){
  if(origin&&fxEnabled()){
    const [title,folder]=name.split('|').map(norm);
    const local=!folder&&origin.actor?.items?.find(i=>i.type==='Magia'&&i.id!==origin.id&&!i.getFlag(MODULE_ID,'planindeaMiracle')&&norm(i.name)===title);
    if(local)return local;
    return findSpell(await catalogue(),{name},'',false,true);
  }
  const wanted=norm(name);
  const choices=(await catalogue()).filter(({entry})=>norm(entry.name)===wanted);
  const row=choices.find(({path})=>path.some(value=>/\bplandis\b/u.test(value))||
    path.some(value=>/sacerdot/u.test(value))&&path.some(value=>/\bbasica\b/u.test(value)));
  if(row)return row.pack.getDocument(row.entry._id);
  for(const candidate of choices){
    const spell=await candidate.pack.getDocument(candidate.entry._id);
    const rule=norm((spell.system.efeito??spell.system.descricao??'').replace(/<[^>]*>/gu,' '));
    if(/\bsacerdote de plandis\b/u.test(rule))return spell;
  }
  return null;
}

export function parseRepertoire(text,quota){
  const chosen=[],sections=new Set();
  for(const line of String(text??'').split(/\r?\n/u).map(value=>value.trim()).filter(Boolean)){
    const parsed=line.match(/^(?:n[ií]vel\s*)?(\d+|extras?)\s*:\s*(.+)$/iu);
    if(!parsed)throw Error('Use uma linha por grupo, no formato “Nível: magia, magia”.');
    const extra=/^extras?$/iu.test(parsed[1]),section=extra?'extras':Number(parsed[1]);
    const wanted=extra?quota.extras:quota.counts[section];
    if(!wanted||sections.has(section))throw Error('Confira os níveis informados e use cada seção uma vez.');
    sections.add(section);
    const names=parsed[2].split(',').map(value=>value.trim()).filter(Boolean);
    if(names.length!==wanted)throw Error((extra?'Extras':'Nível '+section)+' precisa ter '+wanted+' magias.');
    for(const name of names){
      const match=extra?name.match(/^(.+?)\s*@\s*(\d+)$/u):null;
      if(extra&&!match)throw Error('Para extras, informe “Nome da magia@nível”.');
      const known=extra?Number(match[2]):section;
      if(!Number.isInteger(known)||known<1||known>40)throw Error('Confira o nível da magia.');
      chosen.push({name:(match?.[1]??name).trim(),level:known,extra});
    }
  }
  if(sections.size!==Object.keys(quota.counts).length+Boolean(quota.extras))throw Error('Preencha a cota de todos os níveis do repertório.');
  const canonical=new Set(chosen.map(pick=>norm(pick.name.split('|')[0])));
  if(canonical.size!==chosen.length)throw Error('Cada magia pode ocupar uma única vaga.');
  return chosen;
}

async function findSpell(rows,pick,species,golden,flexible=false){
  const [name,folder,...extra]=pick.name.split('|').map(value=>norm(value));
  if(extra.length)throw Error('Use “Nome da magia | pasta”, se precisar indicar uma origem.');
  const matches=rows.filter(row=>norm(row.entry.name)===name&&(flexible||choiceAllowed(row,species,pick.extra,golden))&&
    (!folder||row.path.includes(folder)));
  if(!matches.length&&flexible)throw Error('Magia não encontrada na ficha ou no compêndio: '+pick.name+'.');
  if(!matches.length)throw Error(pick.name+' não pertence às listas permitidas para essa criatura.');
  return matches[0].pack.getDocument(matches[0].entry._id);
}

async function prepareNecroAdditions(item,record,id){
  const text=String(record?.subject??'').split(',').map(value=>value.trim()).filter(Boolean);
  if(!text.length||text.length>5)throw Error('Escolha de uma a cinco magias arcanas adicionais.');
  const actor=item.actor,rows=await catalogue(),chosen=[],seen=new Set();
  for(const entry of text){
    const match=entry.match(/^(.+?)@([1-9]\d*)$/u);
    const name=norm(match?.[1]?.split('|')[0]),level=Number(match?.[2]);
    if(!match||seen.has(name)||level>Number(actor.system.estagio))throw Error('Confira os nomes, as origens e os níveis das magias.');
    seen.add(name);
    const flexible=fxEnabled();
    const spell=await findSpell(rows,{name:match[1],level,extra:false},'necro-dragon',undefined,flexible);
    const raw=spell.toObject();
    for(const field of ['_id','folder','_stats','ownership','sort'])delete raw[field];
    chosen.push({...raw,system:{...raw.system,nivel:level},flags:{...raw.flags,[MODULE_ID]:{...raw.flags?.[MODULE_ID],[generated]:id}}});
  }
  const old=actor.items.filter(item=>item.getFlag(MODULE_ID,generated)),created=await actor.createEmbeddedDocuments('Item',chosen);
  try{await actor.setFlag(MODULE_ID,key,{id,blocked:[],species:'necro-dragon'});}
  catch(error){await actor.deleteEmbeddedDocuments('Item',created.map(row=>row.id));throw error;}
  if(old.length)await actor.deleteEmbeddedDocuments('Item',old.map(row=>row.id));
  return chosen.length;
}

async function prepareRepertoire(item,species,record,id,rule){
  const actor=item.actor,quota=rule.quota??(species==='scarlet'?null:repertoireQuota(actor,species));
  let effective=quota;
  if(rule.flexible){
    // As quantidades sugeridas aparecem na consulta. A mesa escolhe os níveis e as magias.
    const counts={};
    for(const line of String(record?.subject??'').split(/\r?\n/u)){
      const parsed=line.trim().match(/^(?:n[ií]vel\s*)?(\d+)\s*:\s*(.+)$/iu);
      if(parsed)counts[Number(parsed[1])]=parsed[2].split(',').filter(s=>s.trim()).length;
    }
    if(!Object.keys(counts).length)throw Error('Informe ao menos um nível com magias.');
    effective={counts,extras:0};
  }
  const picks=effective?parseRepertoire(record?.subject,effective):scarletPicks;
  const golden=species==='imperial-golden'?goldenSelection(actor):null;
  const all=await catalogue(),spells=await Promise.all(picks.map(pick=>findSpell(all,pick,species,golden,rule.flexible)));
  const old=actor.items.filter(item=>item.getFlag(MODULE_ID,generated));
  const managed=rule.flexible?new Set():new Set(all.filter(row=>choiceAllowed(row,species,false,golden)||quota?.extras&&choiceAllowed(row,species,true,golden)).map(row=>norm(row.entry.name)));
  const blocked=actor.items.filter(row=>row.type==='Magia'&&row.id!==item.id&&!row.getFlag(MODULE_ID,generated)&&managed.has(norm(row.name))&&
    !(species==='sidhe'&&sidheFixed.has(norm(row.name)))).map(row=>row.id);
  const documents=spells.map((spell,index)=>{
    const data=spell.toObject();
    for(const field of ['_id','folder','_stats','ownership','sort'])delete data[field];
    return {...data,system:{...data.system,nivel:picks[index].level},flags:{...data.flags,[MODULE_ID]:{...data.flags?.[MODULE_ID],[generated]:id,...(picks[index].head?{scarletHead:picks[index].head}:{} )}}};
  });
  const created=await actor.createEmbeddedDocuments('Item',documents);
  try{await actor.setFlag(MODULE_ID,key,{id,blocked,species});}
  catch(error){await actor.deleteEmbeddedDocuments('Item',created.map(row=>row.id));throw error;}
  if(old.length)await actor.deleteEmbeddedDocuments('Item',old.map(row=>row.id));
  return picks;
}

export function ensureRepertoire(item){
  const state=item.actor?.getFlag(MODULE_ID,key);
  if(item.type!=='Magia'||!state)return;
  const draft=item.getFlag(MODULE_ID,generated);
  if(draft&&draft!==state.id||state.blocked.includes(item.id))throw Error('Use a magia da seleção preparada no repertório desta criatura.');
}

async function restoreRepertoire(actor){
  const generatedIds=actor.items.filter(item=>item.getFlag(MODULE_ID,generated)).map(item=>item.id);
  if(generatedIds.length)await actor.deleteEmbeddedDocuments('Item',generatedIds);
  await actor.unsetFlag(MODULE_ID,key);
}

async function changeAppearance(source,scene,record,sender,copySize=true){
  const value=String(record?.subject??'').trim();
  const matches=scene.tokens.filter(token=>token.id!==source.id&&token.actor&&norm(token.name)===norm(value)&&(sender.isGM||!token.hidden));
  const model=matches.length===1?matches[0]:value.startsWith('Compendium.')||value.startsWith('Actor.')?await fromUuid(value):null;
  const actor=model?.actor??(model?.documentName==='Actor'?model:null),token=model?.actor?model:actor?.prototypeToken;
  if(!actor||!token?.texture?.src||actor.uuid===source.actor.uuid||!sender.isGM&&!actor.testUserPermission(sender,'LIMITED'))
    throw Error('Indique um animal ou pessoa da cena pelo nome exato, ou use o UUID da ficha.');
  const prior=source.getFlag(MODULE_ID,formFlag)??{texture:foundry.utils.deepClone(source._source.texture),width:source.width,height:source.height};
  await source.update({['flags.'+MODULE_ID+'.'+formFlag]:prior,texture:foundry.utils.deepClone(token._source.texture),width:copySize?token.width:prior.width,height:copySize?token.height:prior.height});
  return actor.name;
}

// A lista é da mesa. Somente a sintaxe e o intervalo dos níveis são validados.
export function repertoirePicks(settings,override){
  const list=[],scarlet=typeof settings.head1==='string';
  const text=String(override??'').trim();
  const rows=scarlet&&!text?Array.from({length:7},(_,i)=>settings['head'+(i+1)]?.trim()?(i+1)+': '+settings['head'+(i+1)]:''):
    (text||settings.bookList||'').split(/\r?\n/);
  for(const raw of rows){
    if(!raw.trim())continue;
    const parts=raw.trim().match(/^(?:cabeça\s*|n[ií]vel\s*)?(\d+|extras?)\s*:\s*(.+)$/iu);
    if(!parts)throw Error(scarlet?'Exemplo de cabeça: 1: Covardia@2, Amizade@2':'Use uma linha por nível, como 8: Amizade, Paralisia.');
    const n=Number(parts[1]),ranked=scarlet||!Number.isFinite(n);
    if(scarlet&&(!Number.isInteger(n)||n<1||n>7))throw Error('Indique uma cabeça de 1 a 7.');
    for(const v of parts[2].split(',').map(x=>x.trim()).filter(Boolean)){
      const match=ranked?v.match(/^(.+?)\s*@\s*(\d+)$/u):null;
      if(ranked&&!match)throw Error('Indique a magia e o nível, como Amizade@2.');
      const level=ranked?Number(match[2]):n,name=ranked?match[1].trim():v;
      if(!name||!Number.isSafeInteger(level)||level<1||level>100)throw Error('Indique uma magia de nível 1 a 100.');
      list.push({name,level,...(scarlet?{head:n}:{})});
    }
  }
  return list;
}

const batchPath=item=>'repertoireBatches.'+item.id;
function version(doc){
  const data=doc.toObject();
  delete data._stats;
  return spellFingerprint(encodeURIComponent(JSON.stringify(data)));
}
async function replaceBook(item,picks,id){
  const actor=item.actor,previous=actor.getFlag(MODULE_ID,batchPath(item))??[];
  const all=picks.length?await catalogue():[];
  const sources=await Promise.all(picks.map(async pick=>{
    const [name,folder]=pick.name.split('|').map(norm);
    const local=!folder&&actor.items.find(entry=>entry.type==='Magia'&&entry.id!==item.id&&norm(entry.name)===name&&
      !entry.getFlag(MODULE_ID,'preparedFromBook')&&!entry.getFlag(MODULE_ID,generated));
    if(local)return local;
    const result=all.find(row=>norm(row.entry.name)===name&&(!folder||row.path.includes(folder)));
    if(!result)throw Error('Magia não encontrada na ficha ou no compêndio: '+pick.name+'.');
    return result.pack.getDocument(result.entry._id);
  }));
  const documents=sources.map((source,i)=>{
    const data=source.toObject();
    for(const field of ['_id','folder','_stats','ownership','sort'])delete data[field];
    data.system.nivel=picks[i].level;
    const fx=data.flags[MODULE_ID]??={};
    fx.preparedFromBook={book:item.id,batch:id};
    if(picks[i].head)fx.scarletHead=picks[i].head;
    return data;
  });
  const created=documents.length?await actor.createEmbeddedDocuments('Item',documents):[];
  try{
    if(created.length!==documents.length)throw Error('Alguma cópia não foi criada.');
    const entries=created.map(doc=>({id:doc.id,signature:version(doc),batch:id}));
    if(entries.length)await actor.setFlag(MODULE_ID,batchPath(item),entries);
    else if(previous.length)await actor.unsetFlag(MODULE_ID,batchPath(item));
  }catch(error){
    if(created.length)await actor.deleteEmbeddedDocuments('Item',created.map(d=>d.id));
    throw error;
  }
  const remove=[];
  let kept=0;
  for(const row of previous){
    const doc=actor.items.get(row.id),source=doc?.getFlag(MODULE_ID,'preparedFromBook');
    if(!doc||source?.book!==item.id||source.batch!==row.batch)continue;
    if(version(doc)===row.signature)remove.push(row.id);
    else kept++;
  }
  if(remove.length)await actor.deleteEmbeddedDocuments('Item',remove);
  return kept?' Cópias editadas preservadas: '+kept+'.':'';
}

async function editedRepertoire({item,rule,record,message}){
  const s=rule.settings;
  let text;
  if(rule.action==='quota'){
    if(rule.species==='scarlet')text=Array.from({length:7},(_,i)=>'Cabeça '+(i+1)+' · '+(s['head'+(i+1)]||'livre')).join(' / ');
    else text='Sugestão da mesa: '+s.bookQuota+'. '+(s.bookList||'');
    text+=' '+s.note;
  }else if(rule.action==='clear'){
    text='Seleção temporária removida.'+await replaceBook(item,[],message.id);
  }else{
    const picks=repertoirePicks(s,record?.subject);
    if(!picks.length)throw Error('Informe a seleção na janela da magia ou salve uma lista no FX.');
    text='Preparadas '+picks.length+' magia(s).'+await replaceBook(item,picks,message.id);
  }
  await message.update({[status]:'done',content:'<p>'+esc(text)+'</p>'});
}

export async function resolveCreatureRepertoire({item,c,record,source,scene,sender,message}){
  const rule=c.creatureRepertoire,action=rule.action;
  const edited=fxEnabled()&&rule.settings;
  if(!sender.isGM||!edited&&item.actor.type!=='NPC')throw Error('A mestragem prepara o repertório desta criatura.');
  if(edited&&['quota','prepare','clear'].includes(action))return editedRepertoire({item,rule,record,message});
  let text;
  if(action==='necro-extra'){
    text=await prepareNecroAdditions(item,record,message.id)+' magias adicionais preparadas.';
  }else if(action==='golden-powers'){
    const chosen=await configureGoldenPowers(item.actor,record,(rule.quota??repertoireQuota(item.actor,rule.species)).powers,c.goldFx);
    text='Poderes escolhidos: '+chosen+'.';
  }else if(action==='prepare'){
    const picks=await prepareRepertoire(item,rule.species,record,message.id,rule);
    text='Repertório salvo com '+picks.length+' magias.';
  }else if(action==='quota'&&rule.species==='scarlet'){
    text=scarletHeads.map((spells,index)=>'Cabeça '+(index+1)+' · '+spells.map(([name,level])=>name+' '+level).join(', ')).join(' / ')+'.';
  }else if(action==='quota'){
    const quota=rule.quota??repertoireQuota(item.actor,rule.species);
    const rows=Object.entries(quota.counts).map(([level,count])=>'Nível '+level+' · '+count+' magias');
    if(quota.extras)rows.push('Extras · '+quota.extras+' magias perdidas ou ancestrais');
    if(quota.powers)rows.push(quota.powers+' poderes especiais');
    text=rows.join(' / ')+'.';
  }else if(action==='clear'){
    await restoreRepertoire(item.actor);
    text='Repertório preparado removido. A ficha-base está disponível.';
  }else if(action==='appearance'){
    text='Forma adotada: '+await changeAppearance(source,scene,record,sender,rule.settings?.bookSize!==false)+'.';
  }else{
    const prior=source.getFlag(MODULE_ID,formFlag);
    if(!prior)throw Error('A aparência original já está em uso.');
    await source.update({...prior,['flags.'+MODULE_ID+'.-='+formFlag]:null});
    text='Aparência original restaurada.';
  }
  await message.update({[status]:'done',content:'<p>'+esc(text)+'</p>'});
}
