import {endProjectionOnHit} from './visao-canideos.mjs';
import {chargeInfernal} from './esfera-infernal.mjs';
import {shapePotionDamage} from './pocoes-forma.mjs';
import {insanityHit} from './reflexo-espirito.mjs';
import {boteCritical} from './bote-effects.mjs';
import {nilromAfterHit} from './nilrom-effects.mjs';
import {markCerberusCritical} from './feras-de-combate.mjs';
import {applyGhostDamage,ghostEHOnly} from './dragoes-efeitos.mjs';
import {fieldDamage} from './persistent-fields.mjs';
import {creatureAfterHit} from './criaturas-aftermath.mjs';
import {applyDeathPronouncement} from './maldicoes-effects.mjs';
import {reduceHydraDamage} from './veneno-hidra.mjs';
import {trackSilverWound} from './licantropia-lupina.mjs';
import {MODULE_ID} from './core.mjs';
import {targetName} from './chat-targets.mjs';
import {coverFor,bodyWard,consumeBody,boneArmor,protectedBoneRow,absorbElement} from './elemental-protection.mjs';
import {recordBloodFuryAttack} from './furia-de-sangue.mjs';
import {clawHit} from './conjured-weapon.mjs';
import {spitAfterHit} from './cuspir-projetil-effects.mjs';
import {applyBloodCurseAfterHit} from './armas-encantadas-effects.mjs';
import {recordMatancaHit} from './matanca-effects.mjs';
import {applyRiteCritical,blockWithAegis} from './ritos-de-combate.mjs';
import {furorDisarmImmune} from './furor-vigoroso.mjs';
import {calendarNow} from './timers.mjs';

function divineProtection(actor){
  return actor?.effects.find(effect=>{
    const timer=effect.flags?.[MODULE_ID]?.spellTimer;
    if(!timer||effect.disabled||timer.expired||effect.name!=='Proteção Divina 10')return false;
    const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
    return !Number.isFinite(timer.endsAt)||now==null||timer.endsAt>now;
  });
}

globalThis.Hooks?.on('preCreateChatMessage',message=>{
  const critical=message.flags?.world?.tagmarCritical;
  if(!critical?.targetUuid||critical.failure)return;
  const actor=fromUuidSync(critical.targetUuid)?.actor;
  const effect=divineProtection(actor);
  if(effect)message.updateSource({[`flags.${MODULE_ID}.divineProtection`]:{actor:actor.uuid,effect:effect.id}});
});

function renderDivineProtection(message,root){
  const protection=message.getFlag(MODULE_ID,'divineProtection');
  if(!protection||root.querySelector('[data-divine-protection]'))return;
  const content=root.querySelector('.message-content');
  if(!content)return;
  const panel=document.createElement('section');
  panel.dataset.divineProtection='';
  content.prepend(panel);
  if(protection.confirmed){
    panel.textContent='Proteção Divina aplicada · '+protection.loss+' EH';
    root.querySelectorAll('[data-critical-choice],.tagmar-critical-editor').forEach(el=>el.hidden=true);
    return;
  }
  const fx=message.flags[MODULE_ID];
  const label=document.createElement('label');
  label.textContent='Dano do ataque a 100% ';
  const input=document.createElement('input');
  input.type='number';input.min='0';input.step='1';
  input.value=fx.fieldTable?.[100]??fx.divineDamageBase??fx.criticalDamageBase??'';
  label.append(input);
  const button=document.createElement('button');
  button.type='button';button.textContent='Aplicar Proteção Divina · 100% na EH';
  button.disabled=Boolean(fx.criticalDamageStatus);
  panel.append(label,button);
  button.onclick=async()=>{
    const damage=input.valueAsNumber;
    if(!Number.isSafeInteger(damage)||damage<0)return ui.notifications.warn('Informe o dano do ataque a 100%.');
    if(!game.user.isGM||applying.has(message.id)||message.getFlag(MODULE_ID,'criticalDamageStatus'))return;
    const gm=game.users.filter(u=>u.active&&u.isGM).sort((a,b)=>a.id.localeCompare(b.id))[0];
    if(gm?.id!==game.user.id)return ui.notifications.warn('Peça ao mestre responsável pela resolução para confirmar.');
    const critical=message.flags.world.tagmarCritical;
    const actor=fromUuidSync(critical.targetUuid)?.actor;
    if(actor?.uuid!==protection.actor)return ui.notifications.warn('O alvo original está indisponível.');
    if(Object.values(critical.applications??{}).some(a=>a.actorUuid===actor.uuid&&!a.undone))
      return ui.notifications.warn('Desfaça a consequência deste crítico antes de aplicar a proteção.');
    applying.add(message.id);button.disabled=true;
    try{
      await message.setFlag(MODULE_ID,'criticalDamageStatus','applying');
      const loss=await fieldDamage(actor,damage,'eh-only');
      await message.update({[`flags.${MODULE_ID}.criticalDamageStatus`]:'applied',
        [`flags.${MODULE_ID}.divineProtection`]:{...protection,confirmed:true,loss}});
    }catch(error){ui.notifications.error('Confira a ficha antes de repetir a aplicação. '+error.message);}
    finally{applying.delete(message.id);button.disabled=Boolean(message.getFlag(MODULE_ID,'criticalDamageStatus'));}
  };
}

