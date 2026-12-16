import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID,edgeDistance} from './core.mjs';
import {syncTemporaryEH} from './temporary-eh.mjs';
import {calendarNow} from './timers.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const esc=text=>foundry.utils.escapeHTML(String(text));
const loc=(token,axis)=>token._source[axis]+token[axis==='x'?'width':'height']*token.parent.grid.size/2;
const path=(actor,key)=>'system.'+key+(actor.type==='NPC'?'_npc':'')+'.value';
const get=(actor,key)=>Number(foundry.utils.getProperty(actor,path(actor,key)));
const protectedStatus=actor=>['dead','unconscious','defeated'].some(id=>actor?.statuses.has(id));
const ending=new Set();

const lab=()=>fxEnabled();
function linkedMark(e,kind){
  const t=timer(e);
  if(!t?.[kind]||e.disabled||e.isSuppressed||t.expired)return null;
  const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(now)&&now<t.endsAt?t[kind]:null;
}
export function mutualLenders(actor,source,level){
  const result=[];
  if(!lab()||!actor||!source)return result;
  for(const e of actor.effects){
    const f=linkedMark(e,'mutualPool');
    if(!f?.canUse||f.token!==source.id||level>f.cap)continue;
    const scene=game.scenes.get(f.scene),token=scene?.tokens.get(f.token),other=scene?.tokens.get(f.partner);
    if(!token||token.actor?.uuid!==actor.uuid||!other?.actor||other.actor.uuid!==f.lender||
        !other.actor.effects.some(mark=>{
          const back=linkedMark(mark,'mutualPool');
          return back?.id===f.id&&back.lender===actor.uuid&&back.allow&&back.partner===token.id&&back.cap>=level;
        })||f.limited&&edgeDistance(scene,token,other)>f.reach+1e-6)continue;
    const available=get(other.actor,'karma');
    if(Number.isSafeInteger(available)&&available>=level)result.push({id:f.id,actor:other.actor,name:other.name,available});
  }
  return result;
}

export async function openMutual({item,c,rule,source,other,message,karma,pay,applyMarker}){
  if(!lab()||!other?.actor||source.actor.uuid===other.actor.uuid||!karma)throw Error('Marque outro participante para a Mutualidade.');
  const f=rule.mutualPool;
  const names=[source,other].map(t=>esc(t.name));
  const agreement=await foundry.applications.api.DialogV2.confirm({window:{title:'Mutualidade · acordo da mesa'},defaultYes:false,
    content:'<p>'+names.join(' e ')+' aceitaram compartilhar Karma para magias até o nível '+f.cap+'?</p><p>'+
      (f.out?names[0]+' pode usar o Karma de '+names[1]+'. ':'')+(f.in?names[1]+' pode usar o Karma de '+names[0]+'.':'')+
      '</p><p>O pagamento é opcional a cada evocação. Remover o elo encerra a autorização nas duas fichas.</p>'});
  if(!agreement){
    await message.update({[status]:'done',content:'<p>Mutualidade cancelada sem gastar Karma.</p>'});return;
  }
  if(!other.parent.tokens.has(other.id)||!source.parent.tokens.has(source.id)||f.limited&&edgeDistance(source.parent,source,other)>f.reach+1e-6)
    throw Error('Confira a posição dos participantes do elo.');
  await message.update({[status]:'running'});
  const marks=[];
  try{
    for(const [i,t] of [source,other].entries()){
      const partner=i?source:other;
      const data={...f,canUse:i?f.in:f.out,allow:i?f.out:f.in,id:message.id,token:t.id,partner:partner.id,scene:t.parent.id,lender:partner.actor.uuid};
      await applyMarker(t.actor,item,{effectName:'Mutualidade · '+partner.name,reviewedLevel:c.reviewedLevel,markerKey:message.id,
        duration:c.duration,unit:c.unit,mutualPool:data,effectNote:c.effectNote+' Até o nível '+f.cap+'.'},t.object,message.id,message.whisper);
      const mark=t.actor.effects.find(e=>timer(e)?.mutualPool?.id===message.id);
      if(!mark)throw Error('Não foi possível iniciar o elo nas duas fichas.');
      marks.push(mark);
    }
    await pay(item.actor,karma);
  }catch(err){for(const e of marks)if(e.parent.effects.has(e.id))await e.delete();throw err}
  await message.update({[status]:'done',content:'<p>Mutualidade · '+names.join(' e ')+' · magias até o nível '+f.cap+'.</p>'});
}

