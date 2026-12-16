import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const MARK='flags.'+MODULE_ID+'.spellTimer';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const esc=value=>foundry.utils.escapeHTML(String(value));
const elements={thorn:'#51783e',fire:'#dd5626',water:'#4b97b8',earth:'#8d6041',air:'#779fba',ice:'#9ed7e6'};
const eligible=token=>['NPC','Personagem'].includes(token.actor?.type);
const pos=token=>({x:token._source.x,y:token._source.y});
const altitude=token=>Number(token._source.elevation)||0;
const center=token=>{
  const {x,y}=pos(token),size=token.parent.grid.size;
  return {x:x+token.width*size/2,y:y+token.height*size/2};
};
const samePoint=(a,b)=>a.x===b.x&&a.y===b.y;

export function wallSegments(origin,angle,length,shape,scale){
  const radians=angle*Math.PI/180,cos=Math.cos(radians),sin=Math.sin(radians),radius=length/Math.PI;
  const count=Math.ceil(length),points=[];
  for(let i=0;i<=count;i++){
    const t=i/count,arc=t*Math.PI;
    const x=shape==='line'?length*t:shape==='curve'?radius*Math.sin(arc):radius/2*Math.cos(2*arc);
    const y=shape==='line'?0:shape==='curve'?radius*(1-Math.cos(arc)):radius/2*Math.sin(2*arc);
    points.push({x:origin.x+(x*cos-y*sin)*scale,y:origin.y+(x*sin+y*cos)*scale});
  }
  return points.slice(1).map((end,i)=>({start:points[i],end}));
}

function pointDistance(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,squared=dx*dx+dy*dy;
  if(!squared)return Math.hypot(p.x-a.x,p.y-a.y);
  const t=Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.y-a.y)*dy)/squared));
  return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}

function crossesBand(from,to,{start,end},halfWidth){
  const dx=end.x-start.x,dy=end.y-start.y,length=Math.hypot(dx,dy);
  const local=p=>{const x=p.x-start.x,y=p.y-start.y;return [(x*dx+y*dy)/length,(y*dx-x*dy)/length];};
  const a=local(from),b=local(to),limits=[[0,length],[-halfWidth,halfWidth]];
  let first=0,last=1;
  for(const [axis,[min,max]] of limits.entries()){
    const speed=b[axis]-a[axis];
    if(Math.abs(speed)<1e-8){if(a[axis]<min||a[axis]>max)return false;continue;}
    const t1=(min-a[axis])/speed,t2=(max-a[axis])/speed;
    first=Math.max(first,Math.min(t1,t2));
    last=Math.min(last,Math.max(t1,t2));
  }
  return first<=last;
}

function activeWalls(scene){
  const owners=new Map([...game.actors,...scene.tokens.map(token=>token.actor)].filter(Boolean).map(actor=>[actor.uuid,actor]));
  return [...owners.values()].flatMap(actor=>Array.from(actor.effects).flatMap(effect=>{
    const state=timer(effect),wall=state?.spellWall;
    if(!wall||wall.scene!==scene.id||effect.disabled||effect.isSuppressed||state.expired)return [];
    const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
    return Number.isFinite(now)&&now<state.endsAt?[{effect,wall}]:[];
  }));
}

export function prepareWall(scene,source,request,profile,range){
  const scale=scene.grid.size/scene.grid.distance,origin=request.origin,rect=canvas.dimensions.sceneRect;
  if(!Number.isFinite(scale)||scale<=0)throw Error('A cena precisa ter uma escala válida.');
  const from=center(source),segments=wallSegments(origin,request.direction,profile.length,profile.shape,scale);
  const height=altitude(source);
  for(const {start,end} of segments){
    if([start,end].some(point=>!rect.contains(point.x,point.y)||Math.hypot(point.x-from.x,point.y-from.y)>range*scale+0.001))
      throw Error('Toda a extensão da muralha precisa ficar dentro da cena e do alcance.');
    if(scene.tokens.some(token=>eligible(token)&&altitude(token)>=height&&altitude(token)<height+(profile.wallHeight??6)&&
      pointDistance(center(token),start,end)<(profile.wallDepth??3)/2*scale))
      throw Error('A muralha não pode ocupar o espaço de uma criatura com aura.');
  }
  return {...profile,scene:scene.id,height,scale,segments:segments.map(segment=>({...segment,ef:profile.ef}))};
}

