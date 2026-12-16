import {MODULE_ID} from './core.mjs';
import {center} from './resistance-areas.mjs';
import {calendarNow} from './timers.mjs';
import {fieldExposureStamp} from './persistent-fields.mjs';
import {placeArea} from './area-preview.mjs';
import {absorbElement} from './elemental-protection.mjs';
import {applyAmuletLoss} from './amulet.mjs';

const flag='pyromancyFields', status='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const clock=data=>data.clock==='world'?game.time.worldTime:calendarNow(game);
const fields=scene=>scene.getFlag(MODULE_ID,flag)??[];
const unit=scene=>scene.grid.size/scene.grid.distance;
const gmIds=()=>game.users.filter(user=>user.isGM).map(user=>user.id);
const live=data=>!data.canceled&&clock(data)<data.ends;
const esc=value=>foundry.utils.escapeHTML(String(value));
const norm=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const shape=(point,size)=>({type:'rectangle',x:point.x-size/2,y:point.y-size/2,width:size,height:size,rotation:0});
const paths=()=>game.scenes.contents.flatMap(scene=>fields(scene).map(data=>({scene,data})));
const ready=token=>['NPC','Personagem'].includes(token.actor?.type)&&!token.actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead');
const extents=(token,data)=>({x:((data?.size??1)*unit(token.parent)+token.width*token.parent.grid.size)/2,
  y:((data?.size??1)*unit(token.parent)+token.height*token.parent.grid.size)/2});
function touching(_scene,point,token,data){
  const at=ready(token)&&center(token);
  if(!at)return false;
  const half=extents(token,data);
  return Math.abs(point.x-at.x)<half.x-0.001&&Math.abs(point.y-at.y)<half.y-0.001;
}
const closeBy=(point,token,range)=>{
  const origin=center(token),scale=unit(token.parent);
  return origin&&scale>0&&distance(point,origin)<=range*scale+0.001;
};

const lightData=(point,data)=>({x:Math.round(point.x),y:Math.round(point.y),rotation:0,
  config:{bright:1,dim:2,color:'#e88a41',alpha:0.32,attenuation:0.6,animation:{type:'torch',speed:3,intensity:3}},
  flags:{[MODULE_ID]:{pyromancyLight:data.id}}});

async function setShape(scene,data,points,fuel){
  let created=[];
  try{
    created=await scene.createEmbeddedDocuments('AmbientLight',points.map(point=>lightData(point,data)));
    const region=scene.regions.get(data.region);
    if(!region)throw Error('A região da chama já não existe.');
    await region.update({shapes:points.map(point=>shape(point,(data.size??1)*unit(scene)))});
    const next={...data,points,fuel,lights:created.map(light=>light.id)};
    await scene.setFlag(MODULE_ID,flag,fields(scene).map(entry=>entry.id===data.id?next:entry));
  }catch(error){
    if(created.length)await scene.deleteEmbeddedDocuments('AmbientLight',created.map(light=>light.id));
    throw error;
  }
  const old=data.lights.filter(id=>scene.lights.get(id)?.getFlag(MODULE_ID,'pyromancyLight')===data.id);
  if(old.length)await scene.deleteEmbeddedDocuments('AmbientLight',old);
}

async function finish(scene,data,normal=false){
  await scene.setFlag(MODULE_ID,flag,fields(scene).filter(entry=>entry.id!==data.id));
  const region=scene.regions.get(data.region);
  if(region)await region.delete();
  const lights=scene.lights.filter(light=>light.getFlag(MODULE_ID,'pyromancyLight')===data.id);
  if(normal&&data.fuel)for(const light of lights)await light.unsetFlag(MODULE_ID,'pyromancyLight');
  else if(lights.length)await scene.deleteEmbeddedDocuments('AmbientLight',lights.map(light=>light.id));
  const actor=await fromUuid(data.owner);
  const effect=actor?.effects.find(entry=>timer(entry)?.pyromancy===data.id);
  if(effect&&!effect.disabled)await effect.delete();
}

function validatePoint(scene,source,point,range){
  if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y)||!closeBy(point,source,range)||
    !scene.dimensions.rect.contains(point.x,point.y))throw Error('A forma deve permanecer dentro do alcance e do mapa.');
}

const controls='<p><label><input type=checkbox data-pyro-fuel> A nova forma está em contato com combustível</label></p>'+
  '<button type=button data-pyro-shape>Redesenhar a chama no mapa</button>'+
  '<button type=button data-pyro-stop>Encerrar manipulação</button>';

