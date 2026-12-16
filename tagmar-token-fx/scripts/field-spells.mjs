import {fxEnabled} from './fx-enabled.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {copiedLevels} from './magia-copiada.mjs';
import {activeDuet} from './dueto-mistico.mjs';
import {encoreSuppressesSave,repeatedCastTag} from './bis-effects.mjs';
import {fxKarmaCost,payFxKarma} from './karma-sphere.mjs';
import {MODULE_ID,edgeDistance} from './core.mjs';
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

function inField(scene,center,radius,source,rule){
  const actors=new Map();
  for(const doc of scene.tokens){
    if(!doc.actor||doc._source.level!==source?._source?.level)continue;
    if(doc.id===source?.id?rule.excludeSelf:rule.excludeFriends&&source?.disposition&&doc.disposition===source.disposition)continue;
    const point=locationOf(doc);
    if(Math.hypot(center.x-point.x,center.y-point.y)<=radius*scene.grid.size/scene.grid.distance+0.001)
      actors.set(doc.actor.uuid,doc);
  }
  return actors;
}

async function syncZone(light,removed=false,extraActor=null){
  const field=fieldFlag(light),zone=field?.zone;
  if(!zone)return;
  const scene=light.parent;
  const now=field.clock==='world'?game.time.worldTime:calendarNow(game);
  const active=!removed&&scene.lights.has(light.id)&&now!=null&&now>=zone.start&&now<field.endsAt;
  const members=active?inField(scene,light,zone.radius,scene.tokens.get(zone.source),zone):new Map();
  const all=new Map();
  if(extraActor)all.set(extraActor.uuid,extraActor);
  for(const token of scene.tokens)if(token.actor)all.set(token.actor.uuid,token.actor);
  for(const [uuid,actor] of all){
    const current=actor.effects.filter(e=>e.getFlag(MODULE_ID,'fieldPenalty')===light.uuid);
    if(!members.has(uuid)){
      if(current.length)await actor.deleteEmbeddedDocuments('ActiveEffect',current.map(e=>e.id));
      continue;
    }
    if(current.length)continue;
    const changes=[];
    if(zone.combat)changes.push({key:'system.tagmarFxCombatAdjustment',mode:2,value:String(zone.combat),priority:20});
    if(zone.skills)changes.push({key:'system.tagmarFxSkillAdjustment',mode:2,value:String(zone.skills),priority:20});
    await actor.createEmbeddedDocuments('ActiveEffect',[{name:zone.name+' · Visibilidade',changes,
      flags:{[MODULE_ID]:{fieldPenalty:light.uuid}}}]);
  }
}

function checkRange(scene,source,point,range,target) {
  const origin=locationOf(source);
  const scale = scene.grid.size / scene.grid.distance;
  if (!(scale>0) || !Number.isFinite(scale)) throw Error('Confira a escala da cena.');
  const bounds = scene.dimensions.rect;
  if (![point?.x,point?.y].every(Number.isFinite) || !bounds.contains(point.x,point.y))
    throw Error('Posicione o efeito dentro da cena.');
  const meters=(range===1||range===1.5)&&fxEnabled()
    ?edgeDistance(scene,source,target??point,{point:!target}):Math.hypot(point.x-origin.x,point.y-origin.y)/scale;
  if (Number.isFinite(range)&&meters>range+0.001)
    throw Error('O centro do efeito deve estar a até '+range+' metros do evocador.');
}

