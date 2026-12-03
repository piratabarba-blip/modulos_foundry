import {MODULE_ID} from './core.mjs';

const interval=8*3600;
const flag='flags.'+MODULE_ID+'.spellTimer';
const escape=value=>foundry.utils.escapeHTML(String(value));

export function hydraVenomForce(heads){
  if(!Number.isSafeInteger(heads)||heads<1||heads>10)throw Error('Informe de 1 a 10 cabeças ativas.');
  return 8+2*Math.max(0,heads-5);
}

export async function resolveHydraVenom({item,target,heads,message,applyMarker}){
  if(!target?.actor||!['Personagem','NPC'].includes(target.actor.type))throw Error('Marque uma vítima exposta ao veneno.');
  const actor=target.actor,force=hydraVenomForce(heads);
  const path='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[path]:'running'});
  try{
    const result=await actor._rollResistencia(force,'Física',{whisper:message.whisper});
    if(typeof result?.success!=='boolean')throw Error('O teste inicial de RF não retornou resultado.');
    const current=actor.effects.find(effect=>!effect.disabled&&!effect.isSuppressed&&effect.getFlag(MODULE_ID,'spellTimer')?.affliction?.hydraVenom);
    if(!current||!result.success)await applyMarker(actor,item,{
      effectName:'Veneno da Hidra · '+(result.success?'tontura':'envenenamento'),reviewedLevel:1,useKey:'veneno-hidra',
      duration:result.success?1:7,unit:'days',nonmagicalPower:true,
      combatModifier:result.success?-3:-6,influenceSkill:{value:result.success?-3:-6,attributes:['FOR','FIS','AGI']},
      ...(result.success?{}:{conditionStatus:'poisoned',affliction:{hydraVenom:true,interval,force:16,
        failures:current?.getFlag(MODULE_ID,'spellTimer').affliction.failures??0,whisper:[...message.whisper]}}),
      effectNote:result.success?'−3 nas atividades físicas durante um dia.':'−6 nas atividades físicas por uma semana. Sem recuperação por descanso. Remova o efeito após concluir a cura.'
    },target,message.id,message.whisper);
    if(!result.success)await applyMarker(actor,item,{
      effectName:'Veneno da Hidra · paralisia',reviewedLevel:1,useKey:'veneno-hidra-paralisia',duration:1,unit:'rounds',
      conditionStatus:'paralysis',blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,blocksMovement:true,
      nonmagicalPower:true
    },target,message.id,message.whisper);
    await message.update({[path]:'done',content:'<p>'+escape(target.name)+' '+(result.success?'passou':'falhou')+
      ' na RF contra FA '+force+' do Veneno da Hidra.</p>'});
  }catch(error){
    await message.update({[path]:'interrupted'});throw error;
  }
}

export async function advanceHydraVenom(actor,effect,state,now){
  const venom=state.affliction;
  if(actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))return;
  let {nextAt,force,failures}=venom;
  while(Number.isFinite(nextAt)&&nextAt<=now&&nextAt<=state.endsAt){
    const result=await actor._rollResistencia(force,'Física',{whisper:venom.whisper});
    if(typeof result?.success!=='boolean')throw Error('A RF da Hidra não retornou resultado.');
    failures+=result.success?0:1;
    force+=1;
    nextAt+=interval;
    await effect.update({[flag+'.affliction.nextAt']:nextAt,[flag+'.affliction.force']:force,[flag+'.affliction.failures']:failures});
    if(failures>=3){
      await actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
      await effect.update({disabled:true,[flag+'.expired']:true});
      await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper:venom.whisper,
        content:'<p>'+escape(actor.name)+' morreu após três falhas de RF contra o Veneno da Hidra.</p>'});
      return;
    }
  }
}

export function hydraHeadCount(actor){
  const recorded=actor?.getFlag(MODULE_ID,'hydraHeads');
  const original=Number(actor?.name.match(/\bhidra\s*\(?(\d+)\s+cabeças\b/iu)?.[1]);
  return Number.isSafeInteger(recorded)?recorded:Number.isSafeInteger(original)?original:5;
}

export function hasHydraArmor(actor){
  if(actor?.type!=='NPC')return false;
  const heads=hydraHeadCount(actor);
  return heads>=9&&heads<=10&&actor.items.some(item=>item.type==='Magia'&&
    /^resistência \(pe - hidra\)$/iu.test(item.name.trim()));
}

export function reduceHydraDamage(actor,damage){
  return damage>0&&hasHydraArmor(actor)?Math.ceil(damage*0.75):damage;
}

export async function setHydraHeads(item,heads,message){
  hydraVenomForce(heads);
  await item.actor.setFlag(MODULE_ID,'hydraHeads',heads);
  await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',
    content:'<p>Hidra com '+heads+' cabeças. '+(heads>=9?'Redução de 25% no dano dos ataques.':'As escamas ainda não reduzem o dano dos ataques.')+'</p>'});
}

