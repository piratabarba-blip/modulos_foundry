import {edgeDistance} from './core.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {placeArea} from './area-preview.mjs';
import {fieldExposureStamp} from './persistent-fields.mjs';
import {attackResult} from './cast-rules.mjs';
import {attackToChat} from './attack-chat.mjs';
import {absorbElement} from './elemental-protection.mjs';

const key='campfireFigures';
const powderFlag='campfirePowder';
const prep='campfirePowderPending';
const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const stamp=()=>calendarNow(game)??game.time.worldTime;
const esc=value=>foundry.utils.escapeHTML(String(value));
const lightFlags=key+'Light';
const fields=scene=>scene.getFlag(MODULE_ID,key)??[];
const shades={verde:'#78e382',branco:'#fff1c8',amarelo:'#ffe357',laranja:'#ffa64d',vermelho:'#ff5555',azul:'#589cff',roxo:'#b474ff'};
const colorName=value=>String(value??'').trim().toLowerCase()||'laranja';
const ownerPowder=(actor,tint)=>actor.items.find(doc=>doc.type==='Pertence'&&
  doc.getFlag(MODULE_ID,powderFlag)?.tint===tint);
const canUse=field=>stamp()>=field.ready&&stamp()<field.ends;
const liveEffects=actor=>[...(actor?.effects??[])].map(effect=>[effect,timer(effect)]).filter(([effect,state])=>
  !effect.disabled&&!effect.isSuppressed&&!state?.expired&&state?.campfireState&&canUse(state.campfireState));
const colors=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
const allActors=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));

export function campfireSkillColor(item,color){
  if(item.type!=='Habilidade'||String(item.system.tipo).toLowerCase()!=='influencia')return color;
  const grade=Math.max(-1,...liveEffects(item.actor).map(([,state])=>state.campfireState.floor??-1));
  const position=colors.indexOf(color);
  return position>=0&&position<grade?colors[grade]:color;
}

export function blockCampfireUse(item){
  if(item.type==='Habilidade'||['Tecnica_Combate','Combate','Magia'].includes(item.type)){
    if(liveEffects(item.actor).some(([,state])=>state.campfireState.damage>0&&state.campfireState.singleFlame==null))
      throw Error('A figura ofensiva exige concentração. Encerre-a para agir fora dos limites do efeito.');
  }
}

async function deliverPowder(actor,tint,amount){
  const powder=ownerPowder(actor,tint);
  if(powder)await powder.update({'system.quant':Number(powder.system.quant)+amount});
  else await actor.createEmbeddedDocuments('Item',[{name:'Pó de chamas ('+tint+')',type:'Pertence',img:'icons/svg/fire.svg',
    system:{quant:amount,peso:0},flags:{[MODULE_ID]:{[powderFlag]:{tint}}}}]);
}
async function prepPowder({item,message,karma,pay,record,spell}){
  const cost=spell.powderCost??1,minutes=spell.powderMinutes??60,amount=spell.powderYield??3;
  const actor=item.actor,mp=Number(actor.system.dinheiro?.mp),ready=stamp()+minutes*60;
  if(cost&&!(mp>=cost))throw Error('É preciso gastar '+cost+' M.P. em minerais para preparar o pó.');
  const planned=actor.getFlag(MODULE_ID,prep)??[],tint=colorName(record?.subject);
  if(!Object.hasOwn(shades,tint))throw Error('Escolha verde, branco, amarelo, laranja, vermelho, azul ou roxo.');
  await pay(actor,karma,{...(cost?{'system.dinheiro.mp':mp-cost}:{}),...(minutes?{[path+prep]:[...planned,{id:message.id,ready,tint,amount}]}:{})});
  if(!minutes)await deliverPowder(actor,tint,amount);
  await message.update({[status]:'done',content:'<p>'+amount+' punhado(s) de pó de chamas. Preparo: '+minutes+' min.</p>'});
}
const scale=scene=>scene.grid.size/scene.grid.distance;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pointDistance=(scene,a,b)=>distance(a,b)/scale(scene);
const valid=(scene,point)=>point&&Number.isFinite(point.x)&&Number.isFinite(point.y)&&scene.dimensions.rect.contains(point.x,point.y);

