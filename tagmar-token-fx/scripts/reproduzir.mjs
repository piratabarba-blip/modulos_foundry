import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {grantCopiedSpell} from './magia-copiada.mjs';
import {preparationSeconds} from './ritual-time.mjs';
import {castConfiguration} from './cast-rules.mjs';

const key='nearbySpellImprints';
const status='flags.'+MODULE_ID+'.castRequest.status';
const esc=value=>foundry.utils.escapeHTML(String(value));
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const clock=()=>({tagmar:calendarNow(game),world:game.time.worldTime});
const age=(row,now)=>{
  const elapsed=Number.isFinite(row.tagmar)&&Number.isFinite(now.tagmar)?now.tagmar-row.tagmar:now.world-row.world;
  return Number.isFinite(elapsed)&&elapsed>=0?elapsed:Infinity;
};
const usesReproduction=actor=>actor?.items.some(item=>item.type==='Magia'&&fold(item.name)==='reproduzir');
function point(token){
  if(!token)return null;
  const visual=token.object?.center;
  return visual?{x:visual.x,y:visual.y}:{x:token._source.x+token.width*token.parent.grid.size/2,
    y:token._source.y+token.height*token.parent.grid.size/2};
}
const isRitualOrPrayer=source=>{
  const origin=fold(source.flags?.tagmarSync?.acquisitionList);
  const label=String(source.system.evocacao??'')+' '+String(source.system.efeito??source.system.descricao??'').replace(/<[^<>]*>/gu,' ').slice(0,250);
  return /\bsacerdotes?\b/u.test(origin)||/evocacao\s*:\s*ritual|^\s*ritual\b/u.test(fold(label));
};

export function weakenedLevel(levels,original,seconds,fx){
  if(!Number.isFinite(seconds)||seconds<0||fx&&seconds>=fx.repeatLimit)return null;
  const offset=levels.indexOf(original),drops=fx?
    fx.repeatLoss+fx.repeatStep*Math.max(0,Math.floor(seconds/fx.repeatEvery)-fx.repeatGrace):Math.max(1,Math.floor(seconds/15));
  return offset>=drops?levels[offset-drops]:null;
}

function spellPoints(scene,config,request,result){
  if(['point','circle','cone','ray'].includes(config?.shape)||request.kind==='field'){
    const origins=request.kind==='field'?request.points:[request.origin];
    if(origins?.length&&origins.every(row=>Number.isFinite(row?.x)&&Number.isFinite(row?.y)))return origins;
  }
  const rows=result?.getFlag(MODULE_ID,'castResults')??[];
  const applied=new Set(rows.filter(row=>row.applied||row.damageApplied).map(row=>row.tokenUuid));
  const ids=request.targets?.length?request.targets:[request.targetId??request.sourceId];
  const tokens=ids.map(id=>scene.tokens.get(id)).filter(token=>token&&(!rows.length||applied.has(token.uuid)));
  return tokens.map(point).filter(Boolean);
}

export async function observeReproducibleCast(message,{resolved=false}={}){
  const request=message.getFlag(MODULE_ID,'castRequest');
  if(!request?.itemUuid||!request.sceneId||!Number.isInteger(request.effectLevel)||!Number.isInteger(request.karmaSpent))return;
  const scene=game.scenes.get(request.sceneId);
  if(!scene)return;
  const observers=new Map(scene.tokens.filter(token=>usesReproduction(token.actor)).map(token=>[token.actor.uuid,token.actor]));
  if(!observers.size)return;
  const spell=await fromUuid(request.itemUuid);
  const lab=fxEnabled();
  if(spell?.type!=='Magia'||spell.getFlag(MODULE_ID,'copiedSpell')||(!lab&&isRitualOrPrayer(spell))||fold(spell.name)==='reproduzir')return;
  const config=castConfiguration(spell,request.effectLevel,request.variant);
  if(config.innatePower)return;
  const outcome=game.messages.find(row=>row.getFlag(MODULE_ID,'sourceRequestId')===message.id&&row.getFlag(MODULE_ID,'castRequest')?.status==='done')??message;
  if(!resolved&&outcome.getFlag(MODULE_ID,'castRequest')?.status!=='done'||/impediu a evoca|interrompeu a evoca/iu.test(outcome.content))return;
  const native=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
  const levels=[...new Set(native.spellEffectLevels(spell))].sort((a,b)=>a-b);
  const at=clock(),limit=levels.indexOf(request.effectLevel);
  if(limit<(lab?0:1))return;
  const delay=preparationSeconds(spell,request.effectLevel,config);
  const points=spellPoints(scene,config,request,outcome);
  if(!points.length)return;
  for(const observer of observers.values()){
    const prior=observer.getFlag(MODULE_ID,key)??[];
    if(prior.some(row=>row.cast===message.id))continue;
    const recent=prior.filter(row=>age(row,at)<row.validSeconds).slice(-29);
    await observer.setFlag(MODULE_ID,key,[...recent,{
      cast:message.id,item:spell.uuid,name:spell.name,scene:scene.id,level:request.effectLevel,levels,
      amount:request.karmaSpent,delay,points,validSeconds:lab?86400:15*(limit+1),...at
    }]);
  }
}

