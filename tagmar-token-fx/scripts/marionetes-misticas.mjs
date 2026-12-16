import {MODULE_ID,edgeDistance} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {summonPosition} from './summoning.mjs';
import {rollSkillRank} from './seducao-effects.mjs';

const path='flags.'+MODULE_ID+'.',status=path+'castRequest.status';
const puppetKey='mysticPuppet',sensesKey='puppetSenses',proxyKey='puppetSpellProxy',exhaustedKey='brokenMysticPuppet';
const time=()=>calendarNow(game)??game.time.worldTime;
const esc=value=>foundry.utils.escapeHTML(String(value));
const norm=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const resource=(actor,name)=>name+(actor.type==='NPC'?'_npc':'');
const value=(actor,name)=>Number(actor.system[resource(actor,name)]?.value);
const field=(actor,name)=>'system.'+resource(actor,name)+'.value';
const resolve=id=>id?fromUuidSync(id):null;
const puppet=actor=>actor?.getFlag(MODULE_ID,puppetKey);
const senses=actor=>actor?.effects.find(effect=>!effect.disabled&&!effect.isSuppressed&&timer(effect)?.puppetSenses);
const dead=actor=>!actor||actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||value(actor,'ef')<=-16;
const tell=(message,text)=>message.update({[status]:'done',content:'<p>'+esc(text)+'</p>'});
const copyData=item=>{
  const raw=item.toObject();
  for(const key of ['_id','folder','_stats','ownership','sort'])delete raw[key];
  raw.effects=[];
  return raw;
};
const documentPoint=token=>{
  const p=token&&center(token);
  return p?{...p,z:token.elevation??0}:null;
};
function distance(scene,p,q){
  if(!p||!q)return Infinity;
  const scale=scene.grid.distance/scene.grid.size;
  return Math.hypot((p.x-q.x)*scale,(p.y-q.y)*scale,(p.z??0)-(q.z??0));
}
const broken=(actor,state)=>!actor||(state?.collapse??16)>0&&(actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||value(actor,'ef')<=-(state?.collapse??16));
const channel=link=>link?.channel??(link?.level===9);
function tooFar(scene,source,token,limit){
  if(limit==null)return false;
  return (limit===1?edgeDistance(scene,source,token,{elevation:true}):distance(scene,documentPoint(source),documentPoint(token)))>limit+0.001;
}
function puppetLink(actor){
  const state=puppet(actor),link=state?.animation;
  const source=resolve(link?.source),token=resolve(state?.token);
  if(!state||!link||link.ready>time()||link.ends<=time()||!source?.actor||source.actor.uuid!==state.owner||
    token?.actor?.uuid!==actor.uuid||!source.parent||source.parent!==token.parent||broken(actor,state)||dead(source.actor)||
    tooFar(source.parent,source,token,state.range))return null;
  return {state,link,source,token,owner:source.actor};
}
export function checkPuppetUse(item){
  if(senses(item.actor)&&item.type==='Magia'&&norm(item.name)!=='marionetes misticas')
    throw Error('Retorne aos próprios sentidos ou canalize por uma marionete habilitada.');
  if(puppet(item.actor)&&['Magia','Combate','Tecnica_Combate','Habilidade'].includes(item.type)){
    const active=puppetLink(item.actor);
    if(!active)throw Error('A marionete está inerte.');
    if(item.type==='Magia'&&(!item.getFlag(MODULE_ID,proxyKey)||!channel(active.link)))
      throw Error('A canalização desta magia não está ativa na marionete.');
  }
}
export function puppetProxyContext(item){
  const sourceSpell=item?.getFlag(MODULE_ID,proxyKey);
  if(!sourceSpell)return null;
  checkPuppetUse(item);
  const active=puppetLink(item.actor),original=active?.owner?.items.get(sourceSpell);
  if(!original||original.type!=='Magia'||Number(original.system.nivel)<Number(item.system.nivel))
    throw Error('A magia original da marionete mudou ou a conexão foi rompida.');
  return {...active,original,unlimited:true};
}
export function commitPuppetProxy(ctx,ownerChanges){
  const latest=puppetLink(ctx.token.actor);
  if(!latest||!channel(latest.link)||latest.owner.uuid!==ctx.owner.uuid)
    throw Error('A canalização pela marionete foi interrompida.');
  return latest.owner.update(ownerChanges);
}
export function redirectPuppetTargets(targets,item,c,scene){
  if(item.type!=='Magia'||c.nonmagicalPower||!['targets','touch-choice'].includes(c.targetMode))return {targets,counts:new Map()};
  const receivers=new Map(),counts=new Map();
  for(const target of targets){
    const link=puppetLink(target.actor);
    const actual=link?.source.parent===scene&&link.link.redirect!==false&&link.source.object?link.source.object:target;
    receivers.set(actual.actor.uuid,actual);
    counts.set(actual.actor.uuid,(counts.get(actual.actor.uuid)??0)+1);
  }
  return {targets:[...receivers.values()],counts};
}

