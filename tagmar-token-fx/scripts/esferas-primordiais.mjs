import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {attackResult} from './cast-rules.mjs';
import {attackToChat} from './attack-chat.mjs';

const name='primordialSpheres';
const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const arc='spellTimer.'+name;
const esc=value=>foundry.utils.escapeHTML(String(value));
const get=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const stamp=()=>calendarNow(game)??game.time.worldTime;
const active=(actor,id)=>actor.effects.find(effect=>{
  const timer=get(effect);
  const now=timer?.clock==='world'?game.time.worldTime:stamp();
  return !effect.disabled&&!timer?.expired&&timer?.[name]&&(!id||timer[name].id===id)&&timer.endsAt>now;
});
const position=(a,b,scene)=>Math.hypot((a.object.center.x-b.object.center.x)*scene.grid.distance/scene.grid.size,
  (a.object.center.y-b.object.center.y)*scene.grid.distance/scene.grid.size,(a.elevation??0)-(b.elevation??0));

function controls(item,state){
  const buttons=state.remaining?'<button type=button data-tagmar-spheres="attack">Lançar esfera</button>'+
    ((state.allowCounter??state.level%2)?'<button type=button data-tagmar-spheres="counter">Contrapor golpe</button>':''):'';
  return '<p><strong>'+esc(item.name)+' '+state.level+'</strong> · '+state.remaining+' esfera(s) restantes · alcance '+state.range+' m.</p>'+buttons;
}

function round(scene,state){
  const fight=game.combats.find(entry=>entry.started&&entry.scene?.id===scene.id);
  return fight?fight.id+':'+fight.round:'tempo:'+Math.floor((stamp()-state.started)/15);
}

export async function evokePrimordialSpheres({item,c,source,message,karma,pay,applyMarker}){
  if(!karma)throw Error('Informe o Karma gasto na evocação das esferas.');
  const actor=item.actor,prior=active(actor);
  const known=Number(item.system.nivel),aura=Number(actor.system.atributos?.AUR)||0;
  const totalKarma=Number(item.system.total?.valorKarma)||0;
  const fx=c.primordialSpheres;
  const state={id:message.id,remaining:fx.sphereCount??3,allowCounter:fx.allowCounter??c.reviewedLevel%2===1,
    oncePerTarget:fx.oncePerTarget??true,fusionBonus:fx.fusionBonus??4,started:stamp(),source:source.uuid,level:c.reviewedLevel,
    damage:Math.min(fx.sphereLimit??40,(fx.sphereKarma??4)*karma.spent),range:Math.min(fx.sphereMax??100,(fx.sphereRange??10)*known),
    force:karma.force+(fx.sphereAttack??0),counter:known+aura+totalKarma+(fx.sphereCounter??0),round:null,used:[]};
  await message.update({[status]:'running'});
  let marker;
  try{
    await applyMarker(actor,item,{...c,markerKey:message.id,effectName:item.name+' · '+state.remaining+' esfera(s)',
      primordialSpheres:state,effectNote:'Use o cartão da magia para lançar'+(state.allowCounter?' ou contrapor':'')+'.'},
      source.object,message.id,message.whisper,{castKarma:karma.spent});
    marker=active(actor,message.id);
    if(!marker)throw Error('As esferas não foram registradas na ficha.');
    await pay(actor,karma);
  }catch(error){
    if(marker)await marker.delete();
    throw error;
  }
  if(prior&&actor.effects.has(prior.id))await prior.delete();
  await message.update({[status]:'done',content:controls(item,state)});
}

async function spendSpheres(effect,state,scene,token,amount){
  const current=round(scene,state), used=state.round===current?state.used:[];
  if(state.oncePerTarget!==false&&used.includes(token.id))throw Error('Já usou uma esfera contra este alvo nesta rodada.');
  if(!Number.isSafeInteger(amount)||amount<1||amount>state.remaining)throw Error('Não há esferas suficientes.');
  const next={...state,round:current,used:[...used,token.id],remaining:state.remaining-amount};
  if(next.remaining)await effect.setFlag(MODULE_ID,arc,next);
  else await effect.delete();
  return next;
}

async function hit(item,caster,target,roll,result,message,damageBase){
  if(result.damage>0)await target.actor._aplicarDano({valor:result.damage,isCura:false,curaTipo:null,isCritico:false},target.object);
  await attackToChat(item,target.object,roll,result,{whisper:message.whisper,damageApplied:result.damage>0,
    requestId:message.id,useNativeCard:false,criticalDamageBase:damageBase});
}

