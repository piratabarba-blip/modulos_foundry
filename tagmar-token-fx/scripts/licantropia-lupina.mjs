import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const path='flags.'+MODULE_ID+'.',key='lycanthropy',weapon='lycanthropyWeapon';
const status=path+'castRequest.status',timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
const stamp=data=>data.clock==='world'?game.time.worldTime:calendarNow(game);
const get=actor=>actor?.getFlag?.(MODULE_ID,key);
const rs=(actor,type)=>type+(actor.type==='NPC'?'_npc':'');
const valid=actor=>actor&&!actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead');
const hold=actor=>actor.effects.find(effect=>!effect.disabled&&!timer(effect)?.expired&&timer(effect)?.lycanthropy===get(actor)?.id);
const alive=actor=>valid(actor)&&actor.system[rs(actor,'ef')]?.value>-16;
const sceneActors=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const active=(actor,data=get(actor))=>data?.phase==='active'&&hold(actor)&&stamp(data)<data.ends;
const mgmes=()=>game.users.filter(user=>user.isGM).map(user=>user.id);
const save=(actor,data)=>actor.setFlag(MODULE_ID,key,data);

const rootAttacks=[['Garras',12,3,0,-3],['Mordida',16,1,0,-1]];
function makeAttacks(actor,data){
  const force=Number(actor.system.atributos.FOR)||0;
  return rootAttacks.map(([name,base,l,m,p])=>{
    const damage=base+force,fraction=percent=>Math.max(0,Math.ceil(damage*percent/100));
    const grades=Object.fromEntries(Array.from({length:12},(_,index)=>(index+1)*25).map(percent=>['d'+percent,fraction(percent)]));
    return {name:'Licantropia · '+name,type:'Combate',system:{tipo:'CD',nivel:data.force,bonus:'',bonus_magico:0,def_l:l,def_m:m,def_p:p,
      dano:grades,dano_base:{...grades}},
      flags:{[MODULE_ID]:{[weapon]:data.id,lycanthropyAttackLevel:data.force}}};
  });
}

function bonded(actor,soul){
  return actor.effects.some(effect=>!effect.disabled&&!timer(effect)?.expired&&timer(effect)?.animalBond?.owner===soul.uuid);
}

function severalThreats(scene,source,actor,data){
  const basis=center(source);
  const radians=(Number(source.rotation)||0)*Math.PI/180;
  const front={x:Math.sin(radians),y:Math.cos(radians)};
  return scene.tokens.filter(token=>{
    if(!token.actor||token.actor.uuid===actor.uuid||!['NPC','Personagem'].includes(token.actor.type)||
      !alive(token.actor)||bonded(token.actor,actor)||data.affection.includes(token.actor.uuid)&&data.level===7)return false;
    const point=center(token);
    if(!point)return false;
    const vector={x:point.x-basis.x,y:point.y-basis.y};
    const adjacent=Math.hypot(vector.x,vector.y)<=2.001*scene.grid.size/scene.grid.distance;
    return adjacent&&vector.x*front.x+vector.y*front.y>=-0.1;
  });
}

async function pickOpponent(actor,data,scene,source){
  const eligible=severalThreats(scene,source,actor,data);
  if(eligible.length){
    const roll=await new Roll('1d'+eligible.length).evaluate();
    const chosen=eligible[roll.total-1];
    data.target=chosen.id;
    await roll.toMessage({whisper:chosen.hidden?mgmes():data.whisper,flavor:'Licantropia Lupina · alvo do frenesi '+esc(chosen.name)});
  }else{
    data.target=null;
    await ChatMessage.create({whisper:data.whisper,content:'<p>Licantropia Lupina · nenhum alvo elegível adjacente. A mesa conduz o movimento.</p>'});
  }
}

