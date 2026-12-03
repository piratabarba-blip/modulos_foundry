import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {center} from './resistance-areas.mjs';
import {fieldExposureStamp} from './persistent-fields.mjs';
import {calendarNow} from './timers.mjs';
import {rollSkillRank} from './seducao-effects.mjs';

const key='weatherFields',status='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
const current=field=>field.clock==='world'?game.time.worldTime:calendarNow(game);
const get=scene=>scene.getFlag(MODULE_ID,key)??[];
const gmIds=()=>game.users.filter(user=>user.isGM).map(user=>user.id);
const within=(scene,field,token)=>{
  const p=center(token);
  return p&&Math.hypot(p.x-field.x,p.y-field.y)<=field.radius*scene.grid.size/scene.grid.distance+0.001;
};
const valid=(actor,scene)=>[...actor.effects].filter(effect=>{
  const state=timer(effect);
  return Boolean(scene&&state?.spirits)&&state.spirits.sceneId===scene.id&&!state.expired&&!effect.disabled&&!effect.isSuppressed&&current(state)<state.endsAt;
});

export const isSpiritField=field=>field?.kind==='nature-spirits';
export const spiritMagicPenalty=(actor,scene)=>-valid(actor,scene).reduce((sum,entry)=>sum+timer(entry).spirits.penalty,0);

const knownMystic=actor=>actor.items.some(item=>item.type==='Magia'&&Number(item.system.nivel)>0);
const sides=(a,b)=>a===1&&b===-1||a===-1&&b===1;
function adversaries(scene,field,source){
  return new Map(scene.tokens.filter(token=>token.actor&&token.actor.uuid!==source.actor?.uuid&&
    ['NPC','Personagem'].includes(token.actor.type)&&!token.actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')&&
    (sides(source.disposition,token.disposition)||field.designated?.includes(token.id))&&within(scene,field,token))
    .map(token=>[token.actor.uuid,token]));
}

async function clearActor(actor,field,kind){
  if(!actor)return;
  const ids=actor.effects.filter(effect=>{
    const state=timer(effect)?.spirits;
    return state?.id===field.id&&(!kind||state.kind===kind);
  }).map(effect=>effect.id);
  if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
}

export async function clearSpiritField(field){
  for(const uuid of new Set([...field.inside,...(field.confined??[])]))await clearActor(await fromUuid(uuid),field);
}

async function mark(token,field,item,kind,applyMarker){
  const confined=kind==='confined',actor=token.actor;
  const passive=actor.system.d_passiva;
  const config={reviewedLevel:field.level,markerKey:field.id+':'+kind,
    effectName:confined?'Invocar Espíritos · Confinamento':'Invocar Espíritos · Interferência',
    spirits:{id:field.id,sceneId:token.parent.id,kind,penalty:confined?0:field.penalty},
    effectNote:confined?'Sem ações. Defende-se com defesa passiva e pode usar EH.':'Concentração Difícil para evocar ou manter uma magia.',
    ...(confined?{blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,
      spiritPassive:{category:passive?.categoria,value:passive?.valor}}:
      {combatModifier:-field.penalty,skillModifier:-field.penalty})
  };
  await applyMarker(actor,item,config,token.object??{document:token},field.id,token.hidden?gmIds():field.whisper,
    {clock:field.clock,endsAt:field.endsAt});
}

async function concentration(actor,whisper){
  const skill=actor.items.find(entry=>['Tecnica_Combate','Habilidade'].includes(entry.type)&&
    fold(entry.name)==='concentracao'&&Number(entry.system.nivel)>0);
  const passed=Boolean(skill&&await rollSkillRank(skill)>=4);
  await ChatMessage.create({whisper,content:'<p>'+esc(actor.name)+' · Concentração Difícil · '+(passed?'Passou.':'Falhou.')+'</p>'});
  return passed;
}

export async function checkSpiritsEvocation(item,scene,whisper){
  if(item.type!=='Magia'||!spiritMagicPenalty(item.actor,scene))return true;
  return concentration(item.actor,whisper);
}

function maintained(actor){
  return actor.effects.filter(effect=>{
    const state=timer(effect);
    return !effect.disabled&&!state?.expired&&!state?.spirits&&(/concentr|orand|cantand|tocand/u.test(fold(state?.condition))||
      Boolean(state?.concentration||state?.maintainedCasting));
  });
}

export async function reconcileSpiritField(scene,field,applyMarker){
  if(current(field)<field.ready)return;
  const source=scene.tokens.get(field.sourceId),item=source&&await fromUuid(field.itemUuid);
  if(!item||!source?.actor){field.canceled=true;return;}
  const point=center(source);
  if(!point)return;
  if(field.x!==point.x||field.y!==point.y){
    const region=scene.regions.get(field.regionId),radius=field.radius*scene.grid.size/scene.grid.distance;
    if(region)await region.update({shapes:[{type:'ellipse',x:point.x,y:point.y,radiusX:radius,radiusY:radius}]});
    field.x=point.x;field.y=point.y;
  }
  const inside=adversaries(scene,field,source),round=fieldExposureStamp(scene,field.started);
  for(const uuid of field.inside.filter(uuid=>!inside.has(uuid)))await clearActor(await fromUuid(uuid),field,'penalty');
  for(const [uuid,token] of inside){
    const actor=token.actor,entry=valid(actor,scene).some(effect=>timer(effect).spirits.id===field.id&&timer(effect).spirits.kind==='penalty');
    if(!entry)await mark(token,field,item,'penalty',applyMarker);
    const id=token.id,effects=knownMystic(actor)?maintained(actor):[];
    if(effects.length&&field.hits[id]!==round){
      field.hits[id]=round;
      if(!await concentration(actor,token.hidden?gmIds():field.whisper))
        await actor.deleteEmbeddedDocuments('ActiveEffect',effects.map(effect=>effect.id));
    }
  }
  field.inside=[...inside.keys()];
}