const liveBond=a=>a?.effects?.map(e=>linkedMark(e,'lifeBond')).find(Boolean);
const peers=(actor,link)=>link.members.filter(id=>id!==actor.uuid).map(id=>fromUuidSync(id)).filter(a=>a&&liveBond(a)?.id===link.id);
export const vitalDegrees=a=>lab()?liveBond(a)?.degree??0:0;

export async function openLifeBond({item,c,rule,source,others,message,karma,pay,applyMarker}){
  const group=[source,...others],f=rule.lifeBond;
  if(!lab()||!karma||!others.length||others.length>rule.maxTargets||group.some(t=>!t?.actor)||new Set(group.map(t=>t.actor.uuid)).size!==group.length)
    throw Error('Marque uma ficha diferente para cada participante.');
  if(group.some(t=>liveBond(t.actor)))throw Error('Encerre o vínculo anterior antes de substituir os participantes.');
  const gold=Number(item.actor.system.dinheiro?.mo);
  if(f.price&&!(gold>=f.price))throw Error('Confira o ouro para o ritual.');
  const members=group.map(t=>t.actor.uuid);
  const values=group.map(t=>['rm','rf'].map(k=>Number(t.actor.system[k])||0));
  const made=[];
  await message.update({[status]:'running'});
  try{
    for(const [i,t] of group.entries()){
      const bonus=values[i].map((_,k)=>f.resist?Math.floor(values.reduce((acc,v,j)=>acc+(i===j?0:v[k]),0)/f.resist):0);
      const lifeBond={...f,members,bonus,id:message.id};
      await applyMarker(t.actor,item,{reviewedLevel:c.reviewedLevel,markerKey:message.id,duration:c.duration,unit:c.unit,longDuration:true,
        effectName:item.name+' · '+group.filter(x=>x!==t).map(x=>x.name).join(', '),lifeBond,
        effectNote:c.effectNote+' RM +'+bonus[0]+' · RF +'+bonus[1]+'. Remova para encerrar em todas as fichas.'},t.object,message.id,message.whisper);
      const mark=t.actor.effects.find(e=>timer(e)?.lifeBond?.id===message.id);
      if(!mark)throw Error('Erro ao aplicar o vínculo.');
      made.push(mark);
    }
    await pay(item.actor,karma,f.price?{'system.dinheiro.mo':gold-f.price}:{});
  }catch(err){for(const e of made)if(e.parent.effects.has(e.id))await e.delete();throw err}
  await message.update({[status]:'done',content:'<p>Vínculo Vital · '+group.map(t=>esc(t.name)).join(', ')+'. '+esc(c.effectNote)+'</p>'});
}

