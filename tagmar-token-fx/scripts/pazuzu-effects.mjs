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
  const result=await actor._rollResistencia(force,'Física',{whisper,venomRank:4});
  if(typeof result?.success!=='boolean')throw Error('O teste de RF do veneno do Pazuzu não retornou resultado.');
  return result.success;
}

export async function pazuzuAfterHit(mode,weapon,power,token,ef,full,message,applyMarker,settings){
  const actor=token.actor;
  if(mode==='pazuzu-claws'){
    if(!ef&&!full)return;
    const kg=weight(actor);
    if(!settings&&!(kg>0&&kg<150))return;
    await weapon.actor.setFlag(MODULE_ID,'pazuzuClawHit',{token:token.document.uuid,scene:token.scene?.id??token.document.parent.id,at:clock()});
    await ChatMessage.create({whisper:message.whisper,
      content:'<p>Pazuzu pode erguer '+esc(token.name)+'. Marque o alvo e use Erguer com as garras no poder da criatura.</p>'});
    return;
  }
  if(!ef||settings?.auto===false)return;
  return applyVenom(actor,power,token,message,applyMarker,settings);
}

const summary=v=>'VB '+(v?.move??50)+'%, iniciativa '+(v?.initiative??50)+'%, combate '+(v?.attack??-7)+', habilidades '+(v?.skill??-7)+'.';
async function applyVenom(actor,power,token,message,applyMarker,v){
  if(state(actor,'pazuzu-venom'))return 'Veneno já ativo.';
  if(v?.test!==false&&await resist(actor,v?.first??9,message.whisper))return 'Resistiu ao veneno.';
  await applyMarker(actor,power,{...stopped,nonmagicalPower:true,reviewedLevel:1,effectName:'Pazuzu · veneno tipo IV',
    useKey:'pazuzu-venom',duration:v?.duration??12,unit:v?.unit??'hours',venomRank:4,conditionStatus:'poisoned',
    combatModifier:v?.attack??-7,skillModifier:v?.skill??-7,
    creatureState:{kind:'pazuzu-venom',stage:'shock',target:token.document.uuid,whisper:message.whisper,...(v?{fx:v,repeat:v.shock}:{})},
    effectNote:'Choque por '+(v?.shock??1)+' rodada(s). '+summary(v)
  },token,message.id,message.whisper);
  const venom=state(actor,'pazuzu-venom');
  const changes=[...venom.changes,...['system.vb','system.v_base','system.iniciativa'].map(key=>({key,mode:1,value:String(((key==='system.iniciativa'?v?.initiative:v?.move)??50)/100),priority:20}))];
  await venom.update({changes});
  return 'Veneno aplicado.';
}

function unblock(){
  return Object.fromEntries(Object.keys(stopped).map(key=>[flag+'.-='+key,null]));
}

async function paralyze(effect,at,stage){
  const actor=effect.parent,seconds=stage.fx?.paralysis??1800;
  const paralysis=CONFIG.statusEffects.find(status=>['paralysis','paralyzed','paralysed'].includes(status.id))?.id;
  await effect.update({
    ...(paralysis?{statuses:[...new Set([...effect.statuses,paralysis])]}:{}),
    [flag+'.creatureState.stage']:'paralyzed',[flag+'.creatureState.nextAt']:at+seconds,
    [flag+'.note']:'Paralisia por '+seconds+' s, limitada à duração restante. '+summary(stage.fx),
    ...Object.fromEntries(['blocksSpells','blocksWeaponAttacks','blocksTraining'].map(key=>[flag+'.'+key,true])),
    [flag+'.blocksMovement']:{tokenUuid:stage.target}
  });
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper:stage.whisper,
    content:'<p>'+esc(actor.name)+' está paralisado por até '+seconds+' s pelo veneno do Pazuzu.</p>'});
}

async function spendHeroism(actor,effect,stage,at,next,count){
  const key=energy(actor,'eh'),value=Number(actor.system[key]?.value),remaining=Math.max(0,value-(stage.fx?.loss??3)*count);
  if(!Number.isFinite(value))throw Error('Confira a EH do alvo do veneno.');
  const total=(stage.ticks??0)+count;
  if(value>remaining)await actor.update({['system.'+key+'.value']:remaining},{reciprocityAffliction:effect.uuid});
  if(!remaining&&stage.fx?.paralyzeAtZero!==false)return paralyze(effect,at,stage);
  await effect.update({[flag+'.creatureState.ticks']:total,
    [flag+'.creatureState.stage']:total>=(stage.fx?.rounds??15)?'lingering':'drain',
    [flag+'.creatureState.nextAt']:next});
}

