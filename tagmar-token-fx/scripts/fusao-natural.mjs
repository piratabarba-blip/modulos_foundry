import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const field='naturalFusion', grant='naturalFusionSkill', merged='naturalFusionDonor';
const status='flags.'+MODULE_ID+'.castRequest.status';
const stamp=()=>calendarNow(game)??game.time.worldTime;
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=text=>foundry.utils.escapeHTML(String(text));
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const active=effect=>!effect.disabled&&!timer(effect)?.expired&&(!timer(effect)?.endsAt||
  timer(effect).endsAt>(timer(effect).clock==='world'?game.time.worldTime:stamp()));
const stat=(actor,resource)=>actor.system[resource+(actor.type==='NPC'?'_npc':'')];
const dead=actor=>!actor||actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||stat(actor,'ef')?.value<=0;
const activeMarker=actor=>actor.effects.find(effect=>timer(effect)?.[field]?.phase==='active'&&active(effect));
const skillTotal=item=>Number(item.system.total)||Number(item.system.nivel)||0;
const actors=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const distance=(a,b)=>Math.hypot((a.object.center.x-b.object.center.x)*a.parent.grid.distance/a.parent.grid.size,
  (a.object.center.y-b.object.center.y)*a.parent.grid.distance/a.parent.grid.size,(a.elevation??0)-(b.elevation??0));

function compatible(token,caster,source,id){
  const actor=token?.actor,category=actor?.flags?.tagmarSync?.categoryCode;
  return token?.object&&source?.object&&actor.type==='NPC'&&actor.uuid!==caster.uuid&&
    (!category||['AG','AD'].includes(category))&&!dead(actor)&&!token.hidden&&distance(source,token)<=2.001&&
    (!token.getFlag(MODULE_ID,merged)||token.getFlag(MODULE_ID,merged).id===id)&&
    actor.effects.some(effect=>{
      const bond=timer(effect)?.animalBond;
      return active(effect)&&bond?.owner===caster.uuid&&bond.family==='elo-animal'&&bond.permanent===true;
    });
}

function parseSpec(scene,source,actor,spec,rule){
  const [lines,phobias='',...extra]=String(spec??'').split('||');
  const risks=phobias.split(/[,\n]/u).map(value=>value.trim()).filter(Boolean);
  if(extra.length||risks.length!==rule.phobias||new Set(risks.map(fold)).size!==risks.length)
    throw Error('Informe '+rule.phobias+' fobia(s) distintas após || quando exigido.');
  const seen=new Set();
  const donors=lines.split(/\r?\n/u).map(line=>line.trim()).filter(Boolean).map(line=>{
    const [name,consent,...rest]=line.split('|').map(value=>value.trim());
    const matches=scene.tokens.filter(token=>token.id===name||fold(token.name)===fold(name));
    const token=matches.length===1?matches[0]:null;
    if(!token||rest.length||!['consente','resiste'].includes(fold(consent))||seen.has(token.actor?.uuid)||
      !compatible(token,actor,source))throw Error('Use um animal vivo e distinto com Elo Animal permanente, ao toque. Informe consente ou resiste.');
    seen.add(token.actor.uuid);
    return {id:token.id,resists:fold(consent)==='resiste'};
  });
  if(!donors.length||donors.length>rule.donors)throw Error('Este nível aceita de 1 a '+rule.donors+' animais.');
  return {donors,risks};
}

function skills(actor){
  const map=new Map();
  for(const item of actor.items){
    if(item.type!=='Habilidade'||Number(item.system.nivel)<=0||item.getFlag(MODULE_ID,grant))continue;
    const key=fold(item.name);
    if(!map.has(key)||skillTotal(item)>skillTotal(map.get(key)))map.set(key,item);
  }
  return map;
}

function fusionSkills(caster,donors,add,id){
  const own=skills(caster),sources=donors.map(skills);
  const keys=new Set([...own.keys(),...sources.flatMap(map=>[...map.keys()])]);
  const additions=[];
  for(const key of keys){
    const original=own.get(key),entries=[original,...sources.map(source=>source.get(key))].filter(Boolean);
    const values=entries.map(skillTotal),total=add?values.reduce((sum,value)=>sum+value,0):Math.max(...values);
    const data=(original??entries[0]).toObject();
    for(const field of ['_id','_stats','folder','sort','ownership'])delete data[field];
    data.effects=[];
    data.system={...data.system,nivel:1,total,ajuste:{atributo:'',valor:0},bonus:total-1,penalidade:0};
    data.flags={...data.flags,[MODULE_ID]:{[grant]:id}};
    additions.push(data);
  }
  return additions;
}

