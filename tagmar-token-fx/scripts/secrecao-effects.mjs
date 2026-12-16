import {MODULE_ID} from './core.mjs';
import {penaltyTotal} from './resistance-penalties.mjs';

const passedColors=new Set(['laranja','vermelho','azul','roxo','cinza']);
const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');

export async function acrobaticsInSlipperyArea(actor,whisper,rank='medio'){
  const difficulty=({facil:'Fácil',medio:'Médio',dificil:'Difícil'})[rank]??'Médio';
  const skill=actor.items.find(item=>item.type==='Habilidade'&&normalize(item.name)==='acrobacias');
  const bonus=(Number(actor.system.bonus_habil)||0)-penaltyTotal(actor,'skill');
  const total=skill?.system.nivel>0?Math.max(-7,Math.trunc((Number(skill.system.total)||0)+bonus)):-7;
  const columns=total<=20?[total]:Array.from({length:Math.ceil(total/20)},(_,index)=>Math.min(20,total-20*index));
  let success=false;
  const rolls=await Promise.all(columns.map(async column=>{
    const roll=await new Roll('1d20').evaluate();
    const color=game.tagmar.tabela_resol.find(row=>row[0]===column)?.[roll.total];
    if(!color)throw Error('Confira a coluna de Acrobacias de '+actor.name+'.');
    success||=(rank==='facil'&&color==='amarelo')||(passedColors.has(color)&&(rank!=='dificil'||color!=='laranja'));
    return roll;
  }));
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper,rolls,
    content:'<p>Secreção · Acrobacias ('+difficulty+') · '+(success?'Passou':'Falhou')+'.</p>'});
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
      duration:1,unit:'rounds',combatModifier:field.editedWeather?-field.penalty:-4,defenseAdjustment:field.editedWeather?-field.defAdjust:-4,
      ...(field.editedWeather&&field.applyVB?{wolfSpeed:-field.moveLoss}:{}),
      effectNote:field.editedWeather?field.note:'−4 em ataque e defesa. Aplique −1 no cálculo de movimentação de combate enquanto estiver na área.'
    },token,field.id,whisper,{clock:field.clock,endsAt:field.endsAt});
  }
  if(!crossing||field.slipCheck===false)return;
  if(await acrobaticsInSlipperyArea(actor,whisper,field.slipRank))return;
  const down=field.slipDown!==false,block=field.slipAction!==false;
  if(!down&&!block)return;
  await applyMarker(actor,source,{
    effectName:down?'Secreção · queda':'Secreção · perda de ação',reviewedLevel:field.level,markerKey:'secrecao-queda-'+field.id,
    duration:field.slipTime??1,unit:'rounds',...(down?{conditionStatus:'prone'}:{}),blocksSpells:block,blocksWeaponAttacks:block,
    blocksTraining:block,blocksMovement:block,effectNote:field.editedWeather?[(down?'Caído.':''),(block?'Perde a ação.':''),field.note].filter(Boolean).join(' '):'Perde sua ação nesta rodada. Teste Acrobacias (Médio) ao tentar se levantar ou rastejar na área.'
  },token,field.id,whisper);
}