const measurement=value=>Number(String(value??'').replace(',','.').match(/\d+(?:\.\d+)?/u)?.[0]);
export const spiritFieldControls=field=>field.capacity>0?
  '<button type=button data-spirit-confinement>Confinar adversários marcados</button>':'';
export async function confineSpirits({item,sender,request,message,applyMarker}){
  const scene=game.scenes.get(request.sceneId),field=scene&&structuredClone(get(scene).find(entry=>entry.id===request.original));
  const source=field&&scene.tokens.get(field.sourceId);
  if(!source||!isSpiritField(field)||field.canceled||current(field)>=field.endsAt||
    !item||item.uuid!==field.itemUuid||!sender||!item.actor.testUserPermission(sender,'OWNER'))
    throw Error('O campo de Invocar Espíritos já terminou ou está indisponível.');
  if(current(field)<field.ready)throw Error('Aguarde o fim da evocação para confinar os adversários.');
  const round=fieldExposureStamp(scene,field.started);
  if(field.limitRound!==round){
    field.limitRound=round;
    field.used=0;
  }
  field.confined??=[];
  field.attempted??=[];
  const limit=Math.max(0,field.capacity-field.confined.length-field.used),selected=request.targets;
  if(!Array.isArray(selected)||!selected.length)throw Error('Marque pelo menos um adversário como alvo no mapa e clique em Confinar.');
  if(!limit)throw Error('Nenhuma tentativa de confinamento disponível nesta rodada.');
  if(selected.length>limit)throw Error('Você marcou '+selected.length+' alvos. Escolha até '+limit+' nesta rodada.');
  const inside=adversaries(scene,field,source),seen=new Set();
  const tokens=selected.map(id=>{
    const token=scene.tokens.get(id),actor=token?.actor,uuid=actor?.uuid;
    if(!actor||token.hidden&&!sender.isGM)throw Error('Um dos alvos marcados está indisponível.');
    if(!within(scene,field,token))throw Error(token.name+' está fora da área de Invocar Espíritos.');
    if(inside.get(uuid)?.id!==id)throw Error(token.name+' precisa estar entre os adversários da área.');
    if(seen.has(uuid)||field.attempted.includes(uuid))throw Error(token.name+' já foi escolhido para a RM deste campo.');
    const height=measurement(actor.system.altura),weight=measurement(actor.system.peso);
    if(!(height>0)||!Number.isFinite(weight))throw Error('Confira a altura e o peso de '+token.name+' na aba Básico.');
    if(height>2||weight>200)throw Error(token.name+' excede o limite de 2 m ou 200 kg da magia.');
    seen.add(uuid);
    return token;
  });
  const save=()=>scene.setFlag(MODULE_ID,key,get(scene).map(entry=>entry.id===field.id?field:entry));
  field.used+=tokens.length;
  field.attempted.push(...seen);
  await save();
  let trapped=0;
  for(const token of tokens){
    const result=await spellResistance(token.actor,field.force,'Magía',{whisper:token.hidden?gmIds():field.whisper,token:token});
    if(result?.success!==false)continue;
    await mark(token,field,item,'confined',applyMarker);
    field.confined.push(token.actor.uuid);
    field.used-=1;
    trapped+=1;
    await save();
  }
  await message.update({[status]:'done',content:'<p>Invocar Espíritos · '+trapped+' adversário(s) confinado(s).</p>'});
}

const registered=new WeakSet();
export function registerSpiritFieldControls(){
  Hooks.on('preUpdateToken',(token,changes,options,userId)=>{
    if(!token.actor||!['x','y','elevation'].some(field=>field in changes)||game.users.get(userId)?.isGM)return;
    if(!valid(token.actor,token.parent).some(effect=>timer(effect).spirits.kind==='confined'))return;
    ui.notifications.warn('Invocar Espíritos impede o movimento deste token.');
    return false;
  });
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const button=html.querySelector('[data-spirit-confinement]');
    if(!button||registered.has(button))return;
    registered.add(button);
    button.addEventListener('click',async()=>{
      const request=message.getFlag(MODULE_ID,'castRequest'),item=request&&await fromUuid(request.itemUuid);
      if(!item?.isOwner||canvas.scene?.id!==request.sceneId)return;
      if(!game.user.targets.size)return ui.notifications.warn('Marque um adversário como alvo no mapa antes de clicar em Confinar.');
      await ChatMessage.create({whisper:[...new Set([game.user.id,...gmIds()])],content:'<p>Confinando adversários.</p>',
        flags:{[MODULE_ID]:{castRequest:{kind:'spirit-confinement',status:'pending',original:message.id,
          sceneId:request.sceneId,itemUuid:item.uuid,targets:[...game.user.targets].map(token=>token.id)}}}});
    });
  });
}

