import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const flag='possessionSwap';
const spiritItem='possessionSkill';
const stamp=()=>calendarNow(game)??game.time.worldTime;
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const soulAttrs=['INT','AUR','CAR'];
const unitSeconds={seconds:1,minutes:60,rounds:15,hours:3600,days:86400,weeks:604800};
const field=(actor,name)=>name+(actor.type==='NPC'?'_npc':'');
const states=()=>new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const active=actor=>actor?.getFlag(MODULE_ID,flag);
const deadStatus=()=>CONFIG.specialStatusEffects?.DEFEATED??'dead';
const dead=actor=>!actor||actor.statuses.has(deadStatus())||actor.system[field(actor,'ef')]?.value<=-16;
const ownedFrom=(body,type,record)=>body.items.filter(entry=>entry.type===type&&entry.getFlag(MODULE_ID,spiritItem)===record);
const normalName=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();

function karma(actor){
  const pool=actor.system[field(actor,'karma')];
  return {max:Number(pool?.max)||0,value:Number(pool?.value)||0};
}

function karmaChanges(actor,pool){
  const base='system.'+field(actor,'karma')+'.';
  return {[base+'value']:pool.value,[base+'max']:pool.max};
}

function race(actor){
  const data=actor.items.find(item=>item.type==='Raca');
  return normalName(data?.name??actor.getFlag(MODULE_ID,'bodyClassification')?.species??'');
}

function permittedMagic(c,caster,victim,record){
  if(typeof c.possession.allowMagic==='boolean')return c.possession.allowMagic;
  const word=normalName(record?.subject);
  if(c.possession.mode==='race'){
    const a=race(caster),b=race(victim);
    return a&&b?a===b:word==='mesma raca';
  }
  if(c.possession.mode==='shape'){
    return caster.type==='Personagem'&&victim.type==='Personagem'||word==='mesmo formato';
  }
  return false;
}

function spiritDocs(soul,record,magic){
  const copies=[];
  for(const item of soul.items){
    if(!['Habilidade',...(magic?['Magia']:[])].includes(item.type)||!Number.isFinite(Number(item.system.nivel)))continue;
    const data=item.toObject();
    delete data._id;delete data._stats;
    data.effects=[];
    data.flags={...data.flags,[MODULE_ID]:{...data.flags?.[MODULE_ID],[spiritItem]:record}};
    copies.push(data);
  }
  return copies;
}

export function assertPossessionUse(item){
  const state=active(item.actor);
  if(!state||!['Habilidade','Magia','Tecnica_Combate','Combate'].includes(item.type))return;
  if(state.spectral&&state.caster===item.actor.uuid&&!state.suspended)return;
  if(state.suspended)throw Error('O corpo original está em animação suspensa.');
  if(item.type==='Habilidade'&&item.getFlag(MODULE_ID,spiritItem)!==state.id)
    throw Error('Use as habilidades do espírito que está no corpo.');
  if(item.type==='Magia'&&(!state.magic||item.getFlag(MODULE_ID,spiritItem)!==state.id)||
    item.type==='Combate'&&item.system.tipo==='MAG')
    throw Error('Este efeito de Possessão impede usar esta magia no corpo atual.');
}

function snapshot(soul,record,magic){
  return {uuid:soul.uuid,name:soul.name,karma:karma(soul),items:spiritDocs(soul,record,magic),
    attributes:Object.fromEntries(soulAttrs.map(attribute=>[attribute,Number(soul.system.atributos?.[attribute])||0]))};
}