async function counter(caster,roll,result,damage,weapon,message){
  const actor=caster.actor,suffix=actor.type==='NPC'?'_npc':'';
  const critical=result.color==='cinza',left=critical?0:Math.max(0,damage-result.damage);
  const field=actor.system['eh'+suffix]?.value>0?'eh':'ef';
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),whisper:message.whisper,
    flavor:'<strong>Contrapor golpe</strong> · Coluna '+result.column+' · '+esc(result.color)});
  if(left){
    const prior=Number(actor.system[field+suffix]?.value);
    if(!Number.isFinite(prior))throw Error('Confira '+field.toUpperCase()+' do defensor.');
    await actor.update({['system.'+field+suffix+'.value']:field==='eh'?Math.max(0,prior-left):prior-left});
  }
  return '<p>'+(critical?'Golpe absorvido por completo.':left+' de dano restante aplicado em '+field.toUpperCase()+'.')+
    (critical&&weapon?' O oponente deve testar a arma em Muito Difícil para evitar o desarme.':'')+'</p>';
}

export async function resolveSpheresAction(item,sender,request,message){
  if(!item?.actor||item.type!=='Magia')throw Error('A magia das esferas não está disponível.');
  const actor=item.actor,original=game.messages.get(request.original),effect=active(actor,request.original);
  if(!effect||!original||get(effect).source!==item.uuid||!sender||!actor.testUserPermission(sender,'OWNER'))
    throw Error('As esferas já se dispersaram ou o evocador não está disponível.');
  const state=get(effect)[name], origin=await fromUuid(state.source),scene=origin?.parent;
  const token=scene?.tokens.get(request.target);
  if(!origin?.object||!token?.object||!['NPC','Personagem'].includes(token.actor?.type)||token.actor.uuid===actor.uuid||
    token.hidden&&!sender.isGM||position(origin,token,scene)>state.range+0.001)
    throw Error('Marque um alvo visível no alcance da esfera.');
  const defensive=request.action==='counter';
  if(!defensive&&request.action!=='attack')throw Error('Ação de esfera desconhecida.');
  if(defensive&&(!(state.allowCounter??state.level%2)||!Number.isSafeInteger(request.damage)||request.damage<1||request.damage>100000))
    throw Error('Confira se este nível permite contrapor e informe o dano do golpe antes de aplicá-lo.');
  const count=defensive?1:request.amount;
  if(!Number.isSafeInteger(count)||count<1||count>state.remaining)throw Error('Confira o número de esferas.');
  const roll=await new Roll('1d20').evaluate();
  const force=defensive?state.counter:state.force;
  const result={...attackResult(game.tagmar.tabela_resol,force,roll.total,state.damage),total:force};
  if(!defensive&&result.damage>0)result.damage+=(state.fusionBonus??4)*(count-1);
  const next=await spendSpheres(effect,state,scene,token,count);
  await message.update({[status]:'running'});
  let detail='';
  if(defensive)detail=await counter(origin,roll,result,request.damage,request.weapon===true,message);
  else await hit(item,origin,token,roll,result,message,state.damage+(state.fusionBonus??4)*(count-1));
  await original.update({content:controls(item,next)});
  await message.update({[status]:'done',content:detail+'<p>'+next.remaining+' esfera(s) restantes.</p>'});
}

export function registerSpheresActions(){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    for(const button of html.querySelectorAll('[data-tagmar-spheres]'))button.addEventListener('click',async()=>{
      try{
        const item=await fromUuid(message.getFlag(MODULE_ID,'castRequest')?.itemUuid);
        if(!item?.actor?.isOwner||!active(item.actor,message.id))throw Error('As esferas deste cartão já se dispersaram.');
        const picked=[...game.user.targets];
        if(picked.length!==1)throw Error('Marque um único alvo.');
        const state=get(active(item.actor,message.id))[name],action=button.dataset.tagmarSpheres;
        const defensive=action==='counter';
        const answer=await foundry.applications.api.DialogV2.wait({
          window:{title:defensive?'Contrapor golpe':'Lançar esfera'},
          content:defensive?'<p>Use antes de aplicar o dano normal do ataque.</p><label>Dano do golpe <input name="damage" type="number" min="1" required></label>'+
          '<label><input name="weapon" type="checkbox"> O alvo empunha a arma do golpe</label>':
          '<label>Esferas a fundir <input name="amount" type="number" min="1" max="'+state.remaining+'" value="1" required></label>',
          buttons:[{action:'apply',label:'Usar esfera',default:true,callback:(_event,control)=>({
            amount:control.form.elements.amount?.valueAsNumber,damage:control.form.elements.damage?.valueAsNumber,
            weapon:control.form.elements.weapon?.checked===true
          })},{action:'cancel',label:'Cancelar',callback:()=>null}],rejectClose:false
        });
        if(!answer)return;
        await ChatMessage.create({whisper:[...new Set([game.user.id,...game.users.filter(user=>user.isGM).map(user=>user.id)])],
          content:'<p>Aguardando o efeito da esfera.</p>',flags:{[MODULE_ID]:{castRequest:{
            kind:'primordial-spheres-action',status:'pending',itemUuid:item.uuid,original:message.id,target:picked[0].id,
            action,amount:Number(answer.amount),damage:Number(answer.damage),weapon:answer.weapon===true}}}});
      }catch(error){ui.notifications.warn(error.message);}
    });
  });
}
