import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {temporaryResourceRemaining} from './temporary-eh.mjs';

const key='blessedFields',status='flags.'+MODULE_ID+'.castRequest.status';
const timer=e=>e?.getFlag(MODULE_ID,'spellTimer');
const fields=scene=>scene?.getFlag(MODULE_ID,key)??[];
const clock=f=>f.clock==='world'?game.time.worldTime:calendarNow(game);
const live=f=>clock(f)!=null&&clock(f)<f.end;
const escape=s=>foundry.utils.escapeHTML(String(s));
const defeated=()=>CONFIG.specialStatusEffects?.DEFEATED??'dead';
const lab=()=>fxEnabled();
function center(token){
  const data=token._source??token,size=token.parent.grid.size;
  return {x:data.x+size*data.width/2,y:data.y+size*data.height/2};
}
function contains(f,token){
  const {size,distance}=token.parent.grid,p=center(token);
  return size>0&&distance>0&&Math.hypot(p.x-f.point.x,p.y-f.point.y)*distance/size<=f.radius+0.001;
}
function byActor(scene,actor,provided){
  if(provided?.actor?.uuid===actor.uuid)return provided;
  if(actor.token?.parent===scene)return actor.token;
  const choices=scene.tokens.filter(t=>t.actor?.uuid===actor.uuid);
  return choices.length===1?choices[0]:choices.find(t=>t.object?.controlled);
}

// Attacks and Medicine use the same fixed center as recovery, even when the caster leaves.
export function blessedAttack(item,target,context){
  if(!lab()||!item?.actor||!target||!['Combate','Magia','Tecnica_Combate'].includes(item.type))return 0;
  const scene=context?.originToken?.parent??globalThis.canvas?.scene;
  if(!fields(scene).length)return 0;
  const source=byActor(scene,item.actor,context?.originToken),victim=byActor(scene,target,context?.targetToken);
  if(!source||!victim)return 0;
  return Math.max(0,...fields(scene).filter(f=>live(f)&&contains(f,source)&&(!f.inside||contains(f,victim))&&(f.all||f.foes.includes(victim.id))).map(f=>f.bonus));
}
export function blessedMedicine(item){
  if(!lab()||item?.name?.trim().toLowerCase()!=='medicina'||!item.actor||!globalThis.canvas?.ready)return 0;
  const scene=canvas.scene;
  if(!fields(scene).length)return 0;
  const source=byActor(scene,item.actor);
  return source?Math.max(0,...fields(scene).filter(f=>live(f)&&contains(f,source)).map(f=>f.medicine)):0;
}

function notice(f,scene,token){
  if(!f.sense||!f.foes.includes(token.id))return;
  return ChatMessage.create({whisper:f.whisper,content:'<p>Campo abençoado · presença inimiga percebida em '+escape(scene.name)+'.</p>'});
}
function present(scene,f){
  const roster=new Map();
  for(const token of scene.tokens){
    const a=token.actor;
    if(!['Personagem','NPC'].includes(a?.type)||a.statuses.has(defeated())||!contains(f,token))continue;
    if(!roster.has(a.uuid))roster.set(a.uuid,token);
  }
  return roster;
}
const stat=(actor,k)=>k+(actor.type==='NPC'?'_npc':'');
function restore(update,actor,k,amount){
  const prop=stat(actor,k),resource=actor.system[prop];
  if(!resource||!(amount>0)||!Number.isFinite(resource.value)||!Number.isFinite(resource.max))return;
  const max=resource.max+(k==='eh'?temporaryResourceRemaining(actor,'EH'):0);
  if(resource.value<max)update['system.'+prop+'.value']=Math.min(max,resource.value+amount);
}

async function recover(f,token,entry,until,item,applyMarker){
  const actor=token.actor,steps=Math.floor((until-entry.since)/f.period),due=steps-entry.paid;
  if(due>0){
    const patch={};
    restore(patch,actor,'eh',due*(f.heavy.includes(token.id)?f.heavyRate:f.light));
    restore(patch,actor,'karma',due*f.karma);
    if(Object.keys(patch).length)await actor.update(patch);
    entry.paid=steps;
  }
  if(!f.stable||entry.stabilized||until-entry.since<f.delay)return;
  const ef=actor.system[stat(actor,'ef')]?.value;
  if(!(ef>=f.min&&ef<=f.max)||actor.statuses.has(defeated()))return;
  if(!actor.effects.some(e=>!e.disabled&&timer(e)?.markerKey==='resurrection-stabilized')){
    // The native death-rite handler ends stabilization on recovery or a fatal injury.
    await applyMarker(actor,item,{effectName:'Estabilizado pelo Campo abençoado',markerKey:'resurrection-stabilized',
      effectCondition:'Até recuperar a EF ou sofrer um ferimento fatal',...(ef<-5?{conditionStatus:'unconscious'}:{}),
      effectNote:'Estabilização sem devolver EF.'},token.object??{document:token},f.id,f.whisper);
  }
  entry.stabilized=true;
}

