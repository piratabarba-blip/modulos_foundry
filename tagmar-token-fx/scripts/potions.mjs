import {spellResistance} from './spell-resistance.mjs';
import {intensifiedPotion} from './modulacao-mistica.mjs';
import {acceptsNourishment,applyNourishment,nourishment} from './poceiro.mjs';
import {consumeShapePotion,shapePotion} from './pocoes-forma.mjs';
import {applyRestorative,checkBalsamStock,doseClock,doseExpired,restorative,treatmentChoices,treatmentPlan} from './remedios.mjs';
import {MODULE_ID} from './core.mjs';
import {syncTemporaryEH} from './temporary-eh.mjs';
import {applyPotionCondition,choosePotionTarget,potionTargets} from './potion-conditions.mjs';
import {sizePotionFields,validateSizePotion} from './pocao-tamanho-effects.mjs';
import {timedPotion,applyTimedPotion} from './pocoes-sonhadores-effects.mjs';
import {applyBreath,breathTargets,chooseBreathTargets} from './potion-breath.mjs';

import {potionImageCard} from './dimension-editor.mjs';

const doseFlag='preparedPotion';
const expiryFlag='flags.'+MODULE_ID+'.spellTimer.expired';
const getDose=item=>item?.type==='Pertence'?item.getFlag(MODULE_ID,doseFlag):null;
export const isPotionDose=item=>Boolean(getDose(item));
const escape=text=>foundry.utils.escapeHTML(String(text));
const isCombatant=(combat,actor)=>combat.combatants.some(row=>row.actor?.uuid===actor.uuid);

export function potionBatch(recipe,level,quantity,selected){
  if(!Number.isSafeInteger(quantity)||quantity<1||quantity>recipe.quantity)throw Error('Confira a quantidade de doses da receita.');
  if(!recipe.components)return {...recipe,quantity,effects:[recipe.effect],cost:recipe.effect?.kind==='meal'?Math.ceil(quantity/2):(recipe.costPerBatch?1:quantity)*level*recipe.price};
  if(!selected||Array.isArray(selected)||typeof selected!=='object')throw Error('Escolha o efeito da poção.');
  const effects=Object.entries(selected).map(([key,tier])=>{
    const component=Object.hasOwn(recipe.components,key)?recipe.components[key][tier]:null;
    if(!Number.isSafeInteger(tier)||!component)throw Error('Componente inválido da poção.');
    return component;
  });
  if(!effects.length||Math.max(...Object.values(selected))!==level)throw Error('Escolha pelo menos um componente correspondente ao nível da receita.');
  const cost=Object.values(selected).reduce((total,tier)=>total+tier,0)*recipe.price*quantity;
  return {...recipe,quantity,effects,cost,label:effects.length===1?effects[0].label:recipe.label};
}

export async function preparePotion(item,batch,level,costInfo,pay,record){
  const {label,quantity,effects,cost,currency,recordLabel}=batch;
  const remedy=effects.find(restorative);
  if(remedy?.kind==='balsam')checkBalsamStock(item.actor,quantity);
  const balsamDays=Number(item.system.nivel)+Number(item.actor.system.atributos?.AUR??0)+Number(item.system.total?.valorKarma??0);
  if(remedy?.kind==='balsam'&&(!Number.isFinite(balsamDays)||balsamDays<=0))throw Error('Confira o total positivo de Bálsamo restaurador na ficha.');
  const expiry=remedy?doseClock(remedy.kind==='balsam'?balsamDays:14):null;
  const [dose]=await item.actor.createEmbeddedDocuments('Item',[{
    name:label,type:'Pertence',img:item.img,system:{quant:quantity,descricao:effects.map(effect=>'<p>'+escape(effect.note)+'</p>').join('')+

      (cost?'<p>Componentes do lote: '+cost+' '+escape(currency)+'.</p>':'')+
      (record?'<p>'+escape(recordLabel??'Desencanto')+': '+escape(record.subject)+'</p>':'')},
    flags:{[MODULE_ID]:{[doseFlag]:{name:item.name,level,source:item.uuid,effects,fa:costInfo.force,castKarma:costInfo.spent,...(batch.intensified?{intensified:true}:{}),...(expiry?{expiry,maker:item.actor.uuid}:{}),...(record?{ritual:record.subject}:{})}}}
  }]);
  try{await pay();}
  catch(error){await dose.delete();throw error;}
  return dose;
}

