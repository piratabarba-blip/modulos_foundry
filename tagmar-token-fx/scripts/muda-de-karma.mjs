import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const key='karmaSeedBeds',day=86400;
const clock=kind=>kind==='world'?game.time.worldTime:calendarNow(game);
const linked=bed=>!bed.editable||globalThis.fromUuidSync?.(bed.caster)?.effects?.some(e=>{
  const t=e.getFlag(MODULE_ID,'spellTimer');
  return !e.disabled&&!t?.expired&&t?.karmaSeedBed===bed.id;
});
const live=bed=>{
  const now=clock(bed.clock);
  return Number.isFinite(now)&&now<bed.endsAt&&bed.balance>0&&linked(bed);
};
const records=scene=>scene?.getFlag(MODULE_ID,key)??[];

export function availableSeedBed(actor,scene=canvas.scene){
  if(!actor||!scene)return null;
  const loc=scene.tokens.filter(token=>token.actor?.uuid===actor.uuid)
    .map(center).filter(Boolean);
  const scale=scene.grid.size/scene.grid.distance;
  const bed=records(scene).filter(entry=>live(entry)&&clock(entry.clock)>=entry.startsAt&&
    entry.members.includes(actor.uuid)&&(entry.area===false||loc.some(p=>Math.hypot(p.x-entry.x,p.y-entry.y)<=(entry.radius*scale)+0.001)))
    .sort((a,b)=>a.endsAt-b.endsAt||a.id.localeCompare(b.id))[0];
  return bed?{scene,bed}:null;
}

export async function prepareSeedDebit(actor,level,draw,next){
  if(draw===0)return next();
  const plan=availableSeedBed(actor);
  if(!plan||plan.bed.id!==level||draw>plan.bed.balance)throw Error('O saldo ou o alcance da Muda de Karma mudou.');
  const {scene,bed}=plan,original=records(scene);
  await scene.setFlag(MODULE_ID,key,original.map(row=>row.id===bed.id?{...row,balance:row.balance-draw}:row));
  try{await next();}
  catch(error){await scene.setFlag(MODULE_ID,key,original);throw error;}
  if(draw===bed.balance){
    const caster=bed.editable?globalThis.fromUuidSync?.(bed.caster):scene.tokens.get(bed.sourceId)?.actor;
    const effect=caster?.effects.find(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.karmaSeedBed===bed.id);
    if(effect)await effect.delete();
  }
}

export async function sowKarmaSeedBed({item,c,request,source,scene,targetIds,message,karmaCost,applyMarker,pay}){
  const rule=c.karmaSeedBed,scale=scene.grid.size/scene.grid.distance;
  const radius=request.amount,{x,y}=request.origin;
  if(!karmaCost||!Number.isSafeInteger(radius)||radius<1||radius>rule.radius)
    throw Error('Confira o Karma e o raio informado para a Muda.');
  const rect=canvas.dimensions.sceneRect;
  if(x<rect.x||y<rect.y||x>=rect.right||y>=rect.bottom)throw Error('Posicione o centro dentro da cena.');
  const others=targetIds.filter(id=>id!==source.id).map(id=>scene.tokens.get(id)?.actor?.uuid);
  if(others.length>rule.companions||others.some(uuid=>!uuid)||new Set(others).size!==others.length||others.includes(item.actor.uuid))
    throw Error('Confira os companheiros autorizados para este nível.');
  if((!rule.editable||rule.single)&&game.scenes.some(scene=>records(scene).some(bed=>bed.caster===item.actor.uuid&&live(bed))))
    throw Error('O evocador já tem uma Muda de Karma plantada ou ativa.');
  const rest=rule.editable?rule.rest:30;
  const blocked=rest>0&&records(scene).some(bed=>{
    const now=clock(bed.clock);
    return Number.isFinite(now)&&now<bed.plantedAt+rest*day&&Math.hypot(bed.x-x,bed.y-y)<(radius+bed.radius)*scale;
  });
  if(blocked)throw Error('A área sobrepõe um plantio feito há menos de '+rest+' dias.');
  const calendar=calendarNow(game),kind=calendar===null?'world':'tagmar';
  const plantedAt=clock(kind),startsAt=rule.editable&&!rule.dawn?plantedAt+rule.delay:(Math.floor(plantedAt/day)+1)*day;
  const endsAt=startsAt+(rule.editable?rule.seconds:c.duration*day),id=message.id;
  const germination=rule.editable&&!rule.dawn?(rule.delay?' Germina em '+rule.delay+' s.':' Germinação imediata.'):' Germina no início do dia seguinte.';
  const bed={id,...(rule.editable?{editable:true,area:rule.area,rest}:{}),caster:item.actor.uuid,sourceId:source.id,clock:kind,plantedAt,startsAt,endsAt,x,y,
    radius,balance:rule.balance,members:[item.actor.uuid,...others]};
  const status='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[status]:'running'});
  try{
    await pay(item.actor,karmaCost);
    await scene.setFlag(MODULE_ID,key,[...records(scene).filter(entry=>clock(entry.clock)<entry.plantedAt+Math.max(30,entry.rest??0,rest)*day||live(entry)),bed]);
    await applyMarker(item.actor,item,{...c,...(rule.editable?{markerKey:id}:{}),karmaSeedBed:id,effectName:'Muda de Karma '+c.reviewedLevel,
      effectNote:c.effectNote+germination+' Raio plantado: '+radius+' m.'},
    source.object,id,message.whisper,{clock:kind,endsAt,scenePoint:{sceneId:scene.id,x,y}});
    await message.update({[status]:'done',content:'<p>Muda plantada · '+radius+' m · '+bed.balance+' de Karma compartilhado.'+germination+'</p>'});
  }catch(error){await message.update({[status]:'interrupted'});throw error;}
}
