import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {rollSkillRank} from './seducao-effects.mjs';

const flag='flags.'+MODULE_ID+'.spellTimer';
const requestStatus='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const esc=value=>foundry.utils.escapeHTML(String(value));
const active=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const state=(actor,kind)=>actor?.effects?.find(effect=>active(effect)&&timer(effect)?.creatureState?.kind===kind);
const energy=(actor,key)=>actor.type==='NPC'?key+'_npc':key;
const clock=()=>calendarNow(game)??game.time.worldTime;
const stopped={blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,blocksMovement:true};
const weight=actor=>Number.parseFloat(String(actor.system.peso??'').replace(',','.'));
const skill=(actor,name)=>actor.items.find(item=>item.type==='Habilidade'&&fold(item.name)===name);
const escaping=new Set();

async function resist(actor,force,whisper){
  const result=await actor._rollResistencia(force,'Física',{whisper});
  if(typeof result?.success!=='boolean')throw Error('O teste de RF do veneno do Pazuzu não retornou resultado.');
  return result.success;
}

export async function pazuzuAfterHit(mode,weapon,power,token,ef,full,message,applyMarker){
  const actor=token.actor;
  if(mode==='pazuzu-claws'){
    if(!ef&&!full)return;
    const kg=weight(actor);
    if(!(kg>0&&kg<150))return;
    await weapon.actor.setFlag(MODULE_ID,'pazuzuClawHit',{token:token.document.uuid,scene:token.scene?.id??token.document.parent.id,at:clock()});
    await ChatMessage.create({whisper:message.whisper,
      content:'<p>Pazuzu pode erguer '+esc(token.name)+'. Marque o alvo e use Erguer com as garras no poder da criatura.</p>'});
    return;
  }
  if(!ef||state(actor,'pazuzu-venom')||await resist(actor,9,message.whisper))return;
  await applyMarker(actor,power,{...stopped,nonmagicalPower:true,reviewedLevel:1,effectName:'Pazuzu · veneno tipo IV',
    useKey:'pazuzu-venom',duration:12,unit:'hours',venomRank:4,conditionStatus:'poisoned',
    combatModifier:-7,skillModifier:-7,
    creatureState:{kind:'pazuzu-venom',stage:'shock',target:token.document.uuid,whisper:message.whisper},
    effectNote:'Perdeu uma rodada. Na próxima, teste RF contra FA 5. Durante 12 h, metade da VB e da iniciativa, −7 nas ações, exceto resistências.'
  },token,message.id,message.whisper);
  const venom=state(actor,'pazuzu-venom');
  const changes=[...venom.changes,...['system.vb','system.v_base','system.iniciativa'].map(key=>({key,mode:1,value:'0.5',priority:20}))];
  await venom.update({changes});
}

function unblock(){
  return Object.fromEntries(Object.keys(stopped).map(key=>[flag+'.-='+key,null]));
}

async function paralyze(effect,at,stage){
  const actor=effect.parent;
  const paralysis=CONFIG.statusEffects.find(status=>['paralysis','paralyzed','paralysed'].includes(status.id))?.id;
  await effect.update({
    ...(paralysis?{statuses:[...new Set([...effect.statuses,paralysis])]}:{}),
    [flag+'.creatureState.stage']:'paralyzed',[flag+'.creatureState.nextAt']:at+1800,
    [flag+'.note']:'Paralisado durante 30 minutos. Depois, as penalidades do veneno continuam pelo restante das 12 horas.',
    ...Object.fromEntries(['blocksSpells','blocksWeaponAttacks','blocksTraining'].map(key=>[flag+'.'+key,true])),
    [flag+'.blocksMovement']:{tokenUuid:stage.target}
  });
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper:stage.whisper,
    content:'<p>'+esc(actor.name)+' está paralisado por 30 minutos pelo veneno do Pazuzu.</p>'});
}

