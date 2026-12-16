import {fxEnabled} from './fx-enabled.mjs';
import {advanceHound,battleBeastWeapon,houndAfterHit} from './feras-de-combate.mjs';
import {advanceDuneGrip,creatureSpecialModes,duneBeastAfterHit} from './quimera-e-besta.mjs';
import {necroDragonHit} from './dragoes-efeitos.mjs';
import {advanceHauntingService} from './servidao-effects.mjs';
import {advancePazuzuVenom,pazuzuAfterHit} from './pazuzu-effects.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {curseRule} from './curse-editor.mjs';
import {catalogueSpellData} from './catalogue-spell-data.mjs';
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

function hitSettings(item){
  if(!fxEnabled()||!item?.getFlag(MODULE_ID,'curseEdits'))return {};
  const name=fold(item.name),base=catalogueSpellData[name]?.[known.get(name)?.[1]];
  const modes=curseRule(item,base)?.levels?.[1]?.variants;
  return (modes?.release??modes?.gaze)?.onHit??{};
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
  const h=hitSettings(creatureFeature(weapon.actor)?.item);
  if(h.enabled===false||h.once===false)return;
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
  return engaged&&!isGripEntry?timer(engaged).creatureState.column??8:0;
}

async function resist(actor,force,kind,whisper){
  if(!Number.isFinite(force))throw Error('Confira a Força de Ataque da criatura.');
  const result=await actor._rollResistencia(force,kind,{whisper});
  if(typeof result?.success!=='boolean')throw Error('O sistema não retornou o teste de resistência.');
  return result.success;
}

