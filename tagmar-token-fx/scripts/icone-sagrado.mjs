import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {center} from './resistance-areas.mjs';
import {calendarNow} from './timers.mjs';
import {rollSkillRank} from './seducao-effects.mjs';
import {syncTemporaryEH} from './temporary-eh.mjs';

const key='sacredIcon',status='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const clock=()=>calendarNow(game)??game.time.worldTime;
const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
const state=item=>item?.getFlag(MODULE_ID,key);
const ownerOK=(actor,user)=>actor?.testUserPermission(user,'OWNER');
const observerIds=()=>game.users.filter(user=>user.isGM).map(user=>user.id);
const actorList=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const cache=()=>[...actorList().values()].flatMap(actor=>actor.items.filter(item=>state(item)));
const ally=(a,b)=>a.actor.uuid===b.actor.uuid||a.disposition!==0&&a.disposition===b.disposition;
const living=token=>!token.actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead');
const keyFor=(id,kind)=>'icone-sagrado:'+id+':'+kind;
const iconMark=effect=>timer(effect)?.iconBattle;
const sameCombat=(combat,scene)=>combat?.started&&(combat.scene?.id??combat.sceneId)===scene.id;
const eh=actor=>actor.system[actor.type==='NPC'?'eh_npc':'eh']?.value;
const position=(scene,a,b)=>{
  const source=center(a),target=center(b),scale=scene.grid.size/scene.grid.distance;
  return source&&target&&scale>0?Math.hypot(source.x-target.x,source.y-target.y)/scale:Infinity;
};

function visibleTo(scene,bearer,target){
  if(bearer.hidden||target.actor.statuses.has('blind')||target.actor.statuses.has('blinded')||position(scene,bearer,target)>100)return false;
  if(bearer.id===target.id||!canvas.ready||canvas.scene.id!==scene.id||!target.object?.vision)return true;
  const line=CONFIG.Canvas.polygonBackends?.sight;
  if(typeof line?.testCollision!=='function')return true;
  return !line.testCollision(center(target),center(bearer),{mode:'any',type:'sight',source:target.object.vision});
}

function eligible(scene,bearer,data,combat){
  const chosen=new Set(data.soldiers);
  const fighters=new Set(combat.combatants.map(entry=>entry.tokenId));
  return new Map(scene.tokens.filter(token=>token.actor&&['NPC','Personagem'].includes(token.actor.type)&&living(token)&&
    (chosen.size?chosen.has(token.id):fighters.has(token.id)&&ally(bearer,token))&&visibleTo(scene,bearer,token))
    .map(token=>[token.actor.uuid,token]));
}

async function clear(actor,id,kinds=['blessing','fear','penalty']){
  const ids=actor?.effects.filter(effect=>iconMark(effect)?.id===id&&kinds.includes(iconMark(effect).kind)).map(effect=>effect.id)??[];
  if(!ids.length)return;
  await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
  await syncTemporaryEH(actor);
}

async function mark(token,spell,battle,kind,config,applyMarker){
  const actor=token.actor,whisper=token.hidden?observerIds():battle.whisper;
  return applyMarker(actor,spell,{reviewedLevel:battle.level,markerKey:keyFor(battle.id,kind),
    effectCondition:'Até o fim da batalha',iconBattle:{id:battle.id,kind,combat:battle.combat},...config},
    token.object??{document:token},battle.id,whisper);
}

async function updateBattle(gear,battle,applyMarker){
  const scene=game.scenes.get(battle.scene),combat=game.combats.get(battle.combat),source=scene?.tokens.get(battle.bearer);
  if(!scene||!sameCombat(combat,scene)||!source?.actor||source.actor.uuid!==gear.actor.uuid)return closeBattle(gear,battle);
  if(battle.destroyed)return;
  const spell=await fromUuid(battle.spell),targets=eligible(scene,source,battle,combat),actual=[];
  if(!spell)return closeBattle(gear,battle);
  for(const uuid of battle.beneficiaries.filter(uuid=>!targets.has(uuid)))await clear(await fromUuid(uuid),battle.id,['blessing']);
  for(const [uuid,token] of targets){
    const has=token.actor.effects.some(effect=>!effect.disabled&&iconMark(effect)?.id===battle.id&&iconMark(effect).kind==='blessing');
    if(!has){
      await mark(token,spell,battle,'blessing',{effectName:'Ícone Sagrado · Bênção',braveryWard:100,
        temporaryEH:battle.hero,strictTemporaryEH:true,combatModifier:battle.bonus,resistanceModifier:battle.bonus,moraleBonus:battle.bonus,
        effectNote:'Enquanto vir o símbolo, dentro do alcance. Imune às magias de medo.'},applyMarker);
    }
    actual.push(uuid);
  }
  if(actual.join()!==battle.beneficiaries.join())await gear.setFlag(MODULE_ID,key,{...state(gear),battle:{...battle,
    beneficiaries:actual,witnesses:[...new Set([...battle.witnesses,...actual])]}});
}