import {attackElements} from './enchantment-attack-editor.mjs';

// Reutiliza o cartão do sistema sem rolar novamente nem gastar munição por alvo.
export async function attackToChat(item,token,roll,result,{whisper,negatedCritical=false,markShield=0,damageApplied=false,requestId,useNativeCard=true,criticalDamageBase=0,criticalOnlyEH=false,criticalKind,criticalWeaponType,damageElement,damageTraits=[],criticalField,criticalAfter,hunterCritical,bloodFuryCritical,riteCritical,objectDamage=false}={}) {
  const esc=value=>foundry.utils.escapeHTML(String(value));
  // Grave o dano enquanto as áreas, os alvos e os bônus ainda são os do ataque.
  let fieldTable;
  if(criticalField&&!negatedCritical){
    const table={};
    let changed=false;
    for(const p of [25,50,75,100]){
      const base=bloodFuryCritical?Number(bloodFuryCritical.damage[p])+bloodFuryCritical.bonus:
        riteCritical?.weapon?.[p]??(criticalDamageBase>0?Math.ceil(criticalDamageBase*p/100):Number(item.system.dano?.['d'+p]));
      if(!Number.isFinite(base))continue;
      const raw=Math.ceil(base*(riteCritical?.damageFactor??1));
      table[p]=Math.max(0,criticalField(raw,p));
      changed ||= table[p]!==raw;
    }
    if(changed){fieldTable=table;useNativeCard=false}
  }
  const status=negatedCritical?'Negação Mística · resolva somente o dano ao Karma no cartão de crítico.':objectDamage?'Aplique o resultado somente aos equipamentos elegíveis.':result.critical?'Crítico: consulte a resolução a seguir e aplique o resultado pelas ações deste cartão.'
    :damageApplied?'Dano já aplicado automaticamente a este alvo.':result.absorbed?'Dano absorvido pela proteção.':'Nenhum dano aplicado a este alvo.';
  const target=`<p class="mediaeval"><strong>Alvo: ${targetName(token.name,token.document?.uuid)}</strong></p>`+
    (Object.hasOwn(attackElements,damageElement)?'<p class="mediaeval">Elemento do ataque · '+esc(attackElements[damageElement])+'</p>':'')+
    (result.adjustment?'<p class="mediaeval">'+esc(result.adjustment.label)+'</p>':'')+
    (result.targetPenalties ?? []).map(entry=>'<p class="mediaeval">'+esc(entry.name)+' · '+esc(entry.value)+' coluna(s) no ataque</p>').join('')+
    (result.critical&&furorDisarmImmune(token.actor)?'<p class="mediaeval">Furor Vigoroso impede o desarme desse alvo.</p>':'');
  let criticalMessage;
  const criticalToChat=async(column,table,user,actor,type,failure)=>{
    if(typeof game.tagmar.rolarCritico!=='function')throw Error('Atualize o sistema para a resolução de crítico por alvo.');
    const cover=!failure&&!negatedCritical&&coverFor(token.actor,true,token.document);
    const ward=!failure&&!negatedCritical?bodyWard(token.actor):null;
    const colors=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
    const original=ward&&table.find(r=>r[0]==column);
    const reduced=original&&ward.settings.bodySteps?table.map(row=>row!==original?row:row.map((color,i)=>
      i&&colors.includes(color)?colors[Math.max(0,colors.indexOf(color)-ward.settings.bodySteps)]:color)):table;
    criticalMessage=await game.tagmar.rolarCritico(column,reduced,user,actor,type==='MAG'?'':type,failure,{
      targetHtml:target,whisper,flags:{[MODULE_ID]:{attackTarget:token.actor.uuid,attackToken:token.document?.uuid,requestId,criticalResolution:true,...(!failure&&fieldTable?{fieldTable,damageElement,damageTraits}:{}),...(!failure&&!negatedCritical&&criticalAfter?{criticalAfter}:{}),...(cover?{criticalCover:{token:cover.source.uuid,name:cover.source.name}}:{}),...(ward?{bodyWard:ward}:{}),...(!failure&&markShield>0?{markShield}:{}),...(!failure&&negatedCritical?{negatedCritical:true,negatedTable:Object.fromEntries([25,50,75,100].map(p=>[p,Number(item.system.dano?.['d'+p]??item.system.penalidade?.['p'+p]??0)]))}:{}),...(useNativeCard&&item.system.penalidade?.p100!=null?{divineDamageBase:Number(item.system.penalidade.p100)}:{}),...(!failure&&hunterCritical?{hunterCritical}:{}),...(!failure&&!useNativeCard&&criticalDamageBase>0?{criticalDamageBase,damageElement,damageTraits,criticalOnlyEH}:{}),...(!failure&&bloodFuryCritical?{bloodFuryCritical}:{}),...(!failure&&riteCritical?{riteCritical}:{})}}
    });
    if(ward&&criticalMessage){
      const record=criticalMessage.flags.world.tagmarCritical;
      const prior=original?.[criticalMessage.rolls[0]?.total];
      const changed=prior&&prior!==record.color;
      const doc=new DOMParser().parseFromString(criticalMessage.flavor,'text/html');
      const info=doc.createElement('p');
      const label=color=>color==='roxo'?'azul escuro':color;
      info.textContent=['Corpo Indomável',changed&&label(prior)+' → '+label(record.color),
        ward.settings.bodyImmune&&'sem consequências adicionais',ward.settings.bodyFirst&&'EH antes da EF'].filter(Boolean).join(' · ');
      doc.body.prepend(info);
      if(ward.settings.bodyImmune){
        for(const choice of doc.querySelectorAll('[data-critical-choice]')){
          choice.querySelector('[data-critical-open]')?.remove();
          const p=choice.querySelector('.tagmar-critical-choice-body p');
          if(p)p.textContent=(p.textContent.match(/^(25|50|75|100)%/)?.[0]??'')+' · sem consequência adicional.';
        }
      }
      await criticalMessage.update({flavor:doc.body.innerHTML});
      if(changed||ward.settings.bodyImmune)await consumeBody(token.actor,ward);
    }
    const bones=!failure&&criticalMessage&&boneArmor(token.actor);
    if(bones&&(bones.boneImmune||bones.boneSever)){
      const record=criticalMessage.flags.world.tagmarCritical;
      const blocked=record.rows.filter(r=>protectedBoneRow(bones,r));
      if(blocked.length){
        const doc=new DOMParser().parseFromString(criticalMessage.flavor,'text/html');
        const keys=new Set(blocked.map(r=>r.key));
        for(const el of doc.querySelectorAll('[data-critical-choice]')){
          if(keys.has(el.dataset.criticalChoice))el.closest('li')?.remove();
        }
        const info=doc.createElement('p');
        info.textContent='Ossos de Aço · sem crítico para '+blocked.map(r=>r.label).join(', ')+'.';
        doc.body.prepend(info);
        await criticalMessage.update({flavor:doc.body.innerHTML,'flags.world.tagmarCritical.rows':record.rows.filter(r=>!keys.has(r.key))});
      }
    }
    if(criticalKind&&!failure&&criticalMessage){
      const record=criticalMessage.flags.world.tagmarCritical;
      const rows=record.rows.filter(row=>row.label===criticalKind);
      if(rows.length){
        const flavor=new DOMParser().parseFromString(criticalMessage.flavor,'text/html');
        const keys=new Set(rows.map(row=>row.key));
        for(const choice of flavor.querySelectorAll('[data-critical-choice]')){
          if(!keys.has(choice.dataset.criticalChoice))choice.closest('li')?.remove();
        }
        await criticalMessage.update({flavor:flavor.body.innerHTML,'flags.world.tagmarCritical.rows':rows});
      }
    }
  };
  const notice=`<p class="mediaeval tagmar-fx-damage-status">${!negatedCritical&&!objectDamage&&!useNativeCard&&result.critical?'Consulte a rolagem do crítico a seguir para aplicar o resultado.':status}</p>`;
  const method=result.total>20?'combateToChatPlus':'combateToChat';
  if(useNativeCard&&item.type==='Combate'&&typeof item[method]==='function') {
    const nativeButtons=item._chatActionButtons.bind(item);
    const context=new Proxy(item,{get(object,key){
      if(key==='_tagmarCriticalToChat')return criticalToChat;
      if(key==='_chatActionButtons')return (...args)=>{
        const {button='',buttonC=''}=nativeButtons(args[0],args[1],args[2],damageElement);
        if(negatedCritical||!button&&!buttonC)return {button:notice,buttonC:''};
        return {button:`${notice}<details${result.critical?' open':''}><summary>${result.critical?'Aplicar resultado do crítico':'Ações manuais do cartão'}</summary><p>Usam os tokens selecionados no mapa. Confira o alvo antes de aplicar. ${damageApplied?'O dano acima já foi aplicado; aplicar novamente repetirá o dano.':''}</p>${button}${buttonC}</details>`,buttonC:''};
      };
      return Reflect.get(object,key,object);
    }});
    const wrappedRoll=new Proxy(roll,{get(object,key){
      if(key==='toMessage')return data=>roll.toMessage({...data,whisper,
        flavor:`${target}${data.flavor??''}`,
        flags:{...data.flags,[MODULE_ID]:{...(!damageApplied?data.flags?.[MODULE_ID]:{}),attackTarget:token.actor.uuid,requestId,damageApplied}}});
      const value=Reflect.get(object,key,object);return typeof value==='function'?value.bind(object):value;
    }});
    const p=item.system.penalidade??{};
    const args=[result.column,result.color,p.p25,p.p50,p.p75,p.p100,wrappedRoll,'',result.total];
    if(result.total>20)args.push(Math.trunc((result.total-result.column)/20)*50);
    args.push(result.techniqueDamageSteps??0,result.chargeImpact);
    await item[method].apply(context,args);
    return {criticalMessageId:criticalMessage?.id};
  }
  // Itens sem cartão de Combate mantêm os mesmos elementos visuais.
  const colors={verde:['#91cf50','white','Verde'],branco:['white','black','Branco'],amarelo:['#ffff00','black','Amarelo'],laranja:['#ff9900','white','Laranja'],vermelho:['#ff0000','white','Vermelho'],azul:['#00a1e8','white','Azul'],roxo:['#0000ff','white','Azul Escuro'],cinza:['#bfbfbf','black','Cinza']};
  const [bg,fg,label]=colors[result.color];
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:item.actor}),whisper,
    flavor:`${target}${result.secondStrike?'<p>'+esc(result.secondStrike.label??'Velocidade')+' · Segundo golpe · Coluna: '+Number(result.secondStrike.column)+' · Níveis do resultado: '+Number(result.secondStrike.degree)+'</p>':''}<img src="${esc(item.img||'icons/svg/aura.svg')}" style="display:block;margin:auto"><h2 class="mediaeval rola" style="text-align:center">${esc(item.name)}</h2><h4 class="mediaeval rola">Coluna: ${result.total??result.column}</h4><h1 class="mediaeval rola" style="background:${bg};color:${fg};text-align:center">${label} - ${result.critical?'Crítico':`${result.percent}%`}</h1><h2 class="mediaeval rola rola_dano" style="text-align:center">${result.critical?'Dano a definir pelo crítico':'Dano: '+result.damage}</h2>${notice}`});
  if(result.critical&&!objectDamage)await criticalToChat(result.column,game.tagmar.tabela_resol,game.user,item.actor,criticalWeaponType??(item.type==='Combate'?item.system.tipo:criticalKind?'E':''),result.color==='verde');
  return {criticalMessageId:criticalMessage?.id};
}

