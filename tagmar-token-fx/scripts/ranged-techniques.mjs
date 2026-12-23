import {announce} from './technique-summary.mjs';
import {techniqueKind,registerNames} from './technique-identity.mjs';
export {techniqueKind};
import {readAttack,readMiss,readColumns,absorbWeakness} from './reading-techniques.mjs';
import {mountDamage,rideSkill,environmentBlocked} from './environment-techniques.mjs';
import {stanceFor,stanceHit,reverseFailure,painImmune} from './stance-techniques.mjs';
import {movementEntries,pinAfterEF,blockedMovement} from './movement-techniques.mjs';
import {pinColor} from './movement-profiles.mjs';
import {beforePosition} from './position-techniques.mjs';
import {weaponKind,defendDamage,guardCritical,evadeAttack,evadePenalty} from './personal-defense.mjs';
import {inhibited,guardFor,guardEntry,finishGuard,reactToWeapon} from './reaction-techniques.mjs';
import {resolveStrike,strikeEntries,strikePenalty,unavailable,endStrike} from './strike-effects.mjs';
import {nonLethal,afterDamage,fatigueValue} from './hit-techniques.mjs';
import {sequenceNames,isSequence,editSequence,runSequence} from './attack-sequences.mjs';
import {chargeNames,isCharge,prepareCharge,chargeFor,takeCharge,editCharge,withImpact} from './charge-techniques.mjs';
import {MODULE_ID} from './core.mjs';
import {applyArrow,arrowDefaults,isBow,movementPenalty} from './embedded-arrows.mjs';

const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const integer=(n,fallback=0)=>Number.isSafeInteger(n)?n:fallback;
const signed=n=>n>0?'+'+n:String(n);
const escape=s=>foundry.utils.escapeHTML(String(s));
const saved=item=>item?.flags?.[MODULE_ID]?.rangedTechnique;
registerNames(sequenceNames);
registerNames(chargeNames);
const flags={aim:'preparedAim',adjust:'preparedAdjustment',bounce:'preparedRicochet',
  direction:'preparedDirection',movement:'preparedMovingShot',closeBow:'preparedCloseBow'};
