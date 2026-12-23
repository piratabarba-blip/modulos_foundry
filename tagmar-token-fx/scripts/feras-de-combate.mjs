import {techniqueKind} from './technique-identity.mjs';
import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {center} from './resistance-areas.mjs';
import {fieldExposureStamp} from './persistent-fields.mjs';
import {calendarNow} from './timers.mjs';
import {rollSkillRank} from './seducao-effects.mjs';
import {reconcileWeatherFields} from './weather-fields.mjs';

import {curseRule} from './curse-editor.mjs';
import {catalogueSpellData} from './catalogue-spell-data.mjs';

const root='flags.'+MODULE_ID+'.',status=root+'castRequest.status';
const surgeKey='bruteEnergy',sizeKey='bruteOriginalSize',reductionKey='bruteReduction',deathKey='fullyDisintegrated';
const houndKey='cerberusStrikes',gripKind='cerberus-grip',headKey='cerberusKnockedHeads',visionKey='combatBeastVision';
const esc=value=>foundry.utils.escapeHTML(String(value));
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const now=()=>calendarNow(game)??game.time.worldTime;
const stamp=scene=>fieldExposureStamp(scene,0);
const actorField=(actor,key)=>key+(actor.type==='NPC'?'_npc':'');
const value=(actor,key)=>Number(actor.system[actorField(actor,key)]?.value);
const maximum=(actor,key)=>Number(actor.system[actorField(actor,key)]?.max);
const at=(actor,key)=>'system.'+actorField(actor,key)+'.value';
const location=actor=>game.scenes.contents.flatMap(scene=>scene.tokens.contents).filter(doc=>doc.actor?.uuid===actor.uuid);
const report=(message,text)=>message.update({[status]:'done',content:'<p>'+esc(text)+'</p>'});
const alive=actor=>!actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')&&value(actor,'ef')>-16;
const min=(a,b)=>Math.min(a,b);
const profiles=new Map([
  ['<brutamontes efeitos especiais>',['brute','923:2541f2cd3cfb10ea']],
  ['<cerberus efeitos especiais>',['hound','2792:f716ed328075418b']]
]);
const adjusted=i=>fxEnabled()?i?.getFlag(MODULE_ID,'dimensionSettings')?.[1]:undefined;
const bruteFX=actor=>adjusted(battleBeast(actor)?.item);
export function battleBeast(actor){
  if(!actor?.items||actor.type!=='NPC'&&!fxEnabled())return null;
  for(const item of actor.items){
    if(item.type!=='Magia')continue;
    const row=profiles.get(fold(item.name));
    if(row&&(actor.type==='NPC'||row[0]==='brute'&&adjusted(item)?.bruteTerm)&&spellFingerprint(item.system.efeito?.trim()||item.system.descricao)===row[1])return {kind:row[0],item};
  }
  return null;
}
export const isBrute=actor=>battleBeast(actor)?.kind==='brute';
export const isHound=actor=>battleBeast(actor)?.kind==='hound';
const inBattle=actor=>game.combats.find(combat=>combat.started&&combat.combatants.some(row=>row.actor?.uuid===actor.uuid));
export function battleBeastWeapon(item){
  if(item.type!=='Combate'||item.system.tipo==='MAG'||item.flags?.tagmarSync?.healTarget)return null;
  const profile=battleBeast(item.actor),name=fold(item.name);
  if(profile?.kind==='brute'&&name.includes('punh'))return 'brute-punch';
  if(profile?.kind==='hound'){
    if(/mordid/u.test(name))return 'hound-bite';
    if(/patada|patas/u.test(name))return 'hound-paw';
    if(/cauda/u.test(name))return 'hound-tail';
  }
  return null;
}
export function bruteSpellWard(actor,item,c){
  if(!isBrute(actor)||bruteFX(actor)?.bruteDirect===false||item.type!=='Magia'||c.nonmagicalPower||!['targets','touch-choice'].includes(c.targetMode))return null;
  return 'imunidade do Brutamontes a magias diretas';
}
export function bruteReduce(actor,damage){
  if(damage<=0||!isBrute(actor))return damage;
  const percent=Number(actor.getFlag(MODULE_ID,reductionKey)??bruteFX(actor)?.brutePct)||0;
  return damage-Math.floor(damage*percent/100);
}
export function bruteOrdinaryCritical(actor,result,baseDamage){
  if(isBrute(actor)&&bruteFX(actor)?.bruteCrit!==false&&result.color==='cinza')Object.assign(result,{critical:false,color:'azul',percent:100,damage:baseDamage});
  return result;
}
function readChange(data,key){
  return data[key]??foundry.utils.getProperty(data,key);
}
function writeChange(data,key,value){
  if(Object.hasOwn(data,key))data[key]=value;
  else foundry.utils.setProperty(data,key,value);
}
function protectBrute(actor,changes,options){
  if(options.tagmarFxBruteAdjustment||!isBrute(actor)||actor.getFlag(MODULE_ID,deathKey))return;
  const combat=inBattle(actor),previous=actor.getFlag(MODULE_ID,surgeKey),s=bruteFX(actor);
  const hp=at(actor,'ef'),hero=at(actor,'eh'),max='system.'+actorField(actor,'ef')+'.max';
  const rawBody=readChange(changes,hp),body=Number.isFinite(rawBody)?(s?.bruteAlive===false?rawBody:Math.max(-15,rawBody)):value(actor,'ef');
  const rawHero=readChange(changes,hero),loss=Number.isFinite(rawHero)?Math.max(0,value(actor,'eh')-rawHero):0;
  if(Number.isFinite(rawBody)&&rawBody<body)writeChange(changes,hp,body);
  if(!loss&&!(previous?.remaining>0&&body<value(actor,'ef')))return;
  const base=previous?.base??maximum(actor,'ef'),cap=s?.bruteConvert===false?0:s?.bruteCap===0?Infinity:Math.max(0,(s?.bruteCap??310)-base);
  const oldBonus=previous?.bonus??0,remaining=Math.max(0,(previous?.remaining??0)-Math.max(0,value(actor,'ef')-body));
  const addition=min(loss,Math.max(0,cap-oldBonus));
  const boost={base,bonus:oldBonus+addition,remaining:remaining+addition,giant:!!previous?.giant||s?.bruteGrow!==false&&rawHero===0,
    battle:combat?.id??previous?.battle??null,ends:combat?null:previous?.ends??now()+(s?.bruteWait??3600)};
  if(addition){
    writeChange(changes,hp,body+addition);
    writeChange(changes,max,base+boost.bonus);
  }
  writeChange(changes,root+surgeKey,boost);
}
async function reflectBruteSize(actor,large){
  for(const token of location(actor)){
    const saved=token.getFlag(MODULE_ID,sizeKey);
    if(large&&!saved){
      const p=center(token),width=token.width*2,height=token.height*2,unit=token.parent.grid.size;
      const xo=Math.round(p.x-width*unit/2),yo=Math.round(p.y-height*unit/2);
      if(token.parent.dimensions.rect.contains(xo,yo)&&token.parent.dimensions.rect.contains(xo+width*unit-1,yo+height*unit-1))
        await token.update({x:xo,y:yo,width,height,[root+sizeKey]:{width:token.width,height:token.height}},{tagmarFxForcedMovement:true});
    }else if(!large&&saved){
      const p=center(token),unit=token.parent.grid.size;
      await token.update({...saved,x:Math.round(p.x-saved.width*unit/2),y:Math.round(p.y-saved.height*unit/2),
        [root+'-='+sizeKey]:null},{tagmarFxForcedMovement:true});
    }
  }
}
async function lowerBrute(actor,state){
  await actor.update({[at(actor,'ef')]:Math.max(-15,min(state.base,value(actor,'ef')-state.remaining)),
    ['system.'+actorField(actor,'ef')+'.max']:state.base,[root+'-='+surgeKey]:null},{tagmarFxBruteAdjustment:true});
  await reflectBruteSize(actor,false);
}
const grips=(target,source)=>target.effects.filter(effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired&&timer(effect)?.creatureState?.kind===gripKind&&
  (!source||timer(effect).creatureState.source===source.actor.uuid));
