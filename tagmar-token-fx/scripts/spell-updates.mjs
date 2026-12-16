import {MODULE_ID as FX, SYSTEM_IDS} from './core.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {fireballTiers} from './fireball-rule.mjs';
import {reviewedTiers} from './reviewed-spells.mjs';
import {fieldTiers} from './field-spell-rules.mjs';

const ruleKeys = ['cast','customSpellRule','spellFamily','spellStartLevel','curseEdits','curseTemplate',
  'fireballSettings','damageDraft','damageCatalogueEdits','defenseLevels','resistanceEdits','abilityGrants',
  'healingEdits','healingTemplate','enchantmentLevels','objectEdits','blessingBase','fieldTemplate',
  'dimensionSettings','phaseSettings','airSettings','transitSettings','compendiumPreset'];
const visuals = ['jb2aFx','visualFx','visualDraft'];
const fields = ['efeito','descricao','alcance','duracao','evocacao'];
const sourceKeys = ['sourceName','sourceUrl','sourceHash','edition'];
const fxPath = 'flags.'+FX+'.';
const section = (keys,prefix)=>keys.map(k=>prefix+k);
const rules=section(ruleKeys,fxPath);
const full=[...rules,...section(visuals,fxPath),...section(fields,'system.'),...section(sourceKeys,'flags.tagmarSync.')];
const get=(obj,path)=>path.split('.').reduce((v,k)=>v?.[k],obj);
const nameKey=s=>s.trim().normalize('NFC').replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
const fingerprint=doc=>spellFingerprint(doc.system.efeito?.trim()||doc.system.descricao);
const equal=(a,b)=>a===b || !!(a&&b&&typeof a==='object'&&typeof b==='object'&&
  Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&
  Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k])));
