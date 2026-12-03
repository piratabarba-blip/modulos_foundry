import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {validLivingTarget} from './attack-aftermath.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const actorList=()=>new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const deadStatus=()=>CONFIG.specialStatusEffects?.DEFEATED??'dead';
const efKey=actor=>actor.type==='NPC'?'ef_npc':'ef';
const dead=actor=>actor.statuses.has(deadStatus())||actor.system[efKey(actor)]?.value<=-16;
const eligible=actor=>actor&&!dead(actor)&&validLivingTarget(actor);
const today=()=>Math.floor((calendarNow(game)??game.time.worldTime)/86400);
const active=effect=>{
  const state=timer(effect);
  const now=state?.clock==='world'?game.time.worldTime:calendarNow(game);
  return state?.mortalBond&&!effect.disabled&&!state.expired&&
    (!Number.isFinite(state.endsAt)||now===null||now<state.endsAt);
};
const gmIDs=()=>game.users.filter(user=>user.isGM).map(user=>user.id);
const owners=actor=>game.users.filter(user=>actor.testUserPermission(user,'OWNER')).map(user=>user.id);
const esc=value=>foundry.utils.escapeHTML(String(value));
const markPath='flags.'+MODULE_ID+'.spellTimer';
const status='flags.'+MODULE_ID+'.castRequest.status';

export async function applyMortalBond({item,c,source,targets,message,karma,pay,applyMarker}){
  const priest=item.actor;
  const distinct=new Map(targets.map(token=>[token?.actor?.uuid,token]));
  if(!karma||!eligible(priest)||distinct.size!==targets.length||!targets.length||targets.length>c.mortalBond.cap||
    targets.some(token=>!eligible(token?.actor)||token.actor.uuid===priest.uuid))
    throw Error('Marque as fichas de criaturas vivas que receberão o laço.');
  const gold=priest.system.dinheiro?.mo;
  if(!Number.isFinite(gold)||gold<50)throw Error('O ritual exige 50 moedas de ouro.');
  const pairs=targets.map(token=>({token,id:foundry.utils.randomID()}));
  const written=[];
  await message.update({[status]:'running'});
  try{
    for(const {token,id} of pairs){
      const data={reviewedLevel:c.reviewedLevel,mortalBond:{id,priest:priest.uuid,recipient:token.actor.uuid,
        force:karma.force,permanent:c.reviewedLevel===10},markerKey:id,
        ...(c.reviewedLevel===10?{effectCondition:'Até restar apenas um vivo'}:{duration:c.duration,unit:c.unit,longDuration:true})};
      const note='A visão depende dos últimos momentos em que o envolvido ainda está vivo, já com dano na EF.';
      for(const [who,doc,peer] of [[priest,source,token.actor],[token.actor,token,priest]]){
        await applyMarker(who,item,{...data,effectName:'Laço Mortal · '+peer.name,effectNote:note},doc.object,message.id,message.whisper);
        const effect=who.effects.find(entry=>timer(entry)?.mortalBond?.id===id);
        if(!effect)throw Error('O laço não pôde ser registrado em '+who.name+'.');
        written.push(effect);
      }
    }
    await pay(priest,karma,{'system.dinheiro.mo':gold-50});
  }catch(error){
    for(const mark of written)await mark.delete();
    throw error;
  }
  const list=pairs.map(({id,token})=>'<li>'+esc(token.actor.name)+' <button type="button" data-tagmar-mortal-message="'+id+'">Enviar mensagem telepática</button> <button type="button" data-tagmar-mortal-vision="'+id+'">Registrar visão</button></li>').join('');
  await message.update({[status]:'done',content:'<p>Laço Mortal '+c.reviewedLevel+' · ritual de 50 M.O.</p><ul>'+list+'</ul>'});
}

