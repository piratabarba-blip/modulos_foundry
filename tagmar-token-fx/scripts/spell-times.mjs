import {renderArmorBalance} from './elemental-protection.mjs';
import {postPerception} from './percepcao.mjs';
import {toggleSubmersion} from './combate-submerso.mjs';
import {toggleWildMovement} from './efeitos-corpo.mjs';
import {chooseTelekineticMovement} from "./telecinese.mjs";
import {climateDetail,updateClimateTemperature} from './protecao-climatica.mjs';
import {requestDishonor} from './oath-event.mjs';
import {honorUsesAvailable,requestHonorUse} from './honor-place.mjs';
import {bonusLabel} from './bonus-rules.mjs';
import {sphereBalance} from './karma-sphere.mjs';
import {toggleDome} from './domo-protetor.mjs';
import {amuletBalance,toggleAmuletAura} from './amulet.mjs';
import {isShieldNotice,shieldNote} from './escudo-mistico.mjs';
import {trackingStatus,canRemoveTracking} from './tracking-marks.mjs';
import {temporaryEHRemaining,temporaryResourceRemaining} from './temporary-eh.mjs';
import {adjustmentFor} from './cast-rules.mjs';
import {renderSheetAdjustments} from './sheet-adjustments.mjs';
import {bindTraditionActions,traditionActions} from './tradicao-tatuagem.mjs';
import {illusionControls,illusionActions,bindIllusionActions} from './illusion-effects.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow,validTimer} from './timers.mjs';
import {transformationState,requestReturn} from './transformation.mjs';
import {summonState,requestDismissSummon,canDismissSummon} from './summoning.mjs';
import {summonJobs,requestCancelSummon} from './summon-jobs.mjs';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const openSheets=new Map();
const consumingUses=new Set();
const readyUses=(timer,now)=>timer.useRechargeSeconds&&Number.isFinite(timer.rechargeAt)&&Number.isFinite(now)&&now>=timer.rechargeAt?timer.totalUses:timer.remainingUses;
const effectsTabSelected=new WeakMap();

export async function beginMysticRecording(actor,effect,game){
  const timer=effect?.getFlag(MODULE_ID,'spellTimer');
  const now=timer?.clock==='world'?game.time.worldTime:calendarNow(game);
  if(!actor.isOwner||effect?.parent!==actor||effect.disabled||timer?.expired||timer?.remainingUses!==1||
      timer.recordingSeconds!==3600||!Number.isFinite(now)||now>=timer.endsAt)
    throw Error('Este livro já foi usado, expirou ou não está disponível.');
  const duration=Math.min(timer.recordingSeconds,timer.endsAt-now);
  const base='flags.'+MODULE_ID+'.spellTimer';
  await effect.update({[base+'.remainingUses']:0,[base+'.endsAt']:now+duration,
    [base+'.note']:timer.note+' Captação iniciada. Encante o livro novamente depois do prazo.',
    'duration.startTime':game.time.worldTime,'duration.seconds':duration});
}

export async function restoreTreeKarma(actor,effect) {
  const timer=effect.getFlag(MODULE_ID,'spellTimer');
  if(!actor.isOwner||effect.disabled||timer?.expired||!timer?.karmaFromUse||!timer.useRechargeSeconds)return 0;
  const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
  if(!Number.isFinite(now)||readyUses(timer,now)!==1)return 0;
  const key=actor.type==='NPC'?'karma_npc':'karma';
  const {value,max}=actor.system[key]??{};
  if(!Number.isFinite(value)||!Number.isFinite(max))throw Error('Confira o Karma atual e máximo do evocador.');
  const restored=Math.min(max-value,timer.karmaFromUse);
  if(restored<=0){ui.notifications.info('O Karma já está no máximo.');return 0;}
  const base=`flags.${MODULE_ID}.spellTimer`;
  await effect.update({[`${base}.remainingUses`]:0,[`${base}.rechargeAt`]:now+timer.useRechargeSeconds});
  try{await actor.update({[`system.${key}.value`]:value+restored});}
  catch(error){
    await effect.update({[`${base}.remainingUses`]:timer.remainingUses,[`${base}.rechargeAt`]:timer.rechargeAt??null});
    throw error;
  }
  return restored;
}

