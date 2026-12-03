import {isFireDragon} from './poderes-criaturas.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

export const damageTypes={fire:'Fogo',heat:'Calor',cold:'Gelo / frio',lightning:'Eletricidade',earth:'Terra',air:'Ar',water:'Água',ordinaryWeapon:'Arma comum',magicWeapon:'Arma mágica',acid:'Ácido',infernal:'Energia infernal',light:'Luz',magic:'Energia mágica',impact:'Impacto',mineral:'Material mineral sólido',plant:'Origem vegetal',livingStrike:'Ataque corporal de criatura viva',nature:'Magia da natureza',indirect:'Ataque físico ou magia indireta',disaster:'Catástrofe natural imprevista na EF',armor:'Dano que atinge a armadura',physicalArmor:'Armadura física',bark:'Pele de Árvore · fogo consome o dobro',prevention:'Prevenção · antes das outras proteções'};
const elements=new Set(['fire','heat','cold','lightning','earth','air','water']);
function activePool(effect,calendar){
  const timer=effect.getFlag(MODULE_ID,'spellTimer'),pool=timer?.protectionPool;
  const now=timer?.clock==='world'?game.time.worldTime:calendar;
  if(!pool||timer.mysticDome||timer.shieldVisual||effect.disabled||effect.isSuppressed||timer.expired||(Number.isFinite(now)&&Number.isFinite(timer.endsAt)&&now>=timer.endsAt))return null;
  return pool;
}
function filterFor(pool){
  if(pool.kind==='elemental-armor')return 'elements';
  if(pool.kind==='typed-armor')return pool.filter;
  if(pool.kind==='exhaustion'&&pool.restore===true)return 'all';
}
export function armorBalances(actor){
  const calendar=calendarNow(game),rows=[];
  for(const effect of actor.effects){
    const pool=activePool(effect,calendar);
    const filter=pool&&filterFor(pool);
    if(filter&&pool.remaining>0)rows.push({effect,pool,filter});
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
export async function absorbElement(actor,element,damage,traits=[]){
  if(!Number.isFinite(damage)||damage<=0)return {damage,absorbed:0};
  const previous=queued.get(actor)??Promise.resolve();
  const current=previous.catch(()=>{}).then(()=>consume(actor,element,damage,traits));
  queued.set(actor,current);
  try{return await current;}finally{if(queued.get(actor)===current)queued.delete(actor);}
}
async function consume(actor,element,damage,traits){
  if(['fire','heat'].includes(element)&&!traits.includes('divineFire')&&isFireDragon(actor))return {damage:0,absorbed:damage,immune:true};
  const calendar=calendarNow(game);
  const matching=(element||traits.includes('infernalSource'))&&actor.effects.find(effect=>{
    const pool=activePool(effect,calendar);
    return pool?.kind==='single'&&((pool.element&&pool.element===element)||(pool.element==='elements'&&elements.has(element))||(pool.element==='infernalFire'&&(element==='fire'||traits.includes('infernalSource'))));
  });
  let absorbed=0;
  const first=armorBalances(actor).find(row=>row.filter==='prevention');
  if(first){
    absorbed=Math.min(first.pool.remaining,damage);
    const remaining=first.pool.remaining-absorbed;
    if(!remaining||traits.includes('critical'))await first.effect.delete();
    else await first.effect.update({['flags.'+MODULE_ID+'.spellTimer.protectionPool.remaining']:remaining});
    if(absorbed===damage)return {absorbed,damage:0};
  }
  if(matching){
    const {max,sustained}=activePool(matching,calendar);
    const incoming=damage-absorbed;
    absorbed+=Math.min(max,incoming);
    if(incoming>max&&!sustained)await matching.delete();
  }
  const priority=f=>f==='all'?2:f==='elements'?1:0;
  for(const {effect,pool,filter} of armorBalances(actor).sort((a,b)=>priority(a.filter)-priority(b.filter))){
    if(absorbed>=damage)break;
    if(filter==='bark'||filter==='prevention')continue;
    if(filter==='livingStrike'&&traits.includes('critical'))continue;
    if(filter==='disaster'&&!(traits.includes('directEF')||Number(actor.system[actor.type==='NPC'?'eh_npc':'eh']?.value)<=0))continue;
    const hitsArmor=traits.includes('critical')||traits.includes('directEF')||Number(actor.system[actor.type==='NPC'?'eh_npc':'eh']?.value)<=0;
    if(filter==='physicalArmor'&&traits.includes('critical'))continue;
    if(filter!=='all'&&filter!==element&&!traits.includes(filter)&&!(filter==='indirect'&&['ordinaryWeapon','magicWeapon','mineral','plant','livingStrike'].includes(element))&&!(['armor','physicalArmor'].includes(filter)&&hitsArmor)&&!(filter==='elements'&&elements.has(element)))continue;
    const spent=Math.min(pool.remaining,damage-absorbed),remaining=pool.remaining-spent;
    if(!spent)continue;
    if(effect.documentName==='Item'){
      const changes={['flags.'+MODULE_ID+'.armorSpent']:remaining?pool.max-remaining:0};
      if(!remaining)changes['system.ativo']=false;
      await effect.update(changes);
    }else if(remaining)await effect.update({['flags.'+MODULE_ID+'.spellTimer.protectionPool.remaining']:remaining});
    else await effect.delete();
    absorbed+=spent;
  }
  return {damage:damage-absorbed,absorbed};
}

export async function absorbBark(actor,element,damage){
  const row=armorBalances(actor).find(entry=>entry.filter==='bark');
  if(!row||damage<=0)return null;
  const cost=element==='fire'?2:1;
  const spent=Math.min(row.pool.remaining,damage*cost);
  const remaining=row.pool.remaining-spent;
  if(remaining)await row.effect.update({['flags.'+MODULE_ID+'.spellTimer.protectionPool.remaining']:remaining});
  else await row.effect.delete();
  return Math.max(0,damage-Math.ceil(spent/cost));
}

export function auraDamageAt(distance,radius,maximum){
  if(!Number.isFinite(distance)||!Number.isFinite(radius)||radius<=0||distance>radius)return 0;
  const depth=distance/radius;
  return Math.ceil(maximum*(depth<=0.2?1:depth<=0.4?0.75:depth<=0.6?0.5:0.25));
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
