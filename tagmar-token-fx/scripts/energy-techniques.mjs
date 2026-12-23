import {announce} from './technique-summary.mjs';
import {techniqueKind} from './technique-identity.mjs';
import {MODULE_ID as ns} from './core.mjs';
import {ask,note,check,esc,members} from './reaction-techniques.mjs';
import {penalties,extremeCost,painMinimum,movementDelta} from './energy-profiles.mjs';

const state=e=>e?.flags?.[ns]?.combatEnergy;
const gm=()=>game.user.id===game.users.activeGM?.id;
const key=(a,resource)=>resource+(a.type==='NPC'?'_npc':'');
const stat=(a,resource)=>a.system[key(a,resource)];
const path=(a,resource)=>'system.'+key(a,resource)+'.value';
const reserve=a=>(a.flags?.[ns]?.temporaryEH??[]).reduce((sum,r)=>sum+((r.resource??'EH')==='EH'?r.remaining:0),0);
const normal=a=>stat(a,'eh').value-reserve(a);
const combat=()=>globalThis.game?.combat;
const list=(a,c=combat())=>c&&a?.effects?a.effects.filter(e=>state(e)?.combat===c.id):[];
function active(a,kind,c=combat()){
 return list(a,c).find(e=>{
  const t=state(e);
  return t.kind===kind&&!e.disabled&&!e.isSuppressed&&(!t.end||c.round<t.end);
 });
}
export function painFloor(a){return state(active(a,'painTolerance'))?.limit??0}
const lossKey='flags.'+ns+'.combatEnergyLoss';
const loss=(a,c)=>a.flags?.[ns]?.combatEnergyLoss?.combat===c.id?a.flags[ns].combatEnergyLoss:{combat:c.id,round:c.round,total:0,prev:0,recent:0};
const previous=(t,round)=>t.round===round?t.prev:t.round===round-1?t.recent:0;

