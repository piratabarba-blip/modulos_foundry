import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const escape = value => foundry.utils.escapeHTML(String(value));
const timer = effect => effect.getFlag(MODULE_ID, 'spellTimer');
const effectFlag = key => 'flags.' + MODULE_ID + '.spellTimer.' + key;
const seconds = effect => timer(effect).clock === 'world' ? game.time.worldTime : calendarNow(game);

function active(actor, key) {
  return Array.from(actor?.effects ?? []).filter(effect => {
    const state = timer(effect);
    if (!state?.[key] || state.expired || effect.disabled || effect.isSuppressed) return false;
    const now = seconds(effect);
    return !Number.isFinite(now) || now < state.endsAt;
  });
}

function combatRound(scene) {
  const fight = game.combat;
  return fight?.started && (fight.scene?.id ?? fight.sceneId) === scene.id ? fight.round : null;
}

function preyRound(effect, scene) {
  const round = combatRound(scene);
  return round === null ? 't:' + Math.floor((seconds(effect) - timer(effect).predator.started) / 15) : 'r:' + game.combat.id + ':' + round;
}

function activeInsight(actor, item) {
  return active(actor, 'insight').find(effect => timer(effect).source === item.uuid);
}

export function tacticalAction(item, targets) {
  const hunt = active(item.actor, 'predator').find(effect => timer(effect).source === item.uuid);
  if (hunt) return {kind:'predator', effect:hunt.id, deathGaze:!!timer(hunt).predator.settings?.deathGaze, choices:[]};
  const target = targets.length === 1 ? targets[0] : null;
  const clue = target && activeInsight(target.actor, item);
  if (!clue) return null;
  return {kind:'insight', effect:clue.id, choices:canvas.tokens.placeables.filter(token => token.actor && token.actor.uuid !== target.actor.uuid && token.actor.uuid !== item.actor.uuid).map(token=>({id:token.id,name:token.name}))};
}

export async function chooseTacticalAction(action) {
  if(action.deathGaze)return foundry.applications.api.DialogV2.wait({
    window:{title:'Presença Mortal'},content:'<p>Marque quem encarou o evocador.</p>',
    buttons:[{action:'apply',label:'Aplicar aos marcados',callback:()=>({read:false,gaze:true})},
      {action:'cancel',label:'Cancelar',callback:()=>null}],rejectClose:false
  });
  const hunt = action.kind === 'predator';
  return foundry.applications.api.DialogV2.wait({
    window:{title:hunt?'Olhar do Predador':'Compartilhar fraquezas de Perspicácia'},
    content:hunt
      ? '<label><input type="checkbox" name="read" checked> Observar os dados de uma presa marcada</label>' +
        '<label><input type="checkbox" name="gaze"> As presas marcadas contemplaram a face do evocador</label>'
      : '<label>Companheiros informados<select name="share" multiple>' + action.choices.map(token=>'<option value="' +
        escape(token.id) + '">' + escape(token.name) + '</option>').join('') + '</select></label>',
    buttons:[
      {action:'apply',label:hunt?'Observar':'Compartilhar',callback:(_event, button) => {
        const form = button.form.elements;
        return hunt ? {read:form.read.checked,gaze:form.gaze.checked} : {share:Array.from(form.share.selectedOptions,option=>option.value)};
      }},
      {action:'cancel',label:'Cancelar',callback:()=>null}
    ],
    rejectClose:false
  });
}

export function tacticalModifiers(item, target) {
  if (!item.actor || !target || !['Combate','Magia','Tecnica_Combate'].includes(item.type)) return {column:0,blocked:false};
  const scene = canvas.scene;
  if (!scene) return {column:0,blocked:false};
  const attacker = item.actor.uuid;
  const boost = Math.max(0,...active(target,'insight').map(effect=>timer(effect).insight)
    .filter(state=>state.scene===scene.id && state.informed.includes(attacker)).map(state=>(state.perFailure??2)*state.failures));
  let penalty=0, blocked=false;
  for (const effect of active(target, 'predator')) {
    const state=timer(effect).predator;
    const result=state.scene===scene.id ? state.resistance.find(entry=>entry.actor===attacker) : null;
    if (!result?.failed) continue;
    const elapsed = result.round!==null && result.combat===game.combat?.id ? game.combat.round-result.round :
      Math.floor((seconds(effect)-result.time)/15);
    const s=state.settings;
    if (elapsed < 0 || !s?.deathGaze && elapsed >= (s?.rounds??(state.level===9?4:2))) continue;
    if (item.type==='Tecnica_Combate' && (s?.block??state.level>=5)) blocked=true;
    if (item.type!=='Tecnica_Combate') penalty=Math.max(penalty,s?.penalty??(state.level>=7?4:state.level>=3?2:0));
  }
  return {column:item.type==='Tecnica_Combate'?0:boost-penalty,blocked};
}

