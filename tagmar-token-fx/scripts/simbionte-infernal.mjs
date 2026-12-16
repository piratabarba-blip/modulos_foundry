import {edgeDistance} from './core.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const flag='infernalSymbiosis';
const week=604800;
const tiers=[{rank:1,stage:4,bonus:2},{rank:2,stage:8,bonus:4},{rank:3,stage:14,bonus:6}];
const now=()=>calendarNow(game)??game.time.worldTime;
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const escape=text=>foundry.utils.escapeHTML(String(text??''));
const record=actor=>actor?.getFlag(MODULE_ID,flag);
const key=(actor,attr)=>'system.'+attr+(actor.type==='NPC'?'_npc':'')+'.value';
const points=(actor,attr)=>Number(foundry.utils.getProperty(actor,key(actor,attr)));
const baseStage=actor=>Number(actor?._source.system.estagio);
const dead=actor=>!actor||points(actor,'ef')<=-16||actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead');
const controller=(host,demon,previous)=>baseStage(host)-baseStage(demon)>=3?'host':
  baseStage(demon)-baseStage(host)>=3?'demon':previous;
const disputed=(host,demon)=>Math.abs(baseStage(host)-baseStage(demon))<=2;
const effectOf=(host,id)=>host?.effects.find(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.markerKey===id);
const gmRecipients=()=>game.users.filter(user=>user.isGM).map(user=>user.id);
const documentPair=async row=>({hostToken:await fromUuid(row.hostToken),demonToken:await fromUuid(row.demonToken)});
const itemKey='symbiosisControl';

export const symbiosisRank=actor=>tiers.findLast(tier=>baseStage(actor)>=tier.stage)?.rank;
export const symbiosisImmune=actor=>Boolean(record(actor)?.role==='host'&&record(actor)?.fx?.immune!==false);
export function assertSymbiontDomination(actor,rank){
  if(record(actor)||rank!==symbiosisRank(actor))throw Error('Use o Domínio Mental do Tipo correto antes de iniciar a simbiose.');
}

export function assertSymbiosisUse(item){
  const row=record(item.actor);
  if(!row||!['Magia','Tecnica_Combate','Combate','Habilidade'].includes(item.type)||item.getFlag(MODULE_ID,itemKey))return;
  if(row.fx)return;
  if(row.role==='demon')throw Error('Durante a simbiose, as ações são feitas pela ficha do hospedeiro.');
  if(row.controller==='demon'&&!game.user.isGM)throw Error('O simbionte controla as ações do hospedeiro.');
  const divine=origin=>fold(origin).includes('sacerdot');
  if(item.type==='Magia'&&(divine(item.flags?.tagmarSync?.acquisitionList)||item.actor.items.some(row=>row.type==='Profissao'&&divine(row.name))))
    throw Error('A presença do Simbionte Infernal bloqueia os milagres do hospedeiro.');
}


async function writePair(hostToken,demonToken,entry){
  const host=hostToken.actor,demon=demonToken.actor,f=entry.fx;
  const diff=baseStage(host)-baseStage(demon);
  const contested=f?(f.control==='contest'||f.control==='stage'&&Math.abs(diff)<f.difference):disputed(host,demon);
  const mode=!f?controller(host,demon,entry.controller):contested?entry.controller:
    f.control==='stage'?(diff>0?'host':'demon'):f.control;
  const rank=f?(baseStage(demon)>=f.stage3?3:baseStage(demon)>=f.stage2?2:1):symbiosisRank(demon);
  const bonus=f?f['bonus'+rank]:tiers[rank-1].bonus,shell=(f||mode==='host')&&entry.shell;
  const next={...entry,controller:mode,contested,rank,shell,
    nextRM:contested?(entry.nextRM??now()+(f?.interval??week)):null};
  const effect=effectOf(host,entry.id);
  const note=(mode==='host'?'Hospedeiro controla.':'Simbionte controla.')+' '+(contested?(f?'Controle em disputa.':'Experiência dividida igualmente. RM semanal.'):
    mode==='host'?'Toda a experiência fica com o hospedeiro.':'Toda a experiência fica com o simbionte.')+
    ' Estágio efetivo +'+bonus+'. '+(shell?'Armadura escarlate e negra invocada.':'')+
    ' A mestragem ajusta as escolhas de progressão, aparência e estatísticas correspondentes.';
  if(effect)await effect.update({
    changes:[{key:'system.estagio',mode:2,value:String(bonus),priority:20},
      ...(shell&&f?.armor?[{key:'system.d_ativa.valor',mode:2,value:String(f.armor),priority:20}]:[])],
    [path+'spellTimer.note']:note
  });
  await host.setFlag(MODULE_ID,flag,{...next,role:'host'});
  await demon.setFlag(MODULE_ID,flag,{...next,role:'demon'});
  return note;
}