function drawingFor(segment,wall,cast,index){
  const {start:a,end:b}=segment,dx=b.x-a.x,dy=b.y-a.y,unit=Math.hypot(dx,dy),width=(wall.wallDepth??3)/2*wall.scale;
  const x=-dy/unit*width,y=dx/unit*width;
  const corners=[{x:a.x+x,y:a.y+y},{x:b.x+x,y:b.y+y},{x:b.x-x,y:b.y-y},{x:a.x-x,y:a.y-y}];
  const minX=Math.min(...corners.map(p=>p.x)),minY=Math.min(...corners.map(p=>p.y));
  return {x:minX,y:minY,
    shape:{type:'p',width:Math.max(1,Math.max(...corners.map(p=>p.x))-minX),height:Math.max(1,Math.max(...corners.map(p=>p.y))-minY),
      points:corners.flatMap(p=>[p.x-minX,p.y-minY])},
    fillType:1,fillColor:elements[wall.element],fillAlpha:0.6,strokeAlpha:0,strokeWidth:0,
    flags:{[MODULE_ID]:{wallCast:cast,wallSegment:index}}};
}

export async function installWall({item,source,message,config,scene,wall,applyMarker}){
  const drawings=await scene.createEmbeddedDocuments('Drawing',wall.segments.map((segment,index)=>drawingFor(segment,wall,message.id,index)));
  try{
    await applyMarker(item.actor,item,{...config,markerKey:message.id,spellWall:{...wall,cast:message.id}},
      source.object,message.id,message.whisper);
    const mark=item.actor.effects.find(effect=>timer(effect)?.spellWall?.cast===message.id);
    if(!mark)throw Error('O tempo da muralha não pôde ser registrado.');
    return mark;
  }catch(error){
    await scene.deleteEmbeddedDocuments('Drawing',drawings.map(entry=>entry.id));
    throw error;
  }
}

export async function damageWall(effect,index,damage,element){
  const state=timer(effect),wall=state?.spellWall,scene=game.scenes.get(wall?.scene);
  const entry=scene&&activeWalls(scene).find(entry=>entry.effect.id===effect.id&&entry.effect.parent.uuid===effect.parent.uuid);
  if(!entry||!Number.isSafeInteger(index)||!Number.isSafeInteger(damage)||damage<=0||!wall.segments[index])
    throw Error('Confira o trecho e o dano já resolvido contra Defesa L0.');
  if(wall.element!=='thorn'&&element===wall.element)return {immune:true,ef:wall.segments[index].ef};
  const segments=wall.segments.map((segment,i)=>i===index?{...segment,ef:Math.max(0,segment.ef-damage)}:segment);
  const ef=segments[index].ef;
  await effect.update({[MARK+'.spellWall.segments']:segments});
  if(!ef){
    const drawing=scene.drawings.find(doc=>doc.getFlag(MODULE_ID,'wallCast')===wall.cast&&doc.getFlag(MODULE_ID,'wallSegment')===index);
    if(drawing)await drawing.update({fillAlpha:0.19});
  }
  return {immune:false,ef};
}

export function crossingWalls(token,destination){
  if(!eligible(token))return [];
  const from=center(token),initial=pos(token),to={x:from.x+destination.x-initial.x,y:from.y+destination.y-initial.y};
  if(samePoint(from,to))return [];
  return activeWalls(token.parent).flatMap(entry=>{
    const {wall}=entry,elevation=altitude(token);
    if(elevation<wall.height||elevation>=wall.height+(wall.wallHeight??6))return [];
    const crossed=wall.segments.filter(segment=>crossesBand(from,to,segment,(wall.wallDepth??3)/2*wall.scale));
    const intact=crossed.some(segment=>segment.ef>0);
    if(wall.crossDamage!=null)return intact?[{...entry,blocked:false}]:[];
    return crossed.length?[{...entry,blocked:intact}]:[];
  });
}

