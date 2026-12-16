import {fxEnabled} from './fx-enabled.mjs';
import {fieldDamage,fieldExposureStamp} from './persistent-fields.mjs';
import {calendarNow} from './timers.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {resolveGust} from './gust.mjs';
import {absorbElement} from './elemental-protection.mjs';
import {MODULE_ID} from './core.mjs';
import {center} from './resistance-areas.mjs';
import {attackResult} from './cast-rules.mjs';
import {applyEnchantment} from './enchantment-actions.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const active=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const escape=value=>foundry.utils.escapeHTML(String(value));
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const fieldKey=field=>'nature:'+field.id;
export const natureField=field=>['nature-aid','ethereal-rain','winter'].includes(field?.kind);

const location=(scene,field,token)=>{
  const point=center(token),scale=scene.grid.size/scene.grid.distance;
  return point&&scale>0&&Math.hypot(point.x-field.x,point.y-field.y)<=field.radius*scale+0.001;
};
function enemy(scene,field,token){
  const caster=scene.tokens.get(field.sourceId);
  return token.actor.uuid!==field.casterUuid&&(field.designated?.includes(token.id)||
    (token.disposition===-1&&caster?.disposition===1||token.disposition===1&&caster?.disposition===-1));
}
function creatureOfDarkness(token,field){
  if(field.editedWeather)return !field.markedOnly||field.designated?.includes(token.id);
  const tag=fold(token.actor.system.categoria??token.actor.system.tipo_criatura);
  const category=token.actor.flags?.tagmarSync?.categoryCode;
  return field.designated?.includes(token.id)||category==='CMV'||category==='CDE'||
    /mort[oa]s?[- ]viv|d[eê]mon/.test(tag)||
    token.actor.items.some(item=>/^<(esqueleto|espectro|zumbi|fantasma|mumia|necrodragao)\b/.test(fold(item.name)));
}
function strongestAt(scene,field,token,clock){
  return (scene.getFlag(MODULE_ID,'weatherFields')??[])
    .filter(other=>other.kind==='nature-aid'&&!other.canceled&&other.clock===field.clock&&other.ready<=clock&&
      clock<other.endsAt&&location(scene,other,token))
    .sort((a,b)=>b.level-a.level||a.ready-b.ready||a.id.localeCompare(b.id))[0]?.id===field.id;
}
export async function removeNatureMarker(uuid,field){
  const actor=await fromUuid(uuid),effect=actor?.effects.find(e=>timer(e)?.useKey===fieldKey(field));
  if(effect)await effect.delete();
}

