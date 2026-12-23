import {announce} from './technique-summary.mjs';
import {MODULE_ID as ns} from './core.mjs';
import {cbt,ask,select,check,esc,note,tier,members} from './reaction-techniques.mjs';
import {colors} from './strike-profiles.mjs';
import {conditions,ranks,training} from './environment-profiles.mjs';

const flag=e=>e?.flags?.[ns]?.environment;
const mounted=k=>k==='mounted'||k==='centaur';
function current(a,c=cbt()){
 return c&&a?.effects?a.effects.filter(e=>{
  const t=flag(e);
  return t?.combat===c.id&&!e.disabled&&!e.isSuppressed&&(!t.end||t.end>c.round);
 }):[];
}
function linked(a,c=cbt()){
 if(!a||!c?.combatants)return [];
 return members(c).flatMap(owner=>current(owner,c).filter(e=>flag(e).mount===a.uuid));
}
const find=(a,k)=>current(a).find(e=>flag(e).kind===k);
const centaur=a=>flag(linked(a).find(e=>flag(e).kind==='centaur'))?.row;
export function environmentBlocked(a){
 return current(a).some(e=>flag(e).failed);
}
export function environmentFor(a,b,sources,manual){
 const r=centaur(a);
 let column=r?.mountCol??0;
 if(column)sources?.push({name:'Centaurizar',value:column});
 for(const e of current(a)){
  const t=flag(e);
  const before=column;
  if(conditions[t.kind]&&!t.failed)column+=t.row.envCol;
  if(t.kind==='blindFight'&&(!t.enemy||t.enemy===b?.uuid)){
   const reduction=training(t.row,t.fa);
   const existing=Math.max(0,-Number(manual??a.system.inf_ataque?.bonus??0));
   column+=t.applied?Math.min(t.penalty,reduction,existing):-Math.max(0,t.penalty-reduction);
  }
  if(column!==before)sources?.push({name:e.name,value:column-before});
 }
 return {column,flat:r?.mountDamage??0};
}
export function mountWard(a,item,c){
 return !!centaur(a)?.mountWard&&(!!c.terror||/^(medo|covardia|terror|canção do medo|rugido aterrorizante|intimidar|intimidação)(?: \((E|CR)\))?$/i.test(item?.name?.trim()));
}
export async function rideSkill(item){
 if(!/^montar animais$/i.test(item.name.trim()))return false;
 const limit=flag(find(item.actor,'centaur'))?.row.rideLimit;
 if(!limit)return false;
 const answer=await ask('Montar Animais',select('rank','Para se manter na montaria',[[0,'Outro teste · rolar normalmente'],...ranks.slice(1).map((s,i)=>[i+1,s])])+'<p>Centaurizar · sucesso automático até '+ranks[limit]+'.</p>','Continuar');
 if(!answer)return true;
 if(!Number(answer.rank)||Number(answer.rank)>limit)return false;
 await note(item.actor,'Centaurizar · Montar Animais · '+ranks[answer.rank]+' · sucesso automático ao se manter na montaria.');
 return true;
}
function options(a,c){
 const marked=Array.from(game.user.targets??[],t=>t.actor);
 return members(c).filter(b=>b!==a).sort((b,d)=>Number(marked.includes(d))-Number(marked.includes(b))).map(b=>[b.uuid,b.name]);
}
function conflict(a,k,mount,c){
 return !!find(a,k)||mounted(k)&&(
  linked(a,c).length>0||current(a,c).some(e=>flag(e).mount&&flag(e).mount!==mount.uuid)||
  current(mount,c).some(e=>flag(e).mount)||linked(mount,c).some(e=>e.parent.uuid!==a.uuid));
}
export async function prepareEnvironment(item,kind,row,fa){
 const a=item.actor,c=cbt();
 if(!c||!members(c).includes(a))return ui.notifications.warn('Entre no combate para usar a técnica.');
 if(find(a,kind))return ui.notifications.info('Técnica já ativa. Encerre na aba Efeitos para trocar.');
 const start=c.round,list=options(a,c),t={combat:c.id,start,kind,row,fa};
 let html='<b>Nível '+(Number(item.system.nivel)||0)+' · FA '+fa+'</b>'+(row.note?'<p>'+esc(row.note)+'</p>':'');
 let turns=row.envTurns,name=item.name;
 if(mounted(kind)){
  if(!list.length)return ui.notifications.warn('Inclua a montaria no combate.');
  html+=select('mount','Montaria',list);
  html+=kind==='mounted'?'<p>'+row.poolEH+' EH compartilhada · '+[row.protectRider?'cavaleiro':'',row.protectMount?'montaria':''].filter(Boolean).join(' e ')+'</p>':
   '<p>Montaria · '+row.mountEH+' EH · Colunas '+row.mountCol+' · Dano '+row.mountDamage+(row.mountWard?' · Imune a medo':'')+'</p>';
 }else if(kind==='blindFight'){
  const fields=[['partial','Escuridão parcial'],['dark','Escuridão total'],['invisible','Inimigo invisível']];
  html+=select('situation','Situação',fields.map(([k,label])=>[k,label+' · −'+row[k]]))+
   select('enemy','Aplicar contra',[['','Todos os adversários'],...list])+
   '<label>Outra penalidade (opcional, sem sinal)<input type="number" name="amount" min="0" max="100" step="1"></label>'+
   check('applied','Já descontei no bônus de ataque da ficha',false)+
   '<small>Reduz até '+training(row,fa)+' colunas. Se a magia já calcula a penalidade de cegueira, ela já considera esta técnica.</small>';
 }else{
  const keys=['low','mid','high'];
  t.testCol=Number(item.system.nivel)>0?fa+row.testAdjust:row.untrainedCol;
  html+=select('condition','Condições',[['normal','Normal · sem teste'],...conditions[kind].map((s,i)=>[keys[i],s+' · '+ranks[row[keys[i]]]])])+
   check('skip','Dispensar o teste',row.improvedEnv)+'<small>Coluna '+t.testCol+' · Em caso de falha, '+row.failureRounds+' rodada(s) sem atacar, incluindo a atual.</small>';
 }
 const o=await ask(name,html,'Ativar');
 if(!o||cbt()!==c||start!==c.round||!members(c).includes(a))return;
 const mount=members(c).find(m=>m.uuid===o.mount);
 if(mounted(kind)&&(!mount||mount===a))return ui.notifications.warn('Escolha uma montaria em combate.');
 if(conflict(a,kind,mount,c))return ui.notifications.warn('Confira o vínculo em Efeitos. Desmonte antes de trocar a montaria.');
 if(mounted(kind)){
  t.mount=mount.uuid;t.eh=row.poolEH??row.mountEH;
  name+=' · '+mount.name;
 }else if(kind==='blindFight'){
  t.enemy=o.enemy;t.penalty=Number.isFinite(o.amount)?o.amount:row[o.situation];t.applied=o.applied;
  name+=' · Redução de até '+Math.min(t.penalty,training(row,fa))+' de '+t.penalty;
 }else{
  const rank=o.skip||o.condition==='normal'?0:row[o.condition];
  if(rank){
   const roll=await tier(a,name+' · '+ranks[rank],t.testCol);
   t.failed=colors.indexOf(roll.color)<rank+1;
   if(t.failed)turns=row.failureRounds;
  }
  name+=t.failed?' · Sem ataque':' · Ataque livre';
  if(t.failed&&!turns)return note(a,item.name+' · Falha sem impedimento de ataque.');
 }
 if(c!==cbt()||c.round!==start||conflict(a,kind,mount,c))return;
 t.end=turns?start+turns:null;
 await a.createEmbeddedDocuments('ActiveEffect',[{name,img:item.img,flags:{[ns]:{environment:t}}}]);
 await announce(item,name+(t.mount?' · '+t.eh+' EH extra':''),t.end?'Até o início da rodada '+t.end:'Até encerrar ou terminar o combate.',t);
}

