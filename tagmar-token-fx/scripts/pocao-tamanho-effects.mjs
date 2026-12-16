import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const path='flags.'+MODULE_ID+'.spellTimer';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const time=state=>state.clock==='world'?game.time.worldTime:calendarNow(game);
const isSize=effect=>effect?.sizePotion;

export function sizePotionFields(effect){
  if(!isSize(effect))return '';
  const mode=effect.sizePotion.mode;
  return (mode==='both'?'<label>Efeito da dose<select name=sizeChoice><option value="">Aleatório se a dose for desconhecida</option><option value=grow>Crescer</option><option value=shrink>Encolher</option></select></label>':'')+
    (!effect.sizePotion.edited&&mode!=='grow'?'<label>Altura em metros se a ficha estiver em branco<input type=number name=sizeHeight min=0.01 max=100 step=0.01></label>':'');
}

export function potionSizeEffect(actor){
  return Array.from(actor?.effects??[]).find(effect=>{
    const state=timer(effect),now=state?time(state):null;
    return !effect.disabled&&!effect.isSuppressed&&!state?.expired&&(state?.sizePotion||state?.sizePotionPending)&&
      Number.isFinite(now)&&now<state.endsAt;
  });
}

function height(value){
  const text=String(value??'').trim().toLowerCase().replace(',','.');
  if(!/^\d+(?:\.\d+)?\s*(?:m|cm)?$/.test(text))return NaN;
  return Number.parseFloat(text)/(text.endsWith('cm')?100:1);
}

export function validateSizePotion(effect,actor,request){
  if(potionSizeEffect(actor))throw Error('A ficha já está sob uma Poção do Tamanho.');
  if(effect.sizePotion.edited)return;
  if(effect.sizePotion.mode==='grow'||effect.sizePotion.mode==='both'&&request.sizeChoice==='grow')return;
  const meters=height(actor.system.altura);
  if(!Number.isFinite(meters)&&!(Number.isFinite(request.sizeHeight)&&request.sizeHeight>0))
    throw Error('Informe a altura da ficha para aplicar encolhimento.');
}

export async function queueSizePotion({effect,actor,source,level,data,message,request,token,applyMarker}){
  let mode=effect.sizePotion.mode;
  if(mode==='both'){
    if(request.sizeChoice&&['grow','shrink'].includes(request.sizeChoice))mode=request.sizeChoice;
    else{
      const choice=await new Roll('1d2').evaluate();
      mode=choice.total===1?'grow':'shrink';
      await choice.toMessage({whisper:message.whisper,flavor:'Poção do Tamanho · '+(mode==='grow'?'crescimento':'encolhimento')});
    }
  }
  if(!effect.sizePotion.edited&&mode==='shrink'){
    const recorded=height(actor.system.altura),meters=Number.isFinite(recorded)?recorded:request.sizeHeight;
    if(!Number.isFinite(meters)||meters<=0)throw Error('Informe a altura da ficha para aplicar encolhimento.');
    if(meters>3)return 'O encolhimento só funciona em criaturas de até 3 m.';
  }
  if(effect.sizePotion.rm!==false){
    const result=await spellResistance(actor,data.fa,'Magía',{whisper:message.whisper,card:message,token});
    if(typeof result?.success!=='boolean')throw Error('A RM da poção não retornou resultado.');
    if(result.success)return actor.name+' passou na RM.';
  }
  const config=effect.sizePotion,rounds=config.transition??1;
  const size={...(config.edited?{...config.options[mode],edited:true}:config),mode,seconds:effect.seconds,tokenUuid:token?.document?.uuid??null,whisper:[...message.whisper]};
  if(!rounds){
    await applySize(actor,source,level,size,message.id,applyMarker);
    return actor.name+(mode==='grow'?' aumentou':' diminuiu')+' de tamanho.';
  }
  await applyMarker(actor,source,{
    effectName:'Poção do Tamanho · transformação começando',reviewedLevel:level,
    useKey:'pocao-tamanho-preparo',duration:rounds,unit:'rounds',effectNote:'Mudança após '+rounds+' rodada(s).',
    sizePotionPending:{...size,doseId:message.id}
  },token,message.id,message.whisper);
  return actor.name+' muda de tamanho em '+rounds+' rodada(s).';
}

