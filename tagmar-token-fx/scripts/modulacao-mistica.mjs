import {powerDiscount} from './centro-de-poder.mjs';
import {SPELL_UNITS} from './cast-rules.mjs';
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
  const seconds=(c.duration??1)*(SPELL_UNITS[c.unit??'rounds']??15);
  const period=seconds%15===0?(seconds/15)+' rodada(s)':seconds+' s';
  const id=message.id,row={id,source:source.id,owner:item.actor.uuid,kind,sign,radius,ends:stamp()+seconds,
    targets:selected?chosen:null};
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  await scene.update({[path+field+'.'+id]:row});
  await applyMarker(item.actor,item,{...c,markerKey:id,effectName:item.name+' · '+(sign>0?'ajuda':'prejuízo'),
    effectNote:'Campo móvel de '+radius+' m durante '+period+'.'},source.object,id,message.whisper);
  await message.update({[status]:'done',content:'<p>Desestabilização Mística '+c.reviewedLevel+' · '+(sign>0?'ajuda':'prejuízo')+
    ' · '+radius+' m por '+period+'.</p>'});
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

export const modulatedPayment=(item,spent)=>Math.max(0,Math.ceil(spent*(1-(fieldModifiers(item).cost??0)*0.5))-powerDiscount(item));
export const nominalCapacity=(item,balance)=>Math.floor((balance+powerDiscount(item))/(1-(fieldModifiers(item).cost??0)*0.5));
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
    if(linked)throw Error('Intensificação pendente. Use '+linked.name+' no nível '+pending.level+' para concluir.');
  }
  if(!matches.length)throw Error('Informe o nome da magia ou da dose preparada como aparece na ficha do evocador.');
  if(matches.length>1)throw Error('Há itens com esse nome na ficha. Cole o UUID da magia ou dose que deseja intensificar.');
  if(!karma)throw Error('Informe o Karma de Intensificar.');
  const chosen=matches[0],reference=chosen.getFlag(MODULE_ID,'preparedPotion'),level=Number(request.amount);
  const action=reference?'dose':'spell',cfg=typeof c.intensify==='object'?c.intensify:null;
  if(action==='spell'&&(chosen.type!=='Magia'||!allTiers(chosen)?.includes(level))||
      action==='dose'&&(reference.level!==level||reference.intensified===true&&!cfg?.modAgain||chosen.system.quant<1))
    throw Error('Confira o nível da magia ou da poção. Uma poção já intensificada não recebe outra ampliação.');
  const raw=cfg?(cfg.options.length===cfg.count?cfg.options.map(fold):String(record.trigger??'').split(/[,|]/).map(fold)):c.intensify==='choose'?String(record.trigger??'').split(/[,|]/).map(fold):[c.intensify];
  const effects=raw.map(name=>powers[name]);
  if(cfg&&(effects.length!==cfg.count||new Set(effects).size!==effects.length||raw.some(x=>!cfg.options.map(fold).includes(x))))
    throw Error('Confira os bônus do nível selecionado.');
  if(!cfg&&(effects.length!==(c.intensify==='choose'?2:1)||effects.includes(undefined)||new Set(effects).size!==effects.length))
    throw Error('Escolha dois bônus diferentes entre Prolongar, Aperfeiçoar, Potencializar e Estender.');
  const bonus=Math.max(0,Number(actor.system.atributos?.AUR)||0);
  await message.update({[status]:'running'});
  const values=cfg?{duration:(cfg.modTimeAura?bonus:0)+cfg.modTimeAdd,
    column:(cfg.modAttackAura?bonus:0)+cfg.modAttackAdd,power:(cfg.modPowerAura?bonus:0)+cfg.modPowerAdd,
    range:cfg.modPercent,touch:cfg.modTouch}:null;
  await pay(actor,karma,{[path+pairFlag]:{item:chosen.uuid,level,action,bonus,effects,values,id:message.id,...(karma.centerUsed?{centerUsed:karma.centerUsed}:{})}});
  await message.update({[status]:'done',content:'<p>Intensificar '+c.reviewedLevel+' acompanhando '+esc(chosen.name)+' '+level+
    '. Escolhido: '+raw.map(esc).join(', ')+'. Use o item vinculado para completar.</p>'});
}