const documents=collection=>Array.from(collection?.contents??collection??[]);

export function activeVisualTimes(actor,game) {
  const items=new Map();
  const remember=owner=>{for(const item of documents(owner?.items))if(item.uuid)items.set(item.uuid,item);};
  remember(actor);
  for(const owner of documents(game.actors))remember(owner);
  for(const scene of documents(game.scenes))for(const token of documents(scene.tokens))if(!token.actorLink)remember(token.actor);
  const rows=[];
  for(const item of items.values()){
    const timer=item.getFlag(MODULE_ID,'activeJb2a');
    if(!validTimer(timer))continue;
    const ownedHere=item.actor?.uuid===actor.uuid;
    const scene=game.scenes?.get?.(timer.sceneId);
    const affected=timer.config?.mode!=='area'&&timer.targets.some(id=>scene?.tokens?.get?.(id)?.actor?.uuid===actor.uuid);
    if(!ownedHere&&!affected)continue;
    // A mesma magia pode ter aviso e visual. Só juntá-los se seus prazos coincidirem.
    const duplicate=documents(actor.effects).some(effect=>{
      const notice=effect.getFlag(MODULE_ID,'spellTimer');
      return !effect.disabled&&!notice?.expired&&notice?.source===item.uuid&&Math.abs(notice.endsAt-timer.endsAt)<1;
    });
    if(!duplicate)rows.push({item,timer});
  }
  return rows;
}

export function remainingLabel(seconds) {
  if(seconds===null)return 'Calendário indisponível';
  if(seconds<=0)return 'Expirado';
  let remaining=Math.ceil(seconds);const pieces=[];
  const years=Math.floor(remaining/(361*86400));
  if(years){
    pieces.push(years+' '+(years===1?'ano':'anos'));
    remaining%=361*86400;
  }
  for(const [unit,size] of [['sem',604800],['d',86400],['h',3600],['min',60],['s',1]]){
    if(years&&unit==='sem')continue;
    const count=Math.floor(remaining/size);remaining%=size;
    if(count)pieces.push(`${count} ${unit}`);
    if(pieces.length===2)break;
  }
  return pieces.join(' ');
}