async function kindleLight(scene,data,point){
  const [light]=await scene.createEmbeddedDocuments('AmbientLight',[{x:Math.round(point.x),y:Math.round(point.y),
    config:{bright:1.5,dim:3,color:shades[data.tint]??shades.laranja,alpha:0.5,animation:{type:'torch',speed:4,intensity:6}},
    flags:{[MODULE_ID]:{[lightFlags]:data.id}}}]);
  return light.id;
}

const singleTarget=field=>field.singleFlame??field.level===6;
const controls=field=>(field.damage?'<button type="button" data-tagmar-campfire-action="move">'+
  (singleTarget(field)?'Atacar o alvo marcado':'Mover a figura pelas criaturas no caminho')+'</button>':'')+
  '<button type="button" data-tagmar-campfire-action="end">Encerrar figura</button>';
export async function invokeCampfire({item,c,source,scene,request,record,message,karma,pay,applyMarker,sender}){
  if(!karma)throw Error('Confirme o Karma do efeito.');
  if(c.campfire.mode==='powder')return prepPowder({item,message,karma,pay,record,spell:c.campfire});
  const actor=item.actor,[name,color]=String(record?.subject??'').split('|').map(value=>value.trim());
  const tint=colorName(color),powder=ownerPowder(actor,tint),quantity=Number(powder?.system.quant);
  const point=request.origin,origin=center(source);
  const spell=c.campfire,delay=spell.delayRounds??1,rounds=spell.rounds??4,reach=spell.flameReach??1.5;
  if(!powder||quantity<1||!valid(scene,point)||!origin||edgeDistance(scene,source,point,{point:true})>reach+0.001)
    throw Error('Tenha um punhado de pó de chamas e escolha uma fonte de fogo a até '+reach+' m.');
  const ready=stamp()+delay*15;
  if(!name)throw Error('Descreva a figura feita de chamas.');
  if(spell.damage&&[...(actor.effects??[])].some(effect=>!effect.disabled&&timer(effect)?.campfireState?.damage&&
    stamp()<timer(effect).campfireState.ends))
    throw Error('Encerre a figura ofensiva anterior.');
  const data={id:message.id,item:item.uuid,actor:actor.uuid,token:source.id,point,startPoint:point,
    level:c.reviewedLevel,ready,ends:ready+rounds*15,singleFlame:spell.singleFlame,flameWidth:spell.flameWidth,spareFriends:spell.spareFriends,force:karma.force,damage:spell.damage??0,floor:spell.floor,
    speed:spell.speed??0,started:game.time.worldTime,whisper:message.whisper,light:null,tint};
  await pay(actor,karma);
  await powder.update({'system.quant':quantity-1});
  try{
    await scene.setFlag(MODULE_ID,key,[...fields(scene),data]);
    const marker={...c,duration:(rounds+delay)*15,unit:'seconds',effectCondition:null,markerKey:message.id,effectName:'Segredos da Fogueira · '+name,
      campfireState:data,effectNote:data.damage?'Controle ofensivo por '+rounds+' rodadas após a evocação.':
        'A figura ilustra o relato e aplica o resultado mínimo indicado a habilidades de Influência.'};
    await applyMarker(actor,item,marker,source.object,message.id,message.whisper,{scenePoint:{sceneId:scene.id,...point}});
  }catch(error){
    await scene.setFlag(MODULE_ID,key,fields(scene).filter(row=>row.id!==data.id));
    await powder.update({'system.quant':quantity});
    throw error;
  }
  await message.update({[status]:'done',content:'<p>'+esc(name)+' · espera de '+delay+' rodada(s), duração de '+rounds+' rodada(s).</p>'+controls(data)});
}

export async function usePlainCampfirePowder({item,sender,request,message}){
  const scene=game.scenes.get(request.sceneId),source=scene?.tokens.get(request.source),point=request.point;
  const origin=source&&center(source),powder=item?.getFlag(MODULE_ID,powderFlag),amount=Number(item?.system.quant);
  if(!sender||!item?.actor?.testUserPermission(sender,'OWNER')||item.type!=='Pertence'||!powder||!(amount>=1)||
    source?.actor?.uuid!==item.actor.uuid||!origin||!valid(scene,point)||edgeDistance(scene,source,point,{point:true})>1.5+0.001)
    throw Error('Marque uma fonte de fogo a até 1,5 m e use um punhado disponível.');
  const time=stamp(),field={id:message.id,token:source.id,point,ready:time,ends:time+1800,tint:powder.tint,plain:true};
  const light=await kindleLight(scene,field,point);
  try{
    await scene.setFlag(MODULE_ID,key,[...fields(scene),{...field,light}]);
    await item.update({'system.quant':amount-1});
  }catch(error){
    await scene.setFlag(MODULE_ID,key,fields(scene).filter(row=>row.id!==field.id));
    await scene.lights.get(light)?.delete();
    throw error;
  }
  await message.update({[status]:'done',content:'<p>Chamas coloridas por meia hora.</p>'});
}

