import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const root='flags.'+MODULE_ID+'.spellTimer';
const colorOrder=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
const fold=value=>String(value).normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const escape=value=>foundry.utils.escapeHTML(String(value));
export const craftSkills=['Carpintaria','Trabalho em Metal','Trabalhos Manuais'];

function activeBench(effect){
  const t=timer(effect);
  if(!t?.benchFx||t.expired||effect.disabled||effect.isSuppressed)return false;
  if(!Number.isFinite(t.endsAt))return true;
  const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(now)&&now<t.endsAt;
}

export function prepareCraftwork(c,minutes,actor){
  if(!Number.isSafeInteger(minutes)||minutes<1||minutes>500000)
    throw Error('Informe o tempo original em minutos inteiros.');
  if(!c.craftwork.skill?.trim()||!(c.craftwork.divisor>0))throw Error('Confira a habilidade e o divisor do tempo de trabalho.');
  const active=actor?.effects?.filter(activeBench)??[];
  const material=c.craftwork.pair&&active.find(e=>timer(e).useKey==='materiais-preparados');
  const haste=c.craftwork.haste&&active.find(e=>timer(e).benchFx.kind==='haste');
  let seconds=minutes*60/c.craftwork.divisor;
  if(material){
    const bonus=timer(material).benchFx;
    seconds/=bonus.speed;
    c.craftwork={...c.craftwork,materialId:material.id};
    c.effectNote+=' Manipular Materiais: ×'+bonus.speed+'.';
  }
  if(haste){
    const h=timer(haste),now=h.clock==='world'?game.time.worldTime:calendarNow(game);
    const speed=h.benchFx.speed;
    // A aceleração só cobre a parte da tarefa que cabe no prazo restante.
    seconds-=Math.min(seconds/speed,Math.max(0,h.endsAt-now))*(speed-1);
    c.effectNote+=' Segredo de Artífice: ×'+speed+' enquanto houver tempo.';
  }
  c.duration=Math.max(1,Math.ceil(seconds));
  c.unit='seconds';
  c.craftwork={...c.craftwork,seconds:c.duration};
  c.effectNote+=' '+c.craftwork.skill+' · tempo de trabalho: '+c.duration+' segundos.';
}

export function craftColor(raw,work){
  const index=colorOrder.indexOf(raw);
  if(index<0)return raw;
  if(work.shift&&raw==='verde'&&!work.minimum)return raw;
  const adjusted=Math.min(7,Math.max(index+(index===0?0:work.shift??0),work.minimum??0));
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
  proto.habToChat2=function(count,total,table,remainder,...rest){
    if(contexts.has(key(this)))table=table.map(row=>row.map((cell,index)=>index===0?cell:adjustColorOnly(this,cell)));
    return multiple.call(this,count,total,table,remainder,...rest);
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
    const assembly=this.actor.effects.find(e=>activeBench(e)&&timer(e).benchFx.kind==='master'&&fold(timer(e).benchFx.skill)===kind);
    if(!effect&&!assembly)return roll.apply(this,args);
    const index=key(this);
    if(contexts.has(index))throw Error('A rolagem de fabricação anterior ainda está em andamento.');
    const base=effect?timer(effect).craftwork:{};
    const work=assembly?{...base,shift:(base.shift??0)+timer(assembly).benchFx.shift}:base;
    const context={work,best:-1};
    contexts.set(index,context);
    try{
      const result=await roll.apply(this,args);
      if(context.best<0)return result;
      if(assembly&&this.actor.effects.has(assembly.id)){
        const left=(timer(assembly).remainingUses??1)-1;
        if(left>0)await assembly.update({[root+'.remainingUses']:left});
        else await assembly.delete();
      }
      if(!effect||!this.actor.effects.has(effect.id))return result;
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

