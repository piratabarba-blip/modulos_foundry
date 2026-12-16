import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {silenceContains} from './silencio-effects.mjs';

const song='deathSonnet',status='flags.'+MODULE_ID+'.castRequest.status';
const root='flags.'+MODULE_ID+'.';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const time=data=>data.clock==='world'?game.time.worldTime:calendarNow(game);
const esc=value=>foundry.utils.escapeHTML(String(value));
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const deadId=()=>CONFIG.specialStatusEffects?.DEFEATED??'dead';
const actors=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const storyName={visao:'Visão',audicao:'Audição',fala:'Fala'};
const blockStatus={visao:'blind',audicao:'deaf',fala:'silence'};
const resource=(actor,kind)=>kind+(actor.type==='NPC'?'_npc':'');
const notAlive=actor=>actor.statuses.has(deadId())||actor.system[resource(actor,'ef')]?.value<=-16;
const gm=()=>game.users.filter(user=>user.isGM).map(user=>user.id);

export async function commonBardSpells(){
  const pack=game.packs.get(game.system.id+'.criando-fichas-t3er');
  if(!pack)throw Error('O compêndio de criação de fichas é necessário para conferir as magias comuns de Bardo.');
  const index=await pack.getIndex({fields:['type','folder','flags.tagmarSync.acquisitionList']});
  const rows=new Set();
  for(const item of index){
    if(item.type!=='Magia')continue;
    const parts=String(item.flags?.tagmarSync?.acquisitionList??'').split('/').map(fold);
    const seen=new Set();
    let current=item.folder;
    while(current&&!seen.has(current)){
      seen.add(current);
      const folder=pack.folders.get(current);
      if(!folder)break;
      parts.push(fold(folder.name));
      current=folder.folder?.id??folder._source?.folder;
    }
    if(parts.some(name=>/^bardos?$/u.test(name))&&parts.some(name=>/\bbasica\b/u.test(name)))rows.add(item.name);
  }
  if(!rows.size)throw Error('A lista básica de Bardo não foi encontrada no compêndio.');
  return [...rows];
}

async function winPrerequisites(actor){
  const missing=(await commonBardSpells()).filter(name=>!actor.items.some(item=>item.type==='Magia'&&
    fold(item.name)===fold(name)&&Number(item.system.nivel)>=10));
  if(missing.length)throw Error('Soneto da Morte exige nível 10 nas seguintes magias comuns: '+missing.join(', ')+'.');
}

const hasLoss=(actor,kind)=>actor.effects.some(effect=>!effect.disabled&&timer(effect)?.deathSonnetSense===kind);
function canSing(scene,source,actor){
  return source?.actor?.uuid===actor.uuid&&!notAlive(actor)&&!hasLoss(actor,'fala')&&
    !['unconscious','stunned','silence','mute','muted'].some(status=>actor.statuses.has(status))&&!silenceContains(scene,source);
}

function hear(scene,source,token,fx){
  if(token.id===source.id||!token.actor||!['NPC','Personagem'].includes(token.actor.type)||notAlive(token.actor)||
    ['deaf','deafened','unconscious'].some(status=>token.actor.statuses.has(status))||hasLoss(token.actor,'audicao')||silenceContains(scene,token))return false;
  const a=center(source),b=center(token),scale=scene.grid.size/scene.grid.distance;
  return a&&b&&(fx?.limited===false||Math.hypot(a.x-b.x,a.y-b.y)<=(fx?.reach??50)*scale+0.001);
}

async function die(actor,reason,whisper){
  const ef='system.'+resource(actor,'ef')+'.value',eh='system.'+resource(actor,'eh')+'.value';
  await actor.update({[ef]:-16,[eh]:0});
  if(!actor.statuses.has(deadId()))await actor.toggleStatusEffect(deadId(),{active:true});
  await ChatMessage.create({whisper,content:'<p>'+esc(actor.name)+' morreu '+reason+'.</p>'});
}

async function loseVitality(actor,percent=50){
  const changes={};
  for(const kind of ['eh','ef']){
    const attr=resource(actor,kind),value=Number(actor.system[attr]?.value);
    if(value>0)changes['system.'+attr+'.value']=Math.floor(value*(100-percent)/100);
  }
  if(Object.keys(changes).length)await actor.update(changes);
}
const heardKey=uuid=>uuid.replaceAll('.','_');
async function stanza(actor,data,scene,source){
  const heard=new Set();
  for(const token of scene.tokens){
    if(!hear(scene,source,token,data.fx)||heard.has(token.actor.uuid)||data.excluded.includes(token.id))continue;
    const listener=token.actor,key=heardKey(listener.uuid);
    heard.add(listener.uuid);
    const whisper=token.hidden?gm():data.whisper;
    const result=data.fx?.songTest===false?{success:false}:await spellResistance(listener,data.force,'Magía',{whisper});
    if(result?.success!==false)continue;
    data.failures[key]=(data.failures[key]??0)+1;
    const fatal=data.fx?.songFatal??2;
    if(fatal&&data.failures[key]>=fatal)await die(listener,'ao acumular '+fatal+' falha(s) contra o Soneto',whisper);
    else await loseVitality(listener,data.fx?.songLoss);
  }
  data.stanzas+=1;
  await actor.setFlag(MODULE_ID,song,data);
}

