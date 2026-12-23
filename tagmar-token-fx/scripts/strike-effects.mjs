import {painImmune} from './stance-techniques.mjs';
import {MODULE_ID as ns} from './core.mjs';
import {colors,moves,shatterPercent,validStrike} from './strike-profiles.mjs';

const esc=v=>foundry.utils.escapeHTML(String(v??''));
const key=(a,k)=>k+(a.type==='NPC'?'_npc':'');
const pool=(a,k)=>Number(a.system[key(a,k)]?.value??0);
const state=e=>e.flags?.[ns]?.strikeEffect;
const active=a=>Array.from(a?.effects??[]).filter(e=>state(e)&&!e.disabled&&!e.isSuppressed);
const get=(a,id)=>active(a).find(e=>state(e).id===id);
function battle(a){
 const includes=c=>c?.started&&c.combatants.some(b=>b.actor?.uuid===a.uuid);
 return includes(game.combat)?game.combat:game.combats.find(includes);
}
const round=c=>c?.round??0;
const tell=(actor,text)=>ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),content:'<p>'+esc(text)+'</p>'});
const dialog=(title,content,actions)=>foundry.applications.api.DialogV2.wait({
 window:{title},position:{width:415},rejectClose:false,content:'<div class="tg-strike">'+content+'</div>',
 buttons:[...actions,{action:'cancel',label:'Cancelar',callback:()=>null}]
});
const option=(id,name)=>'<option value="'+esc(id)+'">'+esc(name)+'</option>';
const select=(name,label,options)=>'<label style="display:grid;gap:4px;margin-bottom:10px">'+label+'<select name="'+name+'">'+options.map(o=>option(...o)).join('')+'</select></label>';
const submit=(label='Aplicar')=>({action:'confirm',label,default:true,callback:(_e,_b,app)=>Object.fromEntries([...app.element.querySelectorAll('.tg-strike [name]')].map(el=>[el.name,el.type==='checkbox'?el.checked:el.value]))});
const change=(key,value,mode=2)=>({key:'system.'+key,mode,value:String(value),priority:mode===1?15:20});
function changes(s){
 const out=[];
 if(s.attack)out.push(change('tagmarFxCombatAdjustment',s.attack));
 if(s.all)out.push(change('tagmarFxCombatAdjustment',s.all),change('tagmarFxSkillAdjustment',s.all));
 if(s.initiative)out.push(change('iniciativa',s.initiative));
 for(const k of ['vb','vbe']){
  if(s.speed!=null)out.push(change(k,s.speed/100,1));
  if(s.fixed!=null)out.push(change(k,s.fixed,5));
 }
 return out;
}
async function mark(a,id,name,opts={}){
 const c=battle(a),s={id,...opts};
 if(opts.minutes)s.ends=game.time.worldTime+60*opts.minutes;
 else if(!s.permanent&&c){
  s.combat=c.id;
  if(s.turns)s.until=c.round+s.turns;
 }
 else if(!s.permanent)ui.notifications.info('Fora de combate, encerre o efeito na aba Combate da ficha.');
 const prev=get(a,id);
 const data={name,img:'icons/svg/combat.svg',flags:{[ns]:{strikeEffect:s}},changes:changes(s)};
 if(s.status&&CONFIG.statusEffects.some(e=>e.id===s.status))data.statuses=[s.status];
 if(prev)await prev.delete();
 return (await a.createEmbeddedDocuments('ActiveEffect',[data]))[0];
}
const danger=(a,fa)=>a._rollResistencia(fa,'Física').then(r=>r?.success===false);
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
export function strikeEntries(item){
 const skill=item.type==='Habilidade',attr=item.system.ajuste?.atributo,out=[];
 for(const e of active(item.actor)){
  const s=state(e);
  const add=(value,degree=false)=>out.push({name:e.name,value,degree,rollColumn:skill&&!degree});
  if(skill&&s.agility&&attr==='AGI')add(s.agility);
  if(s.physical&&(!skill||['FOR','FIS','AGI'].includes(attr)))add(s.physical,true);
  if(skill&&s.hearing&&/escutar|ouvir|usar (os )?sentidos/.test(fold(item.name)))add(s.hearing,true);
  if(!skill&&s.arm&&s.weapon===item.id)add(s.arm);
 }
 return out;
}
export function strikePenalty(a){return active(a).reduce((n,e)=>n+(state(e).all??0),0)}
export async function endStrike(a){
 const e=get(a,'balance');
 if(e)await e.delete();
}
export function unavailable(item){
 return active(item.actor).find(e=>state(e).gear===item.id&&state(e).out)?.name;
}
async function check(a,label,column){
 let rest=Math.min(1000,Math.max(-7,Math.trunc(column)||0)),best=0;
 do{
  const col=Math.min(20,rest),roll=await new Roll('1d20').evaluate();
  const color=game.tagmar.tabela_resol.find(x=>x[0]===col)[roll.total];
  best=Math.max(best,colors.indexOf(color));
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:'<b>'+esc(label)+'</b> · Coluna '+col+' · '+esc(color)});
  rest-=20;
 }while(rest>0);
 return best;
}
const isWeapon=w=>w.type==='Combate'&&w.system.tipo!=='MAG'&&w.system.tipo!=='CD'&&!w.flags?.tagmarSync?.healTarget;
const isShield=w=>w.type==='Defesa'&&/escudo|broquel/.test(fold(w.name));
const equip=a=>a.items.filter(w=>(isWeapon(w)||w.type==='Defesa'&&w.system.equipado)&&!unavailable(w));
export async function dropOnDodge(w){
 if(w.actor.items.has(w.id)&&!unavailable(w))await gearEffect(w.actor,w,'drop-'+w.id,'Desviar · Arma no chão',{out:true});
}
async function gearEffect(a,w,id,title,data){
 const worn=w.type==='Defesa'&&w.system.equipado&&data.out;
 await mark(a,id,title+' · '+w.name,{permanent:true,gear:w.id,worn,...data});
 if(worn)await w.update({'system.equipado':false});
 await tell(a,title+' · '+w.name);
}
async function chip(a,w,r,color,magical){
 const amount=shatterPercent(r,color);
 if(!amount)return;
 const id='wear-'+w.id,old=state(get(a,id)??{});
 const max=magical?r.magic:r.normal;
 const value=Math.min(max,(old?.value??0)+amount);
 const out=value>=max;
 await gearEffect(a,w,id,'Estilhaçar · '+value+'/'+max+'%'+(out?' · Quebrado':''),{value,magical,out});
}
const enchanted=w=>!!state(get(w.actor,'wear-'+w.id)??{})?.magical||Number(w.system.bonus_magico)>0;
export async function selfDamage(weapon,r){
 if(r.self)await chip(weapon.actor,weapon,r,'verde',enchanted(weapon));
}
async function shatter(a,r,color){
 if(!shatterPercent(r,color))return;
 const list=equip(a);
 if(!list.length)return ui.notifications.info('Sem equipamento disponível para Estilhaçar.');
 const shields=list.filter(isShield),armor=list.filter(w=>w.type==='Defesa');
 const first=shields[0]??armor[Math.floor(Math.random()*armor.length)]??list[0];
 const choice=await dialog('Estilhaçar · '+a.name,select('gear','Equipamento atingido',[[first.id,first.name],...list.filter(w=>w!==first).map(w=>[w.id,w.name])])+
  select('magic','Material',[['auto','Usar o registro do item'],['yes','Mágico · '+r.magic+'%'],['no','Comum · '+r.normal+'%']]),[submit()]);
 const w=list.find(w=>w.id===choice?.gear);
 if(w)await chip(a,w,r,color,choice.magic==='auto'?enchanted(w):choice.magic==='yes');
}
export async function disarmCard(item,strike){
 const a=item.actor,rank=await check(a,item.name,strike.fa+strike.params.test);
 if(rank<2)return tell(a,'Desarmar · Sem êxito.');
 const s={...strike,rank};
 await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),flags:{[ns]:{strike:s}},content:
  '<b>Desarmar · '+colors[rank]+'</b><p>Selecione o adversário. Para segurar, é preciso superar a cor.</p><button class="aplicarDano" data-cura="false" data-dano="0">Testar defesa</button>'});
}
async function skillValue(skill){const {skillTest}=await import("/systems/"+game.system.id+"/modules/timedPenalties.mjs");return skillTest(skill).column}
async function disarm(a,s){
 const r=s.params,list=equip(a).filter(w=>isWeapon(w)||isShield(w));
 if(!list.length)return ui.notifications.info('Sem arma ou escudo para soltar.');
 const skill=a.items.find(i=>i.type==='Habilidade'&&fold(i.name)==='malabarismo');
 const choice=await dialog('Desarmar · '+a.name,
  (pool(a,'eh')>0&&!r.improved?'<p>O alvo ainda tem EH. Confirme a exceção em mesa.</p>':'')+
  select('gear','Arma ou escudo',list.map(w=>[w.id,w.name]))+
  select('save','Como segurar',[['for','Força'],...(skill?[[skill.id,'Malabarismo']]:[]),['fail','Falha decidida em mesa'],['pass','Sucesso decidido em mesa']]),[submit('Resolver')]);
 if(!choice)return;
 const w=list.find(w=>w.id===choice.gear);
 if(!w||unavailable(w))return;
 const force=Number(a.system.valor_teste?.FOR||4*Number(a.system.atributos?.FOR||0));
 const test=choice.save==='pass'?8:choice.save==='fail'?-1:await check(a,choice.save==='for'?'Força':'Malabarismo',
  (choice.save==='for'?force:await skillValue(skill))+r.defend);
 if(test>s.rank)return tell(a,'Segurou '+w.name+'.');
 await gearEffect(a,w,'drop-'+w.id,'Desarmar · Caiu a '+r.distance+' m',{out:true});
}
async function limb(a,id,title,amount,turns,random=false){
 const arms=['Esquerdo','Direito'],side=random?arms[Math.floor(Math.random()*2)]:null;
 const choices=a.items.filter(isWeapon).map(w=>[w.id,w.name]);
 const pick=await dialog(title+' · '+a.name,(side?'<p>Braço sorteado · '+side+'</p>':select('side','Braço',arms.map(x=>[x,x])))+
  select('weapon','Ataque com esse braço',[['','Resolver o uso do braço em mesa'],...choices]),[submit()]);
 if(!pick)return;
 const arm=side??pick.side;
 await mark(a,id+arm,title+' · '+arm+' −'+amount,{arm:-amount,weapon:pick.weapon,turns});
}
async function disable(a,s){
 const r=s.params,src=await fromUuid(s.source);
 if(!src)return ui.notifications.warn('Autor do ataque indisponível.');
 const total=s.fa+r.test,loss=Math.max(0,Math.ceil(total/r.divisor)),turns=r.duration;
 const rank=await check(src,'Incapacitar',total);
 if(!rank){
  if(!src.isOwner)return tell(a,'Incapacitar · Aplique −'+loss+' na iniciativa do atacante por '+turns+' rodadas.');
  return mark(src,'backfire-'+foundry.utils.randomID(),'Incapacitar · Iniciativa −'+loss,{initiative:-loss,turns});
 }
 if(rank===1)return;
 const levels=['','','Iniciativa −'+loss,'Todas as colunas −'+loss,'Perna ou asa','Braço −'+loss,'','Atordoamento'];
 const choices=colors.flatMap((c,i)=>i<=rank&&levels[i]?[[String(i),c+' · '+levels[i]]]:[]).reverse();
 const pick=await dialog('Incapacitar · '+a.name,select('result','Resultado até '+colors[rank],choices),[submit()]);
 const id='incap-'+foundry.utils.randomID();
 switch(pick?.result){
  case '2':return mark(a,id,'Incapacitar · Iniciativa −'+loss,{initiative:-loss,turns});
  case '3':return mark(a,id,'Incapacitar · Dor −'+loss,{all:-loss,turns});
  case '4':return mark(a,id,'Incapacitar · Perna ou asa',{leg:true,turns,...(active(a).some(e=>state(e).leg)?{fixed:r.second}:{speed:r.speed})});
  case '5':return limb(a,id,'Incapacitar',loss,turns,true);
  case '7':return mark(a,id,'Incapacitar · Atordoado, pode usar EH',{status:'stunned',turns:r.stunTime});
 }
}
async function dirty(a,s){
 const r=s.params,fail=()=>!r.resist||danger(a,s.fa),title='Golpe Sujo · '+moves[s.move];
 switch(s.move){
  case 'ribs':if(await fail())await mark(a,'ribs',title,{turns:r.ribTime,physical:-r.ribs});break;
  case 'knee':{
   const again=!!get(a,'knee'),fallen=again&&await fail();
   return mark(a,'knee',title,{turns:r.kneeTime,speed:again?0:r.speed,status:fallen?'prone':null});
  }
  case 'elbow':return limb(a,'elbow',title,r.arm,r.armTime);
  case 'taunt':return mark(a,'taunt',title+' −'+r.anger,{attack:-r.anger});
  case 'eyes':{
   const permanent=s.color==='cinza'&&r.permanent;
   if(permanent||await fail())return mark(a,'eyes',title,{status:'blind',...(permanent?{permanent:true}:{minutes:r.blind})});
   break;
  }
  case 'sand':return mark(a,'sand',title+' · Próxima rodada',{turns:1+r.sand+r.partial,start:round(battle(a))+1,total:r.sand});
  case 'groin':if(painImmune(a))return ui.notifications.info('Fúria · imune à dor.');return mark(a,'groin',title+' · Sem atacar ou mover',{speed:0,turns:r.pain+(await fail()?r.more:0)});
  case 'ear':
   if(await fail())await mark(a,'dizzy',title+' · Tontura',{turns:r.dizzyTime,all:-r.dizzy});
   return mark(a,'ear',title+' · Zumbido',{minutes:r.minutes,hearing:r.hearing});
  case 'hair':return mark(a,'hair',title+' · Escapar',{speed:0,escape:r.escape});
  case 'trip':if(r.prone)return mark(a,'trip',title+' · Caído',{status:'prone'});break;
 }
}
export async function resolveStrike(a,s,damage,critical,apply){
 if(!s.params||!validStrike(s.kind,s.params)||!Number.isInteger(s.fa)||!['NPC','Personagem'].includes(a.type))return ui.notifications.warn('Confira a técnica e o alvo.');
 const r=s.params,ef=pool(a,'ef'),eh=pool(a,'eh');
 const physical=critical||eh<=0;
 const abs=critical&&!(a.system.v_base>0)?0:Number(a.system.absorcao?.value??0);
 if(s.kind==='disarm'){
  if(s.rank==null){
   if(physical?damage<=abs:s.percent<r.threshold)return tell(a,'Desarmar · O golpe não alcançou o dano necessário.');
   const src=await fromUuid(s.source);if(!src)return;
   s={...s,rank:await check(src,'Desarmar',s.fa+r.test)};
  }
  if(s.rank>=2)await disarm(a,s);
  return;
 }
 if(s.kind==='dirty'||s.kind==='disable'){
  if(!physical||damage<=abs){
   if(s.kind==='disable')await apply();
   return tell(a,'O golpe não atingiu a EF.');
  }
  if(s.kind==='dirty')return dirty(a,s);
  if(r.keep)await apply(Math.ceil(damage*r.keep/100));
  return disable(a,s);
 }
 await apply();
 if(s.kind==='shatter')return shatter(a,r,s.color);
 if(s.kind==='bleed'&&pool(a,'ef')<ef){
  const old=get(a,'bleed'),c=battle(a),now=round(c);
  const loss=old?state(old).loss+r.increment:r.loss;
  const turns=old&&!r.restart&&state(old).until?Math.max(1,state(old).until-now):r.duration;
  return mark(a,'bleed','Sangramento · −'+loss+' EF por rodada',{turns,loss,last:now});
 }
 if(s.kind==='unbalance'&&(critical||s.percent>=r.threshold)&&(pool(a,'ef')<ef||pool(a,'eh')<eh)){
  if(r.resist&&!await danger(a,s.fa))return;
  const loss=r.loss+(r.byFA?Math.max(0,s.fa):0),c=battle(a);
  const acted=c&&c.turns.findIndex(t=>t.actor?.uuid===a.uuid)<c.turn;
  return mark(a,'balance','Desequilibrar · −'+loss+' até atacar',{attack:-loss,agility:-loss,turns:r.duration+(acted?1:0)});
 }
}