const houndCache=new WeakMap();
function houndSettings(actor,key){
  if(!fxEnabled())return;
  const power=battleBeast(actor);
  if(power?.kind!=='hound')return;
  const item=power.item,edits=item.getFlag(MODULE_ID,'curseEdits');
  let entry=houndCache.get(item);
  if(!entry||entry.edits!==edits){
    const base=catalogueSpellData['<cérberus efeitos especiais>']['2792:f716ed328075418b'];
    entry={edits,modes:curseRule(item,base).levels[1].variants};
    houndCache.set(item,entry);
  }
  return entry.modes[key]?.houndFx;
}
const gripSettings=e=>timer(e).creatureState.fx;
const holding=source=>source.parent.tokens.some(token=>token.actor&&grips(token.actor,source).length);
const houndStamp=source=>{
  const data=source.actor.getFlag(MODULE_ID,houndKey),round=stamp(source.parent);
  return data?.round===round?data:{round,bites:0,paws:0,punches:0,tail:0,mode:null,struck:[]};
};
function houndHeadCount(actor){
  return Math.max(0,3-(Number(actor.getFlag(MODULE_ID,headKey))||0));
}
export async function reserveBattleBeastAttack(source,item,target){
  const kind=battleBeastWeapon(item);
  if(!kind)return;
  const ledger=houndStamp(source),next={...ledger};
  if(kind.startsWith('hound')&&houndSettings(item.actor,'charge')){
    if(kind==='hound-paw')next.paws++;
    if(kind==='hound-bite')next.bites++;
    if(kind==='hound-tail')next.tail++;
    await source.actor.setFlag(MODULE_ID,houndKey,next);
    return;
  }
  if(kind==='brute-punch'){
    const max=bruteFX(item.actor)?.bruteBlows??4;
    if(max&&ledger.punches>=max)throw Error('Limite de golpes nesta rodada: '+max+'.');
    next.punches++;
  }else if(kind==='hound-tail'){
    if(ledger.tail||!ledger.rear)throw Error('A cauda só pode responder a um ataque recebido pelas costas nesta rodada.');
    next.tail++;
  }else if(ledger.mode==='charge'){
    if(target?.id!==ledger.target||(kind==='hound-paw'?(ledger.paws||ledger.bites):(!ledger.paws||ledger.bites)))
      throw Error('A carga permite uma patada seguida de Mordida com Ataque Oportuno contra o mesmo alvo.');
    if(kind==='hound-paw')next.paws++;else next.bites++;
  }else if(kind==='hound-paw'){
    if(ledger.mode==='bite'||ledger.paws>=2)throw Error('Neste turno escolha duas patadas ou mordidas.');
    next.mode='paw';next.paws++;
  }else{
    if(ledger.mode==='paw'||ledger.bites>=houndHeadCount(item.actor)-Number(holding(source)))throw Error('As cabeças livres já foram utilizadas.');
    next.mode='bite';next.bites++;
  }
  await source.actor.setFlag(MODULE_ID,houndKey,next);
}
const techTotal=(actor,name)=>Number(actor.items.find(doc=>techniqueKind(doc)===name)?.system?.fa)||0;
export function houndAttackColumn(source,item,target){
  const kind=battleBeastWeapon(item);
  if(!kind||!kind.startsWith('hound')||!target?.actor)return 0;
  const state=houndStamp(source);
  const charge=state.chargeFx;
  const fury=item.actor.effects.find(e=>!e.disabled&&!timer(e)?.expired&&timer(e)?.creatureState?.kind==='cerberus-fury');
  const bonus=fury?timer(fury).creatureState.fx?.bonus??0:0;
  if(state.mode==='charge'&&state.target===target.id){
    if(kind==='hound-paw'&&(!charge||state.paws<=1))return bonus+(charge?.factor??2)*techTotal(item.actor,'charge')+(charge?.paw??0);
    if(kind==='hound-bite'&&(!charge||state.bites<=1))return bonus+(charge?.opportunity===false?0:techTotal(item.actor,'opportunity'))+(charge?.bite??0);
  }
  const grip=kind==='hound-bite'&&grips(target.actor,source)[0];
  return bonus+(grip?(gripSettings(grip)?.advantage??5):0);
}
const strong=(target,body,hero,result)=>value(target.actor,'ef')<body||result.percent>=100&&value(target.actor,'eh')<hero;
function rear(source,target){
  const a=center(source),b=center(target);
  if(!a||!b||a.x===b.x&&a.y===b.y)return false;
  const angle=Math.atan2(b.x-a.x,a.y-b.y)*180/Math.PI;
  return Math.abs((angle-Number(source.rotation)+540)%360-180)>90;
}
export async function reactHoundHit(source,target,body,hero,result){
  if(!isHound(target.actor)||!target.document?.parent)return;
  const ledger=houndStamp(target.document);
  if(rear(target.document,source))await target.actor.setFlag(MODULE_ID,houndKey,{...ledger,rear:true});
  for(const doc of target.document.parent.tokens)if(doc.actor)
    for(const effect of grips(doc.actor,target.document)){
      const g=gripSettings(effect);
      if(g?.hit!==false&&(value(target.actor,'ef')<body||result.percent>=(g?.percent??100)&&value(target.actor,'eh')<hero))await effect.delete();
    }
}
export async function houndAfterHit({weapon,token,source,beforeEF,beforeEH,result,message,applyMarker}){
  source??=location(weapon.actor).find(doc=>doc.parent===token.document.parent);
  if(!source||!alive(token.actor))return;
  const ledger=houndStamp(source),kind=battleBeastWeapon(weapon),item=battleBeast(weapon.actor).item,fx=ledger.chargeFx;
  if(!fx&&!strong(token,beforeEF,beforeEH,result))return;
  if(kind==='hound-paw'&&ledger.mode==='charge'&&result.percent>=(fx?.percent??100)&&
    (!fx||fx.fall&&ledger.paws===1&&ledger.target===token.id)){
    const weight=Number(String(token.actor.system.peso).replace(/\s*kg/iu,'').replace(',','.'));
    const mass=Number(String(weapon.actor.system.peso).replace(/\s*kg/iu,'').replace(',','.'));
    if(fx||weight>0&&mass>0&&weight<=mass*2)await applyMarker(token.actor,item,{reviewedLevel:1,conditionStatus:'prone',
      duration:fx?.rounds??1,unit:'rounds',effectName:'Cérberus · derrubado pela carga',effectNote:'A carga devastadora derrubou o alvo.'
    },token,message.id,message.whisper);
  }else if(kind==='hound-bite'&&ledger.mode!=='charge')
    await weapon.actor.setFlag(MODULE_ID,houndKey,{...ledger,struck:[...new Set([...ledger.struck,token.id])]});
}
export function houndEvocationPenalty(actor){
  return actor?Math.max(0,...grips(actor).map(effect=>gripSettings(effect)?.magic??3)):0;
}
export async function tryHoundEscape(item){
  if(item.type!=='Habilidade'||fold(item.name)!=='escapar'||!item.actor)return false;
  const effects=grips(item.actor);
  if(!effects.length)return false;
  const rank=await rollSkillRank(item);
  for(const effect of effects)if(rank>=(gripSettings(effect)?.escape??3))await effect.delete();
  return true;
}
export function houndPerceptionColor(item,color){
  if(!isHound(item.actor)||item.type!=='Habilidade'||item.system.atributo!=='PER'&&fold(item.name)!=='usar os sentidos')return color;
  const rank=['branco','amarelo','laranja','vermelho','azul','roxo'],order=rank.indexOf(color);
  return order>=0?rank[min(order+(houndSettings(item.actor,'vision')?.perception??1),rank.length-1)]:color;
}
export async function markCerberusCritical({actor,token,item,criticalKind,message,applyMarker}){
  if(!isHound(actor)||!alive(actor)||!item||!applyMarker)return;
  const type=fold(criticalKind).toUpperCase(),fx=houndSettings(actor,'critical');
  if(['CD','DESARMADO','COMBATE DESARMADO','SEM ARMA'].includes(type)){
    if(fx?.knock===false)return;
    const count=Number(actor.getFlag(MODULE_ID,headKey))||0;
    await actor.setFlag(MODULE_ID,headKey,min(fx?.heads??3,count+1));
    return;
  }
  if(fx?.lethal===false)return;
  await applyMarker(actor,item,{reviewedLevel:1,markerKey:'cerberus-lethal-critical',duration:fx?.delay??60,unit:'seconds',
    effectName:'Cérberus · ferimento crítico fatal',creatureState:{kind:'cerberus-fatal'},effectNote:'O ferimento será fatal em '+(fx?.delay??60)+' segundos.'
  },token,message.id,message.whisper);
}
export async function advanceHound(actor,state,now){
  if(state.creatureState?.kind!=='cerberus-fatal')return false;
  if(Number.isFinite(state.endsAt)&&now>=state.endsAt&&alive(actor)){
    await actor.update({[at(actor,'ef')]:-16});
    await actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
  }
  return true;
}
async function houndAction({item,c,source,scene,targetIds,message,applyMarker}){
  const {actor}=item,action=c.combatBeast,target=scene.tokens.get(targetIds[0]),ledger=houndStamp(source);
  const fx=c.houndFx;
  if(action==='heads'&&fx){
    await actor.unsetFlag(MODULE_ID,headKey);
    return report(message,'Cabeças em atividade: '+fx.heads+'.');
  }
  if(action==='charge'){
    if(!target?.actor||!fx&&(ledger.mode||ledger.tail||!techTotal(actor,'charge')))throw Error('Marque o alvo e declare a carga antes de atacar.');
    await actor.setFlag(MODULE_ID,houndKey,{...ledger,mode:'charge',target:target.id,...(fx?{chargeFx:fx,paws:0,bites:0}:{})});
    return report(message,'Carga devastadora pronta: patada de abertura e, em seguida, uma mordida com Ataque Oportuno.');
  }
  if(action==='grip'){
    if(fx&&(!target?.actor||grips(target.actor,source).length))throw Error('Marque uma vítima livre.');
    if(!fx&&(!target?.actor||!ledger.struck.includes(target.id)||holding(source)||ledger.bites>=houndHeadCount(actor)))
      throw Error('Marque a vítima de uma mordida forte recente e deixe uma cabeça livre para segurar.');
    await applyMarker(target.actor,item,{reviewedLevel:1,markerKey:source.uuid,effectName:'Cérberus · agarrado',
      ...(fx?.timed?{duration:c.duration,unit:c.unit}:{effectCondition:'Até escapar ou ser solto'}),
      ...(fx?.hold===false?{}:{conditionStatus:'restrained',blocksMovement:true}),
      combatModifier:fx?.combat??-3,influenceSkill:{attributes:['AGI','FOR','FIS'],value:fx?.skill??-3,...(fx?{except:'Escapar'}:{})},
      creatureState:{kind:gripKind,source:actor.uuid,...(fx?{fx}:{})},
      effectNote:'Combate '+(fx?.combat??-3)+', habilidades físicas '+(fx?.skill??-3)+', redução de FA '+(fx?.magic??3)+'. Escapar fica livre.'
    },target.object,message.id,message.whisper);
    return report(message,'Uma cabeça segura a vítima. Ajuste de mordida: '+(fx?.advantage??5)+'.');
  }
  if(action==='release'){
    const effect=target?.actor&&grips(target.actor,source)[0];
    if(!effect)throw Error('Marque a criatura que o Cérberus segura.');
    await effect.delete();
    return report(message,'Vítima solta.');
  }
  if(action==='fury'){
    if(fx){
      const prior=actor.effects.find(e=>!e.disabled&&!timer(e)?.expired&&timer(e)?.creatureState?.kind==='cerberus-fury');
      if(prior){await prior.delete();return report(message,'Fúria encerrada.')}
      await applyMarker(actor,item,{reviewedLevel:1,effectName:'Cérberus · Fúria',markerKey:'cerberus-fury',
        ...(fx.timed?{duration:c.duration,unit:c.unit}:{effectCondition:fx.finish?'Até o fim do combate':'Até desativar'}),
        creatureState:{kind:'cerberus-fury',fx,...(fx.finish?{combat:inBattle(actor)?.id}:{})},
        effectNote:'+'+fx.bonus+' coluna(s) de ataque.'},source.object,message.id,message.whisper);
      return report(message,'Cérberus em Fúria, +'+fx.bonus+' coluna(s).');
    }
    if(value(actor,'ef')>maximum(actor,'ef')/2)throw Error('A Fúria só fica disponível ao atingir metade da EF.');
    const available=actor.items.find(doc=>techniqueKind(doc)==='rage');
    if(!available)throw Error('A técnica Fúria precisa estar na ficha.');
    await applyMarker(actor,item,{reviewedLevel:1,effectName:'Cérberus · Fúria',effectCondition:'Até o término do combate',
      creatureState:{kind:'cerberus-fury',combat:inBattle(actor)?.id},markerKey:message.id,
      effectNote:'O mestre resolve os pontos da técnica Fúria na ficha e a conduta da criatura. Remova o efeito ao término.'
    },source.object,message.id,message.whisper);
    return report(message,'O Cérberus entrou em Fúria.');
  }
  throw Error('Ação de Cérberus desconhecida.');
}
async function switchVision(source,message){
  const prior=source.getFlag(MODULE_ID,visionKey);
  if(prior){
    await source.update({'sight.visionMode':prior.visionMode,'sight.enabled':prior.enabled,[root+'-='+visionKey]:null});
    return report(message,'Visão original restaurada.');
  }
  await source.update({[root+visionKey]:{visionMode:source.sight.visionMode,enabled:source.sight.enabled},
    'sight.visionMode':'darkvision','sight.enabled':true});
  return report(message,isBrute(source.actor)?'Visão térmica ativa. A mesa confirma sinais de calor e barreiras.':'Visão Noturna ativa.');
}
const bruteField=s=>({kind:'earthquake',preparation:0,weight:s.quakeLimit,penalty:s.stormPenalty,physicalDifficulty:s.quakePhysical,onlyGround:s.quakeGround,
  acrobatics:[[s.quakeMedium,3],[s.quakeEasy,2]].filter(([kg])=>kg>0),note:s.note});
