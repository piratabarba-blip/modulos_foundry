import {SPELL_UNITS} from './cast-rules.mjs';
import {edgeDistance} from './core.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';



const status='flags.'+MODULE_ID+'.castRequest.status';
const requestOf=card=>card.getFlag(MODULE_ID,'castRequest');
const clock=()=>calendarNow(game)??game.time.worldTime;
const flagPath='flags.'+MODULE_ID+'.';
const esc=value=>foundry.utils.escapeHTML(String(value??''));
const roundSeconds=15;
const flags={invasion:'mindInvasion',story:'realStory'};
const eh=actor=>actor.type==='NPC'?'eh_npc':'eh';
const ef=actor=>actor.type==='NPC'?'ef_npc':'ef';
const owners=actor=>game.users.filter(user=>user.isGM||actor.testUserPermission(user,'OWNER')).map(user=>user.id);
const scenesActors=()=>new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const conscious=actor=>actor&&!['dead','unconscious','sleep'].some(state=>actor.statuses.has(state))&&actor.system[ef(actor)]?.value>=-10;
const closeEnough=(scene,from,to,range)=>from&&to&&edgeDistance(scene,from,to,{elevation:true})<=range+0.001;
const button=(action,label)=>'<button type=button data-tagmar-mind="'+action+'">'+label+'</button>';

export async function beginInvasion({item,c,source,target,message,karma,pay,applyMarker}){
  const owner=item.actor,victim=target?.actor;
  if(!karma||!victim)throw Error('Selecione um alvo com ficha.');
  if(!c.mindOptions&&(!conscious(victim)||victim.uuid===owner.uuid||victim.system.atributos?.INT<0))
    throw Error('Marque uma criatura inteligente e consciente, imobilizada pela mesa.');
  if(owner.getFlag(MODULE_ID,flags.invasion))throw Error('Já existe uma Invasão Mental ativa nesta ficha.');
  const now=clock(),id=message.id,session={id,item:item.uuid,owner:owner.uuid,victim:victim.uuid,
    sourceId:source.id,targetId:target.id,sceneId:source.parent.id,level:c.reviewedLevel,started:now,ends:now+c.duration*(SPELL_UNITS[c.unit]??roundSeconds),
    options:c.mindOptions??null,range:c.range??1.5,limitRange:c.limitRange!==false,
    force:karma.force,resisted:false,lastRound:-1,whisper:message.whisper};
  await message.update({[status]:'running'});
  await pay(owner,karma,{[flagPath+flags.invasion]:session});
  await applyMarker(victim,item,{...c,effectName:'Invasão Mental',markerKey:id,
    effectNote:'O alvo permanece consciente. Pode tentar RM para esconder cada resposta.'},target.object,id,message.whisper);
  await message.update({[status]:'done',content:'<p>Invasão Mental '+c.reviewedLevel+' · '+c.duration+' '+({rounds:'rodada(s)',seconds:'s',minutes:'min',hours:'h',days:'dia(s)',weeks:'semana(s)'}[c.unit]??'rodada(s)')+'.</p>'+
    button('invasion-question','Fazer uma pergunta')+' '+button('invasion-close','Encerrar a invasão')});
}

async function endInvasion(owner,state,applyMarker){
  const victim=await fromUuid(state.victim),item=await fromUuid(state.item);
  if(owner.getFlag(MODULE_ID,flags.invasion)?.id!==state.id)return;
  await owner.unsetFlag(MODULE_ID,flags.invasion);
  const mark=victim?.effects.find(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.markerKey===state.id);
  if(mark)await mark.delete();
  if(!state.resisted||!item||!victim)return;
  const {comaHours=24,fatigueHours=2}=state.options??{};
  const options={reviewedLevel:state.level,duration:comaHours,unit:'hours',effectName:'Coma · Invasão Mental',
    markerKey:state.id+'-coma',conditionStatus:'unconscious',blocksSpells:true,blocksTraining:true,blocksWeaponAttacks:true,blocksMovement:true,
    effectNote:'Coma profundo por '+comaHours+' h, sem despertar pelos meios normais.'};
  if(comaHours)await applyMarker(victim,item,options,null,state.id,state.whisper);
  if(fatigueHours)await applyMarker(owner,item,{...options,effectName:'Exaustão mental · Invasão Mental',
    markerKey:state.id+'-fatigue',conditionStatus:null,duration:fatigueHours,blocksMovement:false,blocksWeaponAttacks:false,
    effectNote:'Durante '+fatigueHours+' h não consegue se concentrar em magias ou tarefas difíceis.'},null,state.id,state.whisper);
}

