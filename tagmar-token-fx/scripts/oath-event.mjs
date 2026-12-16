import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const day=86400;
const timerFor=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const escape=value=>foundry.utils.escapeHTML(String(value));
const positive=(value,max)=>Number.isSafeInteger(value)&&value>0&&value<=max;
const dayOffset=value=>((value%day)+day)%day;

export function honorWindow(level,game){
  if(level===13)return {seconds:15*day,limit:'15 dias'};
  const module=game.modules.get('tagmar-calendario');
  const date=module?.active?module.api?.getDate?.():null;
  const secondsToday=dayOffset(game.time.worldTime);
  if(level===20)return {seconds:day-secondsToday,limit:'fim do dia'};
  if(level===11&&Number.isFinite(date?.absoluteDay)){
    const weekday=((date.absoluteDay%7)+7)%7;
    return {seconds:(7-weekday)*day-secondsToday,limit:'fim da semana'};
  }
  if(level===17&&date&&(Number.isFinite(date.day)||date.isCruine))
    return {seconds:(date.isCruine?1:31-date.day)*day-secondsToday,limit:'fim do mês'};
  return {seconds:(level===11?7:30)*day,limit:level===11?'fim da semana':'fim do mês',manualBoundary:true};
}

export function validateOathEvent(actor,level,minutes,game){
  const window=honorWindow(level,game);
  if(!positive(minutes,Math.ceil(window.seconds/60))||minutes*60>window.seconds)
    throw Error('O evento deve terminar até o limite deste efeito: '+window.limit+'.');
  return {seconds:minutes*60,manualBoundary:window.manualBoundary};
}

export async function requestDishonor(actor,effect){
  if(!game.user.isGM||!timerFor(effect)?.honorOath)return;
  const fx=timerFor(effect).honorOath.fx;
  const rounds=await foundry.applications.api.DialogV2.prompt({window:{title:'Resolver tentativa de desonra'},
    content:'<label>Rodadas de paralisia'+(fx?.oathRoll===false?'':' se falhar na RM')+'<input value="'+(Number(fx?.oathRounds)||1)+'" name="rounds" type="number" min="1" max="1000" step="1" required></label>',
    ok:{label:fx?.oathRoll===false?'Aplicar':'Rolar RM',callback:(_event,button)=>button.form.elements.rounds.valueAsNumber},rejectClose:false});
  if(rounds==null)return;
  if(!positive(rounds,1000))throw Error('Informe as rodadas de paralisia.');
  await ChatMessage.create({user:game.user.id,whisper:game.users.filter(user=>user.isGM).map(user=>user.id),
    content:'<p>Tentativa de desonra a resolver.</p>',flags:{[MODULE_ID]:{dishonorRequest:{actor:actor.uuid,effectId:effect.id,rounds,status:'pending'}}}});
}

export function registerOathEvents(enqueue,primary,applyMarker){
  Hooks.on('createChatMessage',message=>{
    if(message.getFlag(MODULE_ID,'dishonorRequest')?.status!=='pending'||primary()?.id!==game.user.id)return;
    enqueue(async()=>{
      const pending=message.getFlag(MODULE_ID,'dishonorRequest');
      if(pending?.status!=='pending')return;
      const status='flags.'+MODULE_ID+'.dishonorRequest.status';
      try{
        if(!message.author?.isGM||!positive(pending.rounds,1000))throw Error('Somente o mestre pode resolver uma tentativa de desonra.');
        const actor=await fromUuid(pending.actor),effect=actor?.effects?.get(pending.effectId),timer=timerFor(effect);
        const now=timer?.clock==='world'?game.time.worldTime:calendarNow(game);
        if(!timer?.honorOath||effect.disabled||timer.expired||!Number.isFinite(now)||now>=timer.endsAt)
          throw Error('Este juramento já expirou.');
        const item=await fromUuid(timer.source);
        if(item?.type!=='Magia'||!Number.isFinite(Number(actor.system.rm)))throw Error('Confira a magia original e a RM do alvo.');
        await message.update({[status]:'running'});
        const fx=timer.honorOath.fx;
        const result=fx?.oathRoll===false?{success:false}:await spellResistance(actor,timer.honorOath.force,'Magía',{whisper:message.whisper,card:message,spell:item.name});
        if(typeof result?.success!=='boolean')throw Error('O sistema não retornou o resultado da RM.');
        if(!result.success)await applyMarker(actor,item,{reviewedLevel:timer.effectLevel,effectName:'Honra · paralisia',
          markerKey:message.id,duration:pending.rounds,unit:'rounds',conditionStatus:'paralysis',
          globalMovementBlock:fx?.oathHold??true,blocksSpells:fx?.oathMagic??true,blocksWeaponAttacks:fx?.oathStrike??true,blocksPhysicalSkills:fx?.oathPhysical??true},null,message.id,message.whisper);
        await message.update({[status]:'done',content:`<p>${escape(actor.name)} ${result.success?'passou na RM.':(result.waived?'aceitou o efeito e ':fx?.oathRoll===false?'sem RM, ':'falhou na RM e ')+'sofre paralisia por '+pending.rounds+' rodada(s).'} O juramento continua até o fim do evento.</p>`});
      }catch(error){
        await message.update({[status]:message.getFlag(MODULE_ID,'dishonorRequest')?.status==='running'?'interrupted':'rejected',content:'<p>'+escape(error.message)+'</p>'});
      }
    });
  });
}