export function insightCombatant(scene, target) {
  const combat=game.combat;
  if (!target?.actor || combatRound(scene)===null || !combat.combatants.some(entry=>entry.tokenId===target.id))
    throw Error('Perspicácia exige um oponente participando do combate atual.');
  return combat;
}

export async function applyInsight({item,c,source,target,scene,message,combat,applyMarker}) {
  await applyMarker(target.actor,item,{
    ...c,markerKey:source.actor.uuid,
    insight:{combat:combat.id,scene:scene.id,target:target.id,force:c.fa,remaining:c.insightTests,perFailure:c.sightFx?.perFailure??2,
      failures:0,informed:[item.actor.uuid],whisper:message.whisper}
  },target.object,message.id,message.whisper);
}

export async function advanceInsight(combat, previous, current) {
  const victim=combat.combatants.get(current.combatantId)?.token;
  if (!victim?.actor || !combat.started || !Number.isSafeInteger(current.round) || !Number.isSafeInteger(current.turn) ||
      current.round<previous.round || current.round===previous.round&&current.turn<=previous.turn) return;
  const key=current.round+':'+current.turn;
  for (const effect of active(victim.actor,'insight')) {
    const state=timer(effect).insight;
    if (state.combat!==combat.id || state.target!==victim.id || !state.remaining || state.last===key) continue;
    const result=await spellResistance(victim.actor,state.force,'Magía',{whisper:state.whisper,token:victim});
    if (typeof result?.success!=='boolean') throw Error('O sistema precisa retornar o resultado da RM.');
    const count=state.failures+Number(!result.success),bonus=count*(state.perFailure??2);
    await effect.update({
      [effectFlag('insight')]:{...state,last:key,remaining:state.remaining-1,failures:count},
      [effectFlag('note')]:'Bônus contra este alvo para quem conhece as fraquezas: +'+bonus+'. Testes restantes: '+(state.remaining-1)+'.'
    });
    if (!result.success) await ChatMessage.create({whisper:state.whisper,content:'<p>Perspicácia · '+escape(victim.name)+' revelou uma fraqueza. Bônus acumulado: +'+bonus+' colunas.</p>'});
  }
}

export async function startPredator({item,c,source,scene,message,applyMarker}) {
  await applyMarker(item.actor,item,{
    ...c,predator:{scene:scene.id,source:source.id,level:c.reviewedLevel,force:c.predatorSight?.force||c.fa,started:null,resistance:[],
      ...(c.predatorSight?.editable?{settings:c.predatorSight}:{})}
  },source.object,message.id,message.whisper);
  const effect=active(item.actor,'predator').find(entry=>timer(entry).source===item.uuid);
  if(!effect)throw Error('O Olhar do Predador não ficou ativo.');
  await effect.update({[effectFlag('predator.started')]:seconds(effect)});
  return effect;
}

function preyFacts(actor, level, settings) {
  const system=actor.system;
  const names=type=>actor.items.filter(item=>item.type===type).map(item=>item.name).join(', ')||'nenhum cadastrado';
  const fields=[
    'Velocidade base: '+(system.vb??system.velocidade??'consulte a ficha'),
    'Ataques: '+names('Combate'),
    'Ferimentos e doenças: '+(actor.statuses?.size?[...actor.statuses].join(', '):'confirme a condição atual com a mesa')
  ];
  if(settings?.basic===false)fields.length=0;
  if(settings?.vitals??level>=3){
    const attrs=system.atributos??{},suffix=actor.type==='NPC'?'_npc':'';
    fields.push('Força '+(attrs.FOR??'—')+', Físico '+(attrs.FIS??'—'),
      'EH '+(system['eh'+suffix]?.value??'—')+', EF '+(system['ef'+suffix]?.value??'—')+', RF '+(system.rf??'—'));
  }
  if(settings?.powers??level>=5)fields.push('Poderes especiais e item mágico em uso contra o evocador: confirme com a mesa.');
  if(settings?.training??level>=7)fields.push('Técnicas: '+names('Tecnica_Combate'),'Características físicas e aprimoramentos: consulte a ficha e a mesa.');
  return fields;
}

