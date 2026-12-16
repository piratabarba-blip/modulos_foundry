import {MODULE_ID,edgeDistance} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const path='flags.'+MODULE_ID+'.',key='martyrdom',status=path+'castRequest.status';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const state=actor=>actor?.getFlag(MODULE_ID,key);
const rock=()=>CONFIG.specialStatusEffects?.DEFEATED??'dead';
const active=(actor,data=state(actor))=>{
  if(!data)return false;
  const clock=data.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(clock)&&clock<data.ends&&actor.effects.some(effect=>!effect.disabled&&
    !timer(effect)?.expired&&timer(effect)?.martyrdom===data.id);
};
const pool=(actor,name)=>name+(actor.type==='NPC'?'_npc':'');
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=text=>foundry.utils.escapeHTML(String(text));
const allActors=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const units={EH:'eh',EF:'ef'};
const square=(token,other,radius)=>{
  const a=token&&center(token),b=other&&center(other);
  return a&&b&&distance(a,b)<=token.parent.grid.size/token.parent.grid.distance*radius+0.001;
};

function mayProtect(scene,owner,token,data){
  const source=scene.tokens.get(data.source);
  if(!source?.actor||source.actor.uuid!==owner.uuid)return false;
  if(data.fx){
    if(token.actor.uuid===owner.uuid)return true;
    if(!data.protectAllies||edgeDistance(scene,source,token)>data.radius+0.001||data.unjust.includes(token.actor.uuid))return false;
  }else if(!square(source,token,data.radius))return false;
  return token.actor.uuid===owner.uuid||data.allies.includes(token.actor.uuid)||source.disposition!==0&&source.disposition===token.disposition;
}
function protector(token){
  const scene=token?.parent;
  if(!scene)return null;
  const candidates=scene.tokens.map(entry=>entry.actor).filter(actor=>active(actor)&&mayProtect(scene,actor,token,state(actor)));
  return candidates.sort((a,b)=>state(b).level-state(a).level||state(a).starts-state(b).starts)[0]??null;
}

export function martyrDamageOn(item,target,scene,result){
  const data=state(item.actor);
  if(!active(item.actor,data)||data.weapon!==item.id||scene?.id!==data.scene||result.critical||result.percent<25)return 0;
  const source=scene.tokens.get(data.source);
  const adversary=data.fx||data.unjust.includes(target.uuid)||scene.tokens.some(token=>token.actor?.uuid===target.uuid&&
    [1,-1].includes(source?.disposition)&&token.disposition===-source.disposition);
  return adversary?data.damage[Math.min(3,Math.floor(result.percent/25)-1)]:0;
}

export const martyrWeapons=actor=>actor?.items.filter(entry=>entry.type==='Combate'&&entry.system.tipo&&entry.system.tipo!=='MAG')??[];

export function martyrFields(actor,isGM,fx=false){
  const weapons=martyrWeapons(actor);
  return '<label>'+(fx?'Ataque com bônus':'Arma do sacerdote')+'<select data-record-subject>'+ 
    (fx?'<option value="none">Sem bônus de dano</option>':
    (weapons.length===1?'':'<option value="">'+(weapons.length?'Escolha a arma':'Nenhuma arma na ficha')+'</option>'))+
    weapons.map(w=>'<option value="'+esc(w.id)+'">'+esc(w.name)+'</option>').join('')+'</select></label>'+
    (fx?'':'<p>Pré-requisitos: Cobertura 10 e Bravura 10.</p>')+
    (isGM?'<details><summary>Aliados e inimigos da Justiça (opcional)</summary><label>Aliados na cena<input data-martyr-allies></label><label>Inimigos da Justiça na cena<input data-martyr-enemies></label><small>Separe os nomes por vírgula.</small></details>':'');
}

function alliesAndEnemies(scene,lists){
  return lists.map(group=>(group??'').split(',').map(value=>value.trim()).filter(Boolean).map(name=>{
    const matches=scene.tokens.filter(token=>token.actor&&fold(token.name)===fold(name));
    if(matches.length!==1)throw Error('Use o nome único de cada aliado ou inimigo da Justiça na cena.');
    return matches[0].actor.uuid;
  }));
}

