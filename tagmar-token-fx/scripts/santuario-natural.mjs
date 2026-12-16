import {fxEnabled} from './fx-enabled.mjs';
import {secondsFor} from './cast-rules.mjs';
import {edgeDistance} from './core.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
const asleep=actor=>actor.statuses.has('sleep')||actor.effects.some(effect=>!effect.disabled&&effect.getFlag(MODULE_ID,'spellTimer')?.asleep);

const status='flags.'+MODULE_ID+'.castRequest.status';
const flag='naturalSanctuaries';
const esc=value=>foundry.utils.escapeHTML(String(value));
const stamp=()=>calendarNow(game)??game.time.worldTime;
const row=(scene,id)=>scene?.getFlag(MODULE_ID,flag)?.[id];
const center=(scene,token)=>({x:token.x+token.width*scene.grid.size/2,y:token.y+token.height*scene.grid.size/2});
const inside=(scene,state,token)=>{
  const position=center(scene,token);
  return Math.hypot(position.x-state.x,position.y-state.y)<=state.radiusPx+0.01;
};
const keys={
  animals:'animais, animais gigantes e sombrios',
  peoples:'raças civilizadas e selvagens, seres artificiais e místicos',
  dead:'elementais e mortos-vivos',monsters:'monstros e hidras',dragons:'dragões e criaturas infernais'
};
const blindGroups=['animals','peoples','dead','monsters','dragons'];
const horse=actor=>actor?.getFlag(MODULE_ID,'sanctuaryMount')===true||/^caval[oa]\b/iu.test(actor?.name);

export async function openNaturalSanctuary({item,c,scene,source,request,record,message,karma,pay,applyMarker}){
  const radius=Number(request.amount),point=request.origin;
  const policy=c.sanctuary,custom=policy.editable;
  if(!karma||(!custom&&!record?.subject)||!point||!Number.isSafeInteger(radius)||radius<1||radius>(custom?policy.max:30)||
     !scene.dimensions.rect.contains(point.x,point.y))throw Error('Informe a forma do santuário e marque seu local.');
  const scale=scene.grid.size/scene.grid.distance;
  const reach=custom?policy.reach:1.5;
  if(reach!=null&&edgeDistance(scene,source,point,{point:true})>reach+0.00001)
    throw Error(custom?'Marque o local a até '+reach+' m do evocador.':'O guardião precisa tocar o local do santuário.');
  const state={id:message.id,x:point.x,y:point.y,radiusPx:radius*scale,ends:stamp()+(custom?secondsFor(c):36000),
    owner:item.actor.uuid,tokenId:source.id,item:item.uuid,name:record?.subject||'Refúgio',whisper:message.whisper,
    level:c.reviewedLevel,force:custom&&policy.fa||Number(item.system.nivel),...c.sanctuary,detect:{}};
  const protectedTokens=scene.tokens.filter(token=>token.actor&&inside(scene,state,token));
  const mounts=protectedTokens.filter(token=>horse(token.actor)).length;
  if(!custom&&(mounts>state.mounts||protectedTokens.length-mounts>state.people))
    throw Error('O espaço marcado contém mais ocupantes que a capacidade deste efeito.');
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  const save=()=>scene.update({['flags.'+MODULE_ID+'.'+flag+'.'+state.id]:state});
  if(!custom)await save();
  const mark=await applyMarker(item.actor,item,{...c,markerKey:state.id,effectName:'Santuário Natural · '+state.name,
    effectNote:custom?c.effectNote:'Proteção ambiental para '+state.people+' pessoas e '+state.mounts+' cavalos. Acompanha a duração do santuário.'},
    source.object,state.id,message.whisper);
  if(custom&&mark===false)throw Error('Confira o efeito ativo do santuário na ficha.');
  if(custom){
    await save();
    const unit=({seconds:'s',rounds:'rodadas',minutes:'min',hours:'h',days:'dias'})[c.unit]??c.unit;
    await message.update({[status]:'done',content:'<p><strong>Santuário Natural '+state.level+'</strong> · '+esc(state.name)+
      ' · raio '+radius+' m por '+c.duration+' '+esc(unit)+'.</p><p>'+esc(c.effectNote)+'</p>'+
      (state.roll?'<p>Camuflagem por RM · FA '+state.force+'. '+esc(state.groups)+'</p><button type=button data-tagmar-sanctuary=detect>Testar reconhecimento do alvo</button> ':'')+
      (state.sense?'<button type=button data-tagmar-sanctuary=senses>Usar os Sentidos</button> ':'')+
      '<button type=button data-tagmar-sanctuary=close>Encerrar santuário</button>'});
    return;
  }
  await message.update({[status]:'done',content:'<p><strong>Santuário Natural '+state.level+'</strong> · '+esc(state.name)+
    ' · '+state.people+' pessoas e '+state.mounts+' cavalos por 10 h. '+
    (state.level>=3?'O som não sai. ':'')+(state.level>=5?'O cheiro fica contido. ':'')+
    '</p><p>Camuflagem por RM contra '+blindGroups.slice(0,state.degree).map(key=>keys[key]).join('; ')+'.</p>'+
    '<button type=button data-tagmar-sanctuary=close>Encerrar santuário</button> '+
    '<button type=button data-tagmar-sanctuary=detect>Testar reconhecimento do alvo</button> '+
    (state.level>=7?'<button type=button data-tagmar-sanctuary=senses>Usar os Sentidos</button>':'')});
}