export async function invokePyromancy({item,c,scene,source,request,record,message,karma,pay,applyMarker}){
  const policy=c.pyromancy,parts=String(record?.subject??'').split('|').map(norm);
  if(parts.length!==2||!['existente','criar'].includes(parts[0])||!['com combustivel','sem combustivel'].includes(parts[1])||
    parts[0]==='criar'&&!policy.create)throw Error('Informe existente ou criar | com combustível ou sem combustível. Confira no FX se o nível permite criar fogo.');
  if(!karma)throw Error('Confira o Karma.');
  const point=request.origin;
  validatePoint(scene,source,point,c.range);
  const calendar=calendarNow(game),now=calendar??game.time.worldTime;
  const data={id:message.id,owner:item.actor.uuid,source:source.id,item:item.uuid,
    clock:calendar===null?'world':'tagmar',ends:now+15*(policy.pyroTime??10),size:2*(c.distance||0.5),pointLimit:policy.pyroPoints??12,started:game.time.worldTime,range:c.range,damage:policy.damage,
    direct:policy.direct,hits:{},lights:[],points:[],fuel:false,whisper:message.whisper};
  if(scene.tokens.some(token=>touching(scene,point,token,data))){
    await pay(item.actor,karma);
    await message.update({[status]:'done',content:'<p>Piromanipulação se desfez ao tentar colocar a chama sobre uma criatura.</p>'});
    return;
  }
  let region;
  try{
    [region]=await scene.createEmbeddedDocuments('Region',[{name:item.name,color:'#e68143',
      visibility:CONST.REGION_VISIBILITY.ALWAYS,shapes:[shape(point,data.size*unit(scene))]}]);
    data.region=region.id;
    await scene.setFlag(MODULE_ID,flag,[...fields(scene),data]);
    await setShape(scene,data,[point],parts[1]==='com combustivel');
    await applyMarker(item.actor,item,{...c,markerKey:data.id,pyromancyState:data.id,
      effectNote:'Controle a forma pelo cartão. Contato com a chama aplica '+data.damage+' de dano'+(data.direct?' direto na EF.':'.')},
      source.object,data.id,message.whisper,{clock:data.clock,endsAt:data.ends});
    if(!item.actor.effects.some(effect=>timer(effect)?.pyromancy===data.id))throw Error('Registre a manipulação na ficha.');
    await pay(item.actor,karma);
  }catch(error){
    if(region)await finish(scene,data);
    throw error;
  }
  await message.update({[status]:'done',content:'<p>Piromanipulação '+c.reviewedLevel+' · toque na chama causa '+data.damage+' de dano'+
    (data.direct?' direto na EF.':'.')+'</p>'+controls});
}

export async function pyroAction({item,sender,request,message}){
  const scene=game.scenes.get(request.sceneId),data=scene&&fields(scene).find(entry=>entry.id===request.original);
  if(!data||!live(data)||item?.uuid!==data.item||!sender||!item.actor.testUserPermission(sender,'OWNER'))
    throw Error('A chama já não está sob controle.');
  if(request.mode==='stop'){
    await finish(scene,data,true);
  }else if(request.mode==='shape'){
    const source=scene.tokens.get(data.source),points=request.points;
    if(!source||source.actor.uuid!==data.owner||source.actor.statuses.has('unconscious')||!Array.isArray(points)||
      !points.length||points.length>(data.pointLimit??12))throw Error('A forma exige concentração e de 1 a '+(data.pointLimit??12)+' pontos.');
    for(const point of points)validatePoint(scene,source,point,data.range);
    if(scene.tokens.some(token=>points.some(point=>touching(scene,point,token,data)))){
      await finish(scene,data);
      await message.update({[status]:'done',content:'<p>As chamas mágicas se desfizeram ao tentar atingir uma criatura diretamente.</p>'});
      return;
    }
    await setShape(scene,data,points,request.fuel===true);
  }else throw Error('Ação de Piromanipulação desconhecida.');
  await message.update({[status]:'done',content:'<p>Piromanipulação · '+(request.mode==='stop'?'encerrada.':'forma alterada.')+'</p>'});
}

function crossing(a,b,point,half){
  let start=0,end=1;
  for(const axis of ['x','y']){
    const min=point[axis]-half[axis]+0.001,max=point[axis]+half[axis]-0.001;
    const delta=b[axis]-a[axis];
    if(!delta){
      if(a[axis]<min||a[axis]>max)return false;
      continue;
    }
    const enter=(min-a[axis])/delta,leave=(max-a[axis])/delta;
    start=Math.max(start,Math.min(enter,leave));
    end=Math.min(end,Math.max(enter,leave));
    if(start>end)return false;
  }
  return true;
}