export async function resolveTacticalAction({item,source,scene,targets,request,message}) {
  if(request.kind==='insight'){
    if(targets.length!==1)throw Error('Marque o oponente analisado.');
    const [target]=targets,mark=activeInsight(target.actor,item),state=mark&&timer(mark).insight;
    if(!state||mark.id!==request.effect||state.scene!==scene.id||state.target!==target.id||
      !Array.isArray(request.share)||!request.share.length)throw Error('Escolha os companheiros que receberam a informação.');
    const informed=request.share.map(id=>scene.tokens.get(id)?.actor?.uuid);
    if(informed.some(id=>!id||id===target.actor.uuid))throw Error('Escolha companheiros com ficha nesta cena.');
    await mark.update({[effectFlag('insight.informed')]:[...new Set([...state.informed,...informed])]});
    return 'Fraquezas compartilhadas. O bônus acompanha as falhas na RM enquanto Perspicácia durar.';
  }
  if(request.kind!=='predator')throw Error('Ação de observação inválida.');
  const mark=active(item.actor,'predator').find(effect=>effect.id===request.effect&&timer(effect).source===item.uuid);
  const state=mark&&timer(mark).predator;
  if(!state||state.scene!==scene.id||state.source!==source.id||(!request.read&&!request.gaze)||!targets.length)
    throw Error('Marque as presas dentro do alcance do Olhar do Predador.');
  if(state.settings?.deathGaze&&request.read)throw Error('Presença Mortal permite apenas registrar o olhar.');
  if(request.read&&targets.length!==1)throw Error('Escolha só uma presa para observar nesta rodada.');
  const round=preyRound(mark,scene);
  if(request.read&&state.settings?.once!==false&&state.read===round)throw Error('O evocador já observou uma presa nesta rodada.');
  const resistance=[...state.resistance],notices=[];
  if(request.gaze){
    for(const target of targets){
      if(resistance.some(entry=>entry.actor===target.actor.uuid))continue;
      const outcome=state.settings?.roll===false?{success:false}:await spellResistance(target.actor,state.force,'Magía',{whisper:message.whisper,card:message,token:target});
      if(typeof outcome?.success!=='boolean')throw Error('O sistema precisa retornar o resultado da RM.');
      resistance.push({actor:target.actor.uuid,failed:!outcome.success,round:combatRound(scene),combat:game.combat?.id,time:seconds(mark)});
      await mark.update({[effectFlag('predator.resistance')]:resistance});
      notices.push(target.name+(outcome.success?' resistiu.':' recebeu o efeito.'+
        (state.settings?.deathGaze?' '+state.settings.reminder:state.settings?.initiative===false?'':' Perde a iniciativa. A mesa ajusta a ordem.')));
    }
  }
  if(request.read){
    await mark.update({[effectFlag('predator.read')]:round});
    notices.push(targets[0].name+' · '+preyFacts(targets[0].actor,state.level,state.settings).join(' · '));
  }
  return notices.join('\n')||'As presas marcadas já fizeram a RM deste encanto.';
}

export function registerPredatorVision() {
  const proto=CONFIG.Token.objectClass?.prototype,original=proto?._getVisionSourceData;
  if(typeof original!=='function'||original.tagmarPredator)return;
  function sourceVision(...args){
    const data=original.apply(this,args);
    const angles=active(this.actor,'predator').map(effect=>timer(effect).predator)
      .filter(state=>state.source===this.id).map(state=>state.settings?.angle??(state.level===9?180:0));
    const angle=Math.max(0,...angles);
    return angle?{...data,angle}:data;
  }
  sourceVision.tagmarPredator=true;
  proto._getVisionSourceData=sourceVision;
  const refresh=effect=>{
    if(!timer(effect)?.predator||!canvas.ready)return;
    const token=canvas.tokens.get(timer(effect).predator.source);
    if(token?.document.sight.enabled)token.initializeVisionSource();
  };
  for(const hook of ['createActiveEffect','updateActiveEffect','deleteActiveEffect'])Hooks.on(hook,refresh);
}