async function finish(scene,state){
  const occupants=scene.tokens.filter(token=>token.actor&&inside(scene,state,token));
  const moves=[],manual=[];
  for(const token of occupants){
    if(state.editable&&!state.expel){manual.push(token.name);continue;}
    const current=center(scene,token),angle=Math.atan2(current.y-state.y,current.x-state.x);
    const size=scene.grid.size,dx=token.width*size/2,dy=token.height*size/2;
    const candidates=[angle,angle+Math.PI/2,angle+Math.PI,angle-Math.PI/2].map(a=>{
      const radius=state.radiusPx+size/2;
      return {x:Math.round(state.x+Math.cos(a)*radius-dx),y:Math.round(state.y+Math.sin(a)*radius-dy)};
    });
    const exit=candidates.find(({x,y})=>scene.dimensions.rect.contains(x,y)&&scene.dimensions.rect.contains(x+dx*2-1,y+dy*2-1));
    if(exit)moves.push({_id:token.id,...exit});else manual.push(token.name);
  }
  await scene.update({['flags.'+MODULE_ID+'.'+flag+'.-='+state.id]:null});
  if(moves.length)await scene.updateEmbeddedDocuments('Token',moves,{animate:false,teleport:true});
  const actor=await fromUuid(state.owner);
  const mark=actor?.effects.find(effect=>effect.getFlag(MODULE_ID,'spellTimer')?.markerKey===state.id);
  if(mark)await mark.delete();
  if(state.editable){
    const card=game.messages.get(state.id);
    if(card)await card.update({content:card.content.replace(/<button\b[^>]*data-tagmar-sanctuary[^>]*>[^<]*<\/button>/gi,'')+'<p>Encerrado.</p>'});
  }
  await ChatMessage.create({whisper:state.whisper,content:'<p>O Santuário Natural se desfez sem dano. '+
    (manual.length?'Indique uma saída para '+manual.map(esc).join(', ')+'. ':'')+
    'A mestragem posiciona os objetos sem token que ficaram no interior.</p>'});
}

export async function resolveSanctuaryAction(message,sender,request){
  const scene=game.scenes.get(request.sceneId),state=row(scene,request.sanctuaryId);
  if(!state||state.ends<=stamp())throw Error('O santuário já se desfez.');
  const owner=await fromUuid(state.owner);
  if(!owner)throw Error('A ficha do evocador não está disponível.');
  const {action}=request;
  let result;
  if(action==='close'&&owner.testUserPermission(sender,'OWNER')){
    await finish(scene,state);
    result='Santuário desfeito.';
  }else if(action==='detect'&&sender.isGM){
    const target=scene.tokens.get(request.observer),group=request.group;
    if(state.editable&&(!target?.actor||!state.roll))throw Error('Marque um observador para o teste de RM habilitado.');
    if(!state.editable&&(!target?.actor||!blindGroups.slice(0,state.degree).includes(group)))
      throw Error('Escolha um único observador de uma categoria afetada por este nível.');
    const observerKey=target.actor.uuid.replaceAll('.','_');
    const previous=state.detect[observerKey];
    if(previous!==undefined)throw Error('O reconhecimento desta criatura já foi resolvido.');
    const rm=await spellResistance(target.actor,state.force,'Magía',{whisper:message.whisper,card:message,token:target});
    if(typeof rm?.success!=='boolean')throw Error('A RM do observador precisa ser conferida.');
    const updated={...state.detect,[observerKey]:rm.success};
    await scene.update({['flags.'+MODULE_ID+'.'+flag+'.'+state.id+'.detect']:updated});
    result=target.name+(rm.success?' reconheceu a entrada.':' não conseguiu perceber a entrada.');
  }else if(action==='senses'&&(state.editable?state.sense>0:state.level>=7)&&owner.testUserPermission(sender,'OWNER')){
    if(!state.editable&&asleep(owner))throw Error('O evocador está dormindo.');
    const skill=owner.items.find(item=>item.type==='Habilidade'&&/^usar os sentidos$/iu.test(item.name.trim()));
    if(!skill)throw Error('A ficha precisa de Usar os Sentidos.');
    await skill.rollTagmarItem();
    result='Use o resultado de Usar os Sentidos a até '+(state.editable?state.sense:10)+' metros do santuário.';
  }else throw Error('Você não tem acesso a esta ação do santuário.');
  await message.update({[status]:'done',content:'<p>'+esc(result)+'</p>'});
}