function segmentDistance(point,from,to){
  const dx=to.x-from.x,dy=to.y-from.y,length=dx*dx+dy*dy;
  const fraction=length?Math.max(0,Math.min(1,((point.x-from.x)*dx+(point.y-from.y)*dy)/length)):0;
  return distance(point,{x:from.x+dx*fraction,y:from.y+dy*fraction});
}

async function removeFigure(scene,field){
  const light=scene.lights.get(field.light),actor=field.actor&&await fromUuid(field.actor);
  if(light?.getFlag(MODULE_ID,lightFlags)===field.id)await light.delete();
  await scene.setFlag(MODULE_ID,key,fields(scene).filter(row=>row.id!==field.id));
  const effect=actor?.effects.find(mark=>timer(mark)?.campfireState?.id===field.id);
  if(effect)await effect.delete();
}

export async function campfireAction({item,sender,request,message}){
  const scene=game.scenes.get(request.sceneId),field=scene&&fields(scene).find(row=>row.id===request.original);
  if(!sender||!field||field.item!==item?.uuid||!item.actor.testUserPermission(sender,'OWNER'))throw Error('A figura não está disponível.');
  if(request.mode==='end'){
    await removeFigure(scene,field);
    await message.update({[status]:'done',content:'<p>Figura encerrada.</p>'});
    return;
  }
  if(request.mode!=='move'||!canUse(field)||!field.damage)throw Error('A figura precisa estar ativa no modo ofensivo.');
  const round=fieldExposureStamp(scene,field.started);
  if(round===field.round)throw Error('A figura já se moveu ou atacou nesta rodada.');
  const source=scene.tokens.get(field.token),target=scene.tokens.get(request.target),start=singleTarget(field)?field.startPoint:field.point;
  if(!source?.object)throw Error('O evocador precisa estar na cena.');
  const end=singleTarget(field)?target&&center(target):request.point;
  if(!valid(scene,end)||pointDistance(scene,start,end)>field.speed+0.001||
    singleTarget(field)&&(!target?.object||target.hidden&&!sender.isGM||target.id===source.id))
    throw Error('O destino ou alvo excede o deslocamento do efeito.');
  const selected=singleTarget(field)?[target]:scene.tokens.filter(token=>{
    const point=center(token),width=Math.max(token.width,token.height)*scene.grid.size/2;
    const opposing=token.disposition!==source.disposition&&token.disposition!==0;
    return (opposing||field.spareFriends===false)&&token.id!==field.token&&token.actor&&token.object&&point&&segmentDistance(point,start,end)<=(field.flameWidth??0.75)*scale(scene)+width;
  });
  const next={...field,point:end,round};
  await scene.setFlag(MODULE_ID,key,fields(scene).map(row=>row.id===field.id?next:row));
  const light=scene.lights.get(field.light);
  if(light)await light.update(end);
  for(const token of selected){
    const roll=await new Roll('1d20').evaluate(),result=attackResult(game.tagmar.tabela_resol,field.force,roll.total,field.damage);
    const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):message.whisper;
    if(result.damage>0&&!result.critical){
      result.damage=(await absorbElement(token.actor,'fire',result.damage))?.damage??result.damage;
      if(result.damage>0)await token.actor._aplicarDano({valor:result.damage,isCura:false,curaTipo:null,isCritico:false},token.object);
    }
    await attackToChat(item,token.object,roll,result,{whisper,useNativeCard:false,damageApplied:result.damage>0&&!result.critical,
      criticalDamageBase:field.damage,damageElement:'fire',requestId:message.id});
  }
  await message.update({[status]:'done',content:'<p>A figura avançou. Ataques rolados: '+selected.length+'.</p>'});
}

