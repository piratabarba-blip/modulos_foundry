import {MODULE_ID as ns} from './core.mjs';
import {cbt,ask,select,check,esc,note,tier,weapons,members,token} from './reaction-techniques.mjs';
import {colors,grade,pinColor,isMovement} from './movement-profiles.mjs';
import {validReaction} from './reaction-profiles.mjs';

const info=e=>e?.flags?.[ns]?.movementControl;
const of=(a,kind,c=cbt())=>c&&a?a.effects.filter(e=>{
 const t=info(e);
 return t&&(!kind||t.kind===kind)&&!e.disabled&&!e.isSuppressed&&t.combat===c.id&&(!t.end||c.round<t.end);
}):[];
const hold=(a,b)=>of(b,'pin').find(e=>info(e).source===a.uuid);
const person=id=>members(cbt()).find(a=>a.uuid===id);
const warn=m=>ui.notifications.warn(m);
const entry=(name,value,degree=false)=>({name,value,degree});
const num=(k,label,n,min,max)=>'<label>'+label+'<input name="'+k+'" type="number" min="'+min+'" max="'+max+'" step="1" value="'+n+'" required></label>';
const pick=(list,k='target',label='Adversário')=>select(k,label,list.map(a=>[a.uuid,a.name]));
const direction={push:'Afastar',pull:'Aproximar',north:'Norte',east:'Leste',south:'Sul',west:'Oeste',ne:'Nordeste',nw:'Noroeste',se:'Sudeste',sw:'Sudoeste'};
export async function opportunityMode(actor,target){
 const reasons=[];
 const pins=of(target,'pin');
 if(pins.length&&!pins.some(e=>info(e).source===actor.uuid&&info(e).row.opportunist))reasons.push('A prisão não concede Ataque Oportuno a este atacante.');
 if(of(target,'withdraw').some(e=>info(e).row.stopOpportunity))reasons.push('A fuga está coberta por Recuo estratégico.');
 if(!reasons.length)return 'bonus';
 const choice=await ask('Ataque Oportuno','<p>'+reasons.join(' ')+'</p>'+select('mode','Como resolver?',[
  ['plain','Ataque comum, sem bônus pela condição'],['bonus','A mesa confirmou outra oportunidade']
 ]),'Atacar');
 return choice?.mode;
}
const heavy=new Set(['CpE','CpM','EP','PP','PpA','PpB','CpF']);
export function movementEntries(w,target){
 const a=w.actor,entries=[];
 if(String(w.system.tipo).split('/').some(k=>heavy.has(k))){
  const n=Math.min(0,...of(a,'pin').map(e=>info(e).row.heavy));
  if(n)entries.push(entry('Prender · arma pesada',n));
 }
 const bonus=info(hold(a,target?.actor))?.attack;
 if(bonus)entries.push(entry('Imobilizar',bonus));
 return entries;
}
const multi=new Set(['rapid','multiple','boxing','multiAttack','whirl','dualWield','doubleBlow','rend','bounce','traverse']);
const plus=new Set(['aim','adjust','opportunity','guard','charge','mountedCharge','airCharge','quadCharge','throwCharge','pounce','inner','riposte']);
export async function blockedMovement(item,k){
 const pressure=of(item.actor,'press');
 if(!pressure.length)return false;
 const s=item.flags?.[ns]?.rangedTechnique;
 const active=s?.enabled!==false&&s?.levels?.filter(x=>x.level<=item.system.nivel).sort((a,b)=>b.level-a.level)[0];
 const blocked=pressure.some(e=>{
  const r=info(e).row;
  return r.noMulti&&(multi.has(k)||active?.strikes?.length>1)||
    r.noBonus&&(plus.has(k)||active?.column>0||active?.adjust>0||active?.strikes?.some(s=>s.column>0));
 });
 if(!blocked)return false;
 return !await ask('Pressionar o Oponente','<p>'+esc(item.name)+' está inibida nesta rodada. A mesa permitiu uma exceção?</p>','Usar por exceção','Manter pressão');
}
async function apply(a,b,item,kind,row,extra={}){
 const c=cbt();
 if(!c||!members(c).includes(b)||!members(c).includes(a))return;
 const old=of(b,kind).find(e=>info(e).source===a.uuid);
 const data={kind,combat:c.id,source:a.uuid,item:item.id,row,end:row.turns?c.round+row.turns:null,...extra};
 const changes=kind==='pin'&&row.stopVB?['vb','vbe'].map(k=>({key:'system.'+k,mode:5,value:'0',priority:50})):[];
 const name=item.name+' · '+a.name;
 if(old)return old.update({name,changes,['flags.'+ns+'.movementControl']:data});
 return (await b.createEmbeddedDocuments('ActiveEffect',[{name,img:item.img,changes,flags:{[ns]:{movementControl:data}}}]))[0];
}
async function pin(a,b,item,r,reason){
 if(hold(a,b))return;
 if(!b.isOwner)return requestGM(item,[b],'pin',reason);
 await apply(a,b,item,'pin',r);
 await note(a,b.name+' preso por '+reason+'. Escapar '+r.escapeRank+'.'+(r.opportunist?' Ataque Oportuno disponível para '+a.name+'.':''));
}
export async function pinAfterEF(b,t,id){
 const {techniqueKind}=await import('./ranged-techniques.mjs');
 const a=person(t.source),item=a?.items.get(t.item),m=game.messages.get(id);
 if(!item||!m||!m.author||!a.testUserPermission(m.author,'OWNER')||t.enemy!==b.uuid||cbt()?.id!==t.combat||techniqueKind(item)!=='pin'||!t.row?.onEF||!validReaction('pin',t.row))return;
 return pin(a,b,item,t.row,'perda de EF');
}
async function move(a,b,meters,dir='push'){
 const src=token(a),dst=token(b);
 if(!src||!dst||!meters)return;
 const {size,distance,sceneRect}=canvas.dimensions;
 const dx=dst.center.x-src.center.x,dy=dst.center.y-src.center.y;
 const [x,y]=({north:[0,-1],south:[0,1],east:[1,0],west:[-1,0],ne:[1,-1],nw:[-1,-1],se:[1,1],sw:[-1,1],pull:[-dx,-dy]})[dir]??[dx,dy];
 const len=Math.hypot(x,y);
 if(!len)return warn('Defina o deslocamento na mesa.');
 const steps=Math.ceil(meters/distance*4);
 let next;
 for(let i=1;i<=steps;i++){
  const px=meters*size/distance*i/steps;
  const center={x:dst.center.x+x*px/len,y:dst.center.y+y*px/len};
  const pos={x:Math.round(center.x-dst.w/2),y:Math.round(center.y-dst.h/2)};
  if(!sceneRect.contains(center.x,center.y)||dst.checkCollision?.(center,{type:'move'})||
    canvas.tokens.placeables.some(t=>t!==dst&&Math.abs(t.center.x-center.x)<(t.w+dst.w)/2-0.1&&Math.abs(t.center.y-center.y)<(t.h+dst.h)/2-0.1)){
   warn('Caminho obstruído. Confira a posição em mesa.');break;
  }
  next=pos;
 }
 if(next)await dst.document.update(next,{animate:false,tagmarForced:true});
}
async function test(a,fa,roll){
 if(!roll)return true;
 const result=await a._rollResistencia(fa,'Física');
 return result?.success===false;
}
async function escapeGrip(e){
 const b=e.parent,t=info(e),a=person(t.source);
 const skill=b.items.find(i=>i.type==='Habilidade'&&/^escapar$/i.test(i.name.trim()));
 const col=skill?(await import('/systems/'+game.system.id+'/modules/timedPenalties.mjs')).skillTest(skill).column:0;
 const choice=await ask('Escapar · '+b.name,
  select('mode','Resolução',t.maintain!=null?[['rf','RF contra a FA de manutenção'],['skill','Escapar'],['manual','Soltura pela mesa']]:[['skill','Escapar'],['manual','Soltura pela mesa']])+
  (t.maintain!=null?num('fa','FA de manutenção com bônus',t.maintain,-50,200):'')+
  num('column',skill?'Coluna de Escapar':'Escapar · informe a coluna',col,-30,200)+
  num('rank','Dificuldade de Escapar',t.row.escapeRank,1,6),'Resolver');
 if(!choice||!a||hold(a,b)!==e)return;
 const ok=choice.mode==='manual'||(choice.mode==='rf'?(await b._rollResistencia(choice.fa,'Física'))?.success===true:
  colors.indexOf((await tier(b,'Escapar',choice.column)).color)>=choice.rank+1);
 if(ok)await e.delete();
 await note(b,ok?'Livre da imobilização.':'Continua preso.');
}
export function renderMovement(a,box){
 if(!a.isOwner)return;
 for(const e of of(a)){
  const t=info(e),line=document.createElement('div');
  line.style.cssText='display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0';
  line.textContent=e.name+(t.end?' · até a rodada '+t.end:t.maintain!=null?' · FA '+t.maintain+' · ataque +'+t.attack:' · até soltar');
  function button(label,fn){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.style.width='auto';
   b.onclick=async()=>{b.disabled=true;try{await fn()}finally{b.disabled=false}};line.append(b);
  }
  if(t.kind==='pin')button('Escapar',()=>escapeGrip(e));
  button(t.kind==='pin'?'Soltar':'Encerrar',()=>e.delete());
  box.append(line);
 }
}