export function registerNaturalSanctuary(enqueue,isGM){
  const tick=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const scene of game.scenes)for(const state of Object.values(scene.getFlag(MODULE_ID,flag)??{})){
        if(state.ends<=stamp())await finish(scene,state);
      }
    });
  };
  for(const event of ['updateWorldTime','canvasReady'])Hooks.on(event,tick);
  Hooks.on('deleteActiveEffect',effect=>{
    const key=effect.getFlag(MODULE_ID,'spellTimer')?.markerKey;
    if(!key||!isGM()||!fxEnabled())return;
    for(const scene of game.scenes){
      const state=row(scene,key);
      if(state?.editable&&state.owner===effect.parent?.uuid)void enqueue(async()=>{
        if(row(scene,key))await finish(scene,state);
      });
    }
  });
  Hooks.on('preUpdateToken',(token,changes)=>{
    if(!token.actor||!['x','y'].some(key=>Object.hasOwn(changes,key)))return;
    const scene=token.parent;
    const next={x:changes.x??token.x,y:changes.y??token.y,width:token.width,height:token.height};
    for(const state of Object.values(scene.getFlag(MODULE_ID,flag)??{})){
      if(state.editable||state.ends<=stamp()||inside(scene,state,token)||!inside(scene,state,next))continue;
      const mount=horse(token.actor),limit=mount?state.mounts:state.people;
      const occupants=scene.tokens.filter(entry=>entry.actor&&inside(scene,state,entry)&&horse(entry.actor)===mount);
      if(occupants.length<limit)continue;
      ui.notifications.warn('O espaço dessa categoria no Santuário Natural está cheio.');
      return false;
    }
  });
  Hooks.on('renderChatMessageHTML',(card,html)=>{
    const cast=card.getFlag(MODULE_ID,'castRequest');
    const scene=game.scenes.get(cast?.sceneId),state=row(scene,card.id);
    if(!state)return;
    for(const button of html.querySelectorAll('[data-tagmar-sanctuary]')){
      const action=button.dataset.tagmarSanctuary;
      if(action==='detect'&&!game.user.isGM){button.hidden=true;continue;}
      button.addEventListener('click',async()=>{
        button.disabled=true;
        try{
          const targets=[...game.user.targets];
          if(action==='detect'&&targets.length!==1)throw Error('Marque um único observador na cena.');
          const choice=action==='detect'&&!state.editable?await foundry.applications.api.DialogV2.confirm({window:{title:'Reconhecimento do santuário'},
            content:'<label>Categoria<select name=group>'+blindGroups.slice(0,state.degree).map(key=>'<option value='+key+'>'+keys[key]+'</option>').join('')+
              '</select></label><p>Confirme que a criatura não tem uma exceção natural à camuflagem.</p>',
            yes:{callback:(_event,detail)=>detail.form.elements.group.value}}):null;
          if(action==='detect'&&!state.editable&&!choice)return;
          await ChatMessage.create({whisper:[...new Set([game.user.id,...game.users.filter(user=>user.isGM).map(user=>user.id)])],
            content:'<p>Santuário Natural · aguardando resolução.</p>',flags:{[MODULE_ID]:{castRequest:{
              kind:'natural-sanctuary-action',sceneId:scene.id,sanctuaryId:card.id,itemUuid:cast.itemUuid,
              action,observer:targets[0]?.id,group:choice,status:'pending'}}}});
        }catch(error){ui.notifications.error(error.message);}
        finally{button.disabled=false;}
      });
    }
  });
}