export async function beginRealStory({item,c,source,targets,record,message,karma,pay,applyMarker}){
  if(!karma||!record?.subject)throw Error('Informe o combate que o bardo presenciou.');
  const seen=new Set(),scene=source.parent,affected=[];
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  for(const doc of targets){
    const actor=doc?.actor,category=actor?.flags?.tagmarSync?.categoryCode;
    if(!actor||seen.has(actor.uuid)||actor.uuid===item.actor.uuid||
      (!c.mindOptions&&c.reviewedLevel<20&&['AN','AD','AG','AO','MV'].includes(category)))continue;
    seen.add(actor.uuid);
    const rm=c.mindOptions?.rollRM===false?{success:false}:await spellResistance(actor,karma.force,'Magía',{whisper:message.whisper,card:message});
    if(rm?.success!==false)continue;
    affected.push({id:doc.id,actor:actor.uuid,role:null});
    await applyMarker(actor,item,{effectName:'Narrativa Real · incorporando personagem',reviewedLevel:c.reviewedLevel,
      effectCondition:c.effectCondition||'Até o fim da narrativa',markerKey:message.id,effectNote:'O dano da história afeta apenas a EH.'},
      doc.object,message.id,message.whisper);
  }
  await message.update({[status]:'done',[flagPath+flags.story]:{title:record.subject,item:item.uuid,level:c.reviewedLevel,
    affected,sceneId:scene.id,options:c.mindOptions??null,closed:false},content:'<p><strong>Narrativa Real '+c.reviewedLevel+'</strong> · '+esc(record.subject)+
      ' · '+affected.length+' ouvinte(s) incorporando personagens.</p>'+
    button('story-event','Registrar personagem ou dano narrado')+' '+button('story-close','Encerrar a narrativa')});
}

export async function resolveMindAction(message,sender,request,applyMarker){
  const card=game.messages.get(request.parentId),cast=card&&requestOf(card);
  const item=cast?.itemUuid&&await fromUuid(cast.itemUuid),owner=item?.actor;
  if(!owner)throw Error('O item original da magia está indisponível.');
  const action=String(request.action??'');
  if(action.startsWith('invasion-')){
    const state=owner.getFlag(MODULE_ID,flags.invasion);
    if(!state||state.id!==card.id||state.ends<=clock())throw Error('A invasão já terminou.');
    const victim=await fromUuid(state.victim),scene=game.scenes.get(state.sceneId);
    if(action!=='invasion-close'){
      if(!victim||(!state.options&&!conscious(victim)))throw Error('Confira a ficha do alvo.');
      if(state.limitRange!==false&&!closeEnough(scene,scene?.tokens.get(state.sourceId),scene?.tokens.get(state.targetId),state.range??1.5))
        throw Error('O alvo está fora do alcance da invasão.');
    }
    if(action==='invasion-close'&&owner.testUserPermission(sender,'OWNER')){
      await endInvasion(owner,state,applyMarker);
    }else if(action==='invasion-question'&&owner.testUserPermission(sender,'OWNER')){
      const index=Math.floor((clock()-state.started)/roundSeconds);
      const question=String(request.question??'').trim();
      if(!question||question.length>1000)throw Error('Informe a pergunta em até 1000 caracteres.');
      if(state.lastRound>=0&&index-state.lastRound<(state.options?.interval??1))throw Error('Aguarde o intervalo entre perguntas.');
      await owner.update({[flagPath+flags.invasion+'.lastRound']:index});
      await ChatMessage.create({whisper:[...new Set([...owners(owner),...owners(victim)])],
        flags:{[MODULE_ID]:{mindQuestion:{parentId:card.id,index,text:question,status:'open'}}},
        content:'<p><strong>Invasão Mental</strong> · '+esc(question)+'</p>'+button('invasion-answer','Responder à pergunta')});
    }else if(action==='invasion-answer'&&victim.testUserPermission(sender,'OWNER')){
      const prompt=game.messages.get(request.promptId),data=prompt?.getFlag(MODULE_ID,'mindQuestion');
      const answer=String(request.answer??'').trim();
      if(data?.parentId!==card.id||data.status!=='open'||!answer||answer.length>1200)
        throw Error('Confira a pergunta e a resposta da vítima.');
      const readers=[...new Set([...owners(owner),...owners(victim)])];
      const rm=request.resist===true?await victim._rollResistencia(state.force,'Magía',{whisper:readers}):null;
      if(request.resist===true){
        if(typeof rm?.success!=='boolean')throw Error('A RM da vítima precisa ser conferida.');
        await owner.update({[flagPath+flags.invasion+'.resisted']:true});
        const {loss=1,backlash=1,days=30}=state.options??{};
        if(loss&&rm.roll?.total===1&&!rm.success){
          const intellect=victim.system.atributos.INT;
          await victim.update({'system.atributos.INT':Number(intellect)-loss});
        }
        if(backlash&&rm.roll?.total===20){
          await applyMarker(owner,item,{reviewedLevel:state.level,duration:days,unit:'days',effectName:'Reação mental · Intelecto −'+backlash,
            markerKey:state.id+'-int',intPenalty:-backlash,effectNote:'O 20 natural reduz o Intelecto do evocador por '+days+' dia(s).'},
            null,state.id,readers);
        }
      }
      await prompt.update({[flagPath+'mindQuestion.status']:'answered',content:'<p>Invasão Mental · '+esc(data.text)+'</p><p>'+
        (rm?.success?'A vítima escondeu a resposta.':esc(answer))+'</p>'});
    }else throw Error('Você não controla este lado da Invasão Mental.');
  }else if(action.startsWith('story-')){
    const story=card.getFlag(MODULE_ID,flags.story);
    if(!sender.isGM||!story||story.closed)throw Error('Somente a mestragem pode decidir os papéis desta narrativa.');
    const index=story.affected.findIndex(entry=>entry.id===request.target);
    if(action==='story-event'){
      const info=story.affected[index],actor=info&&await fromUuid(info.actor);
      const role=String(request.role??'').trim(),damage=Number(request.damage);
      if(!actor||!role||role.length>100||!Number.isSafeInteger(damage)||damage<0||damage>10000)
        throw Error('Marque um ouvinte afetado e informe o papel e o dano da história.');
      const current=actor.system[eh(actor)]?.value;
      if(!Number.isFinite(current))throw Error('Confira a EH do personagem.');
      if(damage&&current>0){
        const after=Math.max(0,current-damage);
        await actor.update({['system.'+eh(actor)+'.value']:after});
        const {penalty=4,dayEnd=true,hours=24}=story.options??{};
        if(after===0&&penalty)await applyMarker(actor,item,{reviewedLevel:story.level,effectName:'Narrativa Real · Exaustão',
          duration:dayEnd?1:hours,unit:dayEnd?'days':'hours',dayEnd,markerKey:card.id+'-eh0',combatModifier:-penalty,skillModifier:-penalty,
          effectNote:'A EH zerada pela narrativa impõe −'+penalty+' em todas as ações '+(dayEnd?'até o fim do dia.':'por '+hours+' h.')},null,card.id,message.whisper);
      }
      const affected=story.affected.map((row,i)=>i===index?{...row,role}:row);
      await card.update({[flagPath+flags.story+'.affected']:affected});
    }else if(action==='story-close'){
      for(const info of story.affected){
        const actor=await fromUuid(info.actor);
        const mark=actor?.effects.find(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.markerKey===card.id);
        if(mark)await mark.delete();
      }
      await card.update({[flagPath+flags.story+'.closed']:true,content:'<p>Narrativa Real · '+esc(story.title)+' terminou.</p>'});
    }else throw Error('Ação de narrativa desconhecida.');
  }else throw Error('Ação mental desconhecida.');
  await message.update({[status]:'done',content:'<p>Ação registrada.</p>'});
}

