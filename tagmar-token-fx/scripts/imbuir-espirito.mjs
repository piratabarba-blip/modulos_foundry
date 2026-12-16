import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {activeWeaponEnchantments,resolveWeaponIds} from './armas-encantadas-effects.mjs';

const key='spiritImbuements',flag='flags.'+MODULE_ID+'.'+key;
const status='flags.'+MODULE_ID+'.castRequest.status';
const getTimer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const table=actor=>structuredClone(actor.getFlag(MODULE_ID,key)??{});
const suffix=actor=>actor.type==='NPC'?'_npc':'';
const esc=value=>foundry.utils.escapeHTML(String(value));
const activeBatch=entry=>entry.end>(entry.clock==='world'?game.time.worldTime:calendarNow(game)??Infinity);
const distance=(scene,a,b)=>Math.hypot(a.object.center.x-b.object.center.x,a.object.center.y-b.object.center.y)*scene.grid.distance/scene.grid.size;
const shape=doc=>doc?.object&&doc.actor;

export function limitImbuementRecovery(actor,changes){
  const held=Object.values(table(actor)).filter(activeBatch).reduce((total,batch)=>({
    ef:total.ef+Math.ceil(batch.weapons.length/batch.group),
    karma:total.karma+batch.karma
  }),{ef:0,karma:0});
  for(const resource of ['ef','karma']){
    if(!held[resource])continue;
    const name=resource+suffix(actor),path='system.'+name+'.value',current=actor.system[name];
    const flat=Object.hasOwn(changes,path),requested=flat?changes[path]:foundry.utils.getProperty(changes,path);
    if(!Number.isFinite(Number(requested))||!Number.isFinite(current?.value)||!Number.isFinite(current.max)||requested<=current.value)continue;
    const value=Math.min(requested,Math.max(current.value,current.max-held[resource]));
    if(flat)changes[path]=value;
    else foundry.utils.setProperty(changes,path,value);
  }
}

function weaponEffect(weapon,caster){
  return weapon.actor.effects.find(effect=>{
    const state=getTimer(effect)?.spiritImbuement;
    return !effect.disabled&&!getTimer(effect)?.expired&&state?.caster===caster&&state.weapon===weapon.uuid;
  });
}

export async function resolveImbuement({item,c,source,scene,sender,message,request,karma,pay,applyMarker}){
  const actor=item.actor,level=c.reviewedLevel,profile=c.imbueSpirit;
  const tokens=(request.weaponTokens??[]).map(id=>scene.tokens.get(id)).filter(token=>
    shape(token)&&(sender.isGM||!token.hidden)&&distance(scene,source,token)<=2.00001);
  const weapons=resolveWeaponIds(tokens,actor,request.weaponEnchantments,100);
  if(profile.action==='cleanse'){
    const effects=weapons.map(weapon=>weaponEffect(weapon,actor.uuid));
    if(effects.some(effect=>!effect))throw Error('Escolha somente armas com seus símbolos ativos.');
    await message.update({[status]:'running'});
    for(const effect of effects)await unbind(effect,{voluntary:true});
    await message.update({[status]:'done',content:'<p>Símbolos apagados de '+effects.length+' arma(s).</p>'});
    return;
  }
  if(!karma)throw Error('Informe o Karma do ritual.');
  if(weapons.some(weapon=>activeWeaponEnchantments(weapon).some(entry=>entry.kind==='imbue-spirit')))
    throw Error('Apague primeiro os símbolos de Imbuir Espírito já ativos nas armas.');
  const ef='ef'+suffix(actor),points=Math.ceil(weapons.length/profile.group),gold=weapons.length*(profile.gold??level);
  const current=actor.system[ef]?.value,money=actor.system.dinheiro?.mo;
  if(!Number.isFinite(current)||current<points)throw Error('O ritual exige '+points+' EF disponível.');
  if(Number.isFinite(money)&&money<gold)throw Error('O ritual exige '+gold+' moeda(s) de ouro.');
  const time=calendarNow(game),clock=time===null?'world':'tagmar',end=(time??game.time.worldTime)+(profile.effectDays??30)*86400;
  const id=message.id,entry={weapons:weapons.map(weapon=>weapon.uuid),group:profile.group,level,karma:karma.spent,clock,end};
  const marks=[];
  await message.update({[status]:'running'});
  try{
    for(const weapon of weapons){
      const detail={id,weapon:weapon.uuid,caster:actor.uuid};
      if(!await applyMarker(weapon.actor,item,{
        reviewedLevel:level,duration:profile.effectDays??30,unit:'days',markerKey:'imbuir-espirito-'+weapon.id,
        effectName:item.name+' · '+weapon.name,effectNote:'Arma mágica +'+profile.bonus+'.',
        spiritImbuement:detail,weaponEnchantment:{kind:'imbue-spirit',id:weapon.id,spellUuid:item.uuid,column:profile.bonus,damage:profile.bonus}
      },null,id,message.whisper,{clock,endsAt:end,castKarma:karma.spent}))throw Error('Não foi possível marcar '+weapon.name+'.');
      const mark=weaponEffect(weapon,actor.uuid);
      if(!mark)throw Error('O encantamento da arma não foi encontrado.');
      marks.push(mark);
    }
    await pay(actor,karma,{['system.'+ef+'.value']:current-points,[flag]:{...table(actor),[id]:entry},
      ...(Number.isFinite(money)?{'system.dinheiro.mo':money-gold}:{})});
  }catch(error){
    for(const effect of marks)await effect.delete({tagmarImbuement:true});
    await message.update({[status]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
    return;
  }
  await message.update({[status]:'done',content:'<p>'+weapons.map(weapon=>esc(weapon.name)).join(', ')+
    ' · bônus mágico +'+profile.bonus+' por '+(profile.effectDays??30)+' dias. Custos: '+karma.spent+' Karma, '+points+' EF e '+gold+' m.o.</p>'});
}

async function unbind(effect,{voluntary=false,alreadyRemoved=false}={}){
  const data=getTimer(effect),row=data?.spiritImbuement;
  if(!row)return;
  if(!alreadyRemoved)await effect.delete({tagmarImbuement:true});
  const actor=await fromUuid(row.caster);
  if(!actor)return;
  const entries=table(actor),entry=entries[row.id];
  if(!entry?.weapons.includes(row.weapon))return;
  entry.weapons=entry.weapons.filter(uuid=>uuid!==row.weapon);
  if(!entry.weapons.length)delete entries[row.id];
  // Substitui o registro aninhado inteiro para não reaparecerem lotes removidos.
  const patch=entry.weapons.length?{[flag+'.'+row.id+'.weapons']:entry.weapons}:{[flag+'.-='+row.id]:null};
  await actor.update(patch);
  if(voluntary||!activeBatch(entry))return;
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper:game.users.filter(user=>user.isGM).map(user=>user.id),
    content:'<p>'+esc(effect.name)+' foi rompido. Escolha a perda de '+entry.level+' Karma ou '+entry.level+' EF.</p>',
    flags:{[MODULE_ID]:{spiritImbuementPenalty:{actor:actor.uuid,amount:entry.level}}}
  });
}