export async function prepareMovement(item,kind,r,fa,requested=null){
 const a=item.actor,c=cbt(),all=members(c);
 if(!c||!all.includes(a))return warn('Inclua o usuário da técnica no combate.');
 const marked=requested??[...game.user.targets].map(t=>t.actor).filter(b=>all.includes(b));
 const others=[...new Set([...marked,...all])].filter(b=>b!==a);
 if(!others.length&&kind!=='withdraw')return warn('Nenhum adversário neste combate.');
 const intro='<b>'+esc(a.name)+' · Nível '+r.level+' · FA '+fa+'</b>'+(r.note?'<p>'+esc(r.note)+'</p>':'');
 const list=weapons(a),weapon=select('weapon','Ataque',list.map(w=>[w.id,w.name]));
 const title=item.name;
 if(['pin','traverse'].includes(kind)&&!list.length)return warn('Adicione um ataque à ficha.');
 const group=(pool,max)=>pool.map((b,i)=>check('b'+i,esc(b.name),marked.includes(b)?marked.filter(t=>pool.includes(t)).indexOf(b)<max:!marked.some(t=>pool.includes(t))&&i===0)).join('');
 const chosen=(pool,o)=>pool.filter((b,i)=>o['b'+i]);
 const round=c.round;
 const stale=()=>c!==cbt()||c.round!==round||!members(c).includes(a)||!a.items.has(item.id);
 if(kind==='traverse'){
  const o=await ask(title,intro+'<small>Confirme a condição do adversário anterior, o caminho e a VB com a mesa.</small>'+weapon+pick(others,'target','Primeiro alvo extra')+
    (r.extra===2?select('second','Segundo alvo extra',[['','Sem segundo golpe'],...others.map(b=>[b.uuid,b.name])]):'')+
    check('walk','Avançar até cada alvo pelo caminho livre',false),'Atacar');
  if(!o||stale())return;
  if(o.target===o.second)return warn('Escolha adversários diferentes.');
  const w=list.find(v=>v.id===o.weapon);
  for(const [i,id] of [o.target,o.second].filter(Boolean).entries()){
   const b=person(id),target=b&&token(b);
   if(!target||!w||stale())break;
   if(o.walk){
    const src=token(a),d=(Math.hypot(src.center.x-target.center.x,src.center.y-target.center.y)-(src.w+target.w)/2)*canvas.dimensions.distance/canvas.dimensions.size;
    if(d>0)await move(b,a,d,'pull');
   }
   const steps=i?r.secondStep:r.firstStep;
   const result=await w.rollCombate(i+1,[entry(title,r.adjust),entry(title,steps,'damage')],{factor:1,target,label:title+' · '+(i+1)+'º · '+steps*25+'%'});
   if(!result)break;
  }
  return;
 }
 if(kind==='pin'){
  const o=await ask(title,intro+weapon+pick(others)+'<small>Escapar '+r.escapeRank+'. '+(r.onEF?'Se a cor não prender, aplique o dano pelo cartão para conferir a EF.':'')+'</small>','Atacar');
  if(!o||stale())return;
  const b=person(o.target),w=list.find(v=>v.id===o.weapon);
  if(!w||!b||!token(b))return;
  const combo={factor:1,target:token(b),label:title,rule:{pin:{combat:c.id,source:a.uuid,item:item.id,row:r,enemy:b.uuid}}};
  const color=await w.rollCombate(1,[entry(title,r.adjust)],combo);
  if(!combo.outcome?.canceled&&pinColor(r,color)&&!stale()&&combo.target.actor===b)await pin(a,b,item,r,color);
  return;
 }
 if(kind==='immobilize'){
  const o=await ask(title,intro+pick(others)+num('base','FA base para manter',fa+r.offset,-50,150)+check('manual','A mesa já confirmou a imobilização',false),'Manter');
  if(!o||stale())return;
  const b=person(o.target);
  if(!b)return;
  const existing=hold(a,b);
  if(!existing&&!o.manual)return warn('Use Prender ou confirme a imobilização pela mesa.');
  if(!b.isOwner)return requestGM(item,[b],kind);
  const {score}=grade(r,(await tier(a,title,fa)).color);
  if(!score)return note(a,'Sem bônus de imobilização.');
  const values={attack:r.attackBonus?score:0,maintain:o.base+(r.holdBonus?score:0)};
  if(existing)await existing.update({['flags.'+ns+'.movementControl.attack']:values.attack,['flags.'+ns+'.movementControl.maintain']:values.maintain});
  else await apply(a,b,item,'pin',{stopVB:true,heavy:0,escapeRank:3},values);
  return note(a,b.name+' · FA de manutenção '+values.maintain+' · ataque +'+values.attack+'.');
 }
 if(kind==='drive'){
  const dirs=Object.entries(direction).slice(0,r.pushOnly?1:r.freeDir?10:2);
  const power=(r.useFA?fa:Number(item.system.nivel))+r.offset;
  const o=await ask(title,intro+pick(others)+select('dir','Direção',dirs)+num('distance','Metros',r.meters,0,r.meters)+
   (r.trip?check('fall',r.combine?'Derrubar também':'Derrubar em vez de mover',r.combine):'')+check('rf','Rolar RF contra '+power,r.resist),'Conduzir');
  if(!o||stale())return;
  const b=person(o.target);
  if(!b)return;
  if(!b.isOwner||!token(b)?.document.isOwner)return requestGM(item,[b],kind);
  if(!await test(b,power,o.rf))return note(b,'Resistiu à condução.');
  if(stale()||!person(b.uuid))return;
  if(!o.fall||r.combine)await move(a,b,o.distance,o.dir);
  if(o.fall)await b.toggleStatusEffect('prone',{active:true});
  return note(b,'Condução resolvida.'+(o.fall?' Caiu no chão.':''));
 }
 if(kind==='press'){
  const power=fa+r.offset;
  const o=await ask(title,intro+'<b>Até '+r.opponents+' oponente(s)</b>'+group(others,r.opponents)+
   check('rf','Rolar RF de cada alvo contra '+power,r.resist)+check('move','Recuar '+r.retreat+' m no mapa em caso de falha',true),'Pressionar');
  if(!o||stale())return;
  const targets=chosen(others,o);
  if(!targets.length||targets.length>r.opponents)return warn('Escolha entre 1 e '+r.opponents+' oponente(s).');
  if(targets.some(b=>!b.isOwner||!token(b)?.document.isOwner))return requestGM(item,targets,kind);
  const failed=[];
  for(const b of targets)if(await test(b,power,o.rf))failed.push(b);
  for(const b of targets){
   if(stale())return;
   await apply(a,b,item,kind,r);
   if(o.move&&(r.together?failed.length:failed.includes(b)))await move(a,b,r.retreat);
   if(failed.includes(b)&&(r.mishap===2||r.mishap===1&&failed[0]===b))
    await game.tagmar.rolarCritico(Math.max(-7,Math.min(20,fa)),game.tagmar.tabela_resol,game.user,b,'CmE',true,{targetHtml:'<p>Pressionar o Oponente · '+esc(b.name)+'</p>',flags:{[ns]:{attackToken:token(b)?.document.uuid}}});
  }
  return note(a,'Pressionados por '+r.turns+' rodada(s) · '+targets.map(b=>b.name).join(', ')+'. Falharam ou dispensaram a RF · '+(failed.map(b=>b.name).join(', ')||'ninguém')+'.');
 }
 if(kind==='withdraw'){
  const pool=[a,...others],o=await ask(title,intro+group(pool,pool.length)+'<small>Se faltarem vagas, escolha novamente. O protetor defende os aliados e sai por último.</small>','Rolar cobertura');
  if(!o||stale())return;
  let targets=chosen(pool,o);
  if(!targets.length)return warn('Selecione quem vai recuar.');
  if(targets.some(b=>!b.isOwner))return requestGM(item,targets,kind);
  const {score,rank}=grade(r,(await tier(a,title,fa)).color);
  if(!score)return note(a,'A fuga ficou sem cobertura.');
  const free=rank===7&&r.selfGray;
  while(targets.filter(b=>b!==a||!free).length>score){
   const next=await ask(title,'<b>Escolha até '+score+' pessoa(s)'+(free?' além do protetor':'')+'</b>'+group(pool,score),'Proteger');
   if(!next||stale())return;
   targets=chosen(pool,next);
  }
  if(stale()||!targets.length)return;
  if(free&&!targets.includes(a))targets.push(a);
  for(const b of targets)await apply(a,b,item,kind,r);
  return note(a,'Recuo coberto por '+r.turns+' rodada(s) · '+targets.map(b=>b.name).join(', ')+'. Os aliados só fogem. O protetor defende e recua por último.');
 }
}