async function rainBreaksCasts(scene,field,sources){
  const seen=new Set(field.dispelled??[]);
  const candidates=new Map([...game.actors].map(actor=>[actor.uuid,actor]));
  for(const target of scene.tokens)if(target.actor)candidates.set(target.actor.uuid,target.actor);
  const names=new Map();
  for(const actor of candidates.values())for(const effect of actor.effects){
    const data=timer(effect);
    if(!active(effect)||!data?.source||seen.has(effect.uuid)||data.weatherOrigin?.id===field.id||data.useKey===fieldKey(field)||
       !Number.isInteger(data.effectLevel)||field.karma<=data.effectLevel)continue;
    const item=await fromUuid(data.source);
    const token=item?.type==='Magia'&&sources.get(item.actor?.uuid);
    if(!token)continue;
    seen.add(effect.uuid);
    await applyEnchantment({effect},()=>{});
    names.set(token,[...(names.get(token)??[]),effect.name]);
  }
  field.dispelled=[...seen];
  for(const [token,effects] of names)await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:token.actor,token}),
    whisper:token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):field.whisper,
    content:'<p>Chuva Etérea desfez '+effects.map(escape).join(', ')+'.</p>'});
}
async function rollNatureAttack(actor,token,field,whisper){
  const roll=await new Roll('1d20').evaluate();
  const result=attackResult(game.tagmar.tabela_resol,field.force,roll.total,field.damage);
  const amount=Math.min(field.damage,result.damage);
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor,token}),whisper,
    flavor:'Auxílio Natural · '+(result.color==='cinza'?'crítico, confira com a mesa':escape(result.color)+' · '+amount+' de dano')});
  if(amount)await actor._aplicarDano({valor:amount,isCura:false,curaTipo:null,isCritico:false},token.object??token);
}
// A mesa define a afinidade nos alvos marcados. O resultado de RF vale até o fim da área.
async function winterExposure(scene,field,actor,id,token,source,whisper,applyMarker){
  if(field.summer)return heatExposure(scene,field,actor,id,token,source,whisper,applyMarker);
  const marked=field.designated.includes(token.id)?field.marked:'normal';
  const multiplier=marked==='double'?2:marked==='bonus'?-1:marked==='ignore'?0:1;
  const roll=multiplier>0&&field.rollRF&&(field.penalty||field.ranged);
  if(!Object.hasOwn(field.resistance,id)){
    const result=roll?await spellResistance(actor,field.fa||field.force,'Física',{whisper,token}):{success:false};
    if(typeof result?.success!=='boolean')throw Error('Confira a RF de '+actor.name+'.');
    field.resistance[id]=result.success;
  }
  if(!actor.effects.some(e=>active(e)&&timer(e)?.useKey===fieldKey(field))){
    const change=value=>-Math.ceil(value/(field.resistance[id]?2:1))*multiplier;
    const general=change(field.penalty),ranged=change(field.ranged);
    await applyMarker(actor,source,{reviewedLevel:field.level,effectName:field.name+' '+field.level,
      useKey:fieldKey(field),combatModifier:general,skillModifier:general,
      winterFx:{general,ranged,sceneId:scene.id,fire:field.fire,cold:field.cold,points:field.points,water:field.water},
      effectNote:'Colunas '+general+'. Adicional à distância '+ranged+'. '+field.note
    },token.object??{document:token},field.id,whisper,{clock:field.clock,endsAt:field.endsAt});
  }
  const stamp=fieldExposureStamp(scene,field.started);
  if(field.loss&&field.hits[id]!==stamp){
    field.hits[id]=stamp;
    const value=await fieldDamage(actor,field.loss,'eh');
    if(value)await ChatMessage.create({whisper,content:'<p>Inverno · '+escape(token.name)+' perdeu '+value+' EH por exaustão.</p>'});
  }
}

async function heatExposure(scene,field,actor,id,token,source,whisper,applyMarker){
  const marked=field.designated.includes(token.id)?field.marked:'normal';
  const mult=marked==='double'?2:marked==='bonus'?-1:marked==='ignore'?0:1;
  const p=center(token);
  const near=!field.heatSkin||Math.hypot(p.x-field.x,p.y-field.y)<=field.heatRadius*scene.grid.size/scene.grid.distance+0.001;
  if(near&&field.penalty&&mult&&!Object.hasOwn(field.resistance,id)){
    const roll=mult>0&&field.rollRF?await spellResistance(actor,field.force,'Física',{whisper,token}):{success:false};
    if(typeof roll.success!=='boolean')throw Error('Confira a RF de '+actor.name+'.');
    field.resistance[id]=roll.success;
  }
  const general=near?-Math.ceil(field.penalty*mult/(field.resistance[id]?2:1)):0;
  const old=actor.effects.find(e=>active(e)&&timer(e)?.useKey===fieldKey(field));
  if(old&&timer(old).winterFx?.general!==general)await old.delete();
  if(general&&(!old||timer(old).winterFx?.general!==general)){
    await applyMarker(actor,source,{reviewedLevel:field.level,effectName:field.name+' · calor',
      useKey:fieldKey(field),combatModifier:general,skillModifier:general,
      winterFx:{general,ranged:0,sceneId:scene.id,fire:0,cold:0,points:0,water:0},effectNote:field.note
    },token.object??{document:token},field.id,whisper,{clock:field.clock,endsAt:field.endsAt});
  }
  const stamp=field.heatPulse?fieldExposureStamp(scene,field.started):'once';
  if((field.heatEH||field.heatEF)&&field.hits[id]!==stamp){
    field.hits[id]=stamp;
    const eh=field.heatEH?await fieldDamage(actor,field.heatEH,'eh'):0;
    const ef=field.heatEF?await fieldDamage(actor,field.heatEF,'direct-ef'):0;
    if(eh||ef)await ChatMessage.create({whisper,content:'<p>'+escape(field.name)+' · '+escape(token.name)+' perdeu '+eh+' EH e '+ef+' EF.</p>'});
  }
}