async function closeBattle(gear,battle){
  for(const uuid of battle.witnesses)await clear(await fromUuid(uuid),battle.id);
  await gear.update({['flags.'+MODULE_ID+'.'+key+'.-=battle']:null});
}

async function qualityLoss(gear,battle,spell,applyMarker,persist=true){
  const scene=game.scenes.get(battle.scene),saves=[];
  for(const uuid of battle.witnesses){
    const actor=await fromUuid(uuid),token=scene?.tokens.find(entry=>entry.actor?.uuid===uuid);
    await clear(actor,battle.id,['blessing']);
    if(!actor||!token||!living(token))continue;
    const rm=await spellResistance(actor,battle.level,'Magía',{whisper:token.hidden?observerIds():battle.whisper});
    if(rm?.success===false){
      await mark(token,spell,battle,'penalty',{effectName:'Ícone Sagrado · Ânimo quebrado',combatModifier:-7,
        effectNote:'Falha na RM após a destruição do símbolo.'},applyMarker);
      saves.push(esc(actor.name));
    }
    if(!(eh(actor)>0))await mark(token,spell,battle,'fear',{effectName:'Ícone Sagrado · Fuga ou rendição',
      effectNote:'A mesa conduz fuga ou rendição. Um teste de Liderança Muito Difícil pode impedir a fuga.'},applyMarker);
  }
  if(persist)await gear.setFlag(MODULE_ID,key,{...state(gear),destroyed:true,battle:{...battle,ef:0,destroyed:true}});
  return saves;
}

const button=(action,label)=>'<button type=button data-icon-action="'+action+'">'+label+'</button>';
export async function invokeHolyIcon({item,c,source,scene,record,message,karma,pay,applyMarker,sender}){
  const caster=item.actor,gold=Number(caster.system.dinheiro?.mo),plan=c.holyIcon;
  const [label,group='',...unexpected]=String(record?.subject??'').split('|').map(word=>word.trim());
  if(!karma||!Number.isFinite(gold)||unexpected.length||!label)throw Error('Informe o objeto simbólico e confira ouro e Karma.');
  const objects=caster.items.filter(entry=>entry.id!==item.id&&['Pertence','Defesa','Combate'].includes(entry.type)&&normalize(entry.name)===normalize(label));
  const gear=objects.length===1?objects[0]:null;
  if(!gear)throw Error('Encontre um objeto de nome único na ficha do sacerdote.');
  const original=state(gear);
  if(plan.mode==='prepare'){
    if(group||original||gold<(plan.gold??50))throw Error('Escolha um objeto sem ícone e tenha '+(plan.gold??50)+' moedas de ouro para a preparação.');
    await gear.setFlag(MODULE_ID,key,{id:message.id,prepared:clock()+(plan.days??30)*86400,spell:item.uuid});
    try{await pay(caster,karma,{'system.dinheiro.mo':gold-(plan.gold??50)});}
    catch(error){await gear.unsetFlag(MODULE_ID,key);throw error;}
    await message.update({[status]:'done',content:'<p>'+esc(gear.name)+' em preparação. O item ficará pronto após '+(plan.days??30)+' dia(s) de ritual.</p>'});
    return;
  }
  const cost=2*c.reviewedLevel,combat=game.combats.find(entry=>sameCombat(entry,scene));
  if(!original||original.destroyed||original.battle||original.prepared>clock()||!combat||gold<cost)
    throw Error('É preciso ter o ícone preparado, uma batalha ativa e '+cost+' moedas de ouro.');
  if(group&&!sender.isGM)throw Error('Somente a mestragem indica uma lista específica de soldados.');
  const soldiers=group.split(',').map(name=>name.trim()).filter(Boolean).map(name=>{
    const matches=scene.tokens.filter(token=>normalize(token.name)===normalize(name)&&token.actor);
    if(matches.length!==1)throw Error('Informe o nome único de cada soldado na cena.');
    return matches[0].id;
  });
  const battle={id:message.id,scene:scene.id,combat:combat.id,bearer:source.id,level:c.reviewedLevel,
    spell:item.uuid,ef:plan.ef,hero:plan.hero,bonus:plan.bonus,soldiers:[...new Set(soldiers)],beneficiaries:[],
    witnesses:[],whisper:message.whisper};
  await gear.setFlag(MODULE_ID,key,{...original,battle});
  try{
    await updateBattle(gear,battle,applyMarker);
    await pay(caster,karma,{'system.dinheiro.mo':gold-cost});
  }catch(error){await closeBattle(gear,state(gear)?.battle??battle);throw error;}
  await message.update({[status]:'done',content:'<p>'+esc(gear.name)+' ativado para esta batalha. EF do ícone '+plan.ef+'.</p>'+
    '<label>Dano ao ícone <input type=number min=1 step=1 data-icon-damage></label>'+
    button('damage','Aplicar dano ao ícone')+button('lead','Testar liderança para conter a fuga')});
}

