import {advanceHound,battleBeastWeapon,houndAfterHit} from './feras-de-combate.mjs';
import {advanceDuneGrip,creatureSpecialModes,duneBeastAfterHit} from './quimera-e-besta.mjs';
import {necroDragonHit} from './dragoes-efeitos.mjs';
import {advanceHauntingService} from './servidao-effects.mjs';
import {advancePazuzuVenom,pazuzuAfterHit} from './pazuzu-effects.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const root='flags.'+MODULE_ID+'.spellTimer';
const escape=value=>foundry.utils.escapeHTML(String(value));
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const known=new Map([
  ['<necrodragao efeitos especiais>',['necro-dragon','4163:436af767c1e15180']],
  ['<pazuzu efeitos especiais>',['pazuzu','1810:863e0877b481c045']],
  ['<basilisco original efeitos especiais>',['original','1859:21fdee8102efbfa0']],
  ['<basilisco reptiliano efeitos especiais>',['reptile','691:5190ff0cb8a8667e']],
  ['<cocatriz efeitos especiais>',['cockatrice','657:4dc97fb288e31fc8']],
  ['<medusa efeitos especiais>',['medusa','951:4751d3f1e9f00511']]
]);
const immobilized={blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,blocksMovement:true};
const defeated=CONFIG=>CONFIG.specialStatusEffects?.DEFEATED??'dead';
const resource=(actor,field)=>field+(actor.type==='NPC'?'_npc':'');
const clock=state=>state.clock==='world'?game.time.worldTime:calendarNow(game);
const active=(effect,state)=>!effect.disabled&&!effect.isSuppressed&&state&&!state.expired&&
  (state.endsAt===null||Number.isFinite(clock(state))&&clock(state)<state.endsAt);

export function creatureFeature(actor){
  if(actor?.type!=='NPC')return null;
  for(const item of actor.items){
    const profile=known.get(fold(item.name));
    if(profile&&item.type==='Magia'&&profile[1]===spellFingerprint(item.system.efeito?.trim()||item.system.descricao))
      return {kind:profile[0],item};
  }
  return null;
}

export function creatureAttackMode(weapon){
  if(weapon.type!=='Combate'||weapon.system.tipo==='MAG'||weapon.flags?.tagmarSync?.healTarget)return null;
  const kind=creatureSpecialModes(weapon)??battleBeastWeapon(weapon);
  if(kind)return kind;
  const feature=creatureFeature(weapon.actor);
  if(!feature)return null;
  const name=fold(weapon.name);
  const {kind:profileKind}=feature;
  if(profileKind==='necro-dragon'&&/garra|mordida|cauda/u.test(name))return 'necro-dragon';
  if(profileKind==='pazuzu'&&/garra/u.test(name))return 'pazuzu-claws';
  if(profileKind==='pazuzu'&&/cauda|picada|ferrao/u.test(name))return 'pazuzu-tail';
  if(profileKind==='original'&&/cauda|rabada/i.test(name))return 'tail';
  if(profileKind==='reptile'&&/espinh/i.test(name))return 'spines';
  if(profileKind==='cockatrice'&&/bicad/i.test(name))return 'beak';
  if(profileKind==='medusa'&&/garra/i.test(name))return 'claws';
  if(profileKind==='medusa'&&/cobra|serpente/i.test(name))return 'snakes';
  return null;
}

function encounter(scene,actor){
  return game.combats.find(combat=>combat.started&&combat.scene?.id===scene.id&&
    combat.combatants.some(row=>row.actor?.uuid===actor.uuid))?.id;
}

export async function reserveSpines(weapon,scene){
  if(creatureAttackMode(weapon)!=='spines')return;
  const round=encounter(scene,weapon.actor);
  if(!round)return;
  if(weapon.actor.getFlag(MODULE_ID,'reptileSpinesEncounter')===round)throw Error('Os espinhos já foram usados neste encontro.');
  await weapon.actor.setFlag(MODULE_ID,'reptileSpinesEncounter',round);
}

function matching(actor,key,source){
  return actor.effects.find(effect=>{
    const state=timer(effect);
    return active(effect,state)&&state.creatureState?.kind===key&&(!source||state.creatureState.source===source);
  });
}

export function medusaGripColumn(weapon,actor){
  if(!['claws','snakes'].includes(creatureAttackMode(weapon)))return 0;
  const isGripEntry=/\bagarrado\b/u.test(fold(weapon.name)),engaged=matching(actor,'medusa-grip',weapon.actor.uuid);
  if(isGripEntry&&!engaged)throw Error('Use este ataque apenas contra a vítima agarrada pela Medusa.');
  return engaged&&!isGripEntry?8:0;
}

