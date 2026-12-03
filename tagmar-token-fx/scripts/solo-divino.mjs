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
  if(item.type!=='Magia'||config.nonmagicalPower||config.innatePower||!priest(item.actor))return '1d20';
  return all(scene).some(state=>active(state)&&covers(scene,state,source))?'19':'1d20';
}

async function refreshGrounds(scene,applyMarker){
  const previous=all(scene),next=[];
  for(const site of previous){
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
        if(!ids.length||canvas.scene?.id!==button.dataset.tagmarDivineGround){
          ui.notifications.warn('Marque os alvos na cena de Solo Divino.');
          return;
        }
        await ChatMessage.create({whisper:[game.user.id],content:'<p>Marcando intenção maligna.</p>',
          flags:{[MODULE_ID]:{castRequest:{kind:'mark-divine-ground',status:'pending',
            itemUuid:message.getFlag(MODULE_ID,'castRequest')?.itemUuid,scene:canvas.scene.id,original:message.id,targets:ids}}}});
      });
    }
  });
}