const profiles={
  precise:[1,2,4,6,8,10].map((level,i)=>({level,value:-(i+1),
    note:level<8?'':'Acrobacias '+(level===8?'fácil':'médio')+'. Se falhar, cai e larga o que segura.'})),
  direction:[1,2,4,6,8,10].map((level,i)=>({level,value:i+1})),
  movement:[
    'Corrida de fundo · frente ou lateral',
    'Corrida curta · frente ou lateral',
    'Corrida de fundo · qualquer direção',
    'Corrida curta · qualquer direção',
    'Movimento total · qualquer direção, sem penalidade de movimento'
  ].map((note,i)=>({level:2*i+1,value:0,note})),
  closeBow:[{level:1,value:0,note:'Recarregar e disparar arco ou besta mesmo em combate corpo a corpo.'}]
};
function levels(item){
  const kind=techniqueKind(item),rows=saved(item)?.levels;
  if(!Array.isArray(rows))return profiles[kind];
  const valid=rows.filter(r=>Number.isSafeInteger(r?.level)&&r.level>0&&Number.isSafeInteger(r.value)
    &&(kind!=='direction'||r.value>=0)).sort((a,b)=>a.level-b.level);
  return valid.length?valid:profiles[kind];
}
function currentLevel(item,rows=levels(item)){
  return rows.findLast(r=>r.level<=Number(item.system.nivel));
}
function shotEntry(item,state){
  const row=currentLevel(item);
  if(!row)return {name:item.name,value:0,degree:false,note:'Sem ajuste para este nível.'};
  if(techniqueKind(item)!=='direction')return {name:item.name,value:row.value,degree:false,note:row.note};
  const penalty=Math.max(0,integer(state.penalty));
  const reduction=Math.min(penalty,row.value);
  return {name:item.name,degree:false,value:reduction-(state.applied?0:penalty),
    note:'Penalidade '+(state.applied?'já descontada ':'')+penalty+' · redução '+reduction+' · restante '+(penalty-reduction)};
}
const defaults={bonus:0,firstColumn:0,firstDegree:0,secondColumn:0,secondDegree:-2,thirdColumn:0,thirdDegree:-2,damageSteps:-2};
function settings(item){
  const s=saved(item)??{};
  return {kind:techniqueKind(item),enabled:s.enabled!==false,fixed:s.fixed===true,requireHit:s.requireHit!==false,
    ...Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,integer(s[k],v)]))};
}
const enabled=(item,kind)=>techniqueKind(item)===kind&&saved(item)?.enabled!==false;
const isAim=item=>enabled(item,'aim');
const isRapid=item=>enabled(item,'rapid');
const isPreparation=item=>(isCharge(techniqueKind(item))||!!flags[techniqueKind(item)])&&saved(item)?.enabled!==false;
const pending=(actor,kind)=>actor?.flags?.[MODULE_ID]?.[flags[kind]];
const prepared=item=>item?.actor&&pending(item.actor,techniqueKind(item))?.id===item.id;
const amount=(s,fa)=>s.kind==='bounce'?s.damageSteps:s.fixed?s.bonus:integer(Number(fa))+s.bonus;
const units=kind=>kind==='bounce'?' níveis de dano':' em coluna';
const reminder={
  aim:'Confirme com o mestre se a preparação vale para o alvo.',
  adjust:'Confirme com o mestre se errou um disparo de arco ou besta na rodada anterior.',
  bounce:'O mestre avalia a superfície e a trajetória. A cor do acerto e os críticos são preservados.'
};
async function prepare(item,fa){
  if(isCharge(techniqueKind(item)))return prepareCharge(item,techniqueKind(item),fa);
  const actor=item.actor,s=settings(item),kind=s.kind;
  const active=pending(actor,kind),target=game.user.targets.size===1?[...game.user.targets][0]:null;
  const row=profiles[kind]&&currentLevel(item),direction=kind==='direction'&&!!row;
  const bonus=profiles[kind]&&!row?'Sem ajuste para este nível':
    direction?'Reduz até '+row.value+' coluna(s)':signed(row?row.value:amount(s,fa))+units(kind);
  let adjustment={};
  const fields=direction?
    '<label style="display:grid;gap:4px">Penalidade de trajetória (sem sinal)<input name="penalty" type="number" min="0" step="1" required value="0"></label>'+
    '<label style="display:flex;align-items:center;gap:6px;margin:8px 0"><input type="checkbox" name="applied">Já descontada na coluna do ataque</label>'+
    '<p>Informe apenas a penalidade de distância, vento ou cobertura. Se ainda não foi descontada, o disparo sofre apenas o restante.</p><p data-net></p>':'';
  const choice=await foundry.applications.api.DialogV2.wait({
    window:{title:item.name},position:{width:410},rejectClose:false,
    content:'<p><strong>Próximo disparo · '+bonus+'</strong></p>'+
      (target?'<p>Alvo marcado · '+escape(target.name)+'</p>':'')+
      (row?'<p>Nível '+row.level+' · '+escape(row.note??'Direcionamento')+'</p>':'')+fields+
      '<p>'+(reminder[kind]??'')+' A preparação vale para um disparo, mesmo se errar.</p>'+
      (active&&actor.items.has(active.id)?'<p>Preparar de novo substitui o uso anterior desta técnica.</p>':''),
    render:(_event,app)=>{
      if(!direction)return;
      const root=app.element,field=root.querySelector('[name=penalty]'),applied=root.querySelector('[name=applied]');
      function preview(){
        adjustment={penalty:field.valueAsNumber,applied:applied.checked};
        const entry=shotEntry(item,adjustment);
        root.querySelector('[data-net]').textContent=field.validity.valid?
          entry.note+' · Ajuste na coluna '+signed(entry.value):'Informe uma penalidade inteira a partir de zero.';
      }
      field.oninput=applied.onchange=preview;preview();
    },
    buttons:[{action:'prepare',label:kind==='aim'?'Preparar Mira':'Preparar',default:true,callback:()=>true},
      ...(prepared(item)?[{action:'clear',label:'Retirar',callback:()=> 'clear'}]:[]),
      {action:'cancel',label:'Cancelar',callback:()=>false}]
  });
  if(choice==='clear'&&prepared(item)&&pending(actor,kind)?.key===active?.key){
    await actor.unsetFlag(MODULE_ID,flags[kind]);return;
  }
  if(choice!==true||!actor.items.has(item.id)||!isPreparation(item))return;
  if(direction&&(!Number.isSafeInteger(adjustment.penalty)||adjustment.penalty<0))return ui.notifications.warn('Confira a penalidade.');
  await actor.setFlag(MODULE_ID,flags[kind],{id:item.id,key:foundry.utils.randomID(),fa:integer(Number(fa)),...adjustment});
  const next=upcoming(actor,kind);
  const description=next?.note||({aim:'A mira vale só para o primeiro tiro, mesmo se errar.',
    adjust:'Corrige a pontaria no próximo disparo.',bounce:'O ricochete altera o dano sem mudar a cor do acerto.'})[kind]||'';
  const unit=next?.degree==='damage'?' em níveis de dano':' na coluna de ataque';
  await announce(item,description,'Próximo disparo · '+(next?.value?signed(next.value)+unit:'sem alteração de coluna')+'.');
}
function upcoming(actor,kind){
  const state=pending(actor,kind);
  if(!state)return;
  const item=actor.items.get(state.id);
  if(!enabled(item,kind))return;
  if(profiles[kind])return shotEntry(item,state);
  return {name:item.name,value:amount(settings(item),state.fa),degree:kind==='bounce'?'damage':false};
}
function ranged(item){
  if(item?.type!=='Combate'||item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode||
    !item.system.tipo||item.system.tipo==='MAG')return false;
  return ['PmA','PpA','PpB','CLD'].includes(item.system.tipo)||/^(arco|besta|balesta|balestra|zarabatana)\b/.test(fold(item.name));
}
export function previewShots(weapon){
  return ranged(weapon)?Object.keys(flags).map(k=>upcoming(weapon.actor,k)).filter(Boolean):[];
}
const taking=new WeakSet();
async function takePrepared(weapon,shot=0,keys=Object.keys(flags),targetUuid){
  const actor=weapon?.actor;
  const impulse=keys.length>1&&actor?.flags?.[MODULE_ID]?.preparedCharge?await takeCharge(weapon,techniqueKind,targetUuid,shot):[];
  if(!actor||shot>1||taking.has(actor)||(!shot&&!ranged(weapon)))return impulse;
  const entries=[],remove={};
  for(const kind of keys){
    const entry=upcoming(actor,kind);
    if(!entry)continue;
    entries.push(entry);
    remove['flags.'+MODULE_ID+'.-='+flags[kind]]=null;
  }
  if(!entries.length)return impulse;
  taking.add(actor);
  try{
    if(keys.length===1)await actor.unsetFlag(MODULE_ID,flags[keys[0]]);
    else await actor.update(remove);
    return [...impulse,...entries];
  }finally{taking.delete(actor)}
}
const takeAim=async(weapon,shot)=>(await takePrepared(weapon,shot,['aim']))[0];
function modifiers(item,prefix){
  const s=settings(item);
  return [{name:item.name,value:s[prefix+'Column'],degree:false},
    {name:item.name,value:s[prefix+'Degree'],degree:true}].filter(e=>e.value!==0);
}
const pair=item=>['first','second'].map(p=>modifiers(item,p));
const learned=(actor,kind)=>actor.items.find(i=>enabled(i,kind)&&Number(i.system.nivel)>0);
function sequence(item){
  if(isRapid(item))return item;
  if(enabled(item,'multiple'))return learned(item.actor,'rapid')??null;
}
function summary(item,extra){
  const shots=pair(item);
  shots[0].unshift(...Object.keys(flags).map(k=>upcoming(item.actor,k)).filter(Boolean));
  const multi=extra??learned(item.actor,'multiple');
  return shots.map((entries,i)=>'<p><b>'+(i+1)+'º disparo</b> · '+(entries.map(e=>
    escape(e.name)+' '+signed(e.value)+(e.degree==='damage'?' no dano':e.degree?' no resultado':' em coluna')).join(' · ')||'Sem ajuste da técnica')+'</p>').join('')+
    (multi?'<p>3º disparo opcional '+(settings(multi).requireHit?'se o segundo acertar':'após o segundo')+'.</p>':'');
}
async function offerThird(weapon,color,tracked,extra){
  const actor=weapon.actor,item=extra??learned(actor,'multiple');
  if(!item||!enabled(item,'multiple')||!actor.items.has(item.id))return;
  const s=settings(item);
  const hit=['amarelo','laranja','vermelho','azul','roxo','cinza'].includes(color);
  if(!hit&&s.requireHit)return;
  if(tracked&&Number(weapon.system.municao)<1){
    ui.notifications.info('Flechadas Múltiplas · sem munição para o terceiro disparo.');return;
  }
  const entries=modifiers(item,'third');
  const go=await foundry.applications.api.DialogV2.wait({
    window:{title:item.name},position:{width:420},rejectClose:false,modal:false,
    content:'<p>2º disparo · '+escape(color)+' · '+(hit?'Acertou':'Errou')+'</p>'+
      '<p><b>3º disparo · '+escape(weapon.name)+'</b><br>Coluna '+signed(s.thirdColumn)+' · Resultado '+signed(s.thirdDegree)+'</p>'+
      '<p>Use o alvo atual ou marque outro no mapa antes de disparar. Combine a trajetória com o mestre.</p>',
    buttons:[{action:'third',label:'Disparar 3ª flecha',callback:()=>true},
      {action:'cancel',label:'Encerrar',default:true,callback:()=>false}]
  });
  if(go!==true||!actor.items.has(weapon.id)||!actor.items.has(item.id)||!enabled(item,'multiple'))return;
  if(tracked&&Number(weapon.system.municao)<1)return ui.notifications.warn('Sem munição para o terceiro disparo.');
  await weapon.rollCombate(3,entries);
}
function arrowShot(weapon){
  if(weapon?.type!=='Combate'||!weapon.actor)return;
  const technique=learned(weapon.actor,'precise');
  if(!technique)return;
  const config={...arrowDefaults,...saved(technique)},row=currentLevel(technique);
  if(!row||!isBow(weapon,config))return;
  return {penalty:Math.abs(row.value),cap:config.cap,source:weapon.actor.name,
    movement:config.movement,note:row.note??''};
}
function arrowCard(weapon,color,impact,rule,percent=0){
  if(!['amarelo','laranja','vermelho','azul','roxo','cinza'].includes(color))return;
  const shot=arrowShot(weapon);
  const floor=rule?.floor??(weapon.type==='Combate'&&weapon.system.tipo!=='MAG'?nonLethal(weapon.actor):undefined);
  if(rule?.pin&&(!rule.pin.row.onEF||pinColor(rule.pin.row,color))){rule={...rule};delete rule.pin}
  const hit=percent>=100||rule?.pin||rule?.directEF||rule?.carry||rule?.group||floor!=null?{...rule,...(percent>=100?{stancePercent:percent}:{}),...(floor!=null?{floor}:{})}:null;
  const strike=rule?.strike;
  if(strike||shot||impact||hit)return {flags:{[MODULE_ID]:{...(strike?{strike:{...strike,color}}:{}),...(shot?{preciseShot:shot}:{}),...(impact?{chargeImpact:{...impact,color}}:{}),...(hit?{hit}:{})}}};
}
function chainKind(item){
  const kind=techniqueKind(item);
  if(isSequence(kind)&&saved(item)?.enabled!==false&&(Number(item.system.nivel)>0||['multiAttack','waterFight','airFight'].includes(kind)))return kind;
}
export const rangedTechniques={readAttack,readMiss,readColumns,absorbWeakness,mountDamage,rideSkill,environmentBlocked,stanceFor,stanceHit,reverseFailure,painImmune,movementEntries,pinAfterEF,blockedMoveTechnique:item=>blockedMovement(item,techniqueKind(item)),beforePosition,weaponKind,defendDamage,guardCritical,evadeAttack,evadePenalty,inhibited,guardFor,guardEntry,finishGuard,reactToWeapon,resolveStrike,strikeEntries,strikePenalty,unavailable,endStrike,chainKind,runSequence,isAim,isRapid,isPreparation,prepare,takeAim,takePrepared,pair,sequence,offerThird,summary,ranged,
  arrowCard,arrowShot,applyArrow,withImpact,movementPenalty,nonLethal,afterDamage,fatigueValue};


