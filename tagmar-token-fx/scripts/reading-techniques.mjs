import {announce} from './technique-summary.mjs';
import {techniqueKind} from './technique-identity.mjs';
import {MODULE_ID as ns} from './core.mjs';
import {cbt,ask,note,select,check,esc,members,token,tier} from './reaction-techniques.mjs';
import {pointBonus,trickResult} from './reading-profiles.mjs';
import {validReaction} from './reaction-profiles.mjs';
import {colors} from './strike-profiles.mjs';

const flag=e=>e?.flags?.[ns]?.combatReading;
const gm=()=>game.users.activeGM?.id===game.user.id;
const current=(a,c=game.combat)=>!a?.effects||!c?[]:a.effects.filter(e=>{
 const t=flag(e);
 return t?.combat===c.id&&!e.disabled&&!e.isSuppressed&&(!t.end||c.round<t.end);
});
const find=(a,k,id,c=game.combat)=>current(a,c).find(e=>flag(e).kind===k&&(!id||flag(e).targets.includes(id)));
const rowFor=(a,k,b)=>b&&flag(find(a,k,b.uuid));
const only=(e,k,v)=>e.update({['flags.'+ns+'.combatReading.'+k]:v});
const participant=(c,id)=>members(c).find(m=>m.uuid===id);
const otherNames=(c,ids)=>ids.map(id=>participant(c,id)?.name).filter(Boolean).join(', ');
const available=(c,a)=>game.combat===c&&members(c).includes(a);
const num=(id,label,value,min=-30,max=200)=>'<label>'+label+'<input type="number" name="'+id+'" value="'+value+'" min="'+min+'" max="'+max+'" step="1" required style="width:100%"></label>';
const warning=msg=>ui.notifications.warn(msg);
const markIds=()=>Array.from(game.user.targets??[],t=>t.actor?.uuid);
const title=(t,c)=>otherNames(c,t.targets.length?t.targets:t.tested??t.noticed??[])||'Sem alvos';
function opponents(a,c){
 const marked=markIds();
 return members(c).filter(m=>m!==a&&(!token(m,c)?.document?.hidden||game.user.isGM||m.isOwner))
  .sort((b,d)=>Number(marked.includes(d.uuid))-Number(marked.includes(b.uuid)));
}
async function pick(name,all,max,html='',single=false,initial=markIds(),prefix='t',auto=false,optional=false){
 if(!all.length&&max&&!optional)return warning('Inclua os participantes no combate.');
 const list=all.map((a,i)=>[String(i),a.name]);
 if(single)html+=select(prefix,'Adversário',list);
 else if(max){
  const chosen=all.filter(a=>initial.includes(a.uuid)).slice(0,max);
  html+='<fieldset><legend>Escolha até '+Math.min(max,all.length)+'</legend>'+all.map((a,i)=>check(prefix+i,esc(a.name),auto?i<max:chosen.includes(a))).join('')+'</fieldset>';
 }
 const o=await ask(name,html,'Confirmar');
 if(!o)return;
 const targets=single?[all[Number(o[prefix])]]:all.filter((a,i)=>o[prefix+i]);
 if(targets.length>max||!targets.length&&max&&!optional)return warning('Confira a quantidade de participantes.');
 return {o,targets};
}
const names={taunt:'Provocar',intimidate:'Intimidar',commandVoice:'Voz de Comando',confuse:'Confundir Oponentes',battleRead:'Leitura da Batalha',weakPoint:'Explorar Ponto Fraco',weakness:'Explorar Fraqueza'};
async function save(a,t,img,replace=false){
 const c=game.combat;
 if(!c||c.id!==t.combat||t.start!==c.round||!available(c,a))return;
 const previous=replace?find(a,t.kind):null;
 const name=names[t.kind]+' · '+title(t,c);
 if(previous)await previous.delete();
 const [e]=await a.createEmbeddedDocuments('ActiveEffect',[{name,img,flags:{[ns]:{combatReading:t}}}]);
 if(e)await announce({actor:a,name:names[t.kind]},title(t,c)+(t.info?' · '+t.info:''),t.end?'Até o início da rodada '+t.end:'Até o fim do combate.',t);
 return e;
}
function applies(t,id,c){
 return t.targets.includes(id)&&(!t.begin||t.begin<=c.round)&&(!t.until||t.until>c.round);
}
let queue=Promise.resolve();
const initKey='flags.'+ns+'.readingInit';
function refreshOrder(c,end=false,removed){
 if(!c||!gm())return;
 const run=async()=>{
  const actors=members(c).filter(m=>m!==removed);
  const effects=end?[]:actors.flatMap(a=>current(a,c));
  const plans=c.combatants.filter(b=>b.actor).map(b=>{
   const old=b.flags?.[ns]?.readingInit;
   const base=old&&b.initiative===old.value?old.base:b.initiative;
   let delta=0,after;
   for(const e of effects){
    const t=flag(e);
    if(!applies(t,b.actor.uuid,c)||b.actor===removed)continue;
    if(t.kind==='commandVoice')delta+=t.row.groupInit;
    if(t.kind==='intimidate')delta+=t.row.fearInit;
    if(t.mode==='late')after=e.parent;
   }
   return {b,old,base,after,value:base==null?null:base+delta};
  });
  const updates=[];
  for(const p of plans){
   const {b,base,old,after}=p;
   let value=p.value;
   const leader=after&&plans.find(x=>x.b.actor===after);
   if(leader?.value!=null&&value!=null)value=Math.min(value,leader.value-1);
   if(value===base&&old)updates.push({_id:b.id,initiative:base,['flags.'+ns+'.-=readingInit']:null});
   else if(value!==base&&(b.initiative!==value||old?.base!==base))updates.push({_id:b.id,initiative:value,[initKey]:{value,base}});
  }
  if(updates.length&&game.combats.has(c.id))await c.updateEmbeddedDocuments('Combatant',updates,{tagmarReading:true});
 };
 queue=queue.then(run).catch(err=>console.error('Tagmar | Iniciativa das técnicas',err));return queue;
}
const moraleQuery=ns+'.readingMorale';
const pending=new Set();
async function morale({actor,item,ids,combat,round},{user}={}){
 const c=cbt();
 if(!c||combat!==c.id||round!==c.round||!gm())return;
 const a=participant(c,actor),doc=a?.items.get(item);
 if(!doc||!a.testUserPermission(user??game.user,'OWNER')||pending.has(actor))return;
 pending.add(actor);
 try{
  const kind=game.modules.get(ns).api.rangedTechniques.chainKind(doc);
  if(!['intimidate','taunt'].includes(kind))return;
  const {activeSequence}=await import('./attack-sequences.mjs');
  const row=activeSequence(doc,kind);
  if(!row||!validReaction(kind,row))return;
  const fear=kind==='intimidate',fa=Number(doc.system.fa)||0;
  const all=[...new Set(ids)].map(id=>participant(c,id)).filter(x=>x&&x!==a);
  if(!all.length||!fear&&all.length>row.tauntTargets)return;
  const {resistPosture}=await import('./ataque-direcionado.mjs');
  const {rageWard}=await import('./stance-techniques.mjs');
  const failed=[],tested=[];
  for(const b of all){
   if(fear&&current(a,c).some(e=>flag(e).kind===kind&&flag(e).tested.includes(b.uuid)))continue;
   if(fear&&rageWard(b,doc,{})){
    await note(b,'Fúria · protegido contra Intimidar.');
    continue;
   }
   const {success}=await resistPosture(b,Math.max(1,fa+row.moraleAdjust),[]);
   tested.push(b.uuid);
   if(!success)failed.push(b);
  }
  if(!tested.length||!available(c,a)||c.round!==round)return;
  const t={kind,combat,start:round,row,targets:failed.map(b=>b.uuid),tested};
  if(fear){
   const amount=Math.max(0,(row.loseFA?fa:0)+row.loseAdjust);
   t.until=row.readTurns?round+row.readTurns:null;
   t.info=failed.length?'Perda de até '+amount+' EH · Iniciativa '+row.fearInit:'Todos resistiram';
   if(!await save(a,t,doc.img))return;
   for(const b of failed){
    const k=b.type==='NPC'?'eh_npc':'eh',eh=b.system[k]?.value;
    if(amount&&eh>0)await b.update({['system.'+k+'.value']:Math.max(0,eh-amount)});
   }
   return {done:true};
  }
  return {targets:t.targets};
 }finally{pending.delete(actor)}
}
async function trick(a,c,t,fa,all,item){
 const r=t.row;
 const aware=current(a,c).flatMap(e=>flag(e).noticed??[]);
 const choices=all.filter(b=>!aware.includes(b.uuid));
 if(!choices.length)return warning(all.length?'Os adversários já perceberam o truque.':'Inclua adversários no combate.');
 const result=await tier(a,item.name,fa+r.trickCol);
 const {color,mode,amount,notice}=trickResult(r,result.color);
 const intro='<b>'+esc(result.color)+' → '+esc(color)+'</b>';
 const actions={backfire:'Atacar o trapaceiro',none:'Truque percebido',late:'Agir após o trapaceiro na próxima rodada',mislead:'Atacar um aliado na próxima ação',flee:'Rendição ou fuga'};
 let noticed=[];
 if(notice){
  const origin=token(a,c)?.center;
  const dist=m=>{const p=token(m,c)?.center;return p&&origin?Math.hypot(p.x-origin.x,p.y-origin.y):Infinity};
  const seen=await pick(item.name,[...all].sort((x,y)=>dist(x)-dist(y)),notice,intro+'<p>Perceberam o truque</p>',false,[],'see',true);
  if(!seen)return;
  noticed=seen.targets.map(b=>b.uuid);
 }
 const extra=mode==='flee'?select('decision','Decisão do mestre',[['flee','Fugir'],['yield','Render-se']]):'';
 const chosen=amount?await pick(item.name,choices,amount,intro+'<p>'+actions[mode]+'</p>'+extra,false,markIds(),'t',true):{targets:[],o:{}};
 if(!chosen)return;
 const info=(mode==='flee'?(chosen.o.decision==='yield'?'Render-se':'Fugir'):actions[mode])+(noticed.length?' · Perceberam o truque: '+otherNames(c,noticed):'');
 const begin=t.start+(mode==='late'?1:0);
 return save(a,{...t,mode,info,noticed,targets:chosen.targets.map(m=>m.uuid),begin,end:notice?null:begin+(mode==='late'?r.lateTurns:1),until:begin+(mode==='late'?r.lateTurns:1)},item.img);
}
export async function prepareReading(item,kind,row,fa){
 const a=item.actor,c=game.combat;
 if(!c||!members(c).includes(a)||!c.started&&kind!=='commandVoice')return warning('Inclua a ficha no combate e confira a rodada.');
 const all=opponents(a,c),start=c.round;
 const t={combat:c.id,start,kind,row,targets:[],end:row.readTurns?Math.max(start,1)+row.readTurns:null};
 const intro='<b>Nível '+item.system.nivel+' · FA '+fa+'</b>'+(row.note?'<p>'+esc(row.note)+'</p>':'');
 if(kind==='weakness'){
  const pickOne=await pick(item.name,all,1,intro+'<p>Ataque +'+row.weakCol+' · Defesa +'+row.weakDef+'. Confirme a observação anterior com a mesa.</p>',true);
  if(!pickOne)return;
  t.targets=[pickOne.targets[0].uuid];
 }else if(kind==='weakPoint'){
  const skill=a.items.find(i=>i.type==='Habilidade'&&/^usar (os )?sentidos$/i.test(i.name.trim()));
  const col=skill?(await import('/systems/'+game.system.id+'/modules/timedPenalties.mjs')).skillTest(skill).column:0;
  const chosen=await pick(item.name,all,1,intro+select('light','Iluminação',[['bright','Boa'],['dim','Pouca'],['darkPoint','Escuro']])+num('sense','Usar os Sentidos · coluna',col)+check('skip','Teste confirmado pela mesa',false),true);
  if(!chosen)return;
  const rank=row[chosen.o.light];
  if(!chosen.o.skip&&rank){
   const test=async()=>colors.indexOf((await tier(a,'Usar os Sentidos',chosen.o.sense+row.senseAdjust)).color)>rank;
   if(!await test()&&!(row.retrySense&&await test()))return note(a,'Explorar Ponto Fraco · não encontrou uma abertura.');
  }
  t.begin=start+row.observe;t.bonus=pointBonus(row,fa);
  if(t.end)t.end+=row.observe;
  t.info='Colunas '+t.bonus+' a partir da rodada '+t.begin;t.targets=[chosen.targets[0].uuid];
 }else if(kind==='battleRead'){
  if(find(a,kind))return warning('Use Escolher adversários na aba Efeitos.');
  const chosen=await pick(item.name,all,row.readTargets,intro+'<p>Confirme com a mesa quais técnicas já foram usadas.</p>');
  if(!chosen)return;
  t.selected=start;t.targets=chosen.targets.map(b=>b.uuid);t.spent={};
 }else if(kind==='commandVoice'){
  const chosen=await pick(item.name,all,row.groupSize-1,intro+'<p>Iniciativa do grupo +'+row.groupInit+'. O líder já está incluído.</p><small>Após surpresa, confirme com o mestre.</small>',false,markIds(),'t',false,true);
  if(!chosen)return;
  t.targets=[a.uuid,...chosen.targets.map(b=>b.uuid)];t.info='Iniciativa +'+row.groupInit;
 }else if(kind==='confuse'){
  if(!await ask(item.name,intro+'<p>A mesa avalia o truque e quem pode percebê-lo.</p>','Rolar'))return;
  return trick(a,c,t,fa,all,item);
 }else{
  const fear=kind==='intimidate';
  const eligible=all.filter(b=>!fear||!current(a).some(e=>flag(e).kind===kind&&flag(e).tested.includes(b.uuid)));
  if(!eligible.length)return warning('Nenhum novo adversário para este teste.');
  const chosen=await pick(item.name,eligible,fear?eligible.length:row.tauntTargets,intro+'<p>Moral contra FA '+Math.max(1,fa+row.moraleAdjust)+(fear?' · uma vez por adversário':' · referência de '+row.suggestRange+' m')+'</p>');
  if(!chosen||!available(c,a)||start!==c.round)return;
  const req={actor:a.uuid,item:item.id,combat:c.id,round:start,ids:chosen.targets.map(b=>b.uuid)};
  if(!game.users.activeGM)return warning('Conecte o mestre para resolver os testes de Moral.');
  const result=gm()?await morale(req):await game.users.activeGM.query(moraleQuery,req);
  if(fear||!result)return;
  if(!result.targets.length)return note(a,'Provocar · todos resistiram.');
  t.targets=result.targets;t.info='Atacar o provocador';
  if(row.loseActions){
   const failed=all.filter(b=>t.targets.includes(b.uuid));
   const lost=await pick(item.name,failed,row.loseActions,'<p>Escolha quem perde a ação</p>',false,[],'lost',true);
   t.idle=(lost?.targets??failed.slice(0,row.loseActions)).map(b=>b.uuid);
   t.info+=' · Sem ação: '+otherNames(c,t.idle);
  }
 }
 return save(a,t,item.img,kind!=='taunt');
}

