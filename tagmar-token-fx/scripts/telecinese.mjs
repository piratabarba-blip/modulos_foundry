import {spellResistance} from './spell-resistance.mjs';
import {calendarNow} from './timers.mjs';

const moduleId='tagmar-token-fx';
const modes={move:'Mover',drag:'Arrastar',topple:'Tombar'};
const speed=5;
const round=15;
const moving=new Set();

function weightOf(actor){
  const raw=String(actor?.system.peso??'').trim().replace(/\s*kg$/i,'').replace(',','.');
  return /^\d+(?:\.\d+)?$/.test(raw)&&Number(raw)>0?Number(raw):null;
}

export function telekinesisFields(rule,targets,escape){
  if(!rule.telekinesis)return '';
  return targets.map(({id,actor,name})=>{
    if(!actor)return '';
    const weight=weightOf(actor);
    const weightField=weight===null?`<label>Massa (kg)<input type="number" min="0.01" step="any" data-telekinesis-weight></label>`:`<span>${weight} kg</span>`;
    return `<fieldset data-telekinesis-target="${escape(id)}"><legend>${escape(name)}</legend>${weightField}
      ${actor.type==='Inventario'?'<span>Objeto sem Aura</span>':game.user.isGM?'<label><input type="checkbox" data-telekinesis-no-aura> Objeto ou alvo sem Aura</label>':''}</fieldset>`;
  }).join('');
}

export function telekinesisChoices(row){
  return [...row.querySelectorAll('[data-telekinesis-target]')].map(field=>({
    id:field.dataset.telekinesisTarget,weight:field.querySelector('[data-telekinesis-weight]')?.valueAsNumber??null,
    noAura:field.querySelector('[data-telekinesis-no-aura]')?.checked??false
  }));
}

export function prepareTelekinesis(config,scene,source,targetIds,choices,sender){
  const {mode,maxMass}=config.telekinesis;
  if(!Object.hasOwn(modes,mode)||!Array.isArray(choices))throw Error('Confira a modalidade e os alvos de Telecinese.');
  const scale=scene.grid.size/scene.grid.distance;
  const actorUuids=new Set([source.actor.uuid]);
  const targets=targetIds.map(id=>{
    const token=scene.tokens.get(id),choice=choices.find(row=>row?.id===id);
    if(!token?.object||!token.actor||!choice||actorUuids.has(token.actor.uuid))throw Error('Escolha alvos distintos com ficha.');
    if(config.lightningPower==='magnet'&&token.actor.type!=='Inventario')
      throw Error('Magnetismo requer um token de objeto metálico, com ficha de Inventário.');
    actorUuids.add(token.actor.uuid);
    const horizontal=Math.hypot(token.object.center.x-source.object.center.x,token.object.center.y-source.object.center.y)/scale;
    if(!Number.isFinite(horizontal)||Math.hypot(horizontal,token.elevation-source.elevation)>config.range+0.001)
      throw Error('Cada alvo deve estar a até '+config.range+' metros do evocador.');
    const weight=weightOf(token.actor)??choice.weight;
    if(!Number.isFinite(weight)||weight<=0)throw Error('Informe a massa em kg de '+token.name+'.');
    if(typeof choice.noAura!=='boolean')throw Error('Confira a Aura de '+token.name+'.');
    return {token,weight,noAura:token.actor.type==='Inventario'||Boolean(sender.isGM&&choice.noAura)};
  });
  const mass=targets.reduce((sum,target)=>sum+target.weight,0);
  return {mode,targets,mass,overload:mass>maxMass+0.00001,maxMass};
}

const timerFlags=effect=>effect?.getFlag(moduleId,'spellTimer');
const currentTime=timer=>timer.clock==='world'?game.time.worldTime:calendarNow(game);
function active(effect,timer){
  if(!effect||effect.disabled||!timer||timer.expired)return false;
  const now=currentTime(timer);
  return Number.isFinite(now)&&now<timer.endsAt;
}

export async function resolveTelekinesis(plan,{item,config,source,message,force,applyMarker}){
  if(plan.overload)return {rows:['Massa total de '+plan.mass+' kg excede o limite de '+plan.maxMass+' kg. A evocação foi gasta e nenhum alvo foi afetado.'],affected:[]};
  const rows=[],controlled=[],affected=[];
  for(const {token,noAura} of plan.targets){
    if(!noAura){
      const result=await spellResistance(token.actor,force,'Magía',{whisper:message.whisper,card:message,token:token});
      if(result?.success!==false){
        rows.push(token.name+(result?.success===true?': passou na RM.':': RM sem resultado. A mesa resolve o alvo.'));
        continue;
      }
    }
    affected.push(token.object);
    if(plan.mode==='topple'){
      if(CONFIG.statusEffects.some(status=>status.id==='prone')){
        await token.actor.toggleStatusEffect('prone',{active:true});
        rows.push(token.name+': tombado.');
      }else rows.push(token.name+': tombado. Registre a queda na cena.');
    }else controlled.push(token);
  }
  if(!controlled.length)return {rows,affected};
  const rounds=config.duration??10,rate=config.telekinesis.speed??speed;
  const state={castId:message.id,mode:plan.mode,sourceTokenUuid:source.uuid,rounds,rate};
  const note='Controle por até '+rounds+' rodadas enquanto o evocador se concentra. Alcance inicial de '+config.range+' m.';
  const existing=item.actor.effects.filter(effect=>timerFlags(effect)?.telekinesis?.role==='concentration');
  for(const effect of existing)await effect.delete();
  const calendar=calendarNow(game),clock=calendar===null?'world':'tagmar',endsAt=(calendar??game.time.worldTime)+rounds*round;
  await applyMarker(item.actor,item,{...config,effectName:'Telecinese · concentração',effectNote:note+' Remova este efeito para encerrar.'},
    source.object,message.id,message.whisper,{clock,endsAt,telekinesis:{...state,role:'concentration',targets:controlled.map(token=>token.uuid)}});
  for(const token of controlled){
    await applyMarker(token.actor,item,{...config,effectName:'Telecinese · '+modes[plan.mode],markerKey:message.id,effectNote:note+' O mestre pode deslocar o alvo até '+rate+' m por rodada.'},
      token.object,message.id,message.whisper,{clock,endsAt,telekinesis:{...state,role:'target',targetTokenUuid:token.uuid}});
    rows.push(token.name+': movimento controlado por Telecinese.');
  }
  return {rows,affected};
}