// Contabiliza a EH normal na mesma atualização que aplicou o dano ou a cura.
export function recordLoss(a,changes,opts){
 const c=combat();
 if(!c?.started||!['Personagem','NPC'].includes(a.type))return;
 const p=path(a,'eh'),get=k=>changes[k]??foundry.utils.getProperty(changes,k);
 const value=get(p);
 if(!Number.isFinite(value)||!members(c).includes(a))return;
 const t=loss(a,c);
 if(!t.total&&!a.items.some(i=>['heroism','secondWind'].includes(techniqueKind(i)))&&!list(a,c).length)return;
 const current=stat(a,'eh'),maxDelta=(get(p.replace('.value','.max'))??current.max)-current.max;
 let delta=current.value-value+maxDelta;
 if(opts?.tagmarTemporaryEH){
  const next=(get('flags.'+ns+'.temporaryEH')??[]).filter(r=>(r.resource??'EH')==='EH').reduce((s,r)=>s+r.remaining,0);
  delta=Math.min(0,current.value-reserve(a)-value+next);
 }else if(delta>0)delta=Math.max(0,delta-reserve(a));
 if(!delta)return;
 const total=Math.max(0,t.total+delta);
 let prev=previous(t,c.round),recent=t.round===c.round?t.recent:0;
 if(delta<0){
  const healed=Math.min(prev,-delta);
  prev-=healed;recent=Math.max(0,recent+delta+healed);
 }else recent+=delta;
 foundry.utils.setProperty(changes,lossKey,{combat:c.id,round:c.round,total,prev:Math.min(total,prev),recent:Math.min(total,recent)});
}
function amount(a,c,r,cap=Infinity){
 const l=loss(a,c),max=stat(a,'eh').max;
 return Math.max(0,Math.min(cap,max-normal(a),l.total,r.windEH!=null?Math.min(r.windEH,previous(l,c.round)):r.heroEH));
}
async function recover(a,c,r,label,cap){
 const points=amount(a,c,r,cap),before=stat(a,'eh').value;
 if(points)await a.update({[path(a,'eh')]:before+points});
 await note(a,label+' · Recuperou '+Math.max(0,stat(a,'eh').value-before)+' EH.');
}
const busy=new Set();
async function finishHero(e,c,ending=false){
 const t=state(e);
 if(!e.parent.effects.has(e.id)||c?.id!==t.combat||c.round+Number(ending)<t.due||busy.has(e.uuid)||e.disabled||e.isSuppressed)return;
 busy.add(e.uuid);
 try{await recover(e.parent,c,t.row,'Heroísmo',t.cap);await e.delete()}finally{busy.delete(e.uuid)}
}
export async function prepareEnergy(item,kind,row,fa){
 const a=item.actor,c=combat();
 if(!c||!members(c).includes(a)||(!c.started&&kind!=='animosity'))return ui.notifications.warn('Inclua a ficha no combate e confira a rodada.');
 if(active(a,kind))return ui.notifications.info('A técnica já está ativa. Confira a aba Efeitos.');
 const start=c.round,b=c.combatants.find(x=>x.actor===a);
 const t={combat:c.id,start,kind,row,end:row.energyTurns?Math.max(1,start)+row.energyTurns:null};
 let html='<b>Nível '+item.system.nivel+' · FA '+fa+'</b>'+(row.note?'<p>'+esc(row.note)+'</p>':'');
 if(kind==='animosity'){
  html+='<p>+'+row.extraEH+' EH. Ao encerrar, apenas o excedente é perdido.</p>'+(start>1?'<small>Após a primeira rodada, combine a ativação com o mestre.</small>':'');
  t.temporaryEH={amount:row.extraEH,grantId:foundry.utils.randomID()};
 }
 if(kind==='heroism'){
  t.due=start+row.heroDelay;
  html+='<p>Até '+row.heroEH+' EH ao terminar a rodada '+(t.due-1)+'.</p>'+check('auto','Condições confirmadas · recuperar automaticamente',row.autoHero)+'<small>Se desmarcado, confirme na aba Efeitos ao passar a rodada.</small>';
 }
 if(kind==='secondWind'){
  const n=amount(a,c,row);
  if(!n)return ui.notifications.info('Segundo Fôlego · nenhuma EH da rodada anterior para recuperar.');
  html+='<p>Recuperar '+n+' EH da rodada anterior.</p>'+check('last','Agir por último nesta rodada',row.windLast);
  t.end=start+1;
 }
 if(kind==='extreme'){
  t.spent=0;
  html+='<p>Se falhar na RM, você poderá anular a magia por '+extremeCost(row,stat(a,'ef').max)+' EF. A EF pode ficar negativa.</p>';
 }
 if(kind==='painTolerance'){
  t.limit=painMinimum(row,fa);
  html+='<p>Pode lutar até '+t.limit+' EF. Ao encerrar, volta a valer o limite normal.</p>';
 }
 if(kind==='relief'){
  html+='<small>Informe o tamanho de cada penalidade sem o sinal de menos.</small>';
  for(const [id,title] of Object.entries(penalties))html+='<label>'+title+' · ignora até '+row[id]+'<input type="number" name="'+id+'" min="0" max="500" step="1" value="0" required></label>';
  html+=check('applied','Essas penalidades já estão descontadas na ficha',true);
 }
 const o=await ask(item.name,html,'Ativar');
 if(!o||combat()!==c||c.round!==start||active(a,kind)||!members(c).includes(a))return;
 const changes=[];
 let name=item.name;
 if(kind==='heroism')t.auto=o.auto;
 if(kind==='secondWind'&&o.last&&b.initiative!=null){
  const last=Math.min(...c.combatants.map(x=>x.initiative).filter(Number.isFinite))-1;
  if(c.isOwner&&b.isOwner)Object.assign(t,{turn:b.id,last,prior:b.initiative});
  else ui.notifications.info('Peça ao mestre para colocá-lo por último nesta rodada.');
 }
 if(kind==='relief'){
  const delta=movementDelta(row,o,o.applied);
  name+=' · VB '+(delta>=0?'+':'')+delta;
  for(const prop of row.reliefAir?['vb','vbe']:['vb'])changes.push({key:'system.'+prop,mode:2,value:String(delta),priority:30});
 }
 if(kind==='painTolerance')name+=' · até '+t.limit+' EF';
 if(kind==='animosity')name+=' · +'+row.extraEH+' EH';
 const [e]=await a.createEmbeddedDocuments('ActiveEffect',[{name,img:item.img,changes,flags:{[ns]:{combatEnergy:t}}}]);
 if(!e)return;
 if(kind==='secondWind'){
  if(t.turn)await c.setInitiative(t.turn,t.last);
  await recover(a,c,row,name);
 }else await announce(item,kind==='painTolerance'?'':name,t.due?'Após a rodada '+(t.due-1):t.end?'Até o início da rodada '+t.end:'Até encerrar ou terminar o combate.',t);
}