export async function resolveMortalBondAction(message,sender,request){
  const parent=game.messages.get(request.bondMessage),spell=parent?.getFlag(MODULE_ID,'castRequest');
  const item=spell?.itemUuid&&await fromUuid(spell.itemUuid);
  const priest=item?.actor;
  const mark=priest?.effects.find(effect=>active(effect)&&timer(effect).mortalBond.id===request.link);
  if(!mark||!priest)throw Error('Este Laço Mortal não está ativo.');
  const link=timer(mark).mortalBond;
  const recipient=await fromUuid(link.recipient);
  if(!recipient?.effects.some(effect=>active(effect)&&timer(effect).mortalBond.id===link.id))
    throw Error('O outro lado do laço não está ativo.');
  if(request.kind==='mortal-message'){
    if(!priest.testUserPermission(sender,'OWNER'))throw Error('Somente o sacerdote pode enviar mensagens pelo laço.');
    if(link.messageDay===today())throw Error('Este laço já levou a mensagem telepática de hoje.');
    const text=String(request.messageText??'').trim();
    if(!text||text.length>1500)throw Error('Informe a mensagem em até 1.500 caracteres.');
    await mark.update({[markPath+'.mortalBond.messageDay']:today()});
    await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:priest}),whisper:[...new Set([...gmIDs(),...owners(priest),...owners(recipient)])],
      content:'<p><strong>Laço Mortal · mensagem telepática</strong></p><p>'+esc(text)+'</p>'});
  }else{
    if(!sender.isGM)throw Error('Somente a mestragem pode registrar a visão dos últimos momentos.');
    const reverse=request.reverse===true;
    const dying=reverse?priest:recipient,witness=reverse?recipient:priest;
    const vitals=dying.system[efKey(dying)];
    if(!vitals||vitals.value>=vitals.max||dead(dying))throw Error('A visão exige uma criatura ainda viva e com dano na EF.');
    const ids=[...new Set([...gmIDs(),...owners(witness)])];
    const result=reverse?await spellResistance(recipient,link.force,'Magía',{whisper:ids}):null;
    const detail=result?.success===true?'Resistiu à visão, mas sabe da morte.':
      reverse?'Recebe a visão dos últimos momentos do sacerdote.':'Recebe a visão. Durante este momento, pode evocar como se estivesse ao lado do alvo. A mestragem define a posição da evocação.';
    await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:dying}),whisper:ids,
      content:'<p><strong>Laço Mortal · '+esc(dying.name)+'</strong></p><p>'+detail+'</p>'});
  }
  await message.update({[status]:'done',content:'<p>Ação de Laço Mortal concluída.</p>'});
}

export function registerMortalBond(enqueue,isGM){
  const end=actor=>{
    if(!isGM()||!dead(actor))return;
    void enqueue(async()=>{
      for(const mark of actor.effects.filter(active)){
        const link=timer(mark).mortalBond;
        for(const other of actorList().values())for(const echo of other.effects.filter(active)){
          const relation=timer(echo).mortalBond;
          if(relation.id===link.id||!link.permanent&&relation.priest===actor.uuid)
            await echo.update({disabled:true,[markPath+'.expired']:true});
        }
      }
    });
  };
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const spell=message.getFlag(MODULE_ID,'castRequest');
    if(spell?.status!=='done')return;
    for(const button of html.querySelectorAll('[data-tagmar-mortal-message],[data-tagmar-mortal-vision]')){
      const vision=!!button.dataset.tagmarMortalVision;
      if(vision&&!game.user.isGM){button.hidden=true;continue;}
      button.addEventListener('click',async()=>{
        button.disabled=true;
        try{
          const fields=vision?'<label><input type=checkbox name=reverse> A visão é da morte do sacerdote</label>':
            '<label>Mensagem<textarea name=messageText maxlength=1500 required></textarea></label>';
          const answer=await foundry.applications.api.DialogV2.confirm({window:{title:'Laço Mortal'},content:fields,
            yes:{callback:(_event,detail)=>({reverse:detail.form.elements.reverse?.checked,
              messageText:detail.form.elements.messageText?.value})}});
          if(!answer)return;
          await ChatMessage.create({whisper:[...new Set([game.user.id,...gmIDs()])],
            content:'<p>Laço Mortal · aguardando resolução.</p>',
            flags:{[MODULE_ID]:{castRequest:{kind:vision?'mortal-vision':'mortal-message',itemUuid:spell.itemUuid,
              bondMessage:message.id,link:button.dataset.tagmarMortalVision??button.dataset.tagmarMortalMessage,
              ...answer,status:'pending'}}}});
        }catch(error){ui.notifications.error(error.message);}
        finally{button.disabled=false;}
      });
    }
  });
  const onStatus=effect=>{
    if(!effect.disabled&&effect.parent?.documentName==='Actor'&&effect.statuses.has(deadStatus()))end(effect.parent);
  };
  Hooks.on('createActiveEffect',onStatus);
  Hooks.on('updateActiveEffect',onStatus);
  Hooks.on('updateActor',(actor,changes)=>{
    if(Object.hasOwn(foundry.utils.flattenObject(changes),'system.'+efKey(actor)+'.value'))end(actor);
  });
}