async function buyPuppet(record,owner,f){
  const [name,rawGrade,rawWay,...extra]=String(record?.subject??'').split('|').map(value=>value.trim());
  const grade=norm(rawGrade||'simples'),way=norm(rawWay||'comprada');
  if(!name||!['simples','realista'].includes(grade)||!['comprada','fabricada'].includes(way)||extra.length)
    throw Error('Use nome | simples ou realista | comprada ou fabricada.');
  let price=grade==='simples'?f.simple:f.real;
  if(way==='fabricada'){
    if(f.checkSkill){
      const skill=owner.items.find(item=>item.type==='Habilidade'&&norm(item.name)===norm(f.skill));
      if(!skill||await rollSkillRank(skill)<(grade==='simples'?f.easy:f.hard))throw Error('Confira '+f.skill+' e a dificuldade da fabricação no FX.');
    }
    price=Math.round(price*(100-f.discount))/100;
  }
  return {name,price:price+f.connectors};
}
async function makePuppet({item,c,source,scene,request,record,sender,message,karma,pay}){
  const owner=item.actor,f=c.puppetRite,{name,price}=await buyPuppet(record,owner,f),gold=Number(owner.system.dinheiro?.mo);
  if(!karma||f.charge&&price&&!(gold>=price))throw Error('Confira o Karma e o custo de '+price+' MO.');
  const raw=owner.toObject(),point=request.origin;
  for(const key of ['_id','_stats','folder','sort'])delete raw[key];
  const ef=resource(owner,'ef'),eh=resource(owner,'eh'),kp=resource(owner,'karma');
  if(f.placement!=null&&(f.placement===1?edgeDistance(scene,source,point,{point:true}):distance(scene,documentPoint(source),{...point,z:source.elevation}))>f.placement+0.001)
    throw Error('Posicione a marionete dentro do alcance definido no FX.');
  const id=message.id,state={id,owner:owner.uuid,name,range:c.puppetRite.range,level:c.reviewedLevel,ready:time(),
    ef:f.body,regenAt:time()+f.interval,interval:f.interval,collapse:f.collapse,repair:f.repair,repairEH:f.repairEH,animation:null};
  const size={width:1,height:1};
  const xy=summonPosition(scene,point,size.width,size.height);
  raw.name=name+' · Marionete Mística';
  raw.flags={[MODULE_ID]:{[puppetKey]:state}};
  raw.effects=[];
  raw.ownership={default:0,[sender.id]:CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER};
  for(const user of game.users)if(!user.isGM&&owner.testUserPermission(user,'OWNER'))raw.ownership[user.id]=3;
  raw.system={...raw.system,atributos:{...raw.system.atributos,INT:0},
    [ef]:{...raw.system[ef],value:f.body,max:f.body},[eh]:{...raw.system[eh],value:raw.system[eh].max},[kp]:{...raw.system[kp],value:0,max:0}};
  raw.items=owner.items.filter(doc=>['Combate','Habilidade','Tecnica_Combate'].includes(doc.type)&&doc.system.tipo!=='MAG'&&
    !doc.flags?.tagmarSync?.healTarget).map(copyData);
  raw.prototypeToken={...source.toObject(),...size,actorLink:true,delta:{},flags:{},effects:[]};
  let doc,token;
  try{
    doc=await Actor.create(raw,{renderSheet:false});
    [token]=await scene.createEmbeddedDocuments('Token',[{...xy,...size,actorId:doc.id,actorLink:true,name:raw.name,
      texture:foundry.utils.deepClone(source._source.texture),disposition:source.disposition}]);
    await doc.setFlag(MODULE_ID,puppetKey,{...state,token:token.uuid});
    await pay(owner,karma,f.charge&&price?{'system.dinheiro.mo':gold-price}:{});
  }catch(error){
    if(token)await token.delete();
    if(doc)await doc.delete();
    throw error;
  }
  await tell(message,raw.name+' criada. '+f.body+' EF, '+raw.system[eh].max+' EH. '+(state.range==null?'Sem limite de distância.':'Conectores de '+state.range+' m.'));
}
function selectedPuppets(scene,ids,owner){
  const tokens=ids.map(id=>scene.tokens.get(id));
  if(!tokens.length||tokens.some(token=>!puppet(token?.actor)||puppet(token.actor).owner!==owner.uuid||broken(token.actor,puppet(token.actor))))
    throw Error('Marque as marionetes místicas prontas, preparadas por este místico.');
  return tokens;
}
async function deactivate(actor,state){
  const mark=actor.effects.find(effect=>timer(effect)?.puppetAnimation?.id===state.animation?.id&&timer(effect)?.puppetAnimation);
  await actor.setFlag(MODULE_ID,puppetKey,{...state,animation:null,ef:value(actor,'ef'),regenAt:time()+(state.interval??3600)});
  const temporary=actor.items.filter(i=>i.getFlag(MODULE_ID,proxyKey)).map(i=>i.id);
  if(temporary.length)await actor.deleteEmbeddedDocuments('Item',temporary);
  if(mark)await mark.delete();
  const owner=resolve(state.owner),eye=senses(owner);
  if(eye&&timer(eye).puppetSenses===actor.uuid)await eye.delete();
}
async function breakPuppet(actor,state){
  await deactivate(actor,state);
  await actor.update({[path+'-='+puppetKey]:null,[path+exhaustedKey]:true});
}
async function enchantOrAnimate({item,c,scene,source,targetIds,sender,message,karma,pay}){
  const action=c.puppetRite.action,owner=item.actor,tokens=selectedPuppets(scene,targetIds,owner);
  if(!karma)throw Error('Confirme o Karma da evocação.');
  if(action==='upgrade'){
    const token=tokens[0],state=puppet(token.actor);
    if(tokens.length!==1)throw Error('Marque uma marionete para ajustar os conectores.');
    await pay(owner,karma);
    await token.actor.setFlag(MODULE_ID,puppetKey,{...state,range:c.puppetRite.range,level:c.reviewedLevel});
    await tell(message,c.puppetRite.range==null?'Conectores sem limite de distância.':'Conectores ajustados para '+c.puppetRite.range+' m.');
    return;
  }
  const busy=game.actors.filter(actor=>{
    const state=puppet(actor);
    return state?.owner===owner.uuid&&Number(state.animation?.ends)>time()&&!tokens.some(token=>token.actor.uuid===actor.uuid);
  });
  if(busy.length+tokens.length>c.puppetRite.capacity||tokens.some(token=>puppet(token.actor).animation?.ends>time()||
    tooFar(scene,source,token,puppet(token.actor).range)))
    throw Error('Confira a quantidade e o alcance dos conectores de cada marionete inativa.');
  const f=c.puppetRite,ready=time()+15*f.delay*tokens.length,ends=ready+15*f.rounds;
  const living=owner.items.filter(doc=>doc.type==='Magia'&&doc.id!==item.id&&Number(doc.system.nivel)>0);
  await pay(owner,karma);
  for(const token of tokens){
    const {actor}=token,old=puppet(actor);
    const previous=actor.items.filter(doc=>doc.getFlag(MODULE_ID,proxyKey)).map(doc=>doc.id);
    if(previous.length)await actor.deleteEmbeddedDocuments('Item',previous);
    if(f.channel&&living.length)await actor.createEmbeddedDocuments('Item',living.map(spell=>{
      const data=copyData(spell);
      return {...data,flags:{...data.flags,[MODULE_ID]:{[proxyKey]:spell.id}}};
    }));
    await actor.setFlag(MODULE_ID,puppetKey,{...old,ef:value(actor,'ef'),animation:{
      id:message.id,source:source.uuid,spell:item.uuid,level:c.reviewedLevel,channel:f.channel,redirect:f.redirect,fragile:f.fragile,ready,ends,whisper:message.whisper,author:sender.id
    }});
  }
  if(!f.delay)await tickPuppets?.();
  await tell(message,tokens.length+' marionete(s) conectando por '+(tokens.length*f.delay)+' rodada(s), depois ativas por '+c.puppetRite.rounds+' rodadas.');
}
export async function resolvePuppetRite(ctx){
  const {item,c,scene,source,targetIds,message,applyMarker}=ctx,action=c.puppetRite.action;
  if(action==='create')return makePuppet(ctx);
  if(action==='upgrade'||action==='animate')return enchantOrAnimate(ctx);
  if(action==='return'){
    const mark=senses(item.actor);
    if(!mark)throw Error('O místico já está usando os próprios sentidos.');
    await mark.delete();
    return tell(message,'Sentidos retornaram ao místico.');
  }
  const [target]=selectedPuppets(scene,targetIds,item.actor);
  if(!puppetLink(target.actor))throw Error('Marque uma marionete que esteja ativa.');
  if(action==='release'){
    await deactivate(target.actor,puppet(target.actor));
    return tell(message,'A conexão com a marionete cessou.');
  }
  if(action==='focus'){
    if(senses(item.actor))throw Error('Retorne aos próprios sentidos antes de mudar de marionete.');
    await applyMarker(item.actor,item,{reviewedLevel:c.reviewedLevel,markerKey:message.id,effectName:'Marionetes Místicas · sentidos remotos',
      effectCondition:'Enquanto usar os sentidos da marionete',blocksTraining:c.puppetRite.defenseless,blocksWeaponAttacks:c.puppetRite.defenseless,blocksMovement:c.puppetRite.still,
      puppetSenses:target.actor.uuid,effectNote:'Selecione o token da marionete para usar seus sentidos.'
    },source.object,message.id,message.whisper);
    const focus=senses(item.actor);
    if(focus)await focus.setFlag(MODULE_ID,'puppetExposure',c.puppetRite.expose);
    return tell(message,'Sentidos transferidos para '+target.name+'.');
  }
  throw Error('Ação desconhecida.');
}