async function moveThroughWall(message){
  const request=message.getFlag(MODULE_ID,'wallMovement'),sender=game.users.get(message.author?.id??message.user?.id);
  const scene=game.scenes.get(request.scene),token=scene?.tokens.get(request.token);
  const to=request.destination;
  if(!sender||!eligible(token??{})||!token.actor.testUserPermission(sender,'OWNER')||canvas.scene?.id!==scene.id||
    !Number.isFinite(to?.x)||!Number.isFinite(to?.y)||!canvas.dimensions.sceneRect.contains(to.x,to.y)||!samePoint(pos(token),request.origin))
    throw Error('Confira a posição e a permissão sobre o token, na cena aberta pela mestragem.');
  const loss=await commitWallMovement(token,to);
  if(loss===null)return esc(token.name)+' permaneceu no lugar.';
  return esc(token.name)+(loss?' atravessou e sofreu '+loss+' de dano.':' se deslocou.');
}

export async function commitWallMovement(token,to,options={}){
  const crossed=crossingWalls(token,to);
  if(crossed.some(entry=>entry.blocked))throw Error('A muralha bloqueia o caminho. Abra uma passagem ou contorne por cima ou por baixo.');
  let scratches=0;
  const initial=pos(token);
  for(const {wall} of crossed){
    if(wall.crossDamage==null)continue;
    const decision=await foundry.applications.api.DialogV2.wait({
      window:{title:'Parede de Espinhos'},rejectClose:false,
      content:'<p>'+esc(token.name)+' · Escapar (Difícil, penalidade '+wall.escapePenalty+'). Confirme a decisão da mesa.</p>',
      buttons:[
        {action:'escape',label:'Passou',callback:()=>'escape'},
        {action:'cross',label:'Atravessar com '+wall.crossDamage+' de dano',callback:()=>'cross'},
        {action:'stay',label:'Permanecer',default:true,callback:()=>'stay'}
      ]
    });
    if(!['escape','cross'].includes(decision))return null;
    if(decision==='cross')scratches+=wall.crossDamage;
  }
  if(!samePoint(initial,pos(token))||crossed.some(e=>e.wall.crossDamage!=null)&&
    crossingWalls(token,to).map(e=>e.effect.uuid).join()!==crossed.map(e=>e.effect.uuid).join())
    throw Error('A cena mudou durante a decisão. Confira o caminho novamente.');
  await token.update(to,{...options,tagmarWallResolved:true,animate:false});
  if(!samePoint(pos(token),to))throw Error('O deslocamento foi interrompido por outro efeito.');
  const loss=crossed.reduce((total,entry)=>total+entry.wall.crossing,0);
  if(loss){
    const key=token.actor.type==='NPC'?'ef_npc':'ef',energy=Number(token.actor.system[key]?.value);
    if(!Number.isFinite(energy))throw Error('A criatura cruzou a muralha. Confira sua EF para descontar '+loss+'.');
    await token.actor.update({['system.'+key+'.value']:energy-loss});
  }
  if(scratches)await token.actor._aplicarDano({valor:scratches,isCura:false,curaTipo:null,isCritico:false},token.object);
  return loss+scratches;
}

