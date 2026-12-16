import {MODULE_ID} from './core.mjs';
import {SPELL_UNITS} from './cast-rules.mjs';
import {calendarNow} from './timers.mjs';
import {invisibilityChange} from './invisibility.mjs';

const flag='flags.'+MODULE_ID+'.spellTimer';
const timer=e=>e.getFlag(MODULE_ID,'spellTimer');
const clock=t=>t.clock==='world'?game.time.worldTime:calendarNow(game);
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();

function usable(effect,mode){
  const state=timer(effect);
  if(!state||state.nonDispellable||state.nonmagicalPower||typeof state.source!=='string'||effect.disabled||state.expired)return false;
  const now=clock(state);
  if(Number.isFinite(state.endsAt)&&(!Number.isFinite(now)||state.endsAt<=now))return false;
  if(state.sensoryLink||state.memoryStunOf||state.dailyResistance||state.affliction?.infection||state.animalBond?.permanent||state.recurringRM?.areaId||
     state.hunterScar||state.trackMark?.kind==='hunter'||state.karmaSphere||state.condition?.includes('Até recuperar toda'))return false;
  if(mode!=='break'&&(!Number.isFinite(state.endsAt)||state.affliction||state.combatSpellLimit||state.totalUses===1||
                     state.transformationId||state.visualId||state.naturalTrap))return false;
  return true;
}

export function enchantmentOptions(item,mode){
  const selected=[...game.user.targets];
  const tokens=selected.length?selected:canvas.tokens.controlled.filter(t=>t.actor?.uuid===item.actor.uuid);
  return tokens.flatMap(token=>{
    if(!token.actor||token.document.hidden&&!game.user.isGM)return [];
    return token.actor.effects.filter(e=>usable(e,mode)).map(e=>({
      value:token.id+':'+e.id,label:token.name+' · '+e.name
    }));
  });
}

function effectLevel(effect,state,original){
  const explicit=state.effectLevel??state.reviewedTier;
  if(Number.isSafeInteger(explicit)&&explicit>0)return explicit;
  const name=effect.name.normalize('NFC'),source=original.name.normalize('NFC');
  return name.startsWith(source+' ')?Number(name.slice(source.length+1).match(/^([0-9]+)\b/)?.[1]):NaN;
}

function knownLevel(actor,name){
  return Math.max(0,...actor.items.filter(i=>i.type==='Magia'&&fold(i.name)===fold(name)).map(i=>Number(i.system.nivel)||0));
}

export async function prepareEnchantment(item,c,scene,ids,pick,native){
  if(!c.enchantment)return null;
  const [tokenId,effectId,extra]=String(pick??'').split(':');
  if(extra!==undefined||!tokenId||!effectId||!ids.includes(tokenId))
    throw Error('Selecione um encanto ativo no token marcado.');
  const actor=scene.tokens.get(tokenId)?.actor,effect=actor?.effects.get(effectId);
  if(!effect||!usable(effect,c.enchantment))throw Error('O encanto mudou ou precisa ser resolvido pelo mestre.');
  const state=timer(effect),original=await fromUuid(state.source);
  if(original?.type!=='Magia'||!original.actor)throw Error('A magia que originou este efeito já não está disponível na ficha.');
  const own=original.actor.uuid===item.actor.uuid;
  const limits=native.spellKarmaLimits(item);
  let cost=null,edit=null;
  if(c.enchantment==='break'){
    const level=effectLevel(effect,state,original);
    if(!Number.isSafeInteger(level)||level>(c.breakLevel??c.reviewedLevel))throw Error('O nível de Quebra de Encantos é insuficiente ou o nível original não está registrado.');
    if(!own){
      const known=knownLevel(item.actor,original.name);
      const permanent=state.madePermanent||/permanente|até quebra de encantos/i.test(state.condition??'');
      if(permanent&&known<level)throw Error('Para quebrar este encanto permanente é preciso conhecê-lo no mesmo nível.');
      const extra=known>0?0:state.castKarma;
      if(!Number.isSafeInteger(extra)||extra<0)throw Error('O Karma original não está registrado. Resolva essa cobrança na mesa.');
      const total=c.reviewedLevel+extra;
      if(c.reviewedLevel>limits.stage||total>limits.available)throw Error('Karma insuficiente para Quebra de Encantos e o custo do encanto original.');
      cost={...limits,spent:total};
    }
  }else{
    if(!own&&c.enchantment==='permanence')throw Error('Permanência só altera encantos do próprio evocador.');
    const sameCast=c.concurrentEnchant===true;
    if(sameCast&&state.castWorldTime!==game.time.worldTime)
      throw Error('Use a modalidade conjunta no mesmo instante da evocação original.');
    if(c.enchantment==='permanence'&&!sameCast&&!state.scenePoint)
      throw Error('Permanência posterior exige um encanto sobre local ou objeto sem Aura. Para apoio, use a modalidade conjunta.');
    const now=clock(state),remaining=state.endsAt-now,initial=Number(effect.duration.seconds);
    if(!Number.isFinite(remaining)||!Number.isFinite(initial)||initial<=0)
      throw Error('A duração registrada não pode ser ampliada.');
    const usesValue=Object.hasOwn(effect._source.duration,'value');
    if(c.makePermanent)edit={duration:usesValue?{value:null,expiry:null,expired:false}:{seconds:null,rounds:null,turns:null},
      [flag+'.endsAt']:null,[flag+'.condition']:'Permanente',[flag+'.madePermanent']:true};
    else {
      const unit=SPELL_UNITS[state.originalUnit];
      if(c.enchantFactor===1.5&&!unit)throw Error('A unidade original não está registrada; o mestre resolve o arredondamento.');
      const additional=c.enchantExtraRounds?c.enchantExtraRounds*15:
        c.enchantFactor===1.5?Math.ceil(initial/(2*unit))*unit:initial*(c.enchantFactor-1);
      const duration=usesValue
        ? {start:{...effect._source.start,time:game.time.worldTime},duration:{value:remaining+additional,units:'seconds',expired:false}}
        : {'duration.startTime':game.time.worldTime,'duration.seconds':remaining+additional};
      edit={...duration,[flag+'.endsAt']:state.endsAt+additional};
    }
  }
  return {effect,cost,edit};
}

export async function applyEnchantment(action,pay){
  const {effect,cost,edit}=action, name=effect.name;
  if(cost)await pay(cost);
  if(edit)await effect.update(edit);
  else await effect.update({disabled:true,...invisibilityChange(effect,false),[flag+'.expired']:true});
  return name;
}
