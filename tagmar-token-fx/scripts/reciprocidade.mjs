import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const path='flags.'+MODULE_ID+'.spellTimer';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const esc=value=>foundry.utils.escapeHTML(String(value));
const echoFlag='reciprocityEcho';
const originFlag='reciprocityOrigin';
const statPath=(actor,key)=>'system.'+key+(actor.type==='NPC'?'_npc':'')+'.value';

function eligible(effect){
  const data=timer(effect);
  if(!data||effect.disabled||effect.isSuppressed||data.expired)return false;
  const at=data.clock==='world'?game.time.worldTime:calendarNow(game);
  return data.endsAt===null||Number.isFinite(at)&&at<data.endsAt;
}

function origins(actor){
  return actor.effects.filter(effect=>eligible(effect)&&timer(effect)[originFlag]);
}

async function otherEnd(mark){
  const data=timer(mark)?.[originFlag];
  const target=await fromUuid(data.target);
  const recipient=target?.actor?.effects.find(effect=>eligible(effect)&&timer(effect)?.reciprocityTarget===data.id);
  return recipient?{target,recipient,data}:null;
}

function matchingAilment({level,settings},state){
  if(Number.isInteger(state?.venomRank))return state.venomRank>=1&&state.venomRank<=(settings?.venomLimit??(level>=5?4:level>=3?2:1));
  const disease=state?.diseaseRank??state?.disease;
  return Number.isInteger(disease)&&disease>=1&&disease<=(settings?.diseaseLimit??(level>=3?Infinity:3));
}

function mirroredEffectData(effect,target,bond){
  const copied=effect.toObject();
  delete copied._id;delete copied._stats;
  const root=copied.flags[MODULE_ID],state=root.spellTimer;
  if(state.blocksMovement?.tokenUuid)state.blocksMovement={tokenUuid:target.uuid};
  delete state.creatureState;
  delete state.affliction;
  root[echoFlag]={source:effect.uuid,bond};
  return copied;
}

async function echoNewAilment(effect,bond){
  const {target,data}=bond;
  if(!matchingAilment(data,timer(effect)))return;
  const actor=target.actor;
  if(actor.effects.some(row=>row.getFlag(MODULE_ID,echoFlag)?.source===effect.uuid))return;
  await actor.createEmbeddedDocuments('ActiveEffect',[mirroredEffectData(effect,target,data.id)],{reciprocityEcho:true});
}

async function updateEchoes(effect){
  const actor=effect.parent;
  if(actor?.documentName!=='Actor')return;
  for(const mark of origins(actor)){
    const bond=await otherEnd(mark);
    if(!bond)continue;
    const mirror=bond.target.actor.effects.find(row=>row.getFlag(MODULE_ID,echoFlag)?.source===effect.uuid);
    if(mirror){
      const data=mirroredEffectData(effect,bond.target,bond.data.id);
      await mirror.update(data,{recursive:false,reciprocityEcho:true});
    }
  }
}
async function clearEchoes(mark,sourceUuid){
  const data=timer(mark)?.[originFlag];
  if(!data)return;
  const target=await fromUuid(data.target);
  const actor=target?.actor;
  if(!actor)return;
  const ids=actor.effects.filter(effect=>{
    const echo=effect.getFlag(MODULE_ID,echoFlag);
    return echo?.bond===data.id&&(!sourceUuid||echo.source===sourceUuid);
  }).map(effect=>effect.id);
  if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids,{reciprocityEcho:true});
}