async function contact(scene,data,token,from){
  if(!live(data)||!ready(token))return;
  const point=center(token),half=extents(token,data);
  if(!point||!data.points.some(origin=>crossing(from??point,point,origin,half)))return;
  const current=fieldExposureStamp(scene,data.started);
  if(data.hits[token.id]===current)return;
  const next={...data,hits:{...data.hits,[token.id]:current}};
  await scene.setFlag(MODULE_ID,flag,fields(scene).map(entry=>entry.id===data.id?next:entry));
  const actor=token.actor,result=await absorbElement(actor,'fire',data.damage);
  if(result.damage>0){
    if(data.direct){
      const path='system.'+(actor.type==='NPC'?'ef_npc':'ef')+'.value';
      const ef=foundry.utils.getProperty(actor,path);
      if(!Number.isFinite(ef))throw Error('Confira a EF da ficha.');
      await actor.update(applyAmuletLoss(actor,{[path]:ef-result.damage}));
    }else await actor._aplicarDano({valor:result.damage,isCura:false,curaTipo:null,isCritico:false},token.object??token);
  }
  await ChatMessage.create({whisper:token.hidden?gmIds():data.whisper,content:'<p>'+esc(token.name)+
    ' tocou a chama de Piromanipulação. Dano aplicado '+result.damage+(data.direct?' na EF.':'.')+'</p>'});
}

const previousPosition=new Map();
export function registerPyromancy(enqueue,isGM){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const {scene,data} of paths()){
        const actor=await fromUuid(data.owner);
        const effect=actor?.effects.find(entry=>timer(entry)?.pyromancy===data.id);
        if(!effect||effect.disabled||!live(data)){
          await finish(scene,data,true);
        }
      }
    });
  };
  Hooks.on('updateWorldTime',sweep);
  const remember=token=>previousPosition.set(token.uuid,center(token));
  Hooks.on('canvasReady',()=>{
    previousPosition.clear();
    for(const scene of game.scenes)for(const token of scene.tokens)remember(token);
    sweep();
  });
  Hooks.on('deleteActiveEffect',effect=>{if(timer(effect)?.pyromancy)sweep();});
  Hooks.on('preUpdateToken',(token,changes)=>{
    if(isGM()&&fields(token.parent).length&&('x' in changes||'y' in changes))previousPosition.set(token.uuid,center(token));
  });
  Hooks.on('updateToken',(token,changes)=>{
    if(!isGM()||!('x' in changes||'y' in changes))return;
    const from=previousPosition.get(token.uuid);
    remember(token);
    if(!fields(token.parent).length)return;
    void enqueue(async()=>{for(const data of fields(token.parent))await contact(token.parent,data,token,from);});
  });
  Hooks.on('deleteToken',token=>previousPosition.delete(token.uuid));
  Hooks.on('createToken',token=>{
    remember(token);
    if(isGM()&&fields(token.parent).length)void enqueue(async()=>{
      for(const data of fields(token.parent))await contact(token.parent,data,token,null);
    });
  });
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const shape=html.querySelector('[data-pyro-shape]'),stop=html.querySelector('[data-pyro-stop]');
    if(!shape||!stop)return;
    const send=async(mode,points=[])=>{
      const request=message.getFlag(MODULE_ID,'castRequest');
      const item=request&&await fromUuid(request.itemUuid);
      if(!item?.isOwner||canvas.scene?.id!==request.sceneId)return;
      await ChatMessage.create({whisper:[...new Set([game.user.id,...gmIds()])],content:'<p>Ajustando Piromanipulação.</p>',
        flags:{[MODULE_ID]:{castRequest:{kind:'pyromancy-action',status:'pending',itemUuid:request.itemUuid,sceneId:request.sceneId,
          original:message.id,mode,points,fuel:html.querySelector('[data-pyro-fuel]').checked}}}});
    };
    stop.addEventListener('click',()=>send('stop'));
    shape.addEventListener('click',async()=>{
      const request=message.getFlag(MODULE_ID,'castRequest');
      const item=request&&await fromUuid(request.itemUuid);
      if(!item?.isOwner||canvas.scene?.id!==request.sceneId)return;
      const current=fields(canvas.scene).find(x=>x.id===message.id),limit=current?.pointLimit??12;
      const count=await foundry.applications.api.DialogV2.prompt({window:{title:'Forma da chama'},
        content:'<label>Quantidade de pontos no mapa <input name="count" type="number" value="1" min="1" max="'+limit+'" required></label>',
        ok:{label:'Posicionar',callback:(_event,button)=>button.form.elements.count.valueAsNumber},
        rejectClose:false});
      if(!Number.isInteger(count)||count<1||count>limit)return;
      const points=[];
      for(let i=0;i<count;i++){
        const area=await placeArea({shape:'circle',distance:(current?.size??1)/2},{canvas,PIXI,document,Hooks,
          notify:()=>ui.notifications.info('Posicione a chama '+(i+1)+' de '+count+'. Esc cancela a alteração.')});
        if(!area||area.sceneId!==request.sceneId)return;
        points.push(area.origin);
      }
      await send('shape',points);
    });
  });
}