async function spendHeroism(actor,effect,stage,at,next,count){
  const key=energy(actor,'eh'),value=Number(actor.system[key]?.value),remaining=Math.max(0,value-3*count);
  if(!Number.isFinite(value))throw Error('Confira a EH do alvo do veneno.');
  const total=(stage.ticks??0)+count;
  if(value>remaining)await actor.update({['system.'+key+'.value']:remaining},{reciprocityAffliction:effect.uuid});
  if(!remaining)return paralyze(effect,at,stage);
  await effect.update({[flag+'.creatureState.ticks']:total,
    [flag+'.creatureState.stage']:total>=15?'lingering':'drain',
    [flag+'.creatureState.nextAt']:next});
}

export async function advancePazuzuVenom(actor,effect,stateData,at){
  const stage=stateData.creatureState;
  if(at<stage.nextAt||at>=stateData.endsAt||stage.stage==='lingering')return;
  if(stage.stage==='paralyzed'){
    const statuses=[...effect.statuses].filter(status=>!['paralysis','paralyzed','paralysed'].includes(status));
    return effect.update({...unblock(),statuses,[flag+'.creatureState.stage']:'lingering',
      [flag+'.note']:'Metade da VB e da iniciativa, −7 nas ações, exceto resistências.'});
  }
  if(stage.stage==='shock'){
    await effect.update({[flag+'.creatureState.stage']:'testing'});
    if(!await resist(actor,5,stage.whisper))return paralyze(effect,at,stage);
    await effect.update({...unblock(),[flag+'.creatureState.stage']:'drain',
      [flag+'.note']:'Perde 3 EH a cada rodada por até 15 rodadas. Se ficar sem EH, sofre paralisia por 30 minutos.'});
    return spendHeroism(actor,effect,stage,at,at+15,1);
  }
  if(stage.stage==='drain'){
    const count=Math.min(15-(stage.ticks??0),Math.floor((at-stage.nextAt)/15)+1);
    return spendHeroism(actor,effect,stage,at,stage.nextAt+15*count,count);
  }
}

export async function clearPazuzuVenom(actor){
  const effect=state(actor,'pazuzu-venom');
  if(!effect)return false;
  await effect.delete();
  return true;
}

export async function handlePazuzuGrip({item,c,source,target,message,applyMarker}){
  const carrier=item.actor,actor=target?.actor;
  if(!actor||actor.uuid===carrier.uuid)throw Error('Marque o alvo das garras.');
  const held=state(actor,'pazuzu-carried'),carrying=state(carrier,'pazuzu-carrying');
  if(c.pazuzuMode==='release'){
    if(!held||timer(held).creatureState.source!==source.uuid)throw Error('Este Pazuzu não está carregando este alvo.');
    await held.delete();
    await message.update({[requestStatus]:'done',content:'<p>Alvo solto na elevação atual. Resolva a queda na mesa.</p>'});
    return;
  }
  const hit=carrier.getFlag(MODULE_ID,'pazuzuClawHit'),kg=weight(actor);
  if(carrying||held||!(kg>0&&kg<150)||hit?.token!==target.uuid||hit.scene!==target.parent.id||clock()-hit.at>15)
    throw Error('O levantamento precisa de um golpe recente das garras com dano à EF ou a 100% da EH, contra um alvo abaixo de 150 kg.');
  const acrobatics=skill(actor,'acrobacias');
  if(!acrobatics)throw Error('A vítima precisa de Acrobacias na ficha para testar.');
  await carrier.unsetFlag(MODULE_ID,'pazuzuClawHit');
  if(await rollSkillRank(acrobatics)>=3){
    await message.update({[requestStatus]:'done',content:'<p>Acrobacias (Médio) evitou que o Pazuzu erguesse o alvo.</p>'});
    return;
  }
  await applyMarker(actor,item,{reviewedLevel:1,effectName:'Pazuzu · carregado pelas garras',effectCondition:'Até se soltar',
    useKey:'pazuzu-carried',nonmagicalPower:true,creatureState:{kind:'pazuzu-carried',source:source.uuid,target:target.uuid},
    effectNote:'Escapar (Muito Difícil) permite cair das garras. A queda depende da elevação atual.'
  },target.object,message.id,message.whisper);
  const captured=state(actor,'pazuzu-carried'),penalty=10*Math.floor(kg/50);
  await applyMarker(carrier,item,{reviewedLevel:1,effectName:'Pazuzu · carregando '+target.name,effectCondition:'Até soltar o alvo',
    useKey:'pazuzu-carrying',nonmagicalPower:true,creatureState:{kind:'pazuzu-carrying',source:source.uuid,target:target.uuid,effect:captured.uuid},
    effectNote:'VB de voo −'+penalty+' enquanto carrega este peso.'
  },source.object,message.id,message.whisper);
  const mark=state(carrier,'pazuzu-carrying');
  if(penalty)await mark.update({changes:[...mark.changes,{key:'system.vbe',mode:2,value:String(-penalty),priority:20}]});
  const {x,y,elevation}=source._source;
  await target.update({x,y,elevation},{pazuzuCarry:true});
  await message.update({[requestStatus]:'done',content:'<p>'+esc(target.name)+' foi erguido. VB de voo −'+penalty+'.</p>'+
    '<button type="button" data-pazuzu-escape>Escapar · Muito Difícil</button>',
    ['flags.'+MODULE_ID+'.pazuzuGrip']:captured.uuid});
}

