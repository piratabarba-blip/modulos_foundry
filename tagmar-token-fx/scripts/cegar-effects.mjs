import {techniqueKind} from './technique-identity.mjs';
import {training,environmentDefaults} from './environment-profiles.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase('pt-BR');

function findSceneSubject(scene,subject){
  const name=normalize(subject);
  return scene.tokens.filter(token=>token.actor&&normalize(token.name)===name);
}

export function prepareBlindness(profile,record,scene,viewer){
  if(profile.kind==='person'){
    const people=findSceneSubject(scene,record?.subject);
    if(profile.edited&&(people.length!==1||people[0].hidden&&!viewer.isGM))return profile;
    if(people.length!==1||people[0].hidden&&!viewer.isGM)throw Error('Informe o nome exato e único da pessoa na cena.');
    return {...profile,subjectUuid:people[0].actor.uuid};
  }
  if(profile.kind==='object'){
    const [holderName,weaponName,...extra]=String(record?.subject??'').split('/').map(value=>value.trim());
    if(!weaponName||extra.length)return profile;
    const holders=findSceneSubject(scene,holderName);
    const weapons=holders[0]?.actor.items.filter(item=>item.type==='Combate'&&normalize(item.name)===normalize(weaponName))??[];
    if(profile.edited&&(holders.length!==1||weapons.length!==1||holders[0].hidden&&!viewer.isGM))return profile;
    if(holders.length!==1||weapons.length!==1||holders[0].hidden&&!viewer.isGM)
      throw Error('Para vincular uma arma, use Nome do portador / Nome da arma, com ambos únicos na cena.');
    return {...profile,subjectUuid:weapons[0].uuid};
  }
  return profile;
}

function profiles(actor){
  return Array.from(actor?.effects??[]).flatMap(effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer');
    if(!state?.blindness||effect.disabled||effect.isSuppressed||state.expired)return [];
    const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
    return !Number.isFinite(now)||now<state.endsAt?[state.blindness]:[];
  });
}

export function blindnessAttackColumn(item,target){
  const actor=item.actor;
  const victim=target?.actor??target;
  const blindFighting=actor?.items.find(technique=>technique.type==='Tecnica_Combate'&&
    techniqueKind(technique)==='blindFight'&&Number(technique.system.nivel)>0);
  const fx=blindFighting?.flags?.[MODULE_ID]?.rangedTechnique;
  const row=fx?.levels?.filter(r=>r.level<=blindFighting.system.nivel).sort((a,b)=>b.level-a.level)[0]??environmentDefaults('blindFight')[0];
  const reduction=blindFighting&&fx?.enabled!==false?training(row,blindFighting.system.fa??blindFighting.system.total):0;
  const penalties=profiles(actor).map(rule=>{
    if(rule.kind==='person'&&rule.subjectUuid!==victim?.uuid)return 0;
    const penalty=rule.penalty??(rule.kind==='person'?10:0);
    return penalty-(rule.training===false?0:reduction);
  });
  const bonus=Math.max(0,...profiles(victim).map(rule=>rule.kind==='object'&&rule.subjectUuid===item.uuid?(rule.bonus??10):0));
  return bonus-Math.max(0,...penalties);
}

