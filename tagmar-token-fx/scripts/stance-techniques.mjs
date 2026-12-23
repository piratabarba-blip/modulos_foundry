import {announce} from './technique-summary.mjs';
import {environmentFor} from './environment-techniques.mjs';
import {MODULE_ID as ns} from './core.mjs';
import {cbt,ask,select,check,esc,note,tier,members,token,remote} from './reaction-techniques.mjs';
import {points,validReaction} from './reaction-profiles.mjs';
import {colors} from './strike-profiles.mjs';
import {stances} from './stance-profiles.mjs';

const flag=e=>e?.flags?.[ns]?.combatStance;
const timer=e=>e?.flags?.[ns]?.spellTimer;
const find=(a,k,c=cbt())=>c&&a?.effects?.find(e=>{
 const t=flag(e);
 return t?.kind===k&&t.combat===c.id&&!e.disabled&&!e.isSuppressed&&(!t.end||c.round<t.end);
});
const row=(a,k)=>flag(find(a,k))?.row;
const update=(e,patch)=>e.update(Object.fromEntries(Object.entries(patch).map(([k,v])=>['flags.'+ns+'.combatStance.'+k,v])));
const ef=a=>Number((a.type==='NPC'?a.system.ef_npc:a.system.ef)?.value);
const rage=a=>row(a,'rage');
const gm=()=>game.users.activeGM?.id===game.user.id;
const attention=(a)=>find(a,'concentrate');
const situations=['walking','mental','shocks','skills','jog','ehHit','sprint','efHit','conscious'];
const situation=k=>stances.concentrate[k][0];

