import {fxEnabled} from './fx-enabled.mjs';
import {isDemonTypeOne} from './divino-infernal.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {temporaryResourceRemaining} from './temporary-eh.mjs';

const flag='creatureVital';
const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const clock=()=>calendarNow(game)??game.time.worldTime;
const number=(actor,energy)=>actor.type==='NPC'?energy+'_npc':energy;
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const allActors=()=>new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const esc=text=>foundry.utils.escapeHTML(String(text));
const normalize=text=>String(text??'').normalize('NFC').trim().toLowerCase();
const dead=actor=>!actor||actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||actor.system[number(actor,'ef')]?.value<=-16;
const durations={filhote:[10,'rounds'],jovem:[30,'minutes'],adulta:[1,'hours'],madura:[2,'hours'],ancestral:[3,'hours']};
const active=(actor,predicate)=>actor?.effects.find(effect=>{
  const data=timer(effect);
  return !effect.disabled&&!data?.expired&&(!data?.endsAt||data.endsAt>clock())&&predicate(data);
});
const definitions={
  'demônio tipo ii efeitos especiais':'788:75bd68b78590990c',
  '<devorador astral efeitos especiais>':'2117:b2b700c453fffd02'
};

const fx=item=>fxEnabled()?item?.getFlag(MODULE_ID,'dimensionSettings')?.[1]:undefined;
function creatureItem(actor,name){
  if(!actor?.items)return null;
  return actor.items.find(item=>item.type==='Magia'&&normalize(item.name)===name&&(actor.type==='NPC'||fx(item)?.sipTick)&&
    spellFingerprint(item.system.efeito?.trim()||item.system.descricao)===definitions[name]);
}
const astral=actor=>creatureItem(actor,'<devorador astral efeitos especiais>');
export const incubus=actor=>creatureItem(actor,'demônio tipo ii efeitos especiais');
export const astralCreature=actor=>Boolean(astral(actor));
export const etherealAstral=actor=>Boolean(active(actor,state=>state?.astralEthereal));
export const vitalElementImmune=(actor,element)=>{
  if(['light','radiant'].includes(element)){const item=astral(actor);return Boolean(item&&fx(item)?.sipLight!==false);}
  if(!['fire','heat'].includes(element))return false;
  return [incubus(actor),astral(actor)].some(i=>i&&fx(i)?.[element==='heat'?'heatImmune':'fireImmune']!==false)||Boolean(isDemonTypeOne(actor));
};
export const astralGripPenalty=actor=>{
  const e=active(actor,state=>state?.[flag]?.kind==='astral');
  return e?-(timer(e)[flag].penalty??7):0;
};

function withinTouch(scene,source,target,spec){
  if(spec?.fx){
    if(spec.reach==null)return true;
    const gap=(axis,w)=>Math.max(0,source[axis]-target[axis]-target[w]*scene.grid.size,target[axis]-source[axis]-source[w]*scene.grid.size)*scene.grid.distance/scene.grid.size;
    return Math.hypot(gap('x','width'),gap('y','height'),(source.elevation??0)-(target.elevation??0))<=spec.reach+0.001;
  }
  const size=scene.grid.size,scale=size/scene.grid.distance;
  const delta=(field,width)=>source[field]+source[width]*size/2-target[field]-target[width]*size/2;
  return Math.hypot(delta('x','width')/scale,delta('y','height')/scale,(source.elevation??0)-(target.elevation??0))<=1.5;
}

export async function astralConvert(actor,amount,applyMarker,whisper,bite=false){
  const item=astral(actor);
  if(!bite&&fx(item)?.sipSpell===false)return;
  if(!item||!Number.isFinite(amount)||amount<=0||dead(actor))return;
  const key=number(actor,'ef'),pool=actor.system[key];
  const healed=Math.min(amount,Math.max(0,pool.max-pool.value)),remainder=Math.max(0,amount-healed);
  if(healed)await actor.update({['system.'+key+'.value']:pool.value+healed});
  if(!remainder||fx(item)?.sipExtra===false)return;
  const prior=active(actor,state=>state?.useKey==='astral-nutrition');
  const current=prior?temporaryResourceRemaining(actor,'EF',prior.id):0;
  await applyMarker(actor,item,{reviewedLevel:1,useKey:'astral-nutrition',effectName:'Devorador Astral · Karma convertido',
    effectCondition:'Até digerir o Karma absorvido',temporaryEF:current+remainder,resourceMode:'bonuses',
    effectNote:'O excedente aumenta a EF. A mestragem define a mudança de porte e o tempo de digestão.'},
    actor.getActiveTokens()[0],foundry.utils.randomID(),whisper);
}