export async function handleCreatureGaze({item,c,source,scene,targetIds,record,message,applyMarker}){
  const g=c.creatureGaze;
  const id=encounter(scene,item.actor)??'manual:'+(record?.subject?.normalize('NFC').toLocaleLowerCase('pt-BR')||message.id);
  const saved=item.actor.getFlag(MODULE_ID,'creatureGaze');
  const observed=new Set(g.once!==false&&saved?.encounter===id?saved.seen:[]);
  const status='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[status]:'running'});
  try{
    const summaries=[];
    for(const targetId of targetIds){
      const token=scene.tokens.get(targetId),actor=token.actor;
      if(observed.has(actor.uuid))continue;
      observed.add(actor.uuid);
      if(g.once!==false)await item.actor.setFlag(MODULE_ID,'creatureGaze',{encounter:id,seen:[...observed]});
      const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):message.whisper;
      const success=g.roll!==false&&await resist(actor,g.force,'Magía',whisper);
      if(!success){
        let duration=g.days;
        if(g.random!==false){
          const roll=await new Roll('1d'+g.die).evaluate();
          await roll.toMessage({speaker:ChatMessage.getSpeaker({actor,token}),whisper,flavor:'Olhar Mortal · dias de catatonia'});
          duration=roll.total;
        }
        const rest=g.rest??1;
        await applyMarker(actor,item,{blocksMovement:g.hold!==false,blocksSpells:g.spells!==false,
          blocksWeaponAttacks:g.attack!==false,blocksTraining:g.training!==false,
          reviewedLevel:1,effectName:'Olhar Mortal · catatonia',useKey:'olhar-mortal',duration,unit:'days',
          conditionStatus:'unconscious',creatureState:{kind:'catatonia',source:item.actor.uuid,whisper,rest,penalty:g.penalty??4,slow:g.slow??50},
          effectNote:'Catatonia por '+duration+' dia(s).'+(rest?' Depois, '+rest+' dia(s) em recuperação.':'')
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
  if(mode.startsWith('pazuzu-')){
    let settings;
    if(fxEnabled()){
      const name=fold(item.name),base=catalogueSpellData[name]?.[known.get(name)?.[1]];
      const v=curseRule(item,base)?.levels?.[1]?.variants?.venom;
      if(v?.venomFx)settings={...v.venomFx,duration:v.duration,unit:v.unit};
    }
    return pazuzuAfterHit(mode,weapon,item,token,ef,full,message,applyMarker,settings);
  }
  const h=hitSettings(item);
  if(h.enabled===false)return;
  const mark=config=>applyMarker(actor,item,{reviewedLevel:1,nonmagicalPower:true,...config},
    token,message.id,whisper);
  if(mode==='claws'){
    if(h.grip!==false&&!matching(actor,'medusa-grip',source))await mark({
      effectName:'Medusa · agarrado',useKey:'medusa-grip:'+source,effectCondition:'Até se soltar',
      creatureState:{kind:'medusa-grip',source,whisper,column:h.column??8},effectNote:'Ajuste de '+(h.column??8)+' colunas com garras e cobras contra este alvo.'
    });
    return;
  }
  if(mode==='tail'&&h.grip!==false&&matching(actor,'basilisk-stun',source)){
    if(!matching(actor,'basilisk-grip',source))await mark({...immobilized,blocksTraining:false,
      effectName:'Basilisco · agarrado',useKey:'basilisk-grip:'+source,effectCondition:'Até se soltar',
      creatureState:{kind:'basilisk-grip',source,whisper,drain:h.drain??5},effectNote:'Perde '+(h.drain??5)+' EF por rodada. Escapar (Difícil) permite se soltar.'
    });
    return;
  }
  if(mode==='snakes'&&matching(actor,'medusa-poison'))return;
  if(mode==='beak'&&matching(actor,'cockatrice-beak'))return;
  const force=mode==='beak'&&h.stage!==false?Number(weapon.actor.system.estagio):h.force??({tail:20,spines:15,snakes:8})[mode];
  if(h.roll!==false&&await resist(actor,force,'Física',whisper))return;
  if(mode==='snakes')await mark({
    effectName:'Medusa · veneno das cobras',useKey:'medusa-poison',duration:h.days??7,unit:'days',conditionStatus:'poisoned',
    creatureState:{kind:'medusa-poison',source,whisper,ticks:0,limit:h.ticks??3,loss:h.loss??5,hours:h.hours??1,lethal:h.lethal!==false},
    effectNote:'Perde '+(h.loss??5)+' EF a cada '+(h.hours??1)+' h, até '+(h.ticks??3)+' doses.'+(h.lethal===false?'':' Sem neutralização, morre ao fim do efeito.')
  });
  else if(mode==='beak')await mark({blocksMovement:h.hold!==false,blocksTraining:h.training!==false,blocksSpells:h.spells!==false,blocksWeaponAttacks:h.attack!==false,
    effectName:'Cocatriz · cegueira e paralisia',useKey:'cockatrice-beak',effectCondition:'Até passar na RF',
    ...(h.blind!==false?{conditionStatus:'blind'}:{}),creatureState:{kind:'cockatrice-beak',source,whisper,force,repeat:h.repeat??1},
    effectNote:'Repete RF a cada '+(h.repeat??1)+' rodada(s).'
  });
  else await mark({...immobilized,conditionStatus:'stunned',duration:h.stun??(mode==='tail'?1:3),unit:'rounds',
    effectName:'Basilisco · atordoado',useKey:'basilisk-stun:'+source,creatureState:{kind:'basilisk-stun',source,whisper},
    effectNote:mode==='tail'&&h.grip!==false?'Um novo golpe forte do Basilisco pode agarrar este alvo.':'Atordoado por '+(h.stun??(mode==='tail'?1:3))+' rodada(s).'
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
    const rest=stage.rest??1,penalty=stage.penalty??4,slow=stage.slow??50;
    const remaining=state.endsAt+rest*86400-now;
    if(!rest||remaining<=0)return;
    const speed=Math.max(0,Number(actor.system.vb)||0);
    await applyMarker(actor,source,{reviewedLevel:1,effectName:'Olhar Mortal · recuperação',
      useKey:'olhar-mortal-recuperacao',duration:remaining,unit:'seconds',combatModifier:-penalty,
      influenceSkill:{attributes:['FOR','FIS','AGI'],value:-penalty},resourceMode:'bonuses',
      bonuses:speed&&slow?[{attribute:'VB',value:-Math.ceil(speed*slow/100)}]:[],
      effectNote:'Penalidade física de '+penalty+' e redução de '+slow+'% da velocidade na recuperação.'
    },null,effect.id,stage.whisper,{clock:state.clock,endsAt:state.endsAt+rest*86400});
    return;
  }
  if(stage.kind==='medusa-poison'){
    const elapsed=Math.min(now,state.endsAt??now)-stage.started;
    const ticks=Math.min(stage.limit??3,Math.max(0,Math.floor(elapsed/(3600*(stage.hours??1)))));
    const key='system.'+resource(actor,'ef')+'.value';
    if(ticks>stage.ticks&&!actor.statuses.has(defeated(CONFIG))){
      await actor.update({[key]:foundry.utils.getProperty(actor,key)-(stage.loss??5)*(ticks-stage.ticks)});
      await effect.update({[root+'.creatureState.ticks']:ticks});
    }
    if(expired&&stage.lethal!==false&&!actor.statuses.has(defeated(CONFIG)))await actor.toggleStatusEffect(defeated(CONFIG),{active:true});
    return;
  }
  if(now<until||actor.statuses.has(defeated(CONFIG)))return;
  if(stage.kind==='cockatrice-beak'){
    await effect.update({[root+'.creatureState.nextAt']:now+15*(stage.repeat??1)});
    if(await resist(actor,stage.force,'Física',stage.whisper))await effect.delete();
  }
  if(stage.kind==='basilisk-grip'){
    const key='system.'+resource(actor,'ef')+'.value',value=foundry.utils.getProperty(actor,key);
    const rounds=Math.floor((now-until)/15)+1;
    await effect.update({[root+'.creatureState.nextAt']:until+rounds*15});
    if(Number.isFinite(value))await actor.update({[key]:Math.max(-16,value-(stage.drain??5)*rounds)});
  }
}

export function creatureStateData(stage,now){
  return {...stage,started:now,nextAt:now+15*(stage.repeat??1)};
}
