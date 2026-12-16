import {fxEnabled} from './fx-enabled.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const key='divineGrounds',path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const all=scene=>scene.getFlag(MODULE_ID,key)??[];
const esc=text=>foundry.utils.escapeHTML(String(text));
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const stamp=()=>calendarNow(game)??game.time.worldTime;
const active=state=>state.ends>stamp();
const health=actor=>actor.type==='NPC'?'ef_npc':'ef';
const dead=actor=>actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||actor.system[health(actor)]?.value<=-16;

function covers(scene,state,token){
  const spot=center(token),ratio=scene.grid.distance/scene.grid.size;
  return Boolean(spot&&ratio>0&&Math.hypot(spot.x-state.origin.x,spot.y-state.origin.y)*ratio<=state.radius);
}

const lab=()=>fxEnabled();
const marker=site=>fromUuidSync(site.source)?.actor?.effects.find(e=>e.id===site.effect&&e.getFlag(MODULE_ID,'spellTimer')?.markerKey==='solo-'+site.id);
function inForce(site){
  if(!site.editable)return active(site);
  const effect=marker(site),t=effect?.getFlag(MODULE_ID,'spellTimer');
  if(!lab()||!effect||effect.disabled||effect.isSuppressed||t?.expired)return false;
  const time=t.clock==='world'?game.time.worldTime:calendarNow(game);
  return time!=null&&time<t.endsAt;
}
const validCreature=t=>t?.actor&&['Personagem','NPC'].includes(t.actor.type)&&!dead(t.actor);
const stage=t=>Number(t.actor.system.estagio);
const eligible=(site,token,scene)=>validCreature(token)&&site.marked.includes(token.id)&&covers(scene,site,token);
const canDestroy=(site,t)=>site.destroy&&Number.isFinite(stage(t))&&stage(t)<=site.fatal;

function buttons(site,scene){
  const btn=(mode,text)=>'<button type="button" data-tagmar-divine-ground="'+esc(scene.id)+'" data-ground-mode="'+mode+'">'+text+'</button>';
  return '<div>'+(site.repel||site.destroy?btn('mark','Indicar afetados')+btn('clear','Retirar indicação'):'')+
    (site.destroy?btn('destroy','Confirmar destruição…'):'')+
    (site.boost&&!site.all?btn('bless','Beneficiar')+btn('unbless','Retirar benefício'):'')+btn('end','Encerrar área')+'</div>';
}
async function visitDivineGround(scene,site,item,applyMarker){
  const inside=[];
  for(const t of scene.tokens){
    if(!eligible(site,t,scene))continue;
    inside.push(t.id);
    if(site.inside.includes(t.id))continue;
    const whisper=game.users.filter(u=>u.isGM).map(u=>u.id);
    if(canDestroy(site,t)){
      await ChatMessage.create({whisper,content:'<p>Solo Divino · '+esc(t.name)+' está na faixa de destruição. O mestre pode confirmar pelo cartão da área.</p>'});
      continue;
    }
    if(!site.repel||site.cap>0&&(!Number.isFinite(stage(t))||stage(t)>site.cap))continue;
    const rm=site.roll?await spellResistance(t.actor,site.force,'Magía',{whisper,token:t,spell:'Solo Divino'}):null;
    if(site.roll&&rm?.success!==false)continue;
    if(!inForce(site)||!eligible(site,t,scene))continue;
    await applyMarker(t.actor,item,{reviewedLevel:site.level,duration:site.panic,unit:site.panicUnit,longDuration:true,
      markerKey:'panico-'+site.id,effectName:'Solo Divino · Pânico',effectNote:'Fuja da região. A mesa indica o caminho da fuga.'},
      t.object??{document:t},site.id,whisper);
  }
  return {...site,inside};
}
async function createGround({item,c,source,scene,request,message,karma,pay,applyMarker}){
  const actor=item.actor,g=c.divineGround,id=message.id,origin=center(source);
  if(!lab()||!karma||!origin)throw Error('Confira a origem e o Karma do Solo Divino.');
  const site={...g,id,origin:{x:origin.x,y:origin.y},source:item.uuid,radius:1000*Math.sqrt(g.area/Math.PI),
    level:c.reviewedLevel,force:g.fa||karma.force,inside:[],marked:[],beneficiaries:g.owner?[source.id]:[]};
  await message.update({[status]:'running'});
  try{
    await applyMarker(actor,item,{...c,markerKey:'solo-'+id,effectName:'Solo Divino · '+site.area+' km²'},source.object,id,message.whisper,{scenePoint:{sceneId:scene.id,...site.origin}});
    site.effect=actor.effects.find(e=>e.getFlag(MODULE_ID,'spellTimer')?.markerKey==='solo-'+id)?.id;
    if(!site.effect||!inForce(site))throw Error('O vínculo do Solo Divino não foi registrado.');
    await scene.setFlag(MODULE_ID,key,[...all(scene),site]);
    await pay(actor,karma);
  }catch(err){
    if(site.effect)await marker(site)?.delete();
    if(all(scene).some(r=>r.id===id))await scene.setFlag(MODULE_ID,key,all(scene).filter(r=>r.id!==id));
    throw err;
  }
  await message.update({[status]:'done',content:'<p><strong>Solo Divino</strong> · '+esc(c.effectNote)+'</p>'+
    '<p>Raio de '+site.radius.toLocaleString('pt-BR',{maximumFractionDigits:2})+' m.'+
    (g.repel?' Pânico '+(g.cap?'até estágio '+g.cap:'sem limite de estágio')+'.':'')+
    (g.destroy?' Destruição até estágio '+g.fatal+'.':'')+'</p>'+buttons(site,scene)});
}
async function changeGround(scene,site,request,message,applyMarker){
  const mode=request.mode,ids=request.targets;
  if(!inForce(site))throw Error('O Solo Divino já terminou.');
  const save=next=>scene.setFlag(MODULE_ID,key,all(scene).flatMap(row=>row.id!==site.id?[row]:next?[next]:[]));
  if(mode==='end'){
    await marker(site).delete();await save(null);
    await message.update({[status]:'done',content:'<p>Solo Divino encerrado.</p>'});
    return;
  }
  if(!Array.isArray(ids)||!ids.length||ids.some(id=>!scene.tokens.get(id)?.actor))throw Error('Marque os tokens na cena de Solo Divino.');
  if(mode==='destroy'){
    const t=scene.tokens.get(ids[0]);
    if(ids.length!==1||t.actor.uuid!==request.actorUuid||!site.inside.includes(t.id)||!eligible(site,t,scene)||!canDestroy(site,t))
      throw Error('Selecione um único alvo indicado, dentro da área e da faixa de destruição.');
    await t.actor.update({['system.'+health(t.actor)+'.value']:-16});
    await message.update({[status]:'done',content:'<p>Solo Divino · destruição confirmada para '+esc(t.name)+'.</p>'});
    return;
  }
  const prop=['bless','unbless'].includes(mode)?'beneficiaries':'marked';
  if(!['mark','clear','bless','unbless'].includes(mode))throw Error('Comando do campo inválido.');
  const list=new Set(site[prop]);
  for(const id of ids)if(mode==='bless'||mode==='mark')list.add(id);else list.delete(id);
  const next={...site,[prop]:[...list]};
  await save(await visitDivineGround(scene,next,fromUuidSync(site.source),applyMarker));
  await message.update({[status]:'done',content:'<p>Solo Divino · seleção do mestre atualizada.</p>'});
}