function buildDifficulty(actor,data,result){
  if(result?.success===false)return false;
  if(result?.success!==true)return null;
  if(!Number.isInteger(result.roll?.total))return true;
  const value=Number(actor.system.atributos.INT)||0;
  const color=game.tagmar.tabela_resol.find(entry=>entry[0]===Math.max(-7,Math.min(20,value)))?.[result.roll.total];
  const grade=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'].indexOf(color);
  return grade<0||grade>=data.rule.difficulty;
}

async function resistRage(actor,data){
  const rm=await spellResistance(actor,data.force,'Magía',{whisper:data.whisper});
  const success=buildDifficulty(actor,data,rm);
  if(success===null)throw Error('O teste de resistência não teve resultado.');
  data.rage=!success;
  return success;
}

async function settle(actor,data,marker){
  const scene=game.scenes.get(data.scene),source=scene?.tokens.get(data.source);
  await actor.unsetFlag(MODULE_ID,key);
  if(source&&data.texture&&source.actor?.uuid===actor.uuid)
    await source.update({texture:data.texture});
  const ids=actor.items.filter(item=>item.getFlag(MODULE_ID,weapon)===data.id).map(item=>item.id);
  if(ids.length)await actor.deleteEmbeddedDocuments('Item',ids);
  if(marker&&!marker.disabled)await marker.delete();
}

async function formTexture(data){
  if(data.level<5)return null;
  const pack=game.packs.get(game.system.id+'.criaturas-t3er');
  if(!pack)return null;
  const index=await pack.getIndex();
  const entry=index.find(row=>/\blobisomem\b|licantropo.*lobo/u.test(fold(row.name)));
  const form=entry&&await pack.getDocument(entry._id);
  return form?.prototypeToken?.texture?.src??form?.img??null;
}

async function activate(actor,marker,data,scene,source,applyMarker){
  const item=actor.items.get(data.item);
  const starts=stamp(data);
  data={...data,phase:'active',starts,ends:starts+3600,nextCheck:starts+75,ehAt:starts+60,efAt:starts+600,
    texture:null,rage:false,target:null,ehSilver:0,efSilver:0,attackTurn:starts};
  try{
    if(data.level>=3)await actor.createEmbeddedDocuments('Item',makeAttacks(actor,data));
    const art=await formTexture(data);
    if(art){
      data.texture=foundry.utils.deepClone(source._source.texture);
      await source.update({'texture.src':art});
    }
    if(data.rule.difficulty&&data.stress)await resistRage(actor,data);
    if(data.rage)await pickOpponent(actor,data,scene,source);
    await applyMarker(actor,item,{reviewedLevel:data.level,markerKey:data.id,lycanthropyStamp:data.id,
      effectName:'Licantropia Lupina '+data.level,duration:1,unit:'hours',temporaryEH:data.rule.eh,temporaryEF:data.rule.ef,
      strictTemporaryEH:true,strictTemporaryEF:true,recoverableEH:true,recoverableEF:true,
      resourceMode:'bonuses',bonuses:data.rule.speed?[{attribute:'VB',value:data.rule.speed}]:[],
      attackAugment:{column:data.rule.bonus,damage:data.rule.bonus,mundane:true},
      effectNote:'Fraqueza a prata. Seguir Trilhas e sentidos de audição e olfato recebem +1 nível. A mesa conduz a agressividade.'},
      source.object,data.id,data.whisper,{clock:data.clock,endsAt:data.ends});
    await save(actor,data);
    await marker.delete();
  }catch(error){
    await settle(actor,data,marker);
    throw error;
  }
}

