import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const root='flags.'+MODULE_ID+'.spellTimer';
const colorOrder=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
const fold=value=>String(value).normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const escape=value=>foundry.utils.escapeHTML(String(value));
export const craftSkills=['Carpintaria','Trabalho em Metal','Trabalhos Manuais'];

export function prepareCraftwork(c,minutes){
  if(!Number.isSafeInteger(minutes)||minutes<1||minutes>500000)
    throw Error('Informe o tempo original em minutos inteiros.');
  if(!craftSkills.includes(c.craftwork.skill))throw Error('Escolha uma habilidade de fabricação.');
  c.duration=Math.ceil(minutes*60/c.craftwork.divisor);
  c.unit='seconds';
  c.craftwork={...c.craftwork,seconds:c.duration};
  c.effectNote+=' '+c.craftwork.skill+' · tempo de trabalho: '+c.duration+' segundos.';
}

export function craftColor(raw,work){
  const index=colorOrder.indexOf(raw);
  if(index<0)return raw;
  if(work.shift&&raw==='verde')return raw;
  const adjusted=work.shift?Math.min(7,index+work.shift):Math.max(index,work.minimum??0);
  return colorOrder[adjusted];
}

function activeCraft(effect){
  const data=timer(effect);
  if(!data?.craftwork||data.expired||effect.disabled||effect.isSuppressed)return false;
  const now=data.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(now)&&now<data.endsAt;
}

export async function interruptDivineCraft(actor){
  const ids=actor.effects.filter(effect=>activeCraft(effect)&&timer(effect).craftwork.interruptible).map(effect=>effect.id);
  if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
}

export function registerCraftwork(){
  const proto=CONFIG.Item.documentClass?.prototype;
  const roll=proto?.rollHabilidade,single=proto?.habToChat,multiple=proto?.habToChat2;
  if(!roll||!single||!multiple||roll.tagmarCraftwork)return;
  const contexts=new Map();
  const key=item=>item.actor?.uuid+':'+item.id;
  const adjust=(item,raw)=>{
    const context=contexts.get(key(item));
    if(!context)return raw;
    const adjusted=craftColor(raw,context.work);
    context.best=Math.max(context.best,colorOrder.indexOf(adjusted));
    return adjusted;
  };
  proto.habToChat=function(raw,...args){return single.call(this,adjust(this,raw),...args);};
  proto.habToChat2=function(count,total,table,remainder){
    if(contexts.has(key(this)))table=table.map(row=>row.map((cell,index)=>index===0?cell:adjustColorOnly(this,cell)));
    return multiple.call(this,count,total,table,remainder);
  };
  function adjustColorOnly(item,color){
    return craftColor(color,contexts.get(key(item)).work);
  }
  const evalHab=proto.evalHab;
  proto.evalHab=function(raw){
    const context=contexts.get(key(this));
    if(context)context.best=Math.max(context.best,colorOrder.indexOf(raw));
    return evalHab.call(this,raw);
  };
  async function withCraftwork(...args){
    if(!this.actor)return roll.apply(this,args);
    const effects=this.actor.effects.filter(activeCraft);
    const kind=fold(this.name);
    const unrelated=effects.filter(effect=>timer(effect).craftwork.interruptible&&fold(timer(effect).craftwork.skill)!==kind);
    if(unrelated.length)await this.actor.deleteEmbeddedDocuments('ActiveEffect',unrelated.map(effect=>effect.id));
    const effect=effects.filter(effect=>!timer(effect).craftwork.completed&&fold(timer(effect).craftwork.skill)===kind)
      .sort((a,b)=>timer(b).reviewedTier-timer(a).reviewedTier)[0];
    if(!effect)return roll.apply(this,args);
    const index=key(this);
    if(contexts.has(index))throw Error('A rolagem de fabricação anterior ainda está em andamento.');
    const work=timer(effect).craftwork,context={work,best:-1};
    contexts.set(index,context);
    try{
      const result=await roll.apply(this,args);
      if(context.best<0)return result;
      const masterpiece=work.masterpiece&&context.best>0;
      const message=masterpiece?'Obra-prima. ':work.masterpiece?'Falha. ':'';
      const difficulty=work.required?' Dificuldade exigida: '+work.required+'.':'';
      const note=message+difficulty+' Tempo de trabalho: '+work.seconds+' segundos.';
      await effect.update({[root+'.craftwork.completed']:true,[root+'.note']:timer(effect).note+' '+message});
      await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:this.actor}),
        content:'<p><strong>'+escape(effect.name)+'</strong> · '+escape(note)+'</p>'});
      return result;
    }finally{contexts.delete(index);}
  }
  withCraftwork.tagmarCraftwork=true;
  proto.rollHabilidade=withCraftwork;
}