export function furyFloor(a){return rage(a)?.efLimit??0}
export function painImmune(a){return !!rage(a)?.painWard}
export function rageWard(a,item,c){
 const r=rage(a);if(!r)return false;
 const name=String(item.name??'').replace(/\s*\((E|CR)\)$/i,'').toLocaleLowerCase('pt-BR').trim();
 return !!(r.fearWard&&(c.terror||['medo','covardia','terror','canção do medo','rugido aterrorizante','intimidar','intimidação'].includes(name))||
  r.painWard&&(c.hunterPain||c.potionPhysicalPain||['dor','dor física','dor mental','dor intensa','agonia'].includes(name)));
}
export function stanceFor(a,b,magical=false,skip,sources,manual){
 const allowed=(x,k,id)=>{const e=find(x,k);return e&&(!id||e.id!==id)?e:null};
 const def=flag(allowed(b,'stanceDef',skip?.defense))?.row,risk=flag(allowed(b,'stanceOff',skip?.defense))?.row;
 const received=(magical&&!def?.indirect?0:def?.shieldSteps??0)+(magical&&!risk?.indirect?0:risk?.inSteps??0);
 const off=!magical&&flag(allowed(a,'stanceOff',skip?.attack))?.row,fury=!magical&&flag(allowed(a,'rage',skip?.attack))?.row;
 const aim=!magical&&allowed(a,'focusEnemy',skip?.attack),t=flag(aim);
 const focus=t&&b&&t.enemy===b.uuid?t:null;
 const exposed=flag(allowed(b,'focusEnemy',skip?.defense));
 const per=Number(a?.system?.atributos?.PER)||0;
 const opponent=exposed&&a&&a!==b&&a.uuid!==exposed.enemy?exposed.row:null;
 const opening=opponent?opponent.exposure+(opponent.expose?Math.ceil((Number(b.system.atributos.PER)||0)/opponent.divisor):0):0;
 const env=magical?null:environmentFor(a,b,sources,manual);
 const focused=focus?focus.row.focusCol+(focus.row.perCol?per:0):0;
 const column=(env?.column??0)+(fury?.rageCol??0)+focused+opening;
 if(fury?.rageCol)sources?.push({name:find(a,'rage').name,value:fury.rageCol});
 if(focused)sources?.push({name:aim.name,value:focused});
 if(opening)sources?.push({name:'Acurar · abertura do adversário',value:opening});
 const flat=(env?.flat??0)+(focus?focus.row.flatDamage+(focus.row.perDamage?per:0):0);
 return {column,columnName:env?.column?(env.column===column?"Ambiente e montaria":"Técnicas de combate"):"Posturas e foco",steps:received+(off?.outSteps??0),flat,criticalAt:off?.criticalAt??21,aim:focus?aim:null};
}
const busy=new Set();
export async function stanceHit(s,color,die){
 if(!s||!['amarelo','laranja','vermelho','azul','roxo'].includes(color))return {steps:0,flat:0};
 let steps=s.steps;
 const e=s.aim,t=flag(e),c=cbt();
 if(t?.row.improvedSteps&&c&&e.parent.isOwner&&!busy.has(e.uuid)){
  const used=t.spentRound===c.round?t.spent:0;
  if(used<t.row.improvedUses){
   busy.add(e.uuid);
   try{
    const round=c.round;
    if(await ask('Acurar','<p>Acerto '+esc(color)+' · somar '+25*t.row.improvedSteps+'% de dano? Restam '+(t.row.improvedUses-used)+' uso(s) nesta rodada.</p>','Usar','Guardar')&&c===cbt()&&round===c.round&&find(e.parent,'focusEnemy')===e){
     await update(e,{spentRound:round,spent:used+1});steps+=t.row.improvedSteps;
    }
   }finally{busy.delete(e.uuid)}
  }
 }
 return {steps,flat:s.flat};
}
export async function stanceResult(s,item,result,base){
 if(result.critical||result.percent<=0)return;
 const hit=await stanceHit(s,result.color);
 if(!hit.steps&&!hit.flat)return;
 const old=result.percent;
 result.percent=Math.max(0,old+25*hit.steps);
 if(!result.percent){result.damage=0;return}
 let damage=result.damage;
 if(hit.steps)damage=item.type==='Combate'?points(item,result.percent):
  Math.ceil((Number.isFinite(base)&&base>0?base:result.damage*100/old)*result.percent/100);
 result.damage=Math.max(0,damage+hit.flat);
}
export function reversalAllowed(e,target){
 return e&&target&&find(target,'stanceDef')===e&&flag(e).row.reversal;
}
export async function chooseReversal(e,w){
 const percent=flag(e).row.selfSteps*25;
 const ok=await ask('Postura Defensiva · '+e.parent.name,'<p>Trocar a falha crítica de '+esc(w.actor.name)+' por '+percent+'% de dano no próprio atacante?</p>','Trocar falha','Manter rolagem');
 return {replace:!!ok&&reversalAllowed(e,e.parent)};
}
export async function reverseFailure(w,target,omit){
 const b=target?.actor,e=find(b,'stanceDef');
 if(!reversalAllowed(e,b)||e.id===omit||w.actor===b)return false;
 const owner=game.users.find(u=>u.active&&!u.isGM&&b.testUserPermission(u,'OWNER'))??(b.isOwner?game.user:game.users.activeGM);
 const answer=owner&&owner!==game.user?await remote(owner,e,w,target,{reversal:true}):b.isOwner?await chooseReversal(e,w):null;
 if(!answer?.replace||!reversalAllowed(e,b))return false;
 const percent=flag(e).row.selfSteps*25,damage=points(w,percent);
 if(!w.actor.isOwner)return false;
 if(damage)await w.actor._aplicarDano({valor:damage,isCura:false,isCritico:false,attackKind:w.system.tipo},token(w.actor));
 await note(w.actor,'Postura Defensiva · falha substituída por '+percent+'% no próprio atacante ('+damage+' antes das proteções).');
 return true;
}
function protects(a,r,k){
 return !!r&&(r[k]||r.conscious)&&!['unconscious','dead'].some(s=>a.statuses?.has(s));
}
export function concentrationText(a){
 const r=row(a,'concentrate');
 if(!r)return '';
 return 'Concentração ativa · '+situations.filter(k=>r[k]).map(situation).join(', ')+'.';
}
async function checkFocus(e){
 const a=e.parent,t=flag(e);
 const o=await ask('Concentração',select('cause','Situação',situations.map(k=>[k,situation(k)])),'Conferir');
 if(o&&attention(a)===e)await resolveFocus(e,o.cause);
}
async function resolveFocus(e,cause){
 const a=e.parent,t=flag(e);
 if(protects(a,t.row,cause))return note(a,'Concentração mantida · '+situation(cause)+'.');
 const ritual=a.effects.get(t.preparation);
 const cancel=await ask('Concentração · '+a.name,'<p>'+esc(situation(cause))+' não está coberta. Encerrar a concentração'+(ritual?' e interromper a evocação em andamento':'')+'?</p>','Interromper','Continuar');
 if(!cancel||attention(a)!==e)return;
 if(ritual&&timer(ritual)?.ritualRequest)await ritual.delete();
 else await e.delete();
}
async function leave(e){
 const a=e.parent,t=flag(e),c=cbt();
 if(!c||t.attempt===c.round)return ui.notifications.info('Tente novamente na próxima rodada.');
 const technique=a.items.get(t.item),col=Number(technique?.system.fa??t.fa)+t.row.exitCol;
 await update(e,{attempt:c.round});
 const {color}=await tier(a,'Sair da Fúria',col);
 if(colors.indexOf(color)>=t.row.exitRank+1){await e.delete();return note(a,'A Fúria terminou.')}
 await note(a,'A Fúria continua. Escolha o próximo alvo com o mestre e tente novamente na próxima rodada.');
}
const participant=(c,a)=>c.combatants.find(b=>b.actor?.uuid===a.uuid);
async function restoreTurn(c,t){
 const b=c?.combatants.get(t.turnId);
 if(b&&t.last!=null&&b.initiative===t.last&&b.isOwner)await c.setInitiative(b.id,t.previous);
}
export async function prepareStance(item,kind,r,fa){
 const a=item.actor,c=cbt();
 if(!c||!members(c).includes(a))return ui.notifications.info('Inclua o personagem no combate para ativar a técnica.');
 if(!validReaction(kind,r))return;
 const existing=find(a,kind);
 if(existing)return ui.notifications.info('Técnica já ativa. Para mudar, encerre o efeito na aba Efeitos.');
 const opposite=kind==='stanceDef'?'stanceOff':kind==='stanceOff'?'stanceDef':null;
 const prior=opposite&&find(a,opposite),start=c.round;
 const t={kind,row:r,fa,item:item.id,combat:c.id,start,end:r.stanceTurns?start+r.stanceTurns:null};
 let html='<b>Nível '+r.level+' · FA '+fa+'</b>'+(r.note?'<small>'+esc(r.note)+'</small>':'')+
  '<div>'+(r.stanceTurns?r.stanceTurns+' rodada(s)':kind==='concentrate'?'Durante a evocação':'Até encerrar ou terminar o combate')+'</div>';
 if(prior)html+='<small>Substitui '+esc(prior.name)+'.</small>';
 const others=[...new Set([...[...game.user.targets].map(x=>x.actor),...members(c)])].filter(x=>x!==a&&members(c).includes(x));
 const b=participant(c,a);
 if(kind==='focusEnemy'){
  if(!others.length)return ui.notifications.warn('Inclua outro combatente.');
  html+=select('enemy','Adversário em foco',others.map(x=>[x.uuid,x.name]))+'<small>A mesa confere o estágio. PER atual '+esc(a.system.atributos.PER)+'.</small>';
 }
 if(kind==='stanceDef')html+='<p>Dano recebido '+25*r.shieldSteps+'%.</p>';
 if(kind==='stanceOff')html+='<p>Crítico a partir de '+r.criticalAt+'. Dano causado '+25*r.outSteps+'% e recebido '+25*r.inSteps+'%.</p>';
 if(kind==='unpredictable')html+=check('flight','Em fuga (Defesa '+r.flightDef+'). Desmarque para combate (Defesa '+r.fightDef+').',r.flee);
 const prep=a.effects.filter(e=>!e.disabled&&timer(e)?.ritualRequest&&!timer(e).expired);
 if(kind==='concentrate')html+='<small>'+situations.filter(k=>r[k]).map(situation).join(' · ')+'</small>'+
  (r.linkCast?select('prep','Evocação',[...prep.map(e=>[e.id,e.name]),['','Próxima evocação com tempo de preparo']]):'');
 if(kind==='rage')html+='<p>Colunas '+r.rageCol+' · EF mínima '+r.efLimit+'. Ataque a cada rodada. A mesa decide os alvos.</p>'+check('last','Agir por último nesta rodada',r.lastTurn);
 const o=await ask(item.name,html,'Ativar');
 if(!o||c!==cbt()||start!==c.round||!a.items.has(item.id)||find(a,kind))return;
 if(prior)await prior.delete();
 let name=item.name;
 const changes=[];
 if(kind==='focusEnemy'){
  const enemy=others.find(x=>x.uuid===o.enemy);
  if(!enemy)return;
  t.enemy=enemy.uuid;name+=' · '+enemy.name;
 }
 if(kind==='unpredictable'){
  const val=o.flight?r.flightDef:r.fightDef;
  name+=(o.flight?' · Fuga':' · Combate')+' · Defesa '+val;
  changes.push({key:'system.d_ativa.valor',mode:2,value:String(val),priority:30});
 }
 if(kind==='concentrate')t.preparation=o.prep||null;
 if(kind==='rage'&&o.last&&b?.initiative!=null){
  const last=Math.min(...c.combatants.map(x=>x.initiative).filter(Number.isFinite))-1;
  if(b.isOwner&&c.isOwner)Object.assign(t,{last,previous:b.initiative,turnId:b.id});
  else ui.notifications.info('Peça ao mestre para colocá-lo por último nesta rodada.');
 }
 const [effect]=await a.createEmbeddedDocuments('ActiveEffect',[{name,img:item.img,changes,flags:{[ns]:{combatStance:t}}}]);
 if(!effect)return;
 if(t.last!=null)await c.setInitiative(b.id,t.last);
 await announce(item,name,t.end?'Até o início da rodada '+t.end:kind==='concentrate'?'Até concluir a evocação.':'Até encerrar ou finalizar o combate.',t);
}