export async function invokeMartyrdom({item,c,source,scene,record,message,karma,pay,applyMarker,sender}){
  const actor=item.actor;
  if(!karma||state(actor)||actor.statuses.has(rock()))throw Error('O sacerdote precisa estar vivo, livre de Martírio e ter Karma.');
  const rule=c.martyrdom;
  if(!rule.fx)for(const name of ['cobertura','bravura'])if(!actor.items.some(entry=>entry.type==='Magia'&&fold(entry.name)===name&&Number(entry.system.nivel)>=10))
    throw Error('Martírio exige Cobertura 10 e Bravura 10.');
  const [weapon,...groups]=String(record?.subject??'').split('|').map(text=>text.trim());
  const weapons=martyrWeapons(actor);
  const identified=weapons.find(entry=>entry.id===weapon);
  const matches=rule.fx&&weapon==='none'?[{id:null}]:identified?[identified]:weapons.filter(entry=>fold(entry.name)===fold(weapon));
  if(matches.length!==1||groups.length>2||groups.length&&!sender.isGM)throw Error('Informe uma arma única. A mestragem pode acrescentar aliados e inimigos da Justiça.');
  const [allies=[],unjust=[]]=alliesAndEnemies(scene,groups);
  if(allies.some(uuid=>unjust.includes(uuid)))throw Error('Uma ficha não pode ser aliada e inimiga no mesmo Martírio.');
  const now=calendarNow(game),starts=now??game.time.worldTime;
  const span=c.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400}[c.unit]??15);
  const column=rule.fx?rule.column+(rule.karma?karma.spent:0):karma.spent;
  const passive=!rule.fx||rule.passive;
  const data={id:message.id,scene:scene.id,source:source.id,level:c.reviewedLevel,starts,ends:starts+span,
    fx:!!rule.fx,protectAllies:rule.allies??true,
    clock:now===null?'world':'tagmar',weapon:matches[0].id,radius:c.martyrdom.radius,damage:c.martyrdom.damage,
    allies,unjust,eh:0,ef:0,whisper:message.whisper};
  let effect;
  try{
    await applyMarker(actor,item,{...c,markerKey:data.id,martyrdomState:data.id,combatModifier:column,braveryWard:rule.ward??100,
      spiritPassive:passive?{category:actor.system.d_passiva?.categoria,value:actor.system.d_passiva?.valor}:null,
      attackAugment:data.weapon?{weaponId:data.weapon,mundane:false}:null,effectNote:(passive?'Defesa passiva. ':'')+'Recebe o dano adiado ao terminar. A mesa conduz a atenção dos inimigos.'},
      source.object,message.id,message.whisper);
    effect=actor.effects.find(entry=>timer(entry)?.martyrdom===data.id);
    if(!effect)throw Error('Martírio não ficou ativo na ficha.');
    await pay(actor,karma,{[path+key]:data});
  }catch(error){
    if(effect)await effect.delete();
    throw error;
  }
  await message.update({[status]:'done',content:'<p>Martírio '+c.reviewedLevel+' · '+(data.protectAllies?'raio '+data.radius+' m':'pessoal')+' · '+span+
    ' s · ajuste de ataque: '+column+'. '+esc(c.note??'A mesa conduz os adversários livres de combate corpo a corpo.')+'</p>'+
    '<label>Valor a adiar <input type=number min=1 step=1 data-martyr-amount></label>'+
    '<label>Reserva <select data-martyr-resource><option value=EH>EH</option><option value=EF>EF</option></select></label>'+
    '<button type=button data-martyr-manual>Registrar dano de fora do fluxo</button>'});
}

const losses=new WeakMap();
function recordLoss(owner,requestId,amount,kind){
  const prior=losses.get(owner)??Promise.resolve();
  const next=prior.catch(()=>{}).then(async()=>{
    const old=state(owner);
    if(old?.id!==requestId)throw Error('O Martírio correspondente já foi encerrado.');
    const resource=units[kind];
    await owner.setFlag(MODULE_ID,key,{...old,[resource]:old[resource]+amount});
    return true;
  });
  losses.set(owner,next);
  return next;
}

function hitSplit(actor,{valor,isCritico}){
  const eh=Math.max(0,Number(actor.system[pool(actor,'eh')]?.value)||0);
  if(!isCritico&&eh>0)return {kind:'EH',amount:Math.min(eh,valor)};
  const armor=isCritico&&!(actor.system.v_base>0)?0:Math.max(0,Number(actor.system.absorcao?.value)||0);
  return {kind:'EF',amount:Math.max(0,valor-armor),absorb:Math.min(armor,valor)};
}

