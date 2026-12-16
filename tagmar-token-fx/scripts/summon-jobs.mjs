import {MODULE_ID,edgeDistance} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {checkDimensionalWards} from './dimensional-wards.mjs';
import {expandedSummons,secondsFor} from './cast-rules.mjs';
import {resolveSummonForm,summonPosition,beginSummon,summonState,dismissSummon} from './summoning.mjs';
import {attachDeformedCreation,planDeformedCreation} from './criaturas-disformes.mjs';
import {cronogenesisPrevious} from './cronogenesis-effects.mjs';
import {validateAnimalGroup} from './animal-bonds.mjs';
import {animationConfiguration,playAnimation} from './jb2a.mjs';
const docs=c=>Array.from(c?.contents??c??[]);
const primary=()=>game.users.filter(u=>u.active&&u.isGM).sort((a,b)=>a.id.localeCompare(b.id))[0]?.id===game.user.id;
const esc=s=>foundry.utils.escapeHTML(String(s));
export const summonJobs=scene=>scene?.getFlag?.(MODULE_ID,'summonQueue')??[];
async function writeJob(scene,job){
  const queue=summonJobs(scene).filter(j=>j.id!==job.id);
  if(job.status!=='done'&&job.status!=='cancelled')queue.push(job);
  await scene.setFlag(MODULE_ID,'summonQueue',queue);
}
async function report(job,status,content){
  const message=game.messages?.get(job.id);
  if(message)await message.update({[`flags.${MODULE_ID}.castRequest.status`]:status,content});
  else await ChatMessage.create({whisper:job.whisper,content});
}
// As escolhas do cliente só indicam quantidades. As fichas válidas vêm do FX no servidor.
export function groupSummons(c,uuids){
  if(!Array.isArray(uuids)||!uuids.length||uuids.length>Math.min(c.riteFx.count,100))
    throw Error('Escolha de 1 a '+c.riteFx.count+' corpos para esta evocação.');
  return uuids.map(uuid=>{
    const model=c.summons.find(e=>e.formUuid===uuid);
    if(!model)throw Error('A ficha não consta mais na configuração do FX.');
    return {...model,quantity:1};
  });
}
export async function chooseGroupSummons(c){
  const models=[];
  for(const entry of c.summons){
    const a=await resolveSummonForm(entry.formUuid,game.user,entry.blueprint);
    models.push(a.name);
  }
  const max=c.riteFx.count;
  const chosen=await foundry.applications.api.DialogV2.wait({
    window:{title:'Necroanimação · escolher corpos'},rejectClose:false,
    content:'<p>Escolha até '+max+' corpos no total. Posicione cada um no mapa.</p>'+
      models.map((name,i)=>'<label>'+esc(name)+'<input type="number" required name="quantity" min="0" max="'+max+'" step="1" value="'+(i?0:1)+'"></label>').join(''),
    buttons:[{action:'place',label:'Posicionar',default:true,callback:(_e,b)=>{
      const counts=[...b.form.querySelectorAll('[name="quantity"]')].map(e=>e.valueAsNumber);
      if(counts.some(n=>!Number.isInteger(n)||n<0||n>max)||counts.reduce((a,b)=>a+b,0)>max)throw Error('Confira as quantidades de corpos.');
      return counts.flatMap((n,i)=>Array(n).fill(c.summons[i].formUuid));
    }},{action:'cancel',label:'Cancelar',callback:()=>null}]
  });
  return chosen?groupSummons(c,chosen):null;
}
export function validateSummonPlacement(scene,source,point,width,height,range){
  summonPosition(scene,point,width,height);
  if(range===undefined)return;
  const origin=center(source),scale=scene.grid.size/scene.grid.distance;
  const meters=range===1?edgeDistance(scene,source,point,{point:true}):origin?Math.hypot(point.x-origin.x,point.y-origin.y)/scale:Infinity;
  if(!origin||!Number.isFinite(scale)||meters>range+0.001)
    throw Error('A criatura deve surgir a até '+range+' metros do evocador.');
}
export async function scheduleSummons(item,c,request,message,sender,pay=null){
  if(!primary())throw Error('É necessário um mestre ativo.');
  const scene=game.scenes.get(request.sceneId),source=scene?.tokens.get(request.sourceId);
  if(!source?.actor||source.actor.uuid!==item.actor.uuid||!item.actor.testUserPermission(sender,'OWNER'))throw Error('Evocador sem permissão.');
  if(summonJobs(scene).some(j=>j.id===message.id)||docs(game.actors).some(a=>summonState(a)?.castId===message.id))throw Error('Esta invocação já foi agendada ou criada.');
  if(c.riteFx?.kind==='dead')c.summons=groupSummons(c,request.summonForms);
  if(c.riteFx?.cap){
    const occupied=docs(game.actors).filter(a=>{
      const state=summonState(a);
      return state?.animatedKind===c.riteFx.kind&&state.casterUuid===item.actor.uuid;
    });
    if(occupied.length>=c.riteFx.cap)throw Error('Limite de árvores animadas atingido. Encerre uma delas ou ajuste o FX.');
  }
  const entries=expandedSummons(c),points=request.summonPoints??(entries.length===1?[request.origin]:[]);
  if(points.length!==entries.length)throw Error('Posicione cada criatura antes de confirmar a invocação.');
  if(request.summonForms&&(request.summonForms.length!==entries.length||entries.some((e,i)=>e.formUuid!==request.summonForms[i])))throw Error('A lista de criaturas mudou durante o posicionamento. Use novamente.');
  const calendar=calendarNow(game),worldClock=c.editedSummon&&calendar===null;
  const now=worldClock?game.time.worldTime:calendar,seconds=secondsFor(c),delay=Number(c.summonDelay??0);
  if(now===null||!Number.isFinite(seconds)||seconds<=0||seconds>(c.summonLong?361*5:365)*86400||!Number.isInteger(delay)||delay<0||delay>10000)throw Error('Confira calendário, duração e atraso.');
  if(!c.editedSummon&&c.permanentSummon&&!c.lastingCreation&&(game.actors.some(actor=>{const state=summonState(actor);return state?.permanent&&!state.lastingCreation&&state.casterUuid===item.actor.uuid;})||
    summonJobs(scene).some(job=>job.config?.permanentSummon&&!job.config.lastingCreation&&job.casterUuid===item.actor.uuid&&["waiting","running"].includes(job.status))))
    throw Error("O evocador já possui um Enviado permanente.");
  // Valide todo o conjunto antes de salvar ou criar qualquer ficha.
  for(let i=0;i<entries.length;i++){
    const form=await resolveSummonForm(entries[i].formUuid,sender,entries[i].blueprint??c.summonBlueprint),proto=form.prototypeToken.toObject();
    validateSummonPlacement(scene,source,points[i]??{},Number(proto.width)||1,Number(proto.height)||1,c.summonRange);
    entries[i]={...entries[i],formName:form.name,origin:{x:points[i].x,y:points[i].y},entryId:String(i)};
  }
  const deformed=planDeformedCreation(item,c,scene,points,sender,source);
  const job={id:message.id,status:'waiting',sceneId:scene.id,sourceId:source.id,itemUuid:item.uuid,casterUuid:item.actor.uuid,
    userId:sender.id,name:item.name,img:item.img,whisper:message.whisper,config:{...structuredClone(c),worldClock},animation:animationConfiguration(item),deformed:deformed?.groups??[],
    dueAt:now+delay*15,endsAt:c.permanentSummon?null:now+delay*15+seconds,entries,created:[]};
  await writeJob(scene,job);
  try{if(pay)await pay(deformed);}catch(error){await writeJob(scene,{...job,status:'cancelled'});throw error;}
  await report(job,'scheduled',`<p><strong>${esc(item.name)}</strong>: ${entries.length} criatura(s) agendada(s). Atraso: ${delay} rodada(s) (${delay*15} segundos do jogo). Acompanhe em Efeitos.</p>`);
  return job;
}
async function summonVisual(job,item,results){
  const config=job.animation;if(!config.enabled||!results.length)return;
  const scene=game.scenes.get(job.sceneId),source=scene.tokens.get(job.sourceId);
  const ids=results.map(r=>r.token.id);
  if(config.timeMode==='calendar'&&!job.config.permanentSummon){
    // Um único visual com vários destinos; renderiza ao abrir a cena, mesmo se o mestre não estiver nela.
    const id=foundry.utils.randomID();
    await item.setFlag(MODULE_ID,'activeJb2a',{id,startsAt:job.dueAt,endsAt:job.endsAt,sceneId:scene.id,sourceId:source.id,
      targets:ids,config:{...config,mode:'targets',gameDuration:job.endsAt-job.dueAt,gameUnit:'seconds'}});
    for(const result of results)await result.actor.setFlag(MODULE_ID,'summon',{...summonState(result.actor),visualId:id});
  }else if(canvas?.ready&&canvas.scene?.id===scene.id){
    await playAnimation(item,{...config,mode:'targets'}, {game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,
      strict:true,sourceToken:source.object??canvas.tokens.placeables.find(t=>t.id===source.id),user:{isGM:true,targets:new Set(results.map(r=>r.token.object??r.token))}});
  }else ui.notifications.info('Criaturas invocadas. A animação breve não foi reproduzida porque o mestre estava em outra cena.');
}
export async function processSummonJobs(){
  if(!primary())return;
  const calendar=calendarNow(game);
  for(const scene of game.scenes)for(const original of [...summonJobs(scene)]){
    const now=original.config?.worldClock?game.time.worldTime:calendar;
    if(now===null)continue;
    const job=structuredClone(original);
    if(job.status==='running'){
      job.status='interrupted';job.error='Execução interrompida. Confira as criaturas já criadas antes de usar novamente.';
      await writeJob(scene,job);await report(job,'interrupted',`<p>${esc(job.name)}: ${esc(job.error)}</p>`);continue;
    }
    if(job.status!=='waiting'||now<job.dueAt)continue;
    if(Number.isFinite(job.endsAt)&&now>=job.endsAt){job.status='done';await report(job,'done',`<p>${esc(job.name)}: o relógio passou do atraso e de toda a duração. Nenhuma criatura foi criada.</p>`);await writeJob(scene,job);continue;}
    // Grave antes de criar. Em caso de interrupção, nunca repita automaticamente a criação.
    job.status='running';await writeJob(scene,job);
    try{
      const sender=game.users.get(job.userId),item=await fromUuid(job.itemUuid),source=scene.tokens.get(job.sourceId);
      if(!sender||!item?.actor||!source?.actor||source.actor.uuid!==job.casterUuid||!item.actor.testUserPermission(sender,'OWNER'))throw Error('Evocador, item ou permissão não está mais disponível.');
      checkDimensionalWards(scene,center(source),{summonPoints:job.entries.map(entry=>entry.origin)},'summon');
      for(const entry of job.entries){
        const form=await resolveSummonForm(entry.formUuid,sender,entry.blueprint??job.config.summonBlueprint),proto=form.prototypeToken.toObject();
        if(job.config.preparedSummon&&job.config.animalGroup)
          validateAnimalGroup(item.actor,[{actor:form}],{...job.config,animalGroup:{...job.config.animalGroup,count:1}});
        summonPosition(scene,entry.origin,Number(proto.width)||1,Number(proto.height)||1);
      }
      const profile=job.config.chronogenesis;
      const preceding=profile&&profile.single!==false&&(profile.replace??(profile.kind==='permanent'))?
        cronogenesisPrevious(job.casterUuid,profile.kind):[];
      const results=[];
      for(const entry of job.entries){
        const result=await beginSummon(item,{...job.config,formUuid:entry.formUuid,summonBlueprint:entry.blueprint??job.config.summonBlueprint},
          {sceneId:scene.id,sourceId:job.sourceId,origin:entry.origin},{id:job.id},sender,{entryId:entry.entryId,startsAt:job.dueAt});
        const body=job.deformed?.[Number(entry.entryId)];
        if(body)try{
          await attachDeformedCreation(item,body,result,scene,source,sender);
        }catch(error){
          await dismissSummon(result.actor,'ritual de aglutinação interrompido',job.whisper);
          throw error;
        }
        results.push(result);job.created.push({actorId:result.actor.id,tokenId:result.token.id});await writeJob(scene,job);
      }
      for(const actor of preceding)await dismissSummon(actor,'substituído por nova criação de Cronogênesis',job.whisper);
      try{await summonVisual(job,item,results);}catch(error){ui.notifications.warn(`Criaturas invocadas; confira o visual: ${error.message}`);}
      job.status='done';
      const units={seconds:'segundos',minutes:'minutos',hours:'horas',days:'dias',weeks:'semanas',rounds:'rodadas'};
      await report(job,'done',`<p><strong>${esc(job.name)}</strong>: ${results.length} criatura(s) invocada(s): ${results.map(r=>esc(r.state.formName)).join(', ')}. Duração: ${job.config.lastingCreation?"permanente":job.config.permanentSummon?"até a morte do evocador ou do Enviado":esc(job.config.duration)+" "+esc(units[job.config.unit])+", a partir da chegada prevista"}. ${job.config.summonIndependent?"Controle com o mestre":"Controle concedido ao evocador"}; o mestre pode encerrar pela aba Efeitos.</p>`);
      await writeJob(scene,job);
    }catch(error){job.status='interrupted';job.error=error.message;await writeJob(scene,job);await report(job,'interrupted',`<p>${esc(job.name)}: ${esc(error.message)}. Confira ${job.created.length} criatura(s) já criada(s) antes de repetir.</p>`);}
  }
}
export async function requestCancelSummon(scene,id){
  if(!game.user.isGM)throw Error('Só o mestre pode cancelar uma invocação agendada.');
  await ChatMessage.create({user:game.user.id,whisper:game.users.filter(u=>u.isGM).map(u=>u.id),content:'<p>Cancelar agendamento de invocação.</p>',
    flags:{[MODULE_ID]:{cancelSummon:{sceneId:scene.id,id,status:'pending'}}}});
}
export function registerSummonJobs(enqueue){
  const check=()=>{if(primary())enqueue(processSummonJobs);};
  Hooks.on('updateWorldTime',check);Hooks.on('canvasReady',check);Hooks.on('updateUser',check);
  Hooks.on('updateSetting',s=>{if(s.key?.startsWith('tagmar-calendario.'))check();});
  Hooks.on('createChatMessage',message=>{
    const request=message.getFlag(MODULE_ID,'cancelSummon');if(!primary()||request?.status!=='pending')return;
    enqueue(async()=>{
      if(message.getFlag(MODULE_ID,'cancelSummon')?.status!=='pending')return;
      const sender=game.users.get(message.author?.id??message.user?.id),scene=game.scenes.get(request.sceneId);
      if(!sender?.isGM||!scene)throw Error('Cancelamento sem permissão.');
      const job=summonJobs(scene).find(j=>j.id===request.id);
      await message.update({[`flags.${MODULE_ID}.cancelSummon.status`]:'done'});
      if(job){await writeJob(scene,{...job,status:'cancelled'});await report(job,'cancelled','<p>Agendamento cancelado pelo mestre. Cópias que já haviam sido criadas permanecem sob controle da mesa.</p>');}
    });
  });
  check();
}
