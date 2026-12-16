import {MODULE_ID,edgeDistance} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const key='temporalTransposition';
const recordKey='temporalTranspositionHistory';
const timeKey='temporalTranspositionRound';
const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const label='Transposição Temporal';
const stamp=()=>calendarNow(game)??game.time.worldTime;
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const esc=text=>foundry.utils.escapeHTML(String(text));
const normalize=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const energy=(actor,part)=>part+(actor.type==='NPC'?'_npc':'');
const live=effect=>timer(effect)?.[key]&&!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const oldEvents=actor=>actor.getFlag(MODULE_ID,recordKey)??[];
const death=()=>CONFIG.specialStatusEffects?.DEFEATED??'dead';
function round(scene){
  const fight=game.combats.find(entry=>entry.started&&entry.scene?.id===scene?.id);
  return fight?fight.id+':'+fight.round:'tempo:'+Math.floor(stamp()/15);
}
function controllingScene(actor){
  const active=game.combat;
  if(active?.started&&active.combatants.some(row=>row.actor?.uuid===actor.uuid))return active.scene;
  return null;
}

export async function prepareTypedTransposition({item,source,c,message,karma,pay,applyMarker}){
  if(!karma)throw Error('Confirme o Karma da evocação.');
  const custom=typeof c.temporalTranspose==='object'?c.temporalTranspose:null;
  const actor=item.actor,previous=actor.effects.find(live),readyAt=stamp()+(custom?0:45);
  const running={id:message.id,readyAt,token:source.uuid,source:item.uuid,...(custom?{settings:custom,remaining:custom.uses,guidance:c.effectNote}:{})};
  const mark={...c,effectName:label,effectCondition:custom?c.effectCondition:'Até transpor um acontecimento ou evocar novamente',
    effectNote:custom?c.effectNote:'Disponível após três rodadas. Escolha o acontecimento na mesma rodada em que for presenciado.',
    temporalTransposition:running,markerKey:message.id};
  await pay(actor,karma);
  await applyMarker(actor,item,mark,source.object,message.id,message.whisper);
  if(previous)await previous.delete();
  const info=custom?' disponível. Usos: '+custom.uses+'.':' poderá ser usada após três rodadas.';
  await message.update({[status]:'done',content:'<p>'+label+info+'</p>'+
    '<button type="button" data-tagmar-transpose>Transpor acontecimento</button>'});
}

function sameRound(entry,scene){
  if(entry.round.startsWith('tempo:')&&round(scene).startsWith('tempo:'))return stamp()>=entry.at&&stamp()-entry.at<15;
  return entry.round===round(scene);
}
const direct=(actor,kind,value)=>({['system.'+energy(actor,kind)+'.value']:value});
const read=(actor,kind)=>Number(actor.system[energy(actor,kind)]?.value);
const max=(actor,kind)=>Number(actor.system[energy(actor,kind)]?.max);
const bound=(actor,kind,value)=>Math.min(max(actor,kind),kind==='eh'?Math.max(0,value):value);

async function adjustDeathVisual(actor){
  const should=read(actor,'ef')<=-16;
  if(actor.statuses.has(death())!==should)await actor.toggleStatusEffect(death(),{active:should});
}

async function moveEnergy(source,target,entry){
  const senderBefore={ef:read(source,'ef'),eh:read(source,'eh')};
  const victimBefore={ef:read(target,'ef'),eh:read(target,'eh')};
  if(!Object.values({...senderBefore,...victimBefore}).every(Number.isFinite))throw Error('Confira EF e EH nas duas fichas.');
  const undo=Object.fromEntries(['ef','eh'].map(kind=>[kind,bound(target,kind,victimBefore[kind]-(entry.delta[kind]??0))]));
  const afterEH=senderBefore.eh+(entry.delta.eh??0),overflow=Math.max(0,-afterEH);
  const after={eh:bound(source,'eh',afterEH),ef:bound(source,'ef',senderBefore.ef+(entry.delta.ef??0)-overflow)};
  const patches=(actor,value)=>({...direct(actor,'ef',value.ef),...direct(actor,'eh',value.eh)});
  const old=oldEvents(target);
  const options={tagmarTranspose:true,tagmarRewind:true};
  await target.update({...patches(target,undo),[path+recordKey]:old.filter(row=>row.id!==entry.id)},options);
  try{await source.update(patches(source,after),options);}
  catch(error){await target.update({...patches(target,victimBefore),[path+recordKey]:old},options);throw error;}
  await adjustDeathVisual(target);
  await adjustDeathVisual(source);
}