export async function tryExtreme(a,spell,confirm){
 const e=active(a,'extreme'),t=state(e);
 if(!t||busy.has(e.uuid)||!a.isOwner)return 0;
 busy.add(e.uuid);
 try{
  const r=t.row,cost=extremeCost(r,stat(a,'ef').max);
  if(!Number.isFinite(cost)||r.usesExtreme&&t.spent>=r.usesExtreme)return 0;
  const before=stat(a,'ef').value;
  if(!await confirm({name:a.name,spell:spell.name,cost,before})||active(a,'extreme')!==e)return 0;
  if(stat(a,'ef').value!==before||cost!==extremeCost(r,stat(a,'ef').max))return 0;
  await a.update({[path(a,'ef')]:before-cost});
  if(stat(a,'ef').value!==before-cost)return 0;
  if(r.usesExtreme&&t.spent+1>=r.usesExtreme)await e.delete();
  else if(r.usesExtreme)await e.update({['flags.'+ns+'.combatEnergy.spent']:t.spent+1});
  return cost;
 }finally{busy.delete(e.uuid)}
}
export function renderEnergy(a,box){
 if(!a.isOwner)return;
 for(const e of list(a)){
  const t=state(e),line=document.createElement('div');
  line.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:4px 0;padding:6px;border:1px solid #ae8161;border-radius:5px';
  const due=t.due&&combat().round>=t.due;
  line.textContent=e.name+(t.due&&!due?' · Após a rodada '+(t.due-1):t.end?' · Até a rodada '+t.end:'');
  if(t.row.usesExtreme)line.textContent+=' · Usos restantes '+(t.row.usesExtreme-t.spent);
  function button(label,run){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.style.width='auto';
   b.onclick=async()=>{b.disabled=true;try{await run()}finally{b.disabled=false}};line.append(b);
  }
  if(due&&t.cap!=null&&!t.auto)button('Recuperar '+amount(a,combat(),t.row,t.cap)+' EH',()=>finishHero(e,combat()));
  button('Encerrar',()=>e.delete());box.append(line);
 }
}
async function endRound(c,end=false,removed=null){
 if(!c)return;
 for(const a of removed?[removed]:members(c)){
  if(gm()){
   for(const e of list(a,c)){
    const t=state(e);
    if(t.auto&&t.due<=c.round+Number(end)&&!removed&&!e.disabled&&!e.isSuppressed)await finishHero(e,c,end);
    else if(end||removed||t.end&&c.round>=t.end)await e.delete();
    else if(t.due<=c.round&&t.cap==null)await e.update({['flags.'+ns+'.combatEnergy.cap']:amount(a,c,t.row)});
   }
   if((end||removed)&&a.flags?.[ns]?.combatEnergyLoss?.combat===c.id)await a.unsetFlag(ns,'combatEnergyLoss');
  }
  if(!end&&!removed&&list(a,c).some(e=>state(e).due)&&a.sheet?.rendered)a.sheet.render(false);
 }
}
if(globalThis.Hooks?.on){
 Hooks.on('updateCombat',(c,d)=>{if('round' in d)return endRound(c)});
 Hooks.on('deleteCombat',c=>endRound(c,true));
 Hooks.on('deleteCombatant',b=>{if(b.actor)return endRound(b.parent,false,b.actor)});
 Hooks.on('deleteActiveEffect',async e=>{
  const t=state(e),a=e.parent;
  if(!t||!gm()||!a?.system)return;
  if(t.turn){
   const c=game.combats.get(t.combat),b=c?.combatants.get(t.turn);
   if(b?.initiative===t.last&&c.isOwner)await c.setInitiative(b.id,t.prior);
  }
  if(t.kind==='painTolerance'){
   const status=CONFIG.specialStatusEffects?.DEFEATED??'dead';
   if(stat(a,'ef').value<(game.modules.get(ns)?.api?.bloodFuryEFMinimum?.(a)??0)&&!a.statuses.has(status))await a.toggleStatusEffect(status,{active:true,overlay:false});
  }
 });
}