async function expireBatches(actor){
  for(const [id,batch] of Object.entries(table(actor))){
    if(activeBatch(batch))continue;
    await actor.update({[flag+'.-='+id]:null});
  }
}

export function registerImbuements(enqueue,activeGM){
  const interrupted=(effect,options={})=>{
    if(!activeGM()||options.tagmarImbuement||!getTimer(effect)?.spiritImbuement)return;
    void enqueue(()=>unbind(effect,{alreadyRemoved:true,voluntary:getTimer(effect)?.expired===true}));
  };
  Hooks.on('deleteActiveEffect',(effect,options)=>interrupted(effect,options));
  Hooks.on('updateActiveEffect',(effect,changes,options)=>{
    if(changes.disabled===true)interrupted(effect,options);
  });
  Hooks.on('deleteItem',item=>{
    if(!activeGM()||!item.actor)return;
    const marks=item.actor.effects.filter(effect=>getTimer(effect)?.spiritImbuement?.weapon===item.uuid);
    if(marks.length)void enqueue(async()=>{for(const effect of marks)await unbind(effect);});
  });
  const closeOnDeath=actor=>{
    if(!activeGM()||!actor?.statuses?.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))return;
    void enqueue(async()=>{
      for(const batch of Object.values(table(actor)))for(const uuid of batch.weapons){
        const weapon=await fromUuid(uuid),effect=weapon&&weaponEffect(weapon,actor.uuid);
        if(effect)await unbind(effect,{voluntary:true});
      }
      await expireBatches(actor);
    });
  };
  Hooks.on('updateActor',closeOnDeath);
  Hooks.on('createActiveEffect',effect=>closeOnDeath(effect.parent));
  Hooks.on('updateActiveEffect',effect=>closeOnDeath(effect.parent));
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    if(!activeGM()||!html?.append)return;
    const penalty=message.getFlag(MODULE_ID,'spiritImbuementPenalty');
    if(!penalty||penalty.paid)return;
    for(const resource of ['karma','ef']){
      const button=document.createElement('button');
      button.type='button';button.textContent=resource==='ef'?'Perder EF':'Pagar Karma';
      button.addEventListener('click',()=>{void enqueue(async()=>{
        if(!activeGM()||message.getFlag(MODULE_ID,'spiritImbuementPenalty')?.paid)return;
        const actor=await fromUuid(penalty.actor),name=actor&&resource+suffix(actor),balance=actor?.system[name]?.value;
        if(!Number.isFinite(balance)||resource==='karma'&&balance<penalty.amount)throw Error('Karma insuficiente. Aplique a perda em EF.');
        await actor.update({['system.'+name+'.value']:balance-penalty.amount});
        await message.setFlag(MODULE_ID,'spiritImbuementPenalty',{...penalty,paid:resource});
      });});
      html.append(button);
    }
  });
}

