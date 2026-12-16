import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {textOf} from './catalogue-spell-text.mjs';

const flag='counterTotem',path='flags.'+MODULE_ID+'.', status=path+'castRequest.status';
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=text=>foundry.utils.escapeHTML(String(text));
const stamp=()=>calendarNow(game)??game.time.worldTime;
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const reserve=actor=>actor?.effects.find(effect=>{
  const data=timer(effect),now=data?.clock==='world'?game.time.worldTime:stamp();
  return !effect.disabled&&!data?.expired&&data?.[flag]?.balance>0&&data.endsAt>now;
});
const carried=(actor,id)=>actor.items.get(id)?.type==='Pertence'&&!actor.items.get(id).system.inTransport&&
  Number(actor.items.get(id).system.quantidade??1)>0;
const step=(scene)=>scene.grid.distance/scene.grid.size;
const gap=(scene,a,b)=>Math.hypot((a.object.center.x-b.object.center.x)*step(scene),
  (a.object.center.y-b.object.center.y)*step(scene),(a.elevation??0)-(b.elevation??0));
const focusOf=(actor,input)=>actor.items.find(item=>carried(actor,item.id)&&(item.id===input||fold(item.name)===fold(input)));
const nowRound=scene=>{
  const combat=game.combats.find(entry=>entry.started&&entry.scene?.id===scene.id);
  return combat?combat.id+':'+combat.round:'time:'+Math.floor(stamp()/15);
};
const cost=(state,level)=>Math.ceil(level/(state.options?.divisor??(state.level>=5?2:1)));
const cap=state=>state.options?state.options.cap||100:state.level;
const available=(state,round)=>state.lastRound!==round||state.options?.perRound===0||(state.count??1)<(state.options?.perRound??1);
const within=(state,scene,origin,target)=>state.options?state.options.reach==null||gap(scene,origin,target)<=state.options.reach:gap(scene,origin,target)<=30;
const eligible=(state,actor,item)=>!!state.options||carried(actor,state.focus)&&!instant(item);

function card(item,state){
  return '<p><strong>'+esc(item.name)+'</strong> · '+state.balance+' Karma reservado(s) por até '+esc(state.options?.span??'30 dias')+' · nível '+state.level+'.</p>'+
    (state.balance?'<button type=button data-tagmar-totem-cancel>Preparar interrupção</button>':'');
}

export async function evokeCounterTotem({item,c,source,record,message,karma,pay,applyMarker}){
  const actor=item.actor,focus=focusOf(actor,record?.subject),previous=reserve(actor);
  const options=typeof c.counterTotem==='object'?c.counterTotem:null;
  if(!options&&!focus||!karma||karma.spent<1)throw Error('Informe um Focus carregado e o Karma a imbuir.');
  const state={id:message.id,focus:focus?.id??null,options,source:source.uuid,balance:karma.spent,level:c.reviewedLevel};
  let queued;
  await message.update({[status]:'running'});
  try{
    await applyMarker(actor,item,{...c,markerKey:message.id,effectName:'Totem Anulador · '+(focus?.name||record?.subject||'Focus'),
      counterTotem:state,effectNote:(options?.blockRecovery===false?'':'O Karma imbuído não pode ser recuperado enquanto estiver no Focus. ')+'Prepare a interrupção pelo cartão.'},
      source.object,message.id,message.whisper);
    queued=actor.effects.find(effect=>timer(effect)?.[flag]?.id===state.id);
    if(!queued)throw Error('Não foi possível imbuir o Focus.');
    await pay(actor,karma);
  }catch(error){
    if(queued)await queued.delete();
    throw error;
  }
  if(previous)await previous.delete();
  await message.update({[status]:'done',content:card(item,state)});
}

function instant(item){
  const raw=item.system.evocacao||textOf(item.system.efeito??item.system.descricao).join(' ')
    .match(/Evoca[çc][aã]o\s*:\s*([^:]{1,70})/iu)?.[1]?.trim();
  return /^instantane[ao]\b/u.test(fold(raw));
}