export async function echoLinkedSpell({actor,item,c,message,applyMarker,targets}){
  const f=liveBond(actor);
  if(!f?.divide||!c.duration||c.effectCondition||c.transform||c.casterEffect||item.type!=='Magia')return;
  const part=v=>Math.sign(v)*Math.ceil(Math.abs(v)/f.divide);
  for(const a of peers(actor,f)){
    if(targets.some(t=>t.actor?.uuid===a.uuid)||a.effects.some(e=>!e.disabled&&!timer(e)?.expired&&
      (timer(e)?.source===item.uuid||e.name===item.name||e.name===item.name+' · Vínculo Vital')))continue;
    const mirror={markerKey:'elo-'+message.id,reviewedLevel:c.reviewedLevel,effectName:item.name+' · Vínculo Vital',
      duration:c.duration,unit:c.unit,longDuration:true,conditionStatus:c.conditionStatus,
      effectNote:'Vínculo Vital · valores divididos por '+f.divide+'. A mesa resolve ações e condições especiais. '+(c.effectNote??'')};
    for(const k of ['combatModifier','skillModifier','initiativeModifier','resistanceModifier','manaRM','intPenalty','combatPenalty','skillPenalty'])
      if(Number.isFinite(c[k]))mirror[k]=part(c[k]);
    if(c.bonuses?.length)mirror.bonuses=c.bonuses.filter(b=>Number.isFinite(b.value)&&!['EH','EF','KARMA'].includes(b.attribute)).map(b=>({...b,value:part(b.value)}));
    const token=canvas.tokens.placeables.find(t=>t.actor?.uuid===a.uuid);
    await applyMarker(a,item,mirror,token,message.id,message.whisper);
  }
}

function registerLethalCard(primary,applyMarker){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    if(!game.user.isGM)return;
    const meta=message.flags?.[MODULE_ID];
    if(!meta?.criticalResolution||!meta?.attackTarget||!html.querySelector('[data-critical-choice]')||meta.vitalStun||html.querySelector('[data-life-death]'))return;
    const actor=fromUuidSync(meta.attackTarget),link=liveBond(actor);
    if(!link?.stun)return;
    const btn=document.createElement('button');
    btn.type='button';btn.dataset.lifeDeath='1';btn.textContent='Vínculo Vital · confirmar morte por crítico';
    btn.onclick=async()=>{
      if(primary()?.id!==game.user.id||message.getFlag(MODULE_ID,'vitalStun')||liveBond(actor)?.id!==link.id)return;
      btn.disabled=true;
      try{
        const ok=await foundry.applications.api.DialogV2.confirm({window:{title:'Vínculo Vital'},defaultYes:false,
          content:'<p>O crítico matou '+esc(actor.name)+'? Atordoar os demais vinculados por '+link.stun+' rodada(s)?</p>'});
        if(!ok||liveBond(actor)?.id!==link.id)return;
        const e=actor.effects.find(x=>timer(x)?.lifeBond?.id===link.id),item=await fromUuid(timer(e).source);
        if(!item)return;
        for(const a of peers(actor,link)){
          const token=canvas.tokens.placeables.find(t=>t.actor?.uuid===a.uuid);
          await applyMarker(a,item,{effectName:'Vínculo Vital · atordoamento',markerKey:'stun-'+message.id,duration:link.stun,unit:'rounds',
            conditionStatus:'stunned',effectNote:'Atordoado pela morte de um aliado.'},token,message.id,message.whisper);
        }
        await message.setFlag(MODULE_ID,'vitalStun',true);
        await endLife(link);
      }finally{btn.disabled=false}
    };
    (html.querySelector('.message-content')??html).append(btn);
  });
}

const closingLife=new Set();
async function endLife(link){
  if(closingLife.has(link.id))return;
  closingLife.add(link.id);
  try{
    for(const id of link.members){
      const actor=fromUuidSync(id);
      const e=actor?.effects.find(e=>timer(e)?.lifeBond?.id===link.id);
      if(e)await e.delete();
    }
  }finally{closingLife.delete(link.id)}
}

