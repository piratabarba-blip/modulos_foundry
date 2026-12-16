import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {secondsFor} from './cast-rules.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const flag='peaceAreas';
const status='flags.'+MODULE_ID+'.castRequest.status';
const list=scene=>scene?.getFlag(MODULE_ID,flag)??[];
const time=clock=>clock==='world'?game.time.worldTime:calendarNow(game);
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const primary=()=>game.users.filter(user=>user.active&&user.isGM).sort((a,b)=>a.id.localeCompare(b.id))[0];
const ellipse=(point,radius)=>[{type:'ellipse',x:point.x,y:point.y,radiusX:radius,radiusY:radius}];
const inUse=(scene,area)=>(time(area.clock)===null||area.endsAt>time(area.clock))&&
  (!(area.mobile||area.personal)||scene.tokens.has(area.sourceId));
const active=scene=>list(scene).filter(area=>inUse(scene,area));

function covers(scene,area,token){
  if(!token?.actor||token.parent.id!==scene.id||!['Personagem','NPC'].includes(token.actor.type))return false;
  if(area.personal)return token.id===area.sourceId;
  const point=center(token);
  const origin=area.mobile?center(scene.tokens.get(area.sourceId)):area.origin;
  return Boolean(point&&origin&&Math.hypot(point.x-origin.x,point.y-origin.y)<=area.radius*scene.grid.size/scene.grid.distance+0.001);
}

async function removeAreas(scene,removed){
  if(!removed.length)return;
  const ids=new Set(removed.map(area=>area.id));
  await scene.setFlag(MODULE_ID,flag,list(scene).filter(area=>!ids.has(area.id)));
  const regions=removed.map(area=>area.regionId).filter(id=>scene.regions.has(id));
  if(regions.length)await scene.deleteEmbeddedDocuments('Region',regions);
  for(const area of removed){
    const actor=await fromUuid(area.caster);
    const effect=actor?.effects?.find(entry=>timer(entry)?.markerKey==='peace-area-'+area.id);
    if(effect)await effect.delete();
  }
}

export function preparePeaceArea(c,scene,source,amount,force){
  const clock=calendarNow(game)===null?'world':'tagmar';
  const settings=c.peaceArea,origin=center(source),radius=settings.ritual?amount:settings.radius;
  const max=settings.edited?settings.radius:10;
  if(settings.edited&&settings.force>0)force=settings.force;
  const scale=scene.grid.size/scene.grid.distance,endsAt=time(clock)+secondsFor(c);
  if(!origin||!Number.isFinite(scale)||scale<=0||!Number.isFinite(endsAt)||!Number.isFinite(force)||
    !Number.isInteger(radius)||radius<0||radius>max||(c.peaceArea.ritual&&radius===0))throw Error('Confira o raio, a escala e a FA de Área de Paz.');
  return {origin,radius,scale,clock,endsAt,force,sourceId:source.id,caster:source.actor.uuid,
    ...(settings.edited?{roll:settings.roll,perRound:settings.perRound,breakAttack:settings.breakAttack,breakSpell:settings.breakSpell}:{}),
    mobile:!!c.peaceArea.mobile,personal:radius===0,ritual:!!c.peaceArea.ritual,saves:{}};
}

export async function createPeaceArea(item,c,scene,source,plan,message,applyMarker){
  const id=message.id;
  const area={...plan,id};
  if(!area.personal){
    const [region]=await scene.createEmbeddedDocuments('Region',[{name:'Área de Paz',color:'#d8bc70',
      visibility:CONST.REGION_VISIBILITY.ALWAYS,shapes:ellipse(area.origin,area.radius*area.scale),
      flags:{[MODULE_ID]:{peaceArea:id}}}]);
    area.regionId=region.id;
  }
  try{
    await scene.setFlag(MODULE_ID,flag,[...list(scene),area]);
    await applyMarker(item.actor,item,{...c,markerKey:'peace-area-'+id,
      effectNote:c.effectNote+(area.ritual&&!c.dunePeace?' Materiais: '+(c.peaceArea.price??5)*area.radius+' moedas de ouro.':'')},
    source.object,message.id,message.whisper);
  }catch(error){
    if(list(scene).some(row=>row.id===id))await removeAreas(scene,[area]);
    else if(area.regionId)await scene.deleteEmbeddedDocuments('Region',[area.regionId]);
    throw error;
  }
  return area.personal?'Protege somente o sacerdote.':(area.mobile?'Área móvel':'Área fixa')+' de '+area.radius+' m.';
}

export function peaceRelevant(scene,source,targets,attack,spell){
  return active(scene).some(area=>(attack||spell)&&covers(scene,area,source)||
    attack&&targets.some(token=>covers(scene,area,token)));
}