export function adjustIntensifiedSpell(item,c,level){
  const record=recordOf(item,level);
  if(!record)return c;
  const {effects,values:v}=record;
  if(effects.includes('range'))for(const k of ['range','scenePointRange']){
    if(Number(c[k])>(v?.touch?0:1))c[k]*=1+(v?.range??50)/100;
  }
  if(effects.includes('duration')&&Number(c.duration)>0&&!c.effectCondition)c.duration+=v?.duration??record.bonus;
  if(effects.includes('column')&&c.resolution==='attack'){
    c.intensifiedColumn=v?.column??record.bonus;
    c.column=(Number(c.column)||0)+c.intensifiedColumn;
  }
  if(effects.includes('power')){
    const bonus=v?.power??record.bonus;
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
  if(!entry)return recipe;
  const duration=entry.values?.duration??entry.bonus,power=entry.values?.power??entry.bonus;
  const adjust=effect=>{
    const next={...effect};
    if(entry.effects.includes('duration')){
      if(Number(next.seconds)>0)next.seconds+=duration*(SPELL_UNITS[next.durationUnit]??1);
      if(next.youth)next.youth={...next.youth,seconds:next.youth.seconds+duration*SPELL_UNITS[next.youth.unit]};
      if(Number(next.minutes)>0)next.minutes+=duration;
      if(Number(next.hours)>0)next.hours+=duration;
      if(Number(next.sleepSeconds)>0)next.sleepSeconds+=duration*15;
    }
    if(entry.effects.includes('power')){
      if(Number(next.amount)>0&&['restore','vigor','breath'].includes(next.kind))next.amount+=power;
      if(Number(next.ef)>0)next.ef+=power;
      if(Number(next.eh)>0)next.eh+=power;
    }
    return next;
  };
  return {...recipe,intensified:true,
    ...(recipe.effect?{effect:adjust(recipe.effect)}:{}),...(recipe.effects?{effects:recipe.effects.map(adjust)}:{})};
}

export async function finishIntensification(message,item,{resolved=false}={}){
  const request=message.getFlag(MODULE_ID,'castRequest');
  if(!item||!request||!resolved&&request.status!=='done')return;
  const level=request.kind==='potionDose'?item.getFlag(MODULE_ID,'preparedPotion')?.level:request.reviewedLevel??request.fireballLevel??request.effectLevel;
  const use=recordOf(item,level,request.kind==='potionDose'?'dose':'spell');
  if(!use||use.id===message.id)return;
  await item.actor.unsetFlag(MODULE_ID,pairFlag);
  const origin=game.messages.get(use.id);
  if(origin)await origin.update({content:origin.content+'<p>Bônus usado. Evocações conjuntas seguem os limites do efeito.</p>'});
}


// A ficha conserva a configuração usada ao criar a esfera ou o pergaminho.
// O pedido só traz os identificadores e as escolhas. O mestre recalcula os valores.
function modifierSources(item){
  if(item.type!=='Magia'||!item.actor)return [];
  return Array.from(item.actor.effects).flatMap(effect=>{
    const timer=effect.getFlag(MODULE_ID,'spellTimer'),spec=timer?.spellModifier;
    return spec&&timer.source!==item.uuid&&timer.remainingUses>0&&!timer.expired&&!effect.isSuppressed&&!effect.disabled
      ?[{effect,spec,uses:timer.remainingUses}]:[];
  });
}
function quickTime(s,delay){
  const limits=[delay];
  if(delay<=s.modRounds*15)limits.push(0);
  if(s.modBrief&&delay<=s.modBriefMax)limits.push(s.modBriefTo);
  if(s.modLong&&delay<=s.modLongMax)limits.push(s.modLongTo);
  if(s.modRitual&&delay>3600)limits.push(s.modRitualTo);
  return Math.min(...limits);
}
function bonusesFor(s,c){
  const options={};
  if(s.modDamage&&c.damage>0&&!c.healing)options.damage='Dano básico +'+s.modDamage;
  if(c.resolution==='attack'&&s.modIndirect)options.indirect='Ataque indireto +'+s.modIndirect+' col.';
  if((c.resolution==='attack'||c.resolution==='rm')&&s.modDirect)options.direct='Ataque direto +'+s.modDirect+' col.';
  if(s.modPercent&&(c.range>0||c.scenePointRange>0))options.range='Alcance +'+s.modPercent+'%';
  if(s.modTurns&&c.duration>0&&!c.effectCondition)options.time='Duração +'+s.modTurns+' rodadas';
  if(s.modDiscount)options.cost='Economizar '+s.modDiscount+' de Karma (mínimo 1)';
  if(s.modNumber)options.number='Ajuste em mesa +'+s.modNumber+' a um número';
  return options;
}
export async function chooseSpellModifiers(item,c,delay){
  const sources=modifierSources(item);
  if(!sources.length)return {};
  const sphere=sources.find(a=>a.spec.kind==='sphereBoost');
  const scrolls=sources.filter(a=>a.spec.kind==='quickScroll'&&quickTime(a.spec,delay)<delay);
  const options=sphere?Object.entries(bonusesFor(sphere.spec,c)):[];
  if(!options.length&&!scrolls.length)return {};
  const content=(options.length?'<fieldset><legend>Amplificar · '+sphere.uses+' uso(s)</legend><p>Escolha até '+sphere.spec.modPicks+' bônus.</p>'+
    options.map(([k,label])=>'<label style="display:block"><input type="checkbox" name="bonus" value="'+k+'"> '+esc(label)+'</label>').join('')+'</fieldset>':'')+
    (scrolls.length?'<label>Simplificar · evocação de '+delay+' s<select name="scroll"><option value="">Sem pergaminho</option>'+
      scrolls.map(a=>'<option value="'+esc(a.spec.id)+'">'+esc(a.effect.name)+' · '+a.uses+' uso(s) · '+(quickTime(a.spec,delay)||'Instantâneo')+
        (quickTime(a.spec,delay)?' s':'')+'</option>').join('')+'</select></label>':'');
  return foundry.applications.api.DialogV2.wait({window:{title:item.name+' · Ajustes opcionais'},content,
    buttons:[{action:'apply',label:'Continuar',default:true,callback:(_,b)=>{
      const picks=[...b.form.querySelectorAll('[name=bonus]:checked')].map(el=>el.value);
      const scroll=b.form.querySelector('[name=scroll]')?.value;
      return {...(picks.length?{sphere:sphere.spec.id,picks}:{}),...(scroll?{scroll}:{})};
    }},{action:'skip',label:'Sem ajustes',callback:()=>({})},{action:'cancel',label:'Cancelar',callback:()=>false}],
    render:(_,dialog)=>{
      const fields=[...dialog.element.querySelectorAll('[name=bonus]')];
      for(const f of fields)f.addEventListener('change',()=>{
        const full=fields.filter(v=>v.checked).length>=sphere.spec.modPicks;
        for(const x of fields)x.disabled=!x.checked&&(full||fields.some(y=>y.checked&&[x.value,y.value].sort().join()==='direct,indirect'));
      });
    },rejectClose:false});
}

export function applySpellModifiers(item,c,delay,selection){
  if(!selection?.sphere&&!selection?.scroll)return delay;
  const sources=modifierSources(item);
  const get=(kind,id)=>{
    const spec=sources.find(x=>x.spec.kind===kind&&x.spec.id===id)?.spec;
    if(!spec)throw Error('O modificador escolhido já terminou. Selecione outro ou evoque sem ajustes.');
    return spec;
  };
  if(selection.scroll){
    const short=quickTime(get('quickScroll',selection.scroll),delay);
    if(short>=delay)throw Error('O pergaminho não reduz este tempo de evocação.');
    delay=short;
  }
  if(!selection.sphere)return delay;
  const s=get('sphereBoost',selection.sphere),opts=bonusesFor(s,c),p=selection.picks;
  if(!Array.isArray(p)||!p.length||p.length>s.modPicks||new Set(p).size!==p.length||
    p.some(k=>typeof k!=='string'||!Object.hasOwn(opts,k))||p.includes('direct')&&p.includes('indirect'))throw Error('Confira as opções de Amplificar.');
  if(p.includes('damage'))c.damage+=s.modDamage;
  if(p.includes('range'))for(const k of ['range','scenePointRange'])if(c[k]>0)c[k]*=1+s.modPercent/100;
  if(p.includes('time')){
    const total=c.duration*SPELL_UNITS[c.unit??'rounds']+s.modTurns*15;
    c.duration=total;c.unit='seconds';
  }
  const shift=p.includes('direct')?s.modDirect:p.includes('indirect')?s.modIndirect:0;
  if(shift&&c.resolution==='attack'){c.intensifiedColumn=(c.intensifiedColumn??0)+shift;c.column=(c.column??0)+shift;}
  else if(shift)c.amplifiedFA=shift;
  if(p.includes('cost'))c.spellDiscount=s.modDiscount;
  return delay;
}
export function modifierPayment(c,cost){
  if(c.amplifiedFA)cost.force+=c.amplifiedFA;
  if(!c.spellDiscount||cost.spent<=1||cost.prepaid||cost.imprint)return;
  cost.spent=Math.max(1,cost.spent-c.spellDiscount);
  let left=cost.spent;
  for(const key of ['sacrificeDraw','seedDraw','sphereDraw']){
    if(!cost[key])continue;
    cost[key]=Math.min(cost[key],left);left-=cost[key];
  }
}
export async function consumeSpellModifiers(message,item){
  const selection=message.getFlag(MODULE_ID,'castRequest')?.spellModifiers;
  if(!selection||!item||message.getFlag(MODULE_ID,'sourceRequestId'))return;
  const updates=[];
  for(const {effect,spec,uses} of modifierSources(item)){
    if(![selection.sphere,selection.scroll].includes(spec.id)||spec.last===message.id)continue;
    const root=path+'spellTimer.';
    updates.push({_id:effect.id,[root+'remainingUses']:uses-1,[root+'spellModifier.last']:message.id,
      ...(uses===1?{disabled:true,[root+'expired']:true}:{})});
  }
  if(updates.length)await item.actor.updateEmbeddedDocuments('ActiveEffect',updates);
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