async function attachSpirit(body,soul,item,doc,config,link,message,applyMarker,magic,suspended){
  const state={...link,other:soul.uuid,magic,suspended};
  await body.setFlag(MODULE_ID,flag,state);
  if(!suspended&&soul.items.length)await body.createEmbeddedDocuments('Item',soul.items);
  await body.update(karmaChanges(body,soul.karma));
  await applyMarker(body,item,{...config,markerKey:link.id,spiritAttributes:soul.attributes,
    effectName:suspended?'Possessão · corpo em animação suspensa':'Possessão · espírito de '+soul.name,
    conditionStatus:suspended?'unconscious':null,blocksMovement:suspended,blocksSpells:suspended||!magic,blocksTraining:suspended,blocksWeaponAttacks:suspended,
    effectNote:suspended?'O corpo do evocador está suspenso.':'O espírito usa seus atributos mentais e habilidades. As características físicas permanecem.'},
    doc.object,link.id,message.whisper);
}

export async function possessBodies({item,c,source,target,record,message,karma:cost,pay,applyMarker}){
  const priest=item.actor,victim=target?.actor;
  if(!cost||!victim||victim.uuid===priest.uuid||dead(priest)||dead(victim)||active(priest)||active(victim))
    throw Error('Escolha dois corpos vivos e livres de outra Possessão.');
  const silver=priest.system.dinheiro?.mp,price=c.spectralPossession?0:(c.possession.price??c.reviewedLevel*5);
  if(price&&(!Number.isFinite(silver)||silver<price))throw Error('A evocação exige '+price+' moedas de prata.');
  await message.update({[status]:'running'});
  if(!(c.spectralPossession&&c.possession.unlimited))await pay(priest,cost,price?{'system.dinheiro.mp':silver-price}:{});
  const rm=c.spectralPossession&&c.possession.test===false?{success:false}:
    await spellResistance(victim,cost.force,'Magía',{whisper:message.whisper,card:message});
  if(typeof rm?.success!=='boolean')throw Error('Confira a RM da vítima.');
  if(rm.success){
    if(c.possession.stun)await applyMarker(priest,item,{reviewedLevel:c.reviewedLevel,duration:c.possession.stun,unit:'rounds',
      markerKey:message.id,effectName:'Possessão · Atordoamento',conditionStatus:'stunned',blocksSpells:true,blocksTraining:true,
      blocksWeaponAttacks:true,effectNote:'A vítima resistiu à troca de corpos.'},source.object,message.id,message.whisper);
    await message.update({[status]:'done',content:'<p>A vítima resistiu à Possessão.'+(price?' Materiais gastos: '+price+' M.P.':'')+'</p>'});
    return;
  }
  const start={id:message.id,caster:priest.uuid,target:victim.uuid,source:item.uuid,
    ends:stamp()+c.duration*unitSeconds[c.unit],whisper:message.whisper};
  if(c.spectralPossession){
    const spectral={...start,spectral:true,originalKarma:karma(victim)};
    const magic=c.possession.allowMagic===true;
    const suspended=c.possession.test==null||c.possession.suspend!==false;
    const ghost=snapshot(priest,start.id,magic);
    try{
      await attachSpirit(priest,{...ghost,items:[]},item,source,c,spectral,message,applyMarker,false,suspended);
      await attachSpirit(victim,{...ghost,karma:spectral.originalKarma},item,target,c,spectral,message,applyMarker,magic,false);
    }catch(error){
      await dismantle(priest,spectral,ghost.karma);
      await dismantle(victim,spectral,spectral.originalKarma);
      throw error;
    }
    await message.update({[status]:'done',content:'<p>O espírito do fantasma controla o corpo da vítima. A mestragem conduz a interpretação até o fim do efeito.</p>'});
    return;
  }
  const allowed=permittedMagic(c,priest,victim,record);
  const spiritPriest=snapshot(priest,start.id,allowed),spiritVictim=snapshot(victim,start.id,false);
  try{
    await attachSpirit(priest,spiritVictim,item,source,c,start,message,applyMarker,false,c.possession.suspend);
    await attachSpirit(victim,spiritPriest,item,target,c,start,message,applyMarker,allowed,false);
  }catch(error){
    await dismantle(priest,start,spiritPriest.karma);
    await dismantle(victim,start,spiritVictim.karma);
    throw error;
  }
  const label=c.possession.suspend?'O corpo original fica em animação suspensa.':'A vítima permanece no corpo original do evocador.';
  await message.update({[status]:'done',content:'<p>Possessão '+c.reviewedLevel+' · os espíritos trocaram de corpos. '+label+
    '</p><p>A mestragem coordena quem interpreta cada corpo. A troca será desfeita ao fim do prazo.</p>'});
}

