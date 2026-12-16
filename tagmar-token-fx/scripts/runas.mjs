import {SPELL_UNITS} from './cast-rules.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {absorbElement} from './elemental-protection.mjs';
import {applyAmuletLoss} from './amulet.mjs';

const fixed='fixedRunes',mobile='mobileRune',mark='runeBook',itemKey='runeItem';
const path='flags.'+MODULE_ID+'.',status=path+'castRequest.status';
const stamp=state=>state.clock==='world'?game.time.worldTime:calendarNow(game);
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=text=>foundry.utils.escapeHTML(String(text));
const elements={fogo:'fire',gelo:'cold',raios:'lightning',rocha:'earth'};
const list=scene=>scene.getFlag(MODULE_ID,fixed)??[];
const tokens=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const gm=()=>game.users.filter(user=>user.isGM).map(user=>user.id);
const alive=token=>['Personagem','NPC'].includes(token.actor?.type)&&!token.actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead');
const range=(scene,a,b,radius)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<=radius*scene.grid.size/scene.grid.distance+0.001;
const possibleItems=['Combate','Defesa','Pertence','Armadura','Escudo','Elmo'];
const readyItem=item=>possibleItems.includes(item.type);
const active=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const blockedKey=id=>id.replaceAll('.','_');
const ownerFlag=actor=>actor?.getFlag(MODULE_ID,mobile);
const decorated=item=>item.getFlag(MODULE_ID,itemKey);
const wardMarks=actor=>actor.effects.filter(effect=>active(effect)&&timer(effect)?.[mark]?.kind==='ward');
const sourceState=()=>({clock:calendarNow(game)===null?'world':'tagmar'});

function findRunedItem(state){
  const matches=[...tokens().values()].flatMap(actor=>actor.items.filter(item=>decorated(item)?.id===state.id));
  if(matches.length>1)throw Error('Há mais de uma cópia do objeto rúnico. Resolva as cópias antes de usar a runa.');
  return matches[0];
}

async function removeFixed(scene,entry){
  await scene.setFlag(MODULE_ID,fixed,list(scene).filter(row=>row.id!==entry.id));
  const owner=await fromUuid(entry.caster),region=scene.regions.get(entry.region);
  if(region)await region.delete();
  const effect=owner?.effects.find(row=>timer(row)?.[mark]?.id===entry.id);
  if(effect&&!effect.disabled)await effect.delete();
}

async function resetWeight(item){
  const state=decorated(item);
  if(!state?.weight)return;
  const current=Number(item.system.peso),base=state.weight.base,reduced=state.weight.reduced;
  const update={[path+itemKey+'.-=weight']:null};
  if(current===reduced)update['system.peso']=base;
  await item.update(update);
}

async function removeMobile(actor,state,clearFlag=true){
  const item=findRunedItem(state);
  if(item){
    await resetWeight(item);
    await item.unsetFlag(MODULE_ID,itemKey);
  }
  if(clearFlag)await actor.unsetFlag(MODULE_ID,mobile);
  const effects=actor.effects.filter(effect=>timer(effect)?.[mark]?.id===state.id);
  if(effects.length)await actor.deleteEmbeddedDocuments('ActiveEffect',effects.map(effect=>effect.id));
}

const press=(action,label)=>'<button type=button data-rune-action="'+action+'">'+label+'</button>';
const carriedButtons=state=>press('ward','Tentativa de tomar o objeto')+press('gift','Entrega voluntária')+
  (state.recall?press('recall','Trazer o objeto de volta'):'')+
  (state.stealth?press('conceal','Testar Ações Furtivas para esconder'):'');

async function markMobile(bearer,item,source,config,message,state,applyMarker){
  const params={reviewedLevel:config.reviewedLevel,unit:'hours',effectName:'Runas · '+state.name,
    runeBook:{id:state.id,kind:'ward'},markerKey:state.id,
    effectCondition:'Enquanto a runa estiver no objeto',effectNote:'Use o cartão quando alguém tentar tomar o objeto.'};
  await applyMarker(bearer,item,params,source.object,message.id,message.whisper,{clock:state.clock});
  if(!wardMarks(bearer).some(effect=>timer(effect)[mark].id===state.id))throw Error('O objeto não pôde receber a proteção.');
  if(state.extraUntil)await applyMarker(bearer,item,{...params,markerKey:state.id+'-extra',
    runeBook:{id:state.id,kind:'extra',stealth:state.stealth},effectCondition:null,
    effectName:'Runas · Propriedades opcionais',
    effectNote:[state.stealth?'+'+state.stealth+' em Ações Furtivas somente para esconder o objeto.':'',
      state.size?'Dimensões reduzidas em '+state.size+'. Mesa conduz o uso físico.':'',state.recall?'Pode chamar o objeto de volta.':'']
      .filter(Boolean).join(' ')},source.object,message.id,message.whisper,{clock:state.clock,endsAt:state.extraUntil});
}

