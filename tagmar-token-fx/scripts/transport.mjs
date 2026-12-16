import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {center} from './resistance-areas.mjs';
import {calendarNow} from './timers.mjs';
import {checkDimensionalWards} from './dimensional-wards.mjs';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const rectContains=(scene,point)=>Number.isFinite(point?.x)&&Number.isFinite(point?.y)&&scene.dimensions.sceneRect.contains(point.x,point.y);
const flag='transportPortals';
const clock=type=>type==='world'?game.time.worldTime:calendarNow(game);
const scaleFor=scene=>scene.grid.size/scene.grid.distance;
const clockType=()=>calendarNow(game)===null?'world':'tagmar';
const normalize=value=>String(value??'').trim().replace(',','.');

function height(actor){
  const match=normalize(actor.system.altura).match(/^([0-9]+(?:\.[0-9]+)?)\s*(cm|m)?$/i);
  if(!match)return NaN;
  return Number(match[1])/(match[2]?.toLowerCase()==='cm'?100:1);
}
function weight(actor){
  return Number(normalize(actor.system.peso).replace(/\s*kg$/i,''));
}

export function nativeDimensionalChoice(item,tier,reviewedTiers){
  if(![5,7].includes(tier))return null;
  return item.actor.items.find(i=>i.type==='Magia'&&i.name.normalize('NFC').toLowerCase()==='transporte dimensional'&&reviewedTiers(i)?.includes(tier));
}

export function prepareTransport(scene,source,c,request,sender){
  const rule=c.transport;
  if(!rule)return null;
  const scale=scaleFor(scene),origin=center(source),dest=request.origin;
  if(!Number.isFinite(scale)||scale<=0||!origin||!rectContains(scene,dest))throw Error('Escolha um destino dentro da cena.');
  const tooFar=(a,b)=>rule.limitDistance!==false&&distance(a,b)>rule.distance*scale+0.001;
  const ids=Array.isArray(request.targets)?[...new Set(request.targets)]:[];
  if(rule.kind==='portal'){
    const entry=request.transitPoint;
    if(!rectContains(scene,entry)||distance(entry,dest)<0.01)throw Error('Escolha duas entradas distintas dentro da cena.');
    if(tooFar(entry,dest))throw Error('Separe as entradas por até '+rule.distance+' m.');
    checkDimensionalWards(scene,origin,{origin:dest,summonPoints:[entry]});
    return {rule,entry,dest,scale};
  }
  const entry=rule.kind==='mist'?request.transitPoint:origin;
  if(!rectContains(scene,entry))throw Error('Escolha a partida dentro da cena.');
  if(rule.kind==='mist'&&rule.limitSource!==false&&distance(entry,origin)>(rule.sourceRange??30)*scale+0.001)
    throw Error('Posicione as brumas a até '+(rule.sourceRange??30)+' m do evocador.');
  if(tooFar(entry,dest))throw Error('O destino deve estar a até '+rule.distance+' m do ponto de partida.');
  const objects=rule.kind==='object'||rule.objects;
  const tokens=rule.kind==='self'?[source]:ids.map(id=>scene.tokens.get(id));
  const maximum=rule.maxTargets??(rule.unlimitedTargets||objects&&rule.kind==='mist'?Infinity:1);
  if(!tokens.length||tokens.length>maximum||tokens.some(token=>!token?.actor||token.hidden&&!sender.isGM))
    throw Error(Number.isFinite(maximum)?'Marque até '+maximum+' token(s) elegíveis nesta cena.':'Marque os tokens nesta cena.');
  if(new Set(tokens.map(token=>token.actor.uuid)).size!==tokens.length)throw Error('Marque apenas um token por ficha.');
  const eligible=[],rejected=[];
  let totalWeight=0;
  for(const token of tokens){
    const current=center(token),at=rule.kind==='mist'?rule.radius??20:rule.limitSource===false?Infinity:rule.sourceRange??2;
    if(rule.kind!=='self'&&(!current||distance(current,entry)>at*scale+0.001)){rejected.push(token.name+' fora do alcance');continue;}
    if(rule.maxHeight){
      const size=height(token.actor);
      if(!Number.isFinite(size)||size<=0||size>rule.maxHeight){rejected.push(token.name+' com altura ausente ou acima do limite');continue;}
    }
    if(objects){
      const mass=rule.checkWeight===false?0:weight(token.actor);
      if(!token.actor.testUserPermission(sender,'OWNER')||rule.checkWeight!==false&&(!Number.isFinite(mass)||mass<=0||mass>rule.maxWeight)){
        rejected.push(token.name+' sem controle ou acima do limite de peso');continue;
      }
      totalWeight+=mass;
    }
    eligible.push({token,resist:rule.rm!==false&&!objects&&rule.kind!=='self'&&token.id!==source.id});
  }
  if(!eligible.length)throw Error('Nenhum alvo elegível. '+rejected.join('. '));
  if(totalWeight>rule.maxWeight)throw Error('Os objetos juntos ultrapassam '+rule.maxWeight+' kg.');
  destinations(scene,dest,eligible.map(({token})=>token));
  checkDimensionalWards(scene,origin,{origin:dest,summonPoints:[entry,...eligible.map(({token})=>center(token))]});
  return {rule,dest,eligible,rejected,scale};
}