export function renderStances(a,box){
 if(!a.isOwner)return;
 for(const kind of Object.keys(stances)){
  const e=find(a,kind);if(!e)continue;
  const t=flag(e),line=document.createElement('div');
  line.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:4px 0;padding:6px;border:1px solid #ae8161;border-radius:5px';
  line.textContent=e.name+(t.end?' · até a rodada '+t.end:kind==='concentrate'?' · '+(a.effects.get(t.preparation)?.name??(t.row.linkCast?'Aguardando evocação':'Até encerrar')):' · até encerrar');
  function button(label,run){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.style.width='auto';
   b.onclick=async()=>{b.disabled=true;try{await run()}finally{b.disabled=false}};line.append(b);
  }
  if(kind==='rage')button('Testar saída',()=>leave(e));
  if(kind==='concentrate')button('Conferir foco',()=>checkFocus(e));
  button('Encerrar',()=>e.delete());box.append(line);
 }
}
async function expire(c,end=false,removed=null){
 if(!gm()||!c)return;
 for(const a of new Set([...members(c),removed].filter(Boolean))){
  const ids=[];
  for(const e of a.effects){
   const t=flag(e);if(!t||t.combat!==c.id)continue;
   if(end||removed&&(a===removed||removed.uuid===t.enemy)||t.end&&c.round>=t.end)ids.push(e.id);
   else if(t.last!=null&&c.round!==t.start){
    await restoreTurn(c,t);
    await update(e,{last:null});
   }
  }
  if(ids.length)await a.deleteEmbeddedDocuments('ActiveEffect',ids);
 }
}
if(globalThis.Hooks?.on){
 Hooks.on('updateCombat',(c,d)=>{if('round' in d)return expire(c)});
 Hooks.on('deleteCombat',c=>expire(c,true));
 Hooks.on('deleteCombatant',b=>expire(b.parent,false,b.actor));
 Hooks.on('createActiveEffect',async e=>{
  if(!gm()||!timer(e)?.ritualRequest)return;
  const f=attention(e.parent),t=flag(f);
  if(t?.row.linkCast&&!t.preparation)await update(f,{preparation:e.id});
 });
 Hooks.on('deleteActiveEffect',async e=>{
  if(!gm()||!e.parent?.system)return;
  const a=e.parent,t=flag(e);
  if(timer(e)?.ritualRequest){
   const f=attention(a);
   if(f&&flag(f).preparation===e.id)await f.delete();
  }
  if(t?.kind==='rage'){
   const c=game.combats.get(t.combat);
   if(c&&c.round===t.start&&t.last!=null)await restoreTurn(c,t);
   const status=CONFIG.specialStatusEffects?.DEFEATED??'dead';
   if(ef(a)<(game.modules.get(ns)?.api?.bloodFuryEFMinimum?.(a)??0)&&!a.statuses.has(status))await a.toggleStatusEffect(status,{active:true,overlay:false});
  }
 });
 Hooks.on('preUpdateActor',(a,d,opt)=>{
  const e=attention(a);if(!e||!flag(e).preparation)return;
  const key=a.type==='NPC'?'ef_npc':'ef';
  const diff=foundry.utils.flattenObject(d),next=diff['system.'+key+'.value'],ehKey=a.type==='NPC'?'eh_npc':'eh';
  if(Number.isFinite(next)&&next<ef(a))opt.tagmarFocusEF=e.id;
  else if(opt.tagmarHitPercent>=100&&diff['system.'+ehKey+'.value']<a.system[ehKey].value)opt.tagmarFocusEH=e.id;
 });
 Hooks.on('updateActor',(a,d,opt)=>{
  const e=attention(a);
  if(!gm()||!e)return;
  if(opt.tagmarFocusEF===e.id)return resolveFocus(e,'efHit');
  if(opt.tagmarFocusEH===e.id)return resolveFocus(e,'ehHit');
 });
}
