import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {center} from './resistance-areas.mjs';
import {fieldExposureStamp} from './persistent-fields.mjs';
import {rollSkillRank} from './seducao-effects.mjs';

const path='flags.'+MODULE_ID+'.',status=path+'castRequest.status';
const eruption='duneBeastLeap',grip='dune-beast-grip',prone='dune-beast-prone';
const esc=text=>foundry.utils.escapeHTML(String(text));
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const active=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const round=scene=>fieldExposureStamp(scene,0);
const current=()=>calendarNow(game)??game.time.worldTime;
const ordinaryArmor=doc=>doc.type==='Defesa'&&doc.system.equipado===true&&!doc.flags?.tagmarSync?.magical&&!doc.getFlag(MODULE_ID,'magicalArmor')&&
  !(Number(doc.system.bonus_magico)>0)&&['L','M','P'].includes(doc.system.defesa_base?.tipo);
const outdoor=new Set(['CD','DE','DI','EL','CE','CDE','CDV','CEL']);
const effectsBy=(actor,kind,source)=>actor.effects.filter(effect=>active(effect)&&timer(effect)?.creatureState?.kind===kind&&
  (!source||timer(effect).creatureState.source===source));
const contact=(scene,a,b)=>a&&b?Math.hypot(a.x-b.x,a.y-b.y)*scene.grid.distance/scene.grid.size:Infinity;

function creatureItem(actor,query,fingerprint){
  return actor?.type==='NPC'&&actor.items.find(doc=>doc.type==='Magia'&&fold(doc.name)===query&&
    spellFingerprint(doc.system.efeito?.trim()||doc.system.descricao)===fingerprint);
}
export const chimeraPower=actor=>creatureItem(actor,'quimera efeitos especiais','1090:62c5ac923581248e');
const duneSettings=i=>fxEnabled()?i?.getFlag(MODULE_ID,'dimensionSettings')?.[1]:undefined;
export const duneBeastPower=actor=>creatureItem(actor,'besta das dunas efeitos especiais','1234:40ed917f0ac01baf')||
  (fxEnabled()&&actor?.items?.find(i=>i.type==='Magia'&&fold(i.name)==='besta das dunas efeitos especiais'&&
   spellFingerprint(i.system.efeito?.trim()||i.system.descricao)==='1234:40ed917f0ac01baf'&&duneSettings(i)?.duneTerm));
const isOutsider=actor=>actor&&(
  actor.getFlag(MODULE_ID,'nativePlane')?actor.getFlag(MODULE_ID,'nativePlane')!=='material':
    outdoor.has(actor.flags?.tagmarSync?.categoryCode)||['extraplanar','elemental','demonio','enviado'].includes(fold(actor.getFlag(MODULE_ID,'bodyClassification')?.kind))
);
export function creatureSpecialModes(weapon){
  const name=fold(weapon.name);
  const dune=duneBeastPower(weapon.actor);
  if(dune&&name.includes(fold(duneSettings(dune)?.duneAttack??'mordida')))return 'dune-beast';
  return null;
}
const inform=(message,summary)=>message.update({[status]:'done',content:'<p>'+esc(summary)+'</p>'});
const uuidOf=(scene,actor)=>scene.tokens.find(token=>token.actor?.uuid===actor.uuid)?.uuid;