export async function requestPotionDose(item,hasGM){
  if(!isPotionDose(item)||!item.actor||!item.isOwner)return;
  if(!hasGM())throw Error('É necessário um mestre conectado para usar a poção automaticamente.');
  if(!Number.isSafeInteger(item.system.quant)||item.system.quant<1)throw Error('Esta poção está sem doses.');
  const data=getDose(item);
  if(doseExpired(data.expiry))throw Error('O remédio passou do prazo de validade.');
  const action=data.effects.find(effect=>restorative(effect)||timedPotion(effect)&&(effect.emotion||effect.sizePotion)||['sleep','curse','breath','skin','shape-potion','meal','youth'].includes(effect.kind));
  const selected=[...game.user.targets][0];
  const injury=action?.kind==='unguent'?treatmentChoices(selected):[];
  const treatment=action?.rest?'<label><input name=restConfirmed type=checkbox> O paciente está em repouso total</label>':'';
  const injuries=injury.length?'<label>Ferimento<select name=treatmentEffect><option value="">Escolha o ferimento a tratar</option>'+injury.map(entry=>'<option value="'+escape(entry.id)+'">'+escape(entry.name)+'</option>').join('')+'</select></label>':'';
  const breath=action?.kind==='breath';
  const original=breath?await fromUuid(data.source):null;
  const needsSkill=breath&&original?.actor?.uuid!==item.actor.uuid;
  const preparations=data.effects.find(effect=>timedPotion(effect)&&effect.departurePrice);
  const label=action?'Usar':'Beber';
  const answer=await foundry.applications.api.DialogV2.confirm({window:{title:item.name},
    content:'<p>'+label+' uma dose? Restam '+item.system.quant+'.</p>'+
      (action?.kind==='shape-potion'&&action.refusal?'<label><input name=shapeRefused type=checkbox> A mesa recusou a forma. Aplicar apenas dor abdominal ('+Number(action.refusal.value)+' por '+Number(action.refusal.seconds)+' s)</label>':'')+
      sizePotionFields(action)+(nourishment(action)&&action.kind!=='meal'&&action.youth?.depend!==false?'<label><input name="tryingReject" type="checkbox" checked> Resistir à tentação quando a regra exigir</label>':'')+
      (action?.kind==='meal'?'<label><input name="hasFocus" type="checkbox"> O usuário está com seu foco</label>':'')+(preparations?'<p>Preparativos da viagem: '+escape(preparations.departurePrice)+' M.O. A mesa controla o gasto.</p>':'')+
      (breath?'<label><input name=attack type=checkbox checked> Usar a rajada contra os alvos marcados</label>':'')+
      (needsSkill?'<label>Resultado Médio de Malabarismo<select name=outcome><option value="">Informe</option><option value=success>Sucesso</option><option value=failure>Falha</option></select></label>':'')+treatment+injuries,
    yes:{callback:(_event,button)=>({restConfirmed:button.form.elements.restConfirmed?.checked===true,treatmentEffect:button.form.elements.treatmentEffect?.value||undefined,
      shapeRefused:button.form.elements.shapeRefused?.checked===true,sizeChoice:button.form.elements.sizeChoice?.value||undefined,sizeHeight:button.form.elements.sizeHeight?.valueAsNumber||undefined,
      tryingReject:button.form.elements.tryingReject?.checked===true,hasFocus:button.form.elements.hasFocus?.checked===true,
      attack:button.form.elements.attack?.checked===true,outcome:button.form.elements.outcome?.value||undefined})}});
  if(!answer)return;
  const delivery=breath?chooseBreathTargets(item,original,answer.outcome,answer.attack):action?await choosePotionTarget(action):{};
  if(!delivery)return;
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:item.actor}),
    whisper:[...new Set([game.user.id,...game.users.filter(u=>u.isGM).map(u=>u.id)])],
    content:'<p>'+escape(item.name)+' · aguardando uso.</p>',
    flags:{[MODULE_ID]:{castRequest:{kind:'potionDose',itemUuid:item.uuid,...delivery,...answer,status:'pending'}}}});
}