export function heatDamage(scene,source,target,element,value,magic=true){
  if(!['cold','fire','water'].includes(element)||!value)return value;
  let bonus=0,reduce=0,extra=0;
  for(const f of scene.getFlag(MODULE_ID,'weatherFields')??[]){
    if(!f.summer||f.canceled)continue;
    const now=f.clock==='world'?game.time.worldTime:calendarNow(game);
    if(now==null||now<f.ready||now>=f.endsAt)continue;
    if(f.heatSkin){
      if(source.actor?.uuid===f.casterUuid&&element==='fire')bonus=Math.max(bonus,f.fireGain);
      if(target.actor?.uuid===f.casterUuid){
        if(element==='fire')reduce=Math.max(reduce,magic?f.fireShield:(f.naturalFire?100:0));
        if(element==='cold'&&magic)extra=Math.max(extra,f.coldExtra);
      }
    }else if(magic&&location(scene,f,source)){
      if(element==='fire')bonus=Math.max(bonus,f.fireGain);
      if(element==='water')reduce=Math.max(reduce,f.waterLoss);
    }
  }
  return Math.ceil(value*(100+bonus)*(100+extra)*(100-reduce)/1000000);
}

const clockNow=t=>t.clock==='world'?game.time.worldTime:calendarNow(game);
const running=e=>active(e)&&Number.isFinite(timer(e)?.endsAt)&&clockNow(timer(e))!=null&&clockNow(timer(e))<timer(e).endsAt;
export function solarPower(actor){
  return actor?.effects.find(e=>timer(e)?.solar&&running(e))?.getFlag(MODULE_ID,'spellTimer').solar;
}
export function solarDamage(actor,percent){
  const f=solarPower(actor);
  return !f||percent<=0?0:f['solar'+Math.min(100,Math.ceil(percent/25)*25)];
}
export async function solarPulse(effect){
  const t=timer(effect),f=t?.solar;
  if(!f?.solarRadiance||!running(effect)||!f.targets?.length)return;
  const scene=game.scenes.get(f.sceneId),source=scene?.tokens.get(f.sourceId);
  if(!source||source.actor?.uuid!==effect.parent.uuid)return;
  const pulse=f.solarPulse?Math.floor((clockNow(t)-f.start)/15):0;
  if(pulse<=f.last)return;
  await effect.update({['flags.'+MODULE_ID+'.spellTimer.solar.last']:pulse});
  const seen=new Set([effect.parent.uuid]);
  for(const id of f.targets){
    const token=scene.tokens.get(id);
    if(!token?.actor||seen.has(token.actor.uuid)||f.solarRange&&!location(scene,{...center(source),radius:f.solarRadius},token))continue;
    seen.add(token.actor.uuid);
    const hit=await absorbElement(token.actor,'light',f.solarRadiance);
    if(hit.damage)await token.actor._aplicarDano({valor:hit.damage,resolvedDamageType:'light',isCura:false,curaTipo:null,isCritico:false},token.object??token);
  }
}
export function hasWind(scene){
  return fxEnabled()&&scene?.tokens.some(t=>t.actor?.effects.some(e=>timer(e)?.airControl&&running(e)));
}
export function windAttack(scene,source,target,{ranged,magical}){
  let penalty=0,blocked=false;
  if(!fxEnabled())return {penalty,blocked};
  for(const token of scene.tokens){
    for(const e of token.actor?.effects??[]){
      const f=timer(e)?.airControl;
      if(!f||!running(e)||f.sourceId!==token.id||f.sceneId!==scene.id)continue;
      const inside=t=>t.id===token.id||f.windSafe>0&&location(scene,{...center(token),radius:f.windSafe},t);
      const a=inside(source),b=inside(target);
      if(a===b||a&&!f.windCaster)continue;
      if(!magical&&ranged&&f.stopArrows)blocked=true;
      if(!ranged||f.windRanged)penalty=Math.max(penalty,f.windLoss);
    }
  }
  return {penalty,blocked};
}
const climateLabels={lightningMax:'Tempestade',sunMax:'Calor escaldante',iceMax:'Nevasca',windThrow:'Tornado · arremesso',windFall:'Tornado · recuo'};
const status='flags.'+MODULE_ID+'.castRequest.status';
export async function climateCast({item,c,source,message,applyMarker,karma,pay,rule}){
  if(!karma)throw Error('Confira o Karma do clima.');
  await message.update({[status]:'running'});
  const climateFx={...rule.climateFx,sourceId:source.id,sceneId:source.parent.id,cast:message.id,force:karma.force};
  await applyMarker(item.actor,item,{...c,markerKey:message.id,climateFx},source.object,message.id,message.whisper);
  const effect=item.actor.effects.find(e=>timer(e)?.climateFx?.cast===message.id);
  if(!effect)throw Error('Não foi possível registrar o clima.');
  try{await pay(item.actor,karma)}catch(err){await effect.delete();throw err}
  const buttons=Object.entries(climateLabels).map(([k,v])=>'<button type="button" data-climate="'+k+'">'+v+'</button>').join('');
  await message.update({[status]:'done',content:'<p>'+escape(rule.note)+'</p>'+buttons});
}
export function bindClimate(){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    for(const b of html.querySelectorAll('[data-climate]'))b.addEventListener('click',async()=>{
      const req=message.getFlag(MODULE_ID,'castRequest'),item=req&&await fromUuid(req.itemUuid);
      if(!item?.isOwner||!game.user.targets.size)return ui.notifications.warn('Marque os possíveis alvos do fenômeno.');
      await ChatMessage.create({whisper:message.whisper,content:'<p>Fenômeno natural</p>',flags:{[MODULE_ID]:{castRequest:{kind:'climate-use',
        itemUuid:item.uuid,original:message.id,mode:b.dataset.climate,targets:[...game.user.targets].map(t=>t.id),status:'pending'}}}});
    });
  });
}
export async function climateUse({item,sender,message,request}){
  const effect=item?.actor?.effects.find(e=>e.origin===item.uuid&&timer(e)?.climateFx?.cast===request.original&&running(e));
  if(!effect||!sender||!item.actor.testUserPermission(sender,'OWNER')||!Object.hasOwn(climateLabels,request.mode))throw Error('Confira a origem e a duração do clima.');
  const t=timer(effect),f=t.climateFx,scene=game.scenes.get(f.sceneId),source=scene?.tokens.get(f.sourceId);
  if(!source||source.actor?.uuid!==item.actor.uuid||scene.id!==canvas.scene?.id)throw Error('Abra a cena do fenômeno.');
  const now=clockNow(t);
  if(f.next>now)throw Error('Próximo fenômeno em '+Math.ceil((f.next-now)/15)+' rodada(s).');
  const candidates=scene.tokens.filter(d=>d.object&&d.actor&&d.id!==source.id&&(sender.isGM||!d.hidden)&&
    request.targets?.includes(d.id)&&(f.freeWind||location(scene,{...center(source),radius:f.climateReach},d)));
  if(!candidates.length)throw Error('Marque os candidatos ao fenômeno dentro do alcance.');
  const token=candidates[Math.floor(Math.random()*candidates.length)],mode=request.mode;
  await message.update({[status]:'running'});
  await effect.update({['flags.'+MODULE_ID+'.spellTimer.climateFx.next']:now+15*f.climateDelay});
  let detail;
  if(mode==='windThrow'||mode==='windFall'){
    const a=center(source),b=center(token),carry=mode==='windThrow';
    detail=await resolveGust(token.object,{distance:f[mode],carried:carry,impact:7},Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI,scene);
  }else{
    const roll=await new Roll('1d20').evaluate();
    const r=attackResult(game.tagmar.tabela_resol,f.force,roll.total,f[mode]);
    const element=({lightningMax:'lightning',iceMax:'cold',sunMax:'fire'})[mode];
    const {damage}=await absorbElement(token.actor,element,r.damage,['nature','indirect']);
    if(damage>0)await token.actor._aplicarDano({valor:damage,resolvedDamageType:element,isCura:false,curaTipo:null,isCritico:false},token.object);
    detail='d20 '+roll.total+' · '+r.color+' · '+(r.critical?'resolver crítico em mesa':damage+' de dano');
  }
  await message.update({[status]:'done',content:'<p>'+climateLabels[mode]+' · '+escape(token.name)+' · '+escape(detail)+'</p>'});
}

