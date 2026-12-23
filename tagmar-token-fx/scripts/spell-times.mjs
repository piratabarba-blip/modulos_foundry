import {boneArmor,renderArmorBalance,damageTypes} from './elemental-protection.mjs';
import {fxEnabled} from './fx-enabled.mjs';
import {renderArrows} from './embedded-arrows.mjs';
import {renderStrikes} from './strike-effects.mjs';
import {renderReactions} from './reaction-techniques.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {postPerception,fogReport,finishVigil} from './percepcao.mjs';
import {toggleSubmersion} from './combate-submerso.mjs';
import {toggleWildMovement} from './efeitos-corpo.mjs';
import {chooseTelekineticMovement} from "./telecinese.mjs";
import {movements} from './damage-catalogue-editor.mjs';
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
      !Number.isSafeInteger(timer.recordingSeconds)||timer.recordingSeconds<1||timer.recordingSeconds>31536000||!Number.isFinite(now)||now>=timer.endsAt)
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

export async function resolveBoneFall(actor,id){
  const effect=actor.effects.get(id);
  const current=()=>actor.isOwner&&actor.effects.get(id)===effect&&effect?.getFlag(MODULE_ID,'spellTimer')?.ironBones===boneArmor(actor);
  const s=boneArmor(actor);
  if(!s||!current())return;
  const amount=m=>Math.floor(m/s.boneHeight)*s.boneEF;
  const height=await foundry.applications.api.DialogV2.wait({
    window:{title:'Ossos de Aço · queda'},
    content:'<label>Altura da queda (m)<input type="number" data-bone-height min="0" max="100000" step="any" required></label><p data-bone-result></p>'+
      (s.boneSkip?'<p>Sem torções ou fraturas pela queda.</p>':''),
    render:(_event,dialog)=>{
      const el=dialog.element.querySelector('[data-bone-height]');
      el.addEventListener('input',()=>{dialog.element.querySelector('[data-bone-result]').textContent=el.checkValidity()?'Perda de '+amount(el.valueAsNumber)+' EF.':''});
    },
    buttons:[{action:'apply',label:'Aplicar na EF',callback:(_e,b)=>b.form.querySelector('[data-bone-height]').valueAsNumber},
      {action:'cancel',label:'Cancelar',callback:()=>null,default:true}],rejectClose:false});
  if(!Number.isFinite(height)||height<0||height>100000||!current())return;
  const key=actor.type==='NPC'?'ef_npc':'ef',ef=Number(actor.system[key]?.value),loss=amount(height);
  if(!Number.isFinite(ef))throw Error('Confira a EF da ficha.');
  if(loss)await actor.update({['system.'+key+'.value']:ef-loss});
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),content:'<p>Ossos de Aço · queda de '+height+' m · perda de '+loss+' EF.</p>'});
}

