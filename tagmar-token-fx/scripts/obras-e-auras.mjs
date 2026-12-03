import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {secondsToDayEnd} from './restoration-locks.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const root='flags.'+MODULE_ID+'.spellTimer';
const data=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const norm=value=>String(value??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const esc=value=>foundry.utils.escapeHTML(String(value??''));
const areaProfiles={1:[5,1],2:[10,4],4:[20,7],6:[40,10],8:[80,13],10:[160,16]};
const day=86400;
const world=()=>game.time.worldTime;
const active=effect=>{
  const timer=data(effect);
  if(!timer||effect.disabled||effect.isSuppressed||timer.expired)return false;
  const time=timer.clock==='world'?world():calendarNow(game);
  return !Number.isFinite(timer.endsAt)||Number.isFinite(time)&&time<timer.endsAt;
};
const living=actor=>['Personagem','NPC'].includes(actor?.type)&&!actor.statuses?.has(CONFIG.specialStatusEffects?.DEFEATED??'dead');
const distance=(scene,a,b)=>Math.hypot(a.x-b.x,a.y-b.y)*scene.grid.distance/scene.grid.size;
const seenBy=(token,sender)=>token?.actor&&token.object&&(sender.isGM||!token.hidden);
const selected=(scene,request,sender)=>[...new Map((request.artSelected??[]).map(id=>scene.tokens.get(id))
  .filter(token=>seenBy(token,sender)&&living(token.actor)).map(token=>[token.actor.uuid,token])).values()];
const blocked={blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,blocksMovement:true};
const fixedMarker='aura-ameacadora-exposicao';

function sceneFields(scene){
  const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
  return [...actors.values()].flatMap(actor=>[...actor.effects].flatMap(effect=>{
    const state=data(effect)?.ominousObject;
    if(!active(effect)||state?.kind!=='area'||state.scene!==scene.id)return [];
    const origin=state.tokenId?center(scene.tokens.get(state.tokenId)??{}):state.origin;
    return origin?[{effect,state,origin}]:[];
  })).sort((a,b)=>b.state.level-a.state.level||a.state.id.localeCompare(b.state.id));
}

async function registerWork({item,c,record,scene,source,sender,request,message,karma,pay,applyMarker}){
  if(!karma)throw Error('Informe o Karma do encantamento.');
  const {kind,action}=c.ominousArt,level=c.reviewedLevel;
  const candidates=scene.tokens.filter(token=>seenBy(token,sender)&&norm(token.name)===norm(record?.subject));
  const token=action==='place'?source:candidates.length===1?candidates[0]:null;
  if(!token)throw Error('Informe o nome de um único token para representar a obra.');
  const origin=action==='place'?request.origin:center(token);
  if(!origin||!Number.isFinite(origin.x)||!Number.isFinite(origin.y)||
     kind!=='horror'&&distance(scene,center(source),origin)>2.00001)throw Error('O objeto ou local deve estar ao toque.');
  const [radius,maximum]=kind==='area'?areaProfiles[level]:[0,0];
  const exempt=kind==='area'?selected(scene,request,sender).filter(target=>target.actor.uuid!==item.actor.uuid).map(target=>target.actor.uuid):[];
  if(exempt.length>maximum)throw Error('Escolha até '+maximum+' ficha(s) imunes no nível '+level+'.');
  const state={id:message.id,item:item.uuid,owner:item.actor.uuid,scene:scene.id,tokenId:action==='place'?null:token.id,
    origin:{x:origin.x,y:origin.y},kind,level,radius,exempt,force:karma.force,lastViewers:[],whisper:message.whisper,
    name:action==='place'?'Aura no local':token.name};
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  await applyMarker(token.actor,item,{...c,ominousObject:state,markerKey:message.id,effectName:item.name+' · '+state.name,
    ...(kind==='area'?{duration:7,unit:'days'}:{effectCondition:'Encantamento permanente'}),
    effectNote:kind==='area'?'Raio de '+radius+' m. Evocador e fichas escolhidas são imunes.':'Selecione a obra para aplicar o efeito aos alvos que a perceberem.'
  },token.object,message.id,message.whisper,{castKarma:karma.spent});
  if(kind==='area')await reconcileArea(scene,applyMarker);
  await message.update({[status]:'done',content:'<p>'+esc(state.name)+' recebeu '+esc(item.name)+' '+level+'.</p>'});
}

function findWork(scene,record,item,kind,level,sender){
  const tokens=scene.tokens.filter(token=>seenBy(token,sender)&&norm(token.name)===norm(record?.subject));
  if(tokens.length!==1)throw Error('Informe o nome de um único token de obra que esteja na cena.');
  const found=tokens[0].actor.effects.filter(effect=>{
    const state=data(effect)?.ominousObject;
    return active(effect)&&state?.owner===item.actor.uuid&&state.scene===scene.id&&state.tokenId===tokens[0].id&&
      state.kind===kind&&state.level===level;
  });
  if(found.length!==1)throw Error('Este token deve ter uma única obra ativa deste encanto e nível.');
  return found[0];
}

const exposure=(actor,state,phase)=>actor.effects.find(effect=>{
  const entry=data(effect)?.ominousExposure;
  return active(effect)&&entry?.id===state.id&&entry?.phase===phase;
});

function applyState(target,item,state,phase,rule,message,applyMarker){
  return applyMarker(target.actor,item,{reviewedLevel:state.level,markerKey:state.id+'-'+phase,
    useKey:state.id+'-'+phase,effectName:state.name+' · '+rule.label,
    ominousExposure:{id:state.id,phase,force:state.force,when:world()},...rule
  },target.object,message.id,message.whisper);
}

async function imageEffect(target,item,state,message,applyMarker){
  const answer=await spellResistance(target.actor,state.force,'Magía',{whisper:message.whisper,card:message,token:target});
  if(answer?.success!==false)return 'resistiu ao efeito.';
  const level=state.level,rounds=level===10?5:level<=2?1:level;
  await applyState(target,item,state,'watch',{label:'atenção fixada',duration:rounds,unit:'rounds',...blocked,
    wakeByDamage:true,effectNote:'Um ataque contra o alvo é surpresa parcial e interrompe a contemplação.'
  },message,applyMarker);
  if(level<=2||level===10){
    const extra=level===10?await spellResistance(target.actor,state.force,'Magía',{whisper:message.whisper,card:message,token:target}):{success:false};
    if(extra?.success===false)await applyState(target,item,state,'pending-penalty',{label:'penalidade após contemplação',
      effectCondition:'Depois da contemplação',effectNote:'A penalidade inicia quando acabar a contemplação.'
    },message,applyMarker);
  }
  return 'sem agir por '+rounds+' rodada(s).';
}

async function horrorEffect(target,item,state,message,applyMarker){
  const actor=target.actor,level=state.level,r=await spellResistance(actor,state.force,'Magía',{whisper:message.whisper,card:message});
  if(r?.success!==false)return 'resistiu ao Horror.';
  const penalty=async(value,duration,unit,phase='penalty')=>applyState(target,item,state,phase,
    {label:'penalidade',duration,unit,combatModifier:-value,skillModifier:-value},message,applyMarker);
  if(level===11)await penalty(2,1,'hours');
  if(level===13)await applyState(target,item,state,'near',{label:'medo leve',combatModifier:-4,skillModifier:-4,
    effectCondition:'Enquanto estiver próximo da obra'},message,applyMarker);
  if(level===15)await penalty(4,Math.max(1,secondsToDayEnd()),'seconds');
  if([15,17].includes(level))await applyState(target,item,state,'nightmare',{label:'próximo sono',
    effectCondition:'Até o próximo sono completo',effectNote:'Recupera apenas metade da EH no próximo sono.'},message,applyMarker);
  if([17,20].includes(level)){
    await applyState(target,item,state,'flee',{label:'pânico',effectCondition:'Até conseguir fugir do alcance da obra',
      conditionStatus:'fear',effectNote:level===20?'Larga o que carrega para fugir. Se encurralado, registre o choque.':'Corre para longe da obra.'},message,applyMarker);
    if(level===20)await penalty(4,7,'days');
  }
  if(level===30){
    await actor.setFlag(MODULE_ID,'horrorMemory.'+state.id,{at:world(),source:item.uuid,force:state.force});
    await applyState(target,item,state,'catatonia',{label:'catatonia',duration:7,unit:'days',conditionStatus:'stunned',...blocked},
      message,applyMarker);
  }
  return 'afetado pela obra.';
}

async function laterHorror(target,item,state,action,message,applyMarker){
  const actor=target.actor,level=state.level;
  if(action==='leave'){
    const mark=exposure(actor,state,level===13?'near':'flee');
    if(!mark)throw Error(target.name+' não está sob o efeito de proximidade.');
    await mark.delete();
    if(level===13)await applyState(target,item,state,'after',{label:'penalidade residual',duration:1,unit:'hours',
      combatModifier:-2,skillModifier:-2},message,applyMarker);
    return 'saiu do alcance.';
  }
  if(action==='shock'){
    const mark=exposure(actor,state,'flee');
    if(!mark)throw Error(target.name+' não está fugindo desta obra.');
    await mark.delete();
    await applyState(target,item,state,'shock',{label:'choque',duration:6,unit:'hours',conditionStatus:'unconscious',...blocked},
      message,applyMarker);
    return 'inconsciente por seis horas.';
  }
  const past=actor.getFlag(MODULE_ID,'horrorMemory.'+state.id);
  if(!past)throw Error('Não há lembrança registrada desta obra em '+target.name+'.');
  const days=Math.max(0,Math.floor((world()-past.at)/day));
  if(action==='save'){
    const r=await spellResistance(actor,Math.max(1,past.force-days),'Magía',{whisper:message.whisper,card:message});
    if(r?.success!==true)return 'permanece com a lembrança.';
    for(const phase of ['catatonia','recall']){
      const mark=exposure(actor,state,phase);
      if(mark)await mark.delete();
    }
    await actor.unsetFlag(MODULE_ID,'horrorMemory.'+state.id);
    return 'superou a lembrança.';
  }
  if(days<7)throw Error('A lembrança só reativa a condição depois de sete dias.');
  await applyState(target,item,state,'recall',{label:'lembrança da obra',duration:2,unit:'hours',conditionStatus:'stunned',...blocked},
    message,applyMarker);
  return 'catatonia por duas horas.';
}

async function areaTouch(target,item,state,scene,message,applyMarker){
  const strongest=sceneFields(scene).find(field=>distance(scene,center(target),field.origin)<=field.state.radius);
  if(strongest?.state.id!==state.id||state.owner===target.actor.uuid||state.exempt.includes(target.actor.uuid))
    return 'sem efeito no alvo.';
  const old=target.actor.effects.find(effect=>active(effect)&&data(effect)?.markerKey===fixedMarker&&data(effect).ominousExposure?.id===state.id);
  const failed=old?data(old).ominousExposure.failed:
    (await spellResistance(target.actor,state.force,'Magía',{whisper:message.whisper,card:message,token:target}))?.success===false;
  if(!failed)return 'resistiu ao toque.';
  await applyState(target,item,state,'touch',{label:'paralisia por contato',duration:1,unit:'rounds',conditionStatus:'paralysis',
    ...blocked,effectNote:'Ataques nesta rodada são surpresa parcial.'},message,applyMarker);
  return 'paralisado por uma rodada.';
}

export async function resolveOminousArt(options){
  const {item,c,record,source,scene,sender,request,message,applyMarker}=options;
  const {kind,action}=c.ominousArt;
  if(['create','place'].includes(action))return registerWork(options);
  const art=findWork(scene,record,item,kind,c.reviewedLevel,sender),state=data(art).ominousObject;
  const targets=selected(scene,request,sender).filter(token=>token.actor.uuid!==state.owner&&token.id!==state.tokenId&&
    (action!=='touch'||distance(scene,center(token),center(scene.tokens.get(state.tokenId)))<=2.00001));
  if(!targets.length)throw Error('Marque uma ou mais fichas expostas.');
  const rows=[];
  await message.update({[status]:'running'});
  for(const target of targets){
    let outcome;
    if(action==='touch')outcome=await areaTouch(target,item,state,scene,message,applyMarker);
    else if(kind==='image'){
      outcome=state.lastViewers.includes(target.actor.uuid)?'acabou de ser exposto nesta evocação.':
        await imageEffect(target,item,state,message,applyMarker);
    }else if(action==='expose')outcome=await horrorEffect(target,item,state,message,applyMarker);
    else outcome=await laterHorror(target,item,state,action,message,applyMarker);
    rows.push('<p>'+esc(target.name)+' · '+esc(outcome)+'</p>');
  }
  if(kind==='image')await art.update({[root+'.ominousObject.lastViewers']:targets.map(token=>token.actor.uuid)});
  await message.update({[status]:'done',content:rows.join('')});
}

async function reconcileArea(scene,applyMarker){
  const fields=sceneFields(scene);
  for(const token of scene.tokens){
    if(!token.object||!living(token.actor)||fields.some(({state})=>state.tokenId===token.id))continue;
    const old=token.actor.effects.find(effect=>active(effect)&&data(effect)?.markerKey===fixedMarker);
    const field=fields.find(({state,origin})=>distance(scene,center(token),origin)<=state.radius);
    const state=field?.state;
    const immune=state&&(state.owner===token.actor.uuid||state.exempt.includes(token.actor.uuid));
    if(state&&!immune&&data(old)?.ominousExposure?.id===state.id)continue;
    if(old)await old.delete();
    if(!state||immune)continue;
    const item=await fromUuid(state.item);
    if(!item)continue;
    const answer=await spellResistance(token.actor,state.force,'Magía',{whisper:state.whisper,token:token});
    if(typeof answer?.success!=='boolean')continue;
    const failed=!answer.success;
    await applyMarker(token.actor,item,{reviewedLevel:state.level,markerKey:fixedMarker,useKey:fixedMarker,
      effectName:'Aura ameaçadora · '+(failed?'repelido':'desconforto'),effectCondition:'Enquanto permanecer na área',
      ominousExposure:{id:state.id,phase:'area',failed},conditionStatus:failed?'fear':null,
      combatModifier:failed?0:-state.level,skillModifier:failed?0:-state.level,
      effectNote:failed?'Incapaz de entrar ou permanecer na área. Afaste o token.':'Penalidade de '+state.level+' colunas enquanto permanecer na área.'
    },token.object,state.id,state.whisper);
  }
}

export function registerOminousArt(enqueue,activeGM,applyMarker){
  const schedule=scene=>{if(scene&&activeGM())void enqueue(()=>reconcileArea(scene,applyMarker));};
  Hooks.on('updateToken',(token,changes)=>{if(['x','y','width','height'].some(key=>Object.hasOwn(changes,key)))schedule(token.parent);});
  Hooks.on('deleteToken',token=>schedule(token.parent));
  Hooks.on('deleteActiveEffect',effect=>{
    const state=data(effect)?.ominousObject;
    if(state?.kind==='area')schedule(game.scenes.get(state.scene));
  });
  Hooks.on('updateActiveEffect',(effect,changes)=>{
    const state=data(effect)?.ominousObject;
    if(changes.disabled===true&&state?.kind==='area')schedule(game.scenes.get(state.scene));
  });
  Hooks.on('updateWorldTime',()=>{
    if(!activeGM())return;
    void enqueue(async()=>{
      for(const scene of game.scenes)for(const token of scene.tokens){
        if(!token.actor)continue;
        for(const mark of token.actor.effects){
          const info=data(mark)?.ominousExposure;
          if(!active(mark)||info?.phase!=='pending-penalty')continue;
          const waiting=token.actor.effects.some(effect=>active(effect)&&data(effect)?.ominousExposure?.id===info.id&&
            data(effect).ominousExposure.phase==='watch');
          if(waiting)continue;
          const source=await fromUuid(data(mark).source),level=data(mark).effectLevel;
          const state={id:info.id,level,force:info.force,name:mark.name.split(' · ')[0]};
          if(source)await applyState(token,source,state,'residual',{label:'penalidade',duration:level===1?3:level===2?1:5,unit:'rounds',
            combatModifier:level===10?0:-1,skillModifier:level===10?-6:-1}, {id:mark.id,whisper:[]},applyMarker);
          await mark.delete();
        }
      }
    });
  });
  Hooks.on('preUpdateActor',(actor,changes,options)=>{
    if(actor.type!=='Personagem'||changes['system.eh.value']!==actor.system.eh.max||
       changes['system.ef.value']!==actor.system.ef.max||changes['system.karma.value']!==actor.system.karma.max)return;
    const dreams=actor.effects.filter(effect=>active(effect)&&data(effect)?.ominousExposure?.phase==='nightmare');
    if(!dreams.length)return;
    changes['system.eh.value']=actor.system.eh.value+
      Math.floor(Math.max(0,actor.system.eh.max-actor.system.eh.value)/2);
    options.tagmarHorrorDreamIds=dreams.map(effect=>effect.id);
  });
  Hooks.on('updateActor',(actor,_changes,options)=>{
    if(activeGM()&&options?.tagmarHorrorDreamIds?.length)void enqueue(()=>actor.deleteEmbeddedDocuments('ActiveEffect',options.tagmarHorrorDreamIds));
  });
}
