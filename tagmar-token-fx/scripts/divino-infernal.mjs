import {managedAffinity} from './damage-affinities.mjs';
import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {findPlandisMiracle} from './repertorios-criaturas.mjs';

const esc=text=>foundry.utils.escapeHTML(String(text));
const targetShape='770:351d7ab7214efa92';
const canon=value=>String(value??'').trim().normalize('NFC').toLowerCase();

function hasProfile(actor,name){
  return Boolean(actor?.type==='NPC'&&actor.items.some(item=>item.type==='Magia'&&canon(item.name)===name&&
    !item.getFlag(MODULE_ID,'customSpellRule')&&spellFingerprint(item.system.efeito?.trim()||item.system.descricao)===targetShape));
}
const future=i=>fxEnabled()?i?.getFlag(MODULE_ID,'dimensionSettings')?.[1]:undefined;
const powers=actor=>fxEnabled()&&actor?.items?.find(i=>i.type==='Magia'&&
  canon(i.name)==='planindea efeitos especiais'&&spellFingerprint(i.system.efeito?.trim()||i.system.descricao)===targetShape&&future(i)?.eggYear!=null);
export const isPlanindea=actor=>hasProfile(actor,'planindea efeitos especiais')||Boolean(powers(actor));
export const isDemonTypeOne=actor=>hasProfile(actor,'demônio tipo i efeitos especiais');

export function planindeaImmunity(actor,item,c,augments,isOrdinaryWeapon){
  if(!isPlanindea(actor))return false;
  if(item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return false;
  const s=future(powers(actor)||undefined);
  return s?.eggMagic!==false&&item.type==='Magia'&&!c.nonmagicalPower||!managedAffinity(actor,'magicWeapon')&&s?.eggItems!==false&&item.type==='Combate'&&!isOrdinaryWeapon(item,augments);
}

export async function resolvePlanindea({item,c,target,record,sender,message,consume,applyMarker}){
  if(!sender.isGM)throw Error('A mestragem conduz os poderes da Planindea.');
  const actor=item.actor,mode=c.planindea,s=future(item),subject=record?.subject?.trim()||(mode==='milagre'?s?.eggDefault?.trim():'');
  let result;
  if(mode==='milagre'){
    const match=subject?.match(/^(.+?)\s*@\s*(\d+)$/u);
    if(!match||Number(match[2])<1||Number(match[2])>(s?100:40))throw Error('Use “Nome da magia@nível”.');
    const level=Number(match[2]),spell=await findPlandisMiracle(match[1],s?item:undefined);
    if(!spell)throw Error('O milagre não foi encontrado nas listas de Plandis ou nas básicas de sacerdote.');
    const prior=actor.items.find(entry=>entry.getFlag(MODULE_ID,'planindeaMiracle')===spell.uuid&&(!s||Number(entry.system.nivel)===level));
    if(prior){if(!s)await prior.update({'system.nivel':level});}
    else{
      const data=spell.toObject();
      for(const field of ['_id','folder','_stats','ownership','sort'])delete data[field];
      data.system.nivel=level;
      data.flags={...data.flags,[MODULE_ID]:{...data.flags?.[MODULE_ID],planindeaMiracle:spell.uuid}};
      await actor.createEmbeddedDocuments('Item',[data]);
    }
    result=spell.name+' '+level+' disponível na ficha da Planindea.';
  }else if(mode==='ovo'){
    if(!consume&&s?.eggYear!==false)throw Error('Registro anual indisponível.');
    if(consume)await consume();
    result='Ovo de Planindea materializado. Local determinado pela mesa: '+subject+'.';
  }else{
    if(!target?.actor)throw Error('Marque quem recebe a visão.');
    await applyMarker(target.actor,item,{...c,markerKey:message.id,effectName:'Planindea · Visão do futuro',
      effectCondition:s?(s.permanent?s.eggSpan||'A critério da mesa':null):'Evolução a critério da mesa',effectNote:(s?.eggText??'A visão pode causar distúrbios gradativos.')+' '+subject},
      target.object,message.id,message.whisper);
    result='Visão revelada a '+target.name+'. A mestragem conduz a profecia e a evolução da maldição.';
  }
  await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>'+esc(result)+'</p>'});
}

export async function resolveDemonFear({item,c,source,scene,targetIds,message,applyMarker}){
  const origin=source.object.center, grid=scene.grid.distance/scene.grid.size;
  let affected=0;
  const effectName='Demônio Tipo I · Pavor',fx=c.beastFx;
  for(const token of scene.tokens){
    const actor=token.actor;
    if(token.id===source.id||!token.object||!['NPC','Personagem'].includes(actor?.type))continue;
    const pool=actor.type==='NPC'?actor.system.eh_npc:actor.system.eh;
    const center=token.object.center;
    if(fx&&!fx.area){
      if(!targetIds.includes(token.id))continue;
    }else{
      const radius=fx?fx.range:10;
      if(!fx&&Number(pool?.value)!==0)continue;
      if(radius!=null&&Math.hypot((center.x-origin.x)*grid,(center.y-origin.y)*grid,token.elevation-source.elevation)>radius)continue;
    }
    const existing=actor.effects.some(effect=>!effect.disabled&&effect.origin===item.uuid&&effect.name===effectName);
    if(existing)continue;
    const rm=fx?.rm===false?{success:false}:await actor._rollResistencia(fx?.force??3,'Magía',{whisper:message.whisper});
    if(typeof rm?.success!=='boolean')throw Error('Confira a RM contra o pavor do Demônio Tipo I.');
    if(rm.success)continue;
    await applyMarker(actor,item,{...c,effectName,effectCondition:fx?.timed?null:'Enquanto durar a fuga',markerKey:message.id,
      ...(fx?.fear?{conditionStatus:'fear'}:{}),
      effectNote:fx?c.effectNote:'Falhou na RM contra FA 3. A mestragem conduz a fuga e encerra o marcador quando apropriado.'},
      token.object,message.id,message.whisper);
    affected++;
  }
  await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>Pavor · '+affected+' alvo(s) afetado(s).</p>'});
}