export function registerSpellWalls(enqueue,primary){
  const isPrimary=()=>primary()?.id===game.user.id;
  Hooks.on('preUpdateToken',(token,changes,options)=>{
    if(canvas.scene?.id!==token.parent?.id||!['x','y'].some(key=>Object.hasOwn(changes,key))||
      game.user.isGM&&(options?.tagmarWallResolved||options?.teleport))return;
    const start=pos(token),destination={x:changes.x??start.x,y:changes.y??start.y};
    const crossed=crossingWalls(token,destination);
    if(!crossed.length)return;
    if(crossed.some(entry=>entry.blocked)){ui.notifications.warn('A muralha bloqueia o caminho.');return false;}
    if(!primary()){ui.notifications.warn('O mestre precisa estar conectado para resolver a passagem.');return false;}
    void ChatMessage.create({
      content:'<p>Muralha · aguardando passagem.</p>',
      whisper:[...new Set([game.user.id,...game.users.filter(user=>user.isGM).map(user=>user.id)])],
      flags:{[MODULE_ID]:{wallMovement:{scene:token.parent.id,token:token.id,origin:start,destination,status:'pending'}}}
    }).catch(error=>ui.notifications.error(error.message));
    return false;
  });
  Hooks.on('createChatMessage',message=>{
    if(!isPrimary()||message.getFlag(MODULE_ID,'wallMovement')?.status!=='pending')return;
    void enqueue(async()=>{
      const flag='flags.'+MODULE_ID+'.wallMovement.status';
      try{await message.update({[flag]:'done',content:'<p>'+await moveThroughWall(message)+'</p>'});}
      catch(error){await message.update({[flag]:'rejected',content:'<p>'+esc(error.message)+'</p>'});}
    });
  });
  const clean=(effect,deleted)=>{
    const state=timer(effect),wall=state?.spellWall,scene=game.scenes.get(wall?.scene);
    if(!isPrimary()||!scene||!deleted&&!effect.disabled&&!state.expired)return;
    void enqueue(async()=>{
      const drawings=scene.drawings.filter(doc=>doc.getFlag(MODULE_ID,'wallCast')===wall.cast);
      if(!drawings.length)return;
      if(!deleted&&state.expired&&wall.element==='thorn'&&wall.crossDamage==null)
        await scene.updateEmbeddedDocuments('Drawing',drawings.map(doc=>({_id:doc.id,fillColor:'#b45b82',fillAlpha:0.28,
          ['flags.'+MODULE_ID+'.wallCast']:null})));
      else await scene.deleteEmbeddedDocuments('Drawing',drawings.map(doc=>doc.id));
    });
  };
  Hooks.on('updateActiveEffect',effect=>clean(effect,false));
  Hooks.on('deleteActiveEffect',effect=>clean(effect,true));
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const root=html instanceof HTMLElement?html:html?.[0],button=root?.querySelector('[data-damage-spell-wall]');
    if(!button)return;
    if(!isPrimary()){button.remove();return;}
    button.addEventListener('click',async()=>{
      try{
        const effect=await fromUuid(button.dataset.damageSpellWall),wall=effect&&timer(effect)?.spellWall;
        if(!wall||wall.cast!==message.id)throw Error('A muralha não está mais disponível.');
        const choice=await foundry.applications.api.DialogV2.wait({
          window:{title:'Dano à muralha · Defesa L0'},
          content:'<label>Trecho<select name="segment">'+wall.segments.map((entry,index)=>
            '<option value="'+index+'" '+(!entry.ef?'disabled':'')+'>Trecho '+(index+1)+' · '+entry.ef+' EF</option>').join('')+'</select></label>'+
            '<label>Dano confirmado<input type="number" name="damage" min="1" step="1" required></label>'+
            '<label>Elemento da magia<select name="element"><option value="">Nenhum</option>'+
            '<option value="fire">Fogo</option><option value="water">Água</option><option value="earth">Terra</option>'+
            '<option value="air">Ar</option><option value="ice">Gelo</option></select></label>',
          buttons:[{action:'apply',label:'Aplicar dano',default:true,callback:(_e,{form})=>({
            index:Number(form.elements.segment.value),damage:form.elements.damage.valueAsNumber,element:form.elements.element.value
          })},{action:'cancel',label:'Cancelar',callback:()=>null}],rejectClose:false
        });
        if(choice)void enqueue(async()=>{
          const result=await damageWall(effect,choice.index,choice.damage,choice.element);
          await ChatMessage.create({whisper:message.whisper,content:'<p>Muralha · trecho '+(choice.index+1)+' · '+
            (result.immune?'Imune à magia do mesmo elemento.':result.ef?result.ef+' EF restantes.':'Passagem aberta.')+'</p>'});
        });
      }catch(error){ui.notifications.error(error.message);}
    });
  });
}