export async function invokeRunes({item,c,scene,source,target,request,record,message,karma,pay,applyMarker}){
  const rule=c.runes,[name,raw='',...rest]=String(record?.subject??'').split('|').map(text=>text.trim());
  if(!name||rest.length||!karma)throw Error('Informe o objeto ou local do encanto.');
  if(rule.mode==='fixed'){
    const element=elements[fold(raw)];
    const p=request.origin;
    if(!element||!range(scene,center(source),p,c.range??2)||!scene.dimensions.rect.contains(p.x,p.y))
      throw Error('Use local ou objeto | fogo, gelo, raios ou rocha. Posicione a runa ao alcance do toque.');
    const state={...sourceState(),id:message.id,caster:item.actor.uuid,item:item.uuid,level:c.reviewedLevel,
      name,element,p,remainingUses:rule.uses??1,radius:rule.radius,damage:rule.damage,whisper:message.whisper};
    state.ends=stamp(state)+c.duration*(SPELL_UNITS[c.unit]??86400);
    const previous=list(scene).filter(row=>range(scene,row.p,p,(rule.spacing??20)-0.001));
    const size=.25*scene.grid.size/scene.grid.distance;
    const [region]=await scene.createEmbeddedDocuments('Region',[{name:'Runa fixa · '+name,color:'#b38664',
      visibility:CONST.REGION_VISIBILITY.NEVER??0,shapes:[{type:'ellipse',x:p.x,y:p.y,radiusX:size,radiusY:size}]}]);
    try{
      state.region=region.id;
      await scene.setFlag(MODULE_ID,fixed,[...list(scene),state]);
      await applyMarker(item.actor,item,{...c,markerKey:state.id,runeBook:{id:state.id,kind:'fixed'},
        effectName:'Runas · '+name,effectNote:'A mesa dispara o efeito por toque ou movimento no cartão.'},
        source.object,message.id,message.whisper,{clock:state.clock,endsAt:state.ends});
      if(!item.actor.effects.some(row=>timer(row)?.[mark]?.id===state.id))throw Error('A runa fixa não pôde ser gravada.');
      await pay(item.actor,karma);
    }catch(error){
      await removeFixed(scene,state);
      throw error;
    }
    for(const row of previous)await removeFixed(scene,row);
    await message.update({[status]:'done',content:'<p>Runa fixa · '+esc(name)+' · '+rule.damage+' de dano na área de '+rule.radius+' m.</p>'+
      press('fixed','Disparar por toque ou movimento')});
    return;
  }
  const bearer=target?.actor;
  if(!bearer||!range(scene,center(source),center(target),c.range??2))throw Error('Marque quem carrega o objeto ao alcance do toque.');
  const objects=bearer.items.filter(gear=>readyItem(gear)&&fold(gear.name)===fold(name));
  const obj=objects.length===1?objects[0]:null;
  const options=fold(raw).split(/[,+]/u).map(text=>text.trim()).filter(Boolean);
  if(!obj||options.some(token=>!['reduzir','camuflar'].includes(token))||
    options.includes('reduzir')&&!rule.weight||options.includes('camuflar')&&!rule.stealth)
    throw Error('Use o nome de um objeto único da ficha e opções permitidas: reduzir, camuflar.');
  const existing=ownerFlag(bearer);
  if(decorated(obj)?.id&&decorated(obj).id!==existing?.id)throw Error('Este objeto já possui uma runa de outro portador.');
  const state={...sourceState(),id:message.id,caster:item.actor.uuid,bearer:bearer.uuid,item:item.uuid,name:obj.name,
    scene:scene.id,level:c.reviewedLevel,force:karma.force,damage:rule.damage,lockHours:rule.lockHours??24,wardRange:rule.wardRange??2,whisper:message.whisper,
    size:options.includes('reduzir')?rule.size:null,stealth:options.includes('camuflar')?rule.stealth:0,recall:rule.recall,
    denied:{}};
  state.extraUntil=rule.hours&&(state.size||state.stealth||state.recall)?stamp(state)+rule.hours*3600:null;
  if(state.size&&!Number.isFinite(Number(obj.system.peso)))throw Error('Confira o peso do objeto na ficha.');
  const saved=decorated(obj),savedWeight=Number(obj.system.peso);
  const original=saved?.weight&&savedWeight===saved.weight.reduced?saved.weight.base:savedWeight;
  const weight=state.size?{base:original,reduced:Math.round(original*(1-rule.weight)*10000)/10000}:null;
  try{
    await obj.update({[path+itemKey]:{id:state.id,...(weight?{weight}:{})},...((weight||saved?.weight)?{'system.peso':weight?.reduced??original}:{})});
    await bearer.setFlag(MODULE_ID,mobile,state);
    await markMobile(bearer,item,target,c,message,state,applyMarker);
    await pay(item.actor,karma);
  }catch(error){
    await removeMobile(bearer,state);
    if(existing)await bearer.setFlag(MODULE_ID,mobile,existing);
    if(saved)await obj.update({[path+itemKey]:saved,'system.peso':savedWeight});
    throw error;
  }
  if(existing)await removeMobile(bearer,existing,false);
  await message.update({[status]:'done',content:'<p>Runa móvel · '+esc(obj.name)+'. Entrega voluntária passa sem resistência.</p>'+carriedButtons(state)});
}