async function endSymbiosis(entry,{destroy=false,damage=0}={}){
  const {hostToken,demonToken}=await documentPair(entry),host=hostToken?.actor,demon=demonToken?.actor;
  const marker=effectOf(host,entry.id);
  const action=host?.items.get(entry.controlItem);
  if(record(host)?.id===entry.id)await host.unsetFlag(MODULE_ID,flag);
  if(record(demon)?.id===entry.id)await demon.unsetFlag(MODULE_ID,flag);
  if(marker)await marker.delete();
  if(action?.getFlag(MODULE_ID,itemKey)===entry.id)await action.delete();
  if(!demon)return;
  if(destroy){
    await demon.update({[key(demon,'ef')]:-16});
    await demon.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
    return;
  }
  if(hostToken&&demonToken.parent.id===hostToken.parent.id){
    await demonToken.update({x:hostToken.x,y:hostToken.y,elevation:hostToken.elevation,hidden:entry.wasHidden},{animate:false,
      tagmarRegionResolved:true,tagmarWallResolved:true});
  }else await demonToken.update({hidden:entry.wasHidden});
  if(damage>0){
    const eh=Math.max(0,points(demon,'eh'));
    await demon.update({[key(demon,'eh')]:Math.max(0,eh-damage),[key(demon,'ef')]:points(demon,'ef')-Math.max(0,damage-eh)});
  }
}

async function beginSymbiosis({source,target,item,message,applyMarker,fx}){
  const demon=source.actor,host=target?.actor;
  if(!host||host.uuid===demon.uuid||record(demon)||record(host)||!Number.isSafeInteger(baseStage(host)))
    throw Error('Marque outra ficha. Os dois participantes precisam estar sem vínculo anterior.');
  if(!fx&&(!symbiosisRank(demon)||dead(demon)||dead(host)||edgeDistance(source.parent,source,target,{elevation:true})>1.5+0.00001))
    throw Error('Marque um humanoide vivo adjacente.');
  const raw=item.toObject();
  for(const field of ['_id','_stats','folder','ownership','sort'])delete raw[field];
  const [action]=await host.createEmbeddedDocuments('Item',[{...raw,effects:[],flags:{[MODULE_ID]:{[itemKey]:message.id,...(fx?{curseEdits:item.getFlag(MODULE_ID,'curseEdits')??[]}:{} )}}}]);
  const state={id:message.id,hostToken:target.uuid,demonToken:source.uuid,controller:'demon',nextRM:null,
    shell:false,notified:false,...(fx?{fx}:{}),controlItem:action.id,wasHidden:source.hidden};
  try{
    await applyMarker(host,item,{markerKey:state.id,reviewedLevel:1,effectName:'Simbiose Infernal',
      effectCondition:'Até o fim da simbiose',effectNote:'Simbiose em curso.'},target.object,message.id,message.whisper);
    if(!effectOf(host,state.id))throw Error('A simbiose não foi gravada na ficha.');
    const note=await writePair(target,source,state);
    await source.update({hidden:true});
    return note;
  }catch(error){
    await endSymbiosis(state);
    throw error;
  }
}