function ordinaryEffect(actor,id,scene,current=true){
  const effects=actor.effects.filter(effect=>(effect.id===id||normalize(effect.name)===normalize(id))&&!effect.disabled);
  const effect=effects.length===1?effects[0]:null,recent=effect?.getFlag(MODULE_ID,timeKey);
  if(!effect||current&&(!recent||!sameRound(recent,scene)))throw Error(current?'Informe um efeito único aplicado nesta rodada.':'Informe um único efeito ativo.');
  const state=timer(effect);
  const internal=effect.flags?.[MODULE_ID]??{};
  const linked=state&&Object.keys(state).some(field=>!['clock','endsAt','startedAt','started','source','effectLevel','note','castId','markerKey','bonuses','adjustments','asleep','condition','name','invisible','expired','combatId','startedRound','duration','unit',
    'endedByRM','visualId','recurringRM','transformationId','castWorldTime','scenePoint'].includes(field)&&state[field]!=null);
  if(linked||state?.scenePoint||state?.recurringRM||state?.transformationId||Object.keys(internal).some(field=>![timeKey,'spellTimer','rewindEffectCreated'].includes(field)))
    throw Error('Este efeito está ligado a outra ficha, cena ou poder. Use Acontecimento narrativo e confirme a transferência pela mesa.');
  return effect;
}

async function moveCondition(source,effect){
  const data=effect.toObject();
  delete data._id;
  delete data._stats;
  const created=await source.createEmbeddedDocuments('ActiveEffect',[data]);
  if(created.length!==1)throw Error('A condição não pôde ser transferida.');
  try{await effect.delete();}catch(error){await created[0].delete();throw error;}
}

export async function transposeWitnessed({item,sender,request,message}){
  if(!sender||!item.actor.testUserPermission(sender,'OWNER'))throw Error('Apenas o evocador pode transpor o acontecimento.');
  const actor=item.actor,ready=actor.effects.find(effect=>live(effect)&&timer(effect)[key].id===request.original);
  const state=ready&&timer(ready)[key];
  if(!ready||stamp()<state.readyAt)throw Error('Aguarde a conclusão da evocação e use o encanto vigente.');
  const settings=state.settings,current=settings?.sameRound!==false;
  if(Number.isFinite(timer(ready).endsAt)&&stamp()>=timer(ready).endsAt)throw Error('Esta transposição já terminou.');
  const source=await fromUuid(state.token),token=await fromUuid(request.target);
  const target=token?.actor,scene=token?.parent;
  if(!source||!target||source.parent.id!==scene.id||source.actor.uuid!==actor.uuid||target.uuid===actor.uuid||token.hidden&&!sender.isGM)
    throw Error('Escolha outra criatura visível na cena.');
  const p=center(source),q=center(token);
  if(!p||!q)throw Error('Confira as posições na cena.');
  const range=settings?settings.range:2;
  const meters=range===1||range===1.5?edgeDistance(scene,source,token):Math.hypot(p.x-q.x,p.y-q.y)*scene.grid.distance/scene.grid.size;
  if(range!=null&&meters>range+0.001)throw Error('Deixe o alvo a até '+range+' m.');
  if(!settings&&request.confirm!==true)throw Error('Confirme que o evocador presenciou o acontecimento nesta rodada.');
  const text=String(request.subject??'').trim().slice(0,650);
  const [mode,...words]=text.split(/\s+/u),subject=words.join(' ');
  const category=({energia:'energy',efeito:'effect',narrativo:'story'})[normalize(mode)];
  if(category&&settings?.[category]===false)throw Error('Modalidade desativada para este efeito.');
  if(normalize(mode)==='energia'){
    const rows=oldEvents(target).filter(row=>!current||sameRound(row,scene));
    const row=subject?rows.find(row=>row.id===subject):rows.at(-1);
    if(!row)throw Error('Não há alteração elegível. Informe o código ou use o último acontecimento registrado.');
    await moveEnergy(actor,target,row);
  }else if(normalize(mode)==='efeito'){
    if(!subject)throw Error('Informe o nome do efeito recente.');
    await moveCondition(actor,ordinaryEffect(target,subject,scene,current));
  }else if(normalize(mode)==='narrativo'){
    if(!sender.isGM||!subject)throw Error('Somente a mestragem pode registrar a transposição narrativa.');
  }else throw Error('Escreva Energia, Efeito seguido de um nome, ou Narrativo seguido da descrição.');
  const remaining=(state.remaining??1)-1;
  if(!remaining)await ready.delete();
  else await ready.update({[path+'spellTimer.'+key+'.remaining']:remaining,[path+'spellTimer.note']:'Usos restantes: '+remaining+'. '+(state.guidance??'')});
  const history=actor.getFlag(MODULE_ID,key+'.history')??[];
  await actor.setFlag(MODULE_ID,key+'.history',[...history,{time:stamp(),from:target.uuid,event:text}].slice(-40));
  await message.update({[status]:'done',content:'<p>'+label+' · '+esc(text)+' removido de '+esc(target.name)+
    ' e incorporado à história de '+esc(actor.name)+'. Usos restantes: '+remaining+'.</p>'});
}

