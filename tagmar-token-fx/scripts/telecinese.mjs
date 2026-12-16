import {fxEnabled} from './fx-enabled.mjs';
import {edgeDistance} from './core.mjs';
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
    const weightField=rule.telekinesis.limit===false?'':weight===null||rule.telekinesis.edited&&game.user.isGM?`<label>Massa (kg)<input type="number" min="0.01" step="any" value="${weight??''}" data-telekinesis-weight></label>`:`<span>${weight} kg</span>`;
    return `<fieldset data-telekinesis-target="${escape(id)}"><legend>${escape(name)}</legend>${weightField}
      ${rule.telekinesis.roll===false?'':actor.type==='Inventario'?'<span>Objeto sem Aura</span>':game.user.isGM?'<label><input type="checkbox" data-telekinesis-no-aura> Objeto ou alvo sem Aura</label>':''}</fieldset>`;
  }).join('');
}

export function telekinesisChoices(row){
  return [...row.querySelectorAll('[data-telekinesis-target]')].map(field=>({
    id:field.dataset.telekinesisTarget,weight:field.querySelector('[data-telekinesis-weight]')?.valueAsNumber??null,
    noAura:field.querySelector('[data-telekinesis-no-aura]')?.checked??false
  }));
}

export function prepareTelekinesis(config,scene,source,targetIds,choices,sender){
  const {mode,maxMass,limit}=config.telekinesis;
  if(!Object.hasOwn(modes,mode)||!Array.isArray(choices))throw Error('Confira a modalidade e os alvos de Telecinese.');
  const scale=scene.grid.size/scene.grid.distance;
  const actorUuids=new Set([source.actor.uuid]);
  const targets=targetIds.map(id=>{
    const token=scene.tokens.get(id),choice=choices.find(row=>row?.id===id);
    if(!token?.object||!token.actor||!choice||actorUuids.has(token.actor.uuid))throw Error('Escolha alvos distintos com ficha.');
    if(config.lightningPower==='magnet'&&!config.telekinesis.edited&&token.actor.type!=='Inventario')
      throw Error('Magnetismo requer um token de objeto metálico, com ficha de Inventário.');
    actorUuids.add(token.actor.uuid);
    const horizontal=Math.hypot(token.object.center.x-source.object.center.x,token.object.center.y-source.object.center.y)/scale;
    const distance=[1,1.5].includes(config.range)?edgeDistance(scene,source,token,{elevation:true}):Math.hypot(horizontal,token.elevation-source.elevation);
    if(config.range!=null&&(!Number.isFinite(distance)||distance>config.range+0.001))
      throw Error('Cada alvo deve estar a até '+config.range+' metros do evocador.');
    const weight=config.telekinesis.edited&&sender.isGM&&choice.weight!=null?choice.weight:weightOf(token.actor)??choice.weight;
    if(limit!==false&&(!Number.isFinite(weight)||weight<=0))throw Error('Informe a massa em kg de '+token.name+'.');
    if(typeof choice.noAura!=='boolean')throw Error('Confira a Aura de '+token.name+'.');
    return {token,weight:limit===false?0:weight,noAura:config.telekinesis.roll===false||token.actor.type==='Inventario'||Boolean(sender.isGM&&choice.noAura)};
  });
  const mass=targets.reduce((sum,target)=>sum+target.weight,0);
  return {mode,targets,mass,overload:limit!==false&&mass>maxMass+0.00001,maxMass};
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
  const note=(config.telekinesis.edited&&config.effectNote?config.effectNote+' ':'')+'Controle por até '+rounds+' rodadas enquanto o evocador se concentra.'+(Number.isFinite(config.range)?' Alcance inicial de '+config.range+' m.':'');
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

function magnetTimer(effect,id){
  const timer=timerFlags(effect);
  if(!game.user.isGM||!effect?.parent?.effects.has(effect.id)||!active(effect,timer)||timer.magnetFx?.id!==id)
    throw Error('Magnetismo encerrado.');
  if(timer.scenePoint?.sceneId!==canvas.scene?.id)throw Error('Abra a cena do ponto focal.');
  return timer;
}

export async function attractMarked(effect,message,choices){
  const {scenePoint:p,magnetFx:fx}=magnetTimer(effect,message.id);
  const rows=[],scene=canvas.scene,scale=scene.grid.size/scene.grid.distance;
  for(const {id,weight,noAura} of choices){
    const t=scene.tokens.get(id);
    if(!t?.actor||!t.object)continue;
    const name=t.name+': ';
    const inside=()=>Math.hypot(t.object.center.x-p.x,t.object.center.y-p.y)<=fx.radius*scale+0.001;
    if(!inside()){rows.push(name+'fora do raio de atração.');continue;}
    if(fx.limit&&(!Number.isFinite(weight)||weight<=0||weight>fx.maxMass)){
      rows.push(name+'confira a massa, até '+fx.maxMass+' kg.');continue;
    }
    if(fx.roll&&t.actor.type!=='Inventario'&&!noAura){
      const result=await spellResistance(t.actor,fx.force,'Magía',{whisper:message.whisper,card:message,token:t});
      if(result?.success!==false){rows.push(name+(result?.success?'passou na RM.':'RM sem resultado.'));continue;}
    }
    magnetTimer(effect,message.id);
    if(!t.object||!inside()){rows.push(name+'fora do raio de atração.');continue;}
    const origin=t.getMovementOrigin(),x=Math.round(t.x+p.x-origin.x),y=Math.round(t.y+p.y-origin.y);
    if(x===t.x&&y===t.y){rows.push(name+'já está no ponto focal.');continue;}
    if(t.object.checkCollision(t.getMovementOrigin({x,y}),{origin,type:'move',mode:'any'})){
      rows.push(name+'há uma parede no caminho.');continue;
    }
    const moved=await t.move({x,y,elevation:t.elevation,action:'displace'},{animate:false});
    rows.push(name+(moved?'atraído.':'deslocamento interrompido.'));
  }
  return rows;
}

export function registerMagnetism(){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const button=html.querySelector('[data-fx-attract]');
    if(!button)return;
    if(!game.user.isGM||!fxEnabled())return button.remove();
    button.onclick=async()=>{
      if(moving.has(message.uuid))return;
      moving.add(message.uuid);
      try{
        const item=await fromUuid(message.getFlag(moduleId,'castRequest')?.itemUuid);
        const effect=item?.actor?.effects.find(e=>timerFlags(e)?.magnetFx?.id===message.id);
        const {magnetFx:fx}=magnetTimer(effect,message.id);
        const targets=[...game.user.targets].filter(t=>t.actor&&t.document.parent.id===canvas.scene.id);
        if(!targets.length)throw Error('Marque os alvos que a mesa decidiu atrair.');
        const escape=foundry.utils.escapeHTML;
        const choices=await foundry.applications.api.DialogV2.prompt({
          window:{title:'Magnetismo · atrair alvos'},
          content:'<p>Raio de '+fx.radius+' m.'+(fx.limit?' Até '+fx.maxMass+' kg por alvo, incluindo o portador.':'')+'</p>'+
            telekinesisFields({telekinesis:{...fx,edited:true}},targets,escape),
          ok:{label:'Atrair',callback:(_ev,b)=>telekinesisChoices(b.form)},rejectClose:false
        });
        if(!choices)return;
        const rows=await attractMarked(effect,message,choices);
        if(rows.length)await ChatMessage.create({speaker:{scene:canvas.scene.id,actor:item.actor.id,alias:item.actor.name},whisper:message.whisper,
          content:'<h3>Magnetismo</h3>'+rows.map(s=>'<p>'+escape(s)+'</p>').join('')});
      }catch(e){ui.notifications.warn(e.message);}finally{moving.delete(message.uuid);}
    };
  });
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