export async function finishSizePotion(actor,effect,state,applyMarker){
  if(state.sizePotionPending.finished)return;
  await applySize(actor,{uuid:state.source,name:'Poção do Tamanho',img:effect.img},state.effectLevel,state.sizePotionPending,state.sizePotionPending.doseId??effect.id,applyMarker,state.clock);
  await effect.update({[path+'.sizePotionPending.finished']:true});
}

async function applySize(actor,source,level,size,castId,applyMarker,clock){
  const key=actor.type==='NPC'?'ef_npc':'ef';
  const pool=actor.system[key];
  if(![pool?.max,pool?.value].every(Number.isFinite))throw Error('Confira a EF da ficha.');
  const sign=size.mode==='grow'?1:-1,raw=Math.floor(pool.max*(size.efPercent??size.percent)/100);
  const amount=sign<0&&size.edited?Math.min(raw,Math.max(0,pool.value-1)):raw;
  const document=size.tokenUuid?await fromUuid(size.tokenUuid):null;
  const documentActor=document?.actor?.uuid===actor.uuid?document:null;
  const original=documentActor?{x:documentActor.texture.scaleX,y:documentActor.texture.scaleY}:null;
  const factor=1+sign*size.percent/100;
  const scaled=original?{x:original.x*factor,y:original.y*factor}:null;
  const add={attribute:sign>0?'FOR':'AGI',value:size.attribute};
  await applyMarker(actor,source,{
    effectName:sign>0?'Poção do Tamanho · crescimento':'Poção do Tamanho · encolhimento',
    reviewedLevel:level,useKey:'pocao-tamanho',duration:size.seconds,unit:'seconds',resourceMode:'bonuses',
    bonuses:sign>0?[add,{attribute:'EF',value:amount}]:[add],temporaryEF:sign>0?amount:0,strictTemporaryEF:true,
    sizePotion:{mode:size.mode,grade:size.edited?size.grade:size.grade*sign,shrinkEF:sign<0?raw:0,efLoss:sign<0?amount:0,tokenUuid:documentActor?.uuid??null,original,scaled},
    effectNote:(sign>0?'Crescimento':'Encolhimento')+' de '+size.percent+'%. EF '+(sign>0?'+':'−')+amount+'. '+(sign>0&&size.oneHand?'Pode usar arma de duas mãos com uma.':'')
  },documentActor?.object,castId,size.whisper,{clock});
  if(sign<0&&amount)await actor.update({['system.'+key+'.value']:pool.value-amount});
  if(scaled)await documentActor.update({'texture.scaleX':scaled.x,'texture.scaleY':scaled.y},{animate:false});
}

export async function clearSizePotion(effect,state){
  const size=state.sizePotion;
  if(!size||size.restored)return;
  const actor=effect.parent;
  const document=size.tokenUuid?await fromUuid(size.tokenUuid):null;
  if(document&&size.original&&document.texture.scaleX===size.scaled.x&&document.texture.scaleY===size.scaled.y)
    await document.update({'texture.scaleX':size.original.x,'texture.scaleY':size.original.y},{animate:false});
  const lost=size.efLoss??size.shrinkEF;
  if(lost&&actor){
    const suffix=actor.type==='NPC'?'_npc':'',key='ef'+suffix,pool=actor.system[key];
    if([pool?.value,pool?.max].every(Number.isFinite))
      await actor.update({['system.'+key+'.value']:Math.min(Number(actor._source.system[key]?.max??pool.max),pool.value+lost)});
  }
  if(actor?.effects.has(effect.id))await effect.update({[path+'.sizePotion.restored']:true});
}

export function sizeDamageGrade(actor){
  const effect=potionSizeEffect(actor);
  return effect?timer(effect)?.sizePotion?.grade??0:0;
}

export function applySizeDamage(item,result,defensiveGrade=0){
  if(item.type!=='Combate'||item.system.tipo==='MAG'||result.critical||result.percent<=0)return;
  const grade=sizeDamageGrade(item.actor)+defensiveGrade,maximum=Number(item.system.dano?.d100);
  if(!grade||!Number.isFinite(maximum))return;
  const percent=Math.max(0,result.percent+grade*25);
  const listed=Number(item.system.dano?.['d'+percent]);
  result.percent=percent;
  result.damage=percent===0?0:Number.isFinite(listed)?listed:Math.ceil(maximum*percent/100);
}