async function addDamageCard(owner,target,data,damage){
  const whisper=[...new Set([game.user.id,...game.users.filter(user=>user.isGM).map(user=>user.id)])];
  return ChatMessage.create({whisper,content:'<p>Martírio adiou dano de '+esc(target.name)+'.</p>',
    flags:{[MODULE_ID]:{martyrDamage:{owner:owner.uuid,scene:target.parent.id,target:target.id,original:data.id,
      amount:damage.amount,resource:damage.kind}}}});
}

export function registerMartyrdom(enqueue,isGM){
  const proto=CONFIG.Actor.documentClass.prototype,original=proto._aplicarDano;
  if(typeof original==='function')proto._aplicarDano=async function(damage,token){
    const doc=token?.document??(token?.documentName==='Token'?token:null);
    const numeric=Number(damage?.valor),scene=canvas?.scene;
    const target=doc??scene?.tokens.find(entry=>entry.actor?.uuid===this.uuid);
    const owner=!damage?.isCura&&numeric>0&&Number.isFinite(numeric)&&target?.actor?.uuid===this.uuid&&protector(target);
    if(!owner)return original.call(this,damage,token);
    const split=hitSplit(this,{...damage,valor:numeric}),data=state(owner);
    if(split.amount>0){
      if(owner.isOwner)await recordLoss(owner,data.id,split.amount,split.kind);
      else await addDamageCard(owner,target,data,split);
    }
    if(split.absorb>0)await this.update({'system.absorcao.value':Math.max(0,Number(this.system.absorcao.value)-split.absorb)});
    return true;
  };
  Hooks.on('createChatMessage',message=>{
    const request=message.getFlag(MODULE_ID,'martyrDamage');
    if(!request||!isGM())return;
    void enqueue(async()=>{
      const {scene,owner,target,original,amount,resource}=request;
      const map=game.scenes.get(scene),hit=map?.tokens.get(target),priest=await fromUuid(owner),data=state(priest);
      const sender=game.users.get(message.author?.id??message.user?.id);
      if(!(sender&&hit?.actor?.testUserPermission(sender,'OWNER')&&data?.id===original&&active(priest,data)&&
        mayProtect(map,priest,hit,data)&&Object.hasOwn(units,resource)&&Number.isFinite(amount)&&amount>0))return;
      await recordLoss(priest,original,amount,resource);
      await message.update({content:'<p>Martírio · '+amount+' de '+resource+' registrados para o sacerdote.</p>'});
    });
  });
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const actor of allActors().values()){
        let data=state(actor);
        if(!data||active(actor,data))continue;
        await losses.get(actor);
        data=state(actor);
        if(!data||active(actor,data))continue;
        const eh=Number(actor.system[pool(actor,'eh')]?.value)||0,ef=Number(actor.system[pool(actor,'ef')]?.value)||0;
        const removedEH=Math.min(eh,data.eh),physical=data.ef+Math.max(0,data.eh-removedEH);
        const update={[path+'-='+key]:null};
        if(removedEH)update['system.'+pool(actor,'eh')+'.value']=eh-removedEH;
        if(physical)update['system.'+pool(actor,'ef')+'.value']=ef-physical;
        await actor.update(update);
        await ChatMessage.create({whisper:data.whisper,content:'<p>Martírio terminou. '+esc(actor.name)+
          ' recebeu '+removedEH+' de dano na EH e '+physical+' de dano na EF.</p>'});
      }
    });
  };
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('canvasReady',sweep);
  Hooks.on('deleteActiveEffect',effect=>{if(timer(effect)?.martyrdom)sweep();});
  Hooks.on('updateActiveEffect',effect=>{if(effect.disabled&&timer(effect)?.martyrdom)sweep();});
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const button=html.querySelector('[data-martyr-manual]');
    if(!button||!game.user.isGM)return;
    button.addEventListener('click',async()=>{
      const amount=html.querySelector('[data-martyr-amount]').valueAsNumber,resource=html.querySelector('[data-martyr-resource]').value;
      const target=[...game.user.targets][0]?.document,request=message.getFlag(MODULE_ID,'castRequest'),item=request&&await fromUuid(request.itemUuid);
      if(!Number.isSafeInteger(amount)||amount<=0||game.user.targets.size!==1||!item?.actor)return;
      const data=state(item.actor);
      if(!active(item.actor,data)||!mayProtect(target.parent,item.actor,target,data))return;
      await addDamageCard(item.actor,target,data,{amount,kind:resource});
    });
  });
}

