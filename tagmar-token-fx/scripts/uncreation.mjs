import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {battleInScene} from './battle-grants.mjs';
import {dismissSummon,summonState} from './summoning.mjs';

const creationNames=new Set(['criação','conjuração natural','fera de luz']);
const sourceName=item=>item?.name?.trim().normalize('NFC').toLocaleLowerCase('pt-BR');

export async function validateUncreation(token,limit){
  if(!token?.actor)throw Error('Marque uma criatura criada por magia.');
  const state=summonState(token.document);
  const base=state&&game.actors.get(state.actorId),baseState=summonState(base);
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

export async function resolveUncreation({token,base,item,level,force,message,scene,applyMarker}){
  const target=token.actor;
  const result=await spellResistance(target,force,'Magía',{whisper:message.whisper,card:message});
  if(typeof result?.success!=='boolean')throw Error('O sistema não retornou o resultado da RM.');
  if(!result.success){
    await dismissSummon(base,'criação desfeita',message.whisper);
    return 'falhou na RM. A criação foi desfeita.';
  }
  await applyMarker(target,item,{reviewedLevel:level,effectName:'Desfazer · paralisia',duration:1,unit:'rounds',
    conditionStatus:'paralysis',globalMovementBlock:true,blocksSpells:true,blocksWeaponAttacks:true,blocksPhysicalSkills:true},
    token,message.id,message.whisper);
  const combat=battleInScene(scene);
  await applyMarker(target,item,{reviewedLevel:level,effectName:'Desfazer · desobediência',effectCondition:'Até o fim do combate',
    uncreationCombatId:combat?.id,effectNote:'A criatura deixa de obedecer ao criador. O mestre conduz suas ações'+(combat?'.':' e encerra o efeito quando o combate terminar.'),
    useKey:'desfazer:desobediência'},token,message.id,message.whisper);
  return 'passou na RM. Fica paralisada por uma rodada e deixa de obedecer ao criador até o fim do combate.';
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