function hostile(token,site){
  const actor=token.actor;
  const category=actor?.flags?.tagmarSync?.categoryCode;
  return category==='MV'||category==='DE'||site.marked.includes(token.id);
}

function priest(actor){
  const sources=[actor?.system.profissao,...(actor?.items.filter(entry=>entry.type==='Profissao').map(entry=>entry.name)??[])];
  return sources.some(value=>/\bsacerdote\b/u.test(fold(value?.name??value)));
}

export function divineGroundDie(scene,source,item,config){
  if(item.type!=='Magia'||config.nonmagicalPower||config.innatePower)return '1d20';
  if(lab()){
    const applied=all(scene).filter(site=>site.editable&&site.boost&&(site.all||site.beneficiaries.includes(source.id))&&inForce(site)&&covers(scene,site,source));
    if(applied.length)return String(Math.max(...applied.map(s=>s.die)));
  }
  return priest(item.actor)&&all(scene).some(state=>!state.editable&&active(state)&&covers(scene,state,source))?'19':'1d20';
}

async function refreshGrounds(scene,applyMarker){
  const previous=all(scene),next=[];
  for(const site of previous){
    if(site.editable){
      if(inForce(site))next.push(await visitDivineGround(scene,site,fromUuidSync(site.source),applyMarker));
      continue;
    }
    if(!active(site))continue;
    const source=await fromUuid(site.source),inside=new Set();
    for(const token of scene.tokens){
      const actor=token.actor,level=Number(actor?.system.estagio);
      if(!source||!actor||actor.uuid===source.actor?.uuid||dead(actor)||!Number.isFinite(level)||level>site.repel||
        !hostile(token,site)||!covers(scene,site,token))continue;
      inside.add(token.id);
      if(site.inside.includes(token.id))continue;
      if(level<=site.destroy){
        const pool=health(actor);
        await actor.update({['system.'+pool+'.value']:-16});
        await actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
        await ChatMessage.create({whisper:site.whisper,content:'<p>Solo Divino destruiu '+esc(token.name)+'.</p>'});
        continue;
      }
      const rm=await spellResistance(actor,site.force,'Magía',{whisper:site.whisper});
      if(rm?.success!==false)continue;
      await applyMarker(actor,source,{reviewedLevel:site.level,duration:1,unit:'days',markerKey:site.id,
        effectName:'Solo Divino · Pânico',effectNote:'Fuja do local por um dia. A mestragem indica o caminho da fuga.'},
        token.object,site.id,site.whisper);
    }
    next.push({...site,inside:[...inside]});
  }
  if(JSON.stringify(previous)!==JSON.stringify(next))await scene.setFlag(MODULE_ID,key,next);
}