export async function resolveDuneLeap({item,source,scene,request,message}){
  if(!duneBeastPower(item.actor))throw Error('Este bote pertence à Besta das Dunas.');
  const point=request.origin,from=center(source),s=duneSettings(item),meters=s?.reach??10;
  if(!point||!scene.dimensions.rect.contains(point.x,point.y)||!from||s?.limited!==false&&contact(scene,point,from)>meters+0.001)
    throw Error('Escolha o destino dentro do mapa.'+(s?.limited===false?'':' Alcance de '+meters+' m.'));
  if(s?.duneOnce!==false&&source.getFlag(MODULE_ID,eruption)?.round===round(scene))throw Error('A Besta das Dunas já saltou nesta rodada.');
  const x=point.x-source.width*scene.grid.size/2,y=point.y-source.height*scene.grid.size/2;
  const rect=scene.dimensions.sceneRect;
  if(s&&rect&&(x<rect.x||y<rect.y||x+source.width*scene.grid.size>rect.right||y+source.height*scene.grid.size>rect.bottom))throw Error('Posicione o token inteiro dentro da cena.');
  await source.update({x:Math.round(x),y:Math.round(y),[path+eruption]:{round:round(scene),used:false}},
    {animate:false,tagmarFxForcedMovement:true});
  await inform(message,'Salto da Besta das Dunas. O primeiro impacto com a mordida pode derrubar o alvo.');
}
function nextRound(previous,current,wait=1){
  const [priorId,priorRound]=String(previous).split(':'),[curId,curRound]=String(current).split(':');
  return priorId===curId&&Number(curRound)===Number(priorRound)+wait;
}
async function strengthContest(actor,message,strength=2){
  const rank=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
  const force=Number(actor.system.atributos?.FOR),table=game.tagmar.tabela_resol;
  if(!Number.isFinite(force))throw Error('Confira a Força na ficha da vítima.');
  const skill=async(column,label)=>{
    const candidates=table.map(row=>row[0]).filter(n=>n<=column).sort((a,b)=>b-a),level=candidates[0]??-7;
    const roll=await new Roll('1d20').evaluate();
    const color=table.find(row=>row[0]===level)?.[roll.total],score=rank.indexOf(color);
    if(score<0)throw Error('Confira a tabela de testes de Força.');
    await roll.toMessage({whisper:message.whisper,flavor:'Besta das Dunas · '+esc(label)+' · Força '+color});
    return score;
  };
  for(let attempt=0;attempt<12;attempt++){
    const target=await skill(force*4,actor.name),beast=await skill(strength*4,'Besta das Dunas');
    if(target!==beast||force!==strength)return target>beast||target===beast&&force>strength;
  }
  throw Error('O teste de Força permaneceu empatado. A mestragem resolve.');
}
export async function duneBeastAfterHit({weapon,token,beforeEF,beforeEH,result,message,applyMarker}){
  const source=await fromUuid(uuidOf(token.document.parent,weapon.actor)),scene=token.document.parent;
  if(!source||result.critical)return;
  const {actor}=token,suffix=actor.type==='NPC'?'_npc':'';
  const s=duneSettings(duneBeastPower(weapon.actor));
  if(!(actor.system['ef'+suffix].value<beforeEF)&&!(result.percent>=(s?.dunePercent??100)&&actor.system['eh'+suffix].value<beforeEH))return;
  if(actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))return;
  const item=duneBeastPower(weapon.actor),stamp=round(scene),mark=effectsBy(actor,prone,source.uuid)[0];
  if(mark&&nextRound(timer(mark).creatureState.round,stamp,timer(mark).creatureState.wait)){
    const skill=actor.items.find(doc=>doc.type==='Habilidade'&&fold(doc.name)==='escapar');
    if(s?.duneTest!==false&&skill&&await rollSkillRank(skill)>=(s?.duneRank??3)){await mark.delete();return;}
    await mark.delete();
    await applyMarker(actor,item,{reviewedLevel:1,conditionStatus:'restrained',effectName:'Besta das Dunas · sob a areia',
      markerKey:source.uuid,duration:s?.duneTerm??3,unit:'rounds',blocksSpells:s?.duneSpells??true,blocksWeaponAttacks:s?.duneArms??true,blocksMovement:s?.duneMove??true,
      creatureState:{kind:grip,source:source.uuid,...(s?{free:s.duneFree,dead:s.duneDead,rank:s.duneRank,percent:s.dunePercent}:{})},
      effectNote:(s?.duneTerm??3)+' rodadas sob a areia. Escapar, grau '+(s?.duneRank??3)+'. '+(s?.duneDead===false?'A mesa resolve a asfixia.':'Asfixia ao terminar.')
    },token,message.id,message.whisper);
    return;
  }
  const leap=source.getFlag(MODULE_ID,eruption);
  if(leap?.round!==stamp||leap.used)return;
  await source.setFlag(MODULE_ID,eruption,{...leap,used:true});
  if(s?.duneRoll!==false&&await strengthContest(actor,message,s?.duneForce))return;
  await applyMarker(actor,item,{reviewedLevel:1,conditionStatus:'prone',effectName:'Besta das Dunas · derrubado',
    markerKey:source.uuid,duration:(s?.duneWait??1)+1,unit:'rounds',creatureState:{kind:prone,source:source.uuid,round:stamp,wait:s?.duneWait??1},
    effectNote:'Novo impacto em '+(s?.duneWait??1)+' rodada(s) pode arrastar a vítima.'
  },token,message.id,message.whisper);
}
export async function endDuneGripFromHit(target,beforeEF,beforeEH,result){
  if(!duneBeastPower(target.actor)||!target.document?.parent)return;
  const {actor,document:source}=target,suffix=actor.type==='NPC'?'_npc':'';
  const physical=actor.system['ef'+suffix].value<beforeEF;
  for(const token of source.parent.tokens)if(token.actor){
    for(const effect of effectsBy(token.actor,grip,source.uuid)){
      const s=timer(effect).creatureState;
      if(s.free!==false&&(physical||result.percent>=(s.percent??100)&&actor.system['eh'+suffix].value<beforeEH))await effect.delete();
    }
  }
}
export async function rollDuneEscape(item){
  if(item.type!=='Habilidade'||fold(item.name)!=='escapar'||!item.actor)return false;
  const effects=effectsBy(item.actor,grip);
  if(!effects.length)return false;
  const grade=await rollSkillRank(item);
  for(const effect of effects)if(grade>=(timer(effect).creatureState.rank??3))await effect.delete();
  return true;
}
export async function advanceDuneGrip(actor,effect,state,now){
  if(state.creatureState?.kind!==grip)return false;
  const source=await fromUuid(state.creatureState.source);
  if(!source?.actor||source.actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))await effect.delete();
  else if(state.creatureState.dead!==false&&Number.isFinite(state.endsAt)&&now>=state.endsAt)
    await actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
  return true;
}