async function cleanDonors(id){
  for(const scene of game.scenes)for(const token of scene.tokens){
    const old=token.getFlag(MODULE_ID,merged);
    if(old?.id!==id)continue;
    await token.update({hidden:old.hidden,['flags.'+MODULE_ID+'.-='+merged]:null});
  }
}

async function activateFusion(caster,pending,applyMarker){
  const data=timer(pending)[field],scene=game.scenes.get(data.scene),source=scene?.tokens.get(data.source);
  const item=caster.items.get(data.item),ready=[];
  if(!item||dead(caster)||!source?.object)throw Error('Evocação interrompida.');
  for(const donor of data.donors){
    const token=scene.tokens.get(donor.id);
    if(!compatible(token,caster,source,data.id))throw Error('Um animal saiu do alcance ou perdeu o elo.');
    if(donor.resists){
      const force=data.force-Math.floor(data.karma/2);
      const rm=await spellResistance(token.actor,force,'Magía',{whisper:data.whisper,token:token});
      if(rm?.success!==false)continue;
    }
    ready.push(token);
  }
  if(!ready.length)throw Error('Os animais resistiram à fusão.');
  const combine=values=>data.rule.sum?values.reduce((sum,value)=>sum+value,0):Math.max(...values);
  const members=ready.map(token=>token.actor);
  const attributes=Object.fromEntries(['INT','AUR','CAR','FOR','FIS','AGI','PER'].map(key=>
    [key,combine([caster,...members].map(actor=>Number(actor.system.atributos?.[key])||0))]));
  const pool=(key,ratio,part)=>members.reduce((sum,actor)=>sum+Math.floor(Math.max(0,Number(stat(actor,key)?.[part])||0)*ratio),0);
  const temporaryEH=pool('eh',data.rule.eh,'value'),temporaryEF=pool('ef',data.rule.ef,'value');
  const threshold=(Number(stat(caster,'eh')?.max)+pool('eh',data.rule.eh,'max'))/2;
  const name='Fusão Natural '+data.level;
  const state={...data,phase:'active',threshold,halfChecked:false,frenzyAt:null,exposure:null,lastRM:null,lastRF:null,flashAt:null};
  const docs=fusionSkills(caster,members,data.rule.sum,data.id);
  let created=[];
  try{
    if(docs.length)created=await caster.createEmbeddedDocuments('Item',docs);
    for(const token of ready)await token.update({hidden:true,['flags.'+MODULE_ID+'.'+merged]:{id:data.id,hidden:token.hidden}});
    await applyMarker(caster,item,{reviewedLevel:data.level,duration:1,unit:'weeks',markerKey:data.id,effectName:name,
      spiritAttributes:attributes,temporaryEH,temporaryEF,strictTemporaryEH:true,strictTemporaryEF:true,
      naturalFusionState:state,effectNote:'Animais unidos: '+ready.map(token=>token.name).join(', ')+
        (data.risks.length?'. Fobias: '+data.risks.join(', '):'.')},source.object,data.id,data.whisper);
    if(!activeMarker(caster))throw Error('A fusão não pôde ser registrada na ficha.');
  }catch(error){
    if(created.length)await caster.deleteEmbeddedDocuments('Item',created.map(entry=>entry.id));
    await cleanDonors(data.id);
    throw error;
  }finally{
    await pending.delete();
  }
  const controls=data.rule.phobias?[
    ['expose','Exposição à fobia'],['flash','Fobia instantânea'],['relief','Alívio ou fuga']
  ]:data.rule.frenzy?[['relief','Alívio ou fuga']]:[];
  await ChatMessage.create({whisper:data.whisper,content:'<p>'+name+' · '+esc(ready.map(token=>token.name).join(', '))+
    '.</p>'+controls.map(([mode,label])=>'<button type="button" data-fusion-action="'+mode+'">'+label+'</button>').join(''),
    flags:{[MODULE_ID]:{naturalFusionControl:{item:caster.items.get(data.item).uuid,id:data.id}}}});
}

