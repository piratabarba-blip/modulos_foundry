import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const flag='flags.'+MODULE_ID+'.spellTimer';
const esc=value=>foundry.utils.escapeHTML(String(value));
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const clock=state=>state?.clock==='world'?game.time.worldTime:calendarNow(game)??game.time.worldTime;
const day=()=>Math.floor((calendarNow(game)??game.time.worldTime)/86400);
const energy=(actor,type)=>actor.type==='NPC'?type+'_npc':type;
const value=(actor,type)=>Number(actor.system[energy(actor,type)]?.value);

function find(actor,key,match=()=>true){
  return actor?.effects.find(effect=>{
    const state=timer(effect);
    return state?.[key]&&!effect.disabled&&!effect.isSuppressed&&!state.expired&&
      (!Number.isFinite(state.endsAt)||clock(state)<state.endsAt)&&match(state[key]);
  });
}

const physicalWeapon=item=>item.type==='Combate'&&item.system.tipo&&item.system.tipo!=='MAG'&&
  !item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode;

export function hunterPrepared(item){
  if(!physicalWeapon(item))return null;
  return find(item.actor,'hunterReady',ready=>ready.weaponId===item.id);
}

export function preparedWeapon(actor,name){
  const matches=actor.items.filter(item=>physicalWeapon(item)&&
    item.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR')===name.trim().normalize('NFC').toLocaleLowerCase('pt-BR'));
  if(matches.length!==1)throw Error('Informe o nome exato de uma única arma da aba Combate.');
  return matches[0];
}

function distance(source,target){
  if(!source||source.parent?.id!==target?.parent?.id)return Infinity;
  const scene=source.parent,from=center(source),to=center(target);
  if(!from||!to||!scene.grid.size||!scene.grid.distance)return Infinity;
  return Math.hypot((from.x-to.x)*scene.grid.distance/scene.grid.size,
    (from.y-to.y)*scene.grid.distance/scene.grid.size,(source.elevation??0)-(target.elevation??0));
}

export function hunterAttackBonus(item,target,scene){
  if(!physicalWeapon(item)||!target||!scene)return 0;
  const effect=find(target,'hunterScar',scar=>scar.caster===item.actor.uuid);
  if(!effect)return 0;
  const scar=timer(effect).hunterScar;
  return scar.column;
}

export function hunterHit(effect,target,previousEF,previousEH,result){
  return Boolean(effect&&target&&result&&!result.critical&&
    (value(target,'ef')<previousEF||result.percent>=100&&value(target,'eh')<previousEH));
}

export async function spendHunterShot({weapon,token,source,effect,message,applyMarker}){
  const current=hunterPrepared(weapon),ready=timer(effect)?.hunterReady;
  if(!ready||current?.id!==effect.id)return '';
  const victim=token.actor;
  if(!victim||victim.uuid===weapon.actor.uuid||value(victim,'ef')<=-16)return '';
  await effect.update({disabled:true,[flag+'.expired']:true});
  if(find(victim,'hunterScar'))return 'A vítima já possui uma cicatriz da Marca do Caçador.';
  const save=await spellResistance(victim,ready.force,'Magía',{whisper:message.whisper,card:message});
  if(typeof save?.success!=='boolean')throw Error('A RM da cicatriz não retornou resultado.');
  if(save.success)return 'A vítima resistiu à cicatriz.';
  const item=await fromUuid(ready.spell);
  if(!item||item.actor?.uuid!==weapon.actor.uuid)throw Error('A magia que preparou a arma não foi encontrada.');
  const scar={...ready,caster:weapon.actor.uuid,lastSuccess:null};
  await applyMarker(victim,item,{effectName:'Marca do Caçador · cicatriz',useKey:'hunter-scar',
    effectCondition:'Até cura mágica de nível superior',effectNote:'Cicatriz aplicada pelo caçador.',hunterScar:scar},token,message.id,message.whisper);
  const trackMark={kind:'hunter',sceneId:source.parent.id,sourceId:source.id,targetId:token.id,targetUuid:victim.uuid,
    range:ready.range,detail:'meters',direction:'exact'};
  await applyMarker(weapon.actor,item,{effectName:'Marca do Caçador · '+token.name,useKey:'hunter-tracking-'+victim.uuid,
    effectCondition:'Enquanto a cicatriz existir',effectNote:'A localização se limita ao alcance do nível da cicatriz.',trackMark},
    source.object,message.id,message.whisper);
  return 'Cicatriz da Marca do Caçador formada.';
}

export function hunterActivation(item,source,target,level,rule){
  const mark=find(target?.actor,'hunterScar',scar=>scar.caster===item.actor.uuid);
  if(!mark)throw Error('Marque uma criatura que tenha a sua cicatriz.');
  const scar=timer(mark).hunterScar;
  if(level>scar.level)throw Error('O nível escolhido excede o da cicatriz.');
  if(rule.dailyLimit!==false&&scar.lastSuccess===day())throw Error('A cicatriz já foi ativada com sucesso hoje.');
  if(rule.range!==null&&distance(source,target.document)>rule.range)throw Error('A cicatriz está fora do alcance deste nível.');
  return mark;
}

async function loseEF(actor,amount){
  const key=energy(actor,'ef'),before=value(actor,'ef');
  if(!Number.isFinite(before))throw Error('Confira a EF da vítima.');
  await actor.update({['system.'+key+'.value']:before-amount});
}

export async function activateHunter({item,target,mark,profile,force,level,message,applyMarker}){
  const actor=target.actor,answer=await spellResistance(actor,force,'Magía',{whisper:message.whisper,card:message});
  if(typeof answer?.success!=='boolean')throw Error('A RM da cicatriz não retornou resultado.');
  if(answer.success)return 'A vítima resistiu à reativação.';
  await mark.update({[flag+'.hunterScar.lastSuccess']:day()});
  if(profile.immediate)await loseEF(actor,profile.immediate);
  let note='Cicatriz reativada.';
  if(game.modules.get(MODULE_ID)?.api?.rangedTechniques?.painImmune?.(actor))return note+' Fúria · imune à dor.';
  if(profile.initialRF??level===11){
    const pain=await actor._rollResistencia(force,'Física',{whisper:message.whisper});
    if(typeof pain?.success!=='boolean')throw Error('A RF inicial da cicatriz não retornou resultado.');
    if(!pain.success)note+=' A vítima grita de dor.';
  }
  await applyMarker(actor,item,{effectName:'Marca do Caçador · dor',reviewedLevel:level,useKey:'hunter-pain',
    duration:profile.hours,unit:'hours',combatModifier:(profile.combatPain??level!==11)?-profile.penalty:0,skillModifier:-profile.penalty,
    effectNote:note,hunterPain:{...profile,level,force,whisper:[...message.whisper]}},target,message.id,message.whisper);
  return note;
}

export async function advanceHunterPain(actor,effect,state,now){
  const pain=state.hunterPain;
  if(!pain||effect.disabled||state.expired||!Number.isFinite(now)||value(actor,'ef')<=-16||!(pain.painCount??(pain.level>=16)))return;
  const seconds=(pain.painInterval??(pain.level===16?1:2))*3600,cap=pain.painCount??(pain.level===16?3:12);
  const due=Math.min(cap,Math.floor((Math.min(state.endsAt??now,now)-pain.start)/seconds));
  for(let step=pain.done+1;step<=due;step++){
    if(value(actor,'ef')<=-16)break;
    if(step%(pain.painEvery??(pain.level===16?1:2))===0)await loseEF(actor,pain.painDamage??(pain.level===16?3:4));
    let statuses=[...effect.statuses];
    if((pain.painRF??pain.level===20)&&value(actor,'ef')>-16){
      const answer=await actor._rollResistencia(pain.force,'Física',{whisper:pain.whisper});
      if(typeof answer?.success!=='boolean')throw Error('A RF periódica da cicatriz não retornou resultado.');
      statuses=statuses.filter(status=>status!=='unconscious');
      if(!answer.success)statuses.push('unconscious');
    }
    await effect.update({statuses,[flag+'.hunterPain.done']:step});
  }
}

export async function healHunterScar(actor,level){
  const scar=find(actor,'hunterScar',mark=>level>mark.level);
  if(!scar)return;
  const mark=timer(scar).hunterScar;
  const pain=find(actor,'hunterPain');
  const caster=await fromUuid(mark.caster);
  const tracking=find(caster,'trackMark',record=>record.kind==='hunter'&&record.targetUuid===actor.uuid);
  if(pain)await pain.delete();
  await scar.delete();
  if(tracking)await tracking.delete();
}

export function renderHunterCritical(message,html,enqueue,applyMarker){
  const root=html?.[0]??html,meta=message.getFlag(MODULE_ID,'hunterCritical'),critical=message.flags?.world?.tagmarCritical;
  if(!game.user.isGM||!root?.querySelector||!meta||!critical||critical.failure||root.querySelector('[data-hunter-critical]'))return;
  const button=document.createElement('button');
  button.type='button';
  button.dataset.hunterCritical='true';
  button.textContent='Confirmar ferida da Marca do Caçador';
  button.disabled=Boolean(message.getFlag(MODULE_ID,'hunterCriticalDone'));
  button.addEventListener('click',()=>{
    button.disabled=true;
    void enqueue(async()=>{
      if(message.getFlag(MODULE_ID,'hunterCriticalDone'))return;
      const confirmed=await foundry.applications.api.DialogV2.confirm({window:{title:'Marca do Caçador'},
        content:'<p>Confirme que o crítico já foi aplicado e causou 100% na EH ou dano na EF.</p>'});
      if(!confirmed){button.disabled=false;return;}
      const weapon=await fromUuid(meta.weapon),target=await fromUuid(meta.target),source=await fromUuid(meta.source);
      const effect=weapon&&hunterPrepared(weapon);
      if(!target?.object||!source?.object||effect?.id!==meta.effect){
        ui.notifications.warn('A preparação desta arma expirou ou já foi usada.');return;
      }
      const outcome=await spendHunterShot({weapon,token:target.object,source,effect,message,applyMarker});
      await message.setFlag(MODULE_ID,'hunterCriticalDone',true);
      if(outcome)await ChatMessage.create({whisper:message.whisper,content:'<p>'+esc(outcome)+'</p>'});
    });
  });
  (root.querySelector('.message-content')??root).append(button);
}
