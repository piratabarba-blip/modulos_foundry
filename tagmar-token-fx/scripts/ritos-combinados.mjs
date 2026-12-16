import {fxEnabled} from './fx-enabled.mjs';
import {calendarNow} from './timers.mjs';
import {MODULE_ID} from './core.mjs';

const requests='flags.'+MODULE_ID+'.castRequest';
const status=requests+'.status';
const esc=value=>foundry.utils.escapeHTML(String(value??''));
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const raw=item=>item.system.efeito??item.system.descricao?.value??item.system.descricao??item.system.description??'';
const know=item=>Number(item.system.nivel??item.system.level??0);
const naturalRequired=item=>/(ambiente[s]? natura(l|is)|ao ar livre|ingredientes? natura(is|l))/i.test(String(raw(item)));

export async function prepareNaturalPair({item,c,link,record,message,request,karma,pay,reviewedTiers}){
  const actor=item.actor,level=Number(request.amount),name=fold(record?.subject);
  const choices=actor.items.filter(candidate=>candidate.type==='Magia'&&candidate.uuid!==item.uuid&&
    (fold(candidate.name)===name||fold(candidate.uuid)===name));
  if(choices.length!==1)throw Error('Informe o nome exato ou UUID da outra magia na ficha.');
  const pair=choices[0],tiers=reviewedTiers(pair);
  if(!link&&!naturalRequired(pair)&&!game.users.get(message.author?.id)?.isGM)
    throw Error('A mestragem precisa confirmar o requisito de ambiente ou ingredientes dessa magia.');
  if(!Number.isSafeInteger(level)||level<1||level>(link&&!link.cap?100:c.naturalPair)||level>know(pair)||tiers&&!tiers.includes(level))
    throw Error(link&&!link.cap?'Escolha um nível conhecido da outra magia na ficha.':'O outro efeito deve existir na ficha e ter nível até '+c.naturalPair+'.');
  if(link&&!karma)throw Error('Confira o Karma da evocação combinada.');
  if(!link&&(!karma||!actor.items.some(entry=>entry.type==='Magia'&&fold(entry.name)==='abrigo'&&know(entry)>=10)))
    throw Error('Ambiente Natural exige Abrigo 10 e o pagamento de Karma do ritual.');
  if(actor.getFlag(MODULE_ID,'naturalPair'))throw Error('Conclua ou encerre a evocação combinada anterior.');
  await message.update({[status]:'running'});
  await pay(actor,karma,{['flags.'+MODULE_ID+'.naturalPair']:{castId:message.id,item:pair.uuid,level,...(link?{materials:link.materials}:{})}});
  await message.update({[status]:'done',content:'<p>Ambiente Natural '+c.reviewedLevel+' foi combinado com '+esc(pair.name)+' '+level+
    '. Abra a magia vinculada e escolha esse nível. A evocação e a duração seguem o efeito combinado.</p>'+
    '<button type=button data-tagmar-ritual=natural-cancel>Encerrar a combinação</button>'});
}

export function matchingNaturalPair(item,level){
  const row=item?.actor?.getFlag(MODULE_ID,'naturalPair');
  return row&&item&&row.item===item.uuid&&row.level===level?row:null;
}

export function naturalPairConfirmation(item,level,text){
  const pair=matchingNaturalPair(item,level);
  if(!pair||!text)return text;
  if(pair.materials===false)return 'Ambiente Natural supre o ambiente. '+text.replace(/Confirme (?:o )?ambiente natural\.\s*/gi,'');
  return 'Ambiente Natural supre o ambiente e os ingredientes naturais. Confirme os demais requisitos. '+
    text.replace(/Confirme (?:o )?ambiente natural\.\s*/gi,'');
}
export async function completeNaturalPair(message,{resolved=false}={}){
  const request=message.getFlag(MODULE_ID,'castRequest');
  if(!request?.itemUuid||!resolved&&request.status!=='done')return;
  const item=await fromUuid(request.itemUuid);
  const row=matchingNaturalPair(item,request.reviewedLevel??request.effectLevel??request.fireballLevel);
  if(!row)return;
  await item.actor.unsetFlag(MODULE_ID,'naturalPair');
  const origin=game.messages.get(row.castId);
  if(origin)await origin.update({content:'<p>Ambiente Natural acompanhou '+esc(item.name)+' '+row.level+
    (row.materials===false?'. Ambiente natural suprido.</p>':row.materials===true?'. Ambiente e ingredientes naturais supridos.</p>':'. O ambiente artificial e os ingredientes naturais foram supridos na evocação combinada.</p>')});
}

