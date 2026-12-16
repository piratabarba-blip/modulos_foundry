import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const colors=['branco','amarelo','laranja','vermelho','azul','roxo'];
const name=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const key='serenity';
const resultMaps={
  hearing:new Set(['canção do sono','cancao do sono','cancao do medo','cancao do tormento','cancao do animo','ruidos','silencio','som ensurdecedor']),
  vision:new Set(['cegueira','escuridao','manipulacao de luz','fascinio','ofuscar']),
  smell:new Set(['odor irresistivel','mau cheiro','fedor']),
  touch:new Set(['dor ilusoria']),
  taste:new Set(['alterar paladar'])
};

function effectOf(actor,mode){
  return actor?.effects.find(effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer');
    const now=state?.clock==='world'?game.time.worldTime:calendarNow(game);
    return !effect.disabled&&!effect.isSuppressed&&!state?.expired&&state?.[key]?.mode===mode&&
      (!state.endsAt||now!==null&&state.endsAt>now);
  });
}

function profile(effect){return effect?.getFlag(MODULE_ID,'spellTimer')?.[key];}
function physical(item){
  return item.type==='Combate'&&item.system.tipo&&!['MAG',''].includes(item.system.tipo)&&
    !item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode;
}
export const serenityAttackEffect=item=>physical(item)?effectOf(item.actor,'attack'):null;

export function serenityWard(actor,item,c){
  if(item.type!=='Magia'||c.nonmagicalPower)return false;
  const ward=profile(effectOf(actor,'ward'));
  if(!ward)return false;
  const spell=name(item.name);
  if(ward.fear&&spell==='covardia')return true;
  if(c.soundField||c.ghostAura==='sound')return ward.senses.includes('hearing');
  if(c.blindness)return ward.senses.includes('vision');
  if(c.odor)return ward.senses.includes('smell');
  return ward.senses.some(sense=>resultMaps[sense]?.has(spell));
}

export function serenityColor(item,original){
  const effect=serenityAttackEffect(item), state=profile(effect);
  if(!state)return {color:original};
  const {level,usedFailure,usedCritical}=state;
  if(state.edited){
    const action=state.firstOnly?'finish':undefined;
    if(original==='verde'&&state.cancelFailure&&!usedFailure)return {color:'branco',action:action??'usedFailure',effectId:effect.id};
    if(original==='roxo'&&state.critical&&!usedCritical)return {color:'cinza',action:action??'usedCritical',effectId:effect.id};
    const index=colors.indexOf(original);
    const add=state.steps||(state.white&&original==='branco'?1:0);
    return {color:index<0?original:colors[Math.min(colors.length-1,index+add)],action,effectId:effect.id};
  }
  if(level===1)return {color:original==='branco'?'amarelo':original,action:'finish',effectId:effect.id};
  if(original==='verde'&&level>=8&&!usedFailure)return {color:'branco',action:'usedFailure',effectId:effect.id};
  if(original==='roxo'&&level>=10&&!usedCritical)return {color:'cinza',action:'usedCritical',effectId:effect.id};
  const index=colors.indexOf(original);
  if(level>=6&&index>=0&&index<colors.length-1)return {color:colors[index+1]};
  return {color:level===2&&original==='branco'?'amarelo':original};
}

export async function finishSerenityAttack(item,result){
  const {action,effectId}=result.serenity??{};
  if(!action)return;
  const effect=item.actor.effects.get(effectId);
  if(!effect)return;
  if(action==='finish')await effect.delete();
  else await effect.setFlag(MODULE_ID,'spellTimer.'+key+'.'+action,true);
}

export function serenityKeepsFocus(actor,attack,before,after){
  if(!attack||attack.critical||attack.percent<=0)return false;
  const state=profile(effectOf(actor,'attack'));
  const hitsBody=Number.isFinite(before)&&Number.isFinite(after)&&after<before;
  if(state?.edited)return hitsBody?state.anyEF||attack.percent<=state.focusLimit:state.focusEH&&attack.percent>=100;
  if(!state||![4,8,10].includes(state.level))return false;
  if(!hitsBody)return attack.percent>=100;
  if(state.level===4)return false;
  return state.level===10||attack.percent<=50;
}
