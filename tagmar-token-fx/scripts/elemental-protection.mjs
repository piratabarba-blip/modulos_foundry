import {isFireDragon} from './poderes-criaturas.mjs';
import {adjustDamage} from './damage-affinities.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

export const damageTypes={fire:'Fogo',heat:'Calor',cold:'Gelo / frio',lightning:'Eletricidade',earth:'Terra',air:'Ar',water:'Água',ordinaryWeapon:'Arma comum',magicWeapon:'Arma mágica',acid:'Ácido',infernal:'Energia infernal',light:'Luz',magic:'Energia mágica',impact:'Impacto',mineral:'Material mineral sólido',plant:'Origem vegetal',livingStrike:'Ataque corporal de criatura viva',nature:'Magia da natureza',indirect:'Ataque físico ou magia indireta',disaster:'Catástrofe natural imprevista na EF',armor:'Dano que atinge a armadura',physicalArmor:'Armadura física',bark:'Pele de Árvore · fogo consome o dobro',prevention:'Prevenção · antes das outras proteções'};
const elements=new Set(['fire','heat','cold','lightning','earth','air','water']);
function activeTimer(effect,calendar){
  const timer=effect.getFlag(MODULE_ID,'spellTimer');
  const now=timer?.clock==='world'?game.time.worldTime:calendar;
  if(!timer||effect.disabled||effect.isSuppressed||timer.expired||(Number.isFinite(now)&&Number.isFinite(timer.endsAt)&&now>=timer.endsAt))return null;
  return timer;
}
function activePool(effect,calendar){
  const timer=activeTimer(effect,calendar);
  return timer&&!timer.mysticDome&&!timer.shieldVisual?timer.protectionPool:null;
}
export function coverFor(actor,critical=false,token){
  if(!actor?.effects)return;
  for(const effect of actor.effects){
    const data=effect.getFlag(MODULE_ID,'spellTimer')?.damageCover;
    if(!data||data.left<=0||critical&&!data.coverCrit||!activeTimer(effect,calendarNow(game)))continue;
    const map=game.scenes.get(data.scene);
    const protectedToken=map?.tokens.get(data.target);
    if(protectedToken?.actor?.uuid!==actor.uuid||token?.uuid&&token.uuid!==protectedToken.uuid)continue;
    const source=map.tokens.get(data.source);
    if(source?.actor?.uuid===data.owner&&data.owner!==actor.uuid)return {effect,data,source};
  }
}
const coverQueue=new Map();
export async function redirectCoverage(actor,value,critical=false,token=null){
  const amount=Number(value);
  const link=amount>0&&Number.isFinite(amount)&&coverFor(actor,critical,token);
  if(!link)return value;
  const key=link.data.owner;
  const previous=coverQueue.get(key)??Promise.resolve();
  const run=previous.catch(()=>{}).then(async()=>{
    const current=coverFor(actor,critical,token);
    if(!current||current.effect.id!==link.effect.id)return amount;
    const {effect,data,source}=current,owner=source.actor;
    if(!owner.isOwner||!actor.isOwner)throw Error('Peça ao mestre para aplicar o dano da Cobertura às duas fichas.');
    const before=data.left;
    const taken=Math.min(amount,before),left=before-taken;
    const loss=Math.ceil(taken*(100-data.coverCut)/100);
    const suffix=owner.type==='NPC'?'_npc':'';
    const ehKey='system.eh'+suffix+'.value',efKey='system.ef'+suffix+'.value';
    const eh=Number(owner.system['eh'+suffix]?.value),ef=Number(owner.system['ef'+suffix]?.value);
    if(![eh,ef,loss].every(Number.isFinite))throw Error('Confira a EH e a EF do evocador da Cobertura.');
    const hero=Math.min(Math.max(eh,0),loss),physical=loss-hero;
    const update={},delta={};
    if(hero){update[ehKey]=eh-hero;delta[ehKey]=hero}
    if(physical){update[efKey]=ef-physical;delta[efKey]=physical}
    const finish=protectBodyDamage(owner,{isCritico:false},update,delta,efKey,ehKey);
    const flag='flags.'+MODULE_ID+'.spellTimer';
    await effect.update({[flag+'.damageCover.left']:left,...(left?{}:{disabled:true,[flag+'.expired']:true})});
    try{
      if(loss)await owner.update(update,{tagmarDamageFeedback:{target:source.uuid,healing:false,
        text:['Cobertura',hero&&'EH -'+hero,delta[efKey]&&'EF -'+delta[efKey]].filter(Boolean).join(' · ')}});
    }catch(err){
      await effect.update({[flag+'.damageCover.left']:before,disabled:false,[flag+'.expired']:false});
      throw err;
    }
    if(finish)await finish();
    if(loss)await game.modules.get(MODULE_ID)?.api?.wakeFromDamage?.(owner);
    return amount-taken;
  });
  coverQueue.set(key,run);
  try{return await run}finally{if(coverQueue.get(key)===run)coverQueue.delete(key)}
}
export function bodyWard(actor){
  const effect=actor?.effects?.find(e=>e.getFlag(MODULE_ID,'spellTimer')?.unbroken&&activeTimer(e,calendarNow(game)));
  if(!effect)return null;
  return {id:effect.id,settings:effect.getFlag(MODULE_ID,'spellTimer').unbroken};
}
export async function consumeBody(actor,ward){
  if(!ward?.settings.bodyOnce)return;
  const e=actor.effects.get(ward.id);
  if(e?.getFlag(MODULE_ID,'spellTimer')?.unbroken&&!e.disabled)
    await e.update({disabled:true,['flags.'+MODULE_ID+'.spellTimer.expired']:true});
}
// A redução de cor e o dano confirmado depois no chat são um único golpe.
export function protectBodyDamage(actor,damage,update,loss,efKey,ehKey){
  const ward=damage.bodyWard??bodyWard(actor);
  if(!ward||!(loss[efKey]>0))return;
  const s=ward.settings,ef=Number(actor.system[efKey.split('.')[1]].value),eh=Number(actor.system[ehKey.split('.')[1]].value);
  let used=false;
  if(damage.isCritico&&s.bodyFirst&&eh>0){
    const share=Math.min(eh,loss[efKey]);
    update[ehKey]=eh-share;
    loss[ehKey]=share;
    loss[efKey]-=share;
    update[efKey]=ef-loss[efKey];
    used=true;
  }
  if(s.bodySave&&ef>0&&update[efKey]<=0&&update[efKey]>=-s.bodyLimit){
    update[efKey]=Math.min(ef,s.bodyKeep);
    loss[efKey]=ef-update[efKey];
    used=true;
  }
  if(used&&s.bodyOnce)return ()=>consumeBody(actor,ward);
}
export function boneArmor(actor){
  const e=actor?.effects?.find(e=>{
    const t=e.getFlag(MODULE_ID,'spellTimer');
    if(!t?.ironBones||e.disabled||e.isSuppressed||t.expired)return false;
    const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
    return !Number.isFinite(now)||!Number.isFinite(t.endsAt)||now<t.endsAt;
  });
  return e?.getFlag(MODULE_ID,'spellTimer').ironBones;
}
export function boneReduction(s,traits){
  if(!s)return 0;
  return traits.includes('boneCrush')?s.boneCrush:traits.includes('boneCut')?s.boneSlash:0;
}
export function protectedBoneRow(s,row){
  if(!s)return false;
  return !!(s.boneImmune&&row.label==='Esmagamento'||s.boneSever&&/decapit|amput|desmembr|decepa|pescoço.*quebra|quebra.*pescoço/iu.test(row.description));
}
export function guardsCriticalConsequences(actor){
  const calendar=calendarNow(game);
  return actor.effects.some(effect=>{
    const pool=activePool(effect,calendar);
    return pool?.filter==='bark'&&pool.remaining>0&&(pool.guardCritical??/^Pele de Árvore 10$/iu.test(effect.name));
  });
}
function filterFor(pool){
  if(pool.kind==='elemental-armor')return 'elements';
  if(pool.kind==='typed-armor')return pool.filter;
  if(pool.kind==='exhaustion'&&pool.restore===true)return 'all';
}
export function armorBalances(actor){
  const calendar=calendarNow(game),rows=[],sacred=[];
  for(const effect of actor.effects){
    const timer=activeTimer(effect,calendar);
    for(const [filter,pool] of Object.entries(timer?.extraReserves??{})){
      if(pool.remaining>0)rows.push({effect,pool,filter,extra:true});
    }
    const pool=activePool(effect,calendar);
    const filter=pool&&filterFor(pool);
    if(filter&&pool.remaining>0){
      if(timer?.sanctify?.bestOnly)sacred.push({effect,pool,filter});
      else rows.push({effect,pool,filter});
    }
  }
  if(sacred.length){
    const best=sacred.reduce((a,b)=>a.pool.remaining>=b.pool.remaining?a:b);
    rows.push({...best,sacred});
  }
  for(const item of actor.items){
    if(item.type!=='Efeito'||item.system.atributo!=='Ab. Magia'||!item.system.ativo)continue;
    const max=Math.max(0,Math.trunc(Number(item.system.valor)||0));
    const spent=Number(item.getFlag(MODULE_ID,'armorSpent'))||0;
    const remaining=Math.max(0,max-spent);
    if(max)rows.push({effect:item,pool:{max,remaining},filter:'all'});
  }
  return rows;
}
export function renderArmorBalance(root,actor){
  const field=root.querySelector('input[name="system.absorcao.value"]');
  if(!field)return;
  let label=field.parentElement.querySelector('[data-armor-total]');
  const rows=armorBalances(actor);
  const special=root.querySelector('[data-armor-special="value"]');
  if(special){
    const max=root.querySelector('[data-armor-special="max"]');
    const sum=key=>rows.reduce((total,{pool})=>total+Number(pool[key]),0);
    special.value=sum('remaining');
    max.value=sum('max');
    for(const [input,key] of [[special,'remaining'],[max,'max']]){
      input.title=rows.map(({effect,pool,filter})=>effect.name+' · '+(damageTypes[filter]??(filter==='elements'?'Elemental':'Todos os danos'))+' · '+pool[key]).join('\n')||'Nenhuma absorção especial ativa';
    }
    return;
  }
  if(!rows.length){label?.remove();return;}
  if(!label){label=document.createElement('small');label.dataset.armorTotal='';label.style.display='block';field.after(label);}
  const total=rows.reduce((sum,r)=>sum+r.pool.remaining,Number(actor.system.absorcao?.value)||0);
  label.textContent='Total '+total;
  label.title=rows.map(({effect,pool,filter})=>effect.name+' +'+pool.remaining+' · '+(damageTypes[filter]??(filter==='elements'?'Elemental':'Todos os danos'))).join('\n');
}
const queued=new WeakMap();
async function endPool(effect,pool){
  const timer=effect.getFlag(MODULE_ID,'spellTimer');
  if(Object.values(timer.extraReserves??{}).some(p=>p.remaining>0)||pool.editorMode&&(effect.changes?.length||timer.bonuses?.length||timer.reflection||timer.spellWard)){
    await effect.update({['flags.'+MODULE_ID+'.spellTimer.-=protectionPool']:null});
  }else await effect.delete();
}
function matchesDamage(filter,element,traits,actor){
  const hitsArmor=traits.includes('critical')||traits.includes('directEF')||Number(actor.system[actor.type==='NPC'?'eh_npc':'eh']?.value)<=0;
  if(filter==='livingStrike'&&traits.includes('critical'))return false;
  if(filter==='disaster'&&!hitsArmor)return false;
  if(filter==='physicalArmor'&&traits.includes('critical'))return false;
  return filter==='all'||filter===element||traits.includes(filter)||
    (filter==='elements'&&elements.has(element))||(filter==='infernalFire'&&(element==='fire'||traits.includes('infernalSource')))||
    (filter==='indirect'&&['ordinaryWeapon','magicWeapon','mineral','plant','livingStrike'].includes(element))||
    (['armor','physicalArmor','bark'].includes(filter)&&hitsArmor)||filter==='prevention';
}
export function damageAdjustment(actor,element,damage,traits=[]){
  return adjustDamage(actor,element,damage,traits,damageTypes);
}
export async function absorbElement(actor,element,damage,traits=[],percent=0){
  const adjustment=damageAdjustment(actor,element,damage,traits);
  if(!adjustment)return absorbAdjustedElement(actor,element,damage,traits,percent);
  const result=await absorbAdjustedElement(actor,element,adjustment.damage,traits,percent);
  globalThis.ui?.notifications?.info(foundry.utils.escapeHTML(actor.name)+' · '+adjustment.label);
  // A ficha nativa usa "absorbed" também como sinal de que o golpe foi anulado.
  return {...result,adjustment,...(!adjustment.damage?{absorbed:damage,immune:adjustment.immune}:{})};
}
export async function absorbAdjustedElement(actor,element,damage,traits=[],percent=0){
  if(!Number.isFinite(damage)||damage<=0)return {damage,absorbed:0};
  const previous=queued.get(actor)??Promise.resolve();
  const current=previous.catch(()=>{}).then(async()=>{
    const reduction=Math.min(damage,boneReduction(boneArmor(actor),traits));
    if(reduction===damage)return {damage:0,absorbed:damage};
    const r=await consume(actor,element,damage-reduction,traits,percent);
    return reduction?{...r,absorbed:r.absorbed+reduction}:r;
  });
  queued.set(actor,current);
  try{return await current;}finally{if(queued.get(actor)===current)queued.delete(actor);}
}
async function consume(actor,element,damage,traits,percent){
  if(element==='ordinaryWeapon'&&!traits.includes('critical')&&percent>0){
    const shield=actor.effects.find(effect=>{
      const t=effect.getFlag(MODULE_ID,'spellTimer');
      if(t?.karmaStep==null||effect.disabled||effect.isSuppressed||t.expired)return false;
      const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
      return !Number.isFinite(now)||!Number.isFinite(t.endsAt)||now<t.endsAt;
    });
    if(shield){
      const cost=Math.ceil(percent/25)*shield.getFlag(MODULE_ID,'spellTimer').karmaStep;
      const key=actor.type==='NPC'?'karma_npc':'karma',balance=Number(actor.system[key]?.value);
      if(balance>=cost){
        if(cost)await actor.update({['system.'+key+'.value']:balance-cost});
        return {absorbed:damage,damage:0};
      }
    }
  }
  if(['fire','heat'].includes(element)&&isFireDragon(actor,element,traits.includes('divineFire')))return {damage:0,absorbed:damage,immune:true};
  const calendar=calendarNow(game);
  const matching=actor.effects.find(effect=>{
    const pool=activePool(effect,calendar);
    return pool?.kind==='single'&&pool.element&&matchesDamage(pool.element,element,traits,actor);
  });
  let absorbed=0;
  const first=armorBalances(actor).find(row=>row.filter==='prevention');
  if(first){
    absorbed=Math.min(first.pool.remaining,damage);
    const remaining=first.pool.remaining-absorbed;
    if(!remaining||(first.pool.breakCritical!==false&&traits.includes('critical')))await endPool(first.effect,first.pool);
    else await first.effect.update({['flags.'+MODULE_ID+'.spellTimer.protectionPool.remaining']:remaining});
    if(absorbed===damage)return {absorbed,damage:0};
  }
  if(matching){
    const {max,sustained}=activePool(matching,calendar);
    const incoming=damage-absorbed;
    absorbed+=Math.min(max,incoming);
    if(incoming>max&&!sustained)await endPool(matching,matching.getFlag(MODULE_ID,'spellTimer').protectionPool);
  }
  const priority=f=>f==='all'?2:f==='elements'?1:0;
  for(const {effect,pool,filter,extra,sacred} of armorBalances(actor).sort((a,b)=>priority(a.filter)-priority(b.filter))){
    if(absorbed>=damage)break;
    if(filter==='bark'||filter==='prevention')continue;
    if(!matchesDamage(filter,element,traits,actor))continue;
    const spent=Math.min(pool.remaining,damage-absorbed),remaining=pool.remaining-spent;
    if(!spent)continue;
    if(sacred){
      // Um golpe consome uma única reserva. Terminar a maior não devolve pontos gastos.
      // A defesa mantém o seu próprio prazo, inclusive após esgotar a absorção.
      await actor.updateEmbeddedDocuments('ActiveEffect',sacred.map(row=>({
        _id:row.effect.id,['flags.'+MODULE_ID+'.spellTimer.protectionPool.remaining']:Math.max(0,row.pool.remaining-spent)
      })));
    }else if(extra){
      await effect.update({['flags.'+MODULE_ID+'.spellTimer.extraReserves.'+filter+'.remaining']:remaining});
    }else if(effect.documentName==='Item'){
      const changes={['flags.'+MODULE_ID+'.armorSpent']:remaining?pool.max-remaining:0};
      if(!remaining)changes['system.ativo']=false;
      await effect.update(changes);
    }else if(remaining)await effect.update({['flags.'+MODULE_ID+'.spellTimer.protectionPool.remaining']:remaining});
    else await endPool(effect,pool);
    absorbed+=spent;
  }
  return {damage:damage-absorbed,absorbed};
}

