import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const field='mysticModulation';
const stamp=()=>calendarNow(game)??game.time.worldTime;
const esc=text=>foundry.utils.escapeHTML(String(text));
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const pairFlag='intensifyPair';
const powers={prolongar:'duration',aperfeicoar:'column',potencializar:'power',estender:'range'};
const center=(doc,size)=>[doc.x+doc.width*size/2,doc.y+doc.height*size/2];
const recordOf=(item,level,action='spell')=>{
  const record=item.actor?.getFlag(MODULE_ID,pairFlag);
  if(record?.item===item.uuid&&record.level===level&&record.action===action)return record;
  return null;
};

const distance=(scene,from,to)=>{
  const size=scene.grid.size,scale=size/scene.grid.distance,[fx,fy]=center(from,size),[tx,ty]=center(to,size);
  return Math.hypot((fx-tx)/scale,(fy-ty)/scale,(from.elevation??0)-(to.elevation??0));
};

export async function openMysticModulation({item,c,scene,source,message,request,karma,pay,applyMarker}){
  if(!karma)throw Error('Informe o Karma de Desestabilização Mística.');
  const {radius,kind,sign,selected}=c.modulation;
  const chosen=[...new Set(request.modulationTargets??[])];
  if(selected&&(!chosen.length||chosen.some(id=>{
    const doc=scene.tokens.get(id);
    return !doc?.actor||doc.actor.uuid===item.actor.uuid||distance(scene,source,doc)>radius||
      doc.hidden&&!game.users.get(message.author?.id)?.isGM;
  })))throw Error('Marque os místicos escolhidos dentro de '+radius+' m.');
  const id=message.id,row={id,source:source.id,owner:item.actor.uuid,kind,sign,radius,ends:stamp()+15,
    targets:selected?chosen:null};
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  await scene.update({[path+field+'.'+id]:row});
  await applyMarker(item.actor,item,{...c,markerKey:id,effectName:item.name+' · '+(sign>0?'ajuda':'prejuízo'),
    effectNote:'Campo móvel de '+radius+' m durante uma rodada.'},source.object,id,message.whisper);
  await message.update({[status]:'done',content:'<p>Desestabilização Mística '+c.reviewedLevel+' · '+(sign>0?'ajuda':'prejuízo')+
    ' · '+radius+' m por uma rodada.</p>'});
}

export function fieldModifiers(item,scene=canvas?.scene,target){
  if(!scene||item?.type!=='Magia'||!item.actor||fold(item.name)==='desestabilizacao mistica')return {};
  const token=target??scene.tokens.find(entry=>entry.actor?.uuid===item.actor.uuid);
  if(!token)return {};
  const values={};
  const candidates=Object.values(scene.getFlag(MODULE_ID,field)??{}).reverse();
  for(const state of candidates){
    const source=scene.tokens.get(state.source);
    if(state.ends<=stamp()||state.owner===item.actor.uuid||!source?.actor||
      state.targets&&!state.targets.includes(token.id)||distance(scene,source,token)>state.radius||
      Object.hasOwn(values,state.kind))continue;
    values[state.kind]=state.sign;
  }
  return values;
}

export const modulatedPayment=(item,spent)=>Math.ceil(spent*(1-(fieldModifiers(item).cost??0)*0.5));
export const nominalCapacity=(item,balance)=>Math.floor(balance/(1-(fieldModifiers(item).cost??0)*0.5));
export function modulatedFA(item,force){
  const sign=fieldModifiers(item).force;
  return sign?Math.max(1,force+3*sign):force;
}

export function modulatedLevel(item,level,tiers){
  const sign=fieldModifiers(item).level;
  const alternate=level+2*(sign??0);
  return sign&&tiers?.includes(alternate)?alternate:level;
}

