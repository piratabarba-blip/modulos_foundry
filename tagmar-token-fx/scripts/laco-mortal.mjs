import {fxEnabled} from './fx-enabled.mjs';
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
  const priest=item.actor,fx=c.mortalBond;
  const custom=fx.editable&&fxEnabled();
  const valid=a=>custom?Boolean(a):eligible(a);
  const permanent=custom?fx.permanent:c.reviewedLevel===10;
  const price=custom?(fx.pay?fx.price:0):50;
  const distinct=new Map(targets.map(token=>[token?.actor?.uuid,token]));
  if(!karma||!valid(priest)||distinct.size!==targets.length||!targets.length||targets.length>c.mortalBond.cap||
    targets.some(token=>!valid(token?.actor)||token.actor.uuid===priest.uuid))
    throw Error('Marque as fichas de criaturas vivas que receberão o laço.');
  const gold=priest.system.dinheiro?.mo;
  if(price&&!(gold>=price))throw Error('O ritual exige '+price+' moedas de ouro.');
  const pairs=targets.map(token=>({token,id:foundry.utils.randomID()}));
  const written=[];
  await message.update({[status]:'running'});
  try{
    for(const {token,id} of pairs){
      const data={reviewedLevel:c.reviewedLevel,mortalBond:{id,priest:priest.uuid,recipient:token.actor.uuid,
        force:karma.force,permanent,...(custom?{editable:true,group:message.id,members:[priest.uuid,...distinct.keys()],daily:fx.daily,vision:fx.vision,reverse:fx.reverse,cast:fx.cast}:{})},markerKey:id,
        ...(permanent?{effectCondition:'Até restar apenas um vivo'}:{duration:c.duration,unit:c.unit,longDuration:true})};
      const note=custom?c.effectNote:'A visão depende dos últimos momentos em que o envolvido ainda está vivo, já com dano na EF.';
      for(const [who,doc,peer] of [[priest,source,token.actor],[token.actor,token,priest]]){
        await applyMarker(who,item,{...data,effectName:'Laço Mortal · '+peer.name,effectNote:note},doc.object,message.id,message.whisper);
        const effect=who.effects.find(entry=>timer(entry)?.mortalBond?.id===id);
        if(!effect)throw Error('O laço não pôde ser registrado em '+who.name+'.');
        written.push(effect);
      }
    }
    await pay(priest,karma,price?{'system.dinheiro.mo':gold-price}:{});
  }catch(error){
    for(const mark of written)await mark.delete();
    throw error;
  }
  const list=pairs.map(({id,token})=>'<li>'+esc(token.actor.name)+
    (custom&&!fx.daily?'':' <button type="button" data-tagmar-mortal-message="'+id+'">Enviar mensagem telepática</button>')+
    (custom&&!fx.vision?'':' <button type="button" data-tagmar-mortal-vision="'+id+'">Registrar visão</button>')+'</li>').join('');
  await message.update({[status]:'done',content:'<p>Laço Mortal '+c.reviewedLevel+' · '+(custom?esc(c.effectNote):'ritual de 50 M.O.')+'</p><ul>'+list+'</ul>'});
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
    const count=link.messageDay===today()?(link.sent??1):0;
    if(count>=(link.daily??1))throw Error('Mensagens diárias deste laço esgotadas.');
    const text=String(request.messageText??'').trim();
    if(!text||text.length>1500)throw Error('Informe a mensagem em até 1.500 caracteres.');
    await mark.update({[markPath+'.mortalBond.messageDay']:today(),[markPath+'.mortalBond.sent']:count+1});
    await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:priest}),whisper:[...new Set([...gmIDs(),...owners(priest),...owners(recipient)])],
      content:'<p><strong>Laço Mortal · mensagem telepática</strong></p><p>'+esc(text)+'</p>'});
  }else{
    if(link.vision===false)throw Error('Visões desativadas neste elo.');
    if(!sender.isGM)throw Error('Somente a mestragem pode registrar a visão dos últimos momentos.');
    const reverse=request.reverse===true;
    const dying=reverse?priest:recipient,witness=reverse?recipient:priest;
    const vitals=dying.system[efKey(dying)];
    if(!link.editable&&(!vitals||vitals.value>=vitals.max||dead(dying)))throw Error('A visão exige uma criatura ainda viva e com dano na EF.');
    const ids=[...new Set([...gmIDs(),...owners(witness)])];
    const result=reverse&&link.reverse!==false?await spellResistance(recipient,link.force,'Magía',{whisper:ids}):null;
    const detail=result?.success===true?'Resistiu à visão, mas sabe da morte.':
      reverse?'Recebe a visão dos últimos momentos do evocador.':link.cast===false?'Recebe a visão.':'Recebe a visão. Durante este momento, pode evocar como se estivesse ao lado do alvo. A mestragem define a posição da evocação.';
    await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:dying}),whisper:ids,
      content:'<p><strong>Laço Mortal · '+esc(dying.name)+'</strong></p><p>'+detail+'</p>'});
  }
  await message.update({[status]:'done',content:'<p>Ação de Laço Mortal concluída.</p>'});
}

