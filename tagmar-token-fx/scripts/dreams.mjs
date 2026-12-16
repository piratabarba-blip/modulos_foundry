import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const esc=value=>foundry.utils.escapeHTML(String(value));
const flag='flags.'+MODULE_ID+'.spellTimer';
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const asleep=actor=>actor.statuses.has('sleep');
const actorOk=actor=>actor?.documentName==='Actor'&&['NPC','Personagem'].includes(actor.type);
const now=state=>state.clock==='world'?game.time.worldTime:calendarNow(game);
const current=effect=>{
  const state=timer(effect);
  return state&&!effect.disabled&&!state.expired&&(!Number.isFinite(state.endsAt)||now(state)<state.endsAt);
};
const owner=(actor,user)=>user.isGM||actor.testUserPermission(user,'OWNER');
const recipients=(...actors)=>game.users.filter(user=>user.isGM||actors.some(actor=>actor&&owner(actor,user))).map(user=>user.id);
const button=(action,id,actor,label)=>'<button type="button" data-dream-action="'+action+'" data-dream-cast="'+esc(id)+'" data-dream-actor="'+esc(actor??'')+'">'+label+'</button>';

export function dreamRecipientField(item){
  const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const token of game.user.targets)if(token.actor&&(game.user.isGM||!token.document.hidden))actors.set(token.actor.uuid,token.actor);
  const choices=[...actors.values()].filter(actor=>actorOk(actor)&&actor.uuid!==item.actor.uuid&&
    actor.testUserPermission(game.user,'OBSERVER')).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  return '<label>Destinatários conhecidos<select multiple size="5" data-dream-recipients>'+
    choices.map(actor=>'<option value="'+esc(actor.uuid)+'">'+esc(actor.name)+'</option>').join('')+'</select></label>';
}

export async function dreamRecipients(input,caster,sender,max){
  if(!Array.isArray(input)||!input.length||input.length>max||new Set(input).size!==input.length||
    input.some(id=>typeof id!=='string'||id.length>200))throw Error('Escolha de 1 a '+max+' destinatário(s) conhecido(s).');
  const actors=await Promise.all(input.map(id=>fromUuid(id)));
  if(actors.some(actor=>!actorOk(actor)||actor.uuid===caster.uuid||!actor.testUserPermission(sender,'OBSERVER')))
    throw Error('Escolha destinatários válidos aos quais você tem acesso.');
  return actors;
}

export async function queueDreams(item,c,actors,message,applyMarker){
  for(const actor of actors)await applyMarker(actor,item,{
    ...c,markerKey:'dream-'+message.id,effectName:item.name+' · Aguardando sono',
    effectNote:'Entrega privada ao adormecer.',effectCondition:'Quando o destinatário voltar a dormir'
  },null,message.id,message.whisper,{dream:{kind:c.dream.kind,phase:'waiting',castId:message.id,
    seconds:c.dream.seconds,waitWake:asleep(actor)}});
  return '<p>'+actors.length+' destinatário(s) aguardando o próximo sono.</p>'+
    (c.dream.kind==='message'?'':button('speak',message.id,item.actor.uuid,'Falar no sonho'))+
    button('end',message.id,item.actor.uuid,'Encerrar mensagem dos sonhos');
}

function dreamCommandMarker(c,source,force,castId){
  return {kind:'command',phase:'active',castId,source:source.actor.uuid,force,level:c.reviewedLevel,renew:c.dream.renew??c.reviewedLevel>1,harmSave:c.dream.harmSave??c.reviewedLevel<9,requiresSleep:!c.dream.tableSleep};
}

export function assertSleeping(tokens){
  if(!tokens.length||tokens.some(token=>!asleep(token.actor)))throw Error('Marque somente criaturas que já estejam dormindo.');
}

function marker(actor,id){
  return actor?.effects.find(effect=>current(effect)&&timer(effect)?.dream?.castId===id);
}

async function activateConversation(effect,phase){
  const state=timer(effect),dream=state.dream,started=now(state);
  if(!Number.isFinite(started))throw Error('O relógio do sonho está indisponível.');
  await effect.update({name:'Mensagem dos Sonhos · '+(dream.kind==='meeting'?'Reunião':'Conversa'),
    [flag+'.dream.phase']:phase,[flag+'.endsAt']:started+dream.seconds,[flag+'.condition']:null,
    'duration.startTime':game.time.worldTime,'duration.seconds':dream.seconds});
}

