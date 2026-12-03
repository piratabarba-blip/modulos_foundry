import {spellResistance} from './spell-resistance.mjs';
import {copiedLevels} from './magia-copiada.mjs';
import {activeDuet} from './dueto-mistico.mjs';
import {encoreSuppressesSave,repeatedCastTag} from './bis-effects.mjs';
import {fxKarmaCost,payFxKarma} from './karma-sphere.mjs';
import {MODULE_ID} from './core.mjs';
import {placeArea} from './area-preview.mjs';
import {calendarNow} from './timers.mjs';
import {leadEffects,chooseLeadGesture,canLeadGesture} from './resistencia-fisica.mjs';
import {demonSpell} from './reserva-demoniaca.mjs';
import {powerUse} from './innate-powers.mjs';
import {fieldChoices,fieldTiers,isInnateField} from './field-spell-rules.mjs';

const escape = value => foundry.utils.escapeHTML(String(value));
const castStatus = 'flags.'+MODULE_ID+'.castRequest.status';
const magicKarma = () => import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
const fieldFlag = light => light.getFlag(MODULE_ID,'spellField');
const locationOf = token => ({
  x:token.x+token.width*token.parent.grid.size/2,
  y:token.y+token.height*token.parent.grid.size/2
});

function checkRange(scene,source,point,range) {
  const scale = scene.grid.size / scene.grid.distance;
  if (!(scale>0) || !Number.isFinite(scale)) throw Error('Confira a escala da cena.');
  const bounds = scene.dimensions.rect;
  if (![point?.x,point?.y].every(Number.isFinite) || !bounds.contains(point.x,point.y))
    throw Error('Posicione o efeito dentro da cena.');
  if (Number.isFinite(range)&&Math.hypot(point.x-source.x,point.y-source.y)>range*scale+0.001)
    throw Error('O centro do efeito deve estar a até '+range+' metros do evocador.');
}

async function chooseField(item, effectLevel, karmaSpent) {
  const tiers = fieldTiers(item).filter(level=>effectLevel===undefined||level===effectLevel);
  if (!tiers.length) throw Error('Este efeito não está disponível na ficha.');
  const innate=isInnateField(item);
  const free=innate||Boolean(demonSpell(item));
  const karma=free?null:await magicKarma();
  const showKarma=!free&&karmaSpent===undefined;
  return foundry.applications.api.DialogV2.wait({
    window:{title:'Efeito de '+item.name},
    content:'<label '+(innate?'hidden':'')+'>Nível do efeito<select name="fieldLevel">'+tiers.map(level=>'<option value="'+level+'" '+(level===tiers.at(-1)?'selected':'')+'>Nível '+level+'</option>').join('')+'</select></label>'+
      '<label>Como usar<select name="fieldMode"></select></label>'+
      '<label>Raio (m)<input name="fieldRadius" type="number" step="any" min="0.01" required></label>'+
      '<label data-field-count>Quantidade de focos<input name="fieldCount" type="number" min="1" step="1" value="1" required></label>'+
      (showKarma?'<label>Karma a gastar<input name="fieldKarma" type="number" step="1" required></label><output data-field-fa aria-live="polite"></output>':'')+
      (innate?'<label><input type="checkbox" name="fieldAquatic" required> Confirmo que o combate é aquático</label>':'')+
      '<p class="hint" data-field-note></p>',
    buttons:[{action:'cast',label:innate?'Usar':'Evocar',default:true,callback:async(_event,button)=>{
      const e=button.form.elements, level=Number(e.fieldLevel.value);
      const spent=showKarma?e.fieldKarma.valueAsNumber:karmaSpent;
      if(innate&&!e.fieldAquatic.checked)return null;
      const paymentMode=button.form.querySelector('[data-spell-payment]')?.value;
        if(paymentMode)await karma.rememberPayment(item.actor,paymentMode);
        if(!free)(copiedLevels(item)||activeDuet(item.actor)?fxKarmaCost(karma,item,level,spent,true):karma.spellCastCost(item,level,spent));
      return {level,paymentMode,mode:e.fieldMode.value,radius:e.fieldRadius.valueAsNumber,count:e.fieldCount.valueAsNumber,karmaSpent:spent};
    }},{action:'cancel',label:'Cancelar',callback:()=>null}],
    render:(_event,dialog)=>{
      const root=dialog.element, form=root.querySelector('form'), e=form.elements;
      karma?.castPaymentControl && e.fieldKarma && karma.castPaymentControl(item,e.fieldKarma,root.querySelector('[data-field-fa]'));
      const refresh=change=>{
        const level=Number(e.fieldLevel.value), choices=fieldChoices(item,level);
        if (change==='level') {
          const previous=e.fieldMode.value;
          e.fieldMode.replaceChildren(...choices.map(choice=>new Option(choice.label,choice.id)));
          if (choices.some(choice=>choice.id===previous)) e.fieldMode.value=previous;
        }
        const rule=choices.find(choice=>choice.id===e.fieldMode.value);
        if (!rule) {
          root.querySelector('[data-action="cast"]').disabled=true;
          return;
        }
        if (change==='mode'||change==='level') {
          e.fieldRadius.max=String(rule.radius);
          e.fieldRadius.value=String(rule.radius);
          e.fieldRadius.readOnly=rule.fixedRadius===true;
          e.fieldCount.max=String(rule.count);
          e.fieldCount.value='1';
          root.querySelector('[data-field-count]').hidden=rule.count===1;
          root.querySelector('[data-field-note]').textContent=innate?rule.note:rule.target==='map'?'Escolha o centro no mapa.':'Marque um único token na cena.';
        }
        let valid=true;
        if (showKarma) {
          const limits=karma.spellKarmaLimits(item);
          e.fieldKarma.min=String(level);
          e.fieldKarma.max=String(limits.max);
          if (change==='level') e.fieldKarma.value=String(level);
          const spent=e.fieldKarma.valueAsNumber;
          valid=Number.isInteger(spent)&&spent>=level&&spent<=limits.max;
          root.querySelector('[data-field-fa]').textContent=valid?'FA '+karma.spellAttackForce(item,spent):'Karma disponível para esta evocação: '+limits.max;
        }
        root.querySelector('[data-action="cast"]').disabled=!valid||!form.checkValidity();
      };
      e.fieldAquatic?.addEventListener('change',()=>refresh('input'));
      e.fieldLevel.addEventListener('change',()=>refresh('level'));
      e.fieldMode.addEventListener('change',()=>refresh('mode'));
      for (const input of [e.fieldRadius,e.fieldCount,e.fieldKarma]) input?.addEventListener('input',()=>refresh('input'));
      refresh('level');
    },
    rejectClose:false
  });
}