export function registerTransposition(){
  Hooks.on('preUpdateActor',(actor,change,options)=>{
    if(options.tagmarTranspose||options.tagmarRewind)return;
    const flat=foundry.utils.flattenObject(change),delta={};
    for(const part of ['ef','eh']){
      const key='system.'+energy(actor,part),next=flat[key+'.value'],previous=read(actor,part);
      if(Number.isFinite(next)&&Number.isFinite(previous)&&next!==previous&&!Object.hasOwn(flat,key+'.max'))delta[part]=next-previous;
    }
    if(Object.keys(delta).length)foundry.utils.setProperty(change,path+recordKey,[...oldEvents(actor),
      {id:foundry.utils.randomID(),at:stamp(),round:round(controllingScene(actor)),delta}].slice(-10));
  });
  Hooks.on('preCreateActiveEffect',effect=>{
    if(effect.parent?.documentName==='Actor')effect.updateSource({[path+timeKey]:{at:stamp(),round:round(controllingScene(effect.parent))}});
  });
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const button=html.querySelector('[data-tagmar-transpose]');
    if(!button)return;
    button.addEventListener('click',async()=>{
      const item=await fromUuid(message.getFlag(MODULE_ID,'castRequest')?.itemUuid);
      const selected=Array.from(game.user.targets);
      if(!item?.isOwner||selected.length!==1){ui.notifications.warn('Marque uma criatura.');return;}
      const ready=item.actor?.effects.find(e=>live(e)&&timer(e)[key].id===message.id);
      if(!ready){ui.notifications.warn('Esta transposição já terminou.');return}
      const state=timer(ready)[key],s=state.settings;
      const modes=s?[s.energy&&['Energia','Alteração de EF ou EH'],s.effect&&['Efeito','Efeito na ficha'],
        s.story&&game.user.isGM&&['Narrativo','Acontecimento narrativo']].filter(Boolean):null;
      if(s&&!modes.length){ui.notifications.warn('O mestre registra este acontecimento.');return}
      const content=s?'<p>Usos restantes: '+state.remaining+'. '+(s.sameRound?'Acontecimentos desta rodada.':'')+'</p>'+
        '<label>Acontecimento<select name="eventKind">'+modes.map(([id,text])=>'<option value="'+id+'">'+text+'</option>').join('')+'</select></label>'+
        '<label><span data-event-help></span><input name="event" maxlength="600"></label>':
        '<label>Acontecimento <input name="event" required placeholder="Energia, Efeito Nome, ou Narrativo descrição"></label>'+
        '<label><input type="checkbox" name="confirm"> Presenciei o acontecimento nesta rodada.</label>';
      const subject=await foundry.applications.api.DialogV2.prompt({window:{title:label},content,
        render:(_,dialog)=>{
          if(!s)return;
          const kind=dialog.element.querySelector('[name=eventKind]'),field=dialog.element.querySelector('[name=event]');
          const update=()=>{
            field.value='';field.required=kind.value!=='Energia';
            dialog.element.querySelector('[data-event-help]').textContent=({Energia:'Código opcional. Deixe vazio para usar a alteração mais recente.',
              Efeito:'Nome do efeito na ficha',Narrativo:'Descreva o acontecimento'})[kind.value];
          };
          kind.addEventListener('change',update);update();
        },
        ok:{label:'Transpor',callback:(_event,action)=>{
          const inputs=action.form.elements;
          return {subject:((s?inputs.eventKind.value+' ':'')+inputs.event.value).trim(),confirm:inputs.confirm?.checked};
        }},
        rejectClose:false});
      if(!subject)return;
      await ChatMessage.create({content:'<p>Aguardando aplicação da transposição.</p>',whisper:message.whisper,
        flags:{[MODULE_ID]:{castRequest:{kind:'witnessed-transposition',status:'pending',itemUuid:item.uuid,original:message.id,sceneId:selected[0].document.parent.id,target:selected[0].document.uuid,...subject}}}});
    });
  });
}
