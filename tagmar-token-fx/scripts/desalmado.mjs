import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const path='flags.'+MODULE_ID+'.';
const mark='desalmadoCapture', memory='desalmadoMemory', curse='desalmadoCurse';
const interval=7*86400;
const now=()=>calendarNow(game)??game.time.worldTime;
const deadStatus=()=>CONFIG.specialStatusEffects?.DEFEATED??'dead';
const baseEF=actor=>actor.type==='NPC'?actor.system.ef_npc:actor.system.ef;
const dead=actor=>!actor||actor.statuses.has(deadStatus())||baseEF(actor)?.value<=-16;
const subdued=actor=>actor.statuses.has('unconscious')||baseEF(actor)?.value<=0;
const esc=text=>foundry.utils.escapeHTML(String(text));
const normalize=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const allActors=()=>new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');

function duplicate(item,flags){
  const data=item.toObject();
  for(const field of ['_id','folder','_stats','ownership','sort'])delete data[field];
  return {...data,flags:{...data.flags,[MODULE_ID]:{...data.flags?.[MODULE_ID],...flags}}};
}

const eligible=item=>['Habilidade','Combate','Tecnica_Combate','TecnicaCombate','Tecnica de Combate'].includes(item.type)||
  item.type==='Magia'&&Number(item.system.nivel)>0&&!/^<?.*efeitos especiais>?$/i.test(item.name.trim());

function distance(a,b){
  const unit=a.parent.grid.distance/a.parent.grid.size;
  return Math.hypot((a.object.center.x-b.object.center.x)*unit,(a.object.center.y-b.object.center.y)*unit,
    (a.elevation??0)-(b.elevation??0));
}

async function report(message,text){
  await message.update({[path+'castRequest.status']:'done',content:'<p>'+esc(text)+'</p>'});
}

export async function resolveSoulless({item,c,source,target,record,sender,message,applyMarker}){
  const victim=target?.actor, eater=item.actor;
  if(!sender.isGM)throw Error('A mestragem confirma o consumo da alma e as memórias arcanas.');
  const opts=typeof c.soulless==='object'?c.soulless:null;
  if((opts?.action??c.soulless)==='mirror'){
    await applyMarker(eater,item,{reviewedLevel:1,duration:opts?c.duration:1,unit:opts?c.unit:'rounds',markerKey:message.id,
      effectName:'Desalmado · Diante do espelho',effectNote:'A mestragem conduz a reação ao espelho.',
      blocksSpells:opts?.spells!==false,blocksTraining:opts?.training!==false,blocksWeaponAttacks:opts?.attack!==false,blocksMovement:!!opts?.hold},
      source.object,message.id,message.whisper);
    return report(message,'Reação ao espelho registrada.');
  }
  if(!victim||victim.uuid===eater.uuid)throw Error('Marque outra ficha como alvo.');
  if(!opts&&(dead(victim)||dead(eater)||!subdued(victim)||distance(source,target)>2))
    throw Error('Marque uma vítima viva, desacordada e ao alcance do toque.');
  if(victim.getFlag(MODULE_ID,mark)||victim.getFlag(MODULE_ID,curse)||victim.items.some(entry=>entry.name===item.name&&entry.type==='Magia'))
    throw Error('A vítima já carrega uma maldição de Desalmado.');
  const spellSelection=new Set(String(opts?.spells===false?'':record?.subject??'').split(',').map(normalize).filter(value=>value&&value!=='nenhuma'));
  const arcane=victim.items.filter(entry=>entry.type==='Magia'&&eligible(entry)&&spellSelection.has(normalize(entry.name)));
  if(new Set(arcane.map(entry=>normalize(entry.name))).size!==spellSelection.size)
    throw Error('Confira os nomes das magias na ficha do alvo ou deixe a seleção vazia.');
  const choices=[...victim.items.filter(entry=>entry.type!=='Magia'&&eligible(entry)&&
    opts?.[entry.type==='Habilidade'?'skills':entry.type==='Combate'?'combat':'techniques']!==false),...arcane];
  const seconds=opts?c.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400,weeks:604800})[c.unit]:interval;
  if(!Number.isFinite(seconds)||seconds<=0)throw Error('Confira o prazo de absorção no FX.');
  const metadata={id:message.id,source:eater.uuid,deadline:now()+seconds,whisper:message.whisper,
    items:choices.map(entry=>duplicate(entry,{[memory]:message.id,desalmadoGrowth:!!opts?.growth}))};
  let cursed;
  try{
    [cursed]=await victim.createEmbeddedDocuments('Item',[duplicate(item,{[curse]:message.id})]);
    await applyMarker(victim,item,{reviewedLevel:1,effectCondition:'Até o fim do prazo ou a destruição do Desalmado',
      effectName:'Desalmado · Alma consumida',markerKey:message.id,
      effectNote:'Enquanto a alma estiver aprisionada, destruir o Desalmado original pode redimir a vítima.'},
      target.object,message.id,message.whisper);
    await victim.setFlag(MODULE_ID,mark,{...metadata,power:cursed.id});
  }catch(error){
    const effect=victim.effects.find(entry=>timer(entry)?.markerKey===message.id);
    if(effect)await effect.delete();
    if(cursed?.id&&victim.items.has(cursed.id))await curedDelete(victim,cursed.id);
    throw error;
  }
  return report(message,'Alma consumida. As memórias serão absorvidas ao fim do prazo se o Desalmado sobreviver.');
}

const curedDelete=(actor,id)=>actor.deleteEmbeddedDocuments('Item',[id]);

async function finalize(victim,link,source,freed){
  const effect=victim.effects.find(entry=>timer(entry)?.markerKey===link.id);
  if(freed){
    if(victim.items.has(link.power))await curedDelete(victim,link.power);
    if(effect)await effect.delete();
  }else{
    const existing=source.items.filter(entry=>entry.getFlag(MODULE_ID,memory)===link.id);
    if(!existing.length&&link.items.length)await source.createEmbeddedDocuments('Item',link.items);
    if(effect)await effect.delete();
    await victim.setFlag(MODULE_ID,curse,{source:link.source,endedAt:now(),power:link.power});
  }
  await victim.unsetFlag(MODULE_ID,mark);
  await ChatMessage.create({whisper:link.whisper,content:'<p>'+esc(freed?
    victim.name+' foi redimido pela destruição do Desalmado.':
    'As memórias de '+victim.name+' foram absorvidas. Uma intervenção divina pode redimir a vítima.')+'</p>'});
}

export function registerSoulless(enqueue,isGM){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const actor of allActors().values()){
        const link=actor.getFlag(MODULE_ID,mark);
        if(!link)continue;
        const source=await fromUuid(link.source);
        if(dead(source))await finalize(actor,link,source,true);
        else if(now()>=link.deadline)await finalize(actor,link,source,false);
      }
    });
  };
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('updateActor',(actor,changes)=>{
    if(changes.system?.ef_npc||changes.system?.ef||changes.statuses)sweep();
  });
  Hooks.on('createActiveEffect',effect=>{if(effect.statuses.has(deadStatus()))sweep();});
  Hooks.on('deleteActor',sweep);
  Hooks.on('preUpdateItem',(item,changes)=>{
    const previous=Number(item.system.nivel);
    if(item.getFlag(MODULE_ID,memory)&&!item.getFlag(MODULE_ID,'desalmadoGrowth')&&Number(changes.system?.nivel)>previous){
      ui.notifications.warn('As memórias absorvidas pelo Desalmado não podem evoluir.');
      return false;
    }
  });
}