export async function chimeraAcid({actor,token,item,fx,result,beforeEF,applyMarker,message}){
  const suffix=actor.type==='NPC'?'_npc':'';
  if(!(actor.system['ef'+suffix].value<beforeEF)&&result.percent<(fx?.percent??100))return;
  const armor=fx?.armor===false?[]:actor.items.filter(ordinaryArmor);
  if(armor.length){
    const total=armor.reduce((sum,doc)=>sum+(Number(doc.system.absorcao)||0),0),protection=Number(actor.system.absorcao?.value);
    await actor.updateEmbeddedDocuments('Item',armor.map(doc=>({_id:doc.id,'system.equipado':false,[path+'chimeraCorrosion']:true})));
    if(Number.isFinite(protection)&&total>0&&protection>0)await actor.update({'system.absorcao.value':Math.max(0,protection-total)});
  }
  const amount=fx?.amount??4,rounds=fx?.rounds??4;
  if(!amount||!rounds)return;
  await applyMarker(actor,item,{reviewedLevel:1,markerKey:'chimera-acid',duration:rounds,unit:'rounds',
    effectName:'Quimera · corrosão',effectNote:'Perde '+amount+' EF por rodada. Retire a roupa atingida e remova o efeito para interromper a corrosão.',
    affliction:{amount,interval:15,remaining:rounds}
  },token,message.id,message.whisper);
}
export function registerCarselia(enqueue,isGM,applyMarker){
  // No laboratório, a mesa aplica Carselia aos alvos escolhidos no lugar da classificação automática.
  if(fxEnabled())return;
  const change=(doc)=>{if(!isGM()||!doc?.parent)return;void enqueue(()=>carselia(doc.parent,applyMarker));};
  for(const event of ['createToken','deleteToken'])Hooks.on(event,change);
  Hooks.on('updateToken',(doc,data)=>{if(['x','y','elevation'].some(key=>key in data))change(doc);});
  Hooks.on('canvasReady',canvas=>{if(isGM()&&canvas.scene)void enqueue(()=>carselia(canvas.scene,applyMarker));});
  Hooks.on('preUpdateToken',(token,data,options)=>{
    if(!isOutsider(token.actor)||options.tagmarFxForcedMovement||!['x','y'].some(key=>key in data))return;
    const start=center(token);
    if(!start)return;
    const dest={x:start.x+(data.x??token.x)-token.x,y:start.y+(data.y??token.y)-token.y};
    for(const other of token.parent.tokens){
      if(other.id===token.id||!chimeraPower(other.actor))continue;
      const origin=center(other),previous=contact(token.parent,start,origin),later=contact(token.parent,dest,origin);
      if(later<100&&later+0.001<previous){ui.notifications.warn('A Carselia impede que o extraplanar se aproxime da Quimera.');return false;}
    }
  });
}
async function carselia(scene,applyMarker){
  const sources=scene.tokens.filter(token=>chimeraPower(token.actor)),seen=new Set();
  for(const token of scene.tokens){
    const actor=token.actor;
    if(!actor||seen.has(actor.uuid))continue;
    seen.add(actor.uuid);
    const target=scene.tokens.filter(doc=>doc.actor?.uuid===actor.uuid),affected=isOutsider(actor)&&sources.find(source=>source.actor.uuid!==actor.uuid&&
      target.some(doc=>contact(scene,center(doc),center(source))<100));
    const previous=effectsBy(actor,'carselia');
    if(!affected){
      for(const mark of previous.filter(mark=>timer(mark).creatureState.scene===scene.id))await mark.delete();
      continue;
    }
    if(previous.length)continue;
    const item=chimeraPower(affected.actor);
    await applyMarker(actor,item,{reviewedLevel:1,markerKey:'carselia:'+scene.id,effectName:'Carselia · afaste-se da Quimera',
      effectCondition:'Até sair do raio de 100 m',blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,
      creatureState:{kind:'carselia',scene:scene.id,source:affected.uuid,created:current()},
      effectNote:'Dores impedem ações, exceto fugir imediatamente da Quimera.'
    },token.object??{document:token},null,[]);
  }
}