async function reconcile(actor){
  if(!actorOk(actor))return;
  const sleeping=asleep(actor);
  for(const effect of [...actor.effects]){
    const state=timer(effect),dream=state?.dream;
    if(!dream||!current(effect))continue;
    if(dream.phase!=='waiting'){
      if(!sleeping&&dream.requiresSleep!==false)await effect.delete();
      continue;
    }
    if(dream.waitWake){
      if(!sleeping)await effect.update({[flag+'.dream.waitWake']:false});
      continue;
    }
    if(!sleeping)continue;
    const cast=game.messages.get(dream.castId);
    const request=cast?.getFlag(MODULE_ID,'castRequest');
    if(request?.status!=='done')continue;
    const item=await fromUuid(request.itemUuid);
    if(!item?.actor||!request.dreamRecipients.includes(actor.uuid)){await effect.delete();continue;}
    const topic=esc(request.record.subject);
    let content;
    if(dream.kind==='message'){
      await effect.delete();
      content='<p><strong>'+esc(item.actor.name)+'</strong> apareceu no seu sonho.</p><p>'+topic+'</p>';
    }else if(dream.kind==='meeting'){
      await effect.update({name:'Mensagem dos Sonhos · Convite',[flag+'.dream.phase']:'invite'});
      content='<p>'+esc(item.actor.name)+' convida você a entrar pela porta do sonho.</p><p>'+topic+'</p>'+
        button('join',cast.id,actor.uuid,'Entrar na reunião');
    }else{
      await activateConversation(effect,'active');
      content='<p>Conversa onírica com '+esc(item.actor.name)+' por até '+(dream.seconds/60)+' minuto(s).</p><p>'+topic+'</p>'+
        button('speak',cast.id,actor.uuid,'Falar no sonho');
    }
    await ChatMessage.create({user:game.user.id,speaker:{alias:'Sonho'},whisper:recipients(actor),content});
  }
}

async function resolveAction(message,request){
  const sender=game.users.get(message.author?.id??message.user?.id);
  const cast=game.messages.get(request.castId),castRequest=cast?.getFlag(MODULE_ID,'castRequest');
  const item=castRequest?.status==='done'?await fromUuid(castRequest.itemUuid):null;
  const actor=typeof request.actorUuid==='string'?await fromUuid(request.actorUuid):null;
  if(!sender||!item?.actor||!actorOk(actor)||(request.action!=='order'&&!owner(actor,sender)))throw Error('Ação de sonho sem permissão.');
  const effect=marker(actor,cast.id),dream=effect&&timer(effect).dream;
  const isCaster=actor.uuid===item.actor.uuid;
  if(request.action==='order'){
    if(!owner(item.actor,sender)||!dream||dream.kind!=='command'||!(dream.renew??dream.level>1)||(dream.requiresSleep!==false&&!asleep(actor)))throw Error('A ordem não pode ser renovada.');
    const text=String(request.text??'').trim();
    if(!text||text.length>500)throw Error('Escreva uma ordem de até 500 caracteres.');
    if(request.harm===true&&(dream.harmSave??dream.level<9)){
      const save=await spellResistance(actor,dream.force,'Magía',{whisper:recipients(actor,item.actor)});
      if(typeof save?.success!=='boolean')throw Error('A RM não retornou um resultado.');
      if(save.success){await effect.delete();return 'O alvo resistiu à nova ordem e se libertou.';}
    }
    await effect.update({[flag+'.note']:'Ordem atual: '+text});
    return 'Nova ordem registrada na ficha.';
  }
  if(!Array.isArray(castRequest.dreamRecipients)||
    (!isCaster&&!castRequest.dreamRecipients.includes(actor.uuid)))throw Error('Participante inválido.');
  const actors=(await Promise.all(castRequest.dreamRecipients.map(uuid=>fromUuid(uuid)))).filter(actorOk);
  if(request.action==='end'&&isCaster){
    for(const participant of actors){const link=marker(participant,cast.id);if(link)await link.delete();}
    return 'Comunicação encerrada.';
  }
  if(request.action==='join'){
    if(dream?.phase!=='invite'||dream.kind!=='meeting'||!asleep(actor))throw Error('O convite já terminou.');
    await activateConversation(effect,'active');
    await ChatMessage.create({user:game.user.id,speaker:{alias:'Sonho'},whisper:recipients(actor),
      content:'<p>Você entrou na reunião onírica por até 10 minutos.</p>'+button('speak',cast.id,actor.uuid,'Falar na reunião')});
    return 'Convite aceito.';
  }
  if(request.action!=='speak'||(!isCaster&&(dream?.phase!=='active'||!asleep(actor))))throw Error('A conexão onírica está encerrada.');
  const listeners=actors.filter(participant=>asleep(participant)&&timer(marker(participant,cast.id))?.dream?.phase==='active');
  const text=String(request.text??'').trim();
  if(!listeners.length||!text||text.length>2000)throw Error('Confira a mensagem e os participantes que ainda estão dormindo.');
  await ChatMessage.create({user:game.user.id,speaker:{alias:'Sonho'},whisper:recipients(item.actor,...listeners),
    content:'<p><strong>'+esc(actor.name)+'</strong> · '+esc(text)+'</p>'});
  return 'Mensagem entregue no sonho.';
}