function project(doc,keys){
  const data={};
  for(const path of keys){
    const v=get(doc,path);
    if(v!==undefined)data[path]=structuredClone(v);
  }
  return data;
}
function spell(raw,actor){
  return {...raw,actor,getFlag(ns,k){return this.flags?.[ns]?.[k]}};
}
function levels(item){
  try{return fireballTiers(item)??reviewedTiers(item)??fieldTiers(item)??null}
  catch{return null}
}
function checkGM(){
  if(!game.user?.isGM||!SYSTEM_IDS.has(game.system.id))throw Error('Somente o mestre pode atualizar magias de Tagmar.');
}
function allowed(actor){
  return actor && !actor.pack && !actor.isToken && actor.isOwner && ['Personagem','NPC'].includes(actor.type)
    && !actor.getFlag(FX,'summon');
}
const scope=()=>JSON.stringify([game.world.id,game.system.id,game.user.id]);
const rawItem=item=>item.toObject();
function protectedSpell(raw){
  const f=raw.flags?.[FX]??{};
  return !!(f.copiedSpell||f.animatedSpell||f.storedSpellOwner||f.editorDamageTest||f.storedSpellBusy);
}
export async function loadCatalogue(){
  checkGM();
  const byName=new Map();
  for(const id of ['criando-fichas-t3er','terras-selvagens-t3er']){
    const pack=game.packs.get(game.system.id+'.'+id);
    if(!pack)continue;
    const docs=await pack.getDocuments({type:'Magia'});
    for(const doc of docs){
      if(doc.type!=='Magia')continue;
      const raw=rawItem(doc),key=nameKey(raw.name);
      const list=byName.get(key)??[],stamp=fingerprint(raw);
      const sync=raw.flags?.tagmarSync;
      const label=(id.startsWith('terras')?'Terras Selvagens':'Criação de Fichas')+' · '+(sync?.acquisitionSourcePage||sync?.acquisitionList?.split('/').at(-1)?.trim()||raw.name);
      // Collapse identical copies from class lists. Cost and acquisition belong to the character.
      const values=project(raw,full.filter(k=>!k.startsWith('flags.tagmarSync.')));
      const same=list.find(x=>equal(x.values,values));
      if(same){same.ids.push(doc.uuid);continue}
      list.push({raw,values,stamp,label,ids:[doc.uuid]});byName.set(key,list);
    }
  }
  if(!byName.size)throw Error('Os compêndios de magias da edição sincronizada não estão disponíveis.');
  return byName;
}
export function scan(catalogue,actorId='players'){
  checkGM();
  const rows=[];
  for(const actor of game.actors.contents){
    if(!allowed(actor)||(actorId==='players'?actor.type!=='Personagem':actorId!=='all'&&actor.id!==actorId))continue;
    const spells=actor.items.filter(x=>x.type==='Magia'),counts=new Map();
    for(const item of spells){const k=nameKey(item.name);counts.set(k,(counts.get(k)||0)+1)}
    for(const item of spells){
      const raw=rawItem(item),key=nameKey(raw.name),stamp=fingerprint(raw),local=raw.flags?.[FX]??{};
      const options=catalogue.get(key)??[];
      const matching=options.filter(o=>o.stamp===stamp);
      const source=raw._stats?.compendiumSource;
      const identical=matching.filter(o=>o.raw.system.efeito===raw.system.efeito);
      const chosen=matching.find(o=>o.ids.includes(source))??(identical.length===1?identical[0]:matching.length===1?matching[0]:options.length===1?options[0]:null);
      const customized=ruleKeys.some(k=>k!=='compendiumPreset'&&local[k]!=null);
      const row={actorId:actor.id,actorName:actor.name,id:item.id,name:item.name,raw,stamp,options,
        source:options.indexOf(chosen),duplicate:counts.get(key)>1,customized,mode:'keep',
        blocked:protectedSpell(raw),current:levels(item),scope:scope()};
      rows.push(row);
    }
  }
  return rows.sort((a,b)=>a.actorName.localeCompare(b.actorName,'pt-BR')||a.name.localeCompare(b.name,'pt-BR'));
}
export function preview(row,mode){
  const source=row.options[row.source];
  if(row.blocked||!source||!['auto','full'].includes(mode))return null;
  if(mode==='auto'&&source.stamp!==row.stamp)return null;
  const keys=mode==='auto'?rules:full;
  const before=project(row.raw,keys),after=project(source.raw,keys);
  // Preserve private notes when the catalogue has no separate description.
  if(mode==='full'&&!source.raw.system.descricao&&before['system.descricao'])after['system.descricao']=before['system.descricao'];
  const paths=keys.filter(k=>!equal(before[k],after[k]));
  if(!paths.length)return null;
  const copy=structuredClone(row.raw);
  for(const path of paths){
    const parts=path.split('.'),last=parts.pop();
    const parent=parts.reduce((o,k)=>o[k]??={},copy);
    if(Object.hasOwn(after,path))parent[last]=after[path];else delete parent[last];
  }
  const available=levels(spell(copy,game.actors.get(row.actorId)));
  if(available===null)return null;
  return {actorId:row.actorId,id:row.id,name:row.name,actorName:row.actorName,level:row.raw.system.nivel,
    paths,available,mode,absent:[FX,'tagmarSync'].filter(k=>!Object.hasOwn(row.raw.flags??{},k)),
    before:project(row.raw,full),after:project(copy,full)};
}

// Replace individual configuration fields with the native Foundry V14 operators.
function patch(entry,undo){
  const {ForcedDeletion,ForcedReplacement}=foundry.data.operators; const to=undo?entry.before:entry.after;
  const change={_id:entry.id};
  for(const path of entry.paths){
    if(!full.includes(path))throw Error('Campo fora da atualização de magias.');
    const parts=path.split('.'),last=parts.pop();
    const parent=parts.reduce((o,k)=>o[k]??={},change);
    parent[last]=Object.hasOwn(to,path)?ForcedReplacement.create(structuredClone(to[path])):new ForcedDeletion();
  }
  if(undo&&change.flags){
    const current=game.actors.get(entry.actorId).items.get(entry.id).toObject().flags;
    for(const k of [FX,'tagmarSync']){
      if(!entry.absent?.includes(k)||!change.flags[k])continue;
      const keys=Object.keys(current?.[k]??{});
      if(keys.every(key=>entry.paths.includes('flags.'+k+'.'+key)))change.flags[k]=new ForcedDeletion();
    }
  }
  return change;
}