const lab=()=>fxEnabled();
const timer=e=>e?.getFlag(MODULE_ID,'spellTimer');
export function activeOffering(actor){
  if(!lab())return;
  return actor?.effects?.find(e=>{
    const t=timer(e);
    if(!t?.offering||e.disabled||e.isSuppressed||t.expired)return false;
    const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
    return now!=null&&t.endsAt>now;
  });
}
export function offeringChoice(item,level,variant,reviewedTiers,reviewedRule){
  const effect=activeOffering(item?.actor),t=timer(effect);
  if(!effect||!Number.isInteger(level)||t.source===item.uuid||!t.remainingUses)return null;
  const base=reviewedRule(item,level,variant);
  if(!base||base.offering||base.innatePower||base.freeActivation)return null;
  const opts=reviewedTiers(item,false,100).filter(n=>n>level);
  const to=t.offering.steps?opts.slice(0,t.offering.bonus).at(-1):opts.filter(n=>n<=level+t.offering.bonus).at(-1);
  if(!to)return null;
  const extra=to-level;
  const r=reviewedRule(item,to,undefined,extra);
  if(r.manualOnly||Boolean(r.variants)!==Boolean(base.variants)||variant&&!Object.hasOwn(r.variants??{},variant))return null;
  return {id:effect.id,to,extra,remaining:t.remainingUses};
}
export async function askOffering(item,level,variant,tiers,rule){
  const option=offeringChoice(item,level,variant,tiers,rule);
  if(!option)return null;
  const yes=await foundry.applications.api.DialogV2.confirm({window:{title:'Usar Oferenda?'},
    content:'<p>'+esc(item.name)+' · nível '+level+' → '+option.to+'. Karma do nível '+level+'. Restam '+option.remaining+' uso(s).</p>',
    yes:{label:'Usar Oferenda'},no:{label:'Manter nível'}});
  return yes?option:null;
}
export async function consumeOffering(message,item){
  const req=message.getFlag(MODULE_ID,'castRequest');
  if(!req?.offeringId||!lab()||!item?.actor||message.getFlag(MODULE_ID,'sourceRequestId')||req.kind&&req.kind!=='cast')return;
  const e=item.actor.effects.get(req.offeringId),t=timer(e);
  if(!t?.offering||!t.remainingUses||t.lastOffering===message.id)return;
  const left=t.remainingUses-1;
  if(!left&&!t.offering.block){await e.delete();return}
  const prefix='flags.'+MODULE_ID+'.spellTimer.';
  await e.update({[prefix+'remainingUses']:left,[prefix+'lastOffering']:message.id});
}
export async function openBloodOffering({item,c,rule,source,message,karma,pay,applyMarker,resist}){
  const actor=item.actor,f=rule.offering,key=actor.type==='NPC'?'ef_npc':'ef',balance=Number(actor.system[key]?.value);
  if(!karma)throw Error('Confira o Karma da Oferenda.');
  if(f.pay&&f.price&&!(balance>=f.price))throw Error('EF insuficiente. Confira o custo no FX.');
  await message.update({[status]:'running'});
  const rm=f.roll?await resist(actor,f.force||karma.force,'Magía',{whisper:message.whisper,card:message,token:source}):null;
  if(f.roll&&typeof rm?.success!=='boolean')throw Error('Confira a RM da Oferenda.');
  await pay(actor,karma,f.pay&&f.price&&!rm?.success?{['system.'+key+'.value']:balance-f.price}:{});
  if(!rm?.success)await applyMarker(actor,item,{...c,useKey:'fx-oferenda',uses:f.count,offering:f},source.object,message.id,message.whisper);
  await message.update({[status]:'done',content:'<p><strong>Oferenda '+c.reviewedLevel+'</strong></p><p>'+
    (rm?.success?'Resistiu. Sem oferta de EF.':esc(c.effectNote)+' Ao evocar, o bônus aparece quando houver um efeito superior cadastrado na faixa escolhida.')+'</p>'});
}