export async function queueFieldCast(item,source,effectLevel,karmaSpent,hydroDeclared) {
  const scene=source.document.parent, origin=source.center;
  const selection=await chooseField(item,effectLevel,karmaSpent);
  if (!Number.isInteger(selection?.level)||canvas.scene?.id!==scene.id) return;
  const {level,mode,radius,count}=selection;
  const rule=fieldChoices(item,level).find(choice=>choice.id===mode);
  const points=[];
  let targetId=null;
  if (rule.target==='map') {
    for (let index=0;index<count;index++) {
      const area=await placeArea({shape:'circle',distance:radius},{canvas,PIXI,document,Hooks});
      if (!area||area.sceneId!==scene.id||canvas.scene?.id!==scene.id) return;
      checkRange(scene,origin,area.origin,rule.range);
      points.push({x:area.origin.x,y:area.origin.y});
    }
  } else {
    const targets=[...game.user.targets];
    if (targets.length!==1||!targets[0].actor||targets[0].document.parent?.id!==scene.id)
      throw Error('Marque um único token com ficha nesta cena.');
    checkRange(scene,origin,targets[0].center,rule.range);
    targetId=targets[0].id;
  }
  let leadGesture;
  if(Number.isInteger(selection.karmaSpent)&&leadEffects(item.actor).length){
    leadGesture=await chooseLeadGesture();
    if(leadGesture==null)return;
  }
  await ChatMessage.create({
    speaker:ChatMessage.getSpeaker({actor:item.actor,token:source.document}),
    whisper:[...new Set([...game.users.filter(user=>user.isGM).map(user=>user.id),game.user.id])],
    content:'<p><strong>'+escape(item.name)+'</strong>: aguardando resolução automática.</p>',
    flags:{[MODULE_ID]:{castRequest:{kind:'field',itemUuid:item.uuid,sceneId:scene.id,sourceId:source.id,
      status:'pending',effectLevel:level,karmaSpent:selection.karmaSpent,paymentMode:selection.paymentMode??item.actor.getFlag(game.system.id,"spellPayment")??"manual",leadGesture,hydroDeclared,mode,radius,points,targetId}}}
  });
}