const reading=(a,b,c=cbt())=>{
 if(!c||!b)return;
 const e=find(a,'battleRead',b.uuid,c);
 return flag(e)?.selected===c.round?e:null;
};
const used=(e,b)=>flag(e)?.spent?.[flag(e).selected+'_'+b.id]??[];
const reaction=e=>e.flags?.[ns]?.combatReaction;
const stance=e=>e.flags?.[ns]?.combatStance;
const readQuery=ns+'.chooseReading',missQuery=ns+'.readingMiss';
const ownerOf=a=>game.users.find(u=>u.active&&!u.isGM&&a.testUserPermission(u,'OWNER'))??(a.isOwner?game.user:game.users.activeGM);
function legalPair(data,user){
 const c=cbt();
 if(!c||data.combat!==c.id||data.round!==c.round)return;
 const a=participant(c,data.reader),b=participant(c,data.other);
 const w=(data.attacking?a:b)?.items.get(data.weapon);
 if(a?.isOwner&&b&&w?.type==='Combate'&&w.actor.testUserPermission(user??game.user,'OWNER'))return {a,b,w,c};
}
async function chooseReading(data,{user}={}){
 const pair=legalPair(data,user);
 if(!pair)return;
 const {a,b,w,c}=pair,e=reading(a,b,c),t=flag(e);
 if(!t||t.row.meleeOnly&&game.modules.get(ns).api.rangedTechniques.weaponKind(w)!=='melee')return;
 const prior=used(e,b);
 const actions=[];
 if(!data.attacking&&data.label)actions.push(['attack',data.label]);
 for(const effect of b.effects){
  if(effect.disabled||effect.isSuppressed)continue;
  const s=stance(effect),r=reaction(effect);
  if(s?.combat===c.id&&(!s.end||s.end>c.round)){
   const applies=s.kind==='focusEnemy'?(data.attacking?s.enemy!==a.uuid:s.enemy===a.uuid):
    (data.attacking?['stanceDef','stanceOff']:['stanceOff','rage']).includes(s.kind);
   if(applies)actions.push([effect.id,effect.name]);
  }
  if(r?.combat!==c.id||!r.persistent&&r.round!==c.round||r.enemy&&r.enemy!==a.uuid||r.stopped||!b.items.has(r.item))continue;
  const max=r.kind==='guard'?r.row.attacks:r.row.uses;
  if(max&&r.used>=max)continue;
  if(data.attacking?['dodge','watch','counter','riposte','inhibit'].includes(r.kind):r.kind==='guard')actions.push([effect.id,effect.name]);
 }
 if(!actions.length||prior.length>=t.row.interrupts)return;
 const answer=await ask('Leitura da Batalha · '+a.name,select('chosen','Técnica de '+esc(b.name),actions)+'<small>Confirme com a mesa se a técnica já foi usada neste combate. Vale só para este confronto.</small>','Anular','Manter');
 if(!answer||reading(a,b)!==e||c.round!==data.round||used(e,b).length!==prior.length)return;
 const match=actions.find(x=>x[0]===answer.chosen);
 if(!match)return;
 await only(e,'spent.'+t.selected+'_'+b.id,[...prior,match[1]]);
 await note(a,'Leitura da Batalha · '+match[1]+' anulada contra '+b.name+'.');
 return match[0];
}
async function request(a,b,w,attacking,label){
 if(!reading(a,b))return;
 const owner=ownerOf(a);
 if(!owner)return;
 const data={combat:cbt().id,round:cbt().round,reader:a.uuid,other:b.uuid,weapon:w.id,attacking,label};
 try{return owner.isSelf?await chooseReading(data):await owner.query(readQuery,data,{timeout:90000})}
 catch(err){console.warn('Tagmar | Leitura da Batalha',err)}
}
export async function readAttack(w,target,combo,entries){
 const c=cbt(),a=w.actor,b=target?.actor;
 if(!c||!a||!b||a===b)return;
 for(const src of members(c)){
  for(const effect of current(src,c)){
   const t=flag(effect);
   if(!applies(t,a.uuid,c))continue;
   const idle=t.idle?.includes(a.uuid)&&c.round<t.start+t.row.inactiveTurns;
   const other=(t.kind==='taunt'||t.mode==='backfire')&&src!==b;
   const trick=['mislead','flee'].includes(t.mode);
   if(!idle&&!other&&!trick)continue;
   const prompt=idle?'Sem ação nesta rodada.':other?'Ataque indicado contra '+src.name+'.':t.info;
   if(!await ask(names[t.kind],'<p>'+esc(prompt)+'</p>','Prosseguir pela mesa','Cancelar ataque'))return {stop:true};
  }
 }
 const label=combo?.label?.split(' · ')[0]||entries[0]?.name;
 const technique=label&&a.items.find(i=>i.type==='Tecnica_Combate'&&i.name===label);
 const attack=await request(b,a,w,false,technique?.name);
 const defense=await request(a,b,w,true);
 return {attack,defense};
}
export function readColumns(a,b,sources){
 if(!a||!b||!globalThis.game?.combat?.started)return 0;
 const focus=rowFor(a,'weakPoint',b);
 const attack=rowFor(a,'weakness',b)?.row.weakCol??0,defense=rowFor(b,'weakness',a)?.row.weakDef??0;
 const opening=focus?.begin<=game.combat.round?focus.bonus:0;
 if(attack)sources?.push({name:'Explorar Fraqueza',value:attack});
 if(defense)sources?.push({name:'Explorar Fraqueza · defesa do adversário',value:-defense});
 if(opening)sources?.push({name:'Explorar Ponto Fraco',value:opening});
 return attack-defense+opening;
}
async function recordMiss(data,{user}={}){
 const pair=legalPair(data,user);
 if(!pair||data.attacking)return;
 const e=find(pair.a,'weakness',pair.b.uuid);
 if(flag(e)?.row.missOpens&&flag(e).opportunity!==pair.c.round+1){
  await only(e,'opportunity',pair.c.round+1);
  await note(pair.a,'Explorar Fraqueza · Ataque Oportuno contra '+pair.b.name+' na rodada '+(pair.c.round+1)+'.');
 }
}
export async function readMiss(w,target){
 const a=target?.actor,b=w.actor,c=cbt();
 if(!a||!c||!rowFor(a,'weakness',b)?.row.missOpens)return;
 const data={combat:c.id,round:c.round,reader:a.uuid,other:b.uuid,weapon:w.id,attacking:false};
 try{
  if(a.isOwner)await recordMiss(data);
  else await game.users.activeGM?.query(missQuery,data);
 }catch(err){console.warn('Tagmar | Ataque Oportuno',err)}
}
export async function absorbWeakness(a,message,amount){
 const c=cbt(),src=message?.speaker;
 if(!c||!src||!a.isOwner)return amount;
 const enemy=c.combatants.find(x=>src.token&&x.tokenId===src.token)?.actor??c.combatants.find(x=>src.actor&&x.actor?.id===src.actor)?.actor;
 const r=rowFor(a,'weakness',enemy)?.row;
 if(!r?.critEH||enemy===a)return amount;
 const key=a.type==='NPC'?'eh_npc':'eh';
 const maximum=Math.min(a.system[key].value,Math.floor(amount*r.critEH/100));
 if(maximum<1)return amount;
 const o=await ask('Explorar Fraqueza',num('eh','Absorver o crítico com EH',maximum,0,maximum),'Absorver','Manter dano');
 if(!o?.eh||o.eh>a.system[key].value||rowFor(a,'weakness',enemy)?.row!==r)return amount;
 const before=a.system[key].value;
 await a.update({['system.'+key+'.value']:before-o.eh});
 const spent=Math.max(0,before-a.system[key].value);
 await note(a,'Explorar Fraqueza · '+spent+' EH usadas no crítico de '+enemy.name+'.');
 return Math.max(0,amount-spent);
}
async function reselect(e){
 const a=e.parent,c=cbt(),t=flag(e);
 if(!c||!current(a).includes(e))return;
 const round=c.round;
 const chosen=await pick(names[t.kind],opponents(a,c),t.row.readTargets,'<p>Rodada '+round+'</p>');
 if(!chosen||c!==cbt()||c.round!==round||!current(a).includes(e))return;
 const targets=chosen.targets.map(m=>m.uuid);
 const patch={targets,selected:round};
 await e.update({name:names[t.kind]+' · '+otherNames(c,targets),['flags.'+ns+'.combatReading']:patch});
}
async function opportunity(e){
 const a=e.parent,c=cbt(),t=flag(e),b=participant(c,t.targets[0]);
 const skill=a.items.find(i=>techniqueKind(i)==='opportunity'&&i.system.nivel>0);
 if(!skill||!b||!token(b))return warning('Confira o adversário e a técnica Ataque Oportuno na ficha.');
 if(t.opportunity!==c.round)return;
 token(b).setTarget(true,{user:game.user,releaseOthers:true});
 await skill.rollTagmarItem();
}
export function renderReading(a,box){
 const c=game.combat;
 if(!a.isOwner||!c)return;
 for(const src of members(c))for(const e of current(src,c)){
  const t=flag(e),own=src===a;
  if(!own&&!applies(t,a.uuid,c))continue;
  const line=document.createElement('div');
  line.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:4px 0;padding:6px;border:1px solid #ae8161;border-radius:5px';
  const reselectNow=t.kind==='battleRead'&&t.selected!==c.round;
  const expired=t.until&&c.round>=t.until;
  const until=t.until??t.end;
  const info=expired?'Efeito encerrado · teste já realizado':t.info;
  line.textContent=names[t.kind]+' · '+(own?reselectNow?'Escolha os alvos da rodada':title(t,c):src.name)+(info?' · '+info:'')+(until&&!expired?' · até o início da rodada '+until:'');
  function button(label,run){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.style.width='auto';
   b.onclick=async()=>{b.disabled=true;try{await run()}finally{b.disabled=false}};line.append(b);
  }
  if(own){
   if(t.kind==='battleRead')button('Escolher adversários',()=>reselect(e));
   if(t.kind==='weakness'&&t.opportunity===c.round)button('Ataque Oportuno',()=>opportunity(e));
   button('Encerrar',()=>e.delete());
  }
  box.append(line);
 }
}
async function expire(c,end=false,removed){
 if(!c)return;
 const all=new Set([...members(c),removed].filter(Boolean));
 if(![...all].some(a=>a.effects.some(e=>flag(e)?.combat===c.id))&&!c.combatants.some(b=>b.flags?.[ns]?.readingInit))return;
 for(const a of all){
  if(gm()){
   const ids=a.effects.filter(e=>{
    const t=flag(e);
    return t?.combat===c.id&&(end||removed===a||t.end&&c.round>=t.end||removed&&t.targets.length===1&&t.targets.includes(removed.uuid));
   }).map(e=>e.id);
   if(ids.length)await a.deleteEmbeddedDocuments('ActiveEffect',ids);
  }
  if(a.isOwner&&a.sheet?.rendered)a.sheet.render(false);
 }
 if(!end)await refreshOrder(c,false,removed);
}
if(globalThis.Hooks?.on){
 Hooks.once?.('init',()=>{
  CONFIG.queries[moraleQuery]=morale;CONFIG.queries[readQuery]=chooseReading;CONFIG.queries[missQuery]=recordMiss;
 });
 Hooks.on('updateCombat',(c,d)=>{if('round' in d)return expire(c)});
 Hooks.on('deleteCombat',c=>expire(c,true));
 Hooks.on('deleteCombatant',b=>{if(b.actor)return expire(b.parent,false,b.actor)});
 Hooks.on('updateCombatant',(b,d,opt)=>{
  if('initiative' in d&&!opt.tagmarReading&&members(b.parent).some(a=>current(a,b.parent).length))return refreshOrder(b.parent);
 });
 for(const hook of ['createActiveEffect','updateActiveEffect','deleteActiveEffect'])Hooks.on(hook,e=>{
  const t=flag(e),c=game.combat;
  if(!t||c?.id!==t.combat)return;
  for(const b of members(c))if(t.targets.includes(b.uuid)&&b.sheet?.rendered&&b.isOwner)b.sheet.render(false);
  if(['commandVoice','intimidate','confuse'].includes(t.kind))return refreshOrder(c);
 });
}