async function dismantle(actor,session,pool){
  if(!actor)return;
  const mark=actor.effects.find(effect=>timer(effect)?.markerKey===session.id);
  if(mark)await mark.delete();
  const items=['Habilidade','Magia'].flatMap(type=>ownedFrom(actor,type,session.id));
  if(items.length)await actor.deleteEmbeddedDocuments('Item',items.map(item=>item.id));
  await actor.update({...karmaChanges(actor,pool),[path+'-='+flag]:null});
}

async function endSwap(session){
  const caster=await fromUuid(session.caster),target=await fromUuid(session.target);
  if(!active(caster)&&!active(target))return;
  if(session.spectral){
    if(caster&&active(caster)?.id===session.id)await dismantle(caster,session,karma(caster));
    if(target&&active(target)?.id===session.id)await dismantle(target,session,session.originalKarma);
    await ChatMessage.create({whisper:session.whisper,content:'<p>A Possessão do fantasma terminou.</p>'});
    return;
  }
  const death=dead(caster)||dead(target)||active(caster)?.lost||active(target)?.lost;
  const left=caster?karma(caster):{value:0,max:0};
  const right=target?karma(target):{value:0,max:0};
  await dismantle(caster,session,right);
  await dismantle(target,session,left);
  if(death)for(const actor of [caster,target].filter(Boolean)){
    const key='system.'+field(actor,'ef')+'.value';
    if(!dead(actor))await actor.update({[key]:-16});
    if(!actor.statuses.has(deadStatus()))await actor.toggleStatusEffect(deadStatus(),{active:true});
  }
  await ChatMessage.create({whisper:session.whisper,content:death?
    '<p>Possessão terminou. Um dos corpos morreu durante a troca e os dois espíritos sucumbiram.</p>':
    '<p>Possessão terminou. Os espíritos retornaram aos corpos de origem.</p>'});
}

export function registerPossessions(enqueue,isGM){
  const tick=()=>{
    if(!isGM())return;
    const current=states(),sessions=new Map([...current.values()].filter(actor=>active(actor)).map(actor=>[active(actor).id,active(actor)]));
    if(!sessions.size)return;
    void enqueue(async()=>{
      for(const state of sessions.values()){
        const left=current.get(state.caster),right=current.get(state.target);
        if(!left&&!right)continue;
        const mark=body=>body?.effects.find(entry=>timer(entry)?.markerKey===state.id);
        if(stamp()>=state.ends||!mark(left)||!mark(right)||mark(left).disabled||mark(right).disabled){
          await endSwap(state);
          continue;
        }
        if(state.spectral&&(dead(left)||dead(right))){
          await endSwap(state);
          continue;
        }
        if(dead(left)||dead(right))for(const body of [left,right])if(body&&!active(body)?.lost)
          await body.update({[path+flag+'.lost']:true});
      }
    });
  };
  for(const event of ['updateWorldTime','canvasReady','deleteToken'])Hooks.on(event,tick);
  Hooks.on('updateActor',(actor,changes)=>{
    if(active(actor)&&Object.hasOwn(foundry.utils.flattenObject(changes),'system.'+field(actor,'ef')+'.value'))tick();
  });
  for(const event of ['updateActiveEffect','deleteActiveEffect'])Hooks.on(event,effect=>{
    if(active(effect.parent)&&timer(effect)?.markerKey===active(effect.parent).id)tick();
  });
}
