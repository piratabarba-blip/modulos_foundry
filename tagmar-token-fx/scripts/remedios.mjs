import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const day=86400;
const flag='flags.'+MODULE_ID+'.spellTimer';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const active=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const key=(actor,attr)=>actor.type==='NPC'?attr+'_npc':attr;
const now=kind=>kind==='world'?game.time.worldTime:calendarNow(game);
const moment=()=>calendarNow(game)===null?'world':'tagmar';

export const restorative=effect=>['balsam','unguent'].includes(effect?.kind);
export const doseClock=days=>{const kind=moment();return {kind,end:now(kind)+days*day};};
export const doseExpired=expiry=>expiry&&Number.isFinite(now(expiry.kind))&&now(expiry.kind)>=expiry.end;

export function checkBalsamStock(actor,quantity){
  const owners=new Map(game.actors.map(document=>[document.uuid,document]));
  owners.set(actor.uuid,actor);
  for(const scene of game.scenes)for(const token of scene.tokens)if(!token.actorLink&&token.actor)owners.set(token.actor.uuid,token.actor);
  let prepared=0;
  for(const owner of owners.values())for(const item of owner.items){
    const stock=item.getFlag(MODULE_ID,'preparedPotion');
    if(stock?.maker===actor.uuid&&stock.effects?.some(effect=>effect.kind==='balsam')&&!doseExpired(stock.expiry))
      prepared+=Math.max(0,Number(item.system.quant)||0);
  }
  if(prepared+quantity>2)throw Error('O evocador só pode manter dois bálsamos preparados ao mesmo tempo.');
}

function affliction(effect){
  const state=timer(effect);
  return Boolean(state?.disease||state?.diseaseRank||state?.venomRank||state?.affliction?.infection||
    effect.statuses?.has('poisoned')||effect.statuses?.has('bleeding'));
}

export function treatmentChoices(target){
  return Array.from(target?.actor?.effects??[]).filter(effect=>active(effect)&&affliction(effect)&&
    Number.isFinite(timer(effect)?.endsAt));
}

export function treatmentPlan(effect,target,dose,stock,request){
  const actor=target?.actor;
  if(!actor||!['NPC','Personagem'].includes(actor.type))throw Error('Marque um paciente com ficha de personagem ou PNJ.');
  const treatment='restorativeUse.'+effect.kind,previous=actor.getFlag(MODULE_ID,'restorativeUse')?.[effect.kind];
  if(previous&&Number.isFinite(now(previous.kind))&&now(previous.kind)<previous.end)
    throw Error('Este paciente já recebeu o remédio nos últimos sete dias.');
  const kind=moment();
  const plan={actor,treatment,kind,lock:{kind,end:now(kind)+7*day}};
  if(effect.kind==='balsam')return plan;
  if(actor.uuid===dose.actor.uuid||stock.maker!==dose.actor.uuid)throw Error('O rastreador que preparou o unguento deve aplicá-lo em outra pessoa.');
  if(effect.rest&&!request.restConfirmed)throw Error('Confirme o repouso total do paciente.');
  const donor=dose.actor.system[key(dose.actor,'ef')];
  if(!Number.isSafeInteger(stock.castKarma)||stock.castKarma<1||!Number.isFinite(donor?.value))
    throw Error('Confira a EF do rastreador e o Karma registrado na dose.');
  const condition=request.treatmentEffect?treatmentChoices(target).find(entry=>entry.id===request.treatmentEffect):null;
  if(request.treatmentEffect&&!condition)throw Error('O ferimento escolhido já não está ativo.');
  return {...plan,condition};
}

async function heal(actor,attr,amount,token){
  const field=key(actor,attr),current=actor.system[field]?.value,max=actor.system[field]?.max;
  if(![current,max].every(Number.isFinite)||amount<=0)return;
  if(current>=max)return;
  if(token&&typeof actor._aplicarDano==='function')
    await actor._aplicarDano({valor:amount,isCura:true,curaTipo:attr.toUpperCase(),isCritico:false},token);
  else await actor.update({['system.'+field+'.value']:Math.min(max,current+amount)});
}

export async function applyRestorative({effect,plan,target,dose,stock,source,level,message,applyMarker}){
  const {actor,treatment,lock,condition,kind}=plan;
  if(effect.kind==='balsam'){
    await actor.setFlag(MODULE_ID,treatment,lock);
    const save=await spellResistance(actor,stock.fa,'Magía',{whisper:message.whisper,card:message});
    if(typeof save?.success!=='boolean')throw Error('A RM do bálsamo não retornou resultado.');
    if(save.success)return 'O paciente resistiu ao bálsamo.';
    const field=key(actor,'ef'),current=actor.system[field]?.value;
    if(current<0&&current>=-15)await actor.update({['system.'+field+'.value']:1});
    const ailments=actor.effects.filter(effect=>active(effect)&&affliction(effect)&&(
      timer(effect)?.disease||timer(effect)?.diseaseRank||timer(effect)?.venomRank||effect.statuses?.has('poisoned')));
    if(ailments.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ailments.map(effect=>effect.id));
    await applyMarker(actor,source,{effectName:'Bálsamo restaurador · repouso',reviewedLevel:level,
      duration:effect.hours,unit:'hours',useKey:'rest-balsam',asleep:true,wakeByDamage:true,
      blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,
      effectNote:'A recuperação de EF e EH depende do repouso completo. Remova o aviso se o paciente despertar.',
      balsamRest:{fraction:effect.fraction,tokenUuid:target.token?.document.uuid,whisper:[...message.whisper]}},
      target.token,message.id,message.whisper,{clock:kind,castKarma:stock.castKarma});
    return 'Repouso registrado por '+effect.hours+' horas.';
  }
  const donorKey=key(dose.actor,'ef'),spent=stock.castKarma;
  await actor.setFlag(MODULE_ID,treatment,lock);
  await dose.actor.update({['system.'+donorKey+'.value']:dose.actor.system[donorKey].value-spent});
  await heal(actor,'ef',2*spent,target.token);
  if(condition){
    const state=timer(condition),start=now(state.clock);
    if(Number.isFinite(start)){
      const hours=effect.hours!==undefined?effect.hours:
        Math.min((state.endsAt-start)/3600,Math.max(1,(state.endsAt-start)/3600-effect.accelerate));
      const endsAt=Math.min(state.endsAt,start+hours*3600);
      await condition.update({[flag+'.endsAt']:endsAt,'duration.seconds':Math.max(0,endsAt-start),'duration.startTime':game.time.worldTime});
    }
  }
  return 'EF do rastreador −'+spent+'. Recuperação de até '+(2*spent)+' EF no paciente. '+(condition?'Prazo do ferimento ajustado.':'A mesa ajusta o prazo de condições sem registro.');
}

export async function finishBalsam(actor,effect,state,at){
  const rest=state.balsamRest;
  if(!rest||rest.completed||!active(effect)||!Number.isFinite(at)||at<state.endsAt)return;
  await effect.update({[flag+'.balsamRest.completed']:true});
  const token=rest.tokenUuid?await fromUuid(rest.tokenUuid):null;
  for(const attr of ['ef','eh'])await heal(actor,attr,Math.floor((actor.system[key(actor,attr)]?.max??0)*rest.fraction),token?.object);
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper:rest.whisper,
    content:'<p>Bálsamo restaurador: repouso completo, recuperação aplicada.</p>'});
}
