import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {battleInScene} from './battle-grants.mjs';
import {reviewedTiers} from './reviewed-spells.mjs';
import {fireballTiers} from './fireball-rule.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const marker='mana-drain';
const esc=value=>foundry.utils.escapeHTML(String(value));
const norm=value=>String(value??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const now=()=>game.time.worldTime;
const key=(actor,name)=>name+(actor.type==='NPC'?'_npc':'');
const value=(actor,name)=>Number(actor.system[key(actor,name)]?.value)||0;
const max=(actor,name)=>Number(actor.system[key(actor,name)]?.max)||0;
const path=(actor,name)=>'system.'+key(actor,name)+'.value';
const room=actor=>Math.max(0,max(actor,'karma')-value(actor,'karma'));
const patch='flags.'+MODULE_ID+'.spellTimer.manaDrainState';
const knownToken=(token,sender)=>token?.object&&token.actor&&(sender.isGM||!token.hidden);
const distance=(scene,a,b)=>Math.hypot(a.object.center.x-b.object.center.x,a.object.center.y-b.object.center.y)*scene.grid.distance/scene.grid.size;

function nearContact(scene,a,b,data){
  if(data?.contactReach==null)return distance(scene,a,b)<=2.00001;
  const unit=scene.grid.size;
  const axis=(key,size)=>Math.max(0,Math.abs(a.object.center[key]-b.object.center[key])-(a[size]+b[size])*unit/2);
  return Math.hypot(axis('x','width'),axis('y','height'))*scene.grid.distance/unit<=data.contactReach+0.00001;
}
function current(actor){
  return actor.effects.find(effect=>{
    const data=timer(effect);
    return !effect.disabled&&!data?.expired&&data?.markerKey===marker&&data.manaDrainState?.end>now();
  });
}
const armed=entry=>['prepare','guard'].includes(entry?.kind)&&entry.deadline>now();

export function drainLifePlan(target,cap,ratio=10){
  const karma=Math.min(cap,Math.max(0,value(target,'karma')));
  const eh=Math.min(cap-karma,Math.max(0,value(target,'eh')));
  const fromEF=Math.max(0,cap-karma-eh);
  return {karma,eh,ef:Math.ceil(fromEF/ratio),total:karma+eh+fromEF};
}
async function credit(actor,amount){
  if(amount>0)await actor.update({[path(actor,'karma')]:Math.min(max(actor,'karma'),value(actor,'karma')+amount)});
}

async function transferLiving(actor,target,cap,force,whisper,ratio){
  if(cap<=0)return {applied:false,total:0,result:'Karma do evocador já está no máximo.'};
  const save=await spellResistance(target,force,'Magía',{whisper});
  if(save?.success!==false)return {applied:false,total:0,result:save?.success?'Alvo passou na RM.':'Confira a RM na mesa.'};
  const loss=drainLifePlan(target,Math.min(cap,room(actor)),ratio);
  const changes={};
  for(const resource of ['karma','eh','ef'])if(loss[resource])changes[path(target,resource)]=value(target,resource)-loss[resource];
  if(loss.total){
    await target.update(changes);
    await credit(actor,loss.total);
  }
  return {applied:true,total:loss.total,result:loss.total+' Karma absorvido'+(loss.eh||loss.ef?' · '+loss.eh+' EH e '+loss.ef+' EF drenadas.':'.')};
}

async function transferObject(actor,held,detail,cap){
  const custom=held.getFlag(MODULE_ID,'storedMana');
  const focus=String(held.getFlag(MODULE_ID,'manaFocusOwner')??(String(detail).startsWith('Actor.')?detail:''));
  if(focus){
    const owner=await fromUuid(focus);
    if(!owner?.system||owner.uuid===actor.uuid)throw Error('Confira o dono do focus. Informe o UUID da ficha do dono.');
    const remaining=Math.max(0,value(owner,'karma')),take=Math.min(remaining,room(actor),cap);
    if(take)await owner.update({[path(owner,'karma')]:remaining-take});
    await credit(actor,take);
    if(remaining-take<=0)await held.delete();
    return take+' Karma drenado do dono do focus'+(remaining-take<=0?'. Focus desfeito.':'.');
  }
  const remaining=Number(custom??detail);
  if(!Number.isSafeInteger(remaining)||remaining<=0)throw Error('Informe o Karma gasto originalmente para encantar o objeto.');
  const take=Math.min(remaining,room(actor),cap);
  if(take>=remaining)await held.delete();
  else await held.setFlag(MODULE_ID,'storedMana',remaining-take);
  await credit(actor,take);
  return take+' Karma drenado'+(take>=remaining?'. Objeto desfeito.':'.');
}

function touchedToken(scene,source,sender,name,data){
  const found=scene.tokens.filter(token=>knownToken(token,sender)&&norm(token.name)===norm(name)&&nearContact(scene,source,token,data));
  if(found.length!==1)throw Error('Indique o nome único de um token ao toque.');
  return found[0];
}
function touchedItem(scene,source,sender,request,name,data){
  const candidates=[source,...(request.drainCarriers??[]).map(id=>scene.tokens.get(id))]
    .filter(token=>knownToken(token,sender)&&nearContact(scene,source,token,data));
  const members=new Map(candidates.map(token=>[token.actor.uuid,token.actor]));
  const found=[...members.values()].flatMap(actor=>actor.items.filter(item=>['Pertence','Combate','Defesa'].includes(item.type)&&
    (norm(item.name)===norm(name)||item.uuid===name)));
  if(found.length!==1)throw Error('Escolha um único objeto ao toque. Para outra ficha, marque seu portador.');
  return found[0];
}

async function touchedEnchantment(actor,target,name,amount){
  const found=target.actor.effects.filter(effect=>!effect.disabled&&!timer(effect)?.expired&&norm(effect.name)===norm(name));
  if(found.length!==1)throw Error('Indique um efeito ativo e único no alvo.');
  const effect=found[0],data=timer(effect);
  if(!Number.isFinite(data?.endsAt)||data.condition||data.nonmagicalPower)
    throw Error('Dreno de Mana não absorve encantamentos permanentes ou sem Karma registrado.');
  const old=Number(data.castKarma??data.effectLevel);
  if(!Number.isSafeInteger(old)||old<=0)throw Error('Confira quanto Karma o encantamento contém.');
  const taken=Math.min(old,room(actor),amount);
  if(taken>=old)await effect.delete();
  else if(taken>0)await effect.update({
    ['flags.'+MODULE_ID+'.spellTimer.castKarma']:old-taken,
    ['flags.'+MODULE_ID+'.spellTimer.note']:'Dreno parcial. Restam '+(old-taken)+' pontos de Karma. A mesa ajusta o efeito em curso.'
  });
  await credit(actor,taken);
  return taken+' Karma absorvido. '+(taken>=old?'Encantamento encerrado.':'Restam '+(old-taken)+' pontos de Karma no encantamento.');
}

export async function resolveManaDrain({item,c,record,scene,source,sender,request,message,karma,pay,applyMarker}){
  const actor=item.actor,mode=c.manaDrain,mark=current(actor),data=timer(mark)?.manaDrainState;
  if(mode.kind==='prepare'||mode.kind==='guard'){
    if(mark)throw Error('Encerre o Dreno de Mana existente antes de preparar outro.');
    if(!karma)throw Error('Informe o Karma de Dreno de Mana.');
    const time=now(),fight=battleInScene(scene);
    const state={contactReach:mode.contactReach??null,efRatio:mode.efRatio??10,kind:mode.kind,cap:mode.cap,force:karma.force,level:c.reviewedLevel,
      scene:scene.id,source:source.id,deadline:time+15*(mode.contactTurns??2),end:time+15*(mode.rounds??10),round:fight?.round??0,
      combat:fight?.id??null,whisper:message.whisper};
    await message.update({[status]:'running'});
    await pay(actor,karma);
    await applyMarker(actor,item,{...c,markerKey:marker,effectName:'Dreno de Mana · preparado',manaDrainState:state,
      effectNote:'Prazo do contato em rodadas: '+(mode.contactTurns??2)
    },source.object,message.id,message.whisper,{clock:'world',endsAt:state.end});
    await message.update({[status]:'done',content:'<p>Toque uma criatura, objeto ou encanto em até '+(mode.contactTurns??2)+' rodadas.</p>'});
    return;
  }
  if(!mark||data.level!==c.reviewedLevel)throw Error('Prepare Dreno de Mana no mesmo nível antes de ativar.');
  if(mode.kind==='stop'){
    await mark.delete();
    await message.update({[status]:'done',content:'<p>Concentração encerrada.</p>'});
    return;
  }
  if(!armed(data)||data.scene!==scene.id||data.source!==source.id)throw Error('O prazo de contato terminou.');
  const [name,detail]=String(record?.subject??'').split('|').map(value=>value.trim());
  let reply;
  if(mode.kind==='life'){
    const target=touchedToken(scene,source,sender,name,data);
    if(target.actor.uuid===actor.uuid||value(target.actor,'ef')<=-16)throw Error('Escolha outra criatura viva.');
    const res=await transferLiving(actor,target.actor,data.cap,data.force,message.whisper,data.efRatio);
    await mark.update({name:'Dreno de Mana · contato', [patch]:{...data,kind:'life',target:target.id,tickAt:now(),
      lastRound:battleInScene(scene)?.round??0}});
    reply=res.result;
  }else if(mode.kind==='object'){
    const held=touchedItem(scene,source,sender,request,name,data);
    reply=await transferObject(actor,held,detail,data.cap);
    if(await fromUuid(held.uuid))await mark.update({name:'Dreno de Mana · objeto',[patch]:{...data,kind:'object',item:held.uuid,
      holder:held.actor.uuid,detail,tickAt:now(),lastRound:battleInScene(scene)?.round??0}});
    else await mark.delete();
  }else{
    if(!detail)throw Error('Informe o token e o nome do efeito separados por |.');
    const target=touchedToken(scene,source,sender,name,data);
    reply=await touchedEnchantment(actor,target,detail,data.cap);
    await mark.delete();
  }
  await message.update({[status]:'done',content:'<p>'+esc(reply)+'</p>'});
}

export async function absorbIncomingMana({item,source,token,c,cost,message,castConfiguration}){
  const actor=token.actor,mark=current(actor),data=timer(mark)?.manaDrainState;
  if(!armed(data)||data.kind!=='guard'||data.scene!==token.document.parent.id||data.source!==token.id||
     actor.uuid===source.actor.uuid||!Number.isSafeInteger(cost.spent))return null;
  const take=Math.min(cost.spent,data.cap,room(actor));
  if(take<=0)return null;
  await credit(actor,take);
  await mark.delete();
  const remaining=cost.spent-take;
  if(!remaining)return {blocked:true,description:'Dreno de Mana absorveu o efeito inteiro.'};
  const tiers=fireballTiers(item)??reviewedTiers(item);
  const tier=tiers?.filter(level=>level<=remaining&&level<=(c.fireballLevel??c.reviewedLevel)).at(-1);
  let revised;
  if(tier)try{
    revised=castConfiguration(item,tier,message.getFlag(MODULE_ID,'castRequest')?.variant);
  }catch{}
  if(!revised?.enabled)return {blocked:true,description:'Dreno de Mana absorveu '+take+' Karma. A mesa resolve os '+remaining+' restantes.'};
  const force=Math.max(1,cost.force-take);
  return {config:{...revised,fa:force},cost:{...cost,force}};
}

export function registerManaDrain(enqueue,activeGM){
  const update=()=>{if(!activeGM())return;
    const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
    for(const scene of game.scenes)for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
    void enqueue(async()=>{
      for(const actor of actors.values()){
        const effect=current(actor),data=timer(effect)?.manaDrainState;
        if(!data)continue;
        if(['prepare','guard'].includes(data.kind)){
          if(data.deadline<=now())await effect.delete();
          continue;
        }
        const scene=game.scenes.get(data.scene),source=scene?.tokens.get(data.source),fight=scene&&battleInScene(scene);
        const elapsed=now()-data.tickAt>=15,advanced=fight&&fight.id===data.combat&&fight.round>data.lastRound;
        if(!elapsed&&!advanced)continue;
        if(!source?.object||room(actor)<=0||value(actor,'ef')<=-16){await effect.delete();continue;}
        let result;
        if(data.kind==='life'){
          const target=scene.tokens.get(data.target);
          if(!target?.object||!nearContact(scene,source,target,data)||value(target.actor,'ef')<=-16){await effect.delete();continue;}
          result=(await transferLiving(actor,target.actor,data.cap,data.force,data.whisper,data.efRatio)).result;
        }else{
          const object=await fromUuid(data.item);
          const near=scene.tokens.some(token=>token.actor?.uuid===data.holder&&token.object&&nearContact(scene,source,token,data));
          if(!object||!near){await effect.delete();continue;}
          result=await transferObject(actor,object,data.detail,data.cap);
          if(!await fromUuid(data.item)){await effect.delete();continue;}
        }
        await effect.update({[patch+'.tickAt']:now(),[patch+'.lastRound']:fight?.round??0});
        if(result)await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor,token:source}),whisper:data.whisper,
          content:'<p>Dreno de Mana · '+esc(result)+'</p>'});
      }
    });
  };
  Hooks.on('updateWorldTime',update);
  Hooks.on('updateCombat',(_battle,changes)=>{if(Number.isInteger(changes.round))update();});
}