async function resist(actor,force,kind,whisper){
  if(!Number.isFinite(force))throw Error('Confira a Força de Ataque da criatura.');
  const result=await actor._rollResistencia(force,kind,{whisper});
  if(typeof result?.success!=='boolean')throw Error('O sistema não retornou o teste de resistência.');
  return result.success;
}

export async function handleCreatureGaze({item,c,source,scene,targetIds,record,message,applyMarker}){
  const id=encounter(scene,item.actor)??'manual:'+record.subject.normalize('NFC').toLocaleLowerCase('pt-BR');
  const saved=item.actor.getFlag(MODULE_ID,'creatureGaze');
  const observed=new Set(saved?.encounter===id?saved.seen:[]);
  const status='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[status]:'running'});
  try{
    const summaries=[];
    for(const targetId of targetIds){
      const token=scene.tokens.get(targetId),actor=token.actor;
      if(observed.has(actor.uuid))continue;
      observed.add(actor.uuid);
      await item.actor.setFlag(MODULE_ID,'creatureGaze',{encounter:id,seen:[...observed]});
      const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):message.whisper;
      const success=await resist(actor,c.creatureGaze.force,'Magía',whisper);
      if(!success){
        const roll=await new Roll('1d'+c.creatureGaze.die).evaluate();
        await roll.toMessage({speaker:ChatMessage.getSpeaker({actor,token}),whisper,flavor:'Olhar Mortal · dias de catatonia'});
        await applyMarker(actor,item,{...immobilized,
          reviewedLevel:1,effectName:'Olhar Mortal · catatonia',useKey:'olhar-mortal',duration:roll.total,unit:'days',
          conditionStatus:'unconscious',creatureState:{kind:'catatonia',source:item.actor.uuid,whisper},
          effectNote:'Sem ações durante a catatonia. Ao despertar, começa um dia de recuperação.'
        },token.object,message.id,whisper);
      }
      summaries.push(escape(token.name)+(success?' resistiu.':' entrou em catatonia.'));
    }
    await message.update({[status]:'done',content:'<p>Olhar Mortal · '+(summaries.join(' ')||'Os alvos já testaram neste encontro.')+'</p>'});
  }catch(error){await message.update({[status]:'interrupted'});throw error;}
}

export async function releaseCreatureGrip(item,target,message){
  const mark=matching(target.actor,'medusa-grip',item.actor.uuid)??matching(target.actor,'basilisk-grip',item.actor.uuid);
  if(!mark)throw Error('O alvo não está agarrado por esta criatura.');
  await mark.delete();
  await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>'+escape(target.name)+' foi solto.</p>'});
}

export async function creatureAfterHit(weapon,token,beforeEF,beforeEH,result,message,applyMarker){
  const mode=creatureAttackMode(weapon);
  if(!mode||result.critical)return;
  if(mode.startsWith('hound-'))return houndAfterHit({weapon,token,beforeEF,beforeEH,result,message,applyMarker});
  if(mode==='brute-punch')return;
  if(mode==='dune-beast')return duneBeastAfterHit({weapon,token,beforeEF,beforeEH,result,message,applyMarker});
  const actor=token.actor,physical=actor.system[resource(actor,'ef')],heroic=actor.system[resource(actor,'eh')];
  if(mode==='necro-dragon')return necroDragonHit({weapon,target:token,previousEF:beforeEF,result,message,applyMarker});
  const ef=physical.value<beforeEF,full=result.percent>=100&&heroic.value<beforeEH;
  if(!ef&&!full||actor.statuses.has(defeated(CONFIG)))return;
  if(['beak','snakes'].includes(mode)&&!ef)return;
  const {item}=creatureFeature(weapon.actor),source=weapon.actor.uuid,whisper=message.whisper;
  if(mode.startsWith('pazuzu-'))return pazuzuAfterHit(mode,weapon,item,token,ef,full,message,applyMarker);
  const mark=config=>applyMarker(actor,item,{reviewedLevel:1,nonmagicalPower:true,...config},
    token,message.id,whisper);
  if(mode==='claws'){
    if(!matching(actor,'medusa-grip',source))await mark({
      effectName:'Medusa · agarrado',useKey:'medusa-grip:'+source,effectCondition:'Até se soltar',
      creatureState:{kind:'medusa-grip',source,whisper},effectNote:'Esta Medusa recebe +8 colunas com garras e cobras contra este alvo.'
    });
    return;
  }
  if(mode==='tail'&&matching(actor,'basilisk-stun',source)){
    if(!matching(actor,'basilisk-grip',source))await mark({...immobilized,blocksTraining:false,
      effectName:'Basilisco · agarrado',useKey:'basilisk-grip:'+source,effectCondition:'Até se soltar',
      creatureState:{kind:'basilisk-grip',source,whisper},effectNote:'Perde 5 EF por rodada. Escapar (Difícil) permite se soltar.'
    });
    return;
  }
  if(mode==='snakes'&&matching(actor,'medusa-poison'))return;
  if(mode==='beak'&&matching(actor,'cockatrice-beak'))return;
  const force=mode==='tail'?20:mode==='spines'?15:mode==='snakes'?8:Number(weapon.actor.system.estagio);
  if(await resist(actor,force,'Física',whisper))return;
  if(mode==='snakes')await mark({
    effectName:'Medusa · veneno das cobras',useKey:'medusa-poison',duration:7,unit:'days',conditionStatus:'poisoned',
    creatureState:{kind:'medusa-poison',source,whisper,ticks:0},
    effectNote:'Perde 5 EF após cada uma das três primeiras horas. Sem neutralização mágica, morre após uma semana.'
  });
  else if(mode==='beak')await mark({...immobilized,
    effectName:'Cocatriz · cegueira e paralisia',useKey:'cockatrice-beak',effectCondition:'Até passar na RF',
    conditionStatus:'blind',creatureState:{kind:'cockatrice-beak',source,whisper,force},
    effectNote:'Sem visão e sem ações. Repete RF a cada rodada.'
  });
  else await mark({...immobilized,conditionStatus:'stunned',duration:mode==='tail'?1:3,unit:'rounds',
    effectName:'Basilisco · atordoado',useKey:'basilisk-stun:'+source,creatureState:{kind:'basilisk-stun',source,whisper},
    effectNote:mode==='tail'?'Um novo golpe forte do Basilisco pode agarrar este alvo.':'Atordoado por três rodadas.'
  });
}