async function finish(actor,data,source,marker,applyMarker,interrupted=false){
  await actor.unsetFlag(MODULE_ID,song);
  if(marker)await marker.delete();
  if(interrupted){
    if(data.fx?.songBreak!==false&&!notAlive(actor))await die(actor,'quando o Soneto foi interrompido',data.whisper);
    return;
  }
  if(data.fx?.songCost===false)return;
  const result=await spellResistance(actor,data.force,'Magía',{whisper:data.whisper});
  if(result?.success!==false)return;
  const spells=await fromUuid(data.item);
  const critical=result.roll?.total===1;
  const costs=data.consequences.slice(0,critical?(data.fx?.songCrit??2):(data.fx?.songMiss??1));
  if(!costs.length)return;
  for(const kind of costs){
    const config={reviewedLevel:20,markerKey:'soneto:'+kind,effectName:'Soneto da Morte · Perda de '+storyName[kind],
      effectCondition:'Permanente até restauração',conditionStatus:blockStatus[kind],deathSonnetSense:kind,
      effectNote:kind==='fala'?'Não consegue falar. A mesa restringe ações que exigem voz.':'Perda permanente até intervenção da mesa.'};
    await applyMarker(actor,spells,config,source.object,data.id,data.whisper);
  }
  await ChatMessage.create({whisper:data.whisper,content:'<p>Preço do Soneto · '+esc(costs.map(kind=>storyName[kind]).join(' e '))+'.</p>'});
}

export async function invokeSonnet({item,c,source,scene,record,message,request,karma,pay,applyMarker,sender}){
  const actor=item.actor,consequences=fold(record?.subject).split(',').map(item=>item.trim()).filter(Boolean);
  const fx=typeof c.deathSonnet==='object'?c.deathSonnet:null;
  const need=!fx?2:fx.songCost?Math.max(fx.songMiss,fx.songCrit):0;
  if(!sender?.isGM)throw Error('A mestragem confirma os ouvintes e executa o Soneto.');
  if(!karma||actor.getFlag(MODULE_ID,song)||!canSing(scene,source,actor))throw Error('Confira o Karma e se o evocador pode iniciar o canto.');
  if(need&&(consequences.length<need||consequences.length>3||new Set(consequences).size!==consequences.length||
    consequences.some(kind=>!Object.hasOwn(storyName,kind))))throw Error('Indique ao menos '+need+' sentido(s) distinto(s) entre visão, audição e fala.');
  if(!fx)await winPrerequisites(actor);
  const data={id:message.id,item:item.uuid,source:source.id,scene:scene.id,force:fx?.songForce||karma.force,fx,
    clock:calendarNow(game)===null?'world':'tagmar',stanzas:0,failures:{},
    excluded:[...new Set((request.terrainKnown??[]).filter(id=>scene.tokens.has(id)))],consequences,whisper:message.whisper};
  data.starts=time(data);
  let marker;
  try{
    await applyMarker(actor,item,{...c,effectCondition:'Enquanto entoa '+(fx?.songCount??4)+' estrofe(s)',markerKey:data.id,
      effectName:'Soneto da Morte · Entoando',deathSonnet:data.id,blocksSpells:fx?.songFocus??true,blocksWeaponAttacks:fx?.songFocus??true,blocksTraining:fx?.songFocus??true,
      effectNote:fx?.songBreak===false?'O canto pode ser interrompido.':'Interromper o Soneto é fatal.'},source.object,data.id,message.whisper);
    marker=actor.effects.find(effect=>timer(effect)?.deathSonnet===data.id);
    if(!marker)throw Error('Não foi possível manter o Soneto na ficha.');
    await pay(actor,karma,{[root+song]:data});
  }catch(error){if(marker)await marker.delete();throw error;}
  await stanza(actor,data,scene,source);
  await message.update({[status]:'done',content:'<p>Soneto da Morte 20. A primeira estrofe foi entoada. Duração: '+(fx?.songCount??4)+' rodada(s).</p>'});
}

export function registerDeathSonnet(enqueue,isGM,applyMarker){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{for(const actor of actors().values()){
      const data=structuredClone(actor.getFlag(MODULE_ID,song));
      if(!data)continue;
      const scene=game.scenes.get(data.scene),source=scene?.tokens.get(data.source);
      const marker=actor.effects.find(effect=>!effect.disabled&&timer(effect)?.deathSonnet===data.id);
      if(!marker||!canSing(scene,source,actor)){
        await finish(actor,data,source,marker,applyMarker,true);continue;
      }
      const elapsed=time(data)-data.starts;
      const total=data.fx?.songCount??4,count=Math.min(total,1+Math.floor(elapsed/15));
      while(data.stanzas<count)await stanza(actor,data,scene,source);
      if(data.stanzas===total&&elapsed>=15*total)await finish(actor,data,source,marker,applyMarker);
    }});
  };
  Hooks.on('canvasReady',sweep);
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('updateToken',(token,changes)=>{
    if(('x' in changes||'y' in changes)&&token.actor?.getFlag(MODULE_ID,song))sweep();
  });
  Hooks.on('deleteActiveEffect',effect=>{if(timer(effect)?.deathSonnet||effect.parent?.getFlag(MODULE_ID,song))sweep();});
  Hooks.on('createActiveEffect',effect=>{if(effect.parent?.getFlag(MODULE_ID,song))sweep();});
  Hooks.on('updateActiveEffect',effect=>{if(effect.parent?.getFlag(MODULE_ID,song))sweep();});
}

