import {MODULE_ID} from './core.mjs';
import {penaltyTotal} from './resistance-penalties.mjs';

const passedColors=new Set(['laranja','vermelho','azul','roxo','cinza']);
const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');

export async function acrobaticsInSlipperyArea(actor,whisper){
  const skill=actor.items.find(item=>item.type==='Habilidade'&&normalize(item.name)==='acrobacias');
  const bonus=(Number(actor.system.bonus_habil)||0)-penaltyTotal(actor,'skill');
  const total=skill?.system.nivel>0?Math.max(-7,Math.trunc((Number(skill.system.total)||0)+bonus)):-7;
  const columns=total<=20?[total]:Array.from({length:Math.ceil(total/20)},(_,index)=>Math.min(20,total-20*index));
  let success=false;
  const rolls=await Promise.all(columns.map(async column=>{
    const roll=await new Roll('1d20').evaluate();
    const color=game.tagmar.tabela_resol.find(row=>row[0]===column)?.[roll.total];
    if(!color)throw Error('Confira a coluna de Acrobacias de '+actor.name+'.');
    success||=passedColors.has(color);
    return roll;
  }));
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper,rolls,
    content:'<p>Secreção · Acrobacias (Médio) · '+(success?'Passou':'Falhou')+'.</p>'});
  return success;
}

export async function removeSlipperyPenalty(actor,field){
  const key='secrecao-terreno-'+field.id;
  const effects=actor?.effects.filter(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.useKey===key)??[];
  if(effects.length)await actor.deleteEmbeddedDocuments('ActiveEffect',effects.map(effect=>effect.id));
}

export async function applySlipperyPenalty({actor,token,source,field,crossing,applyMarker,whisper}){
  if(!actor.effects.some(effect=>!effect.disabled&&effect.getFlag(MODULE_ID,'spellTimer')?.useKey==='secrecao-terreno-'+field.id)){
    await applyMarker(actor,source,{
      effectName:'Secreção · piso escorregadio',reviewedLevel:field.level,useKey:'secrecao-terreno-'+field.id,
      duration:1,unit:'rounds',combatModifier:-4,defenseAdjustment:-4,
      effectNote:'−4 em ataque e defesa. Aplique −1 no cálculo de movimentação de combate enquanto estiver na área.'
    },token,field.id,whisper,{clock:field.clock,endsAt:field.endsAt});
  }
  if(!crossing)return;
  if(await acrobaticsInSlipperyArea(actor,whisper))return;
  await applyMarker(actor,source,{
    effectName:'Secreção · queda',reviewedLevel:field.level,markerKey:'secrecao-queda-'+field.id,
    duration:1,unit:'rounds',conditionStatus:'prone',blocksSpells:true,blocksWeaponAttacks:true,
    blocksTraining:true,blocksMovement:true,effectNote:'Perde sua ação nesta rodada. Teste Acrobacias (Médio) ao tentar se levantar ou rastejar na área.'
  },token,field.id,whisper);
}