export async function openPawn({item,c,rule,source,message,record,karma,pay,applyMarker,amount=0}){
  const f=rule.pawn,a=item.actor,kg=Number(record?.trigger?.replace(',','.'));
  if(!record?.subject||!Number.isFinite(kg)||kg<=0||f.limit&&kg>f.weight)throw Error('Confira o objeto e o peso em kg no Penhor Sagrado.');
  if(!Number.isSafeInteger(amount)||amount<0||amount>rule.amountMax)throw Error('Confira o custo de resgate em MO.');
  const mp=Math.ceil(f.mp*kg),mo=amount||Math.ceil(f.mo*kg),gold=Number(a.system.dinheiro?.mo??0),silver=Number(a.system.dinheiro?.mp??0);
  if(!karma||![mp,mo,silver+mp].every(Number.isSafeInteger))throw Error('Confira o Karma e as moedas do penhor.');
  if(f.debit&&gold<f.fee)throw Error('Ouro insuficiente para marcar o objeto.');
  const pawn={mo,mp,debit:f.debit,id:message.id,subject:record.subject};
  const note=kg+' kg · marca '+f.fee+' MO · recebe '+mp+' MP · resgate '+mo+' MO'+(amount?' (combinado)':'')+'. '+(f.debit?'Moedas na ficha.':'Moedas pela mesa.');
  await message.update({[status]:'running'});
  await pay(a,karma,f.debit?{'system.dinheiro.mo':gold-f.fee,'system.dinheiro.mp':silver+mp}:{});
  await applyMarker(a,item,{...c,markerKey:message.id,effectNote:note+' '+rule.note,pawn},source.object,message.id,message.whisper);
  await message.update({[status]:'done',content:'<p><strong>Penhor Sagrado · '+esc(record.subject)+'</strong></p><p>'+esc(note)+'</p>'+
    '<button type=button data-tagmar-ritual=pawn-redeem>Resgatar objeto · '+mo+' MO</button>'});
}
async function redeemPawn(parent,item,sender){
  const actor=item.actor,e=actor.effects.find(e=>!e.disabled&&timer(e)?.source===item.uuid&&timer(e)?.pawn?.id===parent.id);
  const p=timer(e)?.pawn;
  if(!p||!actor.testUserPermission(sender,'OWNER'))throw Error('Penhor indisponível ou de outro evocador.');
  const balance=Number(actor.system.dinheiro?.mo??0);
  if(p.debit&&balance<p.mo)throw Error('Ouro insuficiente para resgatar o objeto.');
  if(p.debit&&p.mo)await actor.update({'system.dinheiro.mo':balance-p.mo});
  try{await e.delete()}catch(error){
    if(p.debit&&p.mo)await actor.update({'system.dinheiro.mo':balance});
    throw error;
  }
  await parent.update({content:'<p>'+esc(p.subject)+' · resgatado por '+p.mo+' MO '+(p.debit?'na ficha.':'pela mesa.')+'</p>'});
}

export async function openOffering({item,c,message,record,karma,pay,exchange}){
  if(!karma)throw Error('Confira o Karma de Troca Absoluta.');
  if(!record?.subject||!record?.trigger)throw Error('Informe a oferta e o que deseja receber.');
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  await message.update({[status]:'done',
    ['flags.'+MODULE_ID+'.cambuOffer']:{item:item.uuid,level:c.reviewedLevel,mode:c.cambuOffer,...(exchange?{exchange}:{}),
      offer:record.subject,wish:record.trigger,status:'waiting'},
    content:'<p><strong>Troca Absoluta '+c.reviewedLevel+' · '+esc(c.cambuOffer)+'</strong></p>'+
      '<p>Oferta: '+esc(record.subject)+'</p><p>Pedido: '+esc(record.trigger)+'</p>'+
      '<button type=button data-tagmar-ritual=cambu-answer>Registrar resposta de '+esc(exchange?.answer??'Cambu')+'</button>'});
}

