import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const base='flags.'+MODULE_ID+'.spellTimer';
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const placeholder=item=>item.getFlag(MODULE_ID,'copiedSkillPlaceholder')===true;
const active=effect=>{
  const d=timer(effect),time=d?.clock==='world'?game.time.worldTime:calendarNow(game);
  return !effect.disabled&&!effect.isSuppressed&&!d?.expired&&Number.isFinite(time)&&time<d?.endsAt;
};
const capacity=(entry,item)=>entry.type===item.type&&fold(entry.name)===fold(item.name);
const revisions=['FOR','FIS','AGI'];

function copiedEntries(actor){
  return actor.effects.filter(active).flatMap(effect=>{
    const t=timer(effect);
    return t?.morph?.phase==='waiting'?[]:t?.skillCopies??[];
  });
}

export function temporarySkillCopy(item,result){
  if(!item.actor||!['Habilidade','Tecnica_Combate','Combate'].includes(item.type))return;
  const rows=copiedEntries(item.actor);
  const matching=item.type==='Combate'?rows.filter(row=>row.type==='grupo'&&row.name===item.system.tipo):
    rows.filter(row=>capacity(row,item));
  if(!matching.length)return;
  const learned=Number(item.system.nivel)||0;
  if(item.type==='Combate'){
    const rank=Math.max(...matching.map(row=>row.total));
    const base=learned>0?learned:1;
    if(rank>0&&(learned<=0||rank>base)){
      result.trained=true;
      result.bonus=Math.max(result.bonus,rank-base);
    }
    return;
  }
  const attr=item.system.ajuste?.atributo;
  const modifier=Number(item.actor.system.atributos?.[attr])||0;
  const actual=learned>0?Number(item.type==='Habilidade'?item.system.total:item.system.fa):1+modifier;
  const score=Math.max(...matching.map(row=>row.kind==='rank'?row.total+modifier:row.total));
  if(Number.isFinite(actual)&&score>=-7&&(score>actual||learned<=0)){
    result.bonus=Math.max(result.bonus,score-actual);
    if(learned<=0){result.trained=true;result.bonus=score-actual;}
  }
}

function available(actor,morph=false,rule){
  if(!actor)return [];
  return actor.items.filter(item=>Number(item.system.nivel)>0&&(
    item.type==='Habilidade'&&(rule?.edited?rule.skills>0:morph||revisions.includes(item.system.ajuste?.atributo))||
    !morph&&item.type==='Tecnica_Combate'&&(!rule?.edited||rule.techniques>0)));
}

export function mimicryFields(rule){
  if(!rule.mimicry)return '';
  const marked=[...game.user.targets][0]?.actor;
  const esc=value=>foundry.utils.escapeHTML(String(value));
  const options=available(marked,false,rule.mimicry).map(item=>'<option value="'+esc(item.id)+'">'+esc(item.name)+' · '+
    (item.type==='Habilidade'?'Habilidade':'Técnica de combate')+'</option>');
  if(rule.mimicry.groups)for(const [name,rank] of Object.entries(marked?.system.grupos??{}))
    if(Number(rank)>0)options.push('<option value="group:'+esc(name)+'">Grupo de armas '+esc(name)+'</option>');
  return '<label>Capacidades observadas<select data-mimicry multiple size="5">'+options.join('')+'</select></label>';
}

async function createPlaceholders(actor,entries){
  const source=entries.filter(entry=>entry.raw);
  const needed=source.filter((entry,index)=>!actor.items.some(item=>capacity(entry,item))&&
    source.findIndex(row=>row.type===entry.type&&fold(row.name)===fold(entry.name))===index);
  if(!needed.length)return;
  await actor.createEmbeddedDocuments('Item',needed.map(entry=>{
    const raw=structuredClone(entry.raw);
    delete raw._id;delete raw.folder;delete raw._stats;
    raw.system={...raw.system,nivel:0,total:0,fa:0};
    raw.flags={[MODULE_ID]:{copiedSkillPlaceholder:true}};
    return raw;
  }));
}

function trimEntries(entries){return entries.map(({raw,...entry})=>entry);}

