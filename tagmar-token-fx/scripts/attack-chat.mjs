import {chargeInfernal} from './esfera-infernal.mjs';
import {shapePotionArmor} from './pocoes-forma.mjs';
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
import {absorbElement} from './elemental-protection.mjs';
import {recordBloodFuryAttack} from './furia-de-sangue.mjs';
import {spitAfterHit} from './cuspir-projetil-effects.mjs';
import {applyBloodCurseAfterHit} from './armas-encantadas-effects.mjs';
import {recordMatancaHit} from './matanca-effects.mjs';
import {applyRiteCritical,blockWithAegis} from './ritos-de-combate.mjs';
import {furorDisarmImmune} from './furor-vigoroso.mjs';

// Reutiliza o cartão do sistema sem rolar novamente nem gastar munição por alvo.
export async function attackToChat(item,token,roll,result,{whisper,damageApplied=false,requestId,useNativeCard=true,criticalDamageBase=0,criticalOnlyEH=false,criticalKind,criticalWeaponType,damageElement,damageTraits=[],hunterCritical,bloodFuryCritical,riteCritical,objectDamage=false}={}) {
  const esc=value=>foundry.utils.escapeHTML(String(value));
  const status=objectDamage?'Aplique o resultado somente aos equipamentos elegíveis.':result.critical?'Crítico: consulte a resolução a seguir e aplique o resultado pelas ações deste cartão.'
    :damageApplied?'Dano já aplicado automaticamente a este alvo.':result.absorbed?'Dano absorvido pela proteção.':'Nenhum dano aplicado a este alvo.';
  const target=`<p class="mediaeval"><strong>Alvo: ${targetName(token.name,token.document?.uuid)}</strong></p>`+
    (result.targetPenalties ?? []).map(entry=>'<p class="mediaeval">'+esc(entry.name)+' · '+esc(entry.value)+' coluna(s) no ataque</p>').join('')+
    (result.critical&&furorDisarmImmune(token.actor)?'<p class="mediaeval">Furor Vigoroso impede o desarme desse alvo.</p>':'');
  let criticalMessage;
  const criticalToChat=async(column,table,user,actor,type,failure)=>{
    if(typeof game.tagmar.rolarCritico!=='function')throw Error('Atualize o sistema para a resolução de crítico por alvo.');
    criticalMessage=await game.tagmar.rolarCritico(column,table,user,actor,type==='MAG'?'':type,failure,{
      targetHtml:target,whisper,flags:{[MODULE_ID]:{attackTarget:token.actor.uuid,attackToken:token.document?.uuid,requestId,criticalResolution:true,...(!failure&&hunterCritical?{hunterCritical}:{}),...(!failure&&!useNativeCard&&criticalDamageBase>0?{criticalDamageBase,damageElement,damageTraits,criticalOnlyEH}:{}),...(!failure&&bloodFuryCritical?{bloodFuryCritical}:{}),...(!failure&&riteCritical?{riteCritical}:{})}}
    });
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
  const notice=`<p class="mediaeval tagmar-fx-damage-status">${!objectDamage&&!useNativeCard&&result.critical?'Consulte a rolagem do crítico a seguir para aplicar o resultado.':status}</p>`;
  const method=result.total>20?'combateToChatPlus':'combateToChat';
  if(useNativeCard&&item.type==='Combate'&&typeof item[method]==='function') {
    const nativeButtons=item._chatActionButtons.bind(item);
    const context=new Proxy(item,{get(object,key){
      if(key==='_tagmarCriticalToChat')return criticalToChat;
      if(key==='_chatActionButtons')return (...args)=>{
        const {button='',buttonC=''}=nativeButtons(args[0],args[1],args[2],damageElement);
        if(!button&&!buttonC)return {button:notice,buttonC:''};
        return {button:`${notice}<details${result.critical?' open':''}><summary>${result.critical?'Aplicar resultado do crítico':'Ações manuais do cartão'}</summary><p>Usam os tokens selecionados no mapa. Confira o alvo antes de aplicar. ${damageApplied?'O dano acima já foi aplicado; aplicar novamente repetirá o dano.':''}</p>${button}${buttonC}</details>`,buttonC:''};
      };
      return Reflect.get(object,key,object);
    }});
    const wrappedRoll=new Proxy(roll,{get(object,key){
      if(key==='toMessage')return data=>roll.toMessage({...data,whisper,
        flavor:`${target}${data.flavor??''}`,
        flags:{...data.flags,[MODULE_ID]:{attackTarget:token.actor.uuid,requestId,damageApplied}}});
      const value=Reflect.get(object,key,object);return typeof value==='function'?value.bind(object):value;
    }});
    const p=item.system.penalidade??{};
    const args=[result.column,result.color,p.p25,p.p50,p.p75,p.p100,wrappedRoll,'',result.total];
    if(result.total>20)args.push(Math.trunc((result.total-result.column)/20)*50);
    await item[method].apply(context,args);
    return {criticalMessageId:criticalMessage?.id};
  }
  // Itens sem cartão de Combate mantêm os mesmos elementos visuais.
  const colors={verde:['#91cf50','white','Verde'],branco:['white','black','Branco'],amarelo:['#ffff00','black','Amarelo'],laranja:['#ff9900','white','Laranja'],vermelho:['#ff0000','white','Vermelho'],azul:['#00a1e8','white','Azul'],roxo:['#0000ff','white','Azul Escuro'],cinza:['#bfbfbf','black','Cinza']};
  const [bg,fg,label]=colors[result.color];
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:item.actor}),whisper,
    flavor:`${target}<img src="${esc(item.img||'icons/svg/aura.svg')}" style="display:block;margin:auto"><h2 class="mediaeval rola" style="text-align:center">${esc(item.name)}</h2><h4 class="mediaeval rola">Coluna: ${result.total??result.column}</h4><h1 class="mediaeval rola" style="background:${bg};color:${fg};text-align:center">${label} - ${result.critical?'Crítico':`${result.percent}%`}</h1><h2 class="mediaeval rola rola_dano" style="text-align:center">${result.critical?'Dano a definir pelo crítico':'Dano: '+result.damage}</h2>${notice}`});
  if(result.critical&&!objectDamage)await criticalToChat(result.column,game.tagmar.tabela_resol,game.user,item.actor,criticalWeaponType??(item.type==='Combate'?item.system.tipo:criticalKind?'E':''),result.color==='verde');
  return {criticalMessageId:criticalMessage?.id};
}

