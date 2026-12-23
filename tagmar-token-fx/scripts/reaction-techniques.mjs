import {techniqueKind} from './technique-identity.mjs';
import {isReading} from './reading-profiles.mjs';
import {prepareReading,renderReading} from './reading-techniques.mjs';
import {isEnergy} from './energy-profiles.mjs';
import {prepareEnergy,renderEnergy} from './energy-techniques.mjs';
import {isEnvironment} from './environment-profiles.mjs';
import {prepareEnvironment,renderEnvironment} from './environment-techniques.mjs';
import {isStance} from './stance-profiles.mjs';
import {prepareStance,renderStances,concentrationText,reversalAllowed,chooseReversal} from './stance-techniques.mjs';
import {isMovement} from './movement-profiles.mjs';
import {prepareMovement,renderMovement,opportunityMode} from './movement-techniques.mjs';
import {isPosition} from './position-profiles.mjs';
import {reactionRows} from './reaction-profiles.mjs';
import {preparePosition,canProtect,intervene,duelPressure} from './position-techniques.mjs';
export {remote};
import {prepareDefense,isDefense} from './personal-defense.mjs';
import {dropOnDodge} from './strike-effects.mjs';
export {active,state,armed,cbt,ask,select,check,esc,note,tier,weapons,members,token};
import {MODULE_ID as ns} from './core.mjs';
import {validReaction,beats,ripostePercent,points} from './reaction-profiles.mjs';
import {unavailable} from './strike-effects.mjs';