function commandButtons(tokens,message){
  return tokens.map(token=>button('order',message.id,token.actor.uuid,'Dar nova ordem a '+esc(token.name))).join(' ');
}

export async function applyDreamCommand(item,c,tokens,source,message,record,force,applyMarker){
  const affected=[],rows=[];
  for(const token of tokens){
    const result=c.dream.rollRM===false?{success:false,waived:true}:await spellResistance(token.actor,force,'Magía',{whisper:message.whisper,card:message,token:token});
    if(typeof result?.success!=='boolean')throw Error('A RM não retornou um resultado.');
    if(!result.success){
      await applyMarker(token.actor,item,{...c,markerKey:'dream-command-'+message.id,effectNote:c.effectNote+' Ordem inicial: '+record.subject},
        token.object,message.id,message.whisper,{dream:{...dreamCommandMarker(c,source,force,message.id),requiresSleep:!c.dream.tableSleep||asleep(token.actor)}});
      affected.push(token);
    }
    rows.push('<p><strong>'+esc(token.name)+'</strong> · '+(result.success?'Passou na RM.':result.waived?'Ordem aceita sem RM.':'Falhou na RM. Ordem registrada em Efeitos.')+'</p>');
  }
  return rows.join('')+((c.dream.renew??c.reviewedLevel>1)?commandButtons(affected,message):'');
}

export function registerDreams(enqueue,primary){
  const watch=actor=>{
    if(actorOk(actor)&&primary()?.id===game.user.id&&actor.effects.some(effect=>timer(effect)?.dream))
      enqueue(()=>reconcile(actor));
  };
  Hooks.once('ready',()=>{
    if(primary()?.id!==game.user.id)return;
    const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
    for(const scene of game.scenes)for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
    for(const actor of actors.values())watch(actor);
  });
  Hooks.on('createActiveEffect',effect=>watch(effect.parent));
  Hooks.on('updateActiveEffect',effect=>watch(effect.parent));
  Hooks.on('deleteActiveEffect',effect=>watch(effect.parent));
  Hooks.on('updateActor',watch);
  Hooks.on('createChatMessage',message=>{
    if(primary()?.id!==game.user.id)return;
    const request=message.getFlag(MODULE_ID,'dreamAction');
    if(!request||request.status!=='pending')return;
    enqueue(async()=>{
      try{
        const outcome=await resolveAction(message,request);
        await message.update({['flags.'+MODULE_ID+'.dreamAction.status']:'done',content:'<p>'+esc(outcome)+'</p>'});
      }catch(error){
        await message.update({['flags.'+MODULE_ID+'.dreamAction.status']:'rejected',content:'<p>'+esc(error.message)+'</p>'});
      }
    });
  });
  Hooks.on('renderChatMessageHTML',(_message,html)=>{
    const root=html instanceof HTMLElement?html:html?.[0];
    for(const control of root?.querySelectorAll('[data-dream-action]')??[]){
      control.addEventListener('click',async()=>{
        const gm=primary();
        if(!gm){ui.notifications.warn('É necessário um mestre conectado.');return;}
        const action=control.dataset.dreamAction;
        const input=action==='order'||action==='speak'?await foundry.applications.api.DialogV2.prompt({
          window:{title:action==='order'?'Nova ordem':'Falar no sonho'},
          content:'<textarea name="dreamText" maxlength="'+(action==='order'?500:2000)+'" required></textarea>'+
            (action==='order'?'<label><input name="harm" type="checkbox"> A ordem pode ferir gravemente o alvo de forma direta</label>':''),
          ok:{callback:(_event,button)=>({text:button.form.elements.dreamText.value,harm:button.form.elements.harm?.checked??false})},
          rejectClose:false
        }):{};
        if(!input)return;
        await ChatMessage.create({user:game.user.id,whisper:[...new Set([gm.id,game.user.id])],content:'<p>Resolvendo ação no sonho.</p>',
          flags:{[MODULE_ID]:{dreamAction:{status:'pending',action,castId:control.dataset.dreamCast,
            actorUuid:control.dataset.dreamActor,...input}}}});
      });
    }
  });
}
