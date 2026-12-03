import {MODULE_ID} from './core.mjs';
import {rollSkillRank,skillRankInProgress} from './seducao-effects.mjs';

const key='perfectionismTest';
const results=['Falha','Rotineiro','Fácil','Médio','Difícil','Muito Difícil','Absurdo','Impossível'];
const status='flags.'+MODULE_ID+'.castRequest.status';
const name=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
const running=new Set();

function eligible(item,rule){
  if(item.type==='Tecnica_Combate')return rule.group==='technique';
  if(item.type!=='Habilidade')return false;
  if(rule.group==='art')return /^arte(?:$|\W)/u.test(name(item.name));
  const group=name(item.system.grupo??item.system.tipo);
  if(rule.group==='influence')return group==='influencia';
  if(rule.group==='professional')return ['influencia','profissional'].includes(group);
  return true;
}

export function registerPerfectionism(){
  const proto=CONFIG.Item.documentClass?.prototype;
  if(!proto)return;
  for(const method of ['rollHabilidade','rollTecnica_Combate']){
    const original=proto[method];
    if(!original||original.tagmarPerfectionism)continue;
    async function observe(...args){
      const actor=this.actor;
      if(!actor?.isOwner||running.has(this.uuid)||skillRankInProgress(this)||!actor.items.some(item=>item.type==='Magia'&&name(item.name)==='perfeccionismo'))
        return original.apply(this,args);
      running.add(this.uuid);
      try{
        const result=await rollSkillRank(this,()=>original.apply(this,args));
        if(result>=0)await actor.setFlag(MODULE_ID,key,{itemId:this.id,rank:result,used:false});
      }finally{running.delete(this.uuid);}
    }
    observe.tagmarPerfectionism=true;
    proto[method]=observe;
  }
}

export async function resolvePerfectionism({item,c,message,karma,pay}){
  const actor=item.actor,current=actor.getFlag(MODULE_ID,key),rule=c.perfectionism;
  const tested=current&&actor.items.get(current.itemId);
  if(!tested||current.used||!Number.isInteger(current.rank)||!eligible(tested,rule))
    throw Error('Faça primeiro um teste permitido por este nível. O mesmo teste só pode ser refeito uma vez.');
  if(!karma)throw Error('Informe o Karma da evocação.');
  if(running.has(tested.uuid))throw Error('A rolagem ainda está em andamento.');
  running.add(tested.uuid);
  try{
    await message.update({[status]:'running'});
    await pay(actor,karma);
    await actor.setFlag(MODULE_ID,key,{...current,used:true});
    const reroll=await rollSkillRank(tested);
    if(reroll<0)throw Error('A nova rolagem não teve resultado. Veja o teste original no chat.');
    const adjusted=Math.min(results.length-1,reroll+rule.shift);
    const best=Math.max(current.rank,adjusted);
    await message.update({[status]:'done',content:'<p><strong>Perfeccionismo · '+esc(tested.name)+'</strong></p><p>Original '+
      results[current.rank]+' · novo '+results[reroll]+' · com bônus '+results[adjusted]+' · vale '+results[best]+'.</p>'});
  }finally{running.delete(tested.uuid);}
}