export function registerCampfires(enqueue,isGM){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const actor of allActors().values()){
        const plans=actor.getFlag(MODULE_ID,prep)??[],ready=plans.filter(row=>row.ready<=stamp());
        if(!ready.length)continue;
        for(const [tint,batch] of Object.entries(Object.groupBy(ready,row=>row.tint))){
          await deliverPowder(actor,tint,batch.reduce((n,b)=>n+(b.amount??3),0));
        }
        await actor.setFlag(MODULE_ID,prep,plans.filter(row=>row.ready>stamp()));
      }
      for(const scene of game.scenes){
        for(const field of fields(scene)){
          if(stamp()>=field.ends||!field.plain&&!scene.tokens.has(field.token)){await removeFigure(scene,field);continue;}
          if(!field.light&&canUse(field)){
            const light=await kindleLight(scene,field,field.point);
            await scene.setFlag(MODULE_ID,key,fields(scene).map(row=>row.id===field.id?{...row,light}:row));
          }
        }
      }
    });
  };
  for(const hook of ['updateWorldTime','canvasReady','deleteToken'])Hooks.on(hook,sweep);
  Hooks.on('preUpdateToken',(token,changes,options)=>{
    if(options.tagmarFxForcedMovement||(changes.x==null&&changes.y==null))return;
    const field=liveEffects(token.actor).map(([,state])=>state.campfireState).find(row=>row.damage&&row.token===token.id);
    if(!field||field.singleFlame!=null)return;
    const speed=Number(token.actor.type==='NPC'?token.actor.system.v_base:token.actor.system.vb);
    const round=fieldExposureStamp(token.parent,field.started),last=token.getFlag(MODULE_ID,'campfireMovement');
    const travelled=pointDistance(token.parent,token,{x:changes.x??token.x,y:changes.y??token.y});
    const spent=(last?.id===field.id&&last.round===round?last.spent:0)+travelled;
    if(spent>Math.max(0,speed||0)/2+0.001){
      ui.notifications.warn('Enquanto controla a figura, o evocador pode andar até metade da sua VB por rodada.');
      return false;
    }
    foundry.utils.setProperty(changes,path+'campfireMovement',{id:field.id,round,spent});
  });
  Hooks.on('renderItemSheet',(app,html)=>{
    const item=app.item??app.document,root=html?.jquery?html[0]:html;
    if(!root||!item?.isOwner||!item.actor||!item.getFlag(MODULE_ID,powderFlag)||root.querySelector('[data-tagmar-campfire-powder]'))return;
    const button=document.createElement('button');
    button.type='button';button.dataset.tagmarCampfirePowder='';button.textContent='Jogar um punhado no fogo';
    button.addEventListener('click',async()=>{
      const source=canvas.tokens.controlled.find(token=>token.actor?.uuid===item.actor.uuid);
      if(!source){ui.notifications.warn('Selecione o token que tem o pó.');return;}
      const area=await placeArea({shape:'point',pointSize:2},{canvas,PIXI,document,Hooks,notify:text=>ui.notifications.info(text)});
      if(!area)return;
      await ChatMessage.create({content:'<p>Usando pó de chamas.</p>',flags:{[MODULE_ID]:{castRequest:{
        kind:'campfire-plain-powder',status:'pending',sceneId:canvas.scene.id,itemUuid:item.uuid,source:source.id,point:area.origin
      }}}});
    });
    (root.querySelector('form')??root).append(button);
  });
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    for(const button of html.querySelectorAll('[data-tagmar-campfire-action]'))button.addEventListener('click',async()=>{
      const previous=message.getFlag(MODULE_ID,'castRequest'),item=previous&&await fromUuid(previous.itemUuid);
      if(!item?.isOwner||canvas.scene?.id!==previous.sceneId)return;
      const field=fields(canvas.scene).find(row=>row.id===message.id),mode=button.dataset.tagmarCampfireAction;
      if(!field)return;
      let point,target;
      if(mode==='move'){
        if(singleTarget(field)){
          if(game.user.targets.size!==1){ui.notifications.warn('Marque um alvo.');return;}
          target=[...game.user.targets][0].id;
        }else{
          const area=await placeArea({shape:'point',pointSize:2},{canvas,PIXI,document,Hooks,notify:text=>ui.notifications.info(text)});
          if(!area)return;
          point=area.origin;
        }
      }
      await ChatMessage.create({whisper:message.whisper,content:'<p>Aplicando a figura de chamas.</p>',flags:{[MODULE_ID]:
        {castRequest:{kind:'campfire-figure-action',status:'pending',sceneId:previous.sceneId,itemUuid:item.uuid,original:message.id,mode,point,target}}}});
    });
  });
}