export async function borrowMimicry({item,c,request,source,target,message,karmaCost,pay,applyMarker}){
  if(!target?.actor||!karmaCost)throw Error('Marque a criatura observada e confirme o Karma.');
  const {amount,copyChoices}=request,rule=c.mimicry;
  if(!Number.isSafeInteger(amount)||amount<0||(!rule.edited&&amount>5)||!Array.isArray(copyChoices)||!copyChoices.length||
    copyChoices.length>rule.skills+rule.techniques+rule.groups||new Set(copyChoices).size!==copyChoices.length)
    throw Error('Confira as rodadas de observação e as capacidades escolhidas.');
  const counts={Habilidade:0,Tecnica_Combate:0,grupo:0},raws=available(target.actor,false,rule),penalty=Math.max(0,(rule.initialLoss??5)-amount*(rule.perRound??1));
  const entries=copyChoices.map(id=>{
    if(typeof id==='string'&&id.startsWith('group:')){
      const name=id.slice(6),rank=Number(target.actor.system.grupos?.[name]);
      if(++counts.grupo>rule.groups||!(rank>0))throw Error('Grupo de armas indisponível.');
      return {type:'grupo',name,total:Math.max(0,(rule.groupHigher?Math.max:Math.min)(karmaCost.force,rank)-penalty)};
    }
    const ability=raws.find(entry=>entry.id===id);
    if(!ability)throw Error('Escolha uma capacidade disponível na ficha observada.');
    const limit=ability.type==='Habilidade'?rule.skills:rule.techniques;
    if(++counts[ability.type]>limit)throw Error('Capacidade acima do limite deste nível.');
    const actual=Number(ability.type==='Habilidade'?ability.system.total:ability.system.fa);
    if(!Number.isFinite(actual))throw Error('Confira o total de '+ability.name+'.');
    const total=Math.max(-7,(rule.higher?Math.max:Math.min)(actual,karmaCost.force)-penalty);
    return {type:ability.type,name:ability.name,total,kind:'total',raw:ability.toObject()};
  });
  const status='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[status]:'running'});
  try{
    await pay(item.actor,karmaCost);
    await applyMarker(item.actor,item,{...c,markerKey:message.id,skillCopies:trimEntries(entries),
      effectNote:c.effectNote+' '+entries.map(row=>row.name+' '+row.total).join(', ')+'.'},source.object,message.id,message.whisper);
    await createPlaceholders(item.actor,entries);
    await message.update({[status]:'done',content:'<p>Mimetismo · '+entries.length+' capacidade(s) copiada(s).</p>'});
  }catch(error){await message.update({[status]:'interrupted'});throw error;}
}

function appearance(token){
  return {width:token.width,height:token.height,texture:{
    src:token.texture.src,scaleX:token.texture.scaleX,scaleY:token.texture.scaleY,tint:token.toObject().texture.tint
  }};
}

export async function startMorph({item,c,source,target,message,applyMarker}){
  const fx=c.morphFx,existing=item.actor.effects.find(effect=>!effect.disabled&&!timer(effect)?.expired&&timer(effect)?.morph);
  const status='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[status]:'running'});
  try{
    if(c.morph==='return'){
      if(!existing)throw Error('O Transmorfo já está na forma natural.');
      await clearBorrowing(existing);
      await existing.delete();
    }else{
      if(existing)throw Error('Volte à forma natural antes de assumir outro corpo.');
      if(!target?.actor||target.actor.uuid===item.actor.uuid)throw Error('Marque uma ficha para copiar.');
      if(!fx&&(target.actor.statuses.has('dead')||target.actor.statuses.has('unconscious')||target.actor.statuses.has('sleep')))
        throw Error('Marque um humanoide vivo e consciente.');
      const entries=(fx?.skills===false?[]:available(target.actor,true)).map(ability=>({type:ability.type,name:ability.name,
        kind:'rank',total:Number(ability.system.nivel),raw:ability.toObject()}));
      const cal=calendarNow(game),clock=cal===null?'world':'tagmar',now=cal??game.time.worldTime;
      const unit=fx?({rounds:15,seconds:1,minutes:60,hours:3600,days:86400,weeks:604800})[c.unit]:86400;
      const ready=now+(fx?.wait??600),fade=ready+(fx?c.duration:361)*unit;
      const morph={phase:'waiting',...(fx?{fx}:{}),tokenUuid:source.uuid,ready,fade,original:appearance(source),form:appearance(target),
        name:target.name};
      await applyMarker(item.actor,item,{...c,reviewedLevel:1,effectName:'Transmorfo · copiando '+target.name,
        morph,skillCopies:trimEntries(entries),effectNote:fx?c.effectNote:'A mudança leva dez minutos. A memória é conduzida pela mestragem.'},
      source.object,message.id,message.whisper,{clock,endsAt:fade+(fx?.fade??90)*unit});
      const fresh=item.actor.effects.find(e=>!e.disabled&&timer(e)?.morph?.ready===ready&&timer(e)?.source===item.uuid);
      if(!fresh)throw Error('A forma não foi registrada.');
      try{
        await createPlaceholders(item.actor,entries);
        if(fx?.wait===0)await advanceMorph(fresh,timer(fresh),now);
      }catch(error){await fresh.delete();throw error}
    }
    await message.update({[status]:'done',content:'<p>Forma do Transmorfo registrada em Efeitos.</p>'});
  }catch(error){await message.update({[status]:'interrupted'});throw error;}
}

export async function advanceMorph(effect,state,now){
  if(!active(effect)||!Number.isFinite(now))return;
  const morph=state.morph;
  if(morph.phase==='waiting'&&now>=morph.ready){
    const token=await fromUuid(morph.tokenUuid);
    if(!token?.actor||token.actor.uuid!==effect.parent.uuid){await effect.delete();return;}
    await token.update(morph.form);
    await effect.update({name:'Transmorfo · '+morph.name,[base+'.morph.phase']:'active',
      [base+'.note']:morph.fx?.skills===false?'Aparência copiada sem habilidades.':'Forma copiada. Usa o melhor nível das habilidades sem ganhar as magias da vítima.'});
  }
  if(now>=morph.fade&&morph.phase!=='fading')await effect.update({
    name:'Transmorfo · regressão',[base+'.morph.phase']:'fading',
    [base+'.note']:'A transformação está regredindo.'
  });
}