export async function absorbBark(actor,element,damage){
  const row=armorBalances(actor).find(entry=>entry.filter==='bark');
  if(!row||damage<=0)return null;
  const cost=element==='fire'?(row.pool.fireCost??2):1;
  const spent=Math.min(row.pool.remaining,damage*cost);
  const remaining=row.pool.remaining-spent;
  if(remaining)await row.effect.update({['flags.'+MODULE_ID+'.spellTimer.protectionPool.remaining']:remaining});
  else await endPool(row.effect,row.pool);
  return Math.max(0,damage-Math.ceil(spent/cost));
}

export function auraDamageAt(distance,radius,maximum,bands={}){
  if(!Number.isFinite(distance)||!Number.isFinite(radius)||radius<=0||distance>radius)return 0;
  const depth=distance/radius;
  const percent=depth<=0.2?100:depth<=0.4?(bands.innerPercent??75):depth<=0.6?(bands.middlePercent??50):(bands.outerPercent??25);
  return Math.ceil(maximum*percent/100);
}

export async function auraDamageOn(actor,token,element,damage){
  const result=await absorbElement(actor,element,damage);
  if(result.damage>0)await actor._aplicarDano({valor:result.damage,isCura:false,isCritico:false},token);
  return result;
}

export async function collapseElementalProtection(actor,newPool,{aura=false,whisper=[]}={}){
  if(!newPool?.element&&newPool?.kind!=='elemental-armor')return false;
  const now=calendarNow(game);
  const conflicts=actor.effects.filter(effect=>{
    const timer=effect.getFlag(MODULE_ID,'spellTimer'),pool=timer?.protectionPool;
    const current=timer?.clock==='world'?game.time.worldTime:now;
    return !effect.disabled&&!effect.isSuppressed&&!timer?.expired&&(pool?.element||newPool.element==='elements'&&pool?.kind==='elemental-armor')&&
      (aura||newPool.element==='elements'||pool.sustained===true&&(newPool.element||pool.element==='elements'))&&(!Number.isFinite(current)||!Number.isFinite(timer.endsAt)||current<timer.endsAt);
  });
  if(!conflicts.length)return false;
  await actor.deleteEmbeddedDocuments('ActiveEffect',conflicts.map(effect=>effect.id));
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper,
    content:'<p>As proteções elementais incompatíveis entraram em colapso.</p>'});
  return true;
}