// Dividir as perdas efetivas depois das absorções. Uma edição manual da ficha não é dano.
function registerLifeDamage(enqueue,primary){
  Hooks.on('preUpdateActor',(actor,change,options)=>{
    const info=options.tagmarDamageFeedback;
    if(!info||info.healing||!game.user.isGM||options.bondPayment)return;
    const f=liveBond(actor);
    if(!f)return;
    const others=peers(actor,f);
    if(others.length!==f.members.length-1)return;
    const shares=[];
    for(const k of ['ef','eh']){
      if(!f[k])continue;
      const field=path(actor,k),loss=get(actor,k)-Number(foundry.utils.getProperty(change,field));
      if(!Number.isInteger(loss)||loss<2)continue;
      const part=Math.floor(loss/f.members.length);
      let remaining=loss;
      for(const a of others){
        const max=Number(a.system[a.type==='NPC'?'ef_npc':'ef']?.max);
        const limit=k==='ef'&&f.limit&&max>0?Math.floor(max*f.limit/100):Infinity;
        const paid=Math.min(part,limit,k==='eh'?Math.max(0,get(a,k)):Infinity);
        if(!Number.isFinite(paid))continue;
        shares.push({uuid:a.uuid,k,paid,collapse:part>limit});remaining-=paid;
      }
      foundry.utils.setProperty(change,field,get(actor,k)-remaining);
      info.text=info.text.replace(new RegExp(k.toUpperCase()+'(_NPC)? -[0-9]+'),k.toUpperCase()+' -'+remaining);
    }
    if(shares.length)options.vitalShares={id:f.id,shares};
  });
  Hooks.on('updateActor',(actor,change,options,userId)=>{
    const plan=options.vitalShares;
    if(!plan||!game.users.get(userId)?.isGM||primary()?.id!==game.user.id)return;
    const f=liveBond(actor);
    if(!f||f.id!==plan.id)return;
    void enqueue(async()=>{
      for(const {uuid,k,paid} of plan.shares){
        if(!f.members.includes(uuid)||uuid===actor.uuid||!['ef','eh'].includes(k)||!Number.isSafeInteger(paid)||paid<=0)continue;
        const a=fromUuidSync(uuid);
        if(!a)continue;
        const value=get(a,k)-paid;
        await a.update({[path(a,k)]:k==='eh'?Math.max(value,0):value},{bondPayment:true});
        await game.modules.get(MODULE_ID)?.api?.wakeFromDamage?.(a);
      }
      if(plan.shares.some(x=>x.collapse))await endLife(f);
    });
  });
}

export async function openCouragePack({item,c,rule,source,others,message,karma,pay,applyMarker}){
  const group=[source,...others],t=rule.couragePack;
  if(!lab()||!karma||!others.length||group.some(d=>!d?.actor)||new Set(group.map(d=>d.actor.uuid)).size!==group.length)
    throw Error('Marque os companheiros, um token por ficha.');
  const members=group.map(d=>d.actor.uuid),made=[];
  const combat=game.combats.find(b=>b.started&&b.scene?.id===source.parent.id&&b.combatants.some(r=>r.tokenId===source.id)&&b.combatants.some(r=>others.some(o=>o.id===r.tokenId)));
  const couragePack={...t,id:message.id,members,source:item.uuid,combat:combat?.id??null,level:c.reviewedLevel};
  await message.update({[status]:'running'});
  try{
    for(const [i,d] of group.entries()){
      const grant=i&&t.eh;
      await applyMarker(d.actor,item,{reviewedLevel:c.reviewedLevel,duration:c.duration,unit:c.unit,longDuration:true,
        markerKey:message.id,couragePack,effectName:item.name+' · '+source.name,effectNote:c.effectNote,combatModifier:i?t.allies:t.caster,
        ...(grant?{temporaryEH:t.eh,recoverableEH:true,resourceMode:'bonuses',bonuses:[{attribute:'EH',value:t.eh}]}:{})},
        d.object,message.id,message.whisper);
      const mark=d.actor.effects.find(e=>timer(e)?.couragePack?.id===message.id);
      if(!mark)throw Error('Confira o efeito em '+d.name);
      made.push(mark);
    }
    await pay(item.actor,karma);
  }catch(error){
    for(const e of made)if(e.parent.effects.has(e.id)){await e.delete();await syncTemporaryEH(e.parent)}
    throw error;
  }
  await message.update({[status]:'done',content:'<p>Força Mútua · '+esc(source.name)+' ('+t.caster+' colunas) · '+
    others.map(t=>esc(t.name)).join(', ')+' ('+t.allies+' colunas, +'+t.eh+' EH).</p>'});
}