export async function clearBorrowing(effect){
  const state=timer(effect);
  if(!state?.skillCopies&&!state?.morph)return;
  const actor=effect.parent;
  if(state.morph&&state.morph.phase!=='waiting'){
    const token=await fromUuid(state.morph.tokenUuid);
    if(token?.actor?.uuid===actor.uuid&&token.texture.src===state.morph.form.texture.src)
      await token.update(state.morph.original);
  }
  const retained=actor.effects.filter(other=>other.id!==effect.id&&active(other)).flatMap(other=>timer(other)?.skillCopies??[]);
  const unused=actor.items.filter(item=>placeholder(item)&&!retained.some(row=>capacity(row,item))).map(item=>item.id);
  if(unused.length)await actor.deleteEmbeddedDocuments('Item',unused);
}


// Uma substituição recalcula sobre a ficha sem a redução anterior.
// Só devolvemos a parcela retirada, preservando o dano sofrido no intervalo.
const matchesScale=(doc,s)=>doc&&s&&Math.abs(doc.texture.scaleX-s.x)<0.0001&&Math.abs(doc.texture.scaleY-s.y)<0.0001;
const setScale=(doc,s)=>doc.update({'texture.scaleX':s.x,'texture.scaleY':s.y},{animate:false});
export async function releaseShrink(effect){
  const s=timer(effect)?.shrunk;
  if(!s||s.restored)return;
  const actor=effect.parent;
  if(s.scaled){
    const doc=await fromUuid(s.token);
    if(matchesScale(doc,s.scaled))await setScale(doc,s.original);
  }
  if(s.lost&&actor){
    const pool=actor.system[s.key];
    const max=pool.max+(actor.effects.has(effect.id)&&!effect.disabled&&!effect.isSuppressed?s.cap:0);
    if(Number.isFinite(max)&&pool.value<max)await actor.update({['system.'+s.key+'.value']:Math.min(max,pool.value+s.lost)});
  }
  if(actor?.effects.has(effect.id))await effect.update({[base+'.shrunk.restored']:true});
}

export async function shrinkMarker(actor,c,token,context,commit){
  const f=c.shrinkFx,p=context.scenePoint;
  const useKey=p?'shrink-'+p.sceneId+'-'+p.x+'-'+p.y:'shrink-body';
  const existing=actor.effects.find(e=>timer(e)?.useKey===useKey);
  const old=existing&&active(existing)?timer(existing).shrunk:null;
  if(old&&f.stronger&&old.level>=c.reviewedLevel)return false;
  const s={level:c.reviewedLevel,percent:f.remaining,restored:false};
  const marker={...c,shrinkFx:null,shrunk:s,useKey};
  if(p)return commit(marker);
  const npc=actor.type==='NPC',key=npc?'ef_npc':'ef',pool=actor.system[key];
  const vb=Number(actor.system[npc?'v_base':'vb'])+(old?.slow??0);
  if(f.scaleVB&&Number.isFinite(vb)&&vb>0){
    s.slow=vb-Math.ceil(vb*Math.max(f.remaining,f.floorVB)/100);
    marker.wolfSpeed=-s.slow;
  }
  const doc=token?.document??token;
  if(doc&&f.scaleImage){
    s.token=doc.uuid;
    s.original=old?.token===doc.uuid&&matchesScale(doc,old.scaled)?old.original:{x:doc.texture.scaleX,y:doc.texture.scaleY};
    const ratio=Math.max(0.1,f.remaining/100);
    s.scaled={x:s.original.x*ratio,y:s.original.y*ratio};
  }
  const previous=old?.scaled?await fromUuid(old.token):null;
  if((f.scaleEF||old?.lost)&&[pool?.value,pool?.max].every(Number.isFinite)){
    const loss=v=>f.scaleEF&&v>0?Math.max(0,v-Math.max(f.floorEF,Math.floor(v*f.remaining/100))):0;
    s.key=key;
    s.cap=loss(pool.max+(old?.cap??0));
    s.lost=loss(pool.value+(old?.lost??0));
  }
  const delta=(old?.lost??0)-(s.lost??0);
  const initial=pool?.value;
  if(!await commit(marker))return false;
  if(delta)await actor.update({['system.'+key+'.value']:initial+delta});
  if(previous&&(!s.scaled||s.token!==old.token)&&matchesScale(previous,old.scaled))await setScale(previous,old.original);
  if(s.scaled)await setScale(doc,s.scaled);
  return true;
}

export function registerBorrowing(enqueue,primaryGM){
  const clean=effect=>{
    if(primaryGM()?.id===game.user.id&&(timer(effect)?.morph||timer(effect)?.skillCopies))enqueue(()=>clearBorrowing(effect));
  };
  Hooks.on('deleteActiveEffect',clean);
  Hooks.on('updateActiveEffect',effect=>{if(effect.disabled)clean(effect);});
}
