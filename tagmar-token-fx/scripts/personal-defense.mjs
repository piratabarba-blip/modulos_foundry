import {announce} from './technique-summary.mjs';
import {MODULE_ID as ns} from './core.mjs';
import {defenses} from './defense-profiles.mjs';
import {points} from './reaction-profiles.mjs';
import {active,state,armed,cbt,ask,select,check,esc,note,tier,weapons,members,token} from './reaction-techniques.mjs';

const colors=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
const defense=(a,k)=>a&&active(a).find(e=>state(e).kind===k&&armed(a,state(e)));
const value=t=>t.row.bonus+(t.row.addFA?t.fa:0);
const changes=n=>['vb','vbe'].map(k=>({key:'system.'+k,mode:2,value:String(-n),priority:20}));
const revise=(e,key,n,name)=>e.update({['flags.'+ns+'.combatReaction.'+key]:n,name});
const energy=(a,k)=>Number(a.system[k+(a.type==='NPC'?'_npc':'')]?.value??0);
const shieldTotal=a=>a.items.filter(i=>i.type==='Defesa'&&i.system.equipado&&/escudo|broquel/i.test(i.name)).reduce((v,i)=>v+Number(i.system.absorcao?.value??i.system.absorcao??0),0);
export function weaponKind(w){
 if(w.type!=='Combate'||w.system.tipo==='MAG')return '';
 if(/^(arco|besta|balesta|balestra|zarabatana)\b/i.test(w.name)||['PpA','PpB'].includes(w.system.tipo))return 'ranged';
 if(/arremesso|dardo|machadinha|azagaia|funda/i.test(w.name)||['PmA','CLD'].includes(w.system.tipo))return 'thrown';
 return 'melee';
}
export async function prepareDefense(item,kind,row,fa){
 const a=item.actor,c=cbt();
 if(!c||!members(c).includes(a))return ui.notifications.info('Entre no combate antes de preparar a defesa.');
 const r=c.round,prev=defense(a,kind),list=weapons(a);
 const marked=[...game.user.targets].filter(t=>t.actor&&t.actor.uuid!==a.uuid);
 const t={item:item.id,kind,combat:c.id,round:r,fa,row,used:0};
 let title=item.name,html='<p>Nível '+row.level+' · FA '+fa+'</p>'+(row.note?'<p>'+esc(row.note)+'</p>':'');
 let extra=[];
 if(kind==='parry'){
  if(!list.length)return ui.notifications.warn('Adicione uma arma à ficha.');
  html+=select('weapon','Arma para aparar',list.map(w=>[w.id,w.name]))+'<p>Dano da arma + '+row.extra+' de absorção até mudar a rodada.</p>';
 }else if(kind==='shield'){
  html+=select('size','Escudo',[['small','Pequeno'],['large','Grande'],['tower','Torre']])+select('mode','Modo',[['protect','Defesa · até encerrar'],['strike','Ataque extra · encerra a defesa']]);
  if(marked.length)html+=select('target','Alvo do ataque',marked.map(m=>[m.id,m.name]));
  html+='<p>Defesa · −'+row.reduce+'% de dano e −'+row.slow+' VB.</p>';
 }else if(kind==='evade'){
  html+='<p>Role para definir quantos golpes recebem o bônus de Defesa.</p>';
  if(marked.length)html+=check('only','Somente contra os adversários marcados',false);
 }else if(kind==='highGuard')html+=check('surprised','Surpreendido · manter '+row.surprise+'% da redução',false)+'<p>Até encerrar ou terminar o combate.</p>';
 else if(kind==='redirect')html+='<p>Ao aplicar o dano, redirecione '+row.ratio+'% do que Aparar prevenir.</p>';
 else html+='<p>Reagir com Desviar a ataques nesta rodada.</p>';
 const opts=await ask(item.name,html,'Usar');
 const current=()=>cbt()?.id===c.id&&c.round===r&&a.items.has(item.id);
 if(!opts||!current())return;
 if(kind==='shield'){
  const id=opts.size;
  if(opts.mode==='strike'){
   const target=marked.find(m=>m.id===opts.target);
   if(!target)return ui.notifications.warn('Marque o adversário para atacar com o escudo.');
   if(prev)await prev.delete();
   const total=row.addFA?fa:0,force=row.strength?Number(a.system.atributos.FOR??0):0;
   const dmg={};
   for(let i=1;i<=12;i++)dmg['d'+25*i]=Math.max(0,force+(i<=4?row[id+i]:row[id+4]+(i-4)*(row[id+4]-row[id+3])));
   // A arma temporária precisa de um UUID próprio para o Sequencer.
   const w=new CONFIG.Item.documentClass({_id:foundry.utils.randomID(),name:'Golpe de Escudo',img:item.img,type:'Combate',system:{tipo:'Combate com Escudo',nivel:1,bonus_magico:0,municao:0,bonus:'',def_l:row[id+'L'],def_m:row[id+'M'],def_p:row[id+'P'],dano:dmg,dano_base:dmg}},{parent:a});
   return w.rollCombate(1,[{name:item.name,degree:false,value:total-1}],{target,factor:1,label:item.name});
  }
  t.size=id;t.persistent=true;extra=changes(row.slow);title+=' · Defesa −'+row.reduce+'%';
 }else if(kind==='highGuard'){
  t.surprised=opts.surprised;t.persistent=true;
  title+=t.surprised?' · Surpreendido':' · Alerta';
 }else if(kind==='parry'){
  const w=list.find(w=>w.id===opts.weapon);
  if(!w)return;
  const hit=await tier(a,item.name,Number(w.system.nivel)+row.adjust);
  t.pool=hit.color==='verde'&&!row.onFail?0:points(w,hit.percent)+row.extra;
  title+=' · '+t.pool+' de absorção';
 }else if(kind==='evade'){
  const hit=await tier(a,item.name,fa+row.adjust),rank=colors.indexOf(hit.color);
  t.left=row['max'+rank];t.penalty=rank>=5?row.penalty:0;
  t.attackers=opts.only?marked.map(m=>m.actor.uuid):[];
  title+=' · '+(t.left===-1?'Todos os golpes':t.left+' golpe(s)');
 }else if(prev)t.used=state(prev).used;
 if(!current())return;
 if(prev)await prev.delete();
 if(t.left===0||t.pool===0)return note(a,title);
 await a.createEmbeddedDocuments('ActiveEffect',[{name:title,img:item.img,changes:extra,flags:{[ns]:{combatReaction:t}}}]);
 return announce(item,title,t.persistent?'Até encerrar ou terminar o combate.':'Rodada '+r,t);
}
export const isDefense=k=>Object.hasOwn(defenses,k);
const usedUp=t=>t.row.uses>0&&t.used>=t.row.uses;
export async function defendDamage(a,d){
 if(!cbt()||!a?.isOwner||d.isCura||d.instantDeath||!(d.valor>0))return d;
 let amount=Number(d.valor),kind=d.attackKind;
 const shield=state(defense(a,'shield'));
 if(shield&&['melee','thrown','ranged','spell','area'].includes(kind)&&shield.row[kind]&&(kind!=='area'||shield.size==='tower')){
  const prevent=Math.floor(amount*shield.row.reduce/100);
  amount-=prevent;
  if(prevent)await note(a,'Combate com Escudo · '+prevent+' de dano evitado.');
 }
 const parry=defense(a,'parry'),p=state(parry);
 if(p?.pool>0&&(kind==='melee'||kind==='thrown'&&p.row.thrown||kind==='ranged'&&p.row.ranged)&&amount>0){
  const blocked=Math.min(amount,p.pool),left=p.pool-blocked;
  amount-=blocked;
  if(left)await revise(parry,'pool',left,'Aparar · '+left+' de absorção');
  else await parry.delete();
  await note(a,'Aparar · evitou '+blocked+' pontos. Restam '+left+'.');
  const redirect=defense(a,'redirect'),t=state(redirect);
  if(t&&!usedUp(t)&&(!amount||t.row.partial)){
   const targets=members(cbt()).filter(b=>b.uuid!==a.uuid),damage=Math.floor(blocked*t.row.ratio/100);
   if(targets.length&&damage){
    const o=await ask('Defletir Ataque',select('target','Redirecionar '+damage+' de dano para',targets.map(b=>[b.uuid,b.name])),'Redirecionar','Dispensar');
    const target=targets.find(b=>b.uuid===o?.target);
    if(target&&active(a).includes(redirect)){
     const n=t.used+1;
     await revise(redirect,'used',n,'Defletir Ataque · '+n+' uso(s)');
     if(target.isOwner)await target._aplicarDano({valor:damage,isCura:false,isCritico:false,damageElement:d.damageElement,damageTraits:d.damageTraits},token(target));
     else await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:'<p>Defletir Ataque · '+esc(target.name)+'</p><button class="aplicarDano" data-cura="false" data-critico="false" data-dano="'+damage+'">Aplicar '+damage+' ao alvo selecionado</button>'});
    }
   }
  }
 }
 const high=state(defense(a,'highGuard'));
 let shieldAbs=0;
 if(high&&d.isCritico&&kind&&!high.surprised&&high.row.shieldAbs)shieldAbs=high.row.abs||shieldTotal(a);
 return {...d,valor:amount,guardShield:Math.max(0,shieldAbs)};
}
export function guardCritical(a){
 const t=state(defense(a,'highGuard'));
 if(!t)return null;
 return {column:Math.trunc(value(t)*(t.surprised?t.row.surprise:100)/100),full:t.row.noEH&&energy(a,'eh')<=0};
}
export function evadePenalty(a){return state(defense(a,'evade'))?.penalty??0}
async function consume(e){
 const t=state(e);
 if(!t||t.left<1||!active(e.parent).includes(e))return;
 if(t.left===1)return e.delete();
 await revise(e,'left',t.left-1,'Esquiva · '+(t.left-1)+' golpe(s)');
}
export async function evadeAttack(source,target){
 const a=target?.actor,e=defense(a,'evade'),t=state(e);
 if(!t||t.left===0||t.attackers.length&&!t.attackers.includes(source.uuid))return;
 const result={bonus:value(t),protect:t.row.protect};
 if(t.left>0){
  if(a.isOwner)await consume(e);
  else await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:source}),content:'<p>Esquiva · '+esc(a.name)+'</p>',whisper:game.users.filter(u=>u.isGM||a.testUserPermission(u,'OWNER')).map(u=>u.id),flags:{[ns]:{evadeUse:{actor:a.uuid,source:source.uuid,id:e.id,round:t.round}}}});
 }
 return result;
}
if(globalThis.Hooks?.on)Hooks.on('createChatMessage',async msg=>{
 const x=msg.flags?.[ns]?.evadeUse;
 if(!x||!msg.author||!cbt()||x.round!==cbt().round)return;
 const actors=members(cbt()),a=actors.find(b=>b.uuid===x.actor),source=actors.find(b=>b.uuid===x.source);
 if(!a?.isOwner||!source?.testUserPermission(msg.author,'OWNER'))return;
 const owner=game.users.activeGM??game.users.find(u=>u.active&&a.testUserPermission(u,'OWNER'));
 const e=defense(a,'evade');
 if(e&&owner?.id===game.user.id&&e.id===x.id)await consume(e);
});