export function registerMindStories(enqueue,isGM,applyMarker){
  const tick=()=>{
    if(!isGM())return;
    const now=clock();
    const expired=[...scenesActors().values()].filter(actor=>actor.getFlag(MODULE_ID,flags.invasion)?.ends<=now);
    if(expired.length)void enqueue(async()=>{
      for(const owner of expired){
        const state=owner.getFlag(MODULE_ID,flags.invasion);
        if(state?.ends<=clock())await endInvasion(owner,state,applyMarker);
      }
    });
  };
  for(const event of ['updateWorldTime','canvasReady'])Hooks.on(event,tick);
  Hooks.on('renderChatMessageHTML',(card,html)=>{
    for(const control of html.querySelectorAll('[data-tagmar-mind]')){
      const action=control.dataset.tagmarMind,story=action.startsWith('story-');
      if(story&&!game.user.isGM){control.hidden=true;continue;}
      control.addEventListener('click',async()=>{
        control.disabled=true;
        try{
          const prompt=card.getFlag(MODULE_ID,'mindQuestion'),parentId=prompt?.parentId??card.id;
          const target=Array.from(game.user.targets)[0]?.id;
          const fields=action==='invasion-question'?'<label>Pergunta<textarea name=question maxlength=1000 required></textarea></label>':
            action==='invasion-answer'?'<label>Resposta que a vítima conhece<textarea name=answer maxlength=1200 required></textarea></label><label><input name=resist type=checkbox> Tentar resistir</label>':
            action==='story-event'?'<label>Papel<input name=role maxlength=100 required></label><label>Dano na EH<input name=damage type=number min=0 step=1 value=0></label>':'<p>Confirmar encerramento?</p>';
          const answer=await foundry.applications.api.DialogV2.confirm({window:{title:story?'Narrativa Real':'Invasão Mental'},content:fields,
            yes:{callback:(_event,detail)=>Object.fromEntries([...detail.form.elements].filter(entry=>entry.name)
              .map(entry=>[entry.name,entry.type==='checkbox'?entry.checked:entry.value]))}});
          if(!answer)return;
          const origin=game.messages.get(parentId);
          await ChatMessage.create({whisper:[...new Set([game.user.id,...game.users.filter(user=>user.isGM).map(user=>user.id)])],
            content:'<p>Aguardando a resolução.</p>',flags:{[MODULE_ID]:{castRequest:{kind:'mind-story-action',status:'pending',
              action,parentId,promptId:prompt?card.id:undefined,target,itemUuid:requestOf(origin)?.itemUuid,...answer}}}});
        }catch(error){ui.notifications.error(error.message);}
        finally{control.disabled=false;}
      });
    }
  });
}
