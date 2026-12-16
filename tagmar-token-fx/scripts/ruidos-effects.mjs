import {spellResistance} from './spell-resistance.mjs';
import {soundBoost} from './percepcao.mjs';
import {isMusicSync,synchronizedAnchor} from './sincronia-musical.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {silenceContains} from './silencio-effects.mjs';
import {attackResult} from './cast-rules.mjs';
import {activeKarmaSphere,sphereBalance} from './karma-sphere.mjs';

const key='soundFields', cooldown='lastExhaustingNoise', round=15;
const flag='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const norm=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
const read=scene=>scene?.getFlag(MODULE_ID,key)??[];
const clock=entry=>entry.clock==='world'?game.time.worldTime:calendarNow(game);
const live=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const same=(entry,item)=>entry.item===item.uuid;
const markId=entry=>'ouvinte:'+entry.id;
const status=(actor,id)=>actor.statuses.has(id);
const wasMoved=(entry,source)=>{
  const point=center(source);
  return point&&Math.hypot(point.x-entry.origin.x,point.y-entry.origin.y)>0.001;
};

function close(scene,entry,token){
  const source=synchronizedAnchor(scene,entry);
  const a=center(source),b=center(token),scale=scene.grid.size/scene.grid.distance;
  return a&&b&&scale>0&&(entry.kind==='fascination'&&entry.radius===0||Math.hypot(a.x-b.x,a.y-b.y)<=entry.radius*scale+0.001);
}
function sourceMarker(scene,entry){
  return scene.tokens.get(entry.source)?.actor?.effects.find(effect=>live(effect)&&timer(effect)?.markerKey===entry.id);
}
function extant(scene,entry){
  const time=clock(entry),anchor=synchronizedAnchor(scene,entry);
  return Number.isFinite(time)&&anchor&&sourceMarker(scene,entry)&&(entry.audible===false||!silenceContains(scene,anchor))&&
    (entry.endsAt===null||time<entry.endsAt);
}
const coveredFlag='noiseCover';
const statusDeaf=actor=>status(actor,'deaf')||status(actor,'deafened');

export function assertNoiseUse(item,scene){
  if(!item.actor||!['Combate','Habilidade','Tecnica_Combate','Magia'].includes(item.type))return;
  const fields=read(scene).filter(entry=>{
    if(!extant(scene,entry)||entry.focus===false)return false;
    const token=scene.tokens.get(entry.source);
    if(token.actor?.uuid!==item.actor.uuid)return false;
    return !entry.musicSync&&!isMusicSync(item)&&!same(entry,item);
  });
  if(fields.length)throw Error(fields.some(entry=>entry.kind==='fascination')?
    'Encerre a apresentação de Fascínio antes de realizar outra ação.':'Encerre o ruído antes de realizar outra ação.');
  for(const effect of item.actor.effects){
    const modifier=timer(effect)?.soundListener;
    const field=modifier&&read(scene).find(entry=>entry.id===modifier.id&&extant(scene,entry));
    const token=field&&scene.tokens.get(modifier.token);
    if(!field||!token||!live(effect)||!close(scene,field,token)||silenceContains(scene,token))continue;
    if(modifier.limit&&['Magia','Habilidade'].includes(item.type)&&Number(item.system.nivel)<=modifier.limit)
      throw Error('Ruído Extenuante impede magias e habilidades até o nível '+modifier.limit+'.');
    if(modifier.flee&&['Combate','Tecnica_Combate'].includes(item.type))
      throw Error('Ruído Extenuante só permite fugir do som.');
    const invocation=norm(item.system.evocacao||String(item.system.efeito??'').replace(/<[^>]*>/g,' ').match(/Evoca[çc][aã]o\s*:\s*([^\n.]{1,60})/iu)?.[1]||item.system.duracao);
    if(modifier.instant&&['Magia','Tecnica_Combate'].includes(item.type)&&invocation&&!/^instantane[ao]\b/u.test(invocation))
      throw Error('Ruído só permite efeitos instantâneos.');
  }
}