export async function resolveRitualAction(message,sender,request){
  const parent=game.messages.get(request.parentId);
  const origin=parent?.getFlag(MODULE_ID,'castRequest'),item=origin?.itemUuid&&await fromUuid(origin.itemUuid);
  if(!parent||!item?.actor)throw Error('A evocação original está indisponível.');
  if(request.kind==='pawn-redeem'&&lab()){
    await redeemPawn(parent,item,sender);
  }else if(request.kind==='natural-cancel'){
    const state=item.actor.getFlag(MODULE_ID,'naturalPair');
    if(state?.castId!==parent.id||!item.actor.testUserPermission(sender,'OWNER'))
      throw Error('A combinação já foi encerrada ou pertence a outro evocador.');
    await item.actor.unsetFlag(MODULE_ID,'naturalPair');
    await parent.update({content:'<p>Ambiente Natural · combinação encerrada.</p>'});
  }else{
    const offer=parent.getFlag(MODULE_ID,'cambuOffer');
    const answer=String(request.answer??'').trim(),reply=request.reply;
    if(!sender.isGM||offer?.status!=='waiting'||!['accepted','rejected','counter'].includes(reply)||
      !answer||answer.length>1600)throw Error('Informe a decisão de Cambu como mestragem.');
    if(reply==='accepted'&&offer.exchange?.confirm!==false&&request.confirm!==true)throw Error('Confirme o cumprimento do requisito da oferta.');
    await parent.update({['flags.'+MODULE_ID+'.cambuOffer']:{...offer,status:reply,answer},
      content:'<p><strong>Troca Absoluta '+offer.level+(offer.exchange?' · '+esc(offer.mode):'')+'</strong></p>'+
        (offer.exchange?'<p>'+({accepted:'Aceita',rejected:'Recusada',counter:'Contraproposta'})[reply]+'</p>':'')+'<p>Oferta: '+esc(offer.offer)+'</p>'+
        '<p>Pedido: '+esc(offer.wish)+'</p><p>Resposta de '+esc(offer.exchange?.answer??'Cambu')+': '+esc(answer)+'</p>'+
        (reply==='accepted'?'<p>Troca autorizada. A mestragem entrega a concessão e resolve a oferenda.</p>':'')});
  }
  await message.update({[status]:'done',content:'<p>Registro do ritual atualizado.</p>'});
}

export function registerPairRituals(){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    for(const button of html.querySelectorAll('[data-tagmar-ritual]')){
      const kind=button.dataset.tagmarRitual,cambu=kind==='cambu-answer',pawn=kind==='pawn-redeem';
      const exchange=message.getFlag(MODULE_ID,'cambuOffer')?.exchange;
      if(cambu&&!game.user.isGM){button.hidden=true;continue;}
      button.addEventListener('click',async()=>{
        button.disabled=true;
        try{
          const answer=await foundry.applications.api.DialogV2.confirm({window:{title:cambu?'Resposta de '+(exchange?.answer??'Cambu'):pawn?'Resgatar objeto':'Encerrar Ambiente Natural'},
            content:cambu?'<label>Resposta<select name=reply><option value=accepted>Aceitar</option><option value=counter>Contraproposta</option><option value=rejected>Recusar</option></select></label>'+
              '<label>Decisão<textarea name=answer maxlength=1600 required></textarea></label>'+
              (exchange?(exchange.confirm?'<label><input name=confirm type=checkbox> Confirmei a proposta com a mesa</label>':''):'<label><input name=confirm type=checkbox> Confirmei o valor e o porte ou, no nível 20, a participação voluntária</label>'):
              pawn?'<p>'+esc(button.textContent)+'? Confira o custo e a forma de pagamento no cartão.</p>':
              '<p>Encerrar a combinação? O Karma gasto no ritual é preservado como gasto.</p>',
            yes:{callback:(_event,detail)=>({reply:detail.form.elements.reply?.value,
              answer:detail.form.elements.answer?.value,confirm:detail.form.elements.confirm?.checked})}});
          if(!answer)return;
          await ChatMessage.create({whisper:[...new Set([game.user.id,...game.users.filter(user=>user.isGM).map(user=>user.id)])],
            content:'<p>Ritual · aguardando resolução.</p>',flags:{[MODULE_ID]:{castRequest:{
              kind,parentId:message.id,itemUuid:message.getFlag(MODULE_ID,'castRequest')?.itemUuid,...answer,status:'pending'}}}});
        }catch(error){ui.notifications.error(error.message);}
        finally{button.disabled=false;}
      });
    }
  });
}