export async function moveTelekineticToken(effect,delta){
  if(!game.user.isGM)throw Error('O mestre movimenta o alvo na cena.');
  const timer=timerFlags(effect),state=timer?.telekinesis;
  if(state?.role!=='target'||!active(effect,timer))throw Error('Telecinese encerrada.');
  if(moving.has(effect.uuid))throw Error('Aguarde o movimento anterior.');
  moving.add(effect.uuid);
  try{
    const source=await fromUuid(state.sourceTokenUuid),target=await fromUuid(state.targetTokenUuid);
    const concentration=source?.actor?.effects.find(entry=>timerFlags(entry)?.telekinesis?.castId===state.castId&&
      timerFlags(entry)?.telekinesis?.role==='concentration'&&active(entry,timerFlags(entry)));
    if(!concentration)throw Error('A concentração do evocador terminou.');
    if(!target?.object||target.parent.id!==canvas.scene?.id||target.actor?.uuid!==effect.parent.uuid)
      throw Error('Abra a cena do alvo.');
    const {x,y,z}=delta;
    const length=Math.hypot(x,y,z);
    if(!Number.isFinite(length)||length<=0)throw Error('Informe um deslocamento válido.');
    if(state.mode==='drag'&&z!==0)throw Error('Arrastar mantém a elevação.');
    const rate=state.rate??speed;
    const period=Math.floor((currentTime(timer)-(timer.endsAt-(state.rounds??10)*round))/round);
    const used=state.step?.period===period?state.step.used:0;
    if(used+length>rate+0.00001)throw Error('Restam '+Math.max(0,rate-used).toFixed(2)+' m nesta rodada.');
    const scale=target.parent.grid.size/target.parent.grid.distance;
    if(!Number.isFinite(scale)||scale<=0)throw Error('Confira a escala da cena.');
    const center=target.getMovementOrigin();
    const position={x:target.x,y:target.y,elevation:target.elevation};
    const destination={x:Math.round(position.x+x*scale),y:Math.round(position.y+y*scale),elevation:position.elevation+z};
    const arrival=target.getMovementOrigin(destination);
    if(!canvas.dimensions.sceneRect.contains(arrival.x,arrival.y))throw Error('O destino está fora da cena.');
    if(target.object.checkCollision(arrival,{origin:center,type:'move',mode:'any'}))throw Error('Há uma parede no caminho.');
    const key='flags.'+moduleId+'.spellTimer.telekinesis.step';
    await effect.update({[key]:{period,used:used+length}});
    try{
      const completed=await target.move({...destination,action:'displace'},{animate:false});
      if(!completed)throw Error('O Foundry interrompeu o deslocamento.');
    }catch(error){
      const covered=Math.hypot((target.x-position.x)/scale,(target.y-position.y)/scale,target.elevation-position.elevation);
      if(covered>0)await effect.update({[key]:{period,used:Math.min(rate,used+covered)}});
      else await effect.update(state.step?{[key]:state.step}:{['flags.'+moduleId+'.spellTimer.telekinesis.-=step']:null});
      throw error;
    }
  }finally{moving.delete(effect.uuid);}
}

export async function chooseTelekineticMovement(effect){
  const state=timerFlags(effect)?.telekinesis;
  if(state?.role!=='target')return;
  const field=(name,label)=>`<label>${label}<input type="number" name="${name}" value="0" step="any" required></label>`;
  const delta=await foundry.applications.api.DialogV2.prompt({
    window:{title:'Deslocar por Telecinese'},
    content:'<p>Valores em metros. Negativos movem na direção contrária.</p>'+field('x','Direita')+field('y','Baixo')+
      (state.mode==='move'?field('z','Subir'):''),
    ok:{label:'Deslocar',callback:(_event,button)=>{
      const fields=button.form.elements;
      return {x:fields.x.valueAsNumber,y:fields.y.valueAsNumber,z:fields.z?.valueAsNumber??0};
    }},
    rejectClose:false
  });
  if(delta)await moveTelekineticToken(effect,delta);
}

export async function endTelekinesis(effect){
  const state=timerFlags(effect)?.telekinesis;
  if(state?.role!=='concentration'||!game.user.isGM||!state.targets)return;
  for(const uuid of state.targets){
    const target=await fromUuid(uuid);
    const ids=target?.actor?.effects.filter(entry=>timerFlags(entry)?.telekinesis?.castId===state.castId).map(entry=>entry.id)??[];
    if(ids.length)await target.actor.deleteEmbeddedDocuments('ActiveEffect',ids);
  }
}