export async function chooseField(item, effectLevel, karmaSpent) {
  const tiers = fieldTiers(item).filter(level=>effectLevel===undefined||level===effectLevel);
  if (!tiers.length) throw Error('Este efeito não está disponível na ficha.');
  const innate=isInnateField(item),requireWater=innate&&!fxEnabled();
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
      (requireWater?'<label><input type="checkbox" name="fieldAquatic" required> Confirmo que o combate é aquático</label>':'')+
      '<p class="hint" data-field-note></p>',
    buttons:[{action:'cast',label:innate?'Usar':'Evocar',default:true,callback:async(_event,button)=>{
      const e=button.form.elements, level=Number(e.fieldLevel.value);
      const spent=showKarma?e.fieldKarma.valueAsNumber:karmaSpent;
      if(requireWater&&!e.fieldAquatic.checked)return null;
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
          root.querySelector('[data-field-note]').textContent=[rule.target==='map'?'Escolha o centro no mapa.':'Marque um único token na cena.',
            rule.seconds?'Duração de '+rule.seconds+' s.':'',rule.blind?'Cegueira por '+rule.blind+' s.':'',
            Number.isFinite(rule.range)?'Alcance de '+rule.range+' m.':'',rule.note].filter(Boolean).join(' ');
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
  const scene=source.document.parent;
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
      checkRange(scene,source.document,area.origin,rule.range);
      points.push({x:area.origin.x,y:area.origin.y});
    }
  } else {
    const targets=[...game.user.targets];
    if (targets.length!==1||!targets[0].actor||targets[0].document.parent?.id!==scene.id)
      throw Error('Marque um único token com ficha nesta cena.');
    checkRange(scene,source.document,targets[0].center,rule.range,targets[0].document);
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
  for (const point of locations) checkRange(scene,source,point,rule.range,target);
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
    if (!rule.burst&&(!resisted||rule.resistantLight)) {
      const zone=rule.autoPenalty&&(rule.skills||rule.combat)?{source:source.id,name:item.name,radius,start:now+(rule.blind||0),
        combat:rule.combat,skills:rule.skills,excludeSelf:rule.excludeSelf,excludeFriends:rule.excludeFriends}:null;
      const lights=locations.map(point=>({
        name:item.name+(rule.innate?'':' '+effectLevel),x:Math.round(point.x),y:Math.round(point.y),
        elevation:attached?.elevation??source.elevation,hidden:attached?.hidden??false,
        levels:(attached??source)._source.level ? [(attached??source)._source.level] : [],
        walls:false,config:{negative:rule.negative===true,dim:radius,bright:rule.strength==='strong'?Math.min(radius,rule.clear??radius):0,
          luminosity:rule.strength==='strong'?1:0.45,attenuation:rule.strength==='strong'?0:0.5},
        flags:{[MODULE_ID]:{spellField:{clock,endsAt:now+rule.seconds,...(zone?{zone}:{}),tokenId:attached?.id??null,...(rule.weakAfter?{weakAt:now+rule.weakAfter}:{})}}}
      }));
      const created=await scene.createEmbeddedDocuments('AmbientLight',lights);
      if(zone)for(const light of created)await syncZone(light);
      if(rule.innate){
        try{await item.actor.setFlag(MODULE_ID,'inkRecharge',{clock,endsAt:now+rule.cooldown});}
        catch(error){
          await scene.deleteEmbeddedDocuments('AmbientLight',created.map(light=>light.id));
          throw error;
        }
      }
    }
    if (attached) {
      const mark=(duration,effectName,effectNote,markerKey,conditionStatus)=>applyMarker(attached.actor,item,{
        reviewedLevel:effectLevel,duration,unit:'seconds',effectName,effectNote,markerKey,conditionStatus
      },attached.object??attached,message.id,message.whisper,{indicatorOnly:true});
      await mark(rule.seconds,item.name+' '+effectLevel,rule.note,'field');
      if (rule.blind&&rule.target==='eyes') await mark(rule.blind,(rule.partial===false?'Cegueira':'Cegueira parcial')+' · '+item.name,'A luz tem duração própria.','field-blind',rule.partial===false?'blind':undefined);
    }
    let affected=0,saved=0;
    if (!resisted&&(rule.blind||rule.loseAction)&&rule.target!=='eyes') {
      const victims=inField(scene,locations[0],radius,source,rule);
      for(const doc of victims.values()){
        if(rule.rmArea&&!encoreSuppressesSave(doc.actor,encore)){
          const outcome=await spellResistance(doc.actor,cost?.force??effectLevel+Number(item.actor.system.atributos?.AUR??0),'Magía',{whisper:message.whisper,card:message,token:doc});
          if(typeof outcome?.success!=='boolean')throw Error('Faltou a RM de um dos alvos da área.');
          if(outcome.success){saved++;continue}
        }
        const mark=(duration,label,key,conditionStatus)=>applyMarker(doc.actor,item,{
          reviewedLevel:effectLevel,duration,unit:'seconds',effectName:label+' · '+item.name,
          effectNote:rule.note,markerKey:key,conditionStatus
        },doc.object??doc,message.id,message.whisper,{indicatorOnly:true});
        if(rule.blind)await mark(rule.blind,'Cegueira','field-blind','blind');
        if(rule.loseAction)await mark(rule.loseAction,'Perda de ação (aviso)','field-action');
        affected++;
      }
    }
    const summary=rule.burst?'Explosão de luz.':resisted&&!rule.resistantLight?'A área não se formou.':
      resisted?'A luz permanece no ponto indicado.':attached?'A área acompanha o alvo.':'Área posicionada no mapa.';
    await message.update({[castStatus]:'done',content:'<p><strong>'+escape(item.name)+(rule.innate?'':' '+effectLevel)+'</strong> · '+escape(summary)+(rule.burst||affected?' Atingidos: '+affected+'. Resistiram: '+saved+'.':'')+(cost?' Karma gasto: '+cost.spent+'.':'')+'</p>'+(rule.note?'<p>'+escape(rule.note)+'</p>':'')});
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
        if(field.zone)await syncZone(light);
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
    if (deleted&&lights.length) await scene.deleteEmbeddedDocuments('AmbientLight',lights.map(light=>light.id));
    else if(lights.length) {
      const position=locationOf(token);
      await scene.updateEmbeddedDocuments('AmbientLight',lights.map(light=>({_id:light.id,
        x:Math.round(position.x),y:Math.round(position.y),elevation:token.elevation,hidden:token.hidden,
        levels:token._source.level?[token._source.level]:[]
      })));
    }
    for(const light of scene.lights)if(fieldFlag(light)?.zone)await syncZone(light,false,deleted?token.actor:null);
  };
  Hooks.on('createToken',token=>{if(token.parent.lights.some(light=>fieldFlag(light)?.zone))enqueue(()=>sync(token,false))});
  Hooks.on('deleteAmbientLight',light=>{if(isPrimaryGM()&&fieldFlag(light)?.zone)enqueue(()=>syncZone(light,true))});
  Hooks.on('updateAmbientLight',light=>{if(isPrimaryGM()&&fieldFlag(light)?.zone)enqueue(()=>syncZone(light))});
  Hooks.on('updateToken',(token,changes)=>{
    if (['x','y','width','height','hidden','elevation','level','disposition'].some(key=>key in changes)) enqueue(()=>sync(token,false));
  });
  Hooks.on('deleteToken',token=>{ enqueue(()=>sync(token,true)); });
  Hooks.on('updateWorldTime',()=>{ enqueue(expire); });
  Hooks.on('canvasReady',()=>{ enqueue(expire); });
  Hooks.on('updateSetting',setting=>{ if (setting.key?.startsWith('tagmar-calendario.')) enqueue(expire); });
  enqueue(expire);
}