export function addTechniqueButtons(sheet,html,open){
  const actor=sheet.actor;
  if(!actor?.isOwner||sheet.isEditable===false)return;
  for(const row of (html[0]??html).querySelectorAll('tr.item[data-item-id]')){
    const item=actor.items.get(row.dataset.itemId);
    if(!techniqueKind(item)||!item.isOwner)continue;
    const controls=row.querySelector('.item-controls');
    if(!controls||controls.querySelector('[data-technique-fx]'))continue;
    const edit=controls.querySelector('.item-edit');
    if(edit&&!controls.querySelector('.item-upp')){
      const plus=document.createElement('span');
      plus.className='item-control';
      plus.setAttribute('aria-hidden','true');
      plus.style.cssText='opacity:.28;pointer-events:none';
      plus.innerHTML='<i class="fas fa-plus-circle"></i>';
      edit.before(plus,' ');
    }
    const btn=document.createElement('button');
    btn.type='button';btn.textContent='FX';btn.dataset.techniqueFx=techniqueKind(item);
    btn.title='Editar FX de '+item.name;btn.setAttribute('aria-label',btn.title);
    btn.style.cssText='display:inline-flex;align-items:center;width:auto;height:auto;min-height:0;padding:0 3px;margin-right:3px;font:inherit;font-weight:bold;line-height:1.2';
    btn.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();open(item)});
    controls.style.whiteSpace='nowrap';
    controls.prepend(btn);
    const impulse=chargeFor(item);
    if(impulse||(prepared(item)&&isPreparation(item))){
      const note=document.createElement('small');
      note.dataset.aimReady='';note.textContent=' ✓ '+signed(impulse?.value??upcoming(actor,techniqueKind(item)).value);
      note.title=impulse?impulse.summary+' · Clique na técnica para encerrar.':item.name+' · Preparada para o próximo disparo. Clique na técnica para retirar.';
      note.style.fontWeight='bold';
      row.querySelector('.combateName')?.append(note);
    }
  }
}