async function requestGM(item,targets,kind,reason=''){
 const gm=game.users.activeGM,c=cbt();
 if(!gm||gm===game.user||!c)return warn('Peça ao mestre para resolver a técnica.');
 await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:item.actor}),whisper:[gm.id,game.user.id],content:'<p>'+esc(item.name)+' · confirmar com o mestre para '+esc(targets.map(b=>b.name).join(', '))+'</p>',
 flags:{[ns]:{movementRequest:{item:item.id,source:item.actor.uuid,targets:targets.map(b=>b.uuid),combat:c.id,round:c.round,kind,reason}}}});
}
async function receive(m){
 const q=m.flags?.[ns]?.movementRequest,c=cbt();
 if(!q||game.users.activeGM!==game.user||!c||q.combat!==c.id||q.round!==c.round||!Array.isArray(q.targets))return;
 const {techniqueKind}=await import('./ranged-techniques.mjs'),{activeSequence}=await import('./attack-sequences.mjs');
 const a=person(q.source),item=a?.items.get(q.item),k=techniqueKind(item);
 if(!m.author||!a?.testUserPermission(m.author,'OWNER')||!isMovement(k)||k!==q.kind||item.flags?.[ns]?.rangedTechnique?.enabled===false)return;
 const targets=[...new Set(q.targets.map(person).filter(Boolean))],r=activeSequence(item,k);
 if(!r||!validReaction(k,r)||!targets.length)return;
 if(k==='pin'){
  if(await ask(item.name,esc(a.name)+' → '+esc(targets[0].name)+' · '+esc(q.reason),'Confirmar prisão'))await pin(a,targets[0],item,r,String(q.reason));
 }else if(k!=='traverse')await prepareMovement(item,k,r,Number(item.system.fa)||0,targets);
}
async function expire(c,end=false,removed=null){
 if(!c||game.users.activeGM!==game.user)return;
 for(const b of new Set([...members(c),removed].filter(Boolean))){
  const ids=b.effects.filter(e=>{
   const t=info(e);
   return t?.combat===c.id&&(end||removed&&(b===removed||removed.uuid===t.source)||t.end&&t.end<=c.round);
  }).map(e=>e.id);
  if(ids.length)await b.deleteEmbeddedDocuments('ActiveEffect',ids);
 }
}
if(globalThis.Hooks?.on){
 Hooks.on('createChatMessage',receive);
 Hooks.on('updateCombat',(c,d)=>{if('round' in d)return expire(c)});
 Hooks.on('deleteCombat',c=>expire(c,true));
 Hooks.on('deleteCombatant',b=>expire(b.parent,false,b.actor));
 Hooks.on('preUpdateToken',(doc,delta,options)=>{
  if(options?.tagmarForced||!('x' in delta||'y' in delta)||!doc.object)return;
  const effects=of(doc.actor);
  const center=doc.object.center;
  for(const e of effects){
   const t=info(e);
   if(t.kind==='pin'&&t.row.stopVB){warn('Preso. Use Escapar ou Soltar na ficha.');return false}
   if(t.kind!=='press'||!t.row.blockAdvance)continue;
   const a=person(t.source),src=a&&token(a)?.center;
   if(!src)continue;
   const dx=center.x-src.x,dy=center.y-src.y;
   if(Math.hypot(dx+(delta.x??doc.x)-doc.x,dy+(delta.y??doc.y)-doc.y)<Math.hypot(dx,dy)-0.01){
    warn('Pressionar o Oponente impede o avanço nesta rodada.');return false;
   }
  }
 });
}