function destinations(scene,point,tokens){
  const origin=center(tokens[0]),frame=scene.dimensions.sceneRect;
  const size=scene.grid.size;
  return tokens.map((token,i)=>{
    const relative=center(token);
    const dx=i?(relative.x-origin.x):0,dy=i?(relative.y-origin.y):0;
    const offset=Math.hypot(dx,dy)<=size*1.5?{x:dx,y:dy}:{x:(i%3)*size,y:Math.floor(i/3)*size};
    const x=Math.round(point.x+offset.x-token.width*size/2),y=Math.round(point.y+offset.y-token.height*size/2);
    if(x<frame.x||y<frame.y||x+token.width*size>frame.right||y+token.height*size>frame.bottom)
      throw Error('O destino deve acomodar todos os tokens na cena.');
    return {_id:token.id,x,y};
  });
}

export async function applyTransport(scene,plan,fa,whisper){
  const {rule,dest}=plan;
  if(rule.kind==='portal'){
    const time=clockType(),current=clock(time);
    const id=foundry.utils.randomID();
    const diameter=rule.diameter??2,rounds=rule.rounds??2,radius=diameter/2;
    const ends=[plan.entry,dest],portals=scene.getFlag(MODULE_ID,flag)??[];
    const regions=await scene.createEmbeddedDocuments('Region',ends.map(({x,y},index)=>({
      name:'Portal dimensional '+(index+1),color:'#789bdf',
      visibility:CONST.REGION_VISIBILITY.ALWAYS,
      shapes:[{type:'ellipse',x,y,radiusX:plan.scale*radius,radiusY:plan.scale*radius}],
      flags:{[MODULE_ID]:{transportPortal:id}}
    })));
    try{await scene.setFlag(MODULE_ID,flag,[...portals,{id,time,until:current+15*rounds,radius,ends,regionIds:regions.map(region=>region.id)}]);}
    catch(error){await scene.deleteEmbeddedDocuments('Region',regions.map(region=>region.id));throw error;}
    return 'Portal de '+diameter+' m de diâmetro criado por '+rounds+' rodada(s).';
  }
  const moved=[];
  for(const {token,resist} of plan.eligible){
    if(resist){
      const roll=await spellResistance(token.actor,fa,'Magía',{whisper,token:token});
      if(typeof roll?.success!=='boolean')throw Error('Confira a RM do alvo.');
      if(roll.success){plan.rejected.push(token.name+' resistiu');continue;}
    }
    moved.push(token);
  }
  if(moved.length)await scene.updateEmbeddedDocuments('Token',destinations(scene,dest,moved),{animate:false,tagmarTransit:true});
  return (moved.length?moved.map(token=>token.name).join(', ')+' · transporte concluído.':'Nenhum alvo foi transportado.')+
    (plan.rejected.length?' '+plan.rejected.join('. ')+'.':'');
}

export function registerPortals(enqueue,primaryGM){
  const positions=new Map();
  Hooks.on('canvasReady',canvas=>{for(const token of canvas.scene.tokens)positions.set(token.uuid,center(token));});
  Hooks.on('createToken',token=>positions.set(token.uuid,center(token)));
  Hooks.on('deleteToken',token=>positions.delete(token.uuid));
  Hooks.on('updateToken',(token,changes,options)=>{
    if(!['x','y'].some(key=>Object.hasOwn(changes,key)))return;
    const previous=positions.get(token.uuid),point=center(token);
    positions.set(token.uuid,point);
    if(primaryGM()?.id!==game.user.id||options.tagmarTransit)return;
    enqueue(async()=>{
      const scene=token.parent,scale=scaleFor(scene);
      if(!point||!Number.isFinite(scale)||scale<=0)return;
      for(const portal of scene.getFlag(MODULE_ID,flag)??[]){
        if(clock(portal.time)>=portal.until)continue;
        const radius=(portal.radius??1)*scale;
        const index=portal.ends.findIndex(end=>distance(end,point)<=radius+0.001);
        if(index<0||previous&&distance(portal.ends[index],previous)<=radius+0.001)continue;
        const destination=portal.ends[1-index];
        try{checkDimensionalWards(scene,point,{origin:destination});}
        catch(error){ui.notifications.warn(error.message);return;}
        await scene.updateEmbeddedDocuments('Token',destinations(scene,destination,[token]),{animate:false,tagmarTransit:true});
        return;
      }
    });
  });
  const expire=()=>{if(primaryGM()?.id===game.user.id)enqueue(async()=>{
    for(const scene of game.scenes){
      const rows=scene.getFlag(MODULE_ID,flag)??[];
      const expired=rows.filter(row=>Number.isFinite(clock(row.time))&&clock(row.time)>=row.until);
      if(!expired.length)continue;
      const ids=expired.flatMap(row=>row.regionIds??[]).filter(id=>scene.regions.get(id)?.getFlag(MODULE_ID,'transportPortal'));
      if(ids.length)await scene.deleteEmbeddedDocuments('Region',ids);
      await scene.setFlag(MODULE_ID,flag,rows.filter(row=>!expired.includes(row)));
    }
  });};
  Hooks.on('updateWorldTime',expire);
  Hooks.on('updateSetting',setting=>{if(setting.key?.startsWith('tagmar-calendario.'))expire();});
}