export async function resolvePotionDose(dose,message,sender,applyMarker){
  const actor=dose?.actor,data=getDose(dose);
  if(!data||!actor?.testUserPermission(sender,'OWNER'))throw Error('Poção indisponível.');
  const quantity=dose.system.quant;
  if(!Number.isSafeInteger(quantity)||quantity<1)throw Error('Esta poção está sem doses.');
  if(doseExpired(data.expiry))throw Error('O remédio passou do prazo de validade.');
  const {effects,level,fa,castKarma}=intensifiedPotion(dose,data,data.level,'dose');
  const request=message.getFlag(MODULE_ID,"castRequest");
  const source=await fromUuid(data.source)??dose;
  const combat=game.combats.find(row=>row.started&&isCombatant(row,actor));
  const token=canvas.ready?actor.getActiveTokens()[0]:null;
  const actorKey=attr=>attr.toLowerCase()+(actor.type==='NPC'?'_npc':'');
  if(!Array.isArray(effects)||!effects.length)throw Error('A poção está sem receita.');
  const targets=effects.map(effect=>effect.kind==='breath'?breathTargets(dose,effect,source,request,sender):potionTargets(effect,request,actor,sender));
  effects.forEach((effect,index)=>{if(effect.sizePotion)validateSizePotion(effect,targets[index]?.actor??actor,request);});
  const treatments=effects.map((effect,index)=>restorative(effect)?treatmentPlan(effect,targets[index],dose,data,request):null);
  for(const effect of effects)if(effect.kind==='restore'){
    const resource=actor.system[actorKey(effect.attribute)];
    if(![resource?.value,resource?.max].every(Number.isFinite))throw Error('Confira a reserva de '+effect.attribute+' na ficha.');
  }
  const status='flags.'+MODULE_ID+'.castRequest.status';
  for(const [index,effect] of effects.entries())if(nourishment(effect)){
    const refused=await acceptsNourishment({effect,target:targets[index]??{actor,token},request,fa,level,message});
    if(refused){await message.update({[status]:'done',content:'<p>'+escape(refused)+'</p>'});return;}
  }
  await dose.update({'system.quant':quantity-1});
  try{
    const results=[];
    for(const [index,effect] of effects.entries()){
      let result=effect.note;
      if(nourishment(effect))result=await applyNourishment({effect,target:targets[index]??{actor,token},source,dose,level,fa,message,request,applyMarker});
      else if(shapePotion(effect))result=await consumeShapePotion({recipe:effect,target:targets[index]??{actor,token},source,dose,level,fa,message,request,applyMarker});
      else if(effect.kind==='breath')result=await applyBreath({dose,plan:targets[index],recipe:effect,original:source,fa,message});
      else if(timedPotion(effect))result=await applyTimedPotion({effect,target:targets[index]??{actor,token},source,level,dose,data,message,request,applyMarker});
      else if(treatments[index])result=await applyRestorative({effect,plan:treatments[index],target:targets[index],dose,stock:data,source,level,message,applyMarker});
      else if(targets[index])result=await applyPotionCondition({effect,target:targets[index],source,level,request,message,applyMarker,fa,castKarma});
      else if(effect.kind==='flight'){
        const resisted=effect.rollFlightRM&&(await spellResistance(actor,fa,'Magía',{whisper:message.whisper,token,card:message,spell:dose.name})).success;
        if(resisted)result='Resistiu à poção de voo.';
        else await applyMarker(actor,source,{effectName:dose.name,reviewedLevel:level,duration:effect.seconds,unit:'seconds',
          flightSpeed:effect.speed,vbOverride:effect.adjustVB?effect.speed:null,effectNote:effect.note,markerKey:'potion-flight'},null,message.id,message.whisper);
      }else if(effect.kind==='vigor'&&(combat||effect.untilExit===false)){
        const period=effect.untilExit===false?{duration:effect.seconds,unit:'seconds',markerKey:'potion-vigor-time'}:
          {effectCondition:'Até o fim deste combate',duration:1,unit:'rounds',markerKey:'potion-vigor-'+combat.id,potionCombatId:combat.id};
        const c={effectName:dose.name,reviewedLevel:level,...period,effectNote:effect.note,bonuses:[{attribute:'EH',value:effect.amount}],resourceMode:'bonuses',temporaryEH:effect.amount,strictTemporaryEH:effect.untilExit!=null};
        if(effect.rollRM&&(await spellResistance(actor,fa,'Magía',{whisper:message.whisper,token,card:message,spell:dose.name})).success)result='Resistiu à poção.';
        else await applyMarker(actor,source,c,null,message.id,message.whisper);
      }else if(effect.kind==='vigor')result='Dose consumida fora de combate. Sem EH temporária.';
      else if(effect.kind==='restore'){
        const attr=effect.attribute,key=actorKey(attr);
        const resource=actor.system[key],before=resource.value;
        if(attr==='Karma'||!token){
          if(before<resource.max)await actor.update({['system.'+key+'.value']:Math.min(resource.max,before+effect.amount)});
        }else await actor._aplicarDano({valor:effect.amount,isCura:true,curaTipo:attr,isCritico:false},token);
        result=attr+' recuperado: '+Math.max(0,actor.system[key].value-before)+'.';
      }else if(effect.kind==='cleanse'){
        const field=effect.affliction==='disease'?'diseaseRank':'venomRank';
        const applicable=actor.effects.filter(entry=>{
          const timer=entry.getFlag(MODULE_ID,'spellTimer');
          const rank=timer?.[field];
          return !entry.disabled&&!timer?.expired&&Number.isInteger(rank)&&rank>=1&&rank<=effect.rank;
        });
        if(applicable.length)await actor.deleteEmbeddedDocuments('ActiveEffect',applicable.map(entry=>entry.id));
        result+=(applicable.length?' Removidos: '+applicable.map(entry=>entry.name).join(', ')+'.':' Confira na mesa as aflições sem tipo registrado.');
      }
      results.push(result);
    }
    await message.update({[status]:'done',content:potionImageCard(dose,message.id)||'<p><strong>'+escape(dose.name)+'</strong> · '+escape(results.join(' '))+'</p>'});
  }catch(error){
    await message.update({[status]:'interrupted',content:'<p>Dose descontada. Confira o efeito antes de continuar. '+escape(error.message)+'</p>'});
    throw error;
  }
}