const inLab=()=>fxEnabled();
const aliveMark=e=>{
  const t=timer(e),now=t?.clock==='world'?game.time.worldTime:calendarNow(game);
  return t?.localBond&&!e.disabled&&!e.isSuppressed&&!t.expired&&(!Number.isFinite(t.endsAt)||now==null||now<t.endsAt);
};
export function bondActions(bond){
  if(!inLab()||(!bond?.death&&!bond?.change))return '';
  return '<button type="button" data-lab-link="'+bond.kind+'">'+(bond.death?'Registrar morte no local':'Mudar missão')+'</button>';
}

export async function localBondAction({item,sender,request,message,applyMarker}){
  if(!inLab()||!sender?.isGM||!item?.actor)throw Error('Ação reservada à mestragem do Laboratório.');
  const parent=game.messages.get(request.bondMessage),cast=parent?.getFlag(MODULE_ID,'castRequest');
  if(!cast||cast.status!=='done'||cast.itemUuid!==item.uuid)throw Error('Confira a evocação de origem.');
  const link=parent.getFlag(MODULE_ID,'sourceRequestId')??parent.id;
  const scene=game.scenes.get(request.sceneId),token=scene?.tokens.get(request.subjectId);
  const actor=token?.actor;
  if(!actor)throw Error('Marque um alvo com ficha.');
  const task=request.kind==='lab-mission';
  const origin=task?actor:item.actor;
  const mark=origin.effects.find(e=>aliveMark(e)&&timer(e).source===item.uuid&&timer(e).localBond.link===link);
  const data=mark&&timer(mark),bond=data?.localBond;
  if(!bond||(task?!bond.change:!bond.death))throw Error('Este efeito não está mais disponível para a ficha escolhida.');
  await message.update({[status]:'running'});
  if(task){
    const subject=String(request.mission??'').trim();
    if(!subject||subject.length>500)throw Error('Descreva a missão em até 500 caracteres.');
    await mark.update({[markPath+'.note']:bond.note+' Missão: '+subject});
    await message.update({[status]:'done',content:'<p>Nova missão de '+esc(actor.name)+': '+esc(subject)+'</p>'});
    return;
  }
  const result=bond.roll?await spellResistance(actor,bond.force,'Magía',{whisper:message.whisper}):null;
  if(bond.roll&&typeof result?.success!=='boolean')throw Error('Confira a RM antes de repetir.');
  if(!aliveMark(mark)||timer(mark).localBond.link!==link)throw Error('A assombração terminou.');
  if(!result?.success)await applyMarker(actor,item,{reviewedLevel:bond.level,
    markerKey:'haunted-'+link,effectName:'Assombração · '+bond.site,
    effectNote:bond.remind?'Permanece ligada ao local até o término da magia.':'Vínculo com o local.',
    hauntedBy:link,unit:'seconds',duration:1,longDuration:true},token.object,message.id,message.whisper,{endsAt:data.endsAt,clock:data.clock});
  await message.update({[status]:'done',content:'<p>'+esc(actor.name)+' · '+(result?.success?'resistiu e ficou livre.':(bond.roll?'falhou na RM':'sem RM')+' · vinculada a '+esc(bond.site)+'.')+'</p>'});
}
export async function endGuardian(actor,state,applyMarker){
  if(!inLab()||!state.localBond?.statue)return;
  const item=await fromUuid(state.source);if(!item)return;
  const token=fromUuidSync(state.localBond.token);
  await applyMarker(actor,item,{reviewedLevel:state.localBond.level,markerKey:'fallen-guardian',useKey:'libertacao-estatua',
    effectName:'Libertação · Estátua',effectCondition:'Até reanimar ou remover o efeito',
    globalMovementBlock:state.localBond.lock,effectNote:'Missão encerrada. A mesa decide a reanimação.'},
    token?.object,null,[],{});
}
function registerLocalBonds(enqueue,isGM){
  if(!inLab())return;
  const clear=e=>{
    const bond=timer(e)?.localBond;
    if(!isGM()||!bond?.death)return;
    void enqueue(async()=>{
      for(const a of actorList().values())for(const echo of a.effects){
        if(!echo.disabled&&timer(echo)?.hauntedBy===bond.link)await echo.update({disabled:true,[markPath+'.expired']:true});
      }
    });
  };
  Hooks.on('deleteActiveEffect',clear);
  Hooks.on('updateActiveEffect',e=>{if(e.disabled)clear(e)});
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const spell=message.getFlag(MODULE_ID,'castRequest');
    if(spell?.status!=='done')return;
    for(const btn of html.querySelectorAll('[data-lab-link]')){
      if(!game.user.isGM){btn.hidden=true;continue}
      btn.addEventListener('click',async()=>{
        btn.disabled=true;
        try{
          const who=[...game.user.targets];
          if(who.length!==1||!who[0].actor)throw Error('Marque um alvo na cena.');
          const task=btn.dataset.labLink==='task';
          const answer=await foundry.applications.api.DialogV2.confirm({
            window:{title:(task?'Mudar missão · ':'Registrar morte · ')+who[0].name},
            content:task?'<label>Nova missão<textarea name="mission" maxlength="500" required></textarea></label>':'<p>Verificar a ligação de '+esc(who[0].name)+' com o local assombrado?</p>',
            yes:{callback:(_event,d)=>({mission:d.form.elements.mission?.value})}});
          if(!answer)return;
          await ChatMessage.create({whisper:gmIDs(),content:'<p>Aguardando a mesa.</p>',flags:{[MODULE_ID]:{castRequest:{
            kind:task?'lab-mission':'lab-death',itemUuid:spell.itemUuid,sceneId:who[0].document.parent.id,subjectId:who[0].id,
            bondMessage:message.id,...answer,status:'pending'}}}});
        }catch(e){ui.notifications.error(e.message)}
        finally{btn.disabled=false}
      });
    }
  });
}

