import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const key='amuletProtection',flag='flags.'+MODULE_ID+'.'+key;
const efKey=actor=>actor.type==='NPC'?'ef_npc':'ef';
const efPath=actor=>'system.'+efKey(actor)+'.value';
const pending=new WeakMap(),queued=new WeakMap();
const readTimer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');

function activeAmulet(effect){
  const timer=readTimer(effect);
  if(!timer?.amulet||effect.disabled||effect.isSuppressed||timer.expired)return null;
  const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
  if(Number.isFinite(now)&&now>=timer.endsAt)return null;
  return timer.amulet;
}

export function amuletBalance(actor,amulet) {
  const balance=actor.getFlag(MODULE_ID,key);
  return balance?.id===amulet?.id?balance:null;
}

export async function toggleAmuletAura(actor,effect){
  const amulet=activeAmulet(effect),balance=amuletBalance(actor,amulet);
  if(!actor.isOwner||effect?.parent!==actor||!balance)throw Error('Amuleto indisponível na ficha.');
  await actor.update({[flag]:{...balance,inAura:!balance.inAura}});
}

function amuletGrants(caster,recipient){
  const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const scene of game.scenes)for(const token of scene.tokens){
    if(token.actor)actors.set(token.actor.uuid,token.actor);
  }
  return Array.from(actors.values()).filter(actor=>actor.uuid!==recipient.uuid).flatMap(actor=>
    Array.from(actor.effects).flatMap(effect=>{
      const amulet=activeAmulet(effect);
      return amulet?.casterUuid===caster.uuid&&amuletBalance(actor,amulet)?[{effect,amulet}]:[];
    })).sort((a,b)=>a.amulet.created-b.amulet.created||a.amulet.id.localeCompare(b.amulet.id));
}

export async function resolveAmulet(item,config,target,message,cost,applyMarker,pay){
  const caster=item.actor,recipient=target?.actor;
  if(!recipient||!['Personagem','NPC'].includes(recipient.type)||!cost)throw Error('Marque um doador com EF e confira o Karma.');
  const energy=Number(recipient.system[efKey(recipient)]?.value);
  const donationCost=config.donation??1;
  if(!Number.isFinite(energy)||energy<donationCost)throw Error('O doador precisa fornecer '+donationCost+' EF.');
  const aura=Math.floor(Number(caster.system.atributos?.AUR));
  if(!Number.isFinite(aura)||aura<1)throw Error('É preciso Aura 1 ou maior para manter um amuleto.');
  const oldest=amuletGrants(caster,recipient),replaced=oldest.slice(0,Math.max(0,oldest.length+1-aura));
  const status='flags.'+MODULE_ID+'.castRequest.status';
  const amulet={id:message.id,casterUuid:caster.uuid,max:config.amuletMax,created:Date.now()};
  await message.update({[status]:'running'});
  try{
    const balance={id:amulet.id,remaining:amulet.max,inAura:true};
    const donation={[efPath(recipient)]:energy-donationCost,[flag]:balance};
    if(caster.uuid===recipient.uuid)await pay(caster,cost,donation);
    else {
      await pay(caster,cost);await recipient.update(donation);
    }
    await applyMarker(recipient,item,{...config,useKey:'amuleto-protetor',amulet},target,message.id,message.whisper,{castKarma:cost.spent});
    for(const {effect} of replaced)await effect.update({disabled:true,['flags.'+MODULE_ID+'.spellTimer.expired']:true});
    await message.update({[status]:'done',content:'<p>Amuleto registrado na ficha do doador. A proteção de '+amulet.max+' EF fica ativa enquanto estiver na aura.</p>'});
  }catch(error){
    await message.update({[status]:'interrupted',content:'<p>Ritual interrompido. Confira EF, Karma e os amuletos ativos antes de repetir.</p>'});
    throw error;
  }
}

function eligibleBalance(actor){
  const amulet=actor.effects.map(activeAmulet).find(Boolean);
  const balance=amuletBalance(actor,amulet);
  return balance?.inAura&&balance.remaining>0?balance:null;
}

export function applyAmuletLoss(actor,changes){
  const path=efPath(actor),before=Number(actor.system[efKey(actor)]?.value);
  const after=Number(changes[path]??foundry.utils.getProperty(changes,path));
  if(!Number.isFinite(before)||!Number.isFinite(after)||after>=before)return changes;
  const protection=eligibleBalance(actor);
  if(!protection)return changes;
  const absorbed=Math.min(protection.remaining,before-after);
  if(Object.hasOwn(changes,path))changes[path]=after+absorbed;
  else foundry.utils.setProperty(changes,path,after+absorbed);
  changes[flag]={...protection,remaining:protection.remaining-absorbed};
  return changes;
}

export function applyPendingAmuletLoss(actor,changes){
  const expected=pending.get(actor),path=efPath(actor);
  if(expected===undefined||Number(changes[path]??foundry.utils.getProperty(changes,path))!==expected)return;
  pending.delete(actor);
  applyAmuletLoss(actor,changes);
}

export function wrapAmuletDamage(prototype){
  const original=prototype?._aplicarDano;
  if(typeof original!=='function'||original.tagmarAmulet)return;
  async function damage(data,token){
    if(data.isCura||!['NPC','Personagem'].includes(this.type)||!eligibleBalance(this))return original.call(this,data,token);
    const previous=queued.get(this)??Promise.resolve();
    const next=previous.catch(()=>{}).then(async()=>{
      const eh=Number(this.system[this.type==='NPC'?'eh_npc':'eh']?.value);
      const absorb=Number(this.system.absorcao?.value);
      const armor=data.isCritico&&!(this.system.v_base>0)?0:Math.max(0,absorb||0);
      const loss=(data.isCritico||eh<=0)?Math.max(0,Number(data.valor)-armor):0;
      if(loss>0)pending.set(this,Number(this.system[efKey(this)]?.value)-loss);
      try{return await original.call(this,data,token);}
      finally{pending.delete(this);}
    });
    queued.set(this,next);
    return next;
  }
  damage.tagmarAmulet=true;
  prototype._aplicarDano=damage;
}