async function updateField(scene,f,applyMarker){
  const item=await fromUuid(f.item),effect=item?.actor?.effects.get(f.effect),time=clock(f);
  if(!effect||timer(effect)?.blessedId!==f.id)return false;
  if(time==null)return true;
  const ended=time>=f.end;
  if((effect.disabled||timer(effect)?.expired)&&!ended)return false;
  const entries=[];
  for(const [uuid,token] of present(scene,f)){
    const prior=f.entries.find(e=>e.actor===uuid);
    if(!prior&&ended)continue;
    const entry=prior??{actor:uuid,since:time,paid:0};
    if(!prior)await notice(f,scene,token);
    await recover(f,token,entry,Math.min(f.end,time),item,applyMarker);
    entries.push(entry);
  }
  f.entries=entries;
  return !ended;
}

async function sync(scene,applyMarker){
  const previous=fields(scene),next=[];
  if(!previous.length)return;
  for(const f of structuredClone(previous)){
    if(await updateField(scene,f,applyMarker))next.push(f);
  }
  if(JSON.stringify(previous)!==JSON.stringify(next))await scene.setFlag(MODULE_ID,key,next);
}

export async function castBlessedField({item,c,scene,source,request,message,karma,pay,applyMarker}){
  if(!karma)throw Error('Informe o Karma do campo.');
  const id=message.id,profile=c.blessedField;
  const foes=scene.tokens.filter(t=>t.actor&&Array.isArray(request.terrainKnown)&&request.terrainKnown.includes(t.id)).map(t=>t.id);
  const prior=fields(scene).filter(f=>f.item===item.uuid);
  await message.update({[status]:'running'});
  let effect;
  try{
    await applyMarker(item.actor,item,{...c,effectName:'Campo abençoado · '+profile.radius+' m',blessedId:id,
      markerKey:'campo-abencoado-'+id},source.object,id,message.whisper);
    effect=item.actor.effects.find(e=>timer(e)?.blessedId===id);
    if(!effect)throw Error('Não foi possível registrar o campo.');
    const t=timer(effect);
    const f={...profile,id,item:item.uuid,effect:effect.id,clock:t.clock,end:t.endsAt,point:center(source),
      foes,heavy:[],whisper:Array.from(message.whisper),entries:[]};
    for(const [uuid,token] of present(scene,f))f.entries.push({actor:uuid,since:clock(f),paid:0});
    await scene.setFlag(MODULE_ID,key,[...fields(scene).filter(a=>a.item!==item.uuid),f]);
    await pay(item.actor,karma);
  }catch(err){
    if(effect)await effect.delete();
    if(fields(scene).some(f=>f.id===id))await scene.setFlag(MODULE_ID,key,[...fields(scene).filter(f=>f.id!==id),...prior]);
    throw err;
  }
  for(const f of prior)await item.actor.effects.get(f.effect)?.delete();
  const button=(k,label)=>'<button type="button" data-field-choice="'+k+'">'+label+'</button>';
  const controls=button('heavy','Esforço pesado')+button('light','Descanso ou esforço leve')+
    (profile.stable?button('wounded','Confirmar ferido vivo'):'')+
    (profile.sense||profile.bonus&&!profile.all?button('foe','Marcar adversário')+button('clear','Retirar adversário'):'');
  await message.update({[status]:'done',content:'<p><strong>Campo abençoado · '+profile.radius+' m</strong></p><p>'+
    escape(c.effectNote??'')+'</p>'+(profile.stable?'<p>Se a ficha marcar derrota por EF negativa, somente o mestre pode confirmar que o ferido continua vivo. A contagem começa com a confirmação.</p>':'')+'<p>A cada '+profile.period+' s de permanência: '+profile.light+' EH em esforço leve, '+
    profile.heavyRate+' em esforço pesado e '+profile.karma+' de Karma.</p><div data-field-options>Marque os tokens para ajustar o campo. '+controls+'</div>'});
  const field=fields(scene).find(f=>f.id===id);
  if(field?.sense)for(const token of present(scene,field).values())await notice(field,scene,token);
}

