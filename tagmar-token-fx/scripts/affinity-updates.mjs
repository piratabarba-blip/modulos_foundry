import {MODULE_ID as FX,SYSTEM_IDS} from './core.mjs';
import {validAffinity} from './damage-affinities.mjs';
import {updateHistory} from './update-history.mjs';

const keys=['damageAffinities','affinityBook','affinityNotes'];
const scope=()=>JSON.stringify([game.world.id,game.system.id,game.user.id]);
function gm(){
  if(!game.user?.isGM||!SYSTEM_IDS.has(game.system.id))throw Error('Somente o mestre pode atualizar proteções de Tagmar.');
}
function history(write){
  gm();
  return updateHistory('tagmar-fx-affinity-updates',scope(),write);
}
export const lastUpdate=async()=>(await history()).at(-1);
const equal=(a,b)=>a===b||!!(a&&b&&typeof a==='object'&&typeof b==='object'&&
  Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&
  Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k])));
// getIndex pode prover a chave com valor undefined depois de abrir o documento.
const project=flags=>Object.fromEntries(keys.filter(k=>flags?.[k]!==undefined).map(k=>[k,structuredClone(flags[k])]));
const raw=actor=>actor._source??actor;
const eligible=a=>a?.type==='NPC'&&a.isOwner&&!a.pack&&!a.isToken&&!raw(a).flags?.[FX]?.summon;
const norm=s=>String(s??'').trim().normalize('NFD').replace(/\p{M}/gu,'').replace(/\s+/g,' ').toLowerCase();
const sync=a=>a.flags?.tagmarSync?.syncKey;
const envoy=a=>a.flags?.world?.enviadosTagmar?.chave;
const origin=a=>a._stats?.compendiumSource||a.flags?.core?.sourceId||'';
const identity=a=>[a.name,origin(raw(a)),sync(raw(a))??'',envoy(raw(a))??'',raw(a)._stats?.createdTime??null];
const sane=f=>(f.damageAffinities===undefined||Array.isArray(f.damageAffinities)&&f.damageAffinities.every(validAffinity)&&
  new Set(f.damageAffinities.map(r=>r.type)).size===f.damageAffinities.length)&&
  (f.affinityNotes===undefined||typeof f.affinityNotes==='string')&&
  (f.affinityBook===undefined||Array.isArray(f.affinityBook?.types)&&Array.isArray(f.affinityBook?.refs));
const populated=f=>!!(f.damageAffinities?.length||f.affinityNotes);
const packs={
  tagmar_rpg:['tagmar_rpg.criaturas-t3er','tagmar_rpg.criaturas-e-arquetipos-sem-tecnicas','tagmar_rpg.personagens-xxx'],
  'tagmar3er-oficial':['tagmar3er-oficial.criaturas-t3er',FX+'.enviados']
};

export async function catalogue(){
  gm();
  const sources=[],missing=[];
  const fields=['type','flags.tagmarSync.syncKey','flags.world.enviadosTagmar.chave',...keys.map(k=>'flags.'+FX+'.'+k)];
  for(const key of packs[game.system.id]){
    const pack=game.packs.get(key);
    if(!pack){missing.push(key);continue}
    const index=await pack.getIndex({fields});
    for(const a of index.contents){
      if(a.type!=='NPC')continue;
      const data=project(a.flags?.[FX]);
      sources.push({pack:key,id:a._id,name:a.name,label:pack.metadata.label,sync:sync(a),envoy:envoy(a),
        uuid:'Compendium.'+key+'.Actor.'+a._id,data,available:sane(data)&&populated(data)});
    }
  }
  return {sources,missing};
}
function match(a,sources){
  const data=raw(a),uuid=origin(data);
  const direct=uuid&&sources.find(s=>s.uuid===uuid||'Compendium.'+s.pack+'.'+s.id===uuid);
  if(direct)return {source:direct,reason:'Origem do compêndio',trusted:true};
  const key=envoy(data),syncKey=sync(data);
  const matches=key?sources.filter(s=>s.envoy===key):syncKey?sources.filter(s=>s.sync===syncKey):[];
  if(matches.length===1)return {source:matches[0],reason:key?'Enviado identificado':'Identificador da criatura',trusted:true};
  const options=matches.length?matches:sources.filter(s=>norm(s.name)===norm(a.name));
  if(!options.length)return {reason:'Sem correspondência'};
  if(options.every(s=>equal(s.data,options[0].data)))return {source:options[0],reason:'Conferir pelo nome'};
  return {reason:'Várias versões'};
}
export function scan({sources}){
  gm();
  return game.actors.contents.filter(eligible).map(a=>{
    const before=project(raw(a).flags?.[FX]),matchInfo=match(a,sources);
    return {id:a.id,name:a.name,folder:a.folder?.name??'',identity:identity(a),before,scope:scope(),
      absent:!Object.hasOwn(raw(a).flags??{},FX),...matchInfo,mode:'keep'};
  }).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')||a.id.localeCompare(b.id));
}