async function directEF(actor,damage){
  const path='system.'+(actor.type==='NPC'?'ef_npc':'ef')+'.value';
  const amount=foundry.utils.getProperty(actor,path);
  if(!Number.isFinite(amount))throw Error('Confira a EF da ficha.');
  await actor.update(applyAmuletLoss(actor,{[path]:amount-damage}));
}

async function transferGear(item,actor){
  if(item.actor.uuid===actor.uuid)return;
  const data=item.toObject();
  for(const key of ['_id','_stats','folder','sort','ownership'])delete data[key];
  const [clone]=await actor.createEmbeddedDocuments('Item',[data]);
  try{await item.delete();}
  catch(error){await clone.delete();throw error;}
}

export async function controlRunes({item,sender,request,message}){
  const scene=game.scenes.get(request.sceneId);
  if(!scene||!item?.actor||!sender)throw Error('Runa indisponível.');
  const finish=content=>message.update({[status]:'done',content:'<p>'+content+'</p>'});
  if(request.mode==='fixed'){
    const field=list(scene).find(row=>row.id===request.original),trigger=scene.tokens.get(request.targets?.[0]);
    if(!field||field.item!==item.uuid||!sender.isGM||stamp(field)>=field.ends||!trigger?.actor||
      request.targets.length!==1||!range(scene,field.p,center(trigger),2))
      throw Error('A mesa deve marcar quem tocou ou moveu a runa ao alcance do ponto gravado.');
    const remaining=(field.remainingUses??1)-1;
    if(remaining>0)await scene.setFlag(MODULE_ID,fixed,list(scene).map(r=>r.id===field.id?{...r,remainingUses:remaining}:r));
    else await removeFixed(scene,field);
    const hit=new Set();
    for(const token of scene.tokens){
      const actor=token.actor;
      if(!alive(token)||hit.has(actor.uuid)||!range(scene,field.p,center(token),field.radius))continue;
      hit.add(actor.uuid);
      const {damage}=await absorbElement(actor,field.element,field.damage);
      if(damage)await actor._aplicarDano({valor:damage,isCura:false,curaTipo:null,isCritico:false},token.object??token);
    }
    await finish('Runa fixa disparada. '+hit.size+' ficha(s) dentro da área. Usos restantes: '+remaining+'.');
    return;
  }
  const bearer=await fromUuid(request.bearer),state=bearer&&structuredClone(ownerFlag(bearer));
  if(!state||state.id!==request.original||state.item!==item.uuid||!bearer.testUserPermission(sender,'OWNER'))
    throw Error('Somente quem controla a ficha portadora pode usar a runa móvel.');
  const obj=findRunedItem(state),other=scene.tokens.get(request.targets?.[0]);
  if(!obj)throw Error('O objeto gravado já não está em uma ficha.');
  if(request.mode==='gift'){
    if(!sender.isGM)throw Error('A mestragem confirma a entrega voluntária.');
    await removeMobile(bearer,state);
    await finish('Entrega voluntária registrada. O objeto pode ser transferido sem disparar a runa.');
    return;
  }
  const now=stamp(state);
  if(request.mode==='conceal'&&state.stealth&&state.extraUntil>now&&obj.actor.uuid===bearer.uuid){
    const skill=bearer.items.find(entry=>entry.type==='Habilidade'&&fold(entry.name)==='acoes furtivas');
    if(!skill||Number(skill.system.nivel)<=0)throw Error('A ficha precisa ter Ações Furtivas para rolar com o bônus rúnico.');
    const proxy=skill.clone({'system.total':Number(skill.system.total)+state.stealth},{keepId:true,parent:bearer});
    await proxy.rollHabilidade();
    await finish('Ações Furtivas para esconder '+esc(obj.name)+' com bônus de '+state.stealth+'.');
    return;
  }
  if(request.mode==='recall'&&state.recall&&state.extraUntil>now){
    if(obj.actor.uuid!==bearer.uuid){
      const roll=await spellResistance(obj.actor,state.force,'Magía',{whisper:message.whisper,card:message,token:obj});
      if(roll?.success!==false){await finish('O possuidor resistiu. O objeto não retornou.');return;}
      await transferGear(obj,bearer);
      await finish('O objeto retornou à ficha portadora.');
    }else await finish('O objeto já está na ficha. A mesa o devolve à mão de quem guarda a runa.');
    return;
  }
  const ownerToken=scene.tokens.find(token=>token.actor?.uuid===obj.actor.uuid);
  if(request.mode!=='ward'||!sender.isGM||!other?.actor||request.targets.length!==1||
    other.actor.uuid===bearer.uuid||!ownerToken||!range(scene,center(other),center(ownerToken),state.wardRange??2))throw Error('A mesa deve marcar quem tentou pegar o objeto ao toque.');
  const code=blockedKey(other.actor.uuid);
  if(state.denied[code]>now){await finish(esc(other.name)+' continua impedido de tocar o objeto.');return;}
  const rm=await spellResistance(other.actor,state.force,'Magía',{whisper:other.hidden?gm():message.whisper,card:message,token:other});
  if(rm?.success!==false){await finish(esc(other.name)+' passou na RM e pode tocar o objeto.');return;}
  state.denied[code]=now+(state.lockHours??24)*3600;
  await bearer.setFlag(MODULE_ID,mobile,state);
  await directEF(other.actor,state.damage);
  await finish(esc(other.name)+' perdeu '+state.damage+' de EF. Bloqueio de toque: '+(state.lockHours??24)+' h.');
}

