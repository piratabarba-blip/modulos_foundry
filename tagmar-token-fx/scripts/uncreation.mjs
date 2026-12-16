import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {battleInScene} from './battle-grants.mjs';
import {dismissSummon,summonState} from './summoning.mjs';

const creationNames=new Set(['criação','conjuração natural','fera de luz']);
const sourceName=item=>item?.name?.trim().normalize('NFC').toLocaleLowerCase('pt-BR');

export async function validateUncreation(token,limit,fx){
  if(!token?.actor)throw Error('Marque uma criatura criada por magia.');
  const state=summonState(token.document);
  const base=state&&game.actors.get(state.actorId),baseState=summonState(base);
  if(fx){
    if(fx.roll&&!Number.isFinite(Number(token.actor.system.rm)))throw Error('Confira a RM da criatura.');
    // Sem o vínculo completo, a mesa resolve o desaparecimento e a ficha fica intacta.
    return baseState?.id&&baseState.id===state.id&&baseState.actorId===base.id&&token.document.actorId===base.id&&
      baseState.tokenId===token.id&&baseState.sceneId===token.document.parent.id?base:null;
  }
  if(!baseState||baseState.id!==state.id||token.document.actorId!==base.id||baseState.actorId!==base.id)
    throw Error('A criação está sem vínculo no FX. Se apropriado, resolva na mesa.');
  const source=baseState.source?await fromUuid(baseState.source):null;
  if(source?.type!=='Magia'||!creationNames.has(sourceName(source)))
    throw Error('Desfazer exige uma criação de vida. Enviados, demônios e elementais invocados são imunes.');
  if(!Number.isInteger(baseState.summonTier)||baseState.summonTier<1)throw Error('Confira na mesa o nível do feitiço que criou a criatura.');
  if(baseState.summonTier>limit)throw Error('Este efeito só desfaz criações de até nível '+limit+'.');
  if(!Number.isFinite(Number(token.actor.system.rm)))throw Error('Confira a RM da criatura.');
  return base;
}

export async function resolveUncreation({token,base,item,level,force,message,scene,applyMarker,fx}){
  const target=token.actor;
  const result=fx?.roll===false?{success:false}:await spellResistance(target,fx?.force||force,'Magía',{whisper:message.whisper,card:message});
  if(typeof result?.success!=='boolean')throw Error('O sistema não retornou o resultado da RM.');
  if(!result.success){
    const outcome=fx?.roll===false?'sem teste de RM. ':'não resistiu. ';
    if(!base)return outcome+'A mesa resolve o desaparecimento. Ficha e token preservados.';
    await dismissSummon(base,'criação desfeita',message.whisper);
    return outcome+'A criação foi desfeita.';
  }
  const rounds=fx?.rounds??1;
  if(rounds)await applyMarker(target,item,{reviewedLevel:level,effectName:'Desfazer · paralisia',duration:rounds,unit:'rounds',
    conditionStatus:'paralysis',globalMovementBlock:fx?.movement??true,blocksSpells:fx?.magic??true,blocksWeaponAttacks:fx?.attacks??true,blocksPhysicalSkills:fx?.skills??true},
    token,message.id,message.whisper);
  const combat=battleInScene(scene);
  if(fx?.disobey!==false)await applyMarker(target,item,{reviewedLevel:level,effectName:'Desfazer · desobediência',effectCondition:'Até o fim do combate',
    uncreationCombatId:combat?.id,effectNote:'A criatura deixa de obedecer ao criador. O mestre conduz suas ações'+(combat?'.':' e encerra o efeito quando o combate terminar.'),
    useKey:'desfazer:desobediência'},token,message.id,message.whisper);
  return 'passou na RM.'+(rounds?' Paralisia por '+rounds+' rodada(s).':'')+(fx?.disobey!==false?' Não obedece ao criador até o fim do combate.':'');
}

export function registerUncreation(enqueue,primary){
  const finish=combat=>{
    if(primary()?.id!==game.user.id)return;
    const actors=new Map([...(combat.scene?.tokens??[])].filter(token=>token.actor).map(token=>[token.actor.uuid,token.actor]));
    enqueue(async()=>{
      for(const actor of actors.values())for(const effect of actor.effects){
        const timer=effect.getFlag(MODULE_ID,'spellTimer');
        if(!effect.disabled&&timer?.uncreationCombatId===combat.id)
          await effect.update({disabled:true,[`flags.${MODULE_ID}.spellTimer.expired`]:true});
      }
    });
  };
  Hooks.on('deleteCombat',finish);
  Hooks.on('updateCombat',(combat,change)=>{if(Object.hasOwn(change,'round')&&!combat.started)finish(combat);});
}
