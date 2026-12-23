import {MODULE_ID} from './core.mjs';
const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const kinds=new Map([['mira','aim'],['disparo rapido','rapid'],['ajustar disparo','adjust'],['ricochetear','bounce'],['flechadas multiplas','multiple']]);
kinds.set('direcionamento','direction');
kinds.set('atirar em movimento','movement');
kinds.set('combate com arco','closeBow');
kinds.set('disparo certeiro','precise');
const valid=new Set(kinds.values());
export function registerNames(entries){for(const [name,id] of entries){kinds.set(name,id);valid.add(id)}}
export function techniqueEntries(){return [...kinds]}
export function techniqueKind(item){
  if(item?.type!=='Tecnica_Combate')return;
  const flags=item.flags?.[MODULE_ID];
  const saved=flags?.rangedTechnique?.kind;
  if(valid.has(saved))return saved;
  if(valid.has(flags?.techniqueLink))return flags.techniqueLink;
  for(const text of [item.name,item.flags?.tagmarSync?.sourceName]){
    const key=fold(text).replace(/^tecnicas de combate\s*[-–]\s*/,'');
    const kind=kinds.get(key.replace(/^prender\s*\[[^\]]+\]$/,'prender').replace(/^ataques multiplos\s*\(\d+\)$/,'ataques multiplos'));
    if(kind)return kind;
  }
}