function tagmarIdentified(actor){
  const tag=norm(actor.getFlag(MODULE_ID,'creatureKind')??actor.system.categoria??actor.system.tipo_criatura);
  return /mort[oa]s?[- ]viv|criaturas? animad|construct/.test(tag)||actor.items.some(item=>liveItemName(item.name));
}
function liveItemName(name){
  return /^<(esqueleto|espectro|zumbi|fantasma|mumia|necrodragao)\b/.test(norm(name));
}
function hearing(actor){
  const skill=actor.items.find(item=>item.type==='Habilidade'&&norm(item.name)==='escutar');
  const level=Number(skill?.system.total?.valor??skill?.system.nivel??0);
  return Number.isFinite(level)?Math.max(0,level):0;
}
function whisperFor(token,entry){
  return token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):entry.whisper;
}
async function resist(token,force,type,entry,defenseBonus=0){
  const actor=token.actor;
  const target=defenseBonus?new Proxy(actor,{get(document,key){
    if(key==='system')return new Proxy(document.system,{get(data,property){
      if(property==='rf')return Number(data.rf)+defenseBonus;
      return Reflect.get(data,property,data);
    }});
    return Reflect.get(document,key,document);
  }}):actor;
  const result=await spellResistance(actor,force,type,{whisper:whisperFor(token,entry),rollAs:target});
  if(typeof result?.success!=='boolean')throw Error('Confira o resultado da resistência de '+token.name+'.');
  return result.success;
}
function listener(token,entry){
  return token.actor.effects.find(effect=>timer(effect)?.markerKey===markId(entry));
}
async function removeListeners(scene,entry){
  const actors=new Map([...scene.tokens].filter(token=>token.actor).map(token=>[token.actor.uuid,token]));
  for(const token of actors.values()){
    const effect=listener(token,entry);
    if(effect)await effect.delete();
    const onset=token.actor.effects.find(mark=>timer(mark)?.markerKey==='paralisia:'+entry.id);
    if(onset)await onset.delete();
  }
}
async function listenerMarker(token,item,entry,base,applyMarker){
  return applyMarker(token.actor,item,{
    ...base,effectName:item.name+' '+entry.level,markerKey:markId(entry),reviewedLevel:entry.level,
    effectCondition:'Enquanto ouvir o ruído',
    soundListener:{id:entry.id,token:token.id,limit:!entry.noiseRadius&&entry.kind==='exhausting'&&entry.level>=7?entry.level:0,
      flee:!entry.noiseRadius&&entry.kind==='exhausting'&&entry.level>=7,instant:!entry.noiseRadius&&entry.kind==='noise'&&entry.level>=2},
    effectNote:!entry.noiseRadius&&entry.kind==='exhausting'?'A área só permite sair ou usar magia e habilidade de nível superior nos efeitos 7 e 9.':'A penalidade termina ao sair da área ou quando o evocador parar.'
  },token.object,entry.id,whisperFor(token,entry));
}
async function updateFascination(scene,entry,applyMarker){
  const item=await fromUuid(entry.item);
  if(!item)return;
  const fight=game.combats.get(entry.combatId);
  const elapsed=Math.max(0,clock(entry)-entry.start,fight?.started?(fight.round-entry.startRound)*round:0);
  const seats=entry.audience,actors=new Set();
  // Libere as vagas antes de admitir quem entrou na mesma rodada.
  for(const id of Object.keys(seats)){
    const token=scene.tokens.get(id);
    if(!token?.actor||!close(scene,entry,token)||entry.audible!==false&&(statusDeaf(token.actor)||silenceContains(scene,token)))delete seats[id];
  }
  for(const token of scene.tokens){
    const actor=token.actor;
    if(!actor)continue;
    const valid=token.id!==entry.source&&!actors.has(actor.uuid)&&!status(actor,CONFIG.specialStatusEffects?.DEFEATED??'dead')&&
      ['NPC','Personagem'].includes(actor.type)&&close(scene,entry,token)&&
      (entry.audible===false||!statusDeaf(actor)&&!silenceContains(scene,token));
    if(!valid){
      delete seats[token.id];
      const old=listener(token,entry);
      if(old&&timer(old)?.fascination?.tokenId===token.id)await old.delete();
      continue;
    }
    actors.add(actor.uuid);
    if(!seats[token.id]&&Object.keys(seats).length>=entry.limit)continue;
    const seat=seats[token.id]??={next:elapsed+(entry.delay??10)*round};
    if(listener(token,entry)||seat.finished)continue;
    while(seat.next<=elapsed){
      if(elapsed-seat.next>120*round)seat.next=elapsed;
      seat.next+=(entry.every??1)*round;
      if(entry.roll!==false&&await resist(token,entry.force,'Magía',entry)){
        if(entry.every===0){seat.finished=true;break}
        continue;
      }
      await applyMarker(actor,item,{
        effectName:item.name+' '+entry.level,reviewedLevel:entry.level,markerKey:markId(entry),
        effectCondition:'Enquanto durar a apresentação',fascination:{tokenId:token.id},
        effectNote:'A atenção está voltada ao evocador.'+(entry.breakAttack===false?'':' Ao atacar um fascinado, toda a plateia desperta.')
      },token.object??token,entry.id,whisperFor(token,entry));
      break;
    }
  }
  for(const id of Object.keys(seats))if(!scene.tokens.has(id))delete seats[id];
}
export async function endFascinationForAttack(scene,targets){
  const fields=read(scene),ended=[];
  for(const entry of fields){
    if(entry.kind!=='fascination'||entry.breakAttack===false||!extant(scene,entry))continue;
    if(!targets.some(token=>token?.actor&&listener(token,entry)))continue;
    ended.push(entry.id);
    await dispose(scene,entry);
  }
  if(ended.length)await scene.setFlag(MODULE_ID,key,fields.filter(row=>!ended.includes(row.id)));
  return ended.length>0;
}
export function fascinationForAttack(scene,target){
  return !!target?.actor&&read(scene).some(entry=>entry.kind==='fascination'&&extant(scene,entry)&&listener(target,entry));
}
async function pulseDamage(token,item,entry){
  let damage;
  if(entry.kind==='noise'){
    if(!entry.damage)return;
    const roll=await new Roll('1d20').evaluate();
    const result=attackResult(game.tagmar.tabela_resol,entry.force,roll.total,entry.damage);
    damage=Math.min(entry.damage,result.damage);
    await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:token.actor,token}),whisper:whisperFor(token,entry),
      flavor:esc(item.name)+' · '+(result.color==='cinza'?'crítico para a mesa resolver':result.color+' · '+damage+' de dano')});
  }else{
    damage=hearing(token.actor)*(entry.hearingFactor??1);
    if(await resist(token,entry.level,'Física',entry))return;
  }
  if(damage)await token.actor._aplicarDano({valor:damage,isCura:false,curaTipo:null,isCritico:false},token.object??token);
}
export async function updateField(scene,entry,applyMarker,{pulse=false}={}){
  if(entry.kind==='fascination')return updateFascination(scene,entry,applyMarker);
  const item=await fromUuid(entry.item),source=scene.tokens.get(entry.source);
  if(!item||!source)return;
  const seen=new Set();
  const moved=entry.kind==='exhausting'&&wasMoved(entry,source);
  for(const token of [...scene.tokens].filter(token=>token.actor)){
    const actor=token.actor,old=listener(token,entry);
    const valid=!seen.has(actor.uuid)&&!status(actor,CONFIG.specialStatusEffects?.DEFEATED??'dead')&&
      !statusDeaf(actor)&&close(scene,entry,token)&&!silenceContains(scene,token)&&
      (token.id!==entry.source||moved);
    if(!valid){
      if(old&&timer(old)?.soundListener?.token===token.id)await old.delete();
      continue;
    }
    seen.add(actor.uuid);
    const saves=entry.saves,profile=entry.profiles.includes(token.id);
    const immune=entry.kind==='noise'&&!entry.noiseRadius&&tagmarIdentified(actor);
    if(immune)continue;
    if(!Object.hasOwn(saves,token.id)){
      const success=await resist(token,entry.kind==='noise'?entry.level:entry.force,entry.kind==='noise'?'Física':'Magía',entry);
      saves[token.id]=success;
      if(entry.kind==='noise'&&!success&&entry.stunTime!==0)await applyMarker(actor,item,{
        effectName:'Ruído · paralisia inicial',reviewedLevel:entry.level,markerKey:'paralisia:'+entry.id,
        duration:entry.stunTime??1,unit:'rounds',conditionStatus:'stunned',blocksMovement:true,blocksSpells:true,
        blocksTraining:true,blocksWeaponAttacks:true
      },token.object,entry.id,whisperFor(token,entry));
    }
    if(entry.kind==='exhausting'&&saves[token.id])continue;
    const covered=entry.kind==='exhausting'&&profile&&actor.getFlag(MODULE_ID,coveredFlag)!==false;
    const penalty=entry.penalty*(entry.kind==='noise'&&profile?(entry.noiseFactor??2):1);
    if(!old&&!covered)await listenerMarker(token,item,entry,{
      combatModifier:-penalty,skillModifier:-penalty,
      ...(entry.kind==='exhausting'?{resourceMode:'bonuses',bonuses:[{attribute:'VB',value:-(entry.vbLoss??penalty)}]}:{})
    },applyMarker);
    if(old&&covered)await old.delete();
    if(!pulse)continue;
    if(covered){
      const damage=hearing(actor)*(entry.hearingFactor??1);
      if(!await resist(token,entry.level,'Física',entry,entry.earBonus??2)&&damage)
        await actor._aplicarDano({valor:damage,isCura:false,curaTipo:null,isCritico:false},token.object??token);
    }else await pulseDamage(token,item,entry);
  }
}
async function dispose(scene,entry){
  await removeListeners(scene,entry);
  const marker=sourceMarker(scene,entry);
  if(marker)await marker.delete();
}
function cooldownCost(item,karma,at,rule){
  const last=item.actor.getFlag(MODULE_ID,cooldown);
  if(!last||last.clock!==at.clock||at.time-last.time>=(rule.restMinutes??120)*60||rule.repeatCost===1)return karma;
  const spent=karma.spent*(rule.repeatCost??3),available=Number(karma.available),effect=activeKarmaSphere(item.actor);
  if(karma.prepaid)throw Error('A reserva da cópia não cobre o custo da repetição antecipada.');
  const seed=karma.seed?.bed.balance??0,seedDraw=Math.min(spent,seed),sphereDraw=Math.max(0,spent-available-seedDraw);
  if(sphereDraw>sphereBalance(effect?.getFlag(MODULE_ID,'spellTimer')))
    throw Error('Karma insuficiente. Repetir antes da recuperação custa '+spent+'.');
  return {...karma,spent,seedDraw,sphereDraw,effect};
}
export async function resolveNoise({item,c,scene,source,request,record,message,karma,applyMarker,pay}){
  const rule=c.soundField,fields=foundry.utils.deepClone(read(scene)),old=fields.find(entry=>same(entry,item)&&entry.source===source.id&&extant(scene,entry));
  const action=request.kind==='sound-control'?request.noiseAction:'start';
  const finish=content=>message.update({[flag]:'done',content:'<p>'+esc(content)+'</p>'});
  if(action!=='start'){
    if(!old)throw Error('Este evocador não está mantendo este ruído.');
    await message.update({[flag]:'running'});
    if(action==='stop'){
      await dispose(scene,old);
      await scene.setFlag(MODULE_ID,key,fields.filter(row=>row.id!==old.id));
      await finish(old.kind==='fascination'?'Apresentação encerrada.':'Ruído encerrado.');
    }else{
      if(action!=='adjust'||rule.kind!=='noise')throw Error('Ruído Extenuante tem raio fixo.');
      old.radius=radius(record,old.noiseRadius)+(old.boost??0);
      await updateField(scene,old,applyMarker);
      await scene.setFlag(MODULE_ID,key,fields);
      await finish('Raio de Ruído ajustado para '+old.radius+' m.');
    }
    return null;
  }
  if(old)throw Error('Encerre o ruído atual antes de usar um novo efeito.');
  if(!karma)throw Error('Informe o Karma da evocação.');
  if(rule.audible!==false&&silenceContains(scene,source))throw Error('Silêncio impede que o ruído se propague.');
  const roster=new Set(scene.tokens.map(token=>token.id)),labels=new Set((record?.subject??'').split(',').map(norm).filter(Boolean));
  const declared=scene.tokens.filter(token=>labels.has(norm(token.name))).map(token=>token.id);
  const profiles=[...new Set([...declared,...(request.soundKnown??[]).filter(id=>roster.has(id))])].filter(id=>id!==source.id);
  const selected=calendarNow(game),at={clock:selected===null?'world':'tagmar',time:selected??game.time.worldTime};
  const cost=rule.kind==='exhausting'?cooldownCost(item,karma,at,rule):karma;
  const encounter=game.combats.find(combat=>combat.scene?.id===scene.id&&combat.started);
  const boost=soundBoost(source.actor);
  const baseRadius=rule.kind==='fascination'?(rule.radius??50):rule.kind==='noise'?radius(record,rule.noiseRadius):(rule.noiseRadius??8);
  const entry={...(rule.noiseRadius?{...rule,focus:false}:{}),id:message.id,item:item.uuid,source:source.id,origin:center(source),kind:rule.kind,level:c.reviewedLevel,boost,
    radius:baseRadius?baseRadius+boost:0,damage:rule.damage??0,penalty:rule.penalty??0,force:karma.force,karmaSpent:cost.spent,
    profiles,saves:{},whisper:[...message.whisper],clock:at.clock,start:at.time,ticks:0,
    ...(rule.kind==='fascination'?{limit:rule.limit,audience:{},delay:rule.delay??10,every:rule.every??1,
      audible:rule.audible!==false,focus:rule.focus!==false,breakAttack:rule.breakAttack!==false,roll:rule.roll!==false,force:rule.force||karma.force,
      combatId:encounter?.id??null,startRound:encounter?.round??0}:{}),
    endsAt:rule.kind==='exhausting'?at.time+(rule.noiseTime??5)*round:null};
  await message.update({[flag]:'running'});
  await pay(item.actor,cost);
  if(rule.kind==='exhausting')await item.actor.setFlag(MODULE_ID,cooldown,at);
  await applyMarker(item.actor,item,{
    effectName:item.name+' '+entry.level+' · evocador',markerKey:entry.id,reviewedLevel:entry.level,
    effectCondition:rule.kind==='fascination'?'Enquanto durar a apresentação':'Enquanto produzir o ruído',
    effectNote:'Use a própria magia para encerrar.'+(entry.focus===false?'':' Enquanto se apresenta, o evocador só realiza a apresentação.')
  },source.object,message.id,message.whisper);
  await updateField(scene,entry,applyMarker);
  await scene.setFlag(MODULE_ID,key,[...fields,entry]);
  await finish(item.name+' '+entry.level+' · raio de '+entry.radius+' m · Karma gasto '+cost.spent+'.');
  return entry;
}