export async function applyReciprocity({item,c,source,target,message,request,karma,pay,applyMarker}){
  const actor=item.actor,recipient=target?.actor;
  if(!['NPC','Personagem'].includes(recipient?.type)||recipient.uuid===actor.uuid)
    throw Error('Marque uma vítima com ficha distinta da do sacerdote.');
  if(!karma)throw Error('Confira o Karma de Reciprocidade.');
  const rounds=Number(request.amount),timed=c.reciprocity==='timed';
  if(timed&&(!Number.isSafeInteger(rounds)||rounds<(c.amountMin??1)||rounds>(c.amountMax??2102400)))throw Error('Confira o prazo em rodadas acordado pela mesa.');
  await message.update({[status]:'running'});
  await pay(actor,karma);
  const answer=await spellResistance(recipient,karma.force,'Magía',{whisper:message.whisper,card:message});
  if(typeof answer?.success!=='boolean')throw Error('O sistema não retornou a RM de Reciprocidade.');
  if(answer.success){
    await message.update({[status]:'done',content:'<p>'+esc(target.name)+' passou na RM de Reciprocidade.</p>'});
    return;
  }
  const common={reviewedLevel:c.reviewedLevel,...(timed?{duration:rounds,unit:'rounds'}:{effectCondition:'Até Quebra de Encantos'}),
    markerKey:message.id};
  await applyMarker(recipient,item,{...common,effectName:'Reciprocidade '+c.reviewedLevel,reciprocityTarget:message.id,
    reciprocitySource:source.uuid,effectNote:'Recebe os males do sacerdote permitidos neste nível.'},target.object,message.id,message.whisper);
  if(!recipient.effects.some(effect=>timer(effect)?.reciprocityTarget===message.id))
    throw Error('O vínculo de Reciprocidade não pôde ser aplicado à vítima.');
  await applyMarker(actor,item,{...common,effectName:'Reciprocidade · vínculo '+target.name,
    [originFlag]:{id:message.id,level:c.reviewedLevel,target:target.uuid,settings:c.reciprocitySettings},
    effectNote:'Vítima: '+target.name+'. O prazo acompanha o efeito na ficha da vítima.'},source.object,message.id,message.whisper);
  await message.update({[status]:'done',content:'<p>'+esc(target.name)+' falhou na RM. Reciprocidade está ativa.</p>'});
}

export function registerReciprocity(enqueue,primary){
  const isGM=()=>primary()?.id===game.user.id;
  Hooks.on('preUpdateActor',(actor,change,options)=>{
    if(options.reciprocityEcho||!origins(actor).length)return;
    const flat=foundry.utils.flattenObject(change);
    const delta={};
    for(const key of ['eh','ef']){
      const field=statPath(actor,key),after=Number(flat[field]),before=Number(foundry.utils.getProperty(actor,field));
      if(Object.hasOwn(flat,field)&&!Object.hasOwn(flat,field.replace(/\.value$/u,'.max'))&&Number.isFinite(after)&&after<before)
        delta[key]=before-after;
    }
    if(Object.keys(delta).length)options.reciprocityLoss=delta;
  });
  Hooks.on('updateActor',(actor,change,options)=>{
    if(!isGM()||!options.reciprocityLoss||options.reciprocityEcho)return;
    void enqueue(async()=>{
      for(const mark of origins(actor)){
        const bond=await otherEnd(mark);
        if(!bond)continue;
        const {target,data}=bond,recipient=target.actor;
        const fromAffliction=options.reciprocityAffliction&&recipient.effects.some(effect=>eligible(effect)&&effect.getFlag(MODULE_ID,echoFlag)?.source===options.reciprocityAffliction);
        const changes={};
        for(const [key,damage] of Object.entries(options.reciprocityLoss)){
          const allowed=key==='ef'?(data.settings?.echoBody??data.level>=9):(data.settings?.echoHero??data.level>=7);
          if(!fromAffliction&&!allowed)continue;
          const field=statPath(recipient,key),value=Number(foundry.utils.getProperty(recipient,field));
          if(Number.isFinite(value))changes[field]=key==='eh'?Math.max(0,value-damage):value-damage;
        }
        if(Object.keys(changes).length)await recipient.update(changes,{reciprocityEcho:true});
      }
    });
  });
  Hooks.on('createActiveEffect',(effect,options)=>{
    if(!isGM()||options?.reciprocityEcho||effect.getFlag(MODULE_ID,echoFlag)||!timer(effect))return;
    const source=effect.parent;
    if(source?.documentName!=='Actor')return;
    void enqueue(async()=>{
      for(const mark of origins(source)){
        const bond=await otherEnd(mark);
        if(bond)await echoNewAilment(effect,bond);
      }
    });
  });
  const remove=effect=>{
    if(!isGM()||effect.getFlag(MODULE_ID,echoFlag))return;
    const state=timer(effect),actor=effect.parent;
    if(actor?.documentName!=='Actor')return;
    void enqueue(async()=>{
      if(state?.[originFlag])await clearEchoes(effect);
      if(state?.reciprocitySource&&state.reciprocityTarget){
        const source=await fromUuid(state.reciprocitySource);
        const master=source?.actor?.effects.find(mark=>timer(mark)?.[originFlag]?.id===state.reciprocityTarget);
        if(master){await clearEchoes(master);await master.delete();}
      }
      for(const mark of origins(actor))await clearEchoes(mark,effect.uuid);
    });
  };
  Hooks.on('deleteActiveEffect',remove);
  Hooks.on('updateActiveEffect',effect=>{
    if(effect.disabled||timer(effect)?.expired)remove(effect);
    else if(isGM()&&!effect.getFlag(MODULE_ID,echoFlag)&&timer(effect))
      void enqueue(()=>updateEchoes(effect));
  });
}
