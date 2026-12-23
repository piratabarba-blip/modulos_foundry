import {announce} from './technique-summary.mjs';
import {MODULE_ID as ns,edgeDistance} from './core.mjs';
import {active,state,armed,cbt,ask,select,check,esc,note,tier,weapons,members,token,remote} from './reaction-techniques.mjs';
import {points} from './reaction-profiles.mjs';
import {weaponKind} from './personal-defense.mjs';
import {isPosition} from './position-profiles.mjs';

const colors=['branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
const warn=s=>ui.notifications.warn(s);
const find=(a,k)=>a&&active(a).find(e=>state(e).kind===k&&armed(a,state(e)));
const sources=k=>members(cbt()).map(a=>find(a,k)).filter(Boolean);
const labels=list=>list.map(x=>[x.uuid,x.name]);
const live=(a,t)=>cbt()?.id===t.combat&&cbt().round===t.round&&armed(a,t);
const listNames=actors=>actors.map(a=>a.name).join(', ');
const uid=a=>a?.uuid;
const chosen=(o,list,key='pick')=>list.filter((_,i)=>o[key+i]).map(uid);
const boxes=(list,marks,key='pick')=>list.map((b,i)=>check(key+i,esc(b.name),marks.has(b.uuid))).join('');
const defenderKinds=new Set(['protect','escort','parry','redirect','evade','shield','dodge','highGuard','riposte','guard','counter','inhibit','watch','position','occupy']);
export function duelPressure(actor,kind){
 const out={levels:0,penalty:0};
 if(!cbt()||!actor||kind&&!defenderKinds.has(kind))return out;
 for(const e of sources('duel')){
  const t=state(e);
  if(t.failed||t.enemy!==actor.uuid)continue;
  out.levels=Math.max(out.levels,t.row.levels);
  if(!kind||t.row.skill)out.penalty=Math.max(out.penalty,t.penalty);
 }
 return out;
}
async function save(a,t,name){
 if(!live(a,t))return;
 const old=active(a).find(e=>state(e).kind===t.kind);
 if(old)await old.delete();
 const item=a.items.get(t.item);
 await a.createEmbeddedDocuments('ActiveEffect',[{name,img:item.img,flags:{[ns]:{combatReaction:t}}}]);
 await announce(item,name,t.persistent?'Até encerrar ou terminar o combate.':'Rodada '+t.round,t);
}
export async function preparePosition(item,kind,row,fa){
 const a=item.actor,c=cbt();
 if(!c||!members(c).includes(a))return warn('Inclua o personagem no combate e inicie a rodada.');
 const t={kind,item:item.id,combat:c.id,round:c.round,row,fa,used:0};
 const marked=new Set([...game.user.targets].map(x=>x.actor?.uuid));
 const others=members(c).filter(b=>b.uuid!==a.uuid&&token(b)?.document&&(!token(b).document.hidden||game.user.isGM))
  .sort((x,y)=>Number(marked.has(y.uuid))-Number(marked.has(x.uuid)));
 if(!others.length)return warn('Inclua pelo menos outro participante na cena de combate.');
 let html='<b>Nível '+row.level+' · FA '+fa+'</b>'+(row.note?'<p>'+esc(row.note)+'</p>':'');
 const arms=weapons(a);
 if(['suppress','protect'].includes(kind)){
  if(!arms.length)return warn('Adicione uma arma à ficha.');
  html+=select('weapon',kind==='protect'?'Arma da proteção':'Ataque',arms.map(w=>[w.id,w.name]));
 }
 if(kind==='duel'||kind==='suppress')html+=select('enemy','Adversário',labels(others));
 if(kind==='protect'||kind==='escort'){
  html+='<small>Escolha até '+row.wards+' protegido(s).</small>'+boxes(others,marked);
  if(row.cover)html+=select('front','Receber os golpes no lugar de',[['','Ninguém'],...labels(others)]);
  if(kind==='protect')html+='<small>Escolha antes de cada rolagem se quer intervir. Combine a renúncia aos ataques com a mesa.</small>';
  if(row.limit)html+='<small>Limite de '+row.range+' m. Volta a funcionar quando o protegido se reaproxima.</small>';
 }
 if(kind==='position'){
  html+='<small>Até '+row.close+' adversário(s), dos quais '+row.far+' também a distância. Deixe ao menos um adversário livre.</small>';
  others.forEach((b,i)=>{html+=select('mode'+i,esc(b.name),[...(marked.has(b.uuid)?[['close','Impedir corpo a corpo']]:[]),['','Livre'],...(!marked.has(b.uuid)?[['close','Impedir corpo a corpo']]:[]),...(row.far?[['far','Impedir corpo a corpo e a distância']]:[])])});
 }
 if(kind==='occupy')html+=select('axis','Direção da barreira',[['x','Horizontal'],['y','Vertical']])+
  '<small>Faixa de '+(row.width+2*row.sides)+' m. Movimento sugerido do guarda até '+row.move+' m. Marque os adversários sujeitos ao terreno difícil.</small>'+boxes(others,marked);
 if(kind==='duel')html+='<small>Role para definir quem pode atacar. Depois escolha os adversários autorizados pela cor.</small>';
 const o=await ask(item.name,html,kind==='suppress'?'Atacar':kind==='duel'?'Rolar':'Preparar');
 if(!o||!live(a,t))return;
 const enemy=others.find(b=>b.uuid===o.enemy);
 if(kind==='suppress'){
  const w=arms.find(w=>w.id===o.weapon),target=enemy&&token(enemy);
  if(!w||!target)return;
  const ctx={factor:1,target,label:item.name};
  await w.rollCombate(1,[{name:item.name,value:row.adjust,degree:false}],ctx);
  const result=ctx.outcome;
  if(!result||result.canceled||!result.critical&&!(result.damage>0))return;
  const percent=result.critical?row.gray:result.percent;
  if(!(percent>0))return;
  t.enemy=enemy.uuid;t.minimum=Math.max(0,percent-row.below*25);
  return save(a,t,item.name+' · '+enemy.name+' precisa de '+t.minimum+'% contra '+a.name);
 }
 if(kind==='duel'){
  if(!enemy)return;
  const roll=await tier(a,item.name,fa+row.adjust);
  if(!live(a,t))return;
  t.failed=roll.color==='verde';t.enemy=enemy.uuid;
  const att=item.system.ajuste?.atributo||'PER';
  t.penalty=Math.max(0,row.flat+(row.per?Number(a.system.atributos?.[att]??0):0));
  const n=t.failed?-1:row['limit'+colors.indexOf(roll.color)];
  if(n>=0){
   t.allow=[];
   if(n>0&&n<others.length){
    let allowed;
    do{
     const pick=await ask(item.name+' · '+roll.color,'<p>Escolha até '+n+' adversário(s) que podem atacar você.</p>'+boxes(others,new Set([enemy.uuid])),'Confirmar');
     if(!pick||!live(a,t))return;
     allowed=chosen(pick,others);
     if(allowed.length>n)warn('Máximo de '+n+' adversário(s).');
    }while(allowed.length>n);
    t.allow=allowed;
   }else if(n>0)t.allow=others.map(uid);
  }
  return save(a,t,item.name+' · '+roll.color+' · '+(t.failed?'Adversários +'+row.failure+' colunas':enemy.name+' −'+t.penalty+' Defesa · podem atacar: '+(t.allow?listNames(others.filter(x=>t.allow.includes(x.uuid)))||'ninguém':'todos')));
 }
 if(kind==='position'){
  t.close=[];t.far=[];
  others.forEach((b,i)=>{if(o['mode'+i])t.close.push(b.uuid);if(o['mode'+i]==='far')t.far.push(b.uuid)});
  if(!t.close.length||t.close.length>row.close||t.far.length>row.far)return warn('Confira os limites e selecione ao menos um adversário.');
  return save(a,t,item.name+' · '+listNames(others.filter(b=>t.close.includes(b.uuid))));
 }
 t.ids=chosen(o,others);
 if(!t.ids.length||t.ids.length>row.wards)return warn('Confira a quantidade marcada.');
 const who=listNames(others.filter(b=>t.ids.includes(b.uuid)));
 if(kind==='occupy'){
  t.axis=o.axis;t.slow=row.slow+(row.divide?Math.floor(item.system.nivel/row.divide):0);
  return save(a,t,item.name+' · '+(row.width+row.sides*2)+' m · −'+t.slow+' VB na faixa');
 }
 if(kind==='escort'){
  if(o.front&&!t.ids.includes(o.front))return warn('Escolha para cobertura alguém da lista de protegidos.');
  t.front=o.front||'';t.persistent=row.whole;
  return save(a,t,item.name+' · '+who+' · Defesa +'+row.def+(t.front?' · Cobrir '+others.find(b=>b.uuid===t.front).name:''));
 }
 t.weapon=o.weapon;t.used=state(find(a,kind))?.used??0;
 return save(a,t,item.name+' · '+who+' · '+t.used+'/'+row.uses);
}
export function canProtect(e,source,target){
 const t=state(e);
 return t?.kind==='protect'&&t.ids.includes(target?.actor?.uuid)&&e.parent.uuid!==source.actor.uuid&&
  active(e.parent).includes(e)&&armed(e.parent,t)&&t.used<t.row.uses&&source.type==='Combate';
}
const occupied=new Set();
export async function intervene(e,source,target,expires=Infinity){
 const a=e.parent,t=state(e),w=weapons(a).find(w=>w.id===t.weapon);
 if(!w||occupied.has(e.uuid)||!canProtect(e,source,target))return;
 occupied.add(e.uuid);
 try{
  const ok=await ask('Resguardar · '+a.name,'<b>'+esc(source.actor.name)+' → '+esc(target.actor.name)+'</b><p>Intervir com '+esc(w.name)+' antes do ataque? Restam '+(t.row.uses-t.used)+' uso(s).</p>','Proteger','Passar');
  if(!ok||!canProtect(e,source,target)||(game.time?.serverTime??Date.now())>=expires)return;
  const ctx={target:token(source.actor),factor:1,probe:true,reply:true,label:'Resguardar'};
  if(!ctx.target)return;
  await w.rollCombate(1,[{name:'Resguardar',value:t.row.adjust,degree:false}],ctx);
  if(!ctx.outcome||!canProtect(e,source,target))return;
  const value=Math.max(0,Math.floor((ctx.outcome.critical?Number(w.system.dano.d100):ctx.outcome.damage)*t.row.scale/100));
  const used=t.used+1;
  await e.update({['flags.'+ns+'.combatReaction.used']:used,name:e.name.replace(/\d+\/\d+$/,used+'/'+t.row.uses)});
  return {value};
 }finally{occupied.delete(e.uuid)}
}
function escorts(target){
 return sources('escort').filter(e=>{
  const t=state(e);
  if(!t.ids.includes(target.actor.uuid))return false;
  return !t.row.limit||edgeDistance(canvas.scene,token(e.parent)?.document,target.document,{elevation:true})<=t.row.range;
 });
}
export function blockRule(src,dst,close){
 for(const [a,b,reverse] of [[dst,src,false],[src,dst,true]]){
  const p=state(find(a,'position'));
  if(p&&(!reverse||p.row.mutual)&&(close?p.close:p.far).includes(b.uuid))return {name:'Posicionamento',override:p.row.exception};
 }
 const d=state(find(dst,'duel'));
 if(d?.allow&&!d.allow.includes(src.uuid))return {name:'Duelar',override:d.row.exception};
}
export function positionPreview(w,initial,combo){
 const c=cbt(),src=w.actor,round=c?.round;
 if(!c||!initial?.actor||combo?.probe||!members(c).includes(src))return;
 let target=initial,adjust=0;
 const info=[],front=escorts(target).find(e=>state(e).front===target.actor.uuid&&e.parent!==src&&token(e.parent));
 if(front){target=token(front.parent);info.push('Escolta · '+front.parent.name+' recebe o golpe em vez de '+initial.actor.name)}
 const dst=target.actor,rule=blockRule(src,dst,weaponKind(w)==='melee');
 const cover=Math.max(0,...escorts(target).filter(e=>e.parent!==src).map(e=>state(e).row.def));
 if(cover){adjust-=cover;info.push('Escolta · Defesa +'+cover)}
 const loss=duelPressure(dst).penalty;
 if(loss){adjust+=loss;info.push('Duelar · Defesa −'+loss)}
 const duel=state(find(dst,'duel'));
 if(duel?.failed){adjust+=duel.row.failure;info.push('Duelar · ataque +'+duel.row.failure)}
 const tight=Math.max(0,...sources('occupy').filter(e=>inside(e,src)).map(e=>state(e).row.tight));
 if(tight){adjust-=tight;info.push('Ocupar Espaço · ataque −'+tight)}
 const s=state(find(dst,'suppress'));
 const minimum=s?.enemy===src.uuid?s.minimum:0;
 return {c,src,round,target,dst,rule,adjust,info,s,minimum};
}

export async function beforePosition(w,initial,combo){
 const plan=positionPreview(w,initial,combo);
 if(!plan)return;
 const {c,src,round,target,dst,rule,adjust,info,s,minimum}=plan;
 if(rule){
  const reason=rule.name+' · '+src.name+' não pode atacar '+dst.name+' nesta rodada.';
  if(!rule.override){ui.notifications.info(reason);return {cancel:true}}
  if(!await ask(rule.name,esc(reason),'Exceção da mesa · atacar','Cancelar ataque'))return {cancel:true};
 }
 let reduce=0;
 for(const e of sources('protect')){
  if(!canProtect(e,w,target))continue;
  const owner=game.users.find(u=>u.active&&!u.isGM&&e.parent.testUserPermission(u,'OWNER'))??(e.parent.isOwner?game.user:game.users.activeGM);
  const answer=owner&&owner.id!==game.user.id?await remote(owner,e,w,target,{protect:true}):e.parent.isOwner?await intervene(e,w,target):null;
  if(Number.isFinite(answer?.value)){reduce=Math.max(0,answer.value);info.push('Resguardar · redução de '+reduce);break}
 }
 if(cbt()?.id!==c.id||cbt()?.round!==round)return {cancel:true};
 if(!info.length&&!minimum)return;
 return {adjust,target,original:initial,reduce,minimum,gray:s?.row.gray,info:info.map(esc).join(' · ')};
}

export function inside(e,b){
 const t=state(e);
 if(!t.ids.includes(b.uuid))return false;
 const guard=token(e.parent)?.document,other=token(b)?.document,grid=globalThis.canvas?.scene?.grid;
 if(!guard||!other||!grid?.size||!grid.distance)return false;
 const axis=t.axis,cross=axis==='x'?'y':'x';
 const sep=k=>{
  const d=k==='x'?'width':'height',unit=grid.distance;
  return Math.abs((other[k]-guard[k])*unit/grid.size+(other[d]-guard[d])*unit/2)-other[d]*unit/2;
 };
 return sep(axis)<t.row.width/2+t.row.sides&&sep(cross)<guard[cross==='x'?'width':'height']*grid.distance/2;
}
const marker=e=>e?.flags?.[ns]?.occupiedSpace;
async function sync(c,ending){
 if(!c||game.users.activeGM?.id!==game.user.id)return;
 const rows=!ending&&cbt()?.id===c.id?sources('occupy'):[];
 for(const b of members(c)){
  const current=b.effects.find(e=>marker(e)?.combat===c.id);
  const slow=Math.max(0,...rows.filter(e=>inside(e,b)).map(e=>state(e).slow));
  if(!slow){if(current)await current.delete();continue}
  if(marker(current)?.slow===slow)continue;
  const data={name:'Ocupar Espaço · −'+slow+' VB',img:'icons/svg/shield.svg',flags:{[ns]:{occupiedSpace:{combat:c.id,slow}}},changes:['vb','vbe'].map(k=>({key:'system.'+k,mode:2,value:String(-slow),priority:20}))};
  if(current)await current.update(data);else await b.createEmbeddedDocuments('ActiveEffect',[data]);
 }
}
let chain=Promise.resolve();
function refresh(c=cbt(),end=false){
 if(c)chain=chain.then(()=>sync(c,end)).catch(err=>console.warn('Tagmar · Ocupar Espaço',err));
}
if(globalThis.Hooks?.on){
 for(const hook of ['createActiveEffect','updateActiveEffect','deleteActiveEffect'])Hooks.on(hook,e=>{if(state(e)?.kind==='occupy')refresh()});
 Hooks.on('updateToken',(t,d)=>{if(('x' in d||'y' in d)&&sources('occupy').length)refresh()});
 Hooks.on('updateCombat',(c,d)=>{if('round' in d)refresh(c)});
 Hooks.on('deleteCombat',c=>refresh(c,true));
 Hooks.on('deleteCombatant',b=>{
  if(game.users.activeGM?.id!==game.user.id)return;
  const e=b.actor?.effects.find(e=>marker(e)?.combat===b.parent?.id);
  if(e)void e.delete();
  refresh();
 });
}
