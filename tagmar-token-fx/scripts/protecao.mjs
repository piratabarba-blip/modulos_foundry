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

export function spellWard(actor,item,configuration){
  if(serenityWard(actor,item,configuration))return 'Serenidade';
  if(horseFearWard(actor,item,configuration))return 'Corcel Demoníaco imune ao medo';
  if(['fire','heat'].includes(configuration.damageElement)&&isFireDragon(actor))return 'Dragão do Fogo imune ao fogo e ao calor';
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