function nearby(source,scene,fx,level){
  const basis=point(source),pixels=scene.grid.size/scene.grid.distance*(fx?.reach??2),at=clock();
  return (source.actor.getFlag(MODULE_ID,key)??[]).filter(row=>row.scene===scene.id&&!row.used&&age(row,at)<row.validSeconds&&
    (!fx||row.level<=level)&&weakenedLevel(row.levels,row.level,age(row,at),fx)&&
    (fx?.limited===false||row.points.some(where=>Math.hypot(where.x-basis.x,where.y-basis.y)<=pixels+0.001)));
}

export async function reproduceCast({item,c,record,source,scene,message,karma,pay,applyMarker}){
  const fx=typeof c.reproduceSpell==='object'?c.reproduceSpell:null;
  const matches=nearby(source,scene,fx,c.reviewedLevel);
  if((fx?.action??c.reproduceSpell)==='list'){
    const parts=matches.map(row=>'• '+row.name+' '+row.level+' · '+row.amount+' Karma · código '+row.cast+
      ' · resultará no efeito '+weakenedLevel(row.levels,row.level,age(row,clock()),fx));
    await message.update({[status]:'done',content:'<p>'+esc(parts.join('\n')||'Não há resíduo disponível para este nível e alcance.').replaceAll('\n','<br>')+'</p>'});
    return;
  }
  const target=String(record.subject).trim();
  const found=matches.filter(row=>row.cast===target||fold(row.name)===fold(target));
  if(found.length!==1)throw Error('Escolha um resíduo único pelo código exibido em Consultar resíduos.');
  const original=found[0];
  if(!karma)throw Error('Informe o Karma da reprodução.');
  if((!fx&&c.reviewedLevel!==original.level)||Number(item.system.nivel)<original.level||(fx?.repeatPrice!==false&&karma.spent!==original.amount))
    throw Error('Use Reproduzir '+original.level+' e gaste exatamente '+original.amount+' de Karma, igual ao original.');
  const spell=await fromUuid(original.item);
  if(!spell||spell.type!=='Magia'||(!fx&&isRitualOrPrayer(spell)))throw Error('A evocação original precisa continuar cadastrada e não pode ser ritual ou milagre.');
  const seconds=age(original,clock()),effectLevel=weakenedLevel(original.levels,original.level,seconds,fx);
  if(!effectLevel)throw Error('As vibrações já não permitem reproduzir nenhum efeito.');
  await message.update({[status]:'running'});
  const life=fx?.repeatStep?Math.min(fx.repeatLimit,fx.repeatEvery*(fx.repeatGrace+1+Math.floor((original.levels.indexOf(original.level)-fx.repeatLoss)/fx.repeatStep))):fx?.repeatLimit;
  const replayTime=fx?(fx.repeatSource?original.delay??preparationSeconds(spell,original.level):fx.repeatDelay):undefined;
  const window=fx?.repeatWindow||Math.max(1,Math.ceil(Math.min(original.validSeconds,life??Infinity)-seconds));
  const {effect}=await grantCopiedSpell(item,spell,effectLevel,{level:c.reviewedLevel,title:'Reproduzir',seconds:window+(replayTime??0),uses:fx?.copyUses??1,
    replayTime,copyEditor:fx?.repeatEdited,
    prepaidForce:karma.nominal??karma.spent
  },source.object,message,applyMarker);
  const updated=(item.actor.getFlag(MODULE_ID,key)??[]).map(row=>row.cast===original.cast?{...row,used:true}:row);
  try{await pay(item.actor,karma,{['flags.'+MODULE_ID+'.'+key]:updated});}
  catch(error){await effect.delete();throw error;}
  await message.update({[status]:'done',content:'<p>'+esc(original.name)+' '+effectLevel+
    ' está na aba Magia com '+(fx?.copyUses??1)+' uso(s). Escolha os novos alvos.</p>'});
}