const queues=new WeakMap();
function enqueue(a,run){
 if(!a?.isOwner||game.users.activeGM&&game.users.activeGM.id!==game.user.id)return;
 const next=(queues.get(a)??Promise.resolve()).then(run).catch(err=>console.error('Tagmar · Efeitos ao acertar',err));
 queues.set(a,next);
}
async function tick(a,id,n,end){
 for(const e of a.effects.filter(e=>state(e)?.combat===id)){
  const s=state(e);
  if(end||!n){await e.delete();continue}
  if(s.id==='bleed'&&s.last<n&&!e.disabled&&!e.isSuppressed){
   const times=Math.max(0,Math.min(n,s.until)-s.last);
   if(times){
    const loss=s.loss*times;
    await a.update({['system.'+key(a,'ef')+'.value']:pool(a,'ef')-loss});
    await e.update({['flags.'+ns+'.strikeEffect.last']:n});
    await tell(a,'Sangramento · −'+loss+' EF sem absorção.');
   }
  }
  if(n>=s.until)await e.delete();
  else if(s.id==='sand'&&n>=s.start){
   const full=n<s.start+s.total;
   await e.update({name:full?'Areia · Cegueira total':'Areia · Cegueira parcial',statuses:full&&CONFIG.statusEffects.some(x=>x.id==='blind')?['blind']:[]});
  }
 }
}
if(globalThis.Hooks?.on){
 const advance=(c,end)=>{
  for(const a of new Set(c.combatants.map(b=>b.actor))){
   const n=c.round;enqueue(a,()=>tick(a,c.id,n,end));
  }
 };
 Hooks.on('updateCombat',(c,d)=>{if('round' in d)advance(c,false)});
 Hooks.on('deleteCombat',c=>advance(c,true));
 Hooks.on('deleteCombatant',b=>{if(b.parent)enqueue(b.actor,()=>tick(b.actor,b.parent.id,0,true))});
 const timed=new Set();
 const track=e=>{if(state(e)?.ends)timed.add(e.parent)};
 const expire=()=>{
  for(const a of timed){
   if(!a.effects.some(e=>state(e)?.ends))timed.delete(a);
   else enqueue(a,async()=>{for(const e of a.effects.filter(e=>state(e)?.ends<=game.time.worldTime))await e.delete()});
  }
 };
 Hooks.on('createActiveEffect',track);
 Hooks.on('canvasReady',()=>{
  timed.clear();
  for(const a of new Set([...game.actors,...canvas.tokens.placeables.map(x=>x.actor)])){
   for(const e of a?.effects??[])track(e);
  }
  expire();
 });
 Hooks.on('updateWorldTime',expire);
}
export function renderStrikes(sheet,root){
 const a=sheet.actor,tab=root.querySelector('.tab[data-tab="combate"]');
 if(!tab||tab.querySelector('[data-strikes-active]'))return;
 const box=document.createElement('div');box.dataset.strikesActive='';
 box.style.cssText='display:grid;gap:5px;padding:8px;border:1px solid #ae8161;border-radius:5px;grid-column:1/-1';
 for(const e of active(a)){
  const s=state(e),row=document.createElement('div'),label=document.createElement('span'),button=document.createElement('button');
  row.style.cssText='display:flex;align-items:center;gap:8px';label.style.flex='1';button.type='button';button.style.width='auto';
  label.textContent=e.name+(s.until?' · até a rodada '+(s.until-1):'');
  button.textContent=s.gear?s.id.startsWith('drop-')?'Recolher':'Reparar':'Encerrar';
  button.dataset.removeStrike=s.id;
  button.onclick=async ev=>{
   ev.stopPropagation();button.disabled=true;
   try{
    const w=s.gear&&a.items.get(s.gear);
    await e.delete();
    if(w&&s.worn&&!unavailable(w))await w.update({'system.equipado':true});
   }finally{button.disabled=false}
  };
  row.append(label);
  if(s.escape){
   const skill=a.items.find(i=>i.type==='Habilidade'&&fold(i.name)==='escapar');
   if(skill){
    const test=document.createElement('button');test.type='button';test.style.width='auto';test.textContent='Escapar';
    test.onclick=async()=>{if(await check(a,'Escapar',await skillValue(skill))>=s.escape+1)await e.delete()};
    row.append(test);
   }
  }
  row.append(button);box.append(row);
 }
 if(box.children.length)tab.prepend(box);
}

