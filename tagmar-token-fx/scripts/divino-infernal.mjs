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
export const isPlanindea=actor=>hasProfile(actor,'planindea efeitos especiais');
export const isDemonTypeOne=actor=>hasProfile(actor,'demônio tipo i efeitos especiais');

export function planindeaImmunity(actor,item,c,augments,isOrdinaryWeapon){
  if(!isPlanindea(actor))return false;
  if(item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return false;
  return item.type==='Magia'&&!c.nonmagicalPower||item.type==='Combate'&&!isOrdinaryWeapon(item,augments);
}

export async function resolvePlanindea({item,c,target,record,sender,message,consume,applyMarker}){
  if(!sender.isGM)throw Error('A mestragem conduz os poderes da Planindea.');
  const actor=item.actor,mode=c.planindea,subject=record?.subject;
  let result;
  if(mode==='milagre'){
    const match=subject?.match(/^(.+?)\s*@\s*(\d+)$/u);
    if(!match||Number(match[2])<1||Number(match[2])>40)throw Error('Use “Nome da magia@nível”.');
    const level=Number(match[2]),spell=await findPlandisMiracle(match[1]);
    if(!spell)throw Error('O milagre não foi encontrado nas listas de Plandis ou nas básicas de sacerdote.');
    const prior=actor.items.find(entry=>entry.getFlag(MODULE_ID,'planindeaMiracle')===spell.uuid);
    if(prior)await prior.update({'system.nivel':level});
    else{
      const data=spell.toObject();
      for(const field of ['_id','folder','_stats','ownership','sort'])delete data[field];
      data.system.nivel=level;
      data.flags={...data.flags,[MODULE_ID]:{...data.flags?.[MODULE_ID],planindeaMiracle:spell.uuid}};
      await actor.createEmbeddedDocuments('Item',[data]);
    }
    result=spell.name+' '+level+' disponível na ficha da Planindea.';
  }else if(mode==='ovo'){
    if(!consume)throw Error('Registro anual indisponível.');
    await consume();
    result='Ovo de Planindea materializado. Local determinado pela mesa: '+subject+'.';
  }else{
    if(!target?.actor)throw Error('Marque quem recebe a visão.');
    await applyMarker(target.actor,item,{...c,markerKey:message.id,effectName:'Planindea · Visão do futuro',
      effectCondition:'Evolução a critério da mesa',effectNote:'A visão pode causar distúrbios gradativos. '+subject},
      target.object,message.id,message.whisper);
    result='Visão revelada a '+target.name+'. A mestragem conduz a profecia e a evolução da maldição.';
  }
  await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>'+esc(result)+'</p>'});
}

export async function resolveDemonFear({item,c,source,scene,message,applyMarker}){
  const origin=source.object.center, grid=scene.grid.distance/scene.grid.size;
  let affected=0;
  const effectName='Demônio Tipo I · Pavor';
  for(const token of scene.tokens){
    const actor=token.actor;
    if(token.id===source.id||!token.object||!['NPC','Personagem'].includes(actor?.type))continue;
    const pool=actor.type==='NPC'?actor.system.eh_npc:actor.system.eh;
    const center=token.object.center;
    if(Number(pool?.value)!==0||Math.hypot((center.x-origin.x)*grid,(center.y-origin.y)*grid,token.elevation-source.elevation)>10)continue;
    const existing=actor.effects.some(effect=>!effect.disabled&&effect.origin===item.uuid&&effect.name===effectName);
    if(existing)continue;
    const rm=await actor._rollResistencia(3,'Magía',{whisper:message.whisper});
    if(typeof rm?.success!=='boolean')throw Error('Confira a RM contra o pavor do Demônio Tipo I.');
    if(rm.success)continue;
    await applyMarker(actor,item,{...c,effectName,effectCondition:'Enquanto durar a fuga',markerKey:message.id,
      effectNote:'Falhou na RM contra FA 3. A mestragem conduz a fuga e encerra o marcador quando apropriado.'},
      token.object,message.id,message.whisper);
    affected++;
  }
  await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>Pavor · '+affected+' alvo(s) falharam na RM.</p>'});
}