function durationClock() {
  const current=calendarNow(game);
  return current===null?{clock:'world',now:game.time.worldTime}:{clock:'tagmar',now:current};
}

export async function resolveFieldCast(item,source,scene,request,message,applyMarker,beforeCast) {
  const {effectLevel,karmaSpent,mode,radius,points,targetId}=request;
  const encore=repeatedCastTag(item);
  const rule=fieldTiers(item)?.includes(effectLevel)&&fieldChoices(item,effectLevel).find(choice=>choice.id===mode);
  if (!rule || !Number.isFinite(radius) || radius<0.01 || radius>rule.radius || (rule.fixedRadius&&radius!==rule.radius)) throw Error('Confira o efeito e o raio da magia.');
  const target=rule.target==='map'?null:scene.tokens.get(targetId);
  if (rule.target!=='map'&&!target?.actor) throw Error('O alvo precisa ter uma ficha nesta cena.');
  const locations=target?[locationOf(target)]:points;
  if (!Array.isArray(locations)||!locations.length||locations.length>rule.count) throw Error('Quantidade de focos inválida.');
  for (const point of locations) checkRange(scene,locationOf(source),point,rule.range);
  const native=rule.innate||rule.demonBudget?null:await magicKarma();
  const cost=native?(copiedLevels(item)||activeDuet(item.actor)?fxKarmaCost(native,item,effectLevel,karmaSpent,true):native.spellCastCost(item,effectLevel,karmaSpent)):null;
  if(cost&&request.paymentMode)cost.paymentMode=request.paymentMode;
  const consume=rule.demonBudget?powerUse(item,rule.demonBudget,scene):null;
  const {clock,now}=durationClock();
  if (!Number.isFinite(now)) throw Error('O relógio da cena está indisponível.');

  const nextInk=rule.innate?item.actor.getFlag(MODULE_ID,'inkRecharge'):null;
  if(nextInk?.clock===clock&&now<nextInk.endsAt)
    throw Error('O Jato de Tinta ainda está recarregando. Aguarde '+Math.ceil((nextInk.endsAt-now)/15)+' rodada(s).');
  if(beforeCast&&!await beforeCast({target,rule})){
    await message.update({[castStatus]:'blocked',content:'<p>A Área de Paz impediu o ataque.</p>'});
    return;
  }
  if(cost&&leadEffects(item.actor).length){
    if(typeof request.leadGesture!=='boolean')throw Error('Confirme se a evocação exige gestos sob Braços de Chumbo.');
    if(request.leadGesture&&!await canLeadGesture(item.actor,message.whisper)){
      await message.update({[castStatus]:'running'});
      try{
        await payFxKarma(item.actor,cost);
        await message.update({[castStatus]:'done',content:'<p>Braços de Chumbo impediu a evocação após a falha na RF. Karma gasto: '+cost.spent+'.</p>'});
      }catch(error){await message.update({[castStatus]:'interrupted'});throw error;}
      return;
    }
  }
  await message.update({[castStatus]:'running'});
  try {
    if(cost)await payFxKarma(item.actor,cost);
    if(consume)await consume();
    let resisted=false;
    if (rule.resistance&&!encoreSuppressesSave(target.actor,encore)) {
      const outcome=await spellResistance(target.actor,cost?.force??effectLevel+Number(item.actor.system.atributos?.AUR??0),'Magía',{whisper:message.whisper,card:message,token:target});
      if (typeof outcome?.success!=='boolean') throw Error('O sistema não retornou o resultado da resistência.');
      resisted=outcome.success;
    }
    const attached=resisted?null:target;
    if (!resisted||rule.resistantLight) {
      const lights=locations.map(point=>({
        name:item.name+(rule.innate?'':' '+effectLevel),x:Math.round(point.x),y:Math.round(point.y),
        elevation:attached?.elevation??source.elevation,hidden:attached?.hidden??false,
        levels:(attached??source)._source.level ? [(attached??source)._source.level] : [],
        walls:false,config:{negative:rule.negative===true,dim:radius,bright:rule.strength==='strong'?radius:0,
          luminosity:rule.strength==='strong'?1:0.45,attenuation:rule.strength==='strong'?0:0.5},
        flags:{[MODULE_ID]:{spellField:{clock,endsAt:now+rule.seconds,tokenId:attached?.id??null,...(rule.weakAfter?{weakAt:now+rule.weakAfter}:{})}}}
      }));
      const created=await scene.createEmbeddedDocuments('AmbientLight',lights);
      if(rule.innate){
        try{await item.actor.setFlag(MODULE_ID,'inkRecharge',{clock,endsAt:now+rule.cooldown});}
        catch(error){
          await scene.deleteEmbeddedDocuments('AmbientLight',created.map(light=>light.id));
          throw error;
        }
      }
    }
    if (attached) {
      const mark=(duration,effectName,effectNote,markerKey)=>applyMarker(attached.actor,item,{
        reviewedLevel:effectLevel,duration,unit:'seconds',effectName,effectNote,markerKey
      },attached.object??attached,message.id,message.whisper,{indicatorOnly:true});
      await mark(rule.seconds,item.name+' '+effectLevel,rule.note,'field');
      if (rule.blind) await mark(rule.blind,'Cegueira parcial · '+item.name,'A luz tem duração própria.','field-blind');
    }
    const summary=resisted&&!rule.resistantLight?'A área não se formou.':
      resisted?'A luz permanece no ponto indicado.':attached?'A área acompanha o alvo.':'Área posicionada no mapa.';
    await message.update({[castStatus]:'done',content:'<p><strong>'+escape(item.name)+(rule.innate?'':' '+effectLevel)+'</strong> · '+escape(summary)+(cost?' Karma gasto: '+cost.spent+'.':'')+'</p>'+(rule.note?'<p>'+escape(rule.note)+'</p>':'')});
  } catch (error) {
    await message.update({[castStatus]:'interrupted',content:'<p>'+(cost?'Confira o Karma e a área antes de repetir ':'Confira a área antes de repetir ')+escape(item.name)+'. '+escape(error.message)+'</p>'});
    throw error;
  }
}