function reserves(a){
 const own=current(a).filter(e=>flag(e).kind==='mounted'&&flag(e).row.protectRider);
 const others=linked(a);
 return [...others.filter(e=>flag(e).kind==='centaur'),...others.filter(e=>flag(e).row.protectMount),...own].filter(e=>flag(e).eh>0);
}
let queue=Promise.resolve();
export function mountDamage(a,damage){
 const run=async()=>{
  const pools=reserves(a);
  if(pools.some(e=>!e.parent.isOwner)){
   const msg='O mestre ou o dono das duas fichas precisa aplicar o dano para descontar a EH de montaria.';
   ui.notifications.warn(msg);
   throw Error(msg);
  }
  let left=damage;
  for(const e of pools){
   const t=flag(e),used=Math.min(left,t.eh);
   await e.update({['flags.'+ns+'.environment.eh']:t.eh-used});
   left-=used;
   if(!left)break;
  }
  if(left<damage)ui.notifications.info(esc(a.name)+' · EH extra absorveu '+(damage-left)+' ponto(s).');
  return left;
 };
 const result=queue.then(run);
 queue=result.catch(()=>{});
 return result;
}
export function renderEnvironment(a,box){
 if(!a.isOwner)return;
 for(const e of [...current(a),...linked(a)]){
  const t=flag(e),line=document.createElement('div');
  line.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:4px 0;padding:6px;border:1px solid #ae8161;border-radius:5px';
  line.textContent=e.name+(t.mount?' · '+(t.kind==='mounted'?'Reserva conjunta':'Montaria')+' '+t.eh+'/'+(t.row.poolEH??t.row.mountEH)+' EH':'')+(t.end?' · até a rodada '+t.end:'');
  if(e.parent.isOwner){
   const btn=document.createElement('button');btn.type='button';btn.style.width='auto';btn.textContent='Encerrar';
   btn.onclick=()=>e.delete();line.append(btn);
   if(t.mount&&t.kind==='mounted'){
    const off=document.createElement('button');off.type='button';off.style.width='auto';off.textContent='Desmontar';
    off.onclick=()=>e.parent.deleteEmbeddedDocuments('ActiveEffect',current(e.parent).filter(i=>flag(i).mount===t.mount).map(i=>i.id));line.append(off);
   }
  }
  box.append(line);
 }
}
async function clean(c,all=false,removed){
 if(!c||game.user.id!==game.users.activeGM?.id)return;
 for(const a of new Set([...members(c),removed].filter(Boolean))){
  const ids=a.effects.filter(e=>{
   const t=flag(e);
   return t?.combat===c.id&&(all||removed&&(removed===a||t.mount===removed.uuid)||t.end&&c.round>=t.end);
  }).map(e=>e.id);
  if(ids.length)await a.deleteEmbeddedDocuments('ActiveEffect',ids);
 }
}
if(globalThis.Hooks?.on){
 Hooks.on('updateCombat',(c,d)=>{if('round' in d)return clean(c)});
 Hooks.on('deleteCombat',c=>clean(c,true));
 Hooks.on('deleteCombatant',b=>clean(b.parent,false,b.actor));
 for(const hook of ['createActiveEffect','updateActiveEffect','deleteActiveEffect'])Hooks.on(hook,e=>{
  const id=flag(e)?.mount;
  if(id){const m=members(cbt()).find(a=>a.uuid===id);if(m?.sheet?.rendered)m.sheet.render(false)}
 });
}