export async function advancePazuzuVenom(actor,effect,stateData,at){
  const stage=stateData.creatureState;
  if(at<stage.nextAt||at>=stateData.endsAt||stage.stage==='lingering')return;
  if(stage.stage==='paralyzed'){
    const statuses=[...effect.statuses].filter(status=>!['paralysis','paralyzed','paralysed'].includes(status));
    return effect.update({...unblock(),statuses,[flag+'.creatureState.stage']:'lingering',
      [flag+'.note']:summary(stage.fx)});
  }
  if(stage.stage==='shock'){
    await effect.update({[flag+'.creatureState.stage']:'testing'});
    try{
      if(stage.fx?.repeat!==false&&!await resist(actor,stage.fx?.second??5,stage.whisper))return paralyze(effect,at,stage);
    }catch(error){
      await effect.update({[flag+'.creatureState.stage']:'shock'});throw error;
    }
    await effect.update({...unblock(),[flag+'.creatureState.stage']:'drain',
      [flag+'.note']:'Perda de '+(stage.fx?.loss??3)+' EH por até '+(stage.fx?.rounds??15)+' rodada(s). '+summary(stage.fx)});
    const count=Math.min(stage.fx?.rounds??15,Math.floor((at-stage.nextAt)/15)+1);
    return spendHeroism(actor,effect,stage,at,stage.nextAt+15*count,count);
  }
  if(stage.stage==='drain'){
    const count=Math.min((stage.fx?.rounds??15)-(stage.ticks??0),Math.floor((at-stage.nextAt)/15)+1);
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
  const g=c.gripFx;
  if(c.pazuzuMode==='venom'&&c.venomFx){
    const text=await applyVenom(actor,item,target.object,message,applyMarker,c.venomFx);
    return message.update({[requestStatus]:'done',content:'<p>'+esc(target.name)+' · '+text+'</p>'});
  }
  const held=state(actor,'pazuzu-carried'),carrying=state(carrier,'pazuzu-carrying');
  if(c.pazuzuMode==='release'){
    if(!held||timer(held).creatureState.source!==source.uuid)throw Error('Este Pazuzu não está carregando este alvo.');
    await held.delete();
    await message.update({[requestStatus]:'done',content:'<p>Alvo solto na elevação atual. Resolva a queda na mesa.</p>'});
    return;
  }
  const hit=carrier.getFlag(MODULE_ID,'pazuzuClawHit'),kg=weight(actor);
  if(carrying||held)throw Error('Solte o alvo atual antes de erguer outro.');
  if(!g&&(!(kg>0&&kg<150)||hit?.token!==target.uuid||hit.scene!==target.parent.id||clock()-hit.at>15))
    throw Error('O levantamento precisa de um golpe recente das garras com dano à EF ou a 100% da EH, contra um alvo abaixo de 150 kg.');
  const acrobatics=skill(actor,'acrobacias');
  if(!g&&!acrobatics)throw Error('A vítima precisa de Acrobacias na ficha para testar.');
  if(hit)await carrier.unsetFlag(MODULE_ID,'pazuzuClawHit');
  if(acrobatics&&g?.dodge!==false&&await rollSkillRank(acrobatics)>=(g?.dodgeRank??3)){
    await message.update({[requestStatus]:'done',content:'<p>Acrobacias evitou que o Pazuzu erguesse o alvo.</p>'});
    return;
  }
  await applyMarker(actor,item,{reviewedLevel:1,effectName:'Pazuzu · carregado pelas garras',effectCondition:'Até se soltar',
    useKey:'pazuzu-carried',nonmagicalPower:true,creatureState:{kind:'pazuzu-carried',source:source.uuid,target:target.uuid,...(g?{fx:g}:{})},
    effectNote:'A mesa resolve a queda conforme a elevação atual.'
  },target.object,message.id,message.whisper);
  const captured=state(actor,'pazuzu-carried'),penalty=kg>0?(g?.penalty??10)*Math.floor(kg/(g?.step??50)):0;
  await applyMarker(carrier,item,{reviewedLevel:1,effectName:'Pazuzu · carregando '+target.name,effectCondition:'Até soltar o alvo',
    useKey:'pazuzu-carrying',nonmagicalPower:true,creatureState:{kind:'pazuzu-carrying',source:source.uuid,target:target.uuid,effect:captured.uuid},
    effectNote:'VB de voo −'+penalty+' enquanto carrega este peso.'
  },source.object,message.id,message.whisper);
  const mark=state(carrier,'pazuzu-carrying');
  if(penalty)await mark.update({changes:[...mark.changes,{key:'system.vbe',mode:2,value:String(-penalty),priority:20}]});
  const {x,y,elevation}=source._source;
  await target.update({x,y,elevation},{pazuzuCarry:true});
  await message.update({[requestStatus]:'done',content:'<p>'+esc(target.name)+' foi erguido. VB de voo −'+penalty+'.</p>'+
    (g?.escape===false?'':'<button type="button" data-pazuzu-escape>Escapar · '+
      ['','Rotineiro','Fácil','Médio','Difícil','Muito difícil','Absurdo','Impossível'][g?.escapeRank??5]+'</button>'),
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
        const grip=timer(effect).creatureState.fx;
        if(grip?.escape===false)return;
        if(await rollSkillRank(escapeSkill)>=(grip?.escapeRank??5))await effect.delete();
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