export function registerFields(enqueue,isPrimaryGM) {
  const expire=async()=>{
    if (!isPrimaryGM()) return;
    const tagmar=calendarNow(game);
    for (const scene of game.scenes) {
      const expired=[],weakened=[];
      for(const light of scene.lights){
        const field=fieldFlag(light);
        if(!field)continue;
        const now=field.clock==='world'?game.time.worldTime:tagmar??-Infinity;
        if(now>=field.endsAt)expired.push(light.id);
        else if(Number.isFinite(field.weakAt)&&now>=field.weakAt)weakened.push({
          _id:light.id,'config.bright':0,'config.luminosity':0.45,'config.attenuation':0.5,
          ['flags.'+MODULE_ID+'.spellField.weakAt']:null
        });
      }
      if(weakened.length)await scene.updateEmbeddedDocuments('AmbientLight',weakened);
      if(expired.length)await scene.deleteEmbeddedDocuments('AmbientLight',expired);
    }
  };
  const sync=async(token,deleted)=>{
    if (!isPrimaryGM()) return;
    const scene=token.parent;
    const lights=scene.lights.filter(light=>fieldFlag(light)?.tokenId===token.id);
    if (!lights.length) return;
    if (deleted) await scene.deleteEmbeddedDocuments('AmbientLight',lights.map(light=>light.id));
    else {
      const position=locationOf(token);
      await scene.updateEmbeddedDocuments('AmbientLight',lights.map(light=>({_id:light.id,
        x:Math.round(position.x),y:Math.round(position.y),elevation:token.elevation,hidden:token.hidden,
        levels:token._source.level?[token._source.level]:[]
      })));
    }
  };
  Hooks.on('updateToken',(token,changes)=>{
    if (['x','y','width','height','hidden','elevation','level'].some(key=>key in changes)) enqueue(()=>sync(token,false));
  });
  Hooks.on('deleteToken',token=>{ enqueue(()=>sync(token,true)); });
  Hooks.on('updateWorldTime',()=>{ enqueue(expire); });
  Hooks.on('canvasReady',()=>{ enqueue(expire); });
  Hooks.on('updateSetting',setting=>{ if (setting.key?.startsWith('tagmar-calendario.')) enqueue(expire); });
  enqueue(expire);
}