async function pulse({victim,source,entry,episode,applyMarker}){
  if(episode.kind==='incubus'){
    const rm=episode.roll===false?{success:false}:await victim._rollResistencia(episode.fa??7,'Magía',{whisper:episode.whisper});
    if(typeof rm?.success!=='boolean')throw Error('Confira a RM da vítima do demônio.');
    if(!rm.success){
      const hp=number(victim,'ef'),hero=number(victim,'eh');
      const eh=Number(victim.system[hero]?.value),ef=Number(victim.system[hp]?.value);
      if(!Number.isFinite(eh)||!Number.isFinite(ef))throw Error('Confira as reservas da vítima.');
      const loss=episode.loss??5,absorbed=Math.min(loss,Math.max(0,eh));
      const next=ef-(episode.spill===false?0:loss-absorbed);
      await victim.update({['system.'+hero+'.value']:Math.max(0,eh-absorbed),['system.'+hp+'.value']:next});
      if(next<=-16)await victim.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
    }
  }else{
    const key=number(victim,'karma'),old=Number(victim.system[key]?.value);
    if(!Number.isFinite(old))throw Error('Confira o Karma da vítima.');
    const removed=Math.min(episode.loss??10,Math.max(0,old));
    if(removed){
      await victim.update({['system.'+key+'.value']:old-removed});
      if(episode.convert!==false)await astralConvert(source.actor,removed,applyMarker,episode.whisper,true);
    }
    if(removed===old){await entry.delete();return false;}
  }
  return true;
}

export async function openCreatureVital({item,c,source,target,record,message,applyMarker}){
  const config=c.vitalCreature,owner=item.actor;
  if(config.kind==='ethereal'){
    const age=config.age??normalize(record?.subject),duration=config.span??durations[age],cap=config.uses??2;
    if(!duration)throw Error('Escolha filhote, jovem, adulta, madura ou ancestral.');
    const current=active(owner,state=>state?.astralEthereal);
    if(current)throw Error('A Forma Etérea ainda está ativa.');
    const today=Math.floor(clock()/86400),used=owner.getFlag(MODULE_ID,'astralEtherealUses');
    const count=used?.day===today?used.used:0;
    if(cap&&count>=cap)throw Error('Usos diários da Forma Etérea esgotados.');
    await message.update({[status]:'running'});
    await applyMarker(owner,item,{...c,duration:duration[0],unit:duration[1],effectCondition:null,astralEthereal:true,
      effectName:'Forma Etérea · Devorador Astral',markerKey:message.id,effectNote:'Armas comuns e mágicas não atingem esta forma.'},
      source.object,message.id,message.whisper);
    await owner.setFlag(MODULE_ID,'astralEtherealUses',{day:today,used:count+1});
    await message.update({[status]:'done',content:'<p>Forma Etérea · '+esc(age)+'. Usos hoje: '+(count+1)+(cap?' de '+cap:'')+'.</p>'});
    return;
  }
  const victim=target?.actor,scene=source.parent;
  if(!victim||dead(victim)||victim.uuid===owner.uuid||!withinTouch(scene,source,target,config))
    throw Error('Marque uma vítima viva e ao alcance do toque ou mordida.');
  if(active(victim,state=>state?.[flag]?.source===source.uuid))throw Error('Já existe um efeito deste atacante na vítima.');
  if(config.kind==='astral'){
    if(victim.system[number(victim,'karma')]?.value<=0)throw Error('A vítima não tem Karma para a mordida drenar.');
    const response=config.roll===false?{success:false}:await victim._rollResistencia(config.fa??17,'Física',{whisper:message.whisper});
    if(typeof response?.success!=='boolean')throw Error('Confira a RF da vítima.');
    if(response.success){
      await message.update({[status]:'done',content:'<p>A vítima passou na RF e se soltou da mordida.</p>'});
      return;
    }
  }
  const episode={...config,source:source.uuid,victim:victim.uuid,target:target.uuid,mark:message.id,
    item:item.uuid,next:clock()+(config.interval??15),whisper:message.whisper};
  await message.update({[status]:'running'});
  await applyMarker(victim,item,{...c,markerKey:message.id,creatureVital:episode,
    effectName:config.kind==='astral'?'Mordida drenante · Devorador Astral':'Dreno vital · Demônio Tipo II',
    effectCondition:config.kind==='astral'?'Até escapar, ser solto ou ficar sem Karma':'Enquanto persistir o contato',
    ...(config.kind==='astral'?{blocksMovement:config.lock??true,combatModifier:-(config.penalty??7),skillModifier:-(config.penalty??7)}:{}),
    effectNote:config.fx?(config.kind==='astral'?'Dreno de Karma':'Dreno de energia')+' · '+config.loss+' a cada '+config.interval+' s. '+(c.note??''):config.kind==='astral'?'Perde até 10 Karma por rodada. Escapar Muito Difícil ou 100% de dano na EF do devorador pode soltar a vítima.':
      'A cada rodada, RM contra FA 7. Percepção Muito Difícil pode revelar e encerrar o vínculo.'},
    target.object,message.id,message.whisper);
  const entry=active(victim,state=>state?.[flag]?.mark===message.id);
  if(entry&&config.kind==='incubus')await pulse({victim,source,entry,episode,applyMarker});
  await message.update({[status]:'done',content:'<p>Efeito ativo na ficha de '+esc(victim.name)+'.</p>'+
    '<button type=button data-tagmar-vital-end="'+esc(victim.uuid)+'">Registrar que o vínculo acabou</button>'});
}