function replayCost(t){
  return t.sightFx.courier.paid?(t.castKarma??t.effectLevel):0;
}
function messageControls(actor,e,t){
  const {truthTest:q,courier:c}=t.sightFx??{};
  const btn=(id,label)=>'<button type="button" data-story-action="'+id+'">'+escape(label)+'</button>';
  let body='';
  if(q&&game.user.isGM){
    body=(q.remaining==null?'':'Respostas restantes · '+q.remaining)+btn('truth','Verdade')+
      (q.green?btn('intent','Verdade com intenção falsa'):'')+
      (q.rm?btn('test','Mentira · testar RM'):'')+btn('lie','Mentira sem RM');
  }else if(c&&actor.isOwner){
    body='<small>'+escape(c.defense)+' · EF '+c.ef+'</small>'+
      '<input type="number" min="1" data-story-loss placeholder="Dano à esfera">'+btn('loss','Descontar EF da esfera');
    if(c.phase==='empty')body+='<select data-story-kind><option>Som</option><option>Imagem</option></select>'+
      '<textarea maxlength="500" placeholder="Descreva a imagem ou o som de até '+c.record+' s" data-story-text></textarea>'+
      '<input data-story-target maxlength="100" placeholder="Destino">'+btn('send','Gravar e enviar');
    else body+='<small>'+escape(c.kind+' · '+c.destination+' · '+c.command)+'</small>'+
      (c.phase==='sent'?btn('read','Confirmar chegada e liberar mensagem'):btn('replay','Rever · '+replayCost(t)+' Karma'));
  }
  return body?'<div data-story="'+escape(e.id)+'">'+body+'</div>':'';
}
async function resolveStory(actor,e,el,action){
  const t=e.getFlag(MODULE_ID,'spellTimer'),{truthTest:q,courier:c}=t?.sightFx??{};
  const now=()=>t.clock==='world'?game.time.worldTime:calendarNow(game);
  const active=()=>actor.effects.has(e.id)&&!e.disabled&&!e.isSuppressed&&!t.expired&&(!Number.isFinite(t.endsAt)||now()<t.endsAt);
  if(!actor.isOwner||!t||!active())return;
  const key='flags.'+MODULE_ID+'.spellTimer',whisper=game.users.filter(u=>u.isGM).map(u=>u.id);
  if(q&&game.user.isGM){
    let color=action==='truth'?q.blue:action==='intent'?q.green:action==='lie'?q.red:null;
    if(q.rm&&action==='test'){
      const result=await spellResistance(actor,t.truthForce,'Magía',{whisper,spell:'Lágrima de Dragão'});
      if(!active()||typeof result?.success!=='boolean')return;
      color=result.success?'Sem lágrima':q.red;
    }
    if(!color)return;
    if(q.remaining===1)await e.delete();
    else if(q.remaining!=null)await e.update({[key+'.sightFx.truthTest.remaining']:q.remaining-1});
    return ChatMessage.create({whisper,content:'<p>'+escape(actor.name+' · Lágrima de Dragão · '+color)+'</p>'});
  }
  if(!c)return;
  const base=key+'.sightFx.courier.';
  if(action==='loss'){
    const loss=Number(el.querySelector('[data-story-loss]').value);
    if(!Number.isSafeInteger(loss)||loss<1)throw Error('Informe o dano à esfera.');
    return loss>=c.ef?e.delete():e.update({[base+'ef']:c.ef-loss});
  }
  if(action==='send'&&c.phase==='empty'){
    const text=el.querySelector('[data-story-text]').value.trim().slice(0,500);
    const destination=el.querySelector('[data-story-target]').value.trim().slice(0,100);
    if(!text||!destination)throw Error('Indique o destino e descreva a mensagem.');
    return e.update({[base+'phase']:'sent',[base+'text']:text,[base+'destination']:destination,[base+'kind']:el.querySelector('[data-story-kind]').value});
  }
  if(action==='read'&&c.phase==='sent'){
    await e.update({[base+'phase']:'open',[key+'.endsAt']:Math.min(t.endsAt??Infinity,now()+c.seconds)});
  }else if(action==='replay'&&c.phase==='open'){
    const cost=replayCost(t),field=actor.system.karma?.value!=null?'karma':'karma_npc',balance=Number(actor.system[field]?.value);
    if(!Number.isSafeInteger(cost)||cost<0||cost>0&&!(balance>=cost))throw Error('Confira o Karma para rever a mensagem.');
    if(cost)await actor.update({['system.'+field+'.value']:balance-cost});
  }else return;
  if(!game.user.isGM)whisper.push(game.user.id);
  await ChatMessage.create({whisper,content:'<p>'+escape('Esfera Dourada · '+c.destination+' · '+c.kind+' · '+c.text)+'</p>'});
}
function renderTechniqueEffects(app,panel,hasTimers) {
  if(!fxEnabled()||!app.actor?.isOwner||app.isEditable===false)return;
  const list=document.createElement('div');
  list.dataset.techniqueEffects='';
  renderArrows(app,list);
  renderStrikes(app,list);
  renderReactions(app,list);
  if(!list.childElementCount)return;
  for(const button of list.querySelectorAll('[data-reactions] > div > button:first-of-type')){
    button.style.marginLeft='auto';
  }
  const table=panel.querySelector(':scope > table');
  table.before(list);
  if(!hasTimers)table.hidden=true;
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
    const detail=[timer.damageCover?'Cobertura · saldo '+timer.damageCover.left+' / '+timer.damageCover.coverPool:'',shieldNote(e,timer),climateDetail(timer.climateProtection),flight,actor.isOwner&&!expired&&!e.disabled&&timer.trackMark?trackingStatus(timer.trackMark):"",timer.karmaSphere?`Karma na esfera: ${sphereBalance(timer)}`:"",timer.temporaryEF?`EF temporária: ${temporaryResourceRemaining(actor,'EF',e.id)} / ${timer.temporaryEF.amount}`:'',...(timer.bonuses??[]).filter(r=>!['EH','EF','COMBAT','SKILL'].includes(r.attribute)).map(r=>r.attribute==='SKILL_TRAIN'?r.name+' · treino de nível 1':`${(r.attribute==='SKILL_NAME'?r.name:bonusLabel(r.attribute))}: ${r.value>0?'+':''}${r.value}`),timer.temporaryEH?`EH temporária: ${temporaryEHRemaining(actor,e.id)} / ${timer.temporaryEH.amount}`:'',timer.invisible?'Invisibilidade':'',(state?.leftArea&&!e.disabled&&!state?.immune?'Fora da área; efeito mantido. ':'')+(state?.outside?'Fora da área':state?.immune?(state?.persistAfterExit?'Imune até terminar a magia':'Imune até sair e entrar'):state?.savedThisTurn?'Sem efeitos neste turno':(adjustments.combat||adjustments.skill)?`Combate: ${signed(adjustments.combat)}; habilidades: ${signed(adjustments.skill)}` : '')].filter(Boolean).join(' · ');
    const protection=timer.amulet?amuletBalance(actor,timer.amulet):null;
    const amuletControls=protection&&!expired&&!e.disabled?
      '<small style="display:block">Amuleto: '+protection.remaining+' / '+timer.amulet.max+'</small>'+
      (actor.isOwner?'<button type="button" data-amulet-aura="'+escape(e.id)+'">'+
        (protection.inAura?'Informar amuleto fora da aura':'Informar amuleto na aura')+'</button>':''):'';
    const fallButton=actor.isOwner&&!expired&&!e.disabled&&timer.ironBones?'<button type="button" data-bone-fall="'+escape(e.id)+'">Queda</button>':'';
    const domeControls=actor.isOwner&&timer.dome?.toggle&&!expired&&!e.disabled?
      '<button type="button" data-dome-toggle="'+escape(e.id)+'">'+(timer.dome.active?'Desativar domo':'Reativar domo')+'</button>':'';
    const move=timer.movementHarm;
    const movementButton=move&&!expired&&!e.disabled&&actor.isOwner?
      '<small>'+escape(movements[move.triggerMove]??'Movimento combinado na mesa')+(move.moveMeters?' · '+escape(move.moveMeters)+' m':'')+'</small>'+
      '<button type="button" data-movement-harm="'+escape(e.id)+'">Aplicar '+escape(move.moveDamage)+' de dano</button>':'';
    const pool=timer.protectionPool;
    const activePool=pool&&!expired&&!e.disabled&&(!timer.dome||timer.dome.active);
    const manualShield=isShieldNotice(e,timer);
    const roundKey=game.combat?.started?game.combat.id+':'+game.combat.round:null;
    const shieldBalance=pool?.roundKey===roundKey?pool.remaining:pool?.max;
    const poolLabel=manualShield?'Absorção nesta rodada: '+shieldBalance+' / '+pool.max:pool?.kind==='single'?'Absorção '+(pool.element==='fire'?'de fogo ':'')+'por golpe: '+pool.max:pool?'Reserva: '+pool.remaining+' / '+pool.max:'';
    const reserves=Object.entries(timer.extraReserves??{}).map(([key,p])=>'<small style="display:block">'+escape(damageTypes[key]??(key==='all'?'Todos':key==='elements'?'Elemental':key))+' · '+p.remaining+' / '+p.max+'</small>').join('');
    const available=timer.honorBond?honorUsesAvailable(actor,timer):readyUses(timer,effectNow);
    const uses=Number.isSafeInteger(available)?available:0;
    const useLabel=timer.honorBond?uses+' uso(s) da relíquia disponível(is) hoje':uses>0?uses+(uses===1?' uso restante':' usos restantes'):timer.useRechargeSeconds?
      'Reativação · '+remainingLabel(Number.isFinite(effectNow)?timer.rechargeAt-effectNow:null):timer.totalUses>0&&timer.usesKeepEffect?(timer.usesExhaustedLabel??'Usos da redução esgotados'):'';
    const nightControls=!expired&&!e.disabled&&game.user.isGM?timer.sightFx?.fogDetect?
      '<button type="button" data-fog="'+escape(e.id)+'">Localizar na bruma</button><small data-fog-list hidden></small>':
      timer.sightFx?.vigil&&timer.sightFx.wakeEarly?'<button type="button" data-wake="'+escape(e.id)+'">Despertar e recuperar EF/EH proporcionais</button>':'':'';
    const readerControls=!expired&&!e.disabled&&game.user.isGM&&timer.sightFx?.contactRM?
      '<button type="button" data-reader-rm="'+escape(e.id)+'">'+(timer.sightFx.gemLife?'Testar RM ao tocar a gema':timer.sightFx.arcaneDream?'Testar RM do sonho':'Testar RM dos marcados')+'</button>':'';
    const counterControls=!expired&&!e.disabled&&actor.isOwner&&timer.sightFx?.counterUses&&uses>0?
      '<button type="button" data-counter-toggle="'+escape(e.id)+'">'+(timer.counterReady?'Desativar bônus':'Ativar bônus de técnica')+'</button>':'';
    const potionActions=!expired&&!e.disabled&&game.user.isGM?timer.potionTransition?.suppressible&&!timer.potionTransition.disturbed?'<button type="button" data-potion-disturb="'+escape(e.id)+'">Interromper descanso</button>':timer.potionCurse?'<button type="button" data-potion-disenchant="'+escape(e.id)+'">Registrar desencanto</button>':'':'';
    const status=timer.endedByRM?'Encerrado: resistiu à magia':expired?'Expirado':timer.endedByDistance?'Encerrado: fora do alcance do evocador':e.disabled?'Inativo':timer.condition||remainingLabel(Number.isFinite(effectNow)?timer.endsAt-effectNow:null);
    return `<tr class="${expired||e.disabled?'inactive':''}"><td><img src="${escape(e.img||'icons/svg/clockwork.svg')}" width="28" height="28" alt=""></td><td>${escape(e.name)}<small style="display:block">${escape(detail)}</small>${actor.isOwner&&timer.sightFx&&timer.note&&!expired&&!e.disabled?'<details><summary>Detalhes do efeito</summary><small style="display:block;overflow-wrap:anywhere">'+escape(timer.note)+'</small></details>':''}${illusionControls(e,timer)}${nightControls}${readerControls}${!e.disabled&&!expired?messageControls(actor,e,timer):""}${counterControls}${fallButton}</td><td>${escape(status)}${!expired&&!e.disabled?reserves:""}${activePool?`<small style="display:block">${escape(poolLabel)}</small>`:''}${!expired&&!e.disabled&&useLabel?`<small style="display:block">${escape(useLabel)}</small>`:''}</td><td>${timer.scenePoint?.sceneId===canvas.scene?.id&&!expired&&!e.disabled?`<button type="button" data-locate-spell-point="${escape(e.id)}">Ver ponto</button>`:''}${actor.isOwner?`${!expired&&!e.disabled&&uses>0?`<button type="button" data-consume-spell-use="${escape(e.id)}" title="Registrar um uso de ${escape(e.name)}">${timer.useActionLabel?escape(timer.useActionLabel):timer.honorBond?"Invocar a honra do lugar":timer.recordingSeconds?"Iniciar captação":timer.karmaFromUse?"Restaurar Karma":"Registrar uso"}</button>`:''}${activePool?`<div data-protection-pool="${escape(e.id)}"><input type="number" min="1" step="1" aria-label="Pontos de ${escape(e.name)}" placeholder="Pontos"><button type="button" data-change-pool="damage" title="${pool.element==='fire'?'Aplicar dano de fogo':pool.element?'Aplicar dano do elemento':'Aplicar dano ao escudo'}">Aplicar</button>${pool.restore?'<button type="button" data-change-pool="restore">Recuperar</button>':''}</div>`:''}${canRemoveTracking(timer)?`<button type="button" data-remove-spell-time="${escape(e.id)}" title="${manualShield?'Encerrar Escudo Místico':'Remover este aviso de duração'}" aria-label="Remover ${escape(e.name)}"><i class="fas fa-trash"></i></button>`:''}`:''}${game.user.isGM&&!expired&&!e.disabled&&timer.perception?`<button type="button" data-perception-scan="${escape(e.id)}">Conferir alcance</button>`:""}${movementButton}${domeControls}${amuletControls}${potionActions}${illusionActions(e,timer)}${traditionActions(e,timer)}${actor.isOwner&&!expired&&!e.disabled&&timer.hydrotolerance?`<button type="button" data-submersion="${escape(e.id)}">${timer.hydrotolerance.submerged?"Submerso · indicar superfície":"Na superfície · indicar submersão"}</button>`:""}${actor.isOwner&&!expired&&!e.disabled&&timer.wildMovement?`<button type="button" data-wild-movement="${escape(e.id)}">${timer.wildMovement.mode==="run"?"Correndo · passar a andar":"Andando · passar a correr"}</button>`:""}${game.user.isGM&&!expired&&!e.disabled&&timer.telekinesis?.role==="target"?`<button type="button" data-telekinesis-move="${escape(e.id)}">Deslocar alvo</button>`:""}${game.user.isGM&&!expired&&!e.disabled&&timer.climateProtection?`<button type="button" data-climate-effect="${escape(e.id)}">Informar temperatura</button>`:''}${game.user.isGM&&!expired&&!e.disabled&&timer.emotionalAura?.test&&timer.scenePoint?.sceneId===canvas.scene?.id?`<button type="button" data-emotional-rm="${escape(e.id)}" title="Marque quem tenta contrariar o sentimento da aura">Contrariar a aura · RM</button>`:''}${game.user.isGM&&!expired&&!e.disabled&&timer.honorOath?`<button type="button" data-trigger-dishonor="${escape(e.id)}">Resolver tentativa de desonra</button>`:''}</td></tr>`;
  }).join('')+visualRows||'<tr><td colspan="4">Nenhuma magia ou técnica com duração registrada.</td></tr>'}</tbody></table>`;
  renderTechniqueEffects(app,panel,effects.length||visuals.length);
  for(const b of panel.querySelectorAll('[data-fog],[data-wake]'))b.addEventListener('click',async event=>{
    event.preventDefault();
    if(!game.user.isGM||b.disabled)return;
    b.disabled=true;
    try{
      if(b.dataset.fog){
        const results=fogReport(actor,actor.effects.get(b.dataset.fog));
        const list=b.nextElementSibling;
        list.textContent=results.length?'A mesa decide quais são seres vivos. '+results.join(' • '):'Nenhum outro token no alcance.';
        list.hidden=false;
      }else await finishVigil(actor.effects.get(b.dataset.wake),true);
    }catch(error){ui.notifications.warn(error.message)}
    finally{b.disabled=false}
  });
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
  for(const button of panel.querySelectorAll('[data-bone-fall]'))button.addEventListener('click',async()=>{
    button.disabled=true;
    try{await resolveBoneFall(actor,button.dataset.boneFall)}
    catch(error){ui.notifications.error(error.message)}
    finally{button.disabled=false}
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
  for(const button of panel.querySelectorAll('[data-movement-harm]'))button.addEventListener('click',async event=>{
    event.preventDefault();event.stopPropagation();
    const effect=actor.effects.get(button.dataset.movementHarm),timer=effect?.getFlag(MODULE_ID,'spellTimer');
    const amount=timer?.movementHarm?.moveDamage;
    if(!actor.isOwner||!Number.isSafeInteger(amount)||amount<1||effect.disabled||timer.expired||consumingUses.has(effect.uuid))return;
    const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
    if(Number.isFinite(timer.endsAt)&&now>=timer.endsAt)return;
    consumingUses.add(effect.uuid);button.disabled=true;
    try{
      const token=actor.token?.object??actor.getActiveTokens()[0];
      await actor._aplicarDano({valor:amount,isCura:false,isCritico:false,curaTipo:null},token);
    }catch(error){ui.notifications.error(error.message)}
    finally{consumingUses.delete(effect.uuid);button.disabled=false;}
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
  for(const button of panel.querySelectorAll('[data-counter-toggle]'))button.addEventListener('click',async event=>{
    event.preventDefault();event.stopPropagation();
    const e=actor.effects.get(button.dataset.counterToggle),t=e?.getFlag(MODULE_ID,'spellTimer');
    if(!actor.isOwner||button.disabled||!t?.sightFx?.counterUses||e.disabled||e.isSuppressed||t.expired||!(t.remainingUses>0))return;
    button.disabled=true;
    try{await e.update({['flags.'+MODULE_ID+'.spellTimer.counterReady']:!t.counterReady})}
    catch(error){ui.notifications.error(error.message)}
    finally{button.disabled=false}
  });
  for(const button of panel.querySelectorAll('[data-story-action]'))button.addEventListener('click',async event=>{
    event.preventDefault();event.stopPropagation();
    const el=button.closest('[data-story]'),effect=actor.effects.get(el.dataset.story);
    if(!effect||consumingUses.has(effect.uuid))return;
    consumingUses.add(effect.uuid);button.disabled=true;
    try{await resolveStory(actor,effect,el,button.dataset.storyAction);renderSpellTimes(app,root);}
    catch(error){ui.notifications.error(error.message);}
    finally{consumingUses.delete(effect.uuid);button.disabled=false;}
  });
  for(const button of panel.querySelectorAll('[data-reader-rm]'))button.addEventListener('click',async event=>{
    event.preventDefault();event.stopPropagation();
    const e=actor.effects.get(button.dataset.readerRm),t=e?.getFlag(MODULE_ID,'spellTimer');
    if(!game.user.isGM||button.disabled||!t?.sightFx?.contactRM||!Number.isFinite(t.contactForce))return;
    const targets=Array.from(game.user.targets).filter(token=>token.actor);
    if(t.sightFx.arcaneDream){
      const link=t.trackMark;
      const linked=canvas.scene?.id===link?.sceneId&&canvas.scene.tokens.get(link.targetId)?.object;
      if(!linked||linked.actor?.uuid!==link.targetUuid||!linked.actor.effects.some(x=>{
        const state=x.getFlag(MODULE_ID,'spellTimer');
        return !x.disabled&&!x.isSuppressed&&!state?.expired&&state?.useKey===link.tattooKey;
      }))return ui.notifications.warn('Abra a cena do elo e confira se a tatuagem ainda está ativa.');
      targets.splice(0,targets.length,linked);
    }
    if(!targets.length)return ui.notifications.warn('Marque os participantes do contato.');
    button.disabled=true;
    try{
      for(const token of targets){
        const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
        if(!actor.effects.has(e.id)||e.disabled||e.isSuppressed||t.expired||Number.isFinite(t.endsAt)&&now>=t.endsAt)break;
        const whisper=game.users.filter(u=>u.isGM).map(u=>u.id);
        const spell=t.sightFx.gemLife?'Imperecer · toque na gema':t.sightFx.arcaneDream?'Marca Arcana · sonho':t.sightFx.communication?'Poção da Comunicação':t.sightFx.sumLimit!=null?'Ilusão Completa':t.sightFx.pages!=null?'Leitura Espelhada':'Identificação';
        const result=await spellResistance(token.actor,t.contactForce,'Magía',{whisper,token,spell});
        if(typeof result?.success!=='boolean')throw Error('Confira a resistência do participante.');
        const outcome=result.success?'resistiu ao contato.':t.sightFx.gemLife?'não resistiu. A mesa decide a troca de corpos e o fim do vínculo.':t.sightFx.arcaneDream?'pode conversar em sonho.':t.sightFx.communication?'aceitou a comunicação.':t.sightFx.sumLimit!=null?'não resistiu à ilusão.':t.sightFx.pages!=null?'não resistiu à leitura.':'não resistiu à identificação.';
        await ChatMessage.create({whisper,content:'<p>'+escape(spell+' · '+token.name+' '+outcome)+'</p>'});
      }
    }catch(error){ui.notifications.error(error.message)}
    finally{button.disabled=false}
  });
  for(const button of panel.querySelectorAll('[data-emotional-rm]'))button.addEventListener('click',async event=>{
    event.preventDefault();event.stopPropagation();
    if(!game.user.isGM||button.disabled)return;
    const effect=actor.effects.get(button.dataset.emotionalRm),t=effect?.getFlag(MODULE_ID,'spellTimer');
    if(!t?.emotionalAura?.test||effect.disabled||effect.isSuppressed||t.expired||t.scenePoint?.sceneId!==canvas.scene?.id)return;
    const marked=Array.from(game.user.targets).filter(token=>token.actor);
    if(!marked.length)return ui.notifications.warn('Marque quem tenta contrariar o sentimento da aura.');
    button.disabled=true;
    try{
      for(const token of marked){
        const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
        if(!actor.effects.has(effect.id)||effect.disabled||Number.isFinite(now)&&now>=t.endsAt)break;
        const distance=Math.hypot(token.center.x-t.scenePoint.x,token.center.y-t.scenePoint.y)*canvas.scene.grid.distance/canvas.scene.grid.size;
        const whisper=game.users.filter(u=>u.isGM||!token.document.hidden&&token.actor.testUserPermission(u,'OWNER')).map(u=>u.id);
        const result=await spellResistance(token.actor,t.emotionalAura.force,'Magía',{whisper,token,spell:effect.name});
        const text=result?.success?'Resistiu nesta rodada.':'Não resistiu. A mesa decide quando saiu da área.';
        const note=distance>t.emotionalAura.radius?' O centro do token está fora do raio.':'';
        await ChatMessage.create({whisper,content:'<p>'+escape(effect.name+' · '+token.name+' · '+text+note)+'</p>'});
      }
    }catch(error){ui.notifications.error(error.message)}
    finally{button.disabled=false}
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
    const byRound=isShieldNotice(effect,timer);
    const roundKey=game.combat?.started?game.combat.id+':'+game.combat.round:null;
    const start=byRound&&pool.roundKey!==roundKey?pool.max:pool.remaining;
    const remaining=restore?Math.min(pool.max,start+points):pool.kind==='single'&&!byRound?pool.max-points:start-points;
    const broken=!pool.sustained&&(remaining<0||(remaining===0&&pool.kind==='exhaustion'));
    consumingUses.add(effect.uuid);button.disabled=true;
    try{
      if(broken&&Object.values(timer.extraReserves??{}).some(p=>p.remaining>0))await effect.update({['flags.'+MODULE_ID+'.spellTimer.-=protectionPool']:null});
      else if(broken)await effect.delete();
      else if(byRound||pool.kind!=='single')await effect.update({[`flags.${MODULE_ID}.spellTimer.protectionPool.remaining`]:remaining,...(byRound?{[`flags.${MODULE_ID}.spellTimer.protectionPool.roundKey`]:roundKey}:{})});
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
    const reserves=Object.entries(timer.extraReserves??{}).map(([key,p])=>'<small style="display:block">'+escape(damageTypes[key]??(key==='all'?'Todos':key==='elements'?'Elemental':key))+' · '+p.remaining+' / '+p.max+'</small>').join('');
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
          await effect.update({[`flags.${MODULE_ID}.spellTimer.remainingUses`]:remaining,
            ...(timer.counterReady?{[`flags.${MODULE_ID}.spellTimer.counterReady`]:false}:{})});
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
  Hooks.on('targetToken',user=>{
    if(user.id!==game.user.id)return;
    for(const [app,root] of openSheets)if(root.isConnected)renderSheetAdjustments(app.actor??app.document,root);
  });
  Hooks.on('updateCombat',(_combat,changes)=>{if('round' in changes||'active' in changes)refresh();});
  Hooks.on('deleteCombat',refresh);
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