function radius(record,max=15){
  const numeric=Number(String(record?.subject??'').trim().replace(',','.'));
  if(!Number.isFinite(numeric)||numeric<0.5||numeric>max)throw Error('Informe um raio entre 0,5 e '+max+' m.');
  return numeric;
}

export function registerNoise(enqueue,primary,applyMarker){
  let queued=false;
  const activeGM=()=>primary()?.id===game.user.id;
  const refresh=()=>{
    if(queued||!activeGM())return;
    queued=true;
    void enqueue(async()=>{
      queued=false;
      for(const scene of game.scenes){
        const fields=foundry.utils.deepClone(read(scene));
        if(!fields.length)continue;
        const active=[];
        for(const entry of fields){
          if(!sourceMarker(scene,entry)||!synchronizedAnchor(scene,entry)||entry.audible!==false&&silenceContains(scene,synchronizedAnchor(scene,entry))||!Number.isFinite(clock(entry))){await dispose(scene,entry);continue;}
          const last=Math.floor((clock(entry)-entry.start)/round);
          const pending=Math.min(last,entry.kind==='exhausting'?(entry.noiseTime??5):last);
          if(entry.kind!=='fascination'&&pending-entry.ticks>120){
            ui.notifications.warn('Ruído foi encerrado após um salto de mais de 120 rodadas. Resolva a exposição omitida na mesa.');
            await dispose(scene,entry);
            continue;
          }
          if(entry.kind!=='fascination')for(let i=entry.ticks;i<pending;i++)await updateField(scene,entry,applyMarker,{pulse:true});
          if(entry.endsAt!==null&&clock(entry)>=entry.endsAt){await dispose(scene,entry);continue;}
          entry.ticks=Math.max(entry.ticks,pending);
          await updateField(scene,entry,applyMarker);
          active.push(entry);
        }
        if(JSON.stringify(active)!==JSON.stringify(read(scene)))await scene.setFlag(MODULE_ID,key,active);
      }
    });
  };
  Hooks.on('updateWorldTime',refresh);
  Hooks.on('updateCombat',(combat,change)=>{if(Object.hasOwn(change,'round')&&read(combat.scene).some(entry=>entry.kind==='fascination'))refresh();});
  Hooks.on('createToken',token=>{if(read(token.parent).some(entry=>entry.kind==='fascination'))refresh();});
  Hooks.on('deleteToken',token=>{if(read(token.parent).some(entry=>entry.kind==='fascination'||entry.musicSync?.anchor===token.id))refresh();});
  Hooks.on('updateSetting',setting=>{if(setting.key?.startsWith('tagmar-calendario.'))refresh();});
  Hooks.on('updateToken',(token,change)=>{
    if(Object.hasOwn(change,'x')||Object.hasOwn(change,'y'))refresh();
  });
  Hooks.on('updateScene',(scene,change)=>{
    if(foundry.utils.hasProperty(change,'flags.'+MODULE_ID+'.silenceAreas'))refresh();
  });
  Hooks.on('deleteActiveEffect',effect=>{
    if(read(canvas?.scene).some(entry=>entry.id===timer(effect)?.markerKey))refresh();
  });
  Hooks.on('preUpdateActor',(actor,change,options)=>{
    if(!activeGM())return;
    const physical=actor.type==='NPC'?'ef_npc':'ef',heroic=actor.type==='NPC'?'eh_npc':'eh';
    const flat=foundry.utils.flattenObject(change);
    const ef=flat['system.'+physical+'.value'],eh=flat['system.'+heroic+'.value'];
    if(Number.isFinite(ef)&&ef<actor.system[physical]?.value||Number.isFinite(eh)&&eh<actor.system[heroic]?.value&&options.tagmarNoiseDisruption===true)
      options.endNamedNoise=true;
  });
  Hooks.on('updateActor',(actor,change,options)=>{
    if(!activeGM()||!options.endNamedNoise)return;
    for(const scene of game.scenes)for(const entry of read(scene)){
      if(entry.kind==='noise'&&!entry.musicSync&&scene.tokens.get(entry.source)?.actor?.uuid===actor.uuid){
        const mark=sourceMarker(scene,entry);
        if(mark)void enqueue(()=>mark.parent.effects.has(mark.id)?mark.delete():null);
      }
    }
  });
}

