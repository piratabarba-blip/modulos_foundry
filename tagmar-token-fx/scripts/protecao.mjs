import {serenityWard} from './serenidade.mjs';
import {horseFearWard,isFireDragon} from './poderes-criaturas.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {beastWard} from './feras-effects.mjs';
import {necropotencyWard} from './necropotency-effects.mjs';

const byKind={
  mental:new Set(['alucinação','amizade','ato falho','boato','canção da discórdia','contatos mentais','manipular confiança','covardia','domínio mental','medo','onda psíquica','ordens','sugestão','terror']),
  blood:new Set(['aprisionar','aprisionamento','paralisia','petrificação','prisão das sombras','prisão mística'])
};
const wardNames={mental:'Proteção Mental',blood:'Proteção de sangue'};
const key=name=>String(name??'').replace(/\s+\(E\)$/i,'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');

function active(effect){
  const timer=effect.getFlag(MODULE_ID,'spellTimer');
  if(!timer||effect.disabled||effect.isSuppressed||timer.expired||timer.endedByRM)return null;
  const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(timer.endsAt)&&(!Number.isFinite(now)||now>=timer.endsAt)?null:timer;
}

const curses=new Set(['azar','pesadelo','maldições','maldição de sangue','maldição da justiça','poção da maldição']);
const fears=new Set(['medo','covardia','terror','canção do medo','marca de guerra','horror','aura ameaçadora','rugido intimidador']);
export function missionDamage(item){
  if(item.type!=='Combate'||item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return 0;
  return Array.from(item.actor?.effects??[]).reduce((sum,e)=>sum+(active(e)?.mission?.damage??0),0);
}

export function ritualPaint(actor,kind='steel'){
  const effect=actor?.effects?.find(e=>active(e)?.paint?.[kind]);
  return effect?active(effect).paint:null;
}
export function negationWard(actor){
  return actor?.effects?.find(e=>active(e)?.negation);
}
export function markedWard(actor){
  return actor?.effects?.find(e=>active(e)?.antiMark);
}
export function markReduction(actor,item,c,element){
  if(c.healing||c.nonmagicalPower||c.karmaDamage||c.spiritDrain||c.objectDamage)return 0;
  if(item.type!=='Magia'&&element!=='magicWeapon'&&!c.spellAttack)return 0;
  return markedWard(actor)?.getFlag(MODULE_ID,'spellTimer')?.antiMark?.reduction??0;
}
export function spellWard(actor,item,configuration){
  const spell=key(item.name).replace(/\s*\(cr\)$/,'');
  if(actor.effects.some(e=>{
    const m=active(e)?.mission;
    return m&&(m.fear&&item.type==='Magia'&&(fears.has(spell)||configuration.terror||configuration.necroTerror)||
      m.curse&&(curses.has(spell)||configuration.bloodCurse||configuration.badLuck)||
      m.disease&&(configuration.disease||configuration.affliction?.disease||/^doenças?$/.test(spell)));
  }))return 'Obstinação';
  const steel=ritualPaint(actor);
  if(steel){
    if(steel.pain&&['dor','dor intensa','dor agonizante'].includes(spell))return 'Marca de Aço';
    const fear=fears.has(spell)||configuration.terror||configuration.necroTerror;
    const mind=byKind.mental.has(spell)||configuration.mental?.kind==='love';
    if(Number.isFinite(configuration.fa)&&configuration.fa<=steel.total&&
      (steel.guard==='mind'&&(mind||fear)||steel.guard==='fear'&&fear))return 'Marca de Aço';
  }
  const mark=markedWard(actor)?.getFlag(MODULE_ID,'spellTimer')?.antiMark;
  if(mark&&(mark.mind==='all'||mark.mind==='spells'&&item.type==='Magia'&&!configuration.nonmagicalPower)
    &&(byKind.mental.has(spell)||fears.has(spell)||configuration.terror||configuration.necroTerror||configuration.mental?.kind==='love')){
    const total=Number(item.system?.nivel??configuration.powerLevel)+(Number(item.system?.total?.valorKarma)||0)+(Number(item.actor?.system.atributos?.AUR)||0);
    if(total<mark.total||mark.equal&&total===mark.total)return 'Marca Antimagia';
  }
  if(serenityWard(actor,item,configuration))return 'Serenidade';
  if(horseFearWard(actor,item,configuration))return 'Corcel Demoníaco imune ao medo';
  if(['fire','heat'].includes(configuration.damageElement)&&isFireDragon(actor,configuration.damageElement,configuration.damageTraits?.includes('divineFire')||false))return 'Imunidade natural do Dragão do Fogo';
  if(beastWard(actor,item,configuration))return 'natureza da Fera conjurada';
  if(necropotencyWard(actor,item,configuration))return 'Necropotência';
  const tier=configuration.reviewedLevel;
  if(item.type!=='Magia'||configuration.nonmagicalPower||!Number.isInteger(tier))return null;
  const name=key(item.name);
  for(const effect of actor.effects){
    const ward=active(effect)?.spellWard;
    if(ward&&tier<=ward.level&&byKind[ward.kind]?.has(name))return wardNames[ward.kind];
  }
  return null;
}

export function checkBlessingTargets(targets){
  if(!targets.length)throw Error('Marque pelo menos um companheiro do sacerdote.');
  const duplicate=targets.find(token=>token.actor.effects.some(effect=>active(effect)?.useKey==='bencao-sacerdotal'));
  if(duplicate)throw Error(duplicate.name+' já tem Bênção ativa. Escolha outro companheiro.');
}