let tickPuppets;
export function registerPuppetRites(enqueue,isGM,applyMarker){
  const tick=()=>{
    if(!isGM())return;
    const relevant=game.actors.filter(actor=>puppet(actor));
    if(!relevant.length)return;
    void enqueue(async()=>{
      for(const actor of relevant){
        const state=puppet(actor),link=state?.animation,clock=time();
        if(!state)continue;
        if(broken(actor,state)){await breakPuppet(actor,state);continue;}
        if(link&&(link.ends<=clock||link.fragile!==false&&value(actor,'ef')<state.ef)){await deactivate(actor,state);continue;}
        if(link&&clock>=link.ready){
          const active=puppetLink(actor);
          const mark=actor.effects.find(effect=>timer(effect)?.puppetAnimation?.id===link.id);
          if(active&&!mark){
            const spell=resolve(link.spell);
            if(spell)await applyMarker(actor,spell,{reviewedLevel:link.level,effectName:'Marionete em atividade',markerKey:link.id,
              duration:Math.max(1,link.ends-clock),unit:'seconds',puppetAnimation:{id:link.id},
              effectNote:[link.fragile!==false?'Uma perda de EF quebra a conexão.':'',link.redirect!==false?'Magias diretas são redirecionadas para o místico.':''].filter(Boolean).join(' ')
            },active.token.object??{document:active.token},link.id,link.whisper);
          }
          if(!active){
            if(mark)await mark.delete();
            const owner=resolve(state.owner),eye=senses(owner);
            if(eye&&timer(eye).puppetSenses===actor.uuid)await eye.delete();
          }
          continue;
        }
        if(link||clock<state.regenAt)continue;
        const interval=state.interval||3600,ticks=Math.floor((clock-state.regenAt)/interval)+1,updates={};
        for(const name of ['ef','eh']){
          const max=Number(actor.system[resource(actor,name)]?.max);
          if(Number.isFinite(max)&&value(actor,name)<max)updates[field(actor,name)]=Math.min(max,value(actor,name)+ticks*((name==='ef'?state.repair:state.repairEH)??1));
        }
        await actor.update({...updates,[path+puppetKey]:{...state,regenAt:state.regenAt+ticks*interval}});
      }
    });
  };
  tickPuppets=tick;
  for(const hook of ['updateWorldTime','canvasReady','deleteToken'])Hooks.on(hook,tick);
  Hooks.on('updateActor',(actor,changes)=>{
    if(puppet(actor)&&((changes.system??{})[resource(actor,'ef')]||Object.hasOwn(changes,field(actor,'ef'))))tick();
  });
  Hooks.on('updateToken',(_doc,change)=>{if(['x','y','elevation'].some(key=>key in change))tick();});
  Hooks.on('preUpdateToken',(token,change,options)=>{
    if(options.tagmarFxForcedMovement||!['x','y','elevation'].some(key=>key in change))return;
    if(token.actor?.getFlag(MODULE_ID,exhaustedKey)||puppet(token.actor)&&!puppetLink(token.actor)){
      ui.notifications.warn('A marionete está inerte.');return false;
    }
  });
  Hooks.on('preUpdateActor',(actor,change)=>{
    const focus=senses(actor);
    if(!focus||focus.getFlag(MODULE_ID,'puppetExposure')===false)return;
    const hero=field(actor,'eh'),body=field(actor,'ef'),old=value(actor,'eh');
    const incoming=change[hero]??foundry.utils.getProperty(change,hero);
    if(!Number.isFinite(incoming)||incoming>=old)return;
    const updated=Number(change[body]??foundry.utils.getProperty(change,body)??value(actor,'ef'))-(old-incoming);
    if(Object.hasOwn(change,hero))change[hero]=old;
    else foundry.utils.setProperty(change,hero,old);
    if(Object.hasOwn(change,body))change[body]=updated;
    else foundry.utils.setProperty(change,body,updated);
  });
}