export async function holyIconAction({item,sender,request,message,applyMarker}){
  const gear=await fromUuid(request.gear),data=state(gear),battle=data?.battle;
  if(!battle||battle.id!==request.original||battle.spell!==item?.uuid||!sender?.isGM)
    throw Error('Somente a mestragem registra dano e Liderança de um ícone ativo.');
  const scene=game.scenes.get(battle.scene);
  if(!scene||!sameCombat(game.combats.get(battle.combat),scene))throw Error('A batalha já terminou.');
  let result;
  if(request.mode==='damage'&&!battle.destroyed){
    if(!Number.isSafeInteger(request.amount)||request.amount<=0)throw Error('Informe dano positivo ao ícone.');
    const remaining=Math.max(0,battle.ef-request.amount);
    if(remaining){
      await gear.setFlag(MODULE_ID,key,{...data,battle:{...battle,ef:remaining}});
      result='EF restante do ícone '+remaining+'.';
    }else{
      const list=await qualityLoss(gear,battle,item,applyMarker);
      result='Ícone destruído. '+(list.length?'Falharam na RM '+list.join(', ')+'.':'Nenhum soldado falhou na RM.');
    }
  }else if(request.mode==='lead'&&battle.destroyed){
    const token=scene.tokens.get(request.leader),leader=token?.actor;
    const skill=leader?.items.find(entry=>entry.type==='Habilidade'&&normalize(entry.name)==='lideranca'&&Number(entry.system.nivel)>0);
    if(!skill)throw Error('Marque o líder com a habilidade Liderança.');
    const passed=await rollSkillRank(skill)>=5;
    if(passed)for(const uuid of battle.witnesses)await clear(await fromUuid(uuid),battle.id,['fear']);
    result=passed?'Liderança Muito Difícil superada. Os soldados não precisam fugir.':'O teste de Liderança falhou.';
  }else throw Error('Ação indisponível para este ícone.');
  await message.update({[status]:'done',content:'<p>'+result+'</p>'});
}

export function registerHolyIcons(enqueue,isGM,applyMarker){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{for(const gear of cache()){
      const battle=state(gear)?.battle;
      if(battle)await updateBattle(gear,battle,applyMarker);
    }});
  };
  Hooks.on('combatTurnChange',sweep);
  Hooks.on('deleteCombat',combat=>{
    if(isGM())void enqueue(async()=>{
      for(const actor of actorList().values())for(const id of new Set(actor.effects.filter(effect=>iconMark(effect)?.combat===combat.id).map(effect=>iconMark(effect).id)))
        await clear(actor,id);
    });
    sweep();
  });
  Hooks.on('canvasReady',sweep);
  Hooks.on('updateToken',(token,changes)=>{
    if(['x','y','hidden','disposition'].some(key=>key in changes))sweep();
  });
  Hooks.on('deleteItem',gear=>{
    const battle=state(gear)?.battle;
    if(battle&&!battle.destroyed&&isGM())void enqueue(async()=>{
      const spell=await fromUuid(battle.spell);
      if(spell&&game.combats.get(battle.combat))await qualityLoss(gear,battle,spell,applyMarker,false);
      else for(const uuid of battle.witnesses)await clear(await fromUuid(uuid),battle.id);
    });
  });
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    if(!game.user.isGM)return;
    for(const button of html.querySelectorAll('[data-icon-action]'))button.addEventListener('click',async()=>{
      const previous=message.getFlag(MODULE_ID,'castRequest'),item=previous&&await fromUuid(previous.itemUuid);
      const gear=item?.actor?.items.find(entry=>state(entry)?.battle?.id===message.id);
      if(!gear)return;
      await ChatMessage.create({whisper:[...new Set([game.user.id,...observerIds()])],content:'<p>Ícone Sagrado.</p>',
        flags:{[MODULE_ID]:{castRequest:{kind:'holy-icon-action',status:'pending',itemUuid:item.uuid,
          original:message.id,gear:gear.uuid,mode:button.dataset.iconAction,
          amount:html.querySelector('[data-icon-damage]')?.valueAsNumber,leader:[...game.user.targets][0]?.id}}}});
    });
  });
}