export async function manageBlessedField({item,sender,request,message,applyMarker}){
  if(!sender?.isGM)throw Error('O mestre gerencia o campo.');
  const scene=game.scenes.get(request.sceneId),mode=request.mode;
  const targets=scene?.tokens.filter(t=>t.actor&&Array.isArray(request.targets)&&request.targets.includes(t.id));
  if(!targets?.length||!['heavy','light','foe','clear','wounded'].includes(mode))throw Error('Marque os tokens no mapa.');
  await sync(scene,applyMarker);
  const list=structuredClone(fields(scene)),f=list.find(a=>a.id===request.original&&a.item===item?.uuid);
  if(!f||!live(f))throw Error('Este campo não está ativo na cena.');
  if(mode==='wounded'){
    if(!f.stable||targets.length!==1)throw Error('Marque um ferido por vez para confirmar.');
    const token=targets[0],actor=token.actor,ef=actor.system[stat(actor,'ef')]?.value;
    if(!contains(f,token)||!(ef>=f.min&&ef<=f.max&&ef>-16)||!actor.statuses.has(defeated()))
      throw Error('Confira o marcador de derrota, a faixa de EF e a presença do ferido no campo.');
    // The base sheet flags any negative EF as defeated. Never clear a critical or another spell.
    const marks=actor.effects.filter(e=>e.statuses.has(defeated())&&!e.disabled);
    if(marks.length!==1||marks[0].origin||timer(marks[0])||marks[0].changes.length)
      throw Error('Verifique o efeito de derrota na ficha com o mestre.');
    await actor.toggleStatusEffect(defeated(),{active:false});
    if(actor.statuses.has(defeated()))throw Error('Confira o efeito de derrota na ficha.');
    await sync(scene,applyMarker);
    await message.update({[status]:'done',content:'<p>Campo abençoado · ferido confirmado vivo pelo mestre, sem alteração de EF.</p>'});
    return;
  }
  const prop=['heavy','light'].includes(mode)?'heavy':'foes';
  const ids=new Set(f[prop]);
  for(const t of targets){
    if(mode==='foe'||mode==='heavy')ids.add(t.id);else ids.delete(t.id);
  }
  f[prop]=Array.from(ids);
  await scene.setFlag(MODULE_ID,key,list);
  await message.update({[status]:'done',content:'<p>Campo abençoado · '+targets.length+' token(s) atualizado(s). </p>'});
  if(mode==='foe')for(const token of targets)if(contains(f,token))await notice(f,scene,token);
}

export function registerBlessedFields(enqueue,isGM,applyMarker){
  const run=()=>lab()&&isGM();
  const queue=scene=>{if(run()&&fields(scene).length)void enqueue(()=>sync(scene,applyMarker))};
  const all=()=>{if(run())for(const scene of game.scenes)queue(scene)};
  Hooks.on('updateWorldTime',all);
  Hooks.on('canvasReady',all);
  Hooks.on('createToken',token=>queue(token.parent));
  Hooks.on('deleteToken',token=>queue(token.parent));
  Hooks.on('updateToken',(token,changes)=>{if('x' in changes||'y' in changes)queue(token.parent)});
  Hooks.on('deleteActiveEffect',effect=>{if(timer(effect)?.blessedId)all()});
  Hooks.on('updateActiveEffect',effect=>{if(timer(effect)?.blessedId&&effect.disabled)all()});
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    for(const box of html.querySelectorAll('[data-field-options]')){
      if(!game.user.isGM){box.remove();continue}
      for(const button of box.querySelectorAll('[data-field-choice]'))button.addEventListener('click',async()=>{
        const prev=message.getFlag(MODULE_ID,'castRequest'),targets=[...game.user.targets].map(t=>t.id);
        if(!targets.length||canvas.scene?.id!==prev?.sceneId)return ui.notifications.warn('Marque os tokens na cena do campo.');
        await ChatMessage.create({whisper:[game.user.id],content:'<p>Campo abençoado</p>',flags:{[MODULE_ID]:{castRequest:{
          kind:'field-choice',status:'pending',sceneId:prev.sceneId,itemUuid:prev.itemUuid,original:message.id,mode:button.dataset.fieldChoice,targets
        }}}});
      });
    }
  });
}