export function renderSpellTimes(app,html) {
  const root=html?.[0]??html,actor=app.actor??app.document;
  if(!root?.querySelector||!actor?.effects)return;
  renderArmorBalance(root,actor);
  renderSheetAdjustments(actor,root);
  const nav=root.querySelector('.prim-tabs'),body=root.querySelector('.sheet-primary');
  if(!nav||!body)return;
  if(!nav.dataset.tagmarSpellTimes){
    nav.dataset.tagmarSpellTimes='bound';
    nav.addEventListener('click',event=>{
      const link=event.target.closest('[data-tab]');
      if(link){
        const selected=link.dataset.tab==='efeitos';
        effectsTabSelected.set(app,selected);
        if(selected)queueMicrotask(()=>{if(root.isConnected)renderSpellTimes(app,root);});
      }
    });
  }
  let tab=body.querySelector('.tab[data-tab="efeitos"]');
  if(!tab){
    const label=document.createElement('label');label.className='mediaeval tagmar-fx-effects-tab';
    label.innerHTML='<a class="item" data-tab="efeitos" title="Efeitos com duração">Efeitos</a>';nav.append(label);
    tab=document.createElement('div');tab.className='tab efeitos container';tab.dataset.tab='efeitos';tab.dataset.group='primary';
    body.querySelector('.tab[data-tab]')?.parentElement.append(tab);
    // Tabs do Foundry delega os cliques; não registrar outro controlador.
    if(effectsTabSelected.get(app))app._tabs?.[0]?.activate('efeitos');
    if(app._tabs?.[0]?.active==='efeitos')tab.classList.add('active');
  }
  let panel=tab.querySelector('.tagmar-spell-times');
  if(!panel){panel=document.createElement('section');panel.className='tagmar-spell-times';tab.prepend(panel);}
  const now=calendarNow(game);
  const effects=Array.from(actor.effects).filter(e=>e.getFlag(MODULE_ID,'spellTimer'));
  const visuals=activeVisualTimes(actor,game);
  const visualRows=visuals.map(({item,timer})=>{
    const status=now!==null&&now<timer.startsAt?'Aguardando início':remainingLabel(now===null?null:timer.endsAt-now);
    const expired=now!==null&&now>=timer.endsAt;
    return `<tr class="${expired?'inactive':''}"><td><img src="${escape(item.img||'icons/svg/clockwork.svg')}" width="28" height="28" alt=""></td><td>${escape(item.name)}<small style="display:block">${timer.config?.lightEnabled?'Visual e iluminação':'Efeito visual'}${timer.config?.mode==='area'?(timer.area?.shape==='point'?' no ponto':' na área'):''}</small></td><td>${escape(status)}</td><td>${item.isOwner?`<button type="button" data-end-visual-time="${escape(item.uuid)}" data-timer-id="${escape(timer.id)}" title="Encerrar o visual e a luz desta magia" aria-label="Encerrar ${escape(item.name)}"><i class="fas fa-stop"></i></button>`:''}</td></tr>`;
  }).join('');
  panel.innerHTML=`<h3 class="fairyDust">Tempo de magias e técnicas</h3><p class="hint">Duração dos efeitos; penalidades configuradas valem enquanto o efeito estiver ativo.</p><table><thead><tr><th></th><th>Efeito</th><th>Tempo restante</th><th></th></tr></thead><tbody>${effects.map(e=>{
    const timer=e.getFlag(MODULE_ID,'spellTimer');
    const effectNow=timer.clock==='world'?game.time.worldTime:now;
    const expired=timer.expired===true||(Number.isFinite(effectNow)&&Number.isFinite(timer.endsAt)&&effectNow>=timer.endsAt);
    const state=timer.recurringRM;
    const signed=n=>n>0?'+'+n:String(n);
    const adjustments=timer.adjustments??{combat:adjustmentFor(state??{},'combat'),skill:adjustmentFor(state??{},'skill')};
    const flight=timer.flightSpeed===null?'Voo com a VB do solo':Number.isFinite(timer.flightSpeed)?'VB em voo: '+timer.flightSpeed:'';
    const detail=[shieldNote(e,timer),climateDetail(timer.climateProtection),flight,actor.isOwner&&!expired&&!e.disabled&&timer.trackMark?trackingStatus(timer.trackMark):"",timer.karmaSphere?`Karma na esfera: ${sphereBalance(timer)}`:"",timer.temporaryEF?`EF temporária: ${temporaryResourceRemaining(actor,'EF',e.id)} / ${timer.temporaryEF.amount}`:'',...(timer.bonuses??[]).filter(r=>!['EH','EF','COMBAT','SKILL'].includes(r.attribute)).map(r=>r.attribute==='SKILL_TRAIN'?r.name+' · treino de nível 1':`${(r.attribute==='SKILL_NAME'?r.name:bonusLabel(r.attribute))}: ${r.value>0?'+':''}${r.value}`),timer.temporaryEH?`EH temporária: ${temporaryEHRemaining(actor,e.id)} / ${timer.temporaryEH.amount}`:'',timer.invisible?'Invisibilidade':'',(state?.leftArea&&!e.disabled&&!state?.immune?'Fora da área; efeito mantido. ':'')+(state?.outside?'Fora da área':state?.immune?(state?.persistAfterExit?'Imune até terminar a magia':'Imune até sair e entrar'):state?.savedThisTurn?'Sem efeitos neste turno':(adjustments.combat||adjustments.skill)?`Combate: ${signed(adjustments.combat)}; habilidades: ${signed(adjustments.skill)}` : '')].filter(Boolean).join(' · ');
    const protection=timer.amulet?amuletBalance(actor,timer.amulet):null;
    const amuletControls=protection&&!expired&&!e.disabled?
      '<small style="display:block">Amuleto: '+protection.remaining+' / '+timer.amulet.max+'</small>'+
      (actor.isOwner?'<button type="button" data-amulet-aura="'+escape(e.id)+'">'+
        (protection.inAura?'Informar amuleto fora da aura':'Informar amuleto na aura')+'</button>':''):'';
    const domeControls=actor.isOwner&&timer.dome?.toggle&&!expired&&!e.disabled?
      '<button type="button" data-dome-toggle="'+escape(e.id)+'">'+(timer.dome.active?'Desativar domo':'Reativar domo')+'</button>':'';
    const pool=timer.protectionPool;
    const activePool=pool&&!expired&&!e.disabled&&(!timer.dome||timer.dome.active);
    const manualShield=isShieldNotice(e,timer);
    const poolLabel=manualShield?'Absorção por rodada: '+pool.max:pool?.kind==='single'?'Absorção '+(pool.element==='fire'?'de fogo ':'')+'por golpe: '+pool.max:pool?'Reserva: '+pool.remaining+' / '+pool.max:'';
    const available=timer.honorBond?honorUsesAvailable(actor,timer):readyUses(timer,effectNow);
    const uses=Number.isSafeInteger(available)?available:0;
    const useLabel=timer.honorBond?uses+' uso(s) da relíquia disponível(is) hoje':uses>0?uses+(uses===1?' uso restante':' usos restantes'):timer.useRechargeSeconds?
      'Reativação · '+remainingLabel(Number.isFinite(effectNow)?timer.rechargeAt-effectNow:null):timer.totalUses>0&&timer.usesKeepEffect?(timer.usesExhaustedLabel??'Usos da redução esgotados'):'';
    const potionActions=!expired&&!e.disabled&&game.user.isGM?timer.potionTransition?.suppressible&&!timer.potionTransition.disturbed?'<button type="button" data-potion-disturb="'+escape(e.id)+'">Interromper descanso</button>':timer.potionCurse?'<button type="button" data-potion-disenchant="'+escape(e.id)+'">Registrar desencanto</button>':'':'';
    const status=timer.endedByRM?'Encerrado: resistiu à magia':expired?'Expirado':timer.endedByDistance?'Encerrado: fora do alcance do evocador':e.disabled?'Inativo':timer.condition||remainingLabel(Number.isFinite(effectNow)?timer.endsAt-effectNow:null);
    return `<tr class="${expired||e.disabled?'inactive':''}"><td><img src="${escape(e.img||'icons/svg/clockwork.svg')}" width="28" height="28" alt=""></td><td>${escape(e.name)}<small style="display:block">${escape(detail)}</small>${illusionControls(e,timer)}</td><td>${escape(status)}${activePool?`<small style="display:block">${escape(poolLabel)}</small>`:''}${!expired&&!e.disabled&&useLabel?`<small style="display:block">${escape(useLabel)}</small>`:''}</td><td>${timer.scenePoint?.sceneId===canvas.scene?.id&&!expired&&!e.disabled?`<button type="button" data-locate-spell-point="${escape(e.id)}">Ver ponto</button>`:''}${actor.isOwner?`${!expired&&!e.disabled&&uses>0?`<button type="button" data-consume-spell-use="${escape(e.id)}" title="Registrar um uso de ${escape(e.name)}">${timer.useActionLabel?escape(timer.useActionLabel):timer.honorBond?"Invocar a honra do lugar":timer.recordingSeconds?"Iniciar captação":timer.karmaFromUse?"Restaurar Karma":"Registrar uso"}</button>`:''}${activePool&&!manualShield?`<div data-protection-pool="${escape(e.id)}"><input type="number" min="1" step="1" aria-label="Pontos de ${escape(e.name)}" placeholder="Pontos"><button type="button" data-change-pool="damage" title="${pool.element==='fire'?'Aplicar dano de fogo':pool.element?'Aplicar dano do elemento':'Aplicar dano ao escudo'}">Aplicar</button>${pool.restore?'<button type="button" data-change-pool="restore">Recuperar</button>':''}</div>`:''}${canRemoveTracking(timer)?`<button type="button" data-remove-spell-time="${escape(e.id)}" title="${manualShield?'Encerrar Escudo Místico':'Remover este aviso de duração'}" aria-label="Remover ${escape(e.name)}"><i class="fas fa-trash"></i></button>`:''}`:''}${game.user.isGM&&!expired&&!e.disabled&&timer.perception?`<button type="button" data-perception-scan="${escape(e.id)}">Conferir alcance</button>`:""}${domeControls}${amuletControls}${potionActions}${illusionActions(e,timer)}${traditionActions(e,timer)}${actor.isOwner&&!expired&&!e.disabled&&timer.hydrotolerance?`<button type="button" data-submersion="${escape(e.id)}">${timer.hydrotolerance.submerged?"Submerso · indicar superfície":"Na superfície · indicar submersão"}</button>`:""}${actor.isOwner&&!expired&&!e.disabled&&timer.wildMovement?`<button type="button" data-wild-movement="${escape(e.id)}">${timer.wildMovement.mode==="run"?"Correndo · passar a andar":"Andando · passar a correr"}</button>`:""}${game.user.isGM&&!expired&&!e.disabled&&timer.telekinesis?.role==="target"?`<button type="button" data-telekinesis-move="${escape(e.id)}">Deslocar alvo</button>`:""}${game.user.isGM&&!expired&&!e.disabled&&timer.climateProtection?`<button type="button" data-climate-effect="${escape(e.id)}">Informar temperatura</button>`:''}${game.user.isGM&&!expired&&!e.disabled&&timer.honorOath?`<button type="button" data-trigger-dishonor="${escape(e.id)}">Resolver tentativa de desonra</button>`:''}</td></tr>`;
  }).join('')+visualRows||'<tr><td colspan="4">Nenhuma magia ou técnica com duração registrada.</td></tr>'}</tbody></table>`;
  bindIllusionActions(panel,actor);
  bindTraditionActions(panel,actor);
  for(const button of panel.querySelectorAll('[data-perception-scan]'))button.addEventListener('click',async event=>{
    event.preventDefault();
    try{await postPerception(actor,actor.effects.get(button.dataset.perceptionScan));}
    catch(error){ui.notifications.warn(error.message);}
  });
  const summons=documents(game.actors).filter(a=>{const s=summonState(a);return s&&(s.casterUuid===actor.uuid||a.uuid===actor.uuid);});
  const waiting=documents(game.scenes).flatMap(scene=>summonJobs(scene).filter(j=>j.casterUuid===actor.uuid).map(job=>({scene,job})));
  if(waiting.length){
    const section=document.createElement('section');
    section.innerHTML=`<h3 class="fairyDust">Invocações aguardando</h3><table><tbody>${waiting.map(({scene,job})=>`<tr><td><img src="${escape(job.img||'icons/svg/mystery-man.svg')}" width="28" height="28" alt=""></td><td>${escape(job.name)}<small style="display:block">${job.entries.length} criatura(s)</small></td><td>${escape(job.status==='interrupted'?'Interrompida: '+job.error:job.status==='running'?'Criando criaturas…':remainingLabel(now===null?null:job.dueAt-now).replace('Expirado','Aguardando mestre'))}</td><td>${game.user.isGM?`<button type="button" data-cancel-summon="${escape(job.id)}" data-summon-scene="${escape(scene.id)}" title="Cancelar agendamento"><i class="fas fa-stop"></i></button>`:''}</td></tr>`).join('')}</tbody></table>`;
    panel.append(section);
    section.querySelectorAll('[data-cancel-summon]').forEach(button=>button.addEventListener('click',async event=>{
      event.preventDefault();try{await requestCancelSummon(game.scenes.get(button.dataset.summonScene),button.dataset.cancelSummon);}catch(error){ui.notifications.error(error.message);}
    }));
  }
  if(summons.length){
    const section=document.createElement('section');
    section.innerHTML=`<h3 class="fairyDust">Criaturas invocadas</h3><table><tbody>${summons.map(a=>{
      const s=summonState(a);
      return `<tr><td><img src="${escape(a.img)}" width="28" height="28" alt=""></td><td>${escape(s.formName)}</td><td>${escape(s.lastingCreation?"Permanente":s.permanent?"Até a morte de um dos dois":remainingLabel(s.clock==='world'?s.endsAt-game.time.worldTime:now===null?null:s.endsAt-now))}</td><td>${canDismissSummon(a)?`<button type="button" data-dismiss-summon="${escape(a.id)}" title="Encerrar invocação"><i class="fas fa-stop"></i></button>`:''}</td></tr>`;
    }).join('')}</tbody></table>`;
    panel.append(section);
    section.querySelectorAll('[data-dismiss-summon]').forEach(button=>button.addEventListener('click',async event=>{
      event.preventDefault();try{await requestDismissSummon(game.actors.get(button.dataset.dismissSummon));}catch(error){ui.notifications.error(error.message);}
    }));
  }
  const token=actor.isToken?actor.token:null,state=transformationState(token);
  if(state){
    const banner=document.createElement('div');banner.className='tagmar-transformation-status';
    const formNow=state.clock==='world'?game.time.worldTime:now;
    const formTime=state.endsAt===null?'Permanente':remainingLabel(Number.isFinite(formNow)?state.endsAt-formNow:null);
    banner.innerHTML=`<p><strong>Forma atual: ${escape(state.formName)}</strong> · ${escape(formTime)}</p>${actor.isOwner?'<button type="button" data-return-form>Voltar à forma original</button>':''}`;
    panel.querySelector(':scope > table').after(banner);
    banner.querySelector('[data-return-form]')?.addEventListener('click',async event=>{
      event.preventDefault();event.stopPropagation();
      try{await requestReturn(token);}catch(error){ui.notifications.error(error.message);}
    });
  }
  for(const button of panel.querySelectorAll('[data-end-visual-time]'))button.addEventListener('click',async event=>{
    event.preventDefault();event.stopPropagation();
    const item=visuals.find(row=>row.item.uuid===button.dataset.endVisualTime)?.item;
    if(!item?.isOwner||item.getFlag(MODULE_ID,'activeJb2a')?.id!==button.dataset.timerId)return;
    try{await item.unsetFlag(MODULE_ID,'activeJb2a');renderSpellTimes(app,root);}catch(error){ui.notifications.error(error.message);}
  });
  for(const button of panel.querySelectorAll('[data-telekinesis-move]'))button.addEventListener('click',async event=>{
    event.preventDefault();
    try{await chooseTelekineticMovement(actor.effects.get(button.dataset.telekinesisMove));}
    catch(error){ui.notifications.warn(error.message);}
  });
  for(const button of panel.querySelectorAll('[data-dome-toggle]'))button.addEventListener('click',async event=>{
    event.preventDefault();
    try{await toggleDome(actor.effects.get(button.dataset.domeToggle));renderSpellTimes(app,html);}
    catch(error){ui.notifications.warn(error.message);}
  });
  for(const button of panel.querySelectorAll('[data-amulet-aura]'))button.addEventListener('click',async event=>{
    event.preventDefault();
    try{
      await toggleAmuletAura(actor,actor.effects.get(button.dataset.amuletAura));
      renderSpellTimes(app,html);
    }catch(error){ui.notifications.warn(error.message);}
  });
  for(const button of panel.querySelectorAll('[data-submersion]'))button.addEventListener('click',async event=>{
    event.preventDefault();
    try{await toggleSubmersion(actor.effects.get(button.dataset.submersion));renderSpellTimes(app,html);}
    catch(error){ui.notifications.warn(error.message);}
  });
  for(const button of panel.querySelectorAll('[data-wild-movement]'))button.addEventListener('click',async event=>{
    event.preventDefault();
    try{await toggleWildMovement(actor.effects.get(button.dataset.wildMovement));renderSpellTimes(app,html);}
    catch(error){ui.notifications.warn(error.message);}
  });
  for(const button of panel.querySelectorAll('[data-climate-effect]'))button.addEventListener('click',async event=>{
    event.preventDefault();
    const effect=actor.effects.get(button.dataset.climateEffect);
    try{
      const temperature=await foundry.applications.api.DialogV2.prompt({
        window:{title:'Temperatura ambiente'},
        content:'<label>Temperatura em °C<input type="number" name="temperature" min="-273.15" step="any" required autofocus></label>',
        ok:{callback:(_event,pressed)=>pressed.form.elements.temperature.valueAsNumber},
        rejectClose:false
      });
      if(temperature==null)return;
      await updateClimateTemperature(actor,effect,temperature);
      renderSpellTimes(app,root);
    }catch(error){ui.notifications.error(error.message);}
  });
  for(const button of panel.querySelectorAll('[data-potion-disturb],[data-potion-disenchant]'))button.addEventListener('click',async event=>{
    event.preventDefault();
    if(!game.user.isGM)return;
    const effect=actor.effects.get(button.dataset.potionDisturb??button.dataset.potionDisenchant);
    const timer=effect?.getFlag(MODULE_ID,'spellTimer');
    if(!timer||effect.disabled||timer.expired)return;
    try{
      if(button.dataset.potionDisturb&&timer.potionTransition?.suppressible)await effect.update({['flags.'+MODULE_ID+'.spellTimer.potionTransition.disturbed']:true});
      if(button.dataset.potionDisenchant&&timer.potionCurse&&await foundry.applications.api.DialogV2.confirm({window:{title:'Desencanto'},content:'<p>Confirme que o ritual de desencanto foi realizado.</p>'}))await effect.delete();
    }catch(error){ui.notifications.error(error.message);}
  });
  for(const button of panel.querySelectorAll('[data-locate-spell-point]'))button.addEventListener('click',event=>{
    event.preventDefault();event.stopPropagation();
    const point=actor.effects.get(button.dataset.locateSpellPoint)?.getFlag(MODULE_ID,'spellTimer')?.scenePoint;
    if(point?.sceneId===canvas.scene?.id)void canvas.animatePan({x:point.x,y:point.y});
  });
  for(const button of panel.querySelectorAll('[data-change-pool]'))button.addEventListener('click',async event=>{
    event.preventDefault();event.stopPropagation();
    const group=button.closest('[data-protection-pool]');
    const effect=actor.effects.get(group.dataset.protectionPool);
    const timer=effect?.getFlag(MODULE_ID,'spellTimer');
    const pool=timer?.protectionPool;
    const current=timer?.clock==='world'?game.time.worldTime:calendarNow(game);
    const points=group.querySelector('input').valueAsNumber;
    if(!actor.isOwner||!pool||effect.disabled||timer.expired||consumingUses.has(effect.uuid))return;
    if(Number.isFinite(timer.endsAt)&&Number.isFinite(current)&&current>=timer.endsAt)return;
    if(!Number.isSafeInteger(points)||points<=0){ui.notifications.warn('Informe uma quantidade inteira de pontos.');return;}
    const restore=button.dataset.changePool==='restore';
    if(restore&&!pool.restore)return;
    const remaining=restore?Math.min(pool.max,pool.remaining+points):pool.kind==='single'?pool.max-points:pool.remaining-points;
    const broken=!pool.sustained&&(remaining<0||(remaining===0&&pool.kind==='exhaustion'));
    consumingUses.add(effect.uuid);button.disabled=true;
    try{
      if(broken)await effect.delete();
      else if(pool.kind!=='single')await effect.update({[`flags.${MODULE_ID}.spellTimer.protectionPool.remaining`]:remaining});
      renderSpellTimes(app,root);
    }catch(error){ui.notifications.error(error.message);}
    finally{consumingUses.delete(effect.uuid);button.disabled=false;}
  });
  for(const button of panel.querySelectorAll('[data-consume-spell-use]'))button.addEventListener('click',async event=>{
    event.preventDefault();event.stopPropagation();
    const effect=actor.effects.get(button.dataset.consumeSpellUse);
    const timer=effect?.getFlag(MODULE_ID,'spellTimer');
    const current=timer?.clock==='world'?game.time.worldTime:calendarNow(game);
    if(!actor.isOwner||!timer||effect.disabled||timer.expired)return;
    const available=timer.honorBond?honorUsesAvailable(actor,timer):readyUses(timer,current);
    if(!Number.isSafeInteger(available)||available<=0)return;
    if(Number.isFinite(timer.endsAt)&&Number.isFinite(current)&&current>=timer.endsAt)return;
    if(consumingUses.has(effect.uuid))return;
    consumingUses.add(effect.uuid);button.disabled=true;
    try{
      if(timer.honorBond){
        await requestHonorUse(actor,effect);
      }else if(timer.recordingSeconds){
        await beginMysticRecording(actor,effect,game);
      }else if(timer.karmaFromUse){
        if(await foundry.applications.api.DialogV2.confirm({window:{title:"Restaurar Karma"},content:"<p>Confirme que o evocador se conectou à árvore pelo solo.</p>"}))
          await restoreTreeKarma(actor,effect);
      }else {
        const name = effect.name, remaining = available - 1;
        let detail;
        if (!remaining && timer.useRechargeSeconds) {
          if (!Number.isFinite(current)) throw Error('O relógio do efeito está indisponível.');
          await effect.update({[`flags.${MODULE_ID}.spellTimer.remainingUses`]:0,
            [`flags.${MODULE_ID}.spellTimer.rechargeAt`]:current+timer.useRechargeSeconds});
          detail = 'Próximo uso em ' + remainingLabel(timer.useRechargeSeconds) + '.';
        } else if (!remaining && !timer.usesKeepEffect) {
          await effect.delete();
          detail = 'Último uso consumido. Efeito encerrado.';
        } else {
          await effect.update({[`flags.${MODULE_ID}.spellTimer.remainingUses`]:remaining});
          detail = remaining > 1 ? 'Restam ' + remaining + ' usos.' : remaining ? 'Resta 1 uso.' : 'Último uso consumido. O efeito continua ativo.';
        }
        try {
          await ChatMessage.create({
            speaker:ChatMessage.getSpeaker({actor,token:actor.token}),
            whisper:[...new Set([game.user.id,...game.users.filter(user=>user.isGM).map(user=>user.id)])],
            content:'<section class="tagmar-cast-card"><header><strong>'+escape(name)+'</strong></header><div>Uso registrado. '+escape(detail)+'</div></section>'
          });
        } catch (error) {
          console.warn(MODULE_ID, 'Mensagem de uso', error);
          ui.notifications.warn('Uso registrado. '+detail+' Falha ao enviar a mensagem ao chat.');
        }
      }
      renderSpellTimes(app,root);
    }catch(error){ui.notifications.error(error.message);}
    finally{consumingUses.delete(effect.uuid);button.disabled=false;}
  });
  for(const button of panel.querySelectorAll('[data-trigger-dishonor]'))button.addEventListener('click',async event=>{
    event.preventDefault();
    button.disabled=true;
    try{await requestDishonor(actor,actor.effects.get(button.dataset.triggerDishonor));}
    catch(error){ui.notifications.error(error.message);}
    finally{button.disabled=false;}
  });
  for(const button of panel.querySelectorAll('[data-remove-spell-time]'))button.addEventListener('click',async event=>{
    event.preventDefault();event.stopPropagation();
    const effect=actor.effects.get(button.dataset.removeSpellTime);
    if(!actor.isOwner||!effect?.getFlag(MODULE_ID,'spellTimer'))return;
    if(!canRemoveTracking(effect.getFlag(MODULE_ID,'spellTimer')))return;
    try{await effect.delete();renderSpellTimes(app,root);}catch(error){ui.notifications.error(error.message);}
  });
  openSheets.set(app,root);
}

export function registerSpellTimes() {
  const refresh=()=>{for(const [app,root] of openSheets){if(root.isConnected)renderSpellTimes(app,root);else openSheets.delete(app);}};
  Hooks.on('renderActorSheet',renderSpellTimes);
  Hooks.on('closeActorSheet',app=>openSheets.delete(app));
  Hooks.on('updateWorldTime',()=>{
    for(const [app,root] of openSheets){
      if(!root.isConnected)openSheets.delete(app);
      else if(root.querySelector('.tab.active[data-tab="efeitos"]'))renderSpellTimes(app,root);
      else if(root.querySelector('[data-armor-total], [data-armor-special="value"]'))renderArmorBalance(root,app.actor??app.document);
    }
  });
  Hooks.on('updateSetting',s=>{if(s.key?.startsWith('tagmar-calendario.'))refresh();});
  for(const hook of ['createActiveEffect','updateActiveEffect','deleteActiveEffect'])Hooks.on(hook,refresh);
  for(const hook of ['createActor','deleteActor','createItem','updateItem','deleteItem','updateActor','updateToken','deleteToken','canvasReady','updateScene'])Hooks.on(hook,refresh);
}