const damageChoices=(message)=>{
  const fx=message.flags?.[MODULE_ID];
  if(!fx?.criticalResolution||(!fx.bloodFuryCritical&&!fx.riteCritical?.weapon&&!(Number.isFinite(fx.criticalDamageBase)&&fx.criticalDamageBase>0)))return [];
  const critical=message.flags?.world?.tagmarCritical;
  if(!critical||critical.failure)return [];
  return critical.rows.flatMap(row=>{
    const percent=Number(row.description.match(/^(25|50|75|100)%/)?.[1]);
    const fury=fx.bloodFuryCritical;
    const base=fury?Number(fury.damage[percent])+fury.bonus:fx.riteCritical?.weapon?.[percent]??Math.ceil(fx.criticalDamageBase*percent/100);
    const damage=Math.ceil(base*(fx.riteCritical?.damageFactor??1));
    return percent&&Number.isFinite(damage)&&damage>0?[{key:row.key,percent,damage}]:[];
  });
};
const applying=new Set();
export function renderCriticalDamage(message,html,{enqueue,applyMarker}={}) {
  const root=html?.[0]??html;
  if(!root?.querySelectorAll||!game.user.isGM)return;
  const fx=message.flags?.[MODULE_ID];
  for(const choice of damageChoices(message)){
    const row=[...root.querySelectorAll('[data-critical-choice]')].find(el=>el.dataset.criticalChoice===choice.key);
    const body=row?.querySelector('.tagmar-critical-choice-body');
    if(!body||body.querySelector('[data-fx-critical-damage]'))continue;
    if(fx.riteCritical?.discardSpecial){
      body.querySelectorAll('[data-critical-open],.tagmar-critical-editor').forEach(node=>node.remove());
      const text=document.createElement('p');text.textContent='Arqueirismo dobra somente o dano deste crítico.';body.append(text);
    }
    const button=document.createElement('button');
    button.type='button';
    button.dataset.fxCriticalDamage=choice.key;
    button.className='mediaeval';
    const status=fx.criticalDamageStatus;
    button.textContent=status==='applied'?'Dano já aplicado':status==='applying'?'Aplicação iniciada — confira a ficha':
      `Aplicar ${choice.damage} de dano (${choice.percent}%)`;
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
        const result=await absorbElement(actor,fx.damageElement,shapePotionArmor(token)?Math.ceil(choice.damage*.75):choice.damage,[...(fx.damageTraits??[]),'critical']);
        const ritual=fx.riteCritical;
        const riteSource=ritual?.source&&await fromUuid(ritual.source);
        if(riteSource?.parent?.id===token.parent.id)result.damage=await blockWithAegis({scene:token.parent,source:riteSource,target:token,damage:result.damage,message});
        result.damage=reduceHydraDamage(actor,result.damage);
        if(result.damage>0){
          if(ghostEHOnly(actor))result.damage=await applyGhostDamage(actor,result.damage);
          else if(fx.criticalOnlyEH)result.damage=await fieldDamage(actor,result.damage,'eh-only');
          else await actor._aplicarDano({valor:result.damage,resolvedDamageType:fx.damageElement,isCura:false,curaTipo:null,isCritico:true},token.object);
        }
        if(fx.bloodFuryCritical?.lycanSilver&&result.damage>0)await trackSilverWound(actor,{ef:beforeEF,eh:beforeEH});
        if(fx.bloodFuryCritical&&result.damage>0){
          const weapon=await fromUuid(fx.bloodFuryCritical.weaponUuid);
          const criticalResult={critical:false,percent:choice.percent};
          if(weapon)await recordBloodFuryAttack(weapon,token.object,token.parent,criticalResult,beforeEF,beforeEH,fx.bloodFuryCritical.combatId);
          if(weapon&&fx.bloodFuryCritical.infernalSource&&enqueue){
            const source=await fromUuid(fx.bloodFuryCritical.infernalSource);
            if(source?.actor?.uuid===weapon.actor.uuid&&source.parent?.id===token.parent?.id)
              await enqueue(()=>chargeInfernal({source,target:token,message,sphereId:fx.bloodFuryCritical.infernalSphereId}));
          }
          if(weapon&&fx.bloodFuryCritical.spit&&enqueue){
            const shot=fx.bloodFuryCritical.spit,source=await fromUuid(shot.source);
            if(source?.object&&source.actor?.uuid===weapon.actor.uuid&&source.parent?.id===token.parent?.id)
              await enqueue(()=>spitAfterHit({source:source.object,target:token.object,scene:token.parent,damage:result.damage,
                result:criticalResult,beforeEF,beforeEH,force:shot.force,message}));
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
        if(ritual&&enqueue&&applyMarker&&result.damage>0){
          const weapon=await fromUuid(ritual.item);
          await enqueue(()=>applyRiteCritical({item:weapon,token,source:riteSource,scene:token.parent,message,applyMarker,
            result:{color:'cinza',percent:choice.percent,damage:result.damage,critical:false},metadata:ritual,beforeEF}));
        }
        if(result.absorbed)ui.notifications.info(result.absorbed+" pontos absorvidos pela proteção elemental.");
        await message.update({[flag]:'applied'});
      }catch(error){ui.notifications.error(error.message);}
      finally{applying.delete(message.id);button.disabled=Boolean(message.getFlag(MODULE_ID,'criticalDamageStatus'));}
    });
  }
}
