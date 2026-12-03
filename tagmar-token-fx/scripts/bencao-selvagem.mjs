import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {animalTrainingTargets} from './animal-bonds.mjs';

const path='flags.'+MODULE_ID+'.spellTimer';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const isAnimal=actor=>['AD','AG','AO'].includes(actor?.flags?.tagmarSync?.categoryCode);
const escape=value=>foundry.utils.escapeHTML(String(value));

function activeTimer(effect){
  const state=timer(effect);
  if(!state||effect.disabled||effect.isSuppressed||state.expired)return null;
  if(!Number.isFinite(state.endsAt))return state;
  const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  return now===null||now<state.endsAt?state:null;
}

function actorsInWorld(){
  const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const scene of game.scenes)for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
  return actors;
}

export function checkWildBlessing(source,tokens){
  const ids=new Set(tokens.map(token=>token.actor?.uuid));
  if(!tokens.length||tokens.length>5||ids.size!==tokens.length||
    tokens.some(token=>!['Personagem','NPC'].includes(token.actor?.type)))
    throw Error('Marque de um a cinco alvos com fichas distintas.');
  const companions=tokens.some(({actor})=>isAnimal(actor))?new Set(animalTrainingTargets(source).map(actor=>actor.uuid)):new Set();
  if(tokens.some(({actor})=>isAnimal(actor)&&!companions.has(actor.uuid)))
    throw Error('Só companheiros animais do evocador podem receber a bênção.');
  if(tokens.some(({actor})=>actor.effects.some(effect=>activeTimer(effect)?.wildWard)))
    throw Error('Um dos alvos já está sob Bênção Selvagem.');
  if(ids.has(source.uuid)&&!tokens.some(({actor})=>actor.uuid!==source.uuid&&actor.effects.some(effect=>{
    const bond=activeTimer(effect)?.animalBond;
    return bond?.family==='elo-animal'&&bond.owner===source.uuid;
  })))throw Error('Para incluir o evocador, abençoe também um companheiro com Elo Animal.');
}

function hasParticipant(combat,participants){
  return combat.combatants.some(entry=>participants.includes(entry.actor?.uuid));
}

export async function applyWildBlessing(item,c,tokens,scene,request,applyMarker){
  const actors=tokens.map(token=>token.actor.uuid);
  const participants=[...new Set([item.actor.uuid,...actors])];
  const combat=game.combats.find(fight=>fight.started&&fight.scene?.id===scene.id&&hasParticipant(fight,participants));
  const ward={id:request.id,attack:c.wildBlessing.attack,technique:c.wildBlessing.technique};
  for(const token of tokens){
    await applyMarker(token.actor,item,{...c,markerKey:'ward-'+request.id},token,request.id,request.whisper,{wildWard:ward});
  }
  const tracking={id:request.id,combatId:combat?.id??null,sceneId:scene.id,participants,
    ...c.wildBlessing};
  await applyMarker(item.actor,item,{...c,markerKey:'track-'+request.id,nonmagicalPower:true,effectName:item.name+' · acompanhamento',
    effectNote:'Ao fim da cena, aplique a exaustão do evocador.'},null,request.id,request.whisper,{wildBlessing:tracking});
  return '<p>Protegidos: '+tokens.map(token=>escape(token.name)).join(', ')+'.</p>'+
    '<button type="button" data-finish-wild-blessing>Encerrar cena de combate</button>';
}

export function wildWardPenalty(attacker,target,{technique=false}={}){
  if(!isAnimal(attacker)||!target||target.uuid===attacker.uuid)return 0;
  return Array.from(target.effects).reduce((maximum,effect)=>{
    const ward=activeTimer(effect)?.wildWard;
    return Math.min(maximum,ward?.[technique?'technique':'attack']??0);
  },0);
}

export function wildExhaustion(actor,kind){
  return Array.from(actor?.effects??[]).reduce((total,effect)=>total+(activeTimer(effect)?.wildExhaustion?.[kind]??0),0);
}

export function wildTrainingAdjustment(item,target){
  if(item.type==='Combate'){
    return item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode?0:wildWardPenalty(item.actor,target);
  }
  if(item.type==='Tecnica_Combate')return wildWardPenalty(item.actor,target,{technique:true})+wildExhaustion(item.actor,'technique');
  return 0;
}

async function finish(state,tracker,actors,applyMarker){
  const caster=tracker.parent;
  const item={uuid:state.source,name:'Bênção Selvagem',img:tracker.img};
  const {id,exhaustion,technique,minutes,level}=state.wildBlessing;
  await applyMarker(caster,item,{markerKey:'exhaustion-'+id,reviewedLevel:level,effectName:'Bênção Selvagem · exaustão',
    effectNote:exhaustion+' ao ataque'+(technique?' e às Técnicas de Combate':'')+'. A exaustão não tem cura mágica.',
    duration:minutes,unit:'minutes',combatModifier:exhaustion,nonmagicalPower:true},null,id,[],
    {wildExhaustion:{attack:exhaustion,technique:technique?exhaustion:0}});
  for(const actor of actors.values()){
    const ids=actor.effects.filter(effect=>timer(effect)?.wildWard?.id===id).map(effect=>effect.id);
    if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
  }
  await tracker.delete();
}

export function registerWildBlessing(enqueue,primary,applyMarker){
  const currentGM=()=>primary()?.id===game.user.id;
  async function reconcile(combat,{ending=false,castId=null,wardEnded=false}={}){
    const actors=actorsInWorld();
    if(wardEnded&&[...actors.values()].some(actor=>actor.effects.some(effect=>
      !effect.disabled&&!timer(effect)?.expired&&timer(effect)?.wildWard?.id===castId)))return;
    for(const actor of actors.values())for(const effect of Array.from(actor.effects)){
      const state=activeTimer(effect),cast=state?.wildBlessing;
      if(!cast)continue;
      if(castId?cast.id===castId:ending&&cast.combatId===combat?.id){
        await finish(state,effect,actors,applyMarker);
      }else if(!castId&&!ending&&!cast.combatId&&combat?.started&&combat.scene?.id===cast.sceneId&&hasParticipant(combat,cast.participants)){
        await effect.update({[path+'.wildBlessing.combatId']:combat.id});
      }
    }
  }
  const queue=(combat,options)=>{if(currentGM())void enqueue(()=>reconcile(combat,options));};
  Hooks.on('updateCombat',(combat,changes)=>{
    if(Object.hasOwn(changes,'round'))queue(combat,{ending:!combat.started});
  });
  Hooks.on('deleteCombat',combat=>queue(combat,{ending:true}));
  Hooks.on('createCombatant',entry=>queue(entry.parent));
  const lostWard=effect=>{
    const id=timer(effect)?.wildWard?.id;
    if(id)queue(null,{castId:id,wardEnded:true});
  };
  Hooks.on('deleteActiveEffect',lostWard);
  Hooks.on('updateActiveEffect',(effect,changes)=>{
    if(Object.hasOwn(changes,'disabled')&&effect.disabled)lostWard(effect);
  });
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const root=html instanceof HTMLElement?html:html?.[0];
    for(const button of root?.querySelectorAll('[data-finish-wild-blessing]')??[]){
      if(!currentGM()){button.remove();continue;}
      button.addEventListener('click',()=>{
        if(message.getFlag(MODULE_ID,'castRequest')?.status!=='done')return;
        button.disabled=true;
        queue(null,{castId:message.id});
      });
    }
  });
}