async function tremor({item,scene,source,applyMarker,message,weather,rounds=15}){
  const origin=center(source),stampNow=stamp(scene),s=adjusted(item),radius=s?.bruteDist??10;
  rounds=s?.bruteTerm??rounds;
  if(s)weather=bruteField(s);
  if(!origin||!canvas.ready||canvas.scene.id!==scene.id||s?.bruteOnce!==false&&source.getFlag(MODULE_ID,'bruteTremor')===stampNow)return false;
  const c={weatherField:weather,reviewedLevel:1,effectName:'Brutamontes · tremor',distance:radius,duration:rounds,unit:'rounds'};
  await applyMarker(item.actor,item,{reviewedLevel:1,duration:rounds,unit:'rounds',effectName:c.effectName,markerKey:message.id,
    effectNote:'A cada rodada, resolva Acrobacias e o impacto do terreno em até '+radius+' m.'
  },source.object,message.id,message.whisper);
  await scene.setFlag(MODULE_ID,'weatherFields',[...(scene.getFlag(MODULE_ID,'weatherFields')??[]),{
    ...weather,id:message.id,itemUuid:item.uuid,name:c.effectName,img:item.img,level:1,casterUuid:item.actor.uuid,force:Number(item.actor.system.estagio),
    clock:'world',started:game.time.worldTime,endsAt:game.time.worldTime+rounds*15,ready:game.time.worldTime,
    sourceId:source.id,radius,x:origin.x,y:origin.y,inside:[],hits:{},resistance:{},whisper:message.whisper
  }]);
  await source.setFlag(MODULE_ID,'bruteTremor',stampNow);
  await reconcileWeatherFields(scene,applyMarker);
  return true;
}
export async function resolveCombatBeast(ctx){
  const {item,c,source,scene,request,record,sender,message}=ctx,action=c.combatBeast;
  const profile=battleBeast(item.actor);
  if(!profile)throw Error('Confira a ficha da criatura.');
  if(action==='vision')return switchVision(source,message);
  if(profile.kind==='hound')return houndAction(ctx);
  if(action==='reduction'){
    if(sender.isGM&&adjusted(item)&&!record?.subject?.trim()){
      if(item.actor.getFlag(MODULE_ID,reductionKey)!=null)await item.actor.unsetFlag(MODULE_ID,reductionKey);
      return report(message,'Redução inicial restaurada: '+adjusted(item).brutePct+'%.');
    }
    const percent=Number(record?.subject);
    if(!sender.isGM||!Number.isInteger(percent)||percent<0||percent>100)throw Error('O mestre informa a redução em porcentagem, de 0 a 100.');
    await item.actor.setFlag(MODULE_ID,reductionKey,percent);
    return report(message,'Redução de dano registrada: '+percent+'%.');
  }
  if(action==='disintegrated'){
    if(!sender.isGM)throw Error('Só a mestragem pode confirmar a desintegração total.');
    const previous=item.actor.getFlag(MODULE_ID,surgeKey);
    if(previous)await lowerBrute(item.actor,previous);
    await item.actor.update({[root+deathKey]:true,[at(item.actor,'ef')]:-16},{tagmarFxBruteAdjustment:true});
    await item.actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
    return report(message,'Desintegração total confirmada. A alma foi libertada.');
  }
  if(action==='jump'){
    const point=request.origin,start=center(source),scale=scene.grid.size/scene.grid.distance,s=adjusted(item);
    if(!point||!start||s?.limited!==false&&Math.hypot(point.x-start.x,point.y-start.y)>(s?.reach??200)*scale+0.001||
      !scene.dimensions.rect.contains(point.x,point.y))throw Error('Escolha um ponto válido na cena e confira o alcance do salto.');
    await source.update({x:Math.round(point.x-source.width*scene.grid.size/2),y:Math.round(point.y-source.height*scene.grid.size/2)},
      {animate:false,tagmarFxForcedMovement:true,tagmarFxBruteJump:true});
  }
  const s=adjusted(item);
  if(action==='jump'&&s?.bruteJump===false)return report(message,'Salto concluído.');
  const done=await tremor({...ctx,weather:c.bruteTremor});
  return report(message,(action==='jump'?'Salto concluído. ':'')+(done?'Tremor de '+(s?.bruteDist??10)+' m.':'Sem novo tremor nesta rodada.'));
}
export function registerBattleBeasts(enqueue,isGM,applyMarker,weather){
  Hooks.on('preUpdateActor',protectBrute);
  Hooks.on('updateActor',(actor,changes)=>{
    if(!isGM()||!isBrute(actor)||!readChange(changes,root+surgeKey))return;
    const boost=actor.getFlag(MODULE_ID,surgeKey);
    if(boost?.giant)void enqueue(()=>reflectBruteSize(actor,true));
  });
  Hooks.on('updateCombat',(combat,changes)=>{
    const round=Number(changes.round);
    if(!isGM()||!combat.started||!Number.isInteger(round)||round<2)return;
    void enqueue(async()=>{
      const actors=new Map(combat.combatants.filter(row=>row.actor&&isBrute(row.actor)).map(row=>[row.actor.uuid,row.actor]));
      for(const actor of actors.values()){
        const hero=value(actor,'eh'),max=maximum(actor,'eh');
        const regen=bruteFX(actor)?.bruteHeal??1;
        if(regen&&Number.isFinite(hero)&&hero<max&&alive(actor))await actor.update({[at(actor,'eh')]:min(max,hero+regen)});
      }
    });
  });
  const finishBattle=combat=>{
    if(!isGM())return;
    void enqueue(async()=>{
      const candidates=[...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))];
      const actors=new Map(candidates.filter(Boolean).map(actor=>[actor.uuid,actor]));
      for(const actor of actors.values()){
        const context=actor.getFlag(MODULE_ID,surgeKey);
        if(context?.battle===combat.id)await actor.setFlag(MODULE_ID,surgeKey,{...context,battle:null,ends:now()+(bruteFX(actor)?.bruteWait??3600)});
        for(const effect of actor.effects.filter(effect=>timer(effect)?.creatureState?.kind==='cerberus-fury'&&
          timer(effect).creatureState.combat===combat.id))await effect.delete();
      }
    });
  };
  Hooks.on('deleteCombat',finishBattle);
  Hooks.on('updateCombat',(combat,changes)=>{if(Object.hasOwn(changes,'round')&&!combat.started)finishBattle(combat);});
  Hooks.on('updateWorldTime',()=>{
    if(!isGM())return;
    const actors=new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
      .filter(Boolean).map(actor=>[actor.uuid,actor]));
    const expired=[...actors.values()].filter(actor=>Number.isFinite(actor.getFlag(MODULE_ID,surgeKey)?.ends)&&
      actor.getFlag(MODULE_ID,surgeKey).ends<=now());
    if(expired.length)void enqueue(async()=>{
      for(const actor of expired){
        const state=actor.getFlag(MODULE_ID,surgeKey);
        if(Number.isFinite(state?.ends)&&state.ends<=now())await lowerBrute(actor,state);
      }
    });
  });
  Hooks.on('updateToken',(source,changes,options)=>{
    if(!isGM()||options.tagmarFxForcedMovement||options.tagmarFxBruteJump||!isBrute(source.actor)||bruteFX(source.actor)?.bruteAuto===false||
      !['x','y','elevation'].some(key=>key in changes)||source.elevation>0||!canvas.ready||canvas.scene.id!==source.parent.id||
      bruteFX(source.actor)?.bruteOnce!==false&&source.getFlag(MODULE_ID,'bruteTremor')===stamp(source.parent))return;
    void enqueue(async()=>{
      const item=battleBeast(source.actor)?.item;
      if(!item||!alive(source.actor)||adjusted(item)?.bruteOnce!==false&&source.getFlag(MODULE_ID,'bruteTremor')===stamp(source.parent))return;
      const message=await ChatMessage.create({content:'<p>O movimento do Brutamontes faz o chão tremer.</p>'});
      await tremor({item,scene:source.parent,source,applyMarker,message,weather});
    });
  });
}