export function registerRunes(enqueue,isGM){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const scene of game.scenes)for(const row of list(scene)){
        const actor=await fromUuid(row.caster),effect=actor?.effects.find(effect=>timer(effect)?.[mark]?.id===row.id);
        if(stamp(row)>=row.ends||!scene.regions.has(row.region)||!effect||effect.disabled)await removeFixed(scene,row);
      }
      for(const actor of tokens().values()){
        const state=ownerFlag(actor);
        if(!state)continue;
        if(!wardMarks(actor).some(effect=>timer(effect)[mark].id===state.id)){
          await removeMobile(actor,state);continue;
        }
        if(state.extraUntil&&stamp(state)>=state.extraUntil){
          const item=findRunedItem(state);
          if(item)await resetWeight(item);
        }
      }
    });
  };
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('canvasReady',sweep);
  Hooks.on('deleteActiveEffect',effect=>{if(timer(effect)?.[mark])sweep();});
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    for(const button of html.querySelectorAll('[data-rune-action]'))button.addEventListener('click',async()=>{
      const previous=message.getFlag(MODULE_ID,'castRequest');
      const item=previous&&await fromUuid(previous.itemUuid);
      const scenario=canvas.scene;
      if(!item||!scenario)return;
      const bearer=previous.targets?.map(id=>game.scenes.get(previous.sceneId)?.tokens.get(id)?.actor).find(actor=>ownerFlag(actor)?.id===message.id);
      if(!game.user.isGM&&!bearer?.testUserPermission(game.user,'OWNER'))return;
      await ChatMessage.create({whisper:[...new Set([game.user.id,...gm()])],content:'<p>Resolvendo runa.</p>',
        flags:{[MODULE_ID]:{castRequest:{kind:'runic-control',status:'pending',original:message.id,itemUuid:item.uuid,
          sceneId:scenario.id,bearer:bearer?.uuid,mode:button.dataset.runeAction,targets:[...game.user.targets].map(token=>token.id)}}}});
    });
  });
}