export function registerMortalBond(enqueue,isGM){
  registerLocalBonds(enqueue,isGM);
  const unlink=e=>{
    const data=timer(e),f=data?.mortalBond;
    if(!isGM()||!f?.editable||data.expired)return;
    void enqueue(async()=>{
      const peer=fromUuidSync(e.parent.uuid===f.priest?f.recipient:f.priest);
      const other=peer?.effects.find(x=>active(x)&&timer(x).mortalBond.id===f.id);
      if(other)await other.update({disabled:true,[markPath+'.expired']:true});
    });
  };
  Hooks.on('deleteActiveEffect',unlink);
  Hooks.on('updateActiveEffect',e=>{if(e.disabled)unlink(e)});
  const end=actor=>{
    if(!isGM()||!dead(actor))return;
    void enqueue(async()=>{
      for(const mark of actor.effects.filter(active)){
        const link=timer(mark).mortalBond;
        for(const other of actorList().values())for(const echo of other.effects.filter(active)){
          const relation=timer(echo).mortalBond;
          if(link.editable&&link.permanent){
            if(relation.group!==link.group)continue;
            const alive=link.members.filter(id=>{const a=fromUuidSync(id);return a&&!dead(a)&&a.effects.some(e=>active(e)&&timer(e).mortalBond.group===link.group)});
            if(alive.length>1&&other.uuid!==actor.uuid&&relation.recipient!==actor.uuid)continue;
            await echo.update({disabled:true,[markPath+'.expired']:true});
          }else if(relation.id===link.id||!link.permanent&&relation.priest===actor.uuid)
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
          const fields=vision?'<label><input type=checkbox name=reverse> A visão é da morte do evocador</label>':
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