export async function interruptNoise(actor,scene){
  const fields=read(scene),affected=fields.filter(entry=>entry.kind==='noise'&&!entry.musicSync&&
    scene.tokens.get(entry.source)?.actor?.uuid===actor.uuid);
  if(!affected.length)return;
  for(const entry of affected)await dispose(scene,entry);
  await scene.setFlag(MODULE_ID,key,fields.filter(entry=>!affected.includes(entry)));
}

export function noiseFor(item,scene,source){
  return read(scene).find(entry=>same(entry,item)&&entry.source===source?.id&&extant(scene,entry));
}
export async function chooseNoiseControl(entry){
  const performance=entry.kind==='fascination';
  const buttons=[{action:'stop',label:performance?'Encerrar apresentação':'Encerrar ruído',callback:()=>({noiseAction:'stop'})}];
  if(entry.kind==='noise')buttons.unshift({action:'adjust',label:'Ajustar volume',callback:(event,button)=>{
    const subject=button.form.elements.radius.value;
    radius({subject},entry.noiseRadius);
    return {noiseAction:'adjust',record:{subject}};
  }});
  buttons.push({action:'cancel',label:'Cancelar',callback:()=>null});
  return foundry.applications.api.DialogV2.wait({
    window:{title:performance?'Fascínio em andamento':'Ruído em andamento'},rejectClose:false,buttons,
    content:entry.kind==='noise'?'<label>Raio (m)<input name="radius" type="number" value="'+(entry.radius-(entry.boost??0))+'" min="0.5" max="'+(entry.noiseRadius??15)+'" step="any"></label>':
      performance?'<p>Você pode encerrar a apresentação agora.</p>':'<p>O efeito dura '+(entry.noiseTime??5)+' rodadas e pode ser encerrado agora.</p>'
  });
}