export async function advanceCreatureState(actor,effect,state,now,applyMarker){
  const stage=state.creatureState;
  if(!stage||state.expired||effect.disabled||!Number.isFinite(now))return;
  const expired=Number.isFinite(state.endsAt)&&now>=state.endsAt,until=stage.nextAt;
  if(await advanceHound(actor,state,now)||await advanceDuneGrip(actor,effect,state,now))return;
  if(stage.kind==='haunting-service')return advanceHauntingService(actor,effect,state,now);
  if(stage.kind==='pazuzu-venom')return advancePazuzuVenom(actor,effect,state,now);
  if(stage.kind==='catatonia'&&expired){
    const source=await fromUuid(state.source);
    if(!source||actor.statuses.has(defeated(CONFIG)))return;
    const speed=Math.max(0,Number(actor.system.vb)||0);
    await applyMarker(actor,source,{reviewedLevel:1,effectName:'Olhar Mortal · recuperação',
      useKey:'olhar-mortal-recuperacao',duration:1,unit:'days',combatModifier:-4,
      influenceSkill:{attributes:['FOR','FIS','AGI'],value:-4},resourceMode:'bonuses',
      bonuses:speed?[{attribute:'VB',value:-Math.ceil(speed/2)}]:[],
      effectNote:'−4 nas ações físicas e metade do deslocamento durante um dia.'
    },null,effect.id,stage.whisper);
    return;
  }
  if(stage.kind==='medusa-poison'){
    const ticks=Math.min(3,Math.max(0,Math.floor((now-stage.started)/3600)));
    const key='system.'+resource(actor,'ef')+'.value';
    if(ticks>stage.ticks&&!actor.statuses.has(defeated(CONFIG))){
      await actor.update({[key]:foundry.utils.getProperty(actor,key)-5*(ticks-stage.ticks)});
      await effect.update({[root+'.creatureState.ticks']:ticks});
    }
    if(expired&&!actor.statuses.has(defeated(CONFIG)))await actor.toggleStatusEffect(defeated(CONFIG),{active:true});
    return;
  }
  if(now<until||actor.statuses.has(defeated(CONFIG)))return;
  if(stage.kind==='cockatrice-beak'){
    await effect.update({[root+'.creatureState.nextAt']:now+15});
    if(await resist(actor,stage.force,'Física',stage.whisper))await effect.delete();
  }
  if(stage.kind==='basilisk-grip'){
    const key='system.'+resource(actor,'ef')+'.value',value=foundry.utils.getProperty(actor,key);
    const rounds=Math.floor((now-until)/15)+1;
    await effect.update({[root+'.creatureState.nextAt']:until+rounds*15});
    if(Number.isFinite(value))await actor.update({[key]:Math.max(-16,value-5*rounds)});
  }
}

export function creatureStateData(stage,now){
  return {...stage,started:now,nextAt:now+15};
}