// One private, durable transaction log per GM, world and browser. No player settings are written.
async function journal(write){
  checkGM();
  const key=scope();
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('tagmar-fx-spell-updates',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('batches');
    open.onerror=()=>reject(Error('Não foi possível abrir o histórico de segurança neste navegador.'));
    open.onsuccess=()=>{
      const db=open.result,tx=db.transaction('batches',write?'readwrite':'readonly'),store=tx.objectStore('batches');
      const req=store.get(key);let value,error;
      req.onsuccess=()=>{
        try{
          const list=req.result??[];
          if(write){write(list);store.put(list,key)}
          value=list;
        }catch(e){error=e;tx.abort()}
      };
      tx.oncomplete=()=>{db.close();resolve(value)};
      tx.onabort=()=>{db.close();reject(error??Error('Não foi possível guardar o histórico. Confira o espaço do navegador.'))};
    };
  });
}
export async function lastBatch(){return (await journal()).at(-1)}
function inspect(entry,undo){
  const actor=game.actors.get(entry.actorId),item=actor?.items.get(entry.id);
  if(!allowed(actor)||item?.type!=='Magia'||item.name!==entry.name)return 'conflict';
  const raw=rawItem(item);
  if(protectedSpell(raw))return 'conflict';
  const current=project(raw,full);
  if(undo&&equal(current,entry.before))return 'restored';
  if(!undo&&raw.system.nivel!==entry.level)return 'conflict';
  return equal(current,undo?entry.after:entry.before)?'ready':'conflict';
}
export function undoPreview(batch){
  checkGM();
  if(batch.scope!==scope())throw Error('Histórico de outro mundo.');
  return batch.entries.map(entry=>({...entry,status:inspect(entry,true)}));
}
let busy=false;
export async function runBatch(rows,undoId=null){
  checkGM();
  if(busy)throw Error('Já há uma atualização em andamento.');
  busy=true;
  try{
    let batch;
    if(undoId){
      batch=await lastBatch();
      if(batch?.id!==undoId||batch.scope!==scope())throw Error('O histórico mudou. Reabra a ferramenta.');
    }else{
      const selected=rows.filter(r=>r.mode!=='keep');
      if(!selected.length)throw Error('Selecione pelo menos uma magia.');
      const entries=selected.map(r=>{
        const e=preview(r,r.mode);
        if(r.scope!==scope()||!e||inspect(e,false)!=='ready')throw Error(r.name+' mudou. Recarregue a prévia antes de aplicar.');
        patch(e,false);return e;
      });
      batch={scope:scope(),id:foundry.utils.randomID(),time:Date.now(),entries};
      await journal(list=>{list.push(batch);if(list.length>5)list.shift()});
    }
    const errors=[],groups=new Map();
    let count=0,restored=0;
    for(const e of batch.entries){if(!groups.has(e.actorId))groups.set(e.actorId,[]);groups.get(e.actorId).push(e)}
    for(const [id,group] of groups){
      checkGM();
      if(batch.scope!==scope())throw Error('Mundo ou mestre alterado.');
      const ready=[];
      for(const e of group){
        const status=inspect(e,!!undoId);
        if(status==='ready')ready.push(e);
        else if(status==='restored')restored++;
        else errors.push(e.actorName+' · '+e.name+' mudou ou está indisponível.');
      }
      if(!ready.length)continue;
      try{
        await game.actors.get(id).updateEmbeddedDocuments('Item',ready.map(e=>patch(e,!!undoId)));
      }catch(error){console.warn('Tagmar FX | Atualização de magias',error)}
      for(const e of ready){
        const state=inspect(e,true);
        if(state===(undoId?'restored':'ready'))count++;
        else errors.push(e.actorName+' · '+e.name+' não pôde ser confirmado.');
      }
    }
    if(undoId&&!errors.length)await journal(list=>{if(list.at(-1)?.id===undoId)list.pop()});
    return {count,restored,errors};
  }finally{busy=false}
}
