import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {syncTemporaryEH} from './temporary-eh.mjs';

const DAY=86400, WEEK=7*DAY;
const status='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const dead=actor=>!actor||actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||
  actor.system[actor.type==='NPC'?'ef_npc':'ef']?.value<=-16;
const has=(combat,actor)=>combat?.combatants.some(entry=>entry.actor?.uuid===actor.uuid);
const clock=kind=>kind==='world'?game.time.worldTime:calendarNow(game);
const active=effect=>{
  const data=timer(effect);
  const now=clock(data.clock);
  return !effect.disabled&&!data.expired&&(!Number.isFinite(data.endsAt)||now===null||now<data.endsAt);
};
const rows=actor=>actor.effects.filter(effect=>timer(effect)?.griefBattle);
const actorSet=()=>new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const ownBond=(actor,owner)=>actor.effects.find(effect=>{
  const record=timer(effect)?.animalBond;
  return record?.owner===owner.uuid&&record.family==='elo-animal';
});
const esc=value=>foundry.utils.escapeHTML(String(value));

export function preventGriefBond(actor,c){
  if(c.animalGroup?.bond?.startsWith('elo-')&&actor.effects.some(effect=>timer(effect)?.griefMourning&&active(effect)))
    throw Error('O rastreador está de luto e ainda não pode formar novos Elos.');
}

export function griefAttack(item,opponent){
  if(item.type!=='Combate'||!opponent||dead(opponent))return 0;
  let bonus=0;
  for(const effect of rows(item.actor)){
    const {griefBattle:state}=timer(effect);
    const combat=game.combats.get(state.combatId);
    if(opponent.uuid===state.enemy&&combat?.started&&has(combat,item.actor)&&has(combat,opponent)&&active(effect))
      bonus=Math.max(bonus,state.bonus);
  }
  return bonus;
}

async function applyToCombat({owner,enemy,item,combat,state,applyMarker}){
  const targets=combat.combatants.filter(entry=>entry.actor?.uuid===owner.uuid||
    entry.actor&&ownBond(entry.actor,owner)&&active(ownBond(entry.actor,owner)));
  const distinct=new Map(targets.map(entry=>[entry.actor.uuid,entry]));
  for(const {actor,token} of distinct.values()){
    if(dead(actor))continue;
    const key='lagrimas-'+state.id;
    await applyMarker(actor,item,{effectName:'Lágrimas de Nil '+state.level,reviewedLevel:state.level,
      duration:10,unit:'rounds',combatLimitRounds:10,useKey:key,resourceMode:'bonuses',
      temporaryEH:state.eh,bonuses:[{attribute:'EH',value:state.eh}],
      griefBattle:{...state,owner:owner.uuid,enemy:enemy.uuid,combatId:combat.id},
      effectNote:'+'+state.bonus+' colunas contra '+enemy.name+' e '+state.eh+' de EH neste combate.'},
      token?.object,state.id,state.whisper);
  }
}

export async function resolveGrief({item,c,source,scene,request,record,message,karma,pay,applyMarker}){
  const owner=item.actor,enemy=scene.tokens.get(request.targetIds?.[0])?.actor;
  const uuid=record?.subject?.trim(),deadAnimal=uuid&&await fromUuid(uuid);
  const mark=deadAnimal?.documentName==='Actor'&&ownBond(deadAnimal,owner);
  if(!enemy||dead(enemy)||enemy.uuid===owner.uuid||!deadAnimal||!dead(deadAnimal)||!mark)
    throw Error('Informe o UUID da ficha do companheiro morto com Elo Animal e marque quem o matou.');
  const start=timer(mark).animalBond.startedAt,t=timer(mark),now=clock(t.clock);
  if(Number.isFinite(start)&&Number.isFinite(now)&&now-start<WEEK)
    throw Error('O Elo Animal precisa existir há pelo menos uma semana.');
  if(owner.effects.some(mark=>timer(mark)?.griefMourning?.animal===uuid))
    throw Error('As Lágrimas de Nil já foram registradas para esta perda.');
  const combat=game.combats.find(fight=>fight.started&&fight.scene?.id===scene.id&&has(fight,owner)&&has(fight,enemy));
  if(!combat||!karma)throw Error('O rastreador e quem matou o animal precisam participar deste combate.');
  const state={id:message.id,level:c.reviewedLevel,bonus:c.grief.bonus,eh:c.grief.eh,
    owner:owner.uuid,enemy:enemy.uuid,animal:uuid,spell:item.uuid,whisper:message.whisper,lastCombat:combat.id};
  await message.update({[status]:'running'});
  await pay(owner,karma);
  await applyMarker(owner,item,{effectName:'Luto · Lágrimas de Nil',reviewedLevel:state.level,duration:c.grief.days,unit:'days',
    markerKey:state.id,griefMourning:{animal:uuid},effectNote:'Durante o luto não pode formar novos Elos.'},source.object,state.id,state.whisper);
  await owner.setFlag(MODULE_ID,'griefVengeance',{...owner.getFlag(MODULE_ID,'griefVengeance'),[state.id]:state});
  await applyToCombat({owner,enemy,item,combat,state,applyMarker});
  await message.update({[status]:'done',content:'<p>Lágrimas de Nil '+state.level+' · '+esc(enemy.name)+
    ' · +'+state.bonus+' colunas e '+state.eh+' EH por até dez rodadas. Luto por '+c.grief.days+' dias.</p>'});
}

export function registerGrief(enqueue,isGM,applyMarker){
  async function reconcile(combat,ended=false){
    const roster=actorSet();
    for(const actor of roster.values()){
      const stale=rows(actor).filter(effect=>{
        const state=timer(effect).griefBattle;
        return !effect.disabled&&state.combatId===combat.id&&(ended||!has(combat,actor)||
          !has(combat,roster.get(state.enemy)??{uuid:state.enemy})||dead(roster.get(state.enemy)));
      });
      if(stale.length){
        await actor.deleteEmbeddedDocuments('ActiveEffect',stale.map(effect=>effect.id));
        await syncTemporaryEH(actor);
      }
      if(!combat.started||ended||!has(combat,actor)||dead(actor))continue;
      for(const state of Object.values(actor.getFlag(MODULE_ID,'griefVengeance')??{})){
        const enemy=roster.get(state.enemy);
        if(!enemy)continue;
        if(dead(enemy)){await actor.update({['flags.'+MODULE_ID+'.griefVengeance.-='+state.id]:null});continue;}
        if(state.lastCombat===combat.id||!has(combat,enemy))continue;
        const item=actor.items.find(item=>item.uuid===state.spell);
        if(!item)continue;
        await actor.update({['flags.'+MODULE_ID+'.griefVengeance.'+state.id+'.lastCombat']:combat.id});
        await applyToCombat({owner:actor,enemy,item,combat,state,applyMarker});
      }
    }
  }
  const tick=(combat,ended=false)=>{if(combat&&isGM())void enqueue(()=>reconcile(combat,ended));};
  Hooks.on('updateCombat',combat=>tick(combat));
  Hooks.on('deleteCombat',combat=>tick(combat,true));
  Hooks.on('createCombatant',entry=>tick(entry.parent));
  Hooks.on('deleteCombatant',entry=>tick(entry.parent));
  Hooks.on('updateActor',(actor,changes)=>{
    const field='system.'+(actor.type==='NPC'?'ef_npc':'ef')+'.value';
    if(dead(actor)&&Object.hasOwn(foundry.utils.flattenObject(changes),field))
      for(const combat of game.combats.filter(entry=>entry.started&&has(entry,actor)))tick(combat);
  });
}