// As condições de movimento e de combate próximo são orientações para a mesa.
// O único ajuste automático dessas técnicas é a coluna escolhida no FX.
function levelEditor(root,item,s){
  const direction=s.kind==='direction',field=root.querySelector('[data-levels]');
  const precise=s.kind==='precise',get=k=>root.querySelector('[name="'+k+'"]');
  const setExtras=config=>{
    if(precise)for(const key of Object.keys(arrowDefaults))get(key).value=config[key];
  };
  setExtras({...arrowDefaults,...saved(item)});
  const enabled=root.querySelector('[name=enabled]'),output=root.querySelector('[data-reading]');
  const add=root.querySelector('[data-add]');
  const rows=()=>[...field.children];
  function append(row){
    const line=document.createElement('div');
    line.style.cssText='display:grid;grid-template-columns:1fr 1.65fr 32px;gap:6px;align-items:end;min-width:0';
    line.innerHTML='<label>Nível<input data-rank type="number" min="1" required step="1" value="'+row.level+'"></label>'+
      '<label>'+(precise?'Penalidade por flecha':direction?'Redução máxima':'Ajuste em colunas')+'<input data-value type="number" '+(precise?'min="-100" max="0" ':direction?'min="0" ':'')+'required step="1" value="'+row.value+'"></label>'+
      '<button type="button" data-remove aria-label="Remover nível" title="Remover nível">×</button>'+
      (direction?'':'<label style="grid-column:1/-1">Orientação para a mesa<textarea rows="2" data-note style="font:inherit;font-weight:normal;min-height:48px;width:100%;resize:vertical"></textarea></label>');
    if(!direction)line.querySelector('[data-note]').value=row.note??'';
    line.querySelector('[data-remove]').onclick=()=>{line.remove();refresh()};
    field.append(line);
  }
  function read(){
    return {kind:s.kind,enabled:enabled.checked,
      ...(precise?{cap:get('cap').valueAsNumber,weapons:get('weapons').value.trim(),movement:get('movement').value.trim()}:{}),
      levels:rows().map(line=>({
      level:line.querySelector('[data-rank]').valueAsNumber,value:line.querySelector('[data-value]').valueAsNumber,
      ...(direction?{}:{note:line.querySelector('[data-note]').value.trim()})
    })).sort((a,b)=>a.level-b.level)};
  }
  function validLevels(list){
    return (!precise||get('cap').validity.valid)&&list.length&&list.every((r,i)=>Number.isSafeInteger(r.level)&&r.level>0&&r.level!==list[i-1]?.level
      &&(!precise||(r.value<=0&&r.value>=-100))
      &&Number.isSafeInteger(r.value)&&(!direction||r.value>=0));
  }
  function refresh(){
    const v=read(),list=v.levels,valid=validLevels(list);
    for(const el of root.querySelectorAll('fieldset input,fieldset textarea,[data-levels] button,[data-add]')){
      el.disabled=!v.enabled||(el.hasAttribute('data-remove')&&list.length===1);
    }
    root.closest('dialog').querySelector('[data-action="save"]').disabled=!valid&&v.enabled;
    const row=currentLevel(item,list);
    output.textContent=!v.enabled?'Mostrar a técnica no chat, sem aplicar os ajustes.':
      !valid?'Use níveis inteiros sem repetição.'+(precise?' Penalidades de −100 a 0 e limite de 0 a 100.':''):
      !row?'Primeiro ajuste no nível '+list[0].level+'. A ficha ainda não alcançou esse nível.':
      precise?'Nível '+row.level+' · 1, 2 e 3 flechas → '+[1,2,3].map(n=>signed(Math.max(-v.cap,row.value*n))).join(' / ')+
        '\nLimite por adversário '+signed(-v.cap)+(row.note?'\n'+row.note:''):
      'Nível '+row.level+' · '+(direction?'Reduz até '+row.value+' coluna(s), sem ultrapassar a penalidade.':
        'Coluna '+signed(row.value)+'\n'+row.note);
  }
  add.onclick=()=>{
    append({level:Math.max(0,...read().levels.map(r=>r.level||0))+1,value:0});
    refresh();field.lastElementChild.querySelector('input').focus();
  };
  function fill(list){
    field.replaceChildren();list.forEach(append);refresh();
  }
  root.querySelector('[data-reset]').onclick=()=>{enabled.checked=true;setExtras(arrowDefaults);fill(profiles[s.kind])};
  root.oninput=refresh;fill(levels(item));
  return ()=>{
    const answer=read();
    if(!validLevels(answer.levels))return enabled.checked?false:{...saved(item),kind:s.kind,enabled:false,levels:levels(item)};
    return answer;
  };
}