export async function invokeNaturalFusion({item,c,source,scene,record,message,karma,pay,applyMarker}){
  const caster=item.actor;
  if(!karma||dead(caster)||caster.effects.some(effect=>timer(effect)?.[field]&&active(effect)))throw Error('Já existe uma fusão ou evocação em curso.');
  for(const name of ['convocacao animal','forca mutua'])if(!caster.items.some(entry=>entry.type==='Magia'&&fold(entry.name)===name&&Number(entry.system.nivel)>=10))
    throw Error('A fusão exige Convocação Animal 10 e Força Mútua 10.');
  const spec=parseSpec(scene,source,caster,record?.subject,c.animalFusion);
  const state={...spec,phase:'pending',rule:c.animalFusion,level:c.reviewedLevel,id:message.id,scene:scene.id,source:source.id,
    item:item.id,force:karma.force,karma:karma.spent,whisper:message.whisper,starts:stamp()+75};
  await message.update({[status]:'running'});
  await applyMarker(caster,item,{reviewedLevel:c.reviewedLevel,markerKey:state.id+'-rito',effectName:'Fusão Natural · Evocando',
    effectCondition:'Cinco rodadas de evocação',blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,naturalFusionState:state},
    source.object,state.id,message.whisper);
  const marker=caster.effects.find(effect=>timer(effect)?.[field]?.id===state.id);
  if(!marker)throw Error('O rito não pôde ser registrado.');
  try{await pay(caster,karma);}catch(error){await marker.delete();throw error;}
  await message.update({[status]:'done',content:'<p>Fusão Natural '+c.reviewedLevel+' em evocação. Conclui após cinco rodadas.</p>'});
}

const saveState=(effect,data)=>effect.update({['flags.'+MODULE_ID+'.spellTimer.'+field]:data});
async function testStress(actor,data,force){
  const result=await spellResistance(actor,force,'Magía',{whisper:data.whisper});
  if(result?.success!==false)return;
  data.frenzyAt=stamp();
  await ChatMessage.create({whisper:data.whisper,content:'<p>'+esc(actor.name)+' entra em frenesi. A mestragem assume suas ações. Se não houver fuga ou alívio, haverá RF após dez rodadas.</p>'});
}

export async function naturalFusionAction(item,sender,request,message){
  const actor=item?.actor,effect=actor&&activeMarker(actor),data=effect&&structuredClone(timer(effect)[field]);
  if(!sender?.isGM||!data||data.id!==request.original||!data.rule.frenzy)throw Error('Somente a mestragem controla as fobias e o frenesi da fusão ativa.');
  const now=stamp();
  switch(request.mode){
    case 'expose':
      if(!data.rule.phobias||data.exposure!==null)throw Error('Já existe exposição ou o nível não tem fobias.');
      data.exposure=now;data.lastRM=now;
      if(data.frenzyAt===null)await testStress(actor,data,10);
      break;
    case 'flash':
      if(!data.rule.phobias)throw Error('Este nível não tem fobias.');
      data.flashAt=now+15;
      break;
    case 'relief': {
      data.exposure=null;
      if(data.frenzyAt!==null){
        const round=now+150;
        data.reliefAt=round;
      }
      break;
    }
    default:throw Error('Ação de Fusão Natural inválida.');
  }
  await saveState(effect,data);
  await message.update({[status]:'done',content:'<p>Condição da Fusão Natural atualizada.</p>'});
}