function registerCourage(enqueue,primary,applyMarker){
  const gm=()=>primary()?.id===game.user.id;
  const closing=new Set();
  const active=a=>a?.effects.filter(e=>linkedMark(e,'couragePack'))??[];
  const finish=(f,loss=false)=>{
    if(!gm()||closing.has(f.id))return;
    closing.add(f.id);
    void enqueue(async()=>{
      try{
        const caster=fromUuidSync(f.members[0]);
        for(const id of f.members){
          const a=fromUuidSync(id),mark=a?.effects.find(e=>timer(e)?.couragePack?.id===f.id);
          if(mark){await mark.delete();await syncTemporaryEH(a)}
        }
        const item=fromUuidSync(f.source);
        if(loss&&f.loss&&item&&caster)await applyMarker(caster,item,{reviewedLevel:f.level,markerKey:'luto-'+f.id,
          combatModifier:-f.loss,duration:f.seconds,unit:'seconds',longDuration:true,
          effectName:'Força Mútua · luto',effectNote:'Penalidade pela morte de um companheiro.'},
          canvas.tokens.placeables.find(t=>t.actor?.uuid===caster.uuid),f.id,[game.user.id]);
      }finally{closing.delete(f.id)}
    });
  };
  const check=a=>{
    if(!gm()||!a?.effects||!(get(a,'ef')<=-16||a.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')))return;
    for(const e of active(a)){
      const f=timer(e).couragePack;
      finish(f,f.members[0]!==a.uuid);
    }
  };
  const leave=e=>{
    const f=timer(e)?.couragePack;
    if(!gm()||!f||timer(e).expired||closing.has(f.id))return;
    if(e.parent.uuid===f.members[0]||!f.members.slice(1).some(id=>active(fromUuidSync(id)).some(m=>timer(m).couragePack.id===f.id)))
      finish(f);
  };
  Hooks.on('updateActor',(a,ch)=>{if(Object.hasOwn(foundry.utils.flattenObject(ch),path(a,'ef')))check(a)});
  Hooks.on('createActiveEffect',e=>{if(e.parent?.documentName==='Actor'&&e.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))check(e.parent)});
  Hooks.on('deleteActiveEffect',leave);
  Hooks.on('updateActiveEffect',e=>{if(e.disabled)leave(e)});
  const exit=(combat,removed)=>{
    if(!gm())return;
    for(const d of combat.scene?.tokens??[])for(const e of active(d.actor)){
      const f=timer(e).couragePack;
      if(!f.leave||f.combat!==combat.id)continue;
      if(!removed||!combat.combatants.some(t=>t.id!==removed.id&&f.members.slice(1).includes(t.actor?.uuid)))finish(f);
    }
  };
  Hooks.on('deleteCombatant',t=>exit(t.parent,t));
  Hooks.on('deleteCombat',b=>exit(b));
}

export function registerLinks(enqueue,primary,applyMarker){
  if(!lab())return;
  registerCourage(enqueue,primary,applyMarker);
  registerLifeDamage(enqueue,primary);
  registerLethalCard(primary,applyMarker);
  const end=e=>{
    const bond=timer(e)?.lifeBond;
    if(bond&&primary()?.id===game.user.id){
      if(!timer(e).expired&&!closingLife.has(bond.id))void enqueue(()=>endLife(bond));
      return;
    }
    const f=timer(e)?.mutualPool;
    if(!f||timer(e).expired||primary()?.id!==game.user.id)return;
    void enqueue(async()=>{
      const partner=await fromUuid(f.lender);
      const other=partner?.effects.find(x=>timer(x)?.mutualPool?.id===f.id);
      if(other)await other.delete();
    });
  };
  Hooks.on('deleteActiveEffect',end);
  Hooks.on('updateActiveEffect',e=>{if(e.disabled||timer(e)?.expired)end(e)});
}

function active(effect){
  const state=timer(effect);
  if(!state?.mysticDuet||effect.disabled||effect.isSuppressed||state.expired)return false;
  const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(now)&&now<state.endsAt;
}
const profiles=actor=>actor?.effects?.filter(active)??[];

function paired(effect){
  const data=timer(effect)?.mysticDuet,scene=game.scenes.get(data?.scene);
  const token=scene?.tokens.get(data.token),partner=scene?.tokens.get(data.partner);
  const counterpart=partner?.actor?.effects.find(mark=>active(mark)&&timer(mark)?.mysticDuet.id===data.id);
  if(!token?.actor||token.actor.uuid!==effect.parent.uuid||!counterpart)return null;
  return {token,partner,mark:effect,counterpart,data};
}

function inside(left,right,radius){
  const scale=left?.parent?.grid.size/left?.parent?.grid.distance;
  return Number.isFinite(scale)&&scale>0&&left.parent.id===right?.parent?.id&&
    Math.hypot(loc(left,'x')-loc(right,'x'),loc(left,'y')-loc(right,'y'))<=scale*radius+0.001;
}

export function activeDuet(actor){
  const pairs=profiles(actor).map(paired).filter(pair=>pair&&get(pair.partner.actor,'karma')>0&&get(actor,'karma')>0&&
    !protectedStatus(actor)&&!protectedStatus(pair.partner.actor)&&(pair.data.limited===false||inside(pair.token,pair.partner,pair.data.radius)));
  return pairs.sort((a,b)=>b.data.level-a.data.level)[0];
}

export function duetKarmaCost(item,cost){
  const duet=activeDuet(item.actor);
  if(!duet||cost.prepaid||duet.data.share===false&&duet.data.split===false)return cost;
  const companion=duet.partner.actor,extra=duet.data.share===false?0:Math.min(get(companion,'karma'),Math.ceil(cost.spent/(duet.data.divisor??5)));
  return extra>0||duet.data.split!==false?{...cost,force:cost.force+extra,duet:{id:duet.data.id,extra}}:cost;
}

function requireDuet(actor,data){
  const pair=activeDuet(actor);
  if(!pair||pair.data.id!==data.id||get(pair.partner.actor,'karma')<data.extra)
    throw Error('O parceiro mudou de posição ou ficou sem o Karma previsto. Confira o Dueto antes de evocar.');
  return pair;
}

export async function withDuetDebit(actor,cost,changes,debit){
  if(!cost.duet)return debit(changes);
  const duet=requireDuet(actor,cost.duet),partner=duet.partner.actor;
  const personalEF=path(actor,'ef'),value=Number(changes[personalEF]);
  const originalEF=get(actor,'ef'),split=duet.data.split!==false&&Number.isFinite(value)&&value<originalEF?Math.floor((originalEF-value)/2):0;
  const beforePartner=get(partner,'karma'),beforeEF=get(partner,'ef'),extra=cost.duet.extra;
  if(!extra&&!split)return debit(changes);
  const restore={[path(partner,'karma')]:beforePartner,...(split?{[path(partner,'ef')]:beforeEF}:{})};
  await partner.update({[path(partner,'karma')]:beforePartner-extra,...(split?{[path(partner,'ef')]:beforeEF-split}:{})},{duetDebit:true});
  try{
    await debit(split?{...changes,[personalEF]:value+split}:changes);
  }catch(error){await partner.update(restore);throw error;}
  if(beforePartner===extra||get(actor,'karma')===0||split&&beforeEF-split<=0)await dissolve(duet.mark);
}

export async function splitDuetCastLife(actor,damage){
  if(!Number.isSafeInteger(damage)||damage<2)return damage;
  const pair=activeDuet(actor);
  if(!pair||pair.data.split===false)return damage;
  const partner=pair.partner.actor,shared=Math.floor(damage/2),before=get(partner,'ef');
  if(!Number.isFinite(before))throw Error('Confira a EF do parceiro do Dueto.');
  await partner.update({[path(partner,'ef')]:before-shared});
  return damage-shared;
}

async function dissolve(effect){
  const data=timer(effect)?.mysticDuet;
  if(!data||ending.has(data.id))return;
  ending.add(data.id);
  try{
    const scene=game.scenes.get(data.scene);
    for(const id of [data.token,data.partner]){
      const actor=scene?.tokens.get(id)?.actor;
      const mark=actor?.effects.find(entry=>timer(entry)?.mysticDuet?.id===data.id);
      if(mark)await mark.delete();
    }
  }finally{ending.delete(data.id);}
}

export async function prepareMysticDuet({item,c,source,targets,message,karma,pay,sender,applyMarker}){
  const pair=targets.length===1?[source,targets[0]]:targets;
  if(pair.length!==2||!pair.every(token=>token?.actor)||pair[0].actor.uuid===pair[1].actor.uuid)
    throw Error('Marque dois místicos distintos ou um se o evocador participar do Dueto.');
  const radius=c.mysticDuet.radius;
  if(c.mysticDuet.limited!==false&&!inside(pair[0],pair[1],radius))throw Error('Os dois místicos precisam começar a no máximo '+radius+' m.');
  if(pair.some(token=>!token.actor.testUserPermission(sender,'OWNER')))
    throw Error('A mestragem precisa confirmar o consentimento dos dois místicos.');
  if(pair.some(token=>get(token.actor,'karma')<=0||protectedStatus(token.actor)))
    throw Error('Cada participante precisa estar consciente e ter Karma disponível.');
  if(!karma)throw Error('Informe o Karma do ritual.');
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  if(pair.some(token=>get(token.actor,'karma')===0)){
    await message.update({[status]:'done',content:'<p>O Dueto cessou porque um dos místicos ficou sem Karma.</p>'});
    return;
  }
  for(const [index,token] of pair.entries()){
    const companion=pair[1-index];
    await applyMarker(token.actor,item,{effectName:'Dueto Místico · '+companion.name,reviewedLevel:c.reviewedLevel,
      markerKey:message.id,duration:c.duration,unit:c.unit,
      mysticDuet:{...c.mysticDuet,id:message.id,token:token.id,partner:companion.id,scene:token.parent.id,radius,level:c.reviewedLevel},
      effectNote:(c.effectNote??'Dueto Místico')+' Remova o efeito para encerrar o vínculo nas duas fichas.'
    },token.object,message.id,message.whisper);
  }
  await message.update({[status]:'done',content:'<p>'+esc(pair[0].name)+' e '+esc(pair[1].name)+' estão ligados por '+c.duration+' '+({rounds:'rodada(s)',days:'dia(s)',hours:'hora(s)',minutes:'minuto(s)',seconds:'segundo(s)'}[c.unit]??'')+'.</p>'});
}

function activeBardMark(mark){
  const state=timer(mark);
  if(!state?.bardDuet||mark.disabled||mark.isSuppressed||state.expired)return false;
  const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(now)&&state.endsAt>now;
}
export function bardDuetBonus(item){
  if(item?.type!=='Magia'||item.getFlag(MODULE_ID,'copiedSpell'))return;
  return (item.actor?.effects?.filter(activeBardMark)??[])
    .map(e=>timer(e).bardDuet).filter(f=>!f.singer)
    .sort((a,b)=>b.levels-a.levels||b.damage-a.damage)[0];
}
export function sungLevel(item,level,tiers,read){
  if(!tiers?.includes(level))return level;
  const bonus=bardDuetBonus(item);
  if(!bonus?.levels)return level;
  const base=read(item,level);
  if(base.variants||base.innatePower||base.bardDuet||base.musicSync||base.manualOnly)return level;
  for(const n of tiers.filter(n=>n>level&&n<=level+bonus.levels).sort((a,b)=>b-a)){
    const r=read(item,n);
    if(!r.variants&&!r.manualOnly&&r.targetMode===base.targetMode&&r.shape===base.shape&&r.resolution===base.resolution&&
      r.recordSubject===base.recordSubject&&r.recordTrigger===base.recordTrigger)return n;
  }
  return level;
}

export async function singDuet({item,c,profile,source,target,message,karma,pay,applyMarker}){
  if(!target?.actor||target.actor.uuid===source.actor.uuid||!karma)throw Error('Marque um parceiro e confira o Karma.');
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  for(const [token,partner] of [[target,source],[source,target]]){
    const singer=token.id===source.id;
    await applyMarker(token.actor,item,{...c,markerKey:message.id,effectName:'Dueto Mágico · '+partner.name,
      bardDuet:{...profile,id:message.id,partner:partner.actor.uuid,singer}},token.object,message.id,message.whisper);
  }
  await message.update({[status]:'done',content:'<p>'+esc(target.name)+' recebe o Dueto Mágico. '+esc(c.effectNote)+'</p>'});
}

export function registerBardDuet(enqueue,primary,applyMarker){
  const settled=new Set();
  const end=effect=>{
    const state=timer(effect),f=state?.bardDuet;
    if(!f||primary()?.id!==game.user.id||settled.has(f.id))return;
    settled.add(f.id);
    if(settled.size>500)settled.delete(settled.values().next().value);
    void enqueue(async()=>{
      const partner=await fromUuid(f.partner);
      const other=partner?.effects?.find(e=>timer(e)?.bardDuet?.id===f.id);
      if(other)await other.delete();
      const item=await fromUuid(state.source),actor=item?.actor;
      if(!actor||actor.uuid!==(f.singer?effect.parent:partner)?.uuid)return;
      const eh=get(actor,'eh');
      if(Number.isFinite(eh)&&f.fatigue>0)await actor.update({[path(actor,'eh')]:Math.max(0,eh-f.fatigue)});
      if(f.rest>0)await applyMarker(actor,item,{markerKey:'descanso-'+f.id,reviewedLevel:state.effectLevel,
        duration:f.rest,unit:'rounds',effectName:'Dueto Mágico · descanso',effectNote:'A mesa decide quando retomar a apresentação.'},null,null,[]);
    });
  };
  Hooks.on('deleteActiveEffect',end);
  Hooks.on('updateActiveEffect',e=>{if(e.disabled||timer(e)?.expired)end(e)});
}

export function registerMysticDuet(enqueue,primary){
  const proto=CONFIG.Actor.documentClass?.prototype,original=proto?._rollResistencia;
  if(original&&!original.tagmarMysticDuet){
    async function resistance(force,kind,...args){
      const pair=/^mag/i.test(String(kind))?activeDuet(this):null;
      const aura=pair?.data.aura===false?0:Number(pair?.partner.actor.system.atributos?.AUR)||0;
      if(!aura)return original.call(this,force,kind,...args);
      const actor=new Proxy(this,{get(document,key){
        if(key==='system')return new Proxy(document.system,{get(system,field){
          return field==='rm'?Number(system.rm)+aura:Reflect.get(system,field,system);
        }});
        return Reflect.get(document,key,document);
      }});
      return original.call(actor,force,kind,...args);
    }
    resistance.tagmarMysticDuet=true;
    proto._rollResistencia=resistance;
  }
  const primaryGM=()=>primary()?.id===game.user.id;
  const expire=effect=>{
    const state=timer(effect);
    if(primaryGM()&&state?.mysticDuet)void enqueue(()=>dissolve(effect));
  };
  Hooks.on('deleteActiveEffect',expire);
  Hooks.on('updateActiveEffect',effect=>{if(effect.disabled||timer(effect)?.expired)expire(effect);});
  Hooks.on('createActiveEffect',effect=>{
    if(primaryGM()&&effect.parent?.documentName==='Actor'&&protectedStatus(effect.parent))
      for(const mark of profiles(effect.parent))expire(mark);
  });
  Hooks.on('updateActor',(actor,changes,options)=>{
    if(primaryGM()&&!options?.duetDebit&&(get(actor,'karma')<=0||get(actor,'ef')<=0||protectedStatus(actor)))
      for(const mark of profiles(actor))expire(mark);
  });
}
