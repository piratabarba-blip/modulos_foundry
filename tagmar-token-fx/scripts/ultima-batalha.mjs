import {MODULE_ID} from './core.mjs';
import {battleInScene} from './battle-grants.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const flag='flags.'+MODULE_ID+'.lastBattle';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const read=actor=>actor?.getFlag(MODULE_ID,'lastBattle');
const ef=actor=>'system.'+(actor.type==='NPC'?'ef_npc':'ef')+'.value';
const eh=actor=>'system.'+(actor.type==='NPC'?'eh_npc':'eh')+'.value';
// O sistema sincroniza a condição derrotado em updateActor. Não duplicar a criação/remoção.
export function lastBattleFloor(actor){
  const state=read(actor);
  return state?.status==='fighting'?(state.fall??-1)+1:0;
}
const markerOf=actor=>actor.effects.find(effect=>timer(effect)?.markerKey==='ultima-batalha'&&!effect.disabled);
export const lastBattleDamage=actor=>read(actor)?.status==='fighting'?read(actor).damage:0;

async function die(actor,state){
  if(state.status!=='fighting')return;
  const current=foundry.utils.getProperty(actor,ef(actor));
  await actor.update({[ef(actor)]:Math.min(-16,current),[eh(actor)]:0,[flag]:{...state,status:'fallen'}});
  const effect=markerOf(actor);
  if(effect)await effect.delete({tagmarLastBattle:true});
}

async function rise(actor,state,applyMarker){
  const item=await fromUuid(state.item);
  if(!item)return;
  const scene=game.scenes.get(state.scene),token=scene?.tokens.get(state.token);
  const combat=scene&&battleInScene(scene);
  const active={...state,status:'fighting',combat:combat?.id??null};
  const previous=markerOf(actor);
  await applyMarker(actor,item,{reviewedLevel:state.level,markerKey:'ultima-batalha',
    effectName:'Última Batalha · retorno',combatModifier:state.column,
    effectCondition:'Até a vitória ou nova derrota',
    effectNote:'O sacerdote cai morto quando a luta termina. Ataques com +'+state.column+' colunas e +'+state.damage+' no dano.'
  },token?.object,state.cast,[]);
  await actor.update({[ef(actor)]:state.ef,[eh(actor)]:state.eh,[flag]:active});
  if(previous&&actor.effects.has(previous.id)&&markerOf(actor)?.id!==previous.id)
    await previous.delete({tagmarLastBattle:true});
}

export async function resolveLastBattle({item,c,source,scene,message,karma,pay,applyMarker}){
  const actor=item.actor,rule=c.lastBattle,old=read(actor);
  if(rule.action==='finish'){
    if(old?.status!=='fighting')throw Error('O sacerdote ainda não voltou pela Última Batalha.');
    await message.update({[status]:'running'});
    await die(actor,old);
    await message.update({[status]:'done',content:'<p>Última Batalha encerrada. O sacerdote caiu morto.</p>'});
    return;
  }
  if(old)throw Error('Já existe uma Última Batalha registrada nesta ficha.');
  if(!karma)throw Error('Informe o Karma do milagre.');
  const wake=rule.wake??-16,fall=rule.fall??-1;
  if(!(foundry.utils.getProperty(actor,ef(actor))>wake))throw Error('Prepare a magia antes que a EF atinja o limite de retorno.');
  const state={status:'waiting',level:c.reviewedLevel,karma:rule.extra===false?0:karma.spent,wake,fall,item:item.uuid,
    scene:scene.id,token:source.id,cast:message.id,eh:rule.eh,ef:rule.ef,column:rule.column,damage:rule.damage};
  await message.update({[status]:'running'});
  await pay(actor,karma,{[flag]:state});
  await applyMarker(actor,item,{reviewedLevel:state.level,markerKey:'ultima-batalha',
    effectName:'Última Batalha · em espera',effectCondition:'Até chegar a '+wake+' de EF',
    effectNote:'Retorno ao chegar a '+wake+' de EF, sem novo gasto de Karma.'
  },source.object,message.id,message.whisper);
  await message.update({[status]:'done',content:'<p>Última Batalha preparada para quando a EF atingir '+wake+' ou menos.</p>'});
}

export function registerLastBattle(enqueue,activeGM,applyMarker){
  Hooks.on('updateActor',(actor,changes,options)=>{
    if(!activeGM()||!Object.hasOwn(foundry.utils.flattenObject(changes),ef(actor))||!read(actor))return;
    void enqueue(async()=>{
      const state=read(actor),value=foundry.utils.getProperty(actor,ef(actor));
      if(state?.status==='waiting'&&value<=(state.wake??-16))await rise(actor,state,applyMarker);
      if(state?.status==='fighting'&&value<=(state.fall??-1))await die(actor,state);
    });
  });
  const finishCombat=combat=>{
    if(!activeGM())return;
    const actors=new Map(combat.combatants.filter(fighter=>fighter.actor).map(fighter=>[fighter.actor.uuid,fighter.actor]));
    void enqueue(async()=>{
      for(const actor of actors.values()){
        const state=read(actor);
        if(state?.status==='fighting'&&state.combat===combat.id)await die(actor,state);
      }
    });
  };
  Hooks.on('deleteCombat',finishCombat);
  Hooks.on('updateCombat',(combat,changes)=>{if(changes.round===0)finishCombat(combat);});
  Hooks.on('deleteActiveEffect',(effect,options)=>{
    if(!activeGM()||options?.tagmarLastBattle||timer(effect)?.markerKey!=='ultima-batalha')return;
    const actor=effect.parent;
    void enqueue(async()=>{
      if(markerOf(actor))return;
      const state=read(actor);
      if(state?.status==='waiting')await actor.unsetFlag(MODULE_ID,'lastBattle');
      if(state?.status==='fighting')await die(actor,state);
    });
  });
}