export function registerPazuzu(enqueue,primary){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const uuid=message.getFlag(MODULE_ID,'pazuzuGrip'),button=html.querySelector('[data-pazuzu-escape]');
    if(!uuid||!button)return;
    button.addEventListener('click',async()=>{
      if(escaping.has(uuid))return;
      escaping.add(uuid);
      try{
        const effect=await fromUuid(uuid),actor=effect?.parent,escapeSkill=actor&&skill(actor,'escapar');
        if(!actor?.isOwner||!active(effect)||state(actor,'pazuzu-carried')?.uuid!==uuid)
          throw Error('A ficha do alvo deve estar sob seu controle e presa nas garras.');
        if(!escapeSkill)throw Error('Cadastre Escapar na ficha antes do teste.');
        if(await rollSkillRank(escapeSkill)>=5)await effect.delete();
        else ui.notifications.info('O Pazuzu ainda está carregando a vítima.');
      }catch(error){ui.notifications.warn(error.message);}
      finally{escaping.delete(uuid);}
    });
  });
  Hooks.on('preUpdateToken',(token,changes,options)=>{
    const moved=['x','y','elevation'].some(key=>Object.hasOwn(changes,key));
    if(!moved||options?.pazuzuCarry&&game.user.isGM)return;
    if(timer(state(token.actor,'pazuzu-carried'))?.creatureState?.target===token.uuid){
      ui.notifications.warn('Este token está nas garras do Pazuzu.');
      return false;
    }
  });
  Hooks.on('updateToken',(token,changes,options)=>{
    if(primary()?.id!==game.user.id||options?.pazuzuCarry||!['x','y','elevation'].some(key=>Object.hasOwn(changes,key)))return;
    const mark=state(token.actor,'pazuzu-carrying'),hold=mark&&timer(mark).creatureState;
    if(hold?.source!==token.uuid)return;
    const {x,y,elevation}=token._source;
    void enqueue(async()=>{
      const carried=await fromUuid(hold.target),effect=await fromUuid(hold.effect);
      if(carried&&effect&&state(carried.actor,'pazuzu-carried')?.uuid===effect.uuid)
        await carried.update({x,y,elevation},{pazuzuCarry:true});
      else await mark.delete();
    });
  });
  Hooks.on('deleteActiveEffect',effect=>{
    if(primary()?.id!==game.user.id)return;
    const hold=timer(effect)?.creatureState;
    if(hold?.kind!=='pazuzu-carried')return;
    void enqueue(async()=>{
      const carrier=await fromUuid(hold.source);
      const mark=state(carrier?.actor,'pazuzu-carrying');
      if(mark&&timer(mark).creatureState.effect===effect.uuid)await mark.delete();
    });
  });
}
