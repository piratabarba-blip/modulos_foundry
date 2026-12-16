import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID,edgeDistance} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {syncTemporaryEH,temporaryResourceRemaining} from './temporary-eh.mjs';

const key='ancestralTotems',status='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const mark=(id,kind)=>'totem-ancestral:'+id+':'+kind;
const fields=scene=>scene.getFlag(MODULE_ID,key)??[];
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
const now=field=>field.clock==='world'?game.time.worldTime:calendarNow(game);
const gm=()=>game.users.filter(user=>user.isGM).map(user=>user.id);
const active=effect=>{
  const data=timer(effect);
  return data?.ancestralTotem&&!data.expired&&!effect.disabled&&now(data)<data.endsAt;
};
const stamp=()=>calendarNow(game)??game.time.worldTime;
const actorKey=uuid=>uuid.replaceAll('.','_');
const range=(scene,a,b,radius)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<=radius*scene.grid.size/scene.grid.distance+0.001;
const disposition=(field,token)=>{
  if(field.caster===token.actor.uuid||field.allies.includes(token.actor.uuid))return 'ally';
  if(field.foes.includes(token.actor.uuid))return 'enemy';
  return field.disposition===0||token.disposition===0?'neutral':field.disposition===token.disposition?'ally':'enemy';
};
const roster=(scene,field)=>new Map(scene.tokens.filter(token=>token.actor&&['Personagem','NPC'].includes(token.actor.type)&&
  !token.actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')&&range(scene,field.point,center(token),field.radius))
  .map(token=>[token.actor.uuid,token]));

function declaredActors(scene,input){
  return String(input??'').split(',').map(value=>value.trim()).filter(Boolean).map(name=>{
    const matches=scene.tokens.filter(token=>token.actor&&fold(token.name)===fold(name));
    if(matches.length!==1)throw Error('Confira se cada nome informado corresponde a um token único na cena.');
    return matches[0].actor.uuid;
  });
}

function markType(field,relation){
  if(field.kind==='health')return 'health';
  if(field.kind==='defense')return relation==='enemy'?'exposed':relation==='ally'?'defense':null;
  if(field.kind==='dread')return relation==='enemy'?'dread':null;
  if(relation==='ally')return field.kind;
  return null;
}

async function removeMarks(actor,field){
  if(!actor)return;
  const ids=[];
  for(const effect of actor.effects){
    const flag=timer(effect)?.ancestralTotem;
    if(flag?.id!==field.id)continue;
    if(flag.kind==='valour')field.reserve[actorKey(actor.uuid)]=temporaryResourceRemaining(actor,'EH',effect.id);
    ids.push(effect.id);
  }
  if(ids.length){
    await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
    await syncTemporaryEH(actor);
  }
}

async function close(scene,field){
  await scene.setFlag(MODULE_ID,key,fields(scene).filter(entry=>entry.id!==field.id));
  for(const uuid of new Set([...field.inside,...(field.refused??[])]))await removeMarks(await fromUuid(uuid),field);
  const region=scene.regions.get(field.region);
  if(region)await region.delete();
  const actor=await fromUuid(field.caster);
  const marker=actor?.effects.find(effect=>timer(effect)?.totemOrigin===field.id);
  if(marker&&!marker.disabled)await marker.delete();
}

const tracked=new Map();
async function applyTotemMark(token,field,kind,item,applyMarker){
  const actor=token.actor,whisper=token.hidden?gm():field.whisper;
  const id=actorKey(actor.uuid);
  const base={reviewedLevel:field.level,markerKey:mark(field.id,kind),ancestralTotem:{id:field.id,kind,scene:token.parent.id,column:field.column??1,surprise:field.surprise!==false},
    effectName:'Totem Ancestral · '+field.name};
  if(kind==='valour'){
    const amount=field.reserve[id]??Math.max(0,Number(actor.system.estagio)||0)*(field.eh??1);
    Object.assign(base,{temporaryEH:amount,strictTemporaryEH:true,combatModifier:field.column??1,skillModifier:field.column??1,
      effectNote:'Ao sair, mantém em reserva apenas a EH temporária que não gastou.'});
  }
  if(kind==='alarm')base.effectNote='Sente a intrusão enquanto estiver na área. A mesa conduz outros efeitos de surpresa.';
  if(kind==='health')base.effectNote=(field.rolls??2)+' rolagens de resistência ou Físico para recuperação. Use a melhor.';
  if(kind==='dread')Object.assign(base,{initiativeModifier:field.initiative??-5,effectNote:'Ajuste de iniciativa na área: '+(field.initiative??-5)+'.'});
  if(kind==='defense')base.defenseAdjustment=field.defense??5;
  if(kind==='exposed'){
    const low=Math.min(Number(actor.system.d_ativa?.valor)||0,Number(actor.system.d_passiva?.valor)||0);
    base.defenseAdjustment=Math.min(0,Math.max(-(field.penalty??5),(field.floor??-7)-low));
  }
  return applyMarker(actor,item,base,token.object??{document:token},field.id,whisper,{clock:field.clock,endsAt:field.ends});
}

async function tryEntry(token,field,kind,item,applyMarker,placing){
  const id=actorKey(token.actor.uuid),clock=now(field);
  const old=field.resisted[id];
  const passed=old?.at===clock?old.passed:(await spellResistance(token.actor,field.force,'Magía',{
    whisper:token.hidden?gm():field.whisper,token,spell:field.name}))?.success===true;
  field.resisted[id]={at:clock,passed};
  if(!placing&&kind==='dread'&&!passed&&field.refuse!==false){
    const point=tracked.get(token.uuid),where=point&&center(token);
    if(point&&where&&!range(token.parent,field.point,{x:where.x+(point.x-token._source.x),y:where.y+(point.y-token._source.y)},field.radius)){
      await token.update(point,{tagmarTotemRevert:true});
      const endsAt=Math.min(field.ends,clock+(field.delay??1)*15);
      if(!token.actor.effects.some(e=>active(e)&&timer(e).ancestralTotem.id===field.id&&timer(e).ancestralTotem.kind==='refused')){
        await applyMarker(token.actor,item,{reviewedLevel:field.level,markerKey:field.id+':entry',
          ancestralTotem:{id:field.id,kind:'refused',scene:token.parent.id},effectName:'Totem Assustador · Recusa',
          initiativeModifier:field.initiative??-5,effectNote:'Falha na RM ao tentar entrar.'},
          token.object,field.id,token.hidden?gm():field.whisper,{clock:field.clock,endsAt});
        field.refused??=[];
        if(!field.refused.includes(token.actor.uuid))field.refused.push(token.actor.uuid);
      }
      await ChatMessage.create({whisper:token.hidden?gm():field.whisper,content:'<p>'+esc(token.name)+' evita entrar no Totem Assustador.</p>'});
    }
  }
  return passed;
}

async function reconcile(scene,field,applyMarker,placing=false){
  const actual=roster(scene,field),spell=await fromUuid(field.item);
  if(!spell)return close(scene,field);
  for(const uuid of field.inside.filter(uuid=>!actual.has(uuid)))await removeMarks(await fromUuid(uuid),field);
  const enemies=[],current=[];
  for(const [uuid,token] of actual){
    const who=disposition(field,token),kind=markType(field,who);
    if(who==='enemy')enemies.push(token.id);
    if(!kind)continue;
    const entered=!field.inside.includes(uuid);
    let passed=field.resisted[actorKey(uuid)]?.passed;
    if(entered&&field.rm!==false&&['exposed','dread'].includes(kind)){
      passed=await tryEntry(token,field,kind,spell,applyMarker,placing);
      if(kind==='dread'&&!passed&&!roster(scene,field).has(uuid))continue;
      if(kind==='dread'&&field.refused?.includes(uuid)){
        await removeMarks(token.actor,field);
        field.refused=field.refused.filter(id=>id!==uuid);
      }
    }
    current.push(uuid);
    if(kind==='exposed'&&passed)continue;
    if(!token.actor.effects.some(effect=>active(effect)&&timer(effect).ancestralTotem.id===field.id&&timer(effect).ancestralTotem.kind===kind))
      await applyTotemMark(token,field,kind,spell,applyMarker);
  }
  if(field.kind==='alarm'){
    const newEnemies=enemies.filter(id=>!field.enemies.includes(id));
    if(newEnemies.length){
      const recipients=new Set([...gm(),...field.whisper]);
      for(const token of actual.values())if(disposition(field,token)==='ally')
        for(const user of game.users)if(token.actor.testUserPermission(user,'OWNER'))recipients.add(user.id);
      await ChatMessage.create({whisper:[...recipients],content:'<p>Totem do Alerta · presença hostil entrou na área protegida.</p>'});
    }
    field.enemies=enemies;
  }
  field.inside=current;
}

export async function invokeTotem({item,c,source,scene,request,record,message,karma,pay,applyMarker,sender}){
  const [label,allyList,foeList,...rest]=String(record?.subject??'').split('|').map(text=>text.trim());
  const profile=c.ancestralTotem,sec=profile.seconds??profile.days*86400,id=message.id;
  const name=label||(profile.seconds?'Base ritual':''),price=profile.gold??c.reviewedLevel;
  const gold=item.actor.system.dinheiro.mo,point=request.origin;
  if(!karma||!name||rest.length||price>0&&(!Number.isFinite(gold)||gold<price)||!point||!profile.seconds&&!range(scene,center(source),point,2)||
    !scene.dimensions.rect.contains(point.x,point.y)||(allyList||foeList)&&!sender.isGM)
    throw Error('Confira a posição, a base, as listas da mestragem, o ouro e o Karma do totem.');
  const field={...profile,id,item:item.uuid,caster:item.actor.uuid,source:source.id,level:c.reviewedLevel,point,
    disposition:source.disposition,allies:declaredActors(scene,allyList),foes:declaredActors(scene,foeList),force:Math.max(1,karma.force+(profile.fa??0)),
    clock:calendarNow(game)===null?'world':'tagmar',ends:stamp()+sec,inside:[],enemies:[],resisted:{},reserve:{},whisper:message.whisper};
  if(field.allies.some(uuid=>field.foes.includes(uuid)))throw Error('Um adversário não pode constar da lista de aliados.');
  const size=profile.radius*scene.grid.size/scene.grid.distance;
  const [region]=await scene.createEmbeddedDocuments('Region',[{name:'Totem '+name,color:'#ab7c51',visibility:CONST.REGION_VISIBILITY.ALWAYS,
    shapes:[{type:'ellipse',x:point.x,y:point.y,radiusX:size,radiusY:size}]}]);
  field.region=region.id;
  try{
    await scene.setFlag(MODULE_ID,key,[...fields(scene),field]);
    await applyMarker(item.actor,item,{effectName:'Totem Ancestral · '+name,reviewedLevel:c.reviewedLevel,markerKey:id,
      totemOrigin:id,longDuration:true,effectNote:'Totem erguido em '+scene.name+'.'},source.object,id,message.whisper,
      {clock:field.clock,endsAt:field.ends});
    if(!item.actor.effects.some(effect=>timer(effect)?.totemOrigin===id))throw Error('Totem sem vínculo na ficha.');
    await pay(item.actor,karma,price?{'system.dinheiro.mo':gold-price}:{});
    await reconcile(scene,field,applyMarker,true);
    await scene.setFlag(MODULE_ID,key,fields(scene).map(entry=>entry.id===id?field:entry));
  }catch(error){await close(scene,field);throw error;}
  const controls=profile.kind==='alarm'&&profile.impression!==false?'<label>Impressão da área <textarea data-totem-impression maxlength=700></textarea></label>'+
    '<button type=button data-totem-control=impression>Registrar impressão ao toque</button>':profile.kind==='health'?
    '<label>FA do teste de resistência <input type=number min=1 step=1 data-totem-force></label>'+
    '<select data-totem-test><option value=physical>RF</option><option value=magic>RM</option><option value=attribute>Físico</option></select>'+
    '<button type=button data-totem-control=health>Rolar recuperação no alvo marcado ('+(profile.rolls??2)+' rolagens)</button>':'';
  await message.update({[status]:'done',content:'<p>'+esc(profile.name)+' · '+esc(name)+' · '+profile.radius+' m.</p>'+controls});
}

export function totemPreventsSurprise(actor){
  return actor?.effects.some(effect=>active(effect)&&timer(effect).ancestralTotem.kind==='alarm'&&timer(effect).ancestralTotem.surprise!==false)??false;
}
export function totemSpellBonus(actor){
  const bonuses=actor.effects.filter(effect=>active(effect)&&timer(effect).ancestralTotem.kind==='valour').map(e=>timer(e).ancestralTotem.column??1);
  return bonuses.length?Math.max(...bonuses):0;
}

export async function controlTotem({item,sender,request,message}){
  const scene=game.scenes.get(request.sceneId),field=scene&&fields(scene).find(entry=>entry.id===request.original);
  if(!field||now(field)>=field.ends||!sender?.isGM||item?.uuid!==field.item)throw Error('Totem indisponível para a mestragem.');
  let response;
  if(request.mode==='impression'&&field.kind==='alarm'&&field.impression!==false){
    const source=scene.tokens.find(token=>token.actor?.uuid===item.actor.uuid&&(field.alertRange===0||(field.alertRange===1?edgeDistance(scene,token,field.point,{point:true})<=1:range(scene,field.point,center(token),field.alertRange??2))));
    const impression=String(request.impression??'').trim();
    if(!source||!impression||impression.length>700)throw Error('Evocador ao toque e impressão de até 700 caracteres.');
    response='Impressão do Totem do Alerta · '+esc(impression);
  }else if(request.mode==='health'&&field.kind==='health'){
    const token=scene.tokens.get(request.target),actor=token?.actor;
    if(!actor||!range(scene,field.point,center(token),field.radius))throw Error('Marque a ficha a até '+field.radius+' m do totem.');
    const type=request.test,count=field.rolls??2;
    if(type==='attribute'){
      const rolls=await Promise.all(Array.from({length:count},()=>new Roll('1d20').evaluate()));
      const score=Math.max(-7,Math.min(20,Number(actor.system.atributos.FIS)||0));
      const best=rolls.sort((a,b)=>b.total-a.total)[0];
      const color=game.tagmar.tabela_resol.find(row=>row[0]===score)?.[best.total];
      await best.toMessage({whisper:message.whisper,flavor:'Totem da Saúde · melhor de '+count+' rolagens de Físico'});
      response='Físico · '+color+'. A mestragem aplica o resultado à recuperação.';
    }else{
      if(!['physical','magic'].includes(type)||!Number.isSafeInteger(request.force)||request.force<1)throw Error('Informe a força de ataque do teste.');
      const results=[];
      for(let i=0;i<count;i++)results.push(await actor._rollResistencia(request.force,type==='physical'?'Física':'Magía',{whisper:message.whisper}));
      response=results.some(row=>row?.success)?'Melhor resistência · passou.':'Melhor resistência · falhou.';
    }
  }else throw Error('Ação indisponível para este totem.');
  await message.update({[status]:'done',content:'<p>'+response+'</p>'});
}

export function registerAncestralTotems(enqueue,isGM,applyMarker){
  const room=scene=>{
    if(!isGM()||!fields(scene).length)return;
    void enqueue(async()=>{for(const basic of structuredClone(fields(scene))){
      const caster=await fromUuid(basic.caster),effect=caster?.effects.find(entry=>timer(entry)?.totemOrigin===basic.id);
      if(now(basic)>=basic.ends||!effect||effect.disabled||!scene.regions.has(basic.region)){
        await close(scene,basic);
        continue;
      }
      const before=JSON.stringify(basic);
      await reconcile(scene,basic,applyMarker);
      if(before!==JSON.stringify(basic)&&fields(scene).some(entry=>entry.id===basic.id))
        await scene.setFlag(MODULE_ID,key,fields(scene).map(entry=>entry.id===basic.id?basic:entry));
    }});
  };
  const remember=(token,key)=>tracked.set(key,{x:token._source.x,y:token._source.y});
  Hooks.on('canvasReady',()=>{
    for(const scene of game.scenes){
      for(const token of scene.tokens)remember(token,token.uuid+':current');
      room(scene);
    }
  });
  Hooks.on('updateWorldTime',()=>{for(const scene of game.scenes)room(scene);});
  Hooks.on('createToken',token=>{remember(token,token.uuid+':current');room(token.parent);});
  Hooks.on('deleteToken',token=>{tracked.delete(token.uuid);tracked.delete(token.uuid+':current');room(token.parent);});
  Hooks.on('updateToken',(token,changes,options)=>{
    if('x' in changes||'y' in changes){
      const previous=tracked.get(token.uuid+':current');
      if(previous)tracked.set(token.uuid,previous);
      remember(token,token.uuid+':current');
      if(!options.tagmarTotemRevert)room(token.parent);
    }
  });
  Hooks.on('deleteActiveEffect',effect=>{
    if(timer(effect)?.totemOrigin)for(const scene of game.scenes)room(scene);
  });
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    if(!game.user.isGM)return;
    for(const button of html.querySelectorAll('[data-totem-control]'))button.addEventListener('click',async()=>{
      const prior=message.getFlag(MODULE_ID,'castRequest');
      if(!prior||canvas.scene?.id!==prior.sceneId)return;
      await ChatMessage.create({whisper:[game.user.id],content:'<p>Totem Ancestral.</p>',flags:{[MODULE_ID]:{castRequest:{
        kind:'totem-ancestral-control',status:'pending',sceneId:prior.sceneId,itemUuid:prior.itemUuid,original:message.id,
        mode:button.dataset.totemControl,target:[...game.user.targets][0]?.id,force:html.querySelector('[data-totem-force]')?.valueAsNumber,
        test:html.querySelector('[data-totem-test]')?.value,impression:html.querySelector('[data-totem-impression]')?.value
      }}}});
    });
  });
}