export async function invokeLycanthropy({item,c,source,scene,record,message,karma,pay,applyMarker,sender}){
  const actor=item.actor;
  if(!karma||get(actor)||!alive(actor))throw Error('A ficha precisa estar viva e sem transformação lupina ativa.');
  const [stress,situation='',affection='',...ignored]=String(record?.subject??'').split('|').map(value=>value.trim());
  const triggered=fold(stress)==='ameaca';
  if(ignored.length||!['ameaca','calma'].includes(fold(stress))||(situation||affection)&&!sender.isGM)
    throw Error('Escolha calma ou ameaça. Situação e vínculos afetivos adicionais são registrados pela mestragem.');
  const relationships=affection.split(',').map(name=>name.trim()).filter(Boolean).map(name=>{
    const matches=scene.tokens.filter(token=>token.actor&&fold(token.name)===fold(name));
    if(matches.length!==1)throw Error('Informe nomes únicos na cena para os vínculos.');
    return matches[0].actor.uuid;
  });
  const clock=calendarNow(game)===null?'world':'tagmar',id=message.id,level=c.reviewedLevel;
  const data={id,item:item.id,scene:scene.id,source:source.id,clock,level,rule:c.lycanthropy,situation,phase:'pending',
    starts:(calendarNow(game)??game.time.worldTime)+15,force:karma.force,whisper:message.whisper,stress:triggered||level>=7,
    affection:relationships};
  await applyMarker(actor,item,{reviewedLevel:level,markerKey:id+'-preparo',lycanthropyStamp:id,
    effectName:'Licantropia Lupina · Evocando',effectCondition:'Uma rodada de evocação',blocksSpells:true,blocksTraining:true,blocksWeaponAttacks:true},
    source.object,id,message.whisper);
  const marker=actor.effects.find(effect=>timer(effect)?.lycanthropy===id);
  if(!marker)throw Error('Não foi possível registrar a evocação.');
  try{await pay(actor,karma,{[path+key]:data});}
  catch(error){await marker.delete();throw error;}
  await message.update({[status]:'done',content:'<p>Licantropia Lupina '+level+' nasce em uma rodada. Duração de uma hora.</p>'+
    '<p>Estado inicial: '+esc(stress)+'.'+(situation?' Situação: '+esc(situation)+'.':'')+(affection?' Vínculos afetivos registrados: '+esc(affection)+'.':'')+'</p>'+
    '<button type=button data-lycan-stress>Registrar pressão ou hostilidade</button>'});
}

export function assertLycanthropicUse(item,targets){
  const actor=item.actor,data=get(actor),borrowed=item.getFlag(MODULE_ID,weapon);
  if(borrowed&&(!active(actor,data)||borrowed!==data.id))throw Error('O ataque lupino já não está disponível.');
  if(!data?.rage||!active(actor,data)||!['Combate','Magia','Habilidade','Tecnica_Combate'].includes(item.type))return;
  if(!borrowed)throw Error('Durante o frenesi, use apenas Garras ou Mordida da Licantropia.');
  if(Array.isArray(targets)&&(!data.target||targets.length!==1||targets[0]!==data.target))
    throw Error('Use Garras ou Mordida no alvo sorteado para o frenesi.');
}

const silverItem=item=>item.type==='Combate'&&(item.flags?.tagmarSync?.material==='prata'||
  /\b(?:de prata|pratead[oa])\b/u.test(fold(item.name)));
export const lycanthropicSilver=(actor,item)=>silverItem(item)&&active(actor?.actor??actor);
export function trackWoundBefore(actor){
  return {eh:Number(actor.system[rs(actor,'eh')]?.value)||0,ef:Number(actor.system[rs(actor,'ef')]?.value)||0};
}
export async function trackSilverWound(actor,before){
  const data=get(actor);
  if(!before||!active(actor,data)||data.level!==9)return;
  const after=trackWoundBefore(actor);
  await save(actor,{...data,ehSilver:data.ehSilver+Math.max(0,before.eh-after.eh),
    efSilver:data.efSilver+Math.max(0,before.ef-after.ef)});
}