// Mesclar preserva cada regra local inteira, inclusive porcentagem e exceções.
function merge(before,data){
  const next=structuredClone(before);
  const have=new Set((before.damageAffinities??[]).map(r=>r.type));
  const add=(data.damageAffinities??[]).filter(r=>!have.has(r.type));
  if(add.length)next.damageAffinities=[...(before.damageAffinities??[]),...add];
  if(!before.affinityNotes&&data.affinityNotes)next.affinityNotes=data.affinityNotes;
  if(!equal(before,next)&&data.affinityBook){
    const old=before.affinityBook;
    next.affinityBook={...data.affinityBook,...old,
      refs:[...new Set([...(old?.refs??[]),...data.affinityBook.refs])],
      types:[...new Set([...(old?.types??[]),...data.affinityBook.types])]};
  }
  return next;
}
export function preview(row){
  const {source,before}=row;
  const custom=Object.keys(before).length>0;
  if(!source)return {status:'unmatched',label:row.reason};
  if(!source.available)return {status:'empty',label:'Sem proteção no compêndio'};
  if(!sane(before))return {status:'blocked',label:'Formato local desconhecido'};
  if(equal(before,source.data))return {status:'current',label:'Em dia'};
  const add=merge(before,source.data);
  const result={status:custom?'custom':row.trusted?'safe':'review',label:custom?'Ajustes na ficha':row.trusted?'Pronta para atualizar':'Conferir origem'};
  if(!equal(before,add))result.merge=add;
  if(custom&&source.data.damageAffinities?.length)result.replace=source.data;
  if(!result.merge&&!result.replace)return {status:'preserved',label:'Ajustes preservados'};
  return result;
}
export function entry(row){
  const target=preview(row)[row.mode];
  if(!['merge','replace'].includes(row.mode)||!target||row.scope!==scope())throw Error('Reveja a seleção de '+row.name+'.');
  const {id,name,before,absent,identity,source,mode}=row;
  return structuredClone({id,name,before,absent,identity,mode,after:target,source});
}

function inspect(e,undo){
  const a=game.actors.get(e.id);
  if(!eligible(a)||!equal(e.identity,identity(a)))return 'conflict';
  const current=project(raw(a).flags?.[FX]);
  if(undo&&equal(current,e.before))return 'restored';
  return equal(current,undo?e.after:e.before)?'ready':'conflict';
}
export function undoPreview(batch){
  gm();
  if(batch.scope!==scope())throw Error('Histórico de outro mundo ou mestre.');
  return batch.entries.map(e=>({...e,status:inspect(e,true)}));
}
function patch(e,undo){
  const {ForcedReplacement,ForcedDeletion}=foundry.data.operators;
  const target=undo?e.before:e.after,from=undo?e.after:e.before;
  const delta={};
  for(const k of keys){
    if(equal(from[k],target[k]))continue;
    delta[k]=Object.hasOwn(target,k)?ForcedReplacement.create(structuredClone(target[k])):new ForcedDeletion();
  }
  const current=raw(game.actors.get(e.id)).flags?.[FX]??{};
  const remove=undo&&e.absent&&!Object.keys(target).length&&Object.keys(current).every(k=>keys.includes(k));
  return {_id:e.id,flags:{[FX]:remove?new ForcedDeletion():delta}};
}
let busy=false;
export async function run(rows,undoId=null,progress=()=>{}){
  gm();
  if(busy)throw Error('Já há um lote em andamento.');
  busy=true;
  try{
    const undo=!!undoId;
    let batch;
    if(undo){
      batch=await lastUpdate();
      if(batch?.id!==undoId||batch.scope!==scope())throw Error('Histórico alterado. Reabra a ferramenta.');
    }else{
      const entries=rows.map(entry);
      if(!entries.length||new Set(entries.map(e=>e.id)).size!==entries.length)throw Error('Confira a seleção das fichas.');
      const fresh=await catalogue();
      const sources=new Map(fresh.sources.map(s=>[s.uuid,s]));
      for(const e of entries){
        if(!equal(sources.get(e.source.uuid),e.source)||inspect(e,false)!=='ready')throw Error(e.name+' mudou. Recarregue a prévia.');
        patch(e,false);
      }
      batch={scope:scope(),time:Date.now(),id:foundry.utils.randomID(),entries};
      await history(list=>{list.push(batch);if(list.length>5)list.shift()});
    }
    const errors=[];
    let count=0,restored=0,skipped=0;
    for(let i=0;i<batch.entries.length;i+=20){
      gm();
      if(scope()!==batch.scope)throw Error('Mundo ou mestre alterado.');
      const ready=[];
      for(const e of batch.entries.slice(i,i+20)){
        const status=inspect(e,undo);
        if(status==='ready')ready.push(e);
        else if(status==='restored')restored++;
        else {skipped++;errors.push(e.name+' mudou ou ficou indisponível. Ficha preservada.')}
      }
      if(!ready.length)continue;
      try{await Actor.updateDocuments(ready.map(e=>patch(e,undo)))}
      catch(err){console.warn('Tagmar FX | Atualização de proteções',err)}
      for(const e of ready){
        if(inspect(e,true)===(undo?'restored':'ready'))count++;
        else errors.push(e.name+' não pôde ser confirmada.');
      }
      progress(Math.min(i+20,batch.entries.length),batch.entries.length);
    }
    // Conflitos indicados na confirmação ficam preservados. Erros de gravação admitem nova tentativa.
    if(undo&&errors.length===skipped)await history(list=>{if(list.at(-1)?.id===batch.id)list.pop()});
    return {count,restored,errors};
  }finally{busy=false}
}
