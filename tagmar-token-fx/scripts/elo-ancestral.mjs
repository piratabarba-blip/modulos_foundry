import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {syncTemporaryEH,temporaryResourceRemaining} from './temporary-eh.mjs';

const path='flags.'+MODULE_ID+'.',status=path+'castRequest.status';
const key='hawkAncestralBond',giftKey='hawkAncestralGift',copyKey='hawkSharedBlessing';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const esc=value=>foundry.utils.escapeHTML(String(value));
const active=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const clock=()=>calendarNow(game)??game.time.worldTime;
const sourceState=actor=>actor?.getFlag(MODULE_ID,key);
const dead=actor=>!actor||actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||value(actor,'ef')<=-16;
const pool=(actor,name)=>name+(actor.type==='NPC'?'_npc':'');
const value=(actor,name)=>Number(actor.system[pool(actor,name)]?.value);
const at=(actor,name)=>'system.'+pool(actor,name)+'.value';
const max=(actor,name)=>Number(actor.system[pool(actor,name)]?.max);
const full=(actor,name)=>max(actor,name)+(actor.getFlag(MODULE_ID,'temporaryEH')??[]).filter(entry=>entry.active&&
  (entry.resource??'EH').toLowerCase()===name).reduce((sum,entry)=>sum+(entry.recoverable?entry.amount:entry.remaining),0);
const report=(message,text,whisper=message.whisper)=>message.update({[status]:'done',content:'<p>'+esc(text)+'</p>',whisper});
const battle=actor=>game.combats.find(combat=>combat.started&&combat.combatants.some(row=>row.actor?.uuid===actor.uuid));
const scoped=(actor,uuid)=>actor?.effects.filter(effect=>timer(effect)?.hawkBond?.id===uuid)??[];
const syncClock=effect=>timer(effect)?.clock==='world'?game.time.worldTime:calendarNow(game);
const living=(actor)=>!dead(actor)&&!['MV','EL'].includes(actor.flags?.tagmarSync?.categoryCode);
const bodyRestriction={blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,blocksMovement:true};