export async function consecrateDivineGround({item,c,source,scene,request,message,karma,pay,applyMarker}){
  if(c.divineGround.editable&&lab())return createGround({item,c,source,scene,request,message,karma,pay,applyMarker});
  const actor=item.actor;
  for(const required of ['esconjuracao','solo sagrado'])
    if(!actor.items.some(entry=>entry.type==='Magia'&&fold(entry.name)===required&&Number(entry.system.nivel)>=10))
      throw Error('Solo Divino exige Esconjuração 10 e Solo Sagrado 10.');
  if(!karma||!Number.isFinite(request.origin?.x)||!Number.isFinite(request.origin?.y))
    throw Error('Informe o Karma e marque o local do ritual.');
  const profile=c.divineGround;
  const site={id:message.id,source:item.uuid,origin:request.origin,area:profile.area,radius:1000*Math.sqrt(profile.area/Math.PI),
    ends:stamp()+profile.days*86400,level:c.reviewedLevel,repel:profile.repel,destroy:profile.destroy,force:karma.force,
    whisper:message.whisper,inside:[],marked:[]};
  await message.update({[status]:'running'});
  await scene.setFlag(MODULE_ID,key,[...all(scene).filter(active),site]);
  try{await pay(actor,karma);}
  catch(error){await scene.setFlag(MODULE_ID,key,all(scene).filter(row=>row.id!==site.id));throw error;}
  await refreshGrounds(scene,applyMarker);
  await message.update({[status]:'done',content:'<p>Solo Divino · '+site.area+' km² por '+profile.days+' dias. Afasta até Estágio '+
    site.repel+' e destrói até Estágio '+site.destroy+'.</p><button type=button data-tagmar-divine-ground="'+esc(scene.id)+'">Marcar intenção maligna</button>'});
}

export async function markDivineGround(request,message,sender,applyMarker){
  const scene=game.scenes.get(request.scene),site=scene&&all(scene).find(row=>row.id===request.original);
  if(sender?.isGM&&site?.editable&&lab())return changeGround(scene,site,request,message,applyMarker);
  if(!sender?.isGM||!site||!active(site))throw Error('A mestragem marca intenção maligna em uma área ativa.');
  const list=request.targets;
  if(!Array.isArray(list)||!list.length||list.some(id=>!scene.tokens.get(id)?.actor))throw Error('Marque as criaturas nesta cena.');
  const targets=[...new Set([...site.marked,...list])];
  await scene.setFlag(MODULE_ID,key,all(scene).map(row=>row.id===site.id?{...row,marked:targets}:row));
  await refreshGrounds(scene,applyMarker);
  await message.update({[status]:'done',content:'<p>Intenção maligna registrada para os alvos marcados.</p>'});
}

export function registerDivineGrounds(enqueue,isGM,applyMarker){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const scene of game.scenes)if(all(scene).length)await refreshGrounds(scene,applyMarker);
    });
  };
  const removed=effect=>{if(lab()&&effect.getFlag(MODULE_ID,'spellTimer')?.markerKey?.startsWith?.('solo-'))sweep()};
  Hooks.on('deleteActiveEffect',removed);
  Hooks.on('updateActiveEffect',effect=>{if(effect.disabled)removed(effect)});
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('canvasReady',sweep);
  Hooks.on('updateToken',sweep);
  Hooks.on('createToken',sweep);
  Hooks.on('deleteToken',sweep);
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    for(const button of html.querySelectorAll('[data-tagmar-divine-ground]')){
      button.hidden=!game.user.isGM;
      button.addEventListener('click',async()=>{
        const ids=[...game.user.targets].map(token=>token.id);
        const mode=button.dataset.groundMode;
        if(!ids.length&&mode!=='end'||canvas.scene?.id!==button.dataset.tagmarDivineGround){
          ui.notifications.warn('Marque os alvos na cena de Solo Divino.');
          return;
        }
        const token=canvas.scene.tokens.get(ids[0]),actorUuid=token?.actor?.uuid,sceneId=canvas.scene.id;
        if(mode==='destroy'){
          if(ids.length!==1||!actorUuid)return ui.notifications.warn('Selecione apenas um alvo indicado para a destruição.');
          const ok=await foundry.applications.api.DialogV2.confirm({window:{title:'Solo Divino · confirmar destruição'},
            content:'<p>Confirmar a destruição de <strong>'+esc(token.name)+'</strong>? A EF da ficha será definida como −16.</p>',
            defaultYes:false,rejectClose:false});
          if(!ok||canvas.scene?.id!==sceneId)return;
        }
        await ChatMessage.create({whisper:[game.user.id],content:'<p>Solo Divino · atualizando a área.</p>',
          flags:{[MODULE_ID]:{castRequest:{kind:'mark-divine-ground',status:'pending',...(mode?{mode,actorUuid}:{}),
            itemUuid:message.getFlag(MODULE_ID,'castRequest')?.itemUuid,scene:canvas.scene.id,original:message.id,targets:ids}}}});
      });
    }
  });
}