export async function prepareIntensify({item,c,record,message,request,karma,pay,allTiers}){
  const actor=item.actor,entry=fold(record?.subject);
  const matches=actor.items.filter(candidate=>candidate.id!==item.id&&(fold(candidate.uuid)===entry||fold(candidate.name)===entry));
  const pending=actor.getFlag(MODULE_ID,pairFlag);
  if(pending){
    const linked=actor.items.find(candidate=>candidate.uuid===pending.item);
    throw Error('Intensificação pendente. Use '+(linked?.name??'a magia ou dose vinculada')+' no nível '+pending.level+' para concluir.');
  }
  if(!matches.length)throw Error('Informe o nome da magia ou da dose preparada como aparece na ficha do evocador.');
  if(matches.length>1)throw Error('Há itens com esse nome na ficha. Cole o UUID da magia ou dose que deseja intensificar.');
  if(!karma)throw Error('Informe o Karma de Intensificar.');
  const chosen=matches[0],reference=chosen.getFlag(MODULE_ID,'preparedPotion'),level=Number(request.amount);
  const action=reference?'dose':'spell';
  if(action==='spell'&&(chosen.type!=='Magia'||!allTiers(chosen)?.includes(level))||
      action==='dose'&&(reference.level!==level||reference.intensified===true||chosen.system.quant<1))
    throw Error('Confira o nível da magia ou da poção. Uma poção já intensificada não recebe outra ampliação.');
  const raw=c.intensify==='choose'?String(record.trigger??'').split(/[,|]/).map(fold):[c.intensify];
  const effects=raw.map(name=>powers[name]);
  if(effects.length!==(c.intensify==='choose'?2:1)||effects.includes(undefined)||new Set(effects).size!==effects.length)
    throw Error('Escolha dois bônus diferentes entre Prolongar, Aperfeiçoar, Potencializar e Estender.');
  const bonus=Math.max(0,Number(actor.system.atributos?.AUR)||0);
  await message.update({[status]:'running'});
  await pay(actor,karma,{[path+pairFlag]:{item:chosen.uuid,level,action,bonus,effects,id:message.id}});
  await message.update({[status]:'done',content:'<p>Intensificar '+c.reviewedLevel+' acompanhando '+esc(chosen.name)+' '+level+
    '. Escolhido: '+raw.map(esc).join(', ')+'. Use o item vinculado para completar.</p>'});
}

export function adjustIntensifiedSpell(item,c,level){
  const record=recordOf(item,level);
  if(!record||!record.bonus)return c;
  const {effects,bonus}=record;
  if(effects.includes('range')&&Number(c.range)>1.5)c.range*=1.5;
  if(effects.includes('duration')&&Number(c.duration)>0&&!c.effectCondition)c.duration+=bonus;
  if(effects.includes('column')&&c.resolution==='attack'){c.intensifiedColumn=bonus;c.column+=bonus;}
  if(effects.includes('power')){
    if(Number(c.damage)>0)c.damage+=bonus;
    if(c.healing)c.healing=Object.fromEntries(Object.entries(c.healing).map(([key,value])=>[key,Number(value)>0?value+bonus:value]));
    if(c.protectionPool?.max>0)c.protectionPool={...c.protectionPool,max:c.protectionPool.max+bonus};
    if(c.temporaryEH>0)c.temporaryEH+=bonus;
    if(c.temporaryEF>0)c.temporaryEF+=bonus;
    if(c.bonuses?.length)c.bonuses=c.bonuses.map(entry=>['EH','EF','ABS'].includes(entry.attribute)?
      {...entry,value:Number(entry.value)+bonus}:entry);
  }
  return c;
}

export function intensifiedPotion(item,recipe,level,action='spell'){
  const entry=recordOf(item,level,action);
  if(!entry||!entry.bonus)return recipe;
  const adjust=effect=>{
    const next={...effect};
    if(entry.effects.includes('duration')){
      if(Number(next.seconds)>0)next.seconds+=entry.bonus;
      if(Number(next.minutes)>0)next.minutes+=entry.bonus;
      if(Number(next.hours)>0)next.hours+=entry.bonus;
      if(Number(next.sleepSeconds)>0)next.sleepSeconds+=entry.bonus*15;
    }
    if(entry.effects.includes('power')){
      if(Number(next.amount)>0&&['restore','vigor','breath'].includes(next.kind))next.amount+=entry.bonus;
      if(Number(next.ef)>0)next.ef+=entry.bonus;
      if(Number(next.eh)>0)next.eh+=entry.bonus;
    }
    return next;
  };
  return {...recipe,intensified:true,
    ...(recipe.effect?{effect:adjust(recipe.effect)}:{}),...(recipe.effects?{effects:recipe.effects.map(adjust)}:{})};
}

export async function finishIntensification(message,item,{resolved=false}={}){
  const request=message.getFlag(MODULE_ID,'castRequest');
  if(!item||!request||!resolved&&request.status!=='done')return;
  const level=request.kind==='potionDose'?item.getFlag(MODULE_ID,'preparedPotion')?.level:request.reviewedLevel;
  const use=recordOf(item,level,request.kind==='potionDose'?'dose':'spell');
  if(!use||use.id===message.id)return;
  await item.actor.unsetFlag(MODULE_ID,pairFlag);
  const origin=game.messages.get(use.id);
  if(origin)await origin.update({content:origin.content+'<p>Bônus usado. Evocações conjuntas seguem os limites do efeito.</p>'});
}

export function registerModulation(enqueue,isGM){
  Hooks.on('updateWorldTime',()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const scene of game.scenes){
        const expired=Object.values(scene.getFlag(MODULE_ID,field)??{}).filter(row=>row.ends<=stamp());
        if(expired.length)await scene.update(Object.fromEntries(expired.map(row=>[path+field+'.-='+row.id,null])));
      }
    });
  });
}