export function ancestralHawkDamage(actor){
  const bonus=actor?.effects.find(effect=>active(effect)&&timer(effect)?.hawkBond?.damage);
  return bonus?timer(bonus).hawkBond.damage:0;
}
const cloneDoc=item=>{
  const raw=item.toObject();
  for(const name of ['_id','_stats','folder','ownership','sort'])delete raw[name];
  raw.effects=[];
  return raw;
};
async function getLink(actor){
  const state=sourceState(actor);
  if(!state)return null;
  const hawk=await fromUuid(state.hawk),hero=await fromUuid(state.hero),hawkToken=await fromUuid(state.hawkToken),heroToken=await fromUuid(state.heroToken);
  return {state,hawk,hero,hawkToken,heroToken};
}
function benefit(id,phase,mult){
  const stat=phase==='penalty'?-mult:mult;
  const config={reviewedLevel:1,markerKey:id,effectName:'Elo Ancestral · '+({bound:'vínculo',revenge:'vingança',penalty:'sequela'}[phase]),
    combatModifier:stat*3,skillModifier:stat,resistanceModifier:stat*3,hawkBond:{id,damage:stat},
    effectNote:phase==='penalty'?'Penalidades pelo luto, durante um ano.':phase==='revenge'?
      'Persiga a vingança. A mestragem termina a fase quando a busca se encerrar.':'Imortalidade, Proteção Mental 7 e comunhão com o Falcão.'};
  if(phase==='penalty')return {...config,duration:1,unit:'years'};
  return {...config,effectCondition:phase==='revenge'?'Até terminar a vingança':'Enquanto durar o Elo',
    temporaryEH:35*mult,recoverableEH:true,resourceMode:'bonuses',bonuses:[{attribute:'EH',value:35*mult}],
    spellWard:{kind:'mental',level:7}};
}
async function bind({item,c,scene,source,targetIds,sender,message,applyMarker}){
  const {actor:hawk}=item,target=scene.tokens.get(targetIds[0]),hero=target?.actor;
  if(!sender.isGM||item.getFlag(MODULE_ID,giftKey)||!living(hawk)||!living(hero)||hero.uuid===hawk.uuid||
    sourceState(hawk)||sourceState(hero))throw Error('A mestragem deve indicar um alvo vivo, distinto e livre de outro Elo Ancestral.');
  const state={id:message.id,hawk:hawk.uuid,hero:hero.uuid,hawkToken:source.uuid,heroToken:target.uuid,
    item:item.uuid,phase:'bound',whisper:message.whisper};
  const raw=cloneDoc(item);
  raw.flags={...raw.flags,[MODULE_ID]:{[giftKey]:state.id}};
  const [gift]=await hero.createEmbeddedDocuments('Item',[raw]);
  try{
    await hawk.setFlag(MODULE_ID,key,{...state,gift:gift.id});
    await hero.setFlag(MODULE_ID,key,{...state,gift:gift.id});
    await applyMarker(hero,item,benefit(state.id,'bound',1),target.object,state.id,state.whisper);
  }catch(error){
    await hawk.unsetFlag(MODULE_ID,key);await hero.unsetFlag(MODULE_ID,key);
    await gift.delete();
    throw error;
  }
  await report(message,'Elo Ancestral criado: '+hawk.name+' e '+hero.name+'. O bônus e a Proteção Mental 7 estão em Efeitos.');
}
async function shareEnergy(ctx,origin,c,record,sender,message){
  const source=origin.uuid===ctx.state.hawk?ctx.hawk:ctx.hero;
  const target=source.uuid===ctx.state.hawk?ctx.hero:ctx.hawk;
  const kind=c.hawkBondAction==='donateEF'?'ef':'eh',amount=Number(record?.subject);
  if(ctx.state.phase!=='bound'||!living(target)||!living(source)||!source.testUserPermission(sender,'OWNER')||
    !Number.isSafeInteger(amount)||amount<1||amount>value(source,kind)||value(target,kind)+amount>full(target,kind))
    throw Error('Confira as reservas do doador e os pontos que faltam ao parceiro do Elo.');
  const before=value(source,kind);
  const targetBefore=value(target,kind);
  const resource=kind.toUpperCase();
  const usesTemporaryPool=temporaryResourceRemaining(target,resource)>0||full(target,kind)>max(target,kind);
  await source.update({[at(source,kind)]:before-amount});
  try{
    if(usesTemporaryPool)await target._aplicarDano({valor:amount,isCura:true,curaTipo:resource,isCritico:false});
    else await target.update({[at(target,kind)]:targetBefore+amount});
    if(value(target,kind)!==targetBefore+amount){
      if(value(target,kind)>targetBefore)await target.update({[at(target,kind)]:targetBefore});
      throw Error('O parceiro não recuperou todos os pontos. A transferência foi cancelada.');
    }
  }
  catch(error){await source.update({[at(source,kind)]:before});throw error;}
  await report(message,source.name+' transferiu '+amount+' '+kind.toUpperCase()+' a '+target.name+'.');
}
async function releaseShared(actor,mark){
  const copied=actor?.effects.filter(effect=>effect.getFlag(MODULE_ID,copyKey)?.bond===mark);
  if(copied?.length){
    await actor.deleteEmbeddedDocuments('ActiveEffect',copied.map(effect=>effect.id));
    await syncTemporaryEH(actor);
  }
}
async function clearBond(ctx,{keepGift=false}={}){
  const {state,hero,hawk}=ctx;
  for(const actor of [hawk,hero].filter(Boolean)){
    await releaseShared(actor,state.id);
    const effects=scoped(actor,state.id);
    if(effects.length)await actor.deleteEmbeddedDocuments('ActiveEffect',effects.map(effect=>effect.id));
    if(sourceState(actor)?.id===state.id)await actor.unsetFlag(MODULE_ID,key);
  }
  if(!keepGift&&hero?.items.has(state.gift))await hero.items.get(state.gift).delete();
}
async function beginRevenge(ctx,applyMarker){
  const {state,hero,heroToken}=ctx,item=await fromUuid(state.item);
  if(!hero||!item||dead(hero))return clearBond(ctx);
  await clearBond(ctx,{keepGift:true});
  const next={...state,phase:'revenge',arises:clock()+60};
  await hero.setFlag(MODULE_ID,key,next);
  await applyMarker(hero,item,{...bodyRestriction,reviewedLevel:1,markerKey:state.id+'-shock',
    conditionStatus:'stun',duration:4,unit:'rounds',effectName:'Elo Ancestral · choque',hawkBond:{id:state.id},
    effectNote:'Quatro rodadas sem ação, em surpresa total. A vingança começa após o choque.'
  },heroToken?.object,state.id,state.whisper);
}
async function advanceBond(actor,applyMarker){
  const state=sourceState(actor);
  if(state?.phase!=='revenge'||!state.arises||state.arises>clock())return;
  const ctx=await getLink(actor),item=await fromUuid(state.item);
  if(!ctx||!item||dead(actor)){if(ctx)await clearBond(ctx);return;}
  await applyMarker(actor,item,benefit(state.id,'revenge',2),ctx.heroToken?.object,state.id,state.whisper);
  await actor.setFlag(MODULE_ID,key,{...state,arises:null});
}
async function endRevenge(ctx,item,applyMarker,message,sender){
  if(!sender.isGM||ctx.state.phase!=='revenge'||ctx.state.arises||dead(ctx.hero))throw Error('O mestre encerra a vingança de um sobrevivente.');
  const marker=message.id,source=await fromUuid(ctx.state.item)??item;
  await clearBond(ctx);
  const config=benefit(marker,'penalty',2);
  config.duration=361;config.unit='days';
  await applyMarker(ctx.hero,source,config,ctx.heroToken?.object,marker,message.whisper);
  const mark=scoped(ctx.hero,marker)[0];
  if(mark){
    const key='system.'+pool(ctx.hero,'eh')+'.max',reduction=Math.min(70,Math.max(0,max(ctx.hero,'eh')-1));
    if(reduction)await mark.update({changes:[...mark.changes,{key,mode:2,value:String(-reduction),priority:20}]});
    const current=value(ctx.hero,'eh');
    if(current>max(ctx.hero,'eh'))await ctx.hero.update({[at(ctx.hero,'eh')]:max(ctx.hero,'eh')});
  }
  await report(message,'A vingança terminou. As penalidades do Elo duram um ano.');
}
export async function resolveHawkBond(ctx){
  const {item,c,sender,message,record,applyMarker}=ctx,action=c.hawkBondAction;
  if(action==='join')return bind(ctx);
  const link=await getLink(item.actor);
  if(!link)throw Error('Não há Elo Ancestral ativo nesta ficha.');
  if(action==='donateEF'||action==='donateEH')return shareEnergy(link,item.actor,c,record,sender,message);
  if(action==='finish')return endRevenge(link,item,applyMarker,message,sender);
  if(action==='link'){
    if(link.state.phase!=='bound'||!link.hero||!link.hawk)throw Error('O vínculo já terminou.');
    const recipients=game.users.filter(user=>user.isGM||link.hawk.testUserPermission(user,'OWNER')||link.hero.testUserPermission(user,'OWNER')).map(user=>user.id);
    return report(message,link.hawk.name+' · EF '+value(link.hawk,'ef')+' / '+link.hero.name+' · EF '+value(link.hero,'ef')+
      '. O Elo transmite pensamentos e sensações a qualquer distância.',recipients);
  }
}

