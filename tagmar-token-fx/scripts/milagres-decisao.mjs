import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';

const route='flags.'+MODULE_ID+'.castRequest.status';
const judgement='cruineVerdict';
const attributes=['INT','AUR','CAR','FOR','FIS','AGI','PER'];
const esc=value=>foundry.utils.escapeHTML(String(value));
const energy=(actor,key)=>key+(actor.type==='NPC'?'_npc':'');
const deathStatus=()=>CONFIG.specialStatusEffects?.DEFEATED??'dead';
const path=key=>'flags.'+MODULE_ID+'.'+key;

export const reducedByCruine=actor=>actor?.getFlag(MODULE_ID,judgement)?.ashes===true;

export async function applyCruineVerdict({item,c,scene,source,ids,sender,record,message,karma,pay,applyMarker}){
  if(!sender.isGM)throw Error('A mestragem determina sobre quem recai o veredicto de Cruine.');
  if(!karma)throw Error('Informe o Karma do julgamento.');
  const token=c.cruineJudgement.redirect?source:scene.tokens.get(ids[0]);
  const actor=token?.actor,level=c.reviewedLevel;
  const ef=actor&&energy(actor,'ef'),eh=actor&&energy(actor,'eh');
  if(!actor||actor.statuses.has(deathStatus())||!Number.isFinite(actor.system[ef]?.value)||actor.system[ef].value<=-16)
    throw Error('O veredicto precisa de um alvo vivo.');
  const old=actor.getFlag(MODULE_ID,judgement);
  if(old)throw Error('A ficha já carrega um veredicto. A mestragem decide os efeitos de um novo julgamento.');
  const mark=record.subject.trim();
  const messageFlag={[route]:'running'};
  if(level===20){
    await message.update(messageFlag);
    await pay(item.actor,karma);
    await actor.update({['system.'+ef+'.value']:-16,['system.'+eh+'.value']:0,[path(judgement)]:{ashes:true,mark,level}});
    if(!actor.statuses.has(deathStatus()))await actor.toggleStatusEffect(deathStatus(),{active:true});
    await message.update({[route]:'done',content:'<p>O veredicto de Cruine reduziu '+esc(token.name)+' a cinzas. Não pode ressuscitar.</p>'});
    return;
  }
  const fraction=1-c.cruineJudgement.loss;
  const fields=['rm',...attributes.map(attribute=>'atributos.'+attribute),eh+'.max',ef+'.max'];
  const captured=Object.fromEntries(fields.map(key=>[key,foundry.utils.getProperty(actor.system,key)]));
  if(Object.values(captured).some(value=>!Number.isFinite(value))||!Number.isFinite(actor.system[eh].value))
    throw Error('Confira RM, atributos, EH e EF na ficha envolvida.');
  const reduced=key=>Math.trunc(captured[key]*fraction);
  const flags={ashes:false,mark,level,loss:c.cruineJudgement.loss};
  await message.update(messageFlag);
  await pay(item.actor,karma);
  await actor.update({
    ['system.'+eh+'.value']:Math.min(reduced(eh+'.max'),Math.trunc(actor.system[eh].value*fraction)),
    ['system.'+ef+'.value']:Math.min(reduced(ef+'.max'),Math.trunc(actor.system[ef].value*fraction)),
    [path(judgement)]:flags
  });
  await applyMarker(actor,item,{...c,effectName:'Marca do Julgamento de Cruine',
    useKey:'julgamento-cruine',effectCondition:'Marca indelével',
    effectNote:Math.round(c.cruineJudgement.loss*100)+'% de perda de RM, EH, EF e atributos básicos. Marca: '+mark},token.object,message.id,message.whisper);
  const indicator=actor.effects.find(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.useKey==='julgamento-cruine');
  if(!indicator)throw Error('O veredicto foi registrado. Confira a marca e os valores da ficha.');
  await indicator.update({[path('spellTimer.nonDispellable')]:true,changes:fields.map(key=>({key:'system.'+key,mode:CONST.ACTIVE_EFFECT_MODES.OVERRIDE,
    value:String(reduced(key)),priority:90}))});
  await message.update({[route]:'done',content:'<p>O veredicto recaiu sobre '+esc(token.name)+'. Marca: '+esc(mark)+'.</p>'});
}

export async function applyFertility({item,c,scene,source,request,ids,sender,record,message,karma,pay,applyMarker}){
  const rule=c.fertility,level=c.reviewedLevel;
  const [subject,duration,extra]=record.subject.split('|').map(value=>value.trim());
  const hours=duration===undefined?null:Number(duration.replace(',','.'));
  if(!subject||subject.length>180||extra||duration!==undefined&&(!(hours>0)||hours>365*24))
    throw Error('Informe o nome do alvo e, se a mesa definiu um prazo, a duração em horas após |.');
  if(level>=15&&!sender.isGM)throw Error('A mestragem declara a população afetada por este ritual.');
  if(level<30&&!karma)throw Error('Informe o Karma do ritual.');
  const tokens=level===11?[scene.tokens.get(ids[0])]:
    [...new Set(request.fertilityTargets??[])].map(id=>scene.tokens.get(id));
  if(tokens.some(token=>!token?.actor||!['NPC','Personagem'].includes(token.actor.type)))
    throw Error('Marque fichas vivas da população indicada.');
  const unique=[...new Map(tokens.map(token=>[token.actor.uuid,token])).values()];
  if(unique.some(token=>token.actor.statuses.has(deathStatus())||
    Number(token.actor.system[energy(token.actor,'ef')]?.value)<=-16))throw Error('Somente seres vivos participam do ritual.');
  if(rule.remove&&unique.some(token=>typeof token.actor._rollResistencia!=='function'||!Number.isFinite(token.actor.system.rm)))
    throw Error('Confira a Resistência à Magia dos alvos marcados.');
  const force=karma?.force??30+(Number(item.actor.system.atributos?.AUR)||0);
  await message.update({[route]:'running'});
  if(karma)await pay(item.actor,karma);
  const conditions={...c,effectCondition:hours===null?'Duração conforme decidida pela mesa':null,
    duration:hours??1,unit:'hours',instant:false};
  const title=rule.remove?'Fertilidade retirada':'Fertilidade concedida';
  const pending=unique.length===0||level>=15;
  if(pending){
    await applyMarker(item.actor,item,{...conditions,effectName:title+' · '+subject,
      markerKey:'fertility-group-'+message.id,effectNote:'Abrangência: '+rule.scope+
        '. O registro representa a população declarada. '+(rule.remove?'Quem estiver fora da cena ainda tem direito a RM.':'')},
    source.object,message.id,message.whisper);
  }
  let applied=0;
  for(const token of unique){
    if(rule.remove){
      const save=await spellResistance(token.actor,force,'Magía',{whisper:message.whisper,card:message,token:token});
      if(typeof save?.success!=='boolean')throw Error('O sistema não retornou o resultado da RM de '+token.name+'.');
      if(save.success)continue;
    }
    await applyMarker(token.actor,item,{...conditions,effectName:title,useKey:'fertilidade-estado',
      effectNote:'Ritual de Fertilidade '+level+' aplicado a '+subject+'.'},token.object,message.id,message.whisper);
    applied++;
  }
  await message.update({[route]:'done',content:'<p>'+esc(subject)+' · '+esc(rule.scope)+'. Efeito registrado em '+applied+
    ' ficha(s).'+(pending?' A mestragem acompanha a população declarada.':'')+'</p>'});
}