export async function editTechnique(item,advanced){
  if(isSequence(techniqueKind(item)))return editSequence(item,techniqueKind(item),advanced);
  if(isCharge(techniqueKind(item)))return editCharge(item,techniqueKind(item),advanced);
  const s=settings(item),aim=s.kind==='aim'||s.kind==='adjust',multi=s.kind==='multiple',bounce=s.kind==='bounce';
  const input=(key,label)=>'<label>'+label+'<input type="number" name="'+key+'" value="'+s[key]+'" step="1" required></label>';
  const fields=profiles[s.kind]?
    '<fieldset>'+(s.kind==='precise'?
      '<legend>Flechas cravadas</legend><small>Automático ao aplicar dano em EH ou EF. Use penalidades negativas. Retire as flechas na aba Efeitos do alvo.</small>'+
      '<label>Limite de acúmulo por adversário (sem sinal)<input type="number" name="cap" required min="0" max="100" step="1"></label>'+
      '<details><summary>Armas e testes de movimento</summary><label>Armas que disparam flechas<input name="weapons" type="text"></label>'+
      '<small>Separe os nomes por vírgula. Arco inclui todos os nomes iniciados por Arco.</small>'+
      '<label>Habilidades e técnicas afetadas<textarea name="movement" rows="3" maxlength="2000"></textarea></label>'+
      '<small>Os ataques sempre recebem a penalidade. Os demais testes usam os nomes acima. Se os limites forem diferentes, vale o maior entre as flechas presentes.</small></details>':
      '<legend>Próximo disparo</legend><small>'+(s.kind==='direction'?
      'Ao preparar, informe a penalidade de trajetória. A redução nunca gera bônus excedente.':
      'A mesa decide quando usar. Deixe a coluna em 0 para mostrar só a orientação no ataque.')+
    ' Vale o nível mais alto alcançado na ficha.</small>')+'<div data-levels style="display:grid;gap:12px;max-height:clamp(160px,42dvh,430px);overflow:auto;padding:3px 7px 3px 3px"></div><button type="button" data-add>+ Adicionar nível</button></fieldset>':
    aim?
    '<fieldset><legend>Próximo disparo</legend><label>Como calcular a coluna<select name="base"><option value="fa">FA de '+escape(item.name)+' + ajuste</option><option value="fixed">Valor fixo</option></select></label>'+
    input('bonus','Ajuste em colunas')+'<small>A preparação vale só no primeiro tiro, mesmo se errar. Ataques corpo a corpo preservam a preparação.</small></fieldset>':
    bounce?'<fieldset><legend>Próximo disparo</legend>'+input('damageSteps','Níveis de dano')+
      '<small>Cada nível equivale a 25% na tabela de dano da arma. O acerto e os críticos continuam iguais. A mesa decide se o ricochete é possível.</small></fieldset>':
    multi?'<fieldset><legend>3º disparo</legend><label>Quando oferecer a flecha extra<select name="trigger"><option value="hit">Se o 2º disparo acertar</option><option value="always">Após o 2º disparo, mesmo se errar</option></select></label>'+
      '<div class="pair">'+input('thirdColumn','Colunas de ataque')+input('thirdDegree','Níveis no resultado')+'</div>'+
      '<small>O jogador confirma o terceiro disparo após o Disparo Rápido. Encerrar preserva a flecha.</small></fieldset>':
    ['first','second'].map((p,i)=>'<fieldset><legend>'+(i+1)+'º disparo</legend><div class="pair">'+input(p+'Column','Colunas de ataque')+input(p+'Degree','Níveis no resultado')+'</div></fieldset>').join('')+
    '<small>A coluna muda antes de rolar. Os níveis mudam a cor depois da rolagem. Use valores negativos para penalidades.</small>';
  const content='<div class="tg-shots"><label class="toggle"><input type="checkbox" name="enabled" '+(s.enabled?'checked':'')+'>Usar automação</label>'+
    fields+'<div class="sample"><b>Prévia</b><div data-reading></div></div><button type="button" data-reset>Restaurar padrão</button></div>';
  let read;
  const answer=await foundry.applications.api.DialogV2.wait({
    window:{title:item.name+' · FX da técnica'},position:{width:440},rejectClose:false,content,
    render:(_e,app)=>{
      const root=app.element.querySelector('.tg-shots'),get=n=>root.querySelector('[name="'+n+'"]');
      const style=document.createElement('style');
      style.textContent='.tg-shots,.tg-shots fieldset,.tg-shots label{display:grid;gap:10px;min-width:0}.tg-shots{max-height:calc(100dvh - 160px);overflow:auto;padding:3px}.tg-shots fieldset{padding:12px;margin:0;border:1px solid #967966;border-radius:6px}.tg-shots legend,.tg-shots label{font-weight:bold}.tg-shots label{gap:4px}.tg-shots .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.tg-shots .toggle{display:flex;gap:6px;align-items:center}.tg-shots input[type=number],.tg-shots select{width:100%;min-width:0}.tg-shots .sample{padding:12px;border:1px solid #8776ba70;border-radius:6px;background:#8776ba1f}.tg-shots .sample div{white-space:pre-line;line-height:1.6;margin-top:5px}.tg-shots small{line-height:1.4}';
      root.append(style);
      if(profiles[s.kind]){read=levelEditor(root,item,s);return}
      const numbers=[...root.querySelectorAll('input[type=number]')];
      if(aim)get('base').value=s.fixed?'fixed':'fa';
      if(multi)get('trigger').value=s.requireHit?'hit':'always';
      read=()=>({kind:s.kind,enabled:get('enabled').checked,...(aim?{fixed:get('base').value==='fixed'}:{}),
        ...(multi?{requireHit:get('trigger').value==='hit'}:{}),
        ...Object.fromEntries(numbers.map(el=>[el.name,el.valueAsNumber]))});
      function refresh(){
        const v=read();
        const fa=Number(item.system.fa)||0;
        for(const input of numbers){
          input.disabled=!v.enabled;
          input.setCustomValidity(Number.isSafeInteger(input.valueAsNumber)?'':'Informe um número inteiro.');
        }
        if(multi)get('trigger').disabled=!v.enabled;
        if(aim){
          get('base').disabled=!v.enabled;
          get('bonus').parentNode.firstChild.textContent=v.fixed?'Colunas de bônus':'Ajuste em colunas';
        }
        root.querySelector('[data-reading]').textContent=!v.enabled?'Mostrar a técnica no chat, sem aplicar os ajustes.':
          numbers.some(el=>!el.validity.valid)?'Confira os valores.':
          multi?('3º tiro · Coluna '+signed(v.thirdColumn)+' · Resultado '+signed(v.thirdDegree)):
          bounce?('Dano de 100% → '+Math.max(0,100+25*v.damageSteps)+'% · mesma cor de acerto'):
          aim?((v.fixed?'Valor fixo':'FA '+fa)+' · '+signed(amount(v,fa))+' em coluna no próximo disparo'):
          ['first','second'].map((p,i)=>(i+1)+'º tiro · Coluna '+signed(v[p+'Column'])+' · Resultado '+signed(v[p+'Degree'])).join('\n');
      }
      root.oninput=refresh;
      root.querySelector('[data-reset]').onclick=()=>{
        get('enabled').checked=true;
        if(aim)get('base').value='fa';
        if(multi)get('trigger').value='hit';
        for(const input of numbers)input.value=String(defaults[input.name]);
        refresh();
      };
      refresh();
    },
    buttons:[{action:'save',label:'Salvar',default:true,callback:()=>read()},
      {action:'advanced',label:'Editor avançado',callback:()=> 'advanced'},
      {action:'cancel',label:'Cancelar',callback:()=>false}]
  });
  if(answer==='advanced')return advanced();
  if(!answer||answer.kind!==s.kind||!item.isOwner)return;
  if(!answer.enabled)for(const [key,v] of Object.entries(answer)){
    if(typeof v==='number'&&!Number.isSafeInteger(v))answer[key]=s[key];
  }
  if(Object.values(answer).some(v=>typeof v==='number'&&!Number.isSafeInteger(v)))throw Error('Informe ajustes inteiros.');
  await item.setFlag(MODULE_ID,'rangedTechnique',answer);
  if(!answer.enabled&&prepared(item))await item.actor.unsetFlag(MODULE_ID,flags[s.kind]);
}