async function tickStress(actor,effect,applyMarker){
  const old=timer(effect)[field],data=structuredClone(old),now=stamp();
  const source=game.scenes.get(data.scene)?.tokens.get(data.source);
  if(data.reliefAt!=null&&data.reliefAt<=now){
    data.frenzyAt=null;data.lastRF=null;data.reliefAt=null;
    await ChatMessage.create({whisper:data.whisper,content:'<p>O frenesi de '+esc(actor.name)+' terminou.</p>'});
  }
  if(data.frenzyAt===null){
    const half=!data.halfChecked&&Number(stat(actor,'eh')?.value)<=data.threshold;
    if(half){
      data.halfChecked=true;
      await testStress(actor,data,10);
    }
    if(data.frenzyAt===null&&data.exposure!==null&&now>=data.lastRM+15){
      data.lastRM=now;
      await testStress(actor,data,10+Math.floor((now-data.exposure)/15));
    }
  }
  if(data.frenzyAt!==null&&data.reliefAt==null&&now>=data.frenzyAt+150&&(data.lastRF===null||now>=data.lastRF+15)){
    data.lastRF=now;
    const result=await actor._rollResistencia(10+Math.floor((now-data.frenzyAt-150)/15),'Física',{whisper:data.whisper});
    if(result?.success===false){
      data.frenzyAt=null;data.exposure=null;
      await actor.toggleStatusEffect('unconscious',{active:true});
    }
  }
  if(data.flashAt!==null&&now>=data.flashAt&&source?.object&&actor.items.get(data.item)){
    data.flashAt=null;
    await applyMarker(actor,actor.items.get(data.item),{reviewedLevel:data.level,markerKey:data.id+'-fobia',
      effectName:'Fusão Natural · Fobia instantânea',duration:1,unit:'rounds',combatModifier:-5,skillModifier:-5},
      source.object,data.id,data.whisper);
  }
  if(JSON.stringify(data)!==JSON.stringify(old))await saveState(effect,data);
}

export async function rollNaturalFusionSkill(item){
  if(item.type!=='Habilidade'||!item.actor||!item.isOwner)return false;
  const id=activeMarker(item.actor)&&timer(activeMarker(item.actor))[field].id;
  const borrowed=item.getFlag(MODULE_ID,grant);
  if(borrowed&&!id)throw Error('A habilidade de Fusão Natural terminou.');
  if(!id||borrowed)return false;
  const skill=item.actor.items.find(entry=>entry.getFlag(MODULE_ID,grant)===id&&fold(entry.name)===fold(item.name));
  if(!skill)return false;
  await skill.rollTagmarItem();
  return true;
}

export function registerNaturalFusion(enqueue,isGM,applyMarker){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      const live=new Set();
      for(const actor of actors().values()){
        for(const effect of actor.effects){
          const data=timer(effect)?.[field];
          if(!data||!active(effect))continue;
          if(dead(actor)){
            await effect.delete();
            continue;
          }
          if(data.phase==='pending'){
            const scene=game.scenes.get(data.scene),source=scene?.tokens.get(data.source);
            if(!source||data.donors.some(entry=>!scene.tokens.has(entry.id))){
              await effect.delete();
            }else if(source.object&&stamp()>=data.starts){
              try{await activateFusion(actor,effect,applyMarker);live.add(data.id);}
              catch(error){
                if(actor.effects.has(effect.id))await effect.delete();
                await ChatMessage.create({whisper:data.whisper,content:'<p>Fusão Natural interrompida. '+esc(error.message)+'</p>'});
              }
            }
            continue;
          }
          live.add(data.id);
          if(data.rule.frenzy)await tickStress(actor,effect,applyMarker);
        }
        const id=activeMarker(actor)&&timer(activeMarker(actor))[field].id;
        const expired=actor.items.filter(entry=>entry.getFlag(MODULE_ID,grant)&&entry.getFlag(MODULE_ID,grant)!==id);
        if(expired.length)await actor.deleteEmbeddedDocuments('Item',expired.map(entry=>entry.id));
      }
      const orphaned=new Set(game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.getFlag(MODULE_ID,merged)?.id))
        .filter(id=>id&&!live.has(id)));
      for(const id of orphaned)await cleanDonors(id);
    });
  };
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('canvasReady',sweep);
  Hooks.on('updateActor',(actor,change)=>{
    if(activeMarker(actor)&&['eh','eh_npc'].some(key=>change.system?.[key]?.value!==undefined))sweep();
  });
  Hooks.on('deleteActiveEffect',effect=>{if(timer(effect)?.[field])sweep();});
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const control=message.getFlag(MODULE_ID,'naturalFusionControl');
    if(!control||!game.user.isGM)return;
    for(const button of html.querySelectorAll('[data-fusion-action]'))button.addEventListener('click',async()=>{
      await ChatMessage.create({whisper:[game.user.id],content:'<p>Condição de Fusão Natural.</p>',flags:{[MODULE_ID]:{
        castRequest:{kind:'natural-fusion-action',status:'pending',itemUuid:control.item,original:control.id,mode:button.dataset.fusionAction}
      }}});
    });
  });
}