function beneficial(effect){
  const info=timer(effect);
  if(!info||!active(effect)||info.hawkBond||info.nonmagicalPower||effect.getFlag(MODULE_ID,copyKey))return false;
  return !!(info.spellWard||info.temporaryEH||info.temporaryEF||effect.changes.some(change=>Number(change.value)>0&&
    /^(?:system\.(?:atributos\.(?:FIS|FOR|AGI|AUR|PER)|rf|rm|vb|v_base|tagmarFxCombatAdjustment|tagmarFxSkillAdjustment)|system\.d_(?:ativa|passiva)\.valor)$/u.test(change.key)));
}
export function registerHawkBonds(enqueue,isGM,applyMarker){
  const outgoing=(effect,deleted=false)=>{
    const actor=effect.parent,state=sourceState(actor);
    if(!isGM()||state?.phase!=='bound'||effect.getFlag(MODULE_ID,copyKey))return;
    void enqueue(async()=>{
      const ctx=await getLink(actor),other=actor.uuid===state.hawk?ctx?.hero:ctx?.hawk;
      if(!other||!living(other)||!living(actor))return;
      const copy=other.effects.find(mark=>mark.getFlag(MODULE_ID,copyKey)?.origin===effect.uuid);
      if(deleted||!beneficial(effect)){
        if(copy){await copy.delete();await syncTemporaryEH(other);}
        return;
      }
      const plan=effect.toObject(),info=timer(effect),stamp=syncClock(effect);
      if(Number.isFinite(info.endsAt)&&stamp!==null&&info.endsAt<=stamp)return;
      for(const name of ['_id','_stats','origin','sort'])delete plan[name];
      plan.name='Elo Ancestral · '+effect.name;
      const mirrored=plan.flags[MODULE_ID];
      plan.flags[MODULE_ID]={spellTimer:{...mirrored.spellTimer,visualId:null},[copyKey]:{origin:effect.uuid,bond:state.id}};
      if(copy)await copy.update(plan,{recursive:false});
      else await other.createEmbeddedDocuments('ActiveEffect',[plan]);
      await syncTemporaryEH(other);
    });
  };
  const check=actor=>{
    const state=sourceState(actor);
    if(!isGM()||!state||!dead(actor))return;
    void enqueue(async()=>{
      const ctx=await getLink(actor);
      if(!ctx)return;
      if(ctx.state.phase==='bound'&&actor.uuid===ctx.state.hawk&&battle(actor)&&living(ctx.hero))return beginRevenge(ctx,applyMarker);
      await clearBond(ctx);
    });
  };
  Hooks.on('createActiveEffect',effect=>{outgoing(effect);if(effect.parent?.documentName==='Actor')check(effect.parent);});
  Hooks.on('updateActiveEffect',effect=>outgoing(effect));
  Hooks.on('deleteActiveEffect',effect=>outgoing(effect,true));
  Hooks.on('updateActor',check);
  Hooks.on('updateWorldTime',()=>{
    if(!isGM())return;
    const candidates=[...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))];
    const actors=new Map(candidates.filter(actor=>sourceState(actor)?.phase==='revenge').map(actor=>[actor.uuid,actor]));
    if(actors.size)void enqueue(async()=>{for(const actor of actors.values())await advanceBond(actor,applyMarker);});
  });
}
