import {MODULE_ID} from './core.mjs';

const requests='flags.'+MODULE_ID+'.castRequest';
const status=requests+'.status';
const esc=value=>foundry.utils.escapeHTML(String(value??''));
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const raw=item=>item.system.efeito??item.system.descricao?.value??item.system.descricao??item.system.description??'';
const know=item=>Number(item.system.nivel??item.system.level??0);
const naturalRequired=item=>/(ambiente[s]? natura(l|is)|ao ar livre|ingredientes? natura(is|l))/i.test(String(raw(item)));

export async function prepareNaturalPair({item,c,record,message,request,karma,pay,reviewedTiers}){
  const actor=item.actor,level=Number(request.amount),name=fold(record?.subject);
  const choices=actor.items.filter(candidate=>candidate.type==='Magia'&&candidate.uuid!==item.uuid&&
    (fold(candidate.name)===name||fold(candidate.uuid)===name));
  if(choices.length!==1)throw Error('Informe o nome exato ou UUID da outra magia na ficha.');
  const pair=choices[0],tiers=reviewedTiers(pair);
  if(!naturalRequired(pair)&&!game.users.get(message.author?.id)?.isGM)
    throw Error('A mestragem precisa confirmar o requisito de ambiente ou ingredientes dessa magia.');
  if(!Number.isSafeInteger(level)||level<1||level>c.naturalPair||level>know(pair)||tiers&&!tiers.includes(level))
    throw Error('O outro efeito deve existir na ficha e ter nível até '+c.naturalPair+'.');
  if(!karma||!actor.items.some(entry=>entry.type==='Magia'&&fold(entry.name)==='abrigo'&&know(entry)>=10))
    throw Error('Ambiente Natural exige Abrigo 10 e o pagamento de Karma do ritual.');
  if(actor.getFlag(MODULE_ID,'naturalPair'))throw Error('Conclua ou encerre a evocação combinada anterior.');
  await message.update({[status]:'running'});
  await pay(actor,karma,{['flags.'+MODULE_ID+'.naturalPair']:{castId:message.id,item:pair.uuid,level}});
  await message.update({[status]:'done',content:'<p>Ambiente Natural '+c.reviewedLevel+' foi combinado com '+esc(pair.name)+' '+level+
    '. Abra a magia vinculada e escolha esse nível. A evocação e a duração seguem o efeito combinado.</p>'+
    '<button type=button data-tagmar-ritual=natural-cancel>Encerrar a combinação</button>'});
}

export function matchingNaturalPair(item,level){
  const row=item?.actor?.getFlag(MODULE_ID,'naturalPair');
  return row&&item&&row.item===item.uuid&&row.level===level?row:null;
}

export function naturalPairConfirmation(item,level,text){
  if(!matchingNaturalPair(item,level)||!text)return text;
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
    '. O ambiente artificial e os ingredientes naturais foram supridos na evocação combinada.</p>'});
}

export async function openOffering({item,c,message,record,karma,pay}){
  if(!karma)throw Error('Confira o Karma de Troca Absoluta.');
  if(!record?.subject||!record?.trigger)throw Error('Informe a oferta e o que deseja receber.');
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  await message.update({[status]:'done',
    ['flags.'+MODULE_ID+'.cambuOffer']:{item:item.uuid,level:c.reviewedLevel,mode:c.cambuOffer,
      offer:record.subject,wish:record.trigger,status:'waiting'},
    content:'<p><strong>Troca Absoluta '+c.reviewedLevel+' · '+esc(c.cambuOffer)+'</strong></p>'+
      '<p>Oferta: '+esc(record.subject)+'</p><p>Pedido: '+esc(record.trigger)+'</p>'+
      '<button type=button data-tagmar-ritual=cambu-answer>Registrar resposta de Cambu</button>'});
}

export async function resolveRitualAction(message,sender,request){
  const parent=game.messages.get(request.parentId);
  const origin=parent?.getFlag(MODULE_ID,'castRequest'),item=origin?.itemUuid&&await fromUuid(origin.itemUuid);
  if(!parent||!item?.actor)throw Error('A evocação original está indisponível.');
  if(request.kind==='natural-cancel'){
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
    if(reply==='accepted'&&request.confirm!==true)throw Error('Confirme o cumprimento do requisito da oferta.');
    await parent.update({['flags.'+MODULE_ID+'.cambuOffer']:{...offer,status:reply,answer},
      content:'<p><strong>Troca Absoluta '+offer.level+'</strong></p><p>Oferta: '+esc(offer.offer)+'</p>'+
        '<p>Pedido: '+esc(offer.wish)+'</p><p>Resposta de Cambu: '+esc(answer)+'</p>'+
        (reply==='accepted'?'<p>Troca autorizada. A mestragem entrega a concessão e resolve a oferenda.</p>':'')});
  }
  await message.update({[status]:'done',content:'<p>Registro do ritual atualizado.</p>'});
}

export function registerPairRituals(){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    for(const button of html.querySelectorAll('[data-tagmar-ritual]')){
      const kind=button.dataset.tagmarRitual,cambu=kind==='cambu-answer';
      if(cambu&&!game.user.isGM){button.hidden=true;continue;}
      button.addEventListener('click',async()=>{
        button.disabled=true;
        try{
          const answer=await foundry.applications.api.DialogV2.confirm({window:{title:cambu?'Resposta de Cambu':'Encerrar Ambiente Natural'},
            content:cambu?'<label>Resposta<select name=reply><option value=accepted>Aceitar</option><option value=counter>Contraproposta</option><option value=rejected>Recusar</option></select></label>'+
              '<label>Decisão<textarea name=answer maxlength=1600 required></textarea></label>'+
              '<label><input name=confirm type=checkbox> Confirmei o valor e o porte ou, no nível 20, a participação voluntária</label>':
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