export async function enforcePeace(scene,source,targets,{attack,spell,whisper}){
  if(!source?.actor||!peaceRelevant(scene,source,targets,attack,spell))return new Set();
  await removeAreas(scene,active(scene).filter(area=>covers(scene,area,source)&&
    (attack&&area.breakAttack!==false||spell&&area.breakSpell!==false)));
  const blocked=new Set();
  if(!attack)return blocked;
  const combat=game.combats.find(entry=>entry.round>0&&entry.scene?.id===scene.id);
  const round=combat?combat.id+':'+combat.round:null;
  const attacker=source.actor.isToken?'token-'+source.id:'actor-'+source.actor.id;
  const areas=structuredClone(list(scene));
  let changed=false;
  for(const area of areas){
    if(!inUse(scene,area)||area.roll===false||covers(scene,area,source))continue;
    const protectedTargets=targets.filter(token=>covers(scene,area,token));
    if(!protectedTargets.length)continue;
    const previous=round&&area.perRound!==false&&area.saves[attacker];
    let success=previous?.round===round?previous.success:undefined;
    if(success===undefined){
      const result=await spellResistance(source.actor,area.force,'Magía',{whisper,token:source});
      if(typeof result?.success!=='boolean')throw Error('Confira a RM contra a Área de Paz.');
      success=result.success;
      if(round&&area.perRound!==false){
        for(const [uuid,save] of Object.entries(area.saves))if(save.round!==round)delete area.saves[uuid];
        area.saves[attacker]={round,success};
        changed=true;
      }
    }
    if(!success)for(const token of protectedTargets)blocked.add(token.id);
  }
  if(changed)await scene.setFlag(MODULE_ID,flag,areas);
  return blocked;
}

export async function preflightPeace(item,source,targets){
  const attack=item.type==='Combate',spell=item.type==='Magia';
  const scene=source?.parent;
  if(!scene||!peaceRelevant(scene,source,targets,attack,spell))return true;
  const gm=primary();
  if(!gm)throw Error('A Área de Paz precisa de um mestre conectado para resolver a ação.');
  const message=await ChatMessage.create({user:game.user.id,whisper:[...new Set([gm.id,game.user.id])],
    content:'<p>Conferindo Área de Paz.</p>',flags:{[MODULE_ID]:{castRequest:{
      status:'pending',kind:'peace-preflight',itemUuid:item.uuid,sceneId:scene.id,sourceId:source.id,
      targets:targets.map(token=>token.id)
    }}}});
  for(let i=0;i<120;i++){
    const result=message.getFlag(MODULE_ID,'castRequest')?.status;
    if(result==='done')return true;
    if(result==='blocked')return false;
    if(result==='rejected')throw Error('O mestre recusou a ação na Área de Paz.');
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  throw Error('A verificação da Área de Paz ainda não terminou.');
}

export async function resolvePeacePreflight(item,scene,source,request,message){
  if(!source?.actor||source.actor.uuid!==item.actor.uuid||!['Magia','Combate'].includes(item.type))throw Error('Ação inválida na Área de Paz.');
  const targets=[...new Set(request.targets??[])].map(id=>scene.tokens.get(id)).filter(Boolean);
  const blocked=await enforcePeace(scene,source,targets,{attack:item.type==='Combate',spell:item.type==='Magia',whisper:message.whisper});
  await message.update({[status]:blocked.size?'blocked':'done',content:blocked.size?
    '<p>A Área de Paz impediu o ataque.</p>':'<p>Ação liberada pela Área de Paz.</p>'});
}

export function registerPeaceAreas(enqueue){
  const master=()=>primary()?.id===game.user.id;
  const refresh=()=>{
    if(master())enqueue(async()=>{for(const scene of game.scenes)await removeAreas(scene,list(scene).filter(area=>!inUse(scene,area)));});
  };
  Hooks.on('updateWorldTime',refresh);
  Hooks.on('updateSetting',setting=>{if(setting.key?.startsWith('tagmar-calendario.'))refresh();});
  Hooks.on('deleteToken',refresh);
  Hooks.on('ready',refresh);
  Hooks.on('updateToken',(token,changes)=>{
    if(!master()||!['x','y','width','height'].some(key=>Object.hasOwn(changes,key)))return;
    enqueue(async()=>{
      const scene=token.parent;
      for(const area of active(scene).filter(row=>row.mobile&&row.sourceId===token.id)){
        const region=scene.regions.get(area.regionId),point=center(token);
        if(region&&point)await region.update({shapes:ellipse(point,area.radius*area.scale)});
      }
    });
  });
  Hooks.on('deleteActiveEffect',effect=>{
    const key=timer(effect)?.markerKey;
    if(!master()||!key?.startsWith('peace-area-'))return;
    enqueue(async()=>{for(const scene of game.scenes)await removeAreas(scene,list(scene).filter(area=>'peace-area-'+area.id===key));});
  });
}
