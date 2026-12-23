import {techniqueKind} from './technique-identity.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {attackResult} from './cast-rules.mjs';
import {moraleDefense} from './ataque-direcionado.mjs';

const state=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const path='flags.'+MODULE_ID+'.spellTimer.ambush';
const fold=name=>String(name??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const escape=name=>foundry.utils.escapeHTML(String(name));
const now=effect=>state(effect)?.clock==='world'?game.time.worldTime:calendarNow(game);
const rank={verde:0,branco:1,amarelo:2,laranja:3,vermelho:4,azul:5,roxo:5,cinza:6};
const difficulty=['','','Fácil','Médio','Difícil','Muito Difícil','Absurdo'];
const isMelee=item=>item.type==='Combate'&&!!item.system.tipo&&item.system.tipo!=='MAG'&&
  !/^D[PD]$/i.test(item.system.tipo)&&!['AD','Arco','Besta','PmA','PpA','PpB'].includes(item.system.tipo)&&
  !/\b(arco|besta|funda|arremesso)\b/u.test(fold(item.name))&&!item.flags?.tagmarSync?.healTarget;
function alive(effect){
  const t=state(effect),time=now(effect);
  return !effect.disabled&&!effect.isSuppressed&&!t?.expired&&Number.isFinite(time)&&time<t?.endsAt;
}
function roundTag(profile){
  const encounter=game.combats.get(profile.initiative?.combatId);
  return encounter?.started?encounter.round:null;
}
function elapsed(profile,effect){
  const r=roundTag(profile);
  return r===null?Math.floor((now(effect)-profile.started)/15):r-profile.startedRound;
}
function stateFor(actor){
  return actor?.effects.find(e=>state(e)?.ambush&&alive(e));
}

export function boteForAttack(item,target,scene){
  if(!target||!item.actor||item.type!=='Combate'||item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return null;
  const effect=stateFor(item.actor),p=state(effect);
  if(!p||!p.ambush.edited&&!isMelee(item)||p.ambush.sceneId!==scene?.id||p.ambush.target!==target.uuid)return null;
  const profile=p.ambush,turn=elapsed(profile,effect);
  if(profile.last===turn||profile.first===null&&turn>=(profile.window??3)||profile.first!==null&&turn>profile.first+profile.followups)return null;
  const technique=item.actor.items.find(row=>techniqueKind(row)==='opportunity');
  const level=Number(technique?.system.nivel)||0,perception=Number(item.actor.system.atributos?.PER)||0;
  return {effect,profile,turn,bonus:(profile.tech===false?0:level+perception)+(profile.column??0),directEF:profile.direct!==false&&profile.first===null&&profile.situation==='total'};
}

export async function commitBoteUse(bote){
  const {effect,profile,turn}=bote;
  await effect.update({[path+'.last']:turn,[path+'.first']:profile.first??turn});
}

async function morale(token,amount,whisper,orig,applyMarker,source,profile){
  const actor=token.actor;
  if(!profile.edited&&actor.type!=='NPC')return true;
  if(!Number.isInteger(moraleDefense(actor))){
    if(profile.edited)await ChatMessage.create({whisper,content:'<p>Bote · a mesa resolve o teste de Moral de '+escape(token.name)+' ('+difficulty[amount]+').</p>'});
    return true;
  }
  const roll=await new Roll('1d20').evaluate();
  const result=attackResult(game.tagmar.tabela_resol,moraleDefense(actor),roll.total,0);
  const pass=rank[result.color]>=amount;
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor,token:token.document??token}),whisper,
    flavor:'Bote · Moral ('+difficulty[amount]+') · '+(pass?'Resistiu':'Em fuga')});
  if(!pass)await applyMarker(actor,orig,{
    effectName:'Bote · em fuga',effectCondition:'Até a mestragem encerrar a fuga',reviewedLevel:1,
    conditionStatus:'frightened',...(profile.stop===false?{}:{blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true}),
    markerKey:'bote-moral:'+source,effectNote:'A criatura foge. A mesa conduz a rota e determina quando ela volta ao combate.'
  },token.object??token,'bote-moral',whisper);
  return pass;
}

export async function resolveBoteHit(bote,token,scene,{ef,eh,percent},message,applyMarker){
  const {effect,profile}=bote;
  if(!profile.morale||profile.moraleDone||!(ef||eh&&percent>=(profile.hit??100)))return;
  await effect.update({[path+'.moraleDone']:true});
  const source=await fromUuid(state(effect).source);
  if(!source)return;
  const target=token.document??token;
  const whisper=target.hidden?game.users.filter(u=>u.isGM).map(u=>u.id):message.whisper;
  if(await morale(token,profile.morale,whisper,source,applyMarker,message.id,profile)||!profile.allyMorale||!target.disposition)return;
  const visited=new Set([target.actor.uuid]);
  for(const row of scene.tokens){
    if(!row.actor||row.disposition!==target.disposition||visited.has(row.actor.uuid))continue;
    visited.add(row.actor.uuid);
    const fight=game.combats.find(combat=>combat.started&&combat.scene?.id===scene.id&&
      combat.combatants.some(combatant=>combatant.tokenId===target.id));
    if(fight&&!fight.combatants.some(combatant=>combatant.tokenId===row.id))continue;
    if(row.actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))continue;
    const privateChat=row.hidden?game.users.filter(u=>u.isGM).map(u=>u.id):message.whisper;
    await morale(row,profile.allyMorale,privateChat,source,applyMarker,message.id,profile);
  }
}