async function regenerate(actor,data,now,field,interval,source){
  const index=field+'At',elapsed=now-data[index];
  if(elapsed<0)return;
  const count=1+Math.floor(elapsed/interval),key=rs(actor,field),resource=actor.system[key];
  const ceiling=Number(resource.max)+data.rule[field]-data[field+'Silver'];
  data[index]+=count*interval;
  const value=Math.min(ceiling,resource.value+count);
  if(value>resource.value)await actor._aplicarDano({valor:value-resource.value,isCura:true,curaTipo:field.toUpperCase(),isCritico:false},source.object??source);
}

export async function lycanthropyStress(item,sender,request,message){
  const actor=item?.actor,data=get(actor),scene=data&&game.scenes.get(data.scene),source=scene?.tokens.get(data.source);
  if(!sender?.isGM||!data||!source||!active(actor,data)||request.original!==data.id||data.rage||
    !data.rule.difficulty||data.stress)throw Error('A mestragem pode registrar uma situação de pressão durante uma transformação racional.');
  const changed={...data,stress:true};
  await resistRage(actor,changed);
  if(changed.rage)await pickOpponent(actor,changed,scene,source);
  changed.nextCheck=stamp(changed)+75;
  await save(actor,changed);
  await message.update({[status]:'done',content:'<p>Licantropia Lupina · '+(changed.rage?'perdeu o controle.':'manteve o controle.')+'</p>'});
}

export function registerLycanthropy(enqueue,isGM,applyMarker){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{for(const actor of sceneActors().values()){
      const previous=get(actor);
      if(!previous)continue;
      const data=structuredClone(previous),marker=hold(actor),scene=game.scenes.get(data.scene),source=scene?.tokens.get(data.source);
      const now=stamp(data);
      if(!marker||!source||!alive(actor)||data.phase==='active'&&now>=data.ends){
        await settle(actor,data,marker);continue;
      }
      if(data.phase==='pending'){
        if(source.object&&now>=data.starts)await activate(actor,marker,data,scene,source,applyMarker);
        continue;
      }
      if(data.rage&&now>=data.nextCheck){
        await resistRage(actor,data);
        data.nextCheck=now+75;
      }
      if(data.rage&&now>=data.attackTurn+15){
        data.attackTurn=now;
        await pickOpponent(actor,data,scene,source);
      }
      if(data.level===9){
        await regenerate(actor,data,now,'eh',60,source);
        await regenerate(actor,data,now,'ef',600,source);
      }
      if(JSON.stringify(data)!==JSON.stringify(previous))await save(actor,data);
    }});
  };
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('canvasReady',sweep);
  Hooks.on('deleteActiveEffect',effect=>{if(timer(effect)?.lycanthropy)sweep();});
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const button=html.querySelector('[data-lycan-stress]');
    if(!button||!game.user.isGM)return;
    button.addEventListener('click',async()=>{
      const original=message.getFlag(MODULE_ID,'castRequest');
      if(!original?.itemUuid)return;
      await ChatMessage.create({whisper:[game.user.id],content:'<p>Licantropia Lupina · conferindo pressão.</p>',
        flags:{[MODULE_ID]:{castRequest:{kind:'lycanthropy-stress',status:'pending',itemUuid:original.itemUuid,original:message.id}}}});
    });
  });
}

export async function rollLupineTracking(item){
  const key=fold(item.name);
  if(item.type!=='Habilidade'||!item.isOwner||!active(item.actor)||Number(item.system.nivel)<=0||
    !['seguir trilhas','usar os sentidos'].includes(key))return false;
  if(key==='usar os sentidos'){
    const add=await foundry.applications.api.DialogV2.confirm({window:{title:'Sentidos apurados'},
      content:'<p>O teste usa audição ou olfato?</p>',yes:{label:'Sim'},no:{label:'Não'},rejectClose:false});
    if(!add)return false;
  }
  const copy=item.clone({'system.nivel':Number(item.system.nivel)+1,'system.total':Number(item.system.total)+1},
    {keepId:true,parent:item.actor});
  await copy.rollHabilidade();
  return true;
}