function winterModifiers(actor,scene){
  const result=[];
  for(const e of actor?.effects??[]){
    const t=timer(e),w=t?.winterFx;
    if(!w||w.sceneId!==scene?.id||!active(e))continue;
    const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
    if(now!=null&&now<t.endsAt)result.push(w);
  }
  return result;
}
export function winterColumn(actor,scene){
  return winterModifiers(actor,scene).reduce((total,w)=>total+w.general,0);
}
export function winterDamage(actor,scene,element,value){
  if(!(value>0)||!['cold','water','fire'].includes(element))return value;
  for(const w of winterModifiers(actor,scene)){
    const percent=element==='fire'?-w.fire:element==='water'?w.water:w.cold+w.water;
    value=Math.max(0,Math.ceil(value*(100+percent)/100)+(element==='cold'?w.points:0));
  }
  return value;
}
export function registerWinterAttacks(){
  const proto=CONFIG.Item.documentClass?.prototype,original=proto?.incomingAttackPenalties;
  if(typeof original!=='function'||original.tagmarWinter)return;
  function penalties(target,options){
    const entries=original.apply(this,arguments);
    if(options?.ranged??(this.type==='Magia'||['CLD','PmA','PpA','PpB','MAG'].includes(this.system?.tipo))){
      for(const w of winterModifiers(this.actor,canvas.scene))if(w.ranged)entries.push({name:'Inverno',value:w.ranged,degree:false});
    }
    return entries;
  }
  penalties.tagmarWinter=true;
  proto.incomingAttackPenalties=penalties;
}
export async function reconcileNature(scene,field,now,applyMarker){
  if(now<field.ready)return;
  const qualified=new Map();
  for(const token of scene.tokens){
    if(field.editedWeather&&field.spareCaster&&token.actor?.uuid===field.casterUuid)continue;
    if(!token.actor||!location(scene,field,token)||qualified.has(token.actor.uuid)||
      token.actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))continue;
    if(field.kind==='nature-aid'&&(!enemy(scene,field,token)||!strongestAt(scene,field,token,now)))continue;
    qualified.set(token.actor.uuid,token);
  }
  if(field.kind==='ethereal-rain'&&field.dispel!==false)await rainBreaksCasts(scene,field,qualified);
  for(const uuid of field.inside)if(!qualified.has(uuid))await removeNatureMarker(uuid,field);
  const source=await fromUuid(field.itemUuid);
  if(!source)return;
  for(const [uuid,token] of qualified){
    const actor=token.actor,id=actor.uuid.replaceAll('.','_');
    const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):field.whisper;
    if(field.kind==='winter'){
      await winterExposure(scene,field,actor,id,token,source,whisper,applyMarker);
      continue;
    }
    if(field.kind==='ethereal-rain'&&(!creatureOfDarkness(token,field)||field.editedWeather&&!field.penalty))continue;
    const first=!Object.hasOwn(field.resistance,id);
    if(first){
      const result=field.rollRM===false?{success:false}:await spellResistance(actor,field.force,'Magía',{whisper});
      if(typeof result?.success!=='boolean')throw Error('Confira a RM de '+actor.name+'.');
      field.resistance[id]=result.success;
      if(!result.success&&field.kind==='nature-aid'&&field.damage)await rollNatureAttack(actor,token,field,whisper);
    }
    if(!field.resistance[id]&&!actor.effects.some(effect=>active(effect)&&timer(effect)?.useKey===fieldKey(field)))
      await applyMarker(actor,source,{reviewedLevel:field.level,effectName:field.name+' '+field.level,
        useKey:fieldKey(field),combatModifier:-field.penalty,skillModifier:-field.penalty,
        effectNote:'A penalidade termina ao sair da área ou quando o efeito termina.'
      },token.object??{document:token},field.id,whisper,{clock:field.clock,endsAt:field.endsAt});
  }
  field.inside=[...qualified.keys()];
}
