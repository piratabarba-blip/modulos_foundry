import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const markPath='flags.'+MODULE_ID+'.spellTimer';
const day=86400;
const esc=value=>foundry.utils.escapeHTML(String(value));
const current=state=>state.clock==='world'?game.time.worldTime:calendarNow(game);
const actorDefeated=actor=>actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead');
const active=effect=>{
  const state=timer(effect);
  return state?.creatureState?.kind==='haunting-service'&&!effect.disabled&&!effect.isSuppressed&&
    !state.expired&&Number.isFinite(current(state))&&current(state)<state.endsAt;
};
const getServant=actor=>actor.getFlag(MODULE_ID,'hauntingServant');

async function assign({item,target,record,message,applyMarker,rules}){
  const objective=record?.subject||'A combinar na mesa';
  const force=rules?.force??10;
  const caster=item.actor,actor=target.actor;
  if(actorDefeated(actor)||actorDefeated(caster))throw Error('Confira se as duas fichas podem participar da Servidão.');
  const link=getServant(caster);
  if(link?.effect&&active(await fromUuid(link.effect)))throw Error('Uma Assombração só pode ter um servo por vez.');
  const history=caster.getFlag(MODULE_ID,'hauntingServiceHistory')??[];
  if(!rules&&history.includes(actor.uuid))throw Error('Esta Assombração já obrigou este indivíduo a servi-la.');
  await message.update({[status]:'running'});
  const answer=rules?.test===false?{success:false}:await actor._rollResistencia(force,'Magía',{whisper:message.whisper});
  if(typeof answer?.success!=='boolean')throw Error('O teste de RM da Servidão não retornou resultado.');
  if(answer.success){
    await message.update({[status]:'done',content:'<p>'+esc(target.name)+' passou na RM contra FA '+force+'.</p>'});
    return;
  }
  await applyMarker(actor,item,{reviewedLevel:1,longDuration:true,duration:rules?.duration??362,unit:rules?.unit??'days',effectName:'Servidão · vingança da Assombração',
    useKey:'haunting-service:'+caster.uuid,creatureState:{kind:'haunting-service',source:caster.uuid,objective,...(rules?{rules}:{}),
      phase:'serving',concentrating:false,whisper:message.whisper},
    effectNote:'Vingança: '+objective+'. A Assombração pode se concentrar para compartilhar os sentidos do servo.'
  },target.object,message.id,message.whisper);
  const effect=actor.effects.find(effect=>active(effect)&&timer(effect).creatureState.source===caster.uuid);
  if(!effect)throw Error('O vínculo não foi registrado.');
  try{
    await caster.update({['flags.'+MODULE_ID+'.hauntingServant']:{effect:effect.uuid,token:target.uuid},
      ...(!rules?{['flags.'+MODULE_ID+'.hauntingServiceHistory']:[...history,actor.uuid]}:{})});
  }catch(error){await effect.delete();throw error;}
  await message.update({[status]:'done',content:'<p>'+esc(target.name)+' está sob Servidão. Vingança: '+esc(objective)+'.</p>'});
}

export async function resolveHauntingService({item,c,target,record,message,sender,applyMarker}){
  const rules=typeof c.hauntingService==='object'?c.hauntingService:null;
  const mode=rules?.mode??c.hauntingService;
  if(mode==='assign')return assign({item,target,record,message,applyMarker,rules});
  const link=getServant(item.actor),effect=link?.effect&&await fromUuid(link.effect);
  if(!active(effect)||timer(effect).creatureState.source!==item.actor.uuid)throw Error('Não há servo ativo para esta Assombração.');
  const state=timer(effect),profile=state.creatureState,phase=profile.phase;
  const prefix=markPath+'.creatureState.';
  const objective='Vingança: '+profile.objective+'. ';
  const victim=effect.parent;
  let summary;
  if(mode==='refuse'){
    if(!sender.isGM)throw Error('A mestragem registra a recusa ou o abandono da vingança.');
    if(phase!=='serving')throw Error('A recusa já está registrada.');
    const at=current(state),r=profile.rules;
    const note=r?['Recusa registrada.',r.bed?'Acamado após '+r.bedSeconds+' s.':'',r.death?'Morte após '+r.deathSeconds+' s.':''].filter(Boolean).join(' '):
      'Padece agora, fica acamado em um dia e morre em dois dias se continuar recusando.';
    await effect.update({[prefix+'phase']:'refusing',[prefix+'refusedAt']:at,
      [markPath+'.note']:objective+note});
    summary=victim.name+' começa a padecer.';
  }else if(mode==='resume'){
    if(!sender.isGM)throw Error('A mestragem registra a retomada da vingança.');
    if(phase==='serving')throw Error('Ainda não foi registrada recusa.');
    if(phase==='dead'||actorDefeated(victim))throw Error('A vítima não pode retomar a vingança.');
    await effect.update({[prefix+'phase']:'serving',[prefix+'-=refusedAt']:null,
      [markPath+'.-=blocksMovement']:null,[markPath+'.note']:objective+'A recusa foi encerrada.'});
    summary=victim.name+' retomou a vingança. Os prazos da recusa foram encerrados.';
  }else if(mode==='done'){
    if(!sender.isGM)throw Error('A mestragem decide quando a vingança foi cumprida.');
    await effect.delete();
    await item.actor.unsetFlag(MODULE_ID,'hauntingServant');
    summary='A vingança foi cumprida. A Servidão terminou.';
  }else{
    const focused=mode==='focus';
    await effect.update({[prefix+'concentrating']:focused,[markPath+'.note']:objective+
      (focused?'A Assombração está concentrada e pode compartilhar sentidos e se comunicar.':'Sem concentração, o compartilhamento dos sentidos está suspenso.')});
    summary=focused?'A Assombração começou a compartilhar os sentidos do servo. A mesa descreve as sensações.':
      'A Assombração encerrou a concentração.';
  }
  await message.update({[status]:'done',content:'<p>'+esc(summary)+'</p>'});
}

export async function advanceHauntingService(actor,effect,state,at){
  const service=state.creatureState;
  if(!['refusing','bedridden'].includes(service.phase)||!Number.isFinite(service.refusedAt)||at>=state.endsAt)return;
  const waited=at-service.refusedAt;
  const r=service.rules;
  if(r?.death!==false&&waited>=(r?.deathSeconds??2*day)){
    await effect.update({[markPath+'.creatureState.phase']:'dead'});
    if(!actorDefeated(actor))await actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
    await ChatMessage.create({whisper:service.whisper,content:'<p>'+esc(actor.name)+' morreu após o prazo de recusa da Servidão.</p>'});
    await effect.delete();
  }else if(r?.bed!==false&&waited>=(r?.bedSeconds??day)&&service.phase==='refusing'){
    await effect.update({[markPath+'.creatureState.phase']:'bedridden',[markPath+'.blocksMovement']:{all:true},
      [markPath+'.note']:'Vingança: '+service.objective+'. Acamado.'+(r?.death===false?'':' Morte após '+(r?.deathSeconds??2*day)+' s de recusa.')});
    await ChatMessage.create({whisper:service.whisper,content:'<p>'+esc(actor.name)+' está acamado por recusar a Servidão.</p>'});
  }
}