async function initiativeFor(source,target,scene){
  const combat=game.combats.find(row=>row.started&&row.scene?.id===scene.id&&
    row.combatants.some(entry=>entry.tokenId===source.id)&&row.combatants.some(entry=>entry.tokenId===target.id));
  if(!combat)return null;
  const own=combat.combatants.find(entry=>entry.tokenId===source.id),other=combat.combatants.find(entry=>entry.tokenId===target.id);
  const previous=own.initiative;
  const desired=Number.isFinite(other.initiative)?other.initiative+0.001:null;
  const boosted=desired!==null&&(!(Number.isFinite(previous))||previous<desired)?desired:null;
  return {combatId:combat.id,combatantId:own.id,previous,boosted,round:combat.round};
}

export async function startBote({item,c,source,target,scene,message,karmaCost,pay,applyMarker}){
  if(!target?.actor||!karmaCost||target.actor.uuid===item.actor.uuid)throw Error('Marque outro alvo para o Bote.');
  if(stateFor(item.actor))throw Error('Conclua o Bote em andamento antes de evocar outro.');
  const tracker=await initiativeFor(source,target,scene);
  const time=calendarNow(game),clock=time===null?'world':'tagmar',start=time??game.time.worldTime;
  const spec=c.ambush,window=spec.window??3;
  if(tracker&&spec.priority===false)tracker.boosted=null;
  const profile={...spec,followups:!spec.edited&&spec.situation==='normal'?0:spec.followups,first:null,last:-1,
    moraleDone:false,sceneId:scene.id,target:target.actor.uuid,initiative:tracker,startedRound:tracker?.round??null,started:start};
  const status='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[status]:'running'});
  try{
    await pay(item.actor,karmaCost);
    await applyMarker(item.actor,item,{effectName:'Bote '+c.reviewedLevel,reviewedLevel:c.reviewedLevel,markerKey:message.id,
      ambush:profile,effectNote:'Primeiro ataque em até '+window+' rodada(s) contra '+target.name+'. '+(spec.note??'')},source.object,message.id,message.whisper,{clock,endsAt:start+15*(window+profile.followups)});
    if(tracker?.boosted!==null&&tracker)await game.combats.get(tracker.combatId)?.combatants.get(tracker.combatantId)?.update({initiative:tracker.boosted});
    await message.update({[status]:'done',content:'<p>Bote preparado contra '+escape(target.name)+'. Primeiro ataque em até '+window+' rodada(s). '+escape(spec.note??'')+'</p>'});
  }catch(error){await message.update({[status]:'interrupted'});throw error;}
}

async function clearInitiative(profile){
  const track=profile.initiative;
  if(!track||track.boosted===null)return;
  const row=game.combats.get(track.combatId)?.combatants.get(track.combatantId);
  if(row?.initiative===track.boosted)await row.update({initiative:track.previous});
}
export function registerBote(enqueue,primary){
  const cleanup=effect=>{
    const profile=state(effect)?.ambush;
    if(profile&&primary()?.id===game.user.id)void enqueue(()=>clearInitiative(profile));
  };
  Hooks.on('deleteActiveEffect',cleanup);
  Hooks.on('updateActiveEffect',effect=>{if(effect.disabled||state(effect)?.expired)cleanup(effect);});
  const expire=()=>{
    if(primary()?.id!==game.user.id)return;
    void enqueue(async()=>{
      const candidates=new Map([...game.actors].map(actor=>[actor.uuid,actor]));
      for(const scene of game.scenes)for(const token of scene.tokens)if(token.actor)candidates.set(token.actor.uuid,token.actor);
      for(const actor of candidates.values()){
        const effect=stateFor(actor),profile=state(effect)?.ambush;
        if(!profile)continue;
        const turn=elapsed(profile,effect);
        if(profile.first===null&&turn>=(profile.window??3)||profile.first!==null&&turn>profile.first+profile.followups)await effect.delete();
      }
    });
  };
  Hooks.on('combatTurnChange',(combat,old,next)=>{if(next.round!==old.round)expire();});
  Hooks.on('updateWorldTime',expire);
}

export async function boteCritical(ref,weapon,token,beforeEF,beforeEH,percent,message,applyMarker){
  const effect=await fromUuid(ref);
  const profile=state(effect);
  if(effect?.parent.uuid!==weapon.actor.uuid||profile?.ambush?.target!==token.actor?.uuid)return;
  const suffix=token.actor.type==='NPC'?'_npc':'';
  await resolveBoteHit({effect,profile:profile.ambush},token.object,token.parent,{
    ef:token.actor.system['ef'+suffix].value<beforeEF,eh:token.actor.system['eh'+suffix].value<beforeEH,percent
  },message,applyMarker);
}