export async function checkSymbiosisControl({item,c,source,targetIds,scene,record:input,message,sender,applyMarker}){
  if(!sender.isGM)throw Error('A mestragem conduz a simbiose e seus testes.');
  const action=c.symbiosisAction,actor=item.actor;
  let note;
  if(action==='join')note=await beginSymbiosis({source,target:scene.tokens.get(targetIds[0]),item,message,applyMarker,fx:c.fusion});
  else{
    const entry=record(actor);
    if(!entry)throw Error('A ficha está livre de simbiose.');
    const {hostToken,demonToken}=await documentPair(entry),host=hostToken?.actor,demon=demonToken?.actor;
    const fx=entry.fx;
    if(!fx&&(dead(host)||dead(demon)))throw Error('Um dos participantes não está disponível.');
    if(action==='weekly'){
      const force=fx?.force??Number(input?.subject);
      if(!entry.contested||entry.nextRM===null||entry.nextRM>now()||!fx&&(!input?.subject||!Number.isSafeInteger(force)||force<0))
        throw Error('Confira se o vínculo está em disputa e se o intervalo já terminou.');
      const roll=fx?.roll===false?{success:entry.controller!=='host'}:await host._rollResistencia(force,'Magía',{whisper:message.whisper});
      if(typeof roll?.success!=='boolean')throw Error('O teste de RM não retornou resultado.');
      note=await writePair(hostToken,demonToken,{...entry,controller:roll.success?'host':'demon',nextRM:now()+(fx?.interval??week),notified:false});
    }else if(action==='armor'){
      if(!fx&&entry.controller!=='host')throw Error('O hospedeiro precisa ter o controle da simbiose para invocar a armadura.');
      note=await writePair(hostToken,demonToken,{...entry,shell:!entry.shell});
    }else if(action==='leave'){
      if(!fx&&(entry.controller!=='demon'||disputed(host,demon)))throw Error('A saída voluntária exige controle pleno do simbionte sobre um hospedeiro mais fraco.');
      await endSymbiosis(entry);
      note='O simbionte abandonou o hospedeiro. O indivíduo volta à ficha sem o acréscimo de Estágio.';
    }
  }
  await message.update({[status]:'done',content:'<p>'+escape(note)+'</p>'});
}

export async function trySymbiosisExorcism(target,level,message){
  const row=record(target);
  if(row?.role!=='host'||![row.fx?.minor??8,row.fx?.major??10].includes(level))return;
  const {demonToken}=await documentPair(row),demon=demonToken?.actor;
  if(!demon)return;
  const roll=await demon._rollResistencia(level,'Magía',{whisper:message.whisper});
  if(typeof roll?.success!=='boolean')throw Error('A RM do Simbionte Infernal não retornou resultado.');
  if(roll.success)return 'O simbionte passou na RM e permanece no hospedeiro';
  const damage=level===(row.fx?.major??10)?(row.fx?.damage??50):0;
  await endSymbiosis(row,{damage});
  return 'O simbionte falhou na RM e foi expulso'+(damage?', sofrendo '+damage+' pontos de dano':'');
}

export function registerSymbiosis(enqueue,isGM){
  Hooks.on('updateActor',(actor,changes)=>{
    const row=record(actor);
    if(!isGM()||!row||!changes.system)return;
    const stageChanged=Number.isFinite(changes.system.estagio);
    if(!stageChanged&&!dead(actor))return;
    void enqueue(async()=>{
      const live=record(actor);
      if(live?.id!==row.id)return;
      const {hostToken,demonToken}=await documentPair(live);
      if(dead(demonToken?.actor)||dead(hostToken?.actor)){
        await endSymbiosis(live,{destroy:live.fx?.death!==false&&dead(hostToken?.actor)&&live.controller==='host'&&!live.contested});
      }else if(stageChanged)await writePair(hostToken,demonToken,live);
    });
  });
  Hooks.on('updateWorldTime',()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      const actors=new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
        .filter(Boolean).map(actor=>[actor.uuid,actor]));
      for(const actor of actors.values()){
        const row=record(actor);
        if(row?.role!=='host'||!row.contested||row.fx?.interval===0||row.notified||now()<row.nextRM)continue;
        const {hostToken,demonToken}=await documentPair(row);
        if(record(demonToken?.actor)?.id!==row.id||record(hostToken?.actor)?.id!==row.id)continue;
        await writePair(hostToken,demonToken,{...row,notified:true});
        await ChatMessage.create({content:'<p>'+escape(actor.name)+' pode disputar o controle da Simbiose Infernal.</p>',whisper:gmRecipients()});
      }
    });
  });
}