export async function prepareTotemAction(item,sender,request,message){
  if(!item?.actor||!sender||!item.actor.testUserPermission(sender,'OWNER'))throw Error('O Focus deve estar com o evocador.');
  const mark=reserve(item.actor), state=mark&&timer(mark)[flag];
  const origin=state&&await fromUuid(state.source),scene=origin?.parent, target=scene?.tokens.get(request.target);
  const spells=target?.actor?.items.filter(entry=>entry.type==='Magia'&&
    (entry.id===request.spell||fold(entry.name)===fold(request.spell)))??[];
  const targetSpell=spells.length===1?spells[0]:null,level=request.level;
  if(!state||state.id!==request.original||!origin?.object||!target?.object||origin.id===target.id||
    target.hidden&&!sender.isGM||!within(state,scene,origin,target)||
    targetSpell?.type!=='Magia'||!eligible(state,item.actor,targetSpell)||!Number.isSafeInteger(level)||level<1||
    level>cap(state)||cost(state,level)>state.balance||!state.options&&request.perceived!==true)
    throw Error('Confira a magia, o alvo, o alcance, o nível e o saldo de Karma do totem.');
  const round=nowRound(scene);
  if(!available(state,round))throw Error('Limite de interrupções da rodada atingido.');
  await mark.setFlag(MODULE_ID,'spellTimer.'+flag,{...state,plan:{target:target.uuid,spell:targetSpell.uuid,level,round}});
  await message.update({[status]:'done',content:'<p>Interrupção preparada para '+esc(targetSpell.name)+' '+level+' nesta rodada.</p>'});
}

export async function interruptWithTotem({item,source,scene,level,message,c,karma,pay}){
  if(item.type!=='Magia'||c.nonmagicalPower||!Number.isSafeInteger(level)||level<1)return false;
  const round=nowRound(scene);
  for(const token of scene.tokens){
    const mark=reserve(token.actor),state=mark&&timer(mark)[flag];
    if(!state?.plan||state.plan.target!==source.uuid||state.plan.spell!==item.uuid||
      state.plan.level!==level||state.plan.round!==round||!available(state,round)||!eligible(state,token.actor,item)||
      token.uuid!==state.source||!token.object||!within(state,scene,token,source))continue;
    const price=cost(state,level);
    if(state.balance<price)continue;
    const next={...state,balance:state.balance-price,lastRound:round,count:state.lastRound===round?(state.count??1)+1:1,plan:null};
    await message.update({[status]:'running'});
    if(karma)await pay(item.actor,karma);
    if(next.balance)await mark.setFlag(MODULE_ID,'spellTimer.'+flag,next);
    else await mark.delete();
    const original=game.messages.get(state.id),totem=await fromUuid(timer(mark).source);
    if(original&&totem)await original.update({content:card(totem,next)});
    await message.update({[status]:'done',content:'<p>'+esc(item.name)+' · Evocação interrompida pelo Totem Anulador. '+price+
      ' Karma da reserva gastos. O Karma da evocação foi perdido.</p>'});
    return true;
  }
  return false;
}

export function registerCounterTotem(){
  Hooks.on('preUpdateActor',(actor,changes)=>{
    const mark=reserve(actor);
    if(!mark||timer(mark)[flag].options?.blockRecovery===false)return;
    const key=actor.type==='NPC'?'karma_npc':'karma',address='system.'+key+'.value';
    const old=actor.system[key]?.value,maximum=actor.system[key]?.max,next=foundry.utils.getProperty(changes,address);
    if(next>old&&Number.isFinite(maximum))
      foundry.utils.setProperty(changes,address,Math.max(old,Math.min(next,maximum-timer(mark)[flag].balance)));
  });
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    for(const button of html.querySelectorAll('[data-tagmar-totem-cancel]'))button.addEventListener('click',async()=>{
      try{
        const item=await fromUuid(message.getFlag(MODULE_ID,'castRequest')?.itemUuid);
        const mark=reserve(item?.actor),state=mark&&timer(mark)[flag],selected=[...game.user.targets];
        if(!item?.isOwner||state?.id!==message.id||selected.length!==1||!selected[0].actor)
          throw Error('Marque a pessoa cuja evocação foi percebida.');
        const answer=await foundry.applications.api.DialogV2.wait({window:{title:'Interromper evocação percebida'},
          content:'<label>Nome da magia declarada <input name="spell" maxlength="160" required></label>'+
            '<label>Nível <input name="level" type="number" min="1" max="'+cap(state)+'" required></label>'+
            (state.options?'<p>A mesa decide se a evocação foi percebida e se pode ser interrompida.</p>':'<label><input name="perceived" type="checkbox"> Confirme que percebeu a evocação e que ela não é instantânea neste nível.</label>'),
          buttons:[{action:'apply',label:'Preparar interrupção',default:true,callback:(_event,control)=>({
            spell:control.form.elements.spell.value,level:control.form.elements.level.valueAsNumber,perceived:control.form.elements.perceived?.checked
          })},{action:'cancel',label:'Cancelar',callback:()=>null}],rejectClose:false});
        if(!answer)return;
        await ChatMessage.create({whisper:[...new Set([game.user.id,...game.users.filter(user=>user.isGM).map(user=>user.id)])],
          content:'<p>Preparando a interrupção.</p>',flags:{[MODULE_ID]:{castRequest:{
            kind:'counter-totem-action',status:'pending',itemUuid:item.uuid,original:message.id,target:selected[0].id,...answer}}}});
      }catch(error){ui.notifications.warn(error.message);}
    });
  });
}
