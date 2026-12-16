import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const flag='zoophagySkill', origin='zoophagyGrant';
const stamp=()=>calendarNow(game)??game.time.worldTime;
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=text=>foundry.utils.escapeHTML(String(text));
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const skillLevel=item=>Number(item.system.nivel);
const skillTotal=item=>{
  const stored=Number(item.system.total);
  return Number.isFinite(stored)&&stored!==0?stored:skillLevel(item);
};
const sizes={pequeno:1,medio:2,grande:3};
const isDead=actor=>actor?.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||actor?.system.ef_npc?.value<=-16;
const all=()=>new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));

function useIsActive(actor,id){
  return actor.effects.some(effect=>{
    const config=timer(effect);
    const now=config?.clock==='world'?game.time.worldTime:stamp();
    return !effect.disabled&&!config?.expired&&config?.[origin]===id&&config.endsAt>now;
  });
}

function borrowedSkill(item,original,id){
  const data=item.toObject();
  delete data._id;delete data._stats;delete data.folder;
  data.effects=[];
  if(original&&skillLevel(original)>0){
    const desired=skillTotal(item),existing=skillTotal(original),level=skillLevel(original);
    if(Number.isFinite(desired)&&Number.isFinite(existing))
      data.system={...original.toObject().system,nivel:Math.max(1,desired-existing+level),total:desired};
  }
  if(!Number(data.system.total))data.system.total=skillTotal(item);
  data.flags={...data.flags,[MODULE_ID]:{[flag]:id}};
  return data;
}

export async function resolveZoophagy({item,c,source,target,record,message,karma,pay,applyMarker}){
  const corpse=target?.actor,owner=item.actor,size=sizes[fold(record?.subject)];
  const fx=c.zoophagy.edited?c.zoophagy:null;
  if(fx&&(!karma||!corpse))throw Error('Marque uma ficha como fonte da Zoofagia e confira o Karma.');
  if(!fx&&(!karma||!corpse||corpse.type!=='NPC'||!isDead(corpse)||corpse.uuid===owner.uuid))
    throw Error('Marque uma ficha de animal morto ao alcance do toque.');
  const category=corpse.flags?.tagmarSync?.categoryCode;
  if(!fx&&category&&!['AG','AD'].includes(category))throw Error('Use uma ficha da categoria Animais.');
  if(!fx&&(!size||size>c.zoophagy.size))throw Error('Informe um porte permitido por este nível: pequeno, médio ou grande.');
  const eligible=corpse.items.filter(entry=>{
    if(entry.type!=='Habilidade'||!(skillLevel(entry)>0)||entry.getFlag(MODULE_ID,flag))return false;
    const name=fold(entry.name);
    return fx?fx.skills&&(!fx.include.length||fx.include.includes(name))&&!fx.skip.includes(name):name!=='voar';
  });
  const best=new Map();
  for(const entry of eligible){
    const key=fold(entry.name);
    if(!best.has(key)||skillTotal(entry)>skillTotal(best.get(key)))best.set(key,entry);
  }
  const grants=[];
  for(const [key,entry] of best){
    const own=owner.items.filter(skill=>skill.type==='Habilidade'&&fold(skill.name)===key&&!skill.getFlag(MODULE_ID,flag))
      .sort((a,b)=>skillTotal(b)-skillTotal(a))[0];
    if(own&&skillLevel(own)>0&&skillTotal(own)>=skillTotal(entry))continue;
    grants.push(borrowedSkill(entry,own,message.id));
  }
  const duration=fx?c.duration+' '+({seconds:'s',rounds:'rodada(s)',minutes:'min',hours:'h',days:'dia(s)'}[c.unit]??c.unit):'48 horas';
  const before=owner.effects.filter(effect=>timer(effect)?.[origin]);
  const old=owner.items.filter(entry=>entry.getFlag(MODULE_ID,flag));
  await message.update({[status]:'running'});
  let created=[],marker;
  try{
    if(grants.length)created=await owner.createEmbeddedDocuments('Item',grants);
    await applyMarker(owner,item,{...c,markerKey:message.id,effectName:'Zoofagia · '+corpse.name,
      zoophagyGrant:message.id,resourceMode:'bonuses',bonuses:c.zoophagy.rf?[{attribute:'RFIS',value:c.zoophagy.rf}]:[],
      attackAugment:fx&&!fx.column&&!fx.damage?null:{column:fx?.column??c.reviewedLevel,damage:c.zoophagy.damage,mundane:true},
      effectNote:fx?created.length+' habilidade(s) de '+corpse.name+' por '+duration+'. '+c.effectNote:'Assume habilidades de '+corpse.name+' por 48 horas. Características singulares são decididas pela mestragem.'},
      source.object,message.id,message.whisper);
    marker=owner.effects.find(effect=>timer(effect)?.markerKey===message.id);
    if(!marker)throw Error('As capacidades animais não foram registradas.');
    await pay(owner,karma);
  }catch(error){
    if(created.length)await owner.deleteEmbeddedDocuments('Item',created.map(entry=>entry.id));
    if(marker)await marker.delete();
    throw error;
  }
  if(before.length)await owner.deleteEmbeddedDocuments('ActiveEffect',before.map(effect=>effect.id));
  if(old.length)await owner.deleteEmbeddedDocuments('Item',old.map(entry=>entry.id));
  await message.update({[status]:'done',content:'<p>Zoofagia '+c.reviewedLevel+' · '+esc(corpse.name)+'. '+created.length+' habilidade(s) temporária(s) por '+esc(duration)+'.</p>'});
}

export async function rollZoophagySkill(item){
  const owner=item.actor;
  if(!item.isOwner||item.type!=='Habilidade'||!owner)return false;
  const borrowed=item.getFlag(MODULE_ID,flag);
  if(borrowed&&!useIsActive(owner,borrowed))throw Error('A habilidade temporária de Zoofagia terminou.');
  if(borrowed)return false;
  const key=fold(item.name);
  const best=owner.items.find(entry=>{
    const id=entry.getFlag(MODULE_ID,flag);
    return id&&entry.type==='Habilidade'&&fold(entry.name)===key&&useIsActive(owner,id)&&
      (!skillLevel(item)||skillTotal(entry)>skillTotal(item));
  });
  if(!best)return false;
  await best.rollTagmarItem();
  return true;
}

export function registerZoophagy(enqueue,isGM){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const actor of all().values()){
        const expired=actor.items.filter(entry=>{
          const id=entry.getFlag(MODULE_ID,flag);
          return id&&!useIsActive(actor,id);
        });
        if(expired.length)await actor.deleteEmbeddedDocuments('Item',expired.map(entry=>entry.id));
      }
    });
  };
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('canvasReady',sweep);
  Hooks.on('deleteActiveEffect',effect=>{if(timer(effect)?.[origin])sweep();});
}


