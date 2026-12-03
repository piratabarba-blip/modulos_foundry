import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {battleInScene} from './battle-grants.mjs';
import {protectedByBravery,fearEffects} from './pavor.mjs';
import {temporaryEHRemaining,syncTemporaryEH} from './temporary-eh.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const distance=(scene,a,b)=>Math.hypot(a.object.center.x-b.object.center.x,a.object.center.y-b.object.center.y)*scene.grid.distance/scene.grid.size;
const resources=actor=>actor.system[actor.type==='NPC'?'eh_npc':'eh'];
const present=token=>token?.object&&['Personagem','NPC'].includes(token.actor?.type);
const profiles={1:{amount:1,rounds:5},3:{amount:3,rounds:3,allies:true,concentrate:true},
  5:{amount:5,rounds:5,immunity:true},7:{amount:5,rounds:5,immunity:true,allies:true,concentrate:true},
  9:{amount:5,rounds:5,immunity:true,allies:true,concentrate:true,fear:true}};
const inTime=effect=>{
  const data=timer(effect);
  const now=data?.clock==='world'?game.time.worldTime:calendarNow(game);
  return !effect.disabled&&!data?.expired&&Number.isFinite(now)&&data?.endsAt>now;
};

async function grant(token,item,state,round,applyMarker){
  const actor=token.actor,eh=resources(actor),total=temporaryEHRemaining(actor);
  const ordinary=Math.max(0,Math.min(state.amount,eh.max-Math.max(0,eh.value-total)));
  const excess=state.amount-ordinary;
  if(ordinary)await actor.update({['system.'+(actor.type==='NPC'?'eh_npc':'eh')+'.value']:eh.value+ordinary});
  if(excess)await applyMarker(actor,item,{reviewedLevel:state.level,markerKey:state.id+'-eh-'+round,
    effectName:'Marca de Guerra · EH temporária',temporaryEH:excess,strictTemporaryEH:true,duration:5,unit:'rounds'
  },token.object,state.id+'-'+round,[],{});
  if(excess)await syncTemporaryEH(actor);
}

export async function resolveWarPaint({item,c,source,scene,message,karma,pay,applyMarker}){
  const actor=item.actor,level=c.reviewedLevel,profile=profiles[level],whisper=message.whisper;
  const mark=actor.effects.find(effect=>inTime(effect)&&timer(effect)?.warPaintState);
  if(c.warPaint==='paint'){
    if(!karma)throw Error('Informe o Karma para pintar a Marca de Guerra.');
    await message.update({[status]:'running'});
    await pay(actor,karma);
    await applyMarker(actor,item,{reviewedLevel:level,effectName:'Marca de Guerra '+level+' · pintura',
      markerKey:'war-paint',warPaintState:{level,force:karma.force},duration:12,unit:'hours',
      effectNote:'Use Bradar o grito de guerra no nível da pintura, uma vez em cada combate real.'
    },source.object,message.id,whisper);
    await message.update({[status]:'done',content:'<p>Pintura preparada por 12 horas.</p>'});
    return;
  }
  const combat=battleInScene(scene),prepared=mark&&timer(mark).warPaintState;
  if(!prepared||prepared.level!==level)throw Error('É necessária uma pintura ativa do mesmo nível.');
  if(!combat?.combatants.some(combatant=>combatant.tokenId===source.id))throw Error('O evocador deve participar de um combate iniciado.');
  const used=actor.getFlag(MODULE_ID,'warPaintCombats')??{};
  if(used[combat.id])throw Error('A Marca de Guerra já foi ativada neste combate.');
  const local=scene.tokens.filter(token=>token.id!==source.id&&present(token)&&distance(scene,source,token)<=15.00001);
  const side=source.disposition;
  const allies=profile.allies&&side!==0?local.filter(token=>token.disposition===side):[];
  const recipients=[...new Map([source,...allies].map(token=>[token.actor.uuid,token])).values()];
  await message.update({[status]:'running'});
  const recent=Object.entries(used).filter(([,until])=>until>game.time.worldTime);
  await actor.setFlag(MODULE_ID,'warPaintCombats',{...Object.fromEntries(recent),[combat.id]:game.time.worldTime+43200});
  if(profile.concentrate)await applyMarker(actor,item,{reviewedLevel:level,markerKey:'war-paint-concentrate',
    effectName:'Marca de Guerra · concentração',duration:1,unit:'rounds',blocksSpells:true,
    blocksWeaponAttacks:true,blocksTraining:true,blockCombatRound:{combatId:combat.id,round:combat.round}
  },source.object,message.id,whisper);
  for(const token of recipients){
    const state={combatId:combat.id,tokenId:token.id,round:combat.round,amount:profile.amount,level,
      rounds:profile.rounds,lastRound:combat.round,id:message.id,source:item.uuid};
    if(profile.immunity){
      const ids=await fearEffects(token.actor,Number.MAX_SAFE_INTEGER);
      if(ids.length)await token.actor.deleteEmbeddedDocuments('ActiveEffect',ids);
    }
    await applyMarker(token.actor,item,{reviewedLevel:level,markerKey:message.id+'-cry',warCry:state,
      battleGrant:{kind:'warCry',combatId:combat.id},effectName:'Marca de Guerra · grito',
      duration:profile.rounds,unit:'rounds',braveryWard:profile.immunity?Number.MAX_SAFE_INTEGER:0,
      effectNote:profile.amount+' EH por rodada'+(profile.immunity?'. Imunidade a medo e covardia.':'.')
    },token.object,message.id,whisper);
    await grant(token,item,state,combat.round,applyMarker);
  }
  if(profile.fear&&side!==0)for(const token of new Map(local.filter(token=>token.disposition===-side).map(token=>[token.actor.uuid,token])).values()){
    if(protectedByBravery(token.actor,{type:'Magia',name:'Marca de Guerra'},level))continue;
    const answer=await spellResistance(token.actor,prepared.force,'Magía',{whisper,token:token});
    if(answer?.success===false)await applyMarker(token.actor,item,{reviewedLevel:level,markerKey:'war-cry-fear',
      battleGrant:{kind:'warCryFear',combatId:combat.id},effectName:'Marca de Guerra · fuga',
      duration:5,unit:'rounds',conditionStatus:'fear',effectNote:'Foge amedrontado durante a duração do grito.'
    },token.object,message.id,whisper);
  }
  await message.update({[status]:'done',content:'<p>Grito ativado para '+recipients.length+' ficha(s).</p>'});
}

export function registerWarPaint(enqueue,activeGM,applyMarker){
  Hooks.on('updateCombat',(combat,changes)=>{
    if(!activeGM()||!Number.isInteger(changes.round)||changes.round<=0||!combat.scene)return;
    void enqueue(async()=>{
      for(const token of combat.scene.tokens){
        if(!present(token))continue;
        for(const effect of token.actor.effects){
          const state=timer(effect)?.warCry;
          if(effect.disabled||!state||state.combatId!==combat.id||state.tokenId!==token.id||
            changes.round<=state.lastRound||changes.round>=state.round+state.rounds)continue;
          const item=await fromUuid(state.source);
          if(!item)continue;
          await effect.update({['flags.'+MODULE_ID+'.spellTimer.warCry.lastRound']:changes.round});
          await grant(token,item,state,changes.round,applyMarker);
        }
      }
    });
  });
}
