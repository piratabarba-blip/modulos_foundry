import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {center} from './resistance-areas.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const poolPath='flags.'+MODULE_ID+'.spellTimer.infernalSphere';
const record='esfera-infernal';
const esc=value=>foundry.utils.escapeHTML(String(value));
const deadStatus=()=>CONFIG.specialStatusEffects?.DEFEATED??'dead';
const effectStore=effect=>effect?.getFlag(MODULE_ID,'spellTimer')?.infernalSphere;
export const infernalEffect=actor=>actor?.effects.find(effect=>
  !effect.disabled&&!effect.isSuppressed&&!effect.getFlag(MODULE_ID,'spellTimer')?.expired&&effectStore(effect));
export const infernalCharge=actor=>effectStore(infernalEffect(actor))?.charge??0;

export function canChargeInfernal(item,config){
  if(!item.actor||item.type==='Magia'&&config.infernalSphere||config.healing||config.objectDamage||config.nonmagicalPower||
    item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return false;
  const sphere=effectStore(infernalEffect(item.actor));
  if(!sphere||sphere.charge>=sphere.max)return false;
  if(item.type==='Combate')return item.system.tipo&&item.system.tipo!=='MAG';
  return item.type==='Magia'&&Number.isInteger(config.reviewedLevel??config.fireballLevel)&&
    (config.reviewedLevel??config.fireballLevel)<=sphere.level;
}

export async function chargeInfernal({source,target,message,sphereId}){
  const actor=target?.actor,caster=source?.actor;
  const effect=infernalEffect(caster),state=effectStore(effect);
  if(!state||sphereId&&effect.id!==sphereId||state.charge>=state.max||!actor||actor.uuid===caster.uuid||actor.statuses.has(deadStatus()))return 0;
  const ef=actor.type==='NPC'?'ef_npc':'ef',before=actor.system[ef]?.value;
  if(!Number.isFinite(before)||before<=-16||!Number.isFinite(actor.system.rm)||typeof actor._rollResistencia!=='function')return 0;
  const outcome=await spellResistance(actor,state.force,'Magía',{whisper:message.whisper,card:message});
  if(typeof outcome?.success!=='boolean')throw Error('O sistema não retornou a RM contra a Esfera Infernal.');
  if(outcome.success)return 0;
  const debit=Math.min(state.chargeStep??3,state.max-state.charge);
  await actor.update({['system.'+ef+'.value']:before-debit});
  if(before-debit<=-16&&!actor.statuses.has(deadStatus()))await actor.toggleStatusEffect(deadStatus(),{active:true});
  const charge=state.charge+debit;
  await effect.update({[poolPath]:{...state,charge},['flags.'+MODULE_ID+'.spellTimer.note']:
    'Carga acumulada: '+charge+' de '+state.max+'.'});
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:caster}),whisper:message.whisper,
    content:'<p>Esfera Infernal drenou '+debit+' EF de '+esc(target.name)+'. Carga: '+charge+' de '+state.max+'.</p>'});
  return debit;
}

export async function resolveInfernalSphere({item,c,scene,source,ids,request,sender,message,karma,pay,applyMarker,attackResult}){
  const mode=c.infernalSphere,level=c.reviewedLevel;
  if(mode.kind==='create'){
    if(!karma)throw Error('Informe o Karma para criar a esfera.');
    if(infernalEffect(item.actor))throw Error('Já existe uma Esfera Infernal. Lance ou encerre a esfera anterior.');
    const force=Math.max(1,Number(item.system.nivel)+(Number(item.actor.system.atributos?.AUR)||0)+
      (Number(item.system.total?.valorKarma)||0));
    await message.update({[status]:'running'});
    await pay(item.actor,karma);
    await applyMarker(item.actor,item,{...c,effectName:'Esfera Infernal',useKey:record,
      effectCondition:'Até Fim da Esfera Infernal',effectNote:'Carga acumulada: 0 de '+mode.max+'.'},source.object,message.id,message.whisper);
    const marker=item.actor.effects.find(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.useKey===record);
    if(!marker)throw Error('A esfera foi evocada, mas não apareceu na ficha.');
    await marker.update({[poolPath]:{...mode,level,max:mode.max,charge:0,force}});
    await message.update({[status]:'done',content:'<p>Esfera Infernal criada. FA para drenagem: '+force+'. Carga máxima: '+mode.max+'.</p>'});
    return;
  }
  const effect=infernalEffect(item.actor),state=effectStore(effect);
  if(!state||state.level!==level)throw Error('Abra o nível da Esfera Infernal registrada na ficha.');
  if(mode.kind==='track'){
    const target=scene.tokens.get(ids[0]);
    if(!sender.isGM||!target?.object||target.actor?.uuid===item.actor.uuid)throw Error('A mestragem marca a vítima de um acerto confirmado.');
    await message.update({[status]:'running'});
    const charged=await chargeInfernal({source,target,message});
    await message.update({[status]:'done',content:'<p>Esfera Infernal · '+charged+' EF drenadas.</p>'});
    return;
  }
  const radius=state.charge*(state.chargeRadius??1),range=state.charge*(state.chargeRange??1);
  const amount=state.charge*(state.chargeDamage??1),column=state.charge*(state.chargeColumn??1);
  if(!(amount>0))throw Error('A esfera ainda não acumulou EF.');
  const origin=request.origin,scale=scene.grid.size/scene.grid.distance,sourceCenter=center(source);
  if(Math.hypot(origin.x-sourceCenter.x,origin.y-sourceCenter.y)>range*scale+0.001)
    throw Error('A esfera pode ser lançada a até '+range+' m.');
  const inArea=scene.tokens.filter(token=>token?.actor&&token.object&&
    ['NPC','Personagem'].includes(token.actor.type)&&!token.actor.statuses.has(deadStatus())&&
    Math.hypot(center(token).x-origin.x,center(token).y-origin.y)<=radius*scale+0.001);
  const targets=[...new Map(inArea.map(token=>[token.actor.uuid,token])).values()];
  const roll=await new Roll('1d20').evaluate();
  const hit=attackResult(game.tagmar.tabela_resol,column,roll.total,amount);
  const damages=hit.color!=='verde'&&(hit.critical||hit.percent>=25)?amount:0;
  await message.update({[status]:'running'});
  await effect.delete();
  const details=[];
  for(const target of targets){
    if(damages)await target.actor._aplicarDano({valor:damages,isCura:false,curaTipo:null,isCritico:false},target.object);
    if(!target.hidden||sender.isGM)details.push(esc(target.name)+': '+damages);
  }
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:item.actor}),whisper:message.whisper,
    flavor:'<p>Esfera Infernal · coluna '+column+' · raio '+radius+' m.</p><p>'+(details.join(' · ')||'Nenhum alvo na área.')+'</p>'});
  await message.update({[status]:'done',content:'<p>Esfera Infernal consumida no lançamento. Dano fixo em caso de acerto: '+amount+'.</p>'});
  return radius;
}