const damageChoices=(message)=>{
  const fx=message.flags?.[MODULE_ID];
  if(!fx?.criticalResolution||(!fx.fieldTable&&!fx.bloodFuryCritical&&!fx.riteCritical?.weapon&&!(Number.isFinite(fx.criticalDamageBase)&&fx.criticalDamageBase>0)))return [];
  const critical=message.flags?.world?.tagmarCritical;
  if(!critical||critical.failure)return [];
  return critical.rows.flatMap(row=>{
    const percent=Number(row.description.match(/^(25|50|75|100)%/)?.[1]);
    const fury=fx.bloodFuryCritical;
    const base=fury?Number(fury.damage[percent])+fury.bonus:fx.riteCritical?.weapon?.[percent]??Math.ceil(fx.criticalDamageBase*percent/100);
    const raw=fx.fieldTable?.[percent]??Math.ceil(base*(fx.riteCritical?.damageFactor??1));
    const damage=Math.max(0,raw-(fx.markShield??0));
    return percent&&Number.isFinite(damage)&&(raw>0||fx.fieldTable?.[percent]===0)?[{key:row.key,percent,damage}]:[];
  });
};
const applying=new Set();
export function renderCriticalDamage(message,html,{enqueue,applyMarker}={}) {
  const root=html?.[0]??html;
  if(!root?.querySelectorAll||!game.user.isGM)return;
  const fx=message.flags?.[MODULE_ID];
  if(fx?.criticalCover){
    const content=root.querySelector('.message-content');
    if(content&&!content.querySelector('[data-cover-token]')){
      const button=document.createElement('button');button.type='button';button.dataset.coverToken='';
      button.textContent='Cobertura · selecionar '+fx.criticalCover.name+' para a consequência';
      button.onclick=()=>{
        const token=fromUuidSync(fx.criticalCover.token)?.object;
        if(!token||token.document.parent!==canvas.scene)return ui.notifications.warn('Confira a cena do evocador.');
        token.control({releaseOthers:true});
      };
      const note=document.createElement('p');
      note.textContent='Em caso de morte instantânea, mantenha o alvo original.';
      content.prepend(button,note);
    }
  }
  if(fx?.negatedCritical){
    const content=root.querySelector('.message-content');
    if(!content||content.querySelector('[data-negated-critical]'))return;
    root.querySelectorAll('[data-critical-open],.tagmar-critical-editor').forEach(el=>el.hidden=true);
    const panel=document.createElement('section');
    panel.dataset.negatedCritical='';
    panel.textContent='Negação Mística · ignore consequências. ';
    content.prepend(panel);
    if(fx.criticalDamageStatus){
      panel.textContent+=fx.criticalDamageStatus==='applied'?'Perda de '+fx.negationLoss+' de Karma.':'Aplicação iniciada, confira a ficha.';
      return;
    }
    const opts=document.createElement('select');
    for(const r of message.flags.world?.tagmarCritical?.rows??[]){
      const pct=r.description.match(/^(25|50|75|100)%/)?.[1];
      if(pct&&fx.negatedTable[pct]>0)opts.add(new Option(pct+'% · '+fx.negatedTable[pct]+' de Karma',fx.negatedTable[pct]));
    }
    const input=document.createElement('input');
    input.type='number';input.min='0';input.step='1';input.placeholder='Dano do crítico';
    if(opts.options.length){input.value=opts.value;opts.onchange=()=>input.value=opts.value;panel.append(opts)}
    const btn=document.createElement('button');btn.type='button';btn.textContent='Descontar do Karma';panel.append(input,btn);
    btn.onclick=async()=>{
      if(applying.has(message.id)||message.getFlag(MODULE_ID,'criticalDamageStatus'))return;
      if(!game.user.isGM||game.users.activeGM?.id!==game.user.id)return ui.notifications.warn('Peça ao mestre ativo para confirmar.');
      const token=fromUuidSync(fx.attackToken),actor=token?.actor,damage=input.valueAsNumber;
      if(!actor||actor.uuid!==fx.attackTarget)return ui.notifications.warn('Confira o token do alvo deste crítico.');
      const key=actor?.type==='NPC'?'karma_npc':'karma',current=Number(actor?.system[key]?.value);
      if(!Number.isSafeInteger(damage)||damage<0||!Number.isFinite(current))return ui.notifications.warn('Confira o dano e o Karma do alvo.');
      if(Object.values(message.flags.world?.tagmarCritical?.applications??{}).some(a=>a.actorUuid===actor.uuid&&!a.undone))return ui.notifications.warn('Desfaça a consequência antes de aplicar a proteção.');
      applying.add(message.id);btn.disabled=true;
      try{
        const loss=Math.min(Math.max(0,current),damage);
        await message.setFlag(MODULE_ID,'criticalDamageStatus','applying');
        if(loss)await actor.update({['system.'+key+'.value']:current-loss});
        await message.update({['flags.'+MODULE_ID+'.criticalDamageStatus']:'applied',['flags.'+MODULE_ID+'.negationLoss']:loss});
      }finally{applying.delete(message.id)}
    };
    return;
  }
  renderDivineProtection(message,root);
  for(const choice of damageChoices(message)){
    const row=[...root.querySelectorAll('[data-critical-choice]')].find(el=>el.dataset.criticalChoice===choice.key);
    const body=row?.querySelector('.tagmar-critical-choice-body');
    if(!body||body.querySelector('[data-fx-critical-damage]'))continue;
    if(fx.riteCritical?.discardSpecial){
      body.querySelectorAll('[data-critical-open],.tagmar-critical-editor').forEach(node=>node.remove());
      const text=document.createElement('p');text.textContent='Arqueirismo · dano do crítico ×'+fx.riteCritical.damageFactor+', sem efeitos especiais.';body.append(text);
    }
    const button=document.createElement('button');
    button.type='button';
    button.dataset.fxCriticalDamage=choice.key;
    button.className='mediaeval';
    const status=fx.criticalDamageStatus;
    button.textContent=status==='applied'?'Dano já aplicado':status==='applying'?'Aplicação iniciada — confira a ficha':
      `Aplicar ${choice.damage} de dano (${choice.percent}%)`+(fx.markShield?' · Marca Antimagia já descontada':'');
    button.disabled=Boolean(status);
    body.prepend(button);
    button.addEventListener('click',async event=>{
      event.preventDefault();
      const gm=[...game.users].filter(u=>u.active&&u.isGM).sort((a,b)=>a.id.localeCompare(b.id))[0];
      if(gm?.id!==game.user.id)return ui.notifications.warn('Peça ao mestre responsável pela resolução para aplicar o dano.');
      if(applying.has(message.id)||message.getFlag(MODULE_ID,'criticalDamageStatus'))return;
      applying.add(message.id);
      button.disabled=true;
      try{
        const token=await fromUuid(fx.attackToken),actor=token?.actor;
        if(!token?.object||actor?.uuid!==fx.attackTarget||typeof actor._aplicarDano!=='function')
          throw Error('Abra a cena e confira o token do alvo original deste crítico.');
        const flag=`flags.${MODULE_ID}.criticalDamageStatus`;
        await message.update({[flag]:'applying'});
        const suffix=actor.type==='NPC'?'_npc':'';
        const beforeEF=actor.system['ef'+suffix].value,beforeEH=actor.system['eh'+suffix].value;
        const traits=[...(fx.damageTraits??[]),'critical'];
        const chosen=message.flags.world.tagmarCritical.rows.find(r=>r.key===choice.key)?.label;
        if(!traits.some(t=>t==='boneCrush'||t==='boneCut')){
          if(chosen==='Esmagamento')traits.push('boneCrush');
          if(chosen==='Corte')traits.push('boneCut');
        }
        const result=await absorbElement(actor,fx.damageElement,shapePotionDamage(token,choice.damage),traits);
        const ritual=fx.riteCritical;
        const riteSource=ritual?.source&&await fromUuid(ritual.source);
        if(riteSource?.parent?.id===token.parent.id)result.damage=await blockWithAegis({scene:token.parent,source:riteSource,target:token,damage:result.damage,message});
        result.damage=reduceHydraDamage(actor,result.damage);
        if(result.damage>0){
          if(ghostEHOnly(actor))result.damage=await applyGhostDamage(actor,result.damage);
          else if(fx.criticalOnlyEH)result.damage=await fieldDamage(actor,result.damage,'eh-only');
          else await actor._aplicarDano({valor:result.damage,resolvedDamageType:fx.damageElement,bodyWard:fx.bodyWard,isCura:false,curaTipo:null,isCritico:true},token.object);
        }
        if(fx.bloodFuryCritical?.lycanSilver&&result.damage>0)await trackSilverWound(actor,{ef:beforeEF,eh:beforeEH});
        if(result.damage>0)await endProjectionOnHit(token.actor,beforeEF,beforeEH,choice.percent);
        if(fx.bloodFuryCritical&&result.damage>0){
          const weapon=await fromUuid(fx.bloodFuryCritical.weaponUuid);
          const criticalResult={critical:false,percent:choice.percent};
          if(weapon)await recordBloodFuryAttack(weapon,token.object,token.parent,criticalResult,beforeEF,beforeEH,fx.bloodFuryCritical.combatId);
          if(weapon&&fx.bloodFuryCritical.infernalSource&&enqueue){
            const source=await fromUuid(fx.bloodFuryCritical.infernalSource);
            if(source?.actor?.uuid===weapon.actor.uuid&&source.parent?.id===token.parent?.id)
              await enqueue(()=>chargeInfernal({source,target:token,message,sphereId:fx.bloodFuryCritical.infernalSphereId}));
          }
          if(weapon&&fx.bloodFuryCritical.claw&&enqueue&&applyMarker&&weapon.getFlag(MODULE_ID,'conjuredWeapon'))
            await enqueue(()=>clawHit(weapon,token.object,beforeEF,beforeEH,choice.percent,fx.bloodFuryCritical.combatId,message,applyMarker));
          if(weapon&&fx.bloodFuryCritical.spit&&enqueue){
            const shot=fx.bloodFuryCritical.spit,source=await fromUuid(shot.source);
            if(source?.object&&source.actor?.uuid===weapon.actor.uuid&&source.parent?.id===token.parent?.id)
              await enqueue(()=>spitAfterHit({source:source.object,target:token.object,scene:token.parent,damage:result.damage,
                result:criticalResult,beforeEF,beforeEH,force:shot.force,shot,message}));
          }
          if(weapon&&fx.bloodFuryCritical.nilromSource&&enqueue&&applyMarker){
            const source=await fromUuid(fx.bloodFuryCritical.nilromSource);
            if(source?.actor?.uuid===weapon.actor.uuid&&source.parent.id===token.parent.id)
              await enqueue(()=>nilromAfterHit(weapon,source,token,beforeEF,message,applyMarker));
          }
          if(weapon&&fx.bloodFuryCritical.insanity&&enqueue&&applyMarker)
            await enqueue(()=>insanityHit({weapon,token:token.object,beforeEF,beforeEH,percent:choice.percent,message,applyMarker}));
          if(weapon&&fx.bloodFuryCritical.bote&&enqueue&&applyMarker)
            await enqueue(()=>boteCritical(fx.bloodFuryCritical.bote,weapon,token,beforeEF,beforeEH,choice.percent,message,applyMarker));
          if(weapon&&fx.bloodFuryCritical.cerberus&&enqueue&&applyMarker)
            await enqueue(()=>markCerberusCritical({actor,token:token.object,item:weapon,criticalKind:fx.bloodFuryCritical.weaponType,message,applyMarker}));
          if(weapon&&fx.bloodFuryCritical.creatureAfters&&enqueue&&applyMarker)
            await enqueue(()=>creatureAfterHit(weapon,token.object,beforeEF,beforeEH,criticalResult,message,applyMarker));
          if(weapon&&fx.bloodFuryCritical.pronouncement&&enqueue&&applyMarker)
            await enqueue(()=>applyDeathPronouncement({weapon,target:token.object,beforeEF,beforeEH,result:criticalResult,message,applyMarker}));
          if(weapon&&fx.bloodFuryCritical.curseForHit&&enqueue&&applyMarker)
            await enqueue(()=>applyBloodCurseAfterHit({target:token.object,curse:fx.bloodFuryCritical.curseForHit,
              beforeEF,beforeEH,result:criticalResult,message,applyMarker}));
          if(weapon&&fx.bloodFuryCritical.matancaSource&&enqueue&&applyMarker){
            const source=await fromUuid(fx.bloodFuryCritical.matancaSource);
            if(source?.object&&source.actor?.uuid===weapon.actor.uuid&&source.parent?.id===token.parent?.id)
              await enqueue(()=>recordMatancaHit({weapon,source:source.object,target:token.object,scene:token.parent,
                result:criticalResult,beforeEF,beforeEH,requestId:message.id,whisper:message.whisper,applyMarker,
                combatId:fx.bloodFuryCritical.combatId}));
          }
        }
        if(fx.criticalAfter&&enqueue&&applyMarker&&result.damage>0){
          const data=fx.criticalAfter,source=await fromUuid(data.source),spell=await fromUuid(data.item);
          if(source?.object&&source.parent?.id===token.parent?.id&&spell?.actor?.uuid===source.actor?.uuid){
            const {resolveAfterHit}=await import('./attack-aftermath.mjs');
            await enqueue(()=>resolveAfterHit(source,spell,data,token.object,beforeEF,
              {percent:choice.percent,critical:false},result.damage,message,applyMarker));
          }else ui.notifications.warn('Dano aplicado. Confira o efeito adicional na mesa, pois a origem mudou.');
        }
        if(ritual&&enqueue&&applyMarker&&result.damage>0){
          const weapon=await fromUuid(ritual.item);
          await enqueue(()=>applyRiteCritical({item:weapon,token,source:riteSource,scene:token.parent,message,applyMarker,
            result:{color:'cinza',percent:choice.percent,damage:result.damage,critical:false},metadata:ritual,beforeEF}));
        }
        if(result.absorbed&&result.adjustment?.damage!==0)ui.notifications.info(result.absorbed+" pontos absorvidos pela proteção elemental.");
        await message.update({[flag]:'applied'});
      }catch(error){ui.notifications.error(error.message);}
      finally{applying.delete(message.id);button.disabled=Boolean(message.getFlag(MODULE_ID,'criticalDamageStatus'));}
    });
  }
}