export async function endCreatureVital(message,sender,request){
  const target=await fromUuid(request.victim),entry=target?.effects.find(effect=>timer(effect)?.[flag]?.mark===request.ending);
  const source=entry&&await fromUuid(timer(entry)[flag].source);
  if(!entry||!source||!sender.isGM&&!source.actor?.testUserPermission(sender,'OWNER')&&
    !(target.testUserPermission(sender,'OWNER')&&request.confirm===true))
    throw Error('Marque um vínculo ativo e confirme a condição para encerrá-lo.');
  await entry.delete();
  await message.update({[status]:'done',content:'<p>Vínculo encerrado.</p>'});
}

export function registerCreatureVitals(enqueue,isGM,applyMarker){
  const tick=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const victim of allActors().values())for(const entry of victim.effects){
        const episode=timer(entry)?.[flag];
        if(!episode||entry.disabled)continue;
        const source=await fromUuid(episode.source),doc=await fromUuid(episode.target);
        if(dead(victim)||dead(source?.actor)||!doc||source.parent!==doc.parent||!withinTouch(doc.parent,source,doc,episode)){
          await entry.delete();
          continue;
        }
        const now=clock(),step=Math.max(1,episode.interval??15),steps=Math.min(120,1+Math.floor((now-episode.next)/step));
        if(steps<1)continue;
        for(let round=0;round<steps;round++){
          if(!await pulse({victim,source,entry,episode,applyMarker}))break;
          if(dead(victim))break;
        }
        if(victim.effects.has(entry.id))await entry.update({[path+'spellTimer.'+flag+'.next']:episode.next+step*steps});
      }
    });
  };
  Hooks.on('updateWorldTime',tick);
  Hooks.on('updateToken',tick);
  Hooks.on('deleteToken',tick);
  Hooks.on('canvasReady',tick);
  Hooks.on('renderChatMessageHTML',(card,html)=>{
    for(const button of html.querySelectorAll('[data-tagmar-vital-end]')){
      button.addEventListener('click',async()=>{
        const confirm=await foundry.applications.api.DialogV2.confirm({window:{title:'Encerrar vínculo'},content:
          '<p>Confirme que houve afastamento, soltura, percepção ou a saída prevista na regra.</p>'});
        if(!confirm)return;
        const itemUuid=card.getFlag(MODULE_ID,'castRequest')?.itemUuid;
        await ChatMessage.create({whisper:[...new Set([game.user.id,...game.users.filter(user=>user.isGM).map(user=>user.id)])],
          content:'<p>Aguardando encerramento.</p>',flags:{[MODULE_ID]:{castRequest:{kind:'creature-vital-end',status:'pending',
            itemUuid,victim:button.dataset.tagmarVitalEnd,ending:card.id,confirm}}}});
      });
    }
  });
}