const esc=v=>foundry.utils.escapeHTML(String(v??''));
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const state=e=>e?.flags?.[ns]?.combatReaction;
const cbt=()=>game.combat?.started?game.combat:null;
const members=c=>[...new Set(c?.combatants.map(b=>b.actor).filter(Boolean)??[])];
const token=(a,c=cbt())=>c?.combatants.find(b=>b.actor?.uuid===a.uuid)?.token?.object??a.getActiveTokens()[0];
const active=(a,c=cbt())=>c?a.effects.filter(e=>{
 const t=state(e);
 return t?.combat===c.id&&(t.persistent||t.round===c.round)&&!e.disabled&&!e.isSuppressed;
}):[];
const names={dodge:'Desviar',counter:'Contra-ataque',watch:'Expectativa',inhibit:'Inibir Ataques',guard:'Guardar Posição',riposte:'Ripostar'};
const weapons=a=>a.items.filter(w=>w.type==='Combate'&&w.system.tipo!=='MAG'&&!w.flags?.tagmarSync?.healTarget&&!w.flags?.tagmarSync?.healingMode&&!w.flags?.[ns]?.conjuredWeapon&&!unavailable(w));
const note=(actor,text)=>ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),content:'<p>'+esc(text)+'</p>'});
const select=(k,label,list)=>'<label>'+label+'<select name="'+k+'">'+list.map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join('')+'</select></label>';
const number=(k,label,n)=>'<label>'+label+'<input name="'+k+'" type="number" min="0" max="5000" step="1" value="'+Number(n||0)+'" required></label>';
const check=(k,label,on)=>'<label style="display:flex;align-items:center;gap:6px"><input type="checkbox" name="'+k+'" '+(on?'checked':'')+'>'+label+'</label>';
function read(_e,_b,app){
 const inputs=[...app.element.querySelectorAll('.tg-reaction [name]')];
 if(inputs.some(n=>!n.checkValidity())){
  ui.notifications.warn('Valor inválido. A reação foi cancelada.');
  return null;
 }
 return Object.fromEntries(inputs.map(n=>[n.name,n.type==='checkbox'?n.checked:n.type==='number'?n.valueAsNumber:n.value]));
}
async function ask(title,html,label,cancel='Cancelar'){
 const result=await foundry.applications.api.DialogV2.wait({
  window:{title},position:{width:435},rejectClose:false,
  content:'<div class="tg-chain tg-reaction" style="display:grid;gap:10px;max-height:calc(100dvh - 185px);overflow:auto;padding:4px">'+html+'</div>',
  render:(_e,app)=>{for(const el of app.element.querySelectorAll('.tg-reaction select,.tg-reaction input[type=number]'))el.style.width='100%'},
  buttons:[{action:'react',label,callback:read},{action:'pass',label:cancel,default:true,callback:()=>false}]
 });
 return result&&typeof result==='object'?result:null;
}
const entry=(name,value)=>[{name,degree:false,value}];
const bonus=t=>t.row.column+(t.row.addFA?t.fa:0);
const same=(a,b)=>a?.uuid===b?.uuid;
const eligible=(t,other)=>!t.enemy||t.enemy===other?.uuid;
const armed=(a,t)=>a.items.get(t.item)?.flags?.[ns]?.rangedTechnique?.enabled!==false&&a.items.has(t.item);
const available=(a,t)=>armed(a,t)&&!t.stopped&&(!t.row.uses||t.used<t.row.uses);
const fields=(t,patch)=>Object.fromEntries(Object.entries(patch).map(([k,v])=>['flags.'+ns+'.combatReaction.'+k,v]));
async function spend(e,patch={}){
 const t=state(e),used=t.used+1;
 await e.update({...fields(t,{used,...patch}),name:names[t.kind]+(patch.stopped?' · Ataques inibidos':used===t.row.uses?' · Usado':' · '+used+' uso(s)')});
}
export async function prepareReaction(item,kind,row,fa){
 const actor=item.actor,c=cbt();
 if(!actor.isOwner||!validReaction(kind,row))return;
 const pressure=duelPressure(actor,kind);
 if(pressure.levels||pressure.penalty){
  const level=Number(item.system.nivel)-pressure.levels;
  const rows=item.flags?.[ns]?.rangedTechnique?.levels;
  row=(rows?.length?rows:reactionRows(kind)).filter(r=>r.level<=level).sort((x,y)=>y.level-x.level)[0];
  if(!row||!validReaction(kind,row))return ui.notifications.info('Duelar · sem faixa defensiva disponível neste nível.');
  fa-=pressure.penalty+pressure.levels;
  ui.notifications.info('Duelar · Defesa na faixa '+row.level+' · FA '+fa);
 }
 if(isReading(kind))return prepareReading(item,kind,row,fa);
 if(isEnergy(kind))return prepareEnergy(item,kind,row,fa);
 if(isEnvironment(kind))return prepareEnvironment(item,kind,row,fa);
 if(isStance(kind))return prepareStance(item,kind,row,fa);
 if(isMovement(kind))return prepareMovement(item,kind,row,fa);
 if(isPosition(kind))return preparePosition(item,kind,row,fa);
 if(isDefense(kind))return prepareDefense(item,kind,row,fa);
 const list=weapons(actor),byName=list.map(w=>[w.id,w.name]);
 const marked=[...(game.user.targets??[])].filter(t=>t.actor&&!same(t.actor,actor));
 const others=members(c).filter(a=>!same(a,actor));
 const enemies=[...new Map([...marked.map(t=>t.actor),...others].map(a=>[a.uuid,a.name]))];
 const intro='<div><b>Nível '+row.level+' · FA '+fa+'</b>'+(row.note?'<p>'+esc(row.note)+'</p>':'')+'</div>';
 if(kind==='opportunity'){
  if(!list.length)return ui.notifications.warn('Adicione um ataque à ficha.');
  const opts=await ask(item.name,intro+select('weapon','Ataque',byName)+
   (marked.length?select('target','Adversário',marked.map(t=>[t.id,t.name])):'<small>Sem alvo marcado. Vale a defesa indicada na ficha.</small>')+
   check('direct','Alvo indefeso ou surpresa completa · direto na EF',row.direct)+
   '<small>Bônus de '+bonus({row,fa})+' coluna(s) só neste ataque.</small>','Atacar');
  if(!opts)return;
  const w=actor.items.get(opts.weapon),target=marked.find(t=>t.id===opts.target);
  if(!w||target&&canvas.tokens.get(target.id)!==target)return;
  if(target){
   const mode=await opportunityMode(actor,target.actor);
   if(!mode)return;
   if(mode==='plain')return w.rollCombate(1,[],{target,label:'Ataque comum',factor:1});
  }
  return w.rollCombate(1,entry(item.name,bonus({row,fa})),{target,label:item.name+(opts.direct?' · direto na EF':''),factor:1,rule:{directEF:opts.direct}});
 }
 if(!c||!members(c).includes(actor))return ui.notifications.info('Inicie o combate com este personagem para preparar a reação.');
 const prev=active(actor).find(e=>state(e).kind===kind);
 if(prev&&!available(actor,state(prev)))return ui.notifications.info('Esta reação já foi usada. Aguarde a próxima rodada.');
 const guard=kind==='guard',wild=['counter','riposte'].includes(kind);
 if(!guard&&!list.length)return ui.notifications.warn('Adicione uma arma ou ataque à ficha.');
 if(!wild&&!enemies.length)return ui.notifications.warn('Marque o adversário observado.');
 const slots=wild?[...enemies,['','Qualquer atacante']]:enemies;
 if(wild&&!marked.length)slots.unshift(slots.pop());
 const shield=[...list].sort((a,b)=>Number(/escudo/i.test(b.name))-Number(/escudo/i.test(a.name)));
 const round=c.round;
 const opts=await ask(item.name+' · Preparar',intro+select('enemy','Adversário',slots)+
  (guard?'<small>Use os ataques da ficha contra quem se aproximou. O bônus dura até o fim da rodada.</small>':select('weapon','Arma da resposta',byName))+
  (guard&&row.shield?select('shield','Ataque extra com escudo',[...shield.map(w=>[w.id,w.name]),['','Sem golpe extra']]):'')+
  (kind==='riposte'?select('mode','Defesa',[['dodge','Desviar · rolar a defesa'],['manual','Desviar · informar resultado'],['deflect','Defletir Ataque · confirmar defesa']]):'')+
  (kind==='watch'?'<small>Confirme o alcance na mesa. Para magia direta ou prolongada, avalie a Concentração.</small>':'')+
  (kind==='inhibit'?'<small>Inclui o contra-ataque. Se anular o golpe, inibe a sequência deste adversário.</small>':''),'Preparar');
 if(!opts||cbt()?.id!==c.id||round!==c.round||!actor.items.has(item.id))return;
 const t={kind,row,fa,item:item.id,combat:c.id,round,used:state(prev)?.used??0,...opts};
 if(prev)await prev.delete();
 const who=enemies.find(([id])=>id===t.enemy)?.[1];
 await actor.createEmbeddedDocuments('ActiveEffect',[{name:item.name+' · '+(who??'Preparado'),img:item.img,flags:{[ns]:{combatReaction:t}}}]);
 ui.notifications.info(item.name+' · Preparado para a rodada '+round+'.');
}
export function renderReactions(sheet,root){
 const tab=root.querySelector('.tab[data-tab="combate"]');
 if(!tab||tab.querySelector('[data-reactions]'))return;
 const box=document.createElement('div');box.dataset.reactions='';
 for(const e of active(sheet.actor)){
  const t=state(e),row=document.createElement('div'),label=document.createElement('span'),button=document.createElement('button');
  row.style.cssText='display:flex;align-items:center;gap:6px;margin:4px 0;border:1px solid #ae8161;border-radius:5px;padding:6px';
  label.textContent=e.name+(t.persistent?' · Até encerrar':' · Rodada '+t.round);label.style.flex='1';row.append(label);
  if(isPosition(t.kind)||isDefense(t.kind)||!t.used||t.stopped||t.kind==='guard'){
   button.type='button';button.textContent='Encerrar';button.style.width='auto';
   button.onclick=()=>e.delete();row.append(button);
  }
  box.append(row);
 }
 renderReading(sheet.actor,box);
 renderEnergy(sheet.actor,box);
 renderEnvironment(sheet.actor,box);
 renderStances(sheet.actor,box);
 renderMovement(sheet.actor,box);
 if(box.children.length)tab.prepend(box);
}
export function inhibited(a){
 return members(cbt()).some(b=>active(b).some(e=>state(e).stopped===a.uuid&&armed(b,state(e))));
}
export function guardFor(a,target){
 return active(a).find(e=>{
  const t=state(e);
  return t.kind==='guard'&&available(a,t)&&eligible(t,target?.actor)&&(!t.row.attacks||t.used<t.row.attacks);
 });
}
export async function finishGuard(a,target,e){
 if(!active(a).includes(e))return;
 const t=state(e),offer=t.used===0&&t.shield&&t.row.shield;
 await spend(e);
 if(!offer)return;
 const w=weapons(a).find(w=>w.id===t.shield);
 if(!w)return;
 if(await ask('Guardar Posição','Golpe extra com '+esc(w.name)+' contra '+esc(target.name)+'?','Atacar','Dispensar')&&active(a).includes(e)&&armed(a,t)){
  await w.rollCombate(2,entry('Guardar Posição',bonus(t)+t.row.shieldColumn),{target,label:'Guardar Posição · escudo',factor:1,shield:true});
 }
}
export const guardEntry=e=>entry('Guardar Posição',bonus(state(e)))[0];
function candidates(source,target,spell){
 const a=source.actor,c=cbt();
 if(!c||!members(c).includes(a))return [];
 return members(c).filter(b=>!same(a,b)).flatMap(b=>active(b).filter(e=>{
  const t=state(e);
  if(isPosition(t.kind))return false;
  if(isDefense(t.kind)&&t.kind!=='dodge')return false;
  if(t.kind==='guard'||!eligible(t,a)||!available(b,t))return false;
  if(spell)return t.kind==='watch'&&t.row.spells;
  return same(target?.actor,b)||t.kind==='watch'&&t.row.allies;
 }));
}
async function tier(a,label,column){
 const col=Math.max(-7,Math.trunc(column)),index=col<=20?col:(col-1)%20+1;
 const roll=await new Roll('1d20').evaluate();
 const color=game.tagmar.tabela_resol.find(t=>t[0]===index)[roll.total];
 const rank=['branco','amarelo','laranja','vermelho','azul','roxo','cinza'].indexOf(color);
 const percent=rank>0?rank*25+50*((col-index)/20):0;
 await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:esc(label)+' · Coluna '+col+' · '+esc(color)+' · '+percent+'%'});
 return {percent,color};
}
async function riposte(e,w,attack,answer){
 const a=e.parent,t=state(e),r=t.row;
 const incoming=answer.percent??attack.percent;
 const dodge=a.items.find(i=>techniqueKind(i)==='dodge'&&i.system.nivel>0);
 const deflect=t.mode==='deflect';
 const result=t.mode==='manual'?{percent:answer.defense,color:answer.gray?'cinza':''}:
  deflect?await tier(a,'Ripostar',t.fa+r.column):await tier(a,'Desviar',Number(dodge?.system.fa??t.fa)+r.dodge);
 if(!deflect&&attack.critical&&result.color!=='cinza')return {cancel:false};
 const success=deflect||result.percent>=incoming;
 const percent=ripostePercent(r,result.percent,incoming);
 const dmg=points(w,percent),speaker=ChatMessage.getSpeaker({actor:a});
 const button=dmg?w._chatActionButtons(dmg,false).button:'';
 const detail=!deflect&&result.color==='cinza'&&!attack.critical?' · Desarme o adversário.':'';
 await ChatMessage.create({speaker,content:'<p><b>Ripostar</b> · '+result.percent+'% contra '+incoming+'% · '+percent+'% de resposta · Dano '+dmg+detail+'</p>'+button});
 return {cancel:success,remaining:success?0:incoming-result.percent};
}
const busy=new Set();
const now=()=>game.time?.serverTime??Date.now();
async function respond(e,source,attack,expires=Infinity){
 const t=state(e),a=e.parent,r=t.row,spell=attack.spell;
 const current=()=>now()<expires&&active(a).includes(e)&&available(a,state(e));
 if(busy.has(e.uuid)||!current())return;
 const w=weapons(a).find(i=>i.id===t.weapon);
 if(!w&&t.kind!=='dodge')return;
 busy.add(e.uuid);
 try{
  let extra='';
  if(t.kind==='dodge'){
   extra='<p>Role Desviar na coluna '+(t.fa+r.adjust)+'.</p>';
  }else if(t.kind==='riposte'){
   if(attack.critical)extra+=number('percent','Percentual do crítico confirmado em mesa',100);
   if(t.mode==='manual')extra+=number('defense','Resultado de Desviar (%)',attack.percent)+check('gray','Desvio crítico',false);
   if(t.mode==='deflect')extra+='<p>Confirme apenas se Defletir Ataque teve sucesso.</p>';
  }else if(spell)extra+=select('spell','Interrupção',spell==='concentrate'?
   [['concentrate','Direta ou prolongada · Concentração'],['compare','Indireta · comparar dano']]:
   [['compare','Indireta · comparar dano'],['concentrate','Direta ou prolongada · Concentração']]);
  if((spell||attack.critical)&&t.kind!=='riposte'&&t.kind!=='dodge')extra+=number('damage','Dano da ação para comparação',attack.damage);
  const answer=await ask(names[t.kind]+' · '+a.name,
   '<b>'+esc(source.actor.name)+' · '+esc(source.name)+'</b><p>'+esc(attack.color)+' · '+attack.percent+'% · '+attack.damage+' de dano</p>'+extra+
   '<small>'+(w?'Responder com '+esc(w.name)+'. ':'')+esc(r.note)+'</small>',t.mode==='deflect'?'Defleti · Ripostar':'Reagir','Passar');
  if(!answer||!current()||w&&!a.items.has(w.id))return;
  if(t.kind==='dodge'){
   await spend(e);
   const roll=await tier(a,'Desviar',t.fa+r.adjust),gray=roll.color==='cinza';
   if(attack.critical)return {cancel:gray&&r.critical};
   const remaining=Math.max(0,attack.percent-roll.percent);
   return {cancel:remaining===0||gray,remaining,disarm:gray&&r.disarm};
  }
  if(t.kind==='riposte'){await spend(e);return riposte(e,w,attack,answer)}
  const ctx={target:token(source.actor),label:names[t.kind]+' · resposta',factor:1,reply:true};
  const result=await w.rollCombate(1,entry(names[t.kind],r.column),ctx);
  if(!result||!ctx.outcome||!current())return;
  let reply=ctx.outcome.damage;
  if(ctx.outcome.critical){
   const n=await ask(names[t.kind],number('damage','Dano do crítico da resposta',w.system.dano.d100),'Confirmar');
   reply=n?.damage??0;
  }
  if(!current())return;
  let cancel=beats(r,reply,answer.damage??attack.damage);
  if(answer.spell==='concentrate'){
   const focus=source.actor.items.find(i=>techniqueKind(i)==='concentrate');
   cancel=!!await ask('Expectativa · Concentração','<p>Concentração '+Number(focus?.system.nivel??0)+' · '+esc(concentrationText(source.actor))+' Resposta de '+reply+' pontos. Confira o dano recebido e a decisão da mesa.</p>','Interromper','Continuar evocação');
  }
  const stop=cancel&&t.kind==='inhibit'&&r.stopRest&&(!r.firstOnly||attack.shot<=1);
  if(!current())return;
  await spend(e,stop?{stopped:source.actor.uuid}:{});
  await note(a,names[t.kind]+' · '+(stop?'Golpe anulado e ataques seguintes inibidos nesta rodada.':cancel?'Ação interrompida.':'A ação original continua.'));
  return {cancel};
 }finally{busy.delete(e.uuid)}
}
 