export function registerPotions(enqueue,primaryGM){
  Hooks.on('renderItemSheet',(app,html)=>{
    const item=app.object??app.document,root=html instanceof HTMLElement?html:html?.[0];
    if(!root||!isPotionDose(item)||!item.isOwner||!item.actor||root.querySelector('[data-tagmar-potion-use]'))return;
    const button=document.createElement('button');
    button.type='button';button.dataset.tagmarPotionUse='';button.textContent=getDose(item).effects.some(effect=>restorative(effect)||timedPotion(effect)&&(effect.emotion||effect.sizePotion)||['sleep','curse','breath','skin','shape-potion','meal','youth'].includes(effect.kind))?'Usar uma dose':'Beber uma dose';button.disabled=item.system.quant<1;
    button.addEventListener('click',async()=>{
      button.disabled=true;
      try{await requestPotionDose(item,primaryGM);}catch(error){ui.notifications.error(error.message);}
      finally{button.disabled=item.system.quant<1;}
    });
    (root.querySelector('.sheet-body,.window-content')??root).prepend(button);
  });
  const clean=(combat,ended=false,departed=null)=>{
    if(primaryGM()?.id!==game.user.id)return;
    const actors=new Set([departed,...combat.combatants.map(row=>row.actor)].filter(Boolean));
    enqueue(async()=>{
      for(const actor of actors)for(const marker of actor.effects){
        if(marker.getFlag(MODULE_ID,'spellTimer')?.potionCombatId===combat.id&&!marker.disabled&&(ended||!isCombatant(combat,actor))){
          await marker.update({disabled:true,[expiryFlag]:true});
          await syncTemporaryEH(actor);
        }
      }
    });
  };
  Hooks.on('updateCombat',(combat,changes)=>{if(Object.hasOwn(changes,'round')&&!combat.started)clean(combat,true);});
  Hooks.on('deleteCombat',combat=>clean(combat,true));
  Hooks.on('deleteCombatant',row=>clean(row.parent,false,row.actor));
}