// O dono da reação decide. Quando não está conectado, o mestre pode responder.
const pending=new Map();
async function remote(user,e,source,target,attack){
 const id=foundry.utils.randomID(),combat=cbt();
 let finish;
 const result=new Promise(resolve=>finish=resolve);
 pending.set(id,{user:user.id,finish});
 const expires=now()+90000;
 const timeout=setTimeout(()=>finish(null),90000);
 try{
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:source.actor}),whisper:[user.id,game.user.id],
   content:'<p>Aguardando reação · '+esc(e.parent.name)+'</p>',
   flags:{[ns]:{reactionAsk:{id,expires,to:user.id,combat:combat.id,round:combat.round,effect:e.id,actor:e.parent.uuid,source:source.actor.uuid,item:source.id,target:target?.actor?.uuid,attack}}}});
  return await result;
 }finally{clearTimeout(timeout);pending.delete(id)}
}
async function onRequest(msg){
 const data=msg.flags?.[ns],reply=data?.reactionReply,q=data?.reactionAsk;
 if(reply){
  const p=pending.get(reply.id);
  if(p&&p.user===msg.author?.id)p.finish(reply.result);
 }
 if(!q||q.to!==game.user.id||q.combat!==cbt()?.id||q.round!==cbt()?.round||!msg.author)return;
 const all=members(cbt()),actor=all.find(a=>a.uuid===q.actor),a=all.find(x=>x.uuid===q.source);
 const source=a?.items.get(q.item),target=all.find(x=>x.uuid===q.target),e=actor?.effects.get(q.effect);
 if(!actor?.isOwner||!source||!a.testUserPermission(msg.author,'OWNER')||!e||!q.attack)return;
 if(q.attack.reversal?!reversalAllowed(e,target):q.attack.protect?!canProtect(e,source,{actor:target}):!candidates(source,{actor:target},q.attack.spell).includes(e))return;
 let result;
 try{result=q.attack.reversal?await chooseReversal(e,source):q.attack.protect?await intervene(e,source,{actor:target},q.expires):await respond(e,source,q.attack,q.expires)}
 finally{
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper:[msg.author.id,game.user.id],
   content:result?.cancel?'Ação interrompida.':'Ação liberada.',flags:{[ns]:{reactionReply:{id:q.id,result:result??null}}}});
 }
}
async function intercept(source,target,attack){
 for(const e of candidates(source,target,attack.spell)){
  if(attack.omit&&e.id===attack.omit)continue;
  const owner=game.users.find(u=>u.active&&!u.isGM&&e.parent.testUserPermission(u,'OWNER'))??(e.parent.isOwner?game.user:game.users.activeGM);
  const result=owner&&owner.id!==game.user.id?await remote(owner,e,source,target,attack):
   e.parent.isOwner?await respond(e,source,attack):null;
  if(result?.cancel===true){
   if(result.disarm&&state(e).kind==='dodge'&&state(e).row.disarm&&source.isOwner&&source.type==='Combate')await dropOnDodge(source);
   return {cancel:true};
  }
  if(Number.isFinite(result?.remaining)&&result.remaining>=0&&result.remaining<attack.percent)return {remaining:result.remaining};
 }
 return {};
}
export async function reactToWeapon(w,target,shot,combo,damage,percent,color,omit){
 const critical=color==='cinza';
 if(combo)combo.outcome={damage,percent,critical};
 if(combo?.reply||color==='verde'||!cbt())return;
 const result=await intercept(w,target,{damage,percent,critical,color,shot,omit});
 if(result.cancel)return {cancel:true};
 if(result.remaining!=null)return {damage:Math.min(damage,points(w,result.remaining)),remaining:result.remaining};
}
export async function reactToSpell(item,c){
 if(!cbt()||item.type!=='Magia'||c.healing||!candidates(item,null,true).length)return false;
 const compare=c.resolution==='attack'||c.spellAttack||c.fireballLevel;
 const result=await intercept(item,null,{spell:compare?'compare':'concentrate',damage:Number(c.damage)||0,percent:0,color:'Magia',shot:1});
 return !!result.cancel;
}
function dismiss(c,actors,end){
 if(game.users.activeGM&&game.users.activeGM.id!==game.user.id)return;
 for(const a of actors){
  if(!a?.isOwner)continue;
  const ids=a.effects.filter(e=>state(e)?.combat===c.id&&(end||!state(e).persistent&&state(e).round!==c.round)).map(e=>e.id);
  if(ids.length)a.deleteEmbeddedDocuments('ActiveEffect',ids).catch(err=>console.warn('Tagmar · Encerrar reações',err));
 }
}
if(globalThis.Hooks?.on){
 Hooks.on('createChatMessage',onRequest);
 Hooks.on('updateCombat',(c,d)=>{if('round' in d)dismiss(c,members(c),false)});
 Hooks.on('deleteCombat',c=>dismiss(c,members(c),true));
 Hooks.on('deleteCombatant',b=>{if(b.parent)dismiss(b.parent,[b.actor],true)});
}

