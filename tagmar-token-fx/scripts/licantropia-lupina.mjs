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
  const r=data.rule,force=r.wolfForce===false?0:Number(actor.system.atributos.FOR)||0;
  const attacks=r.edited?[
    ...(r.wolfClaw?[['Garras',r.clawHit,r.clawL,r.clawM,r.clawP]]:[]),
    ...(r.wolfBite?[['Mordida',r.biteHit,r.biteL,r.biteM,r.biteP]]:[])
  ]:rootAttacks;
  return attacks.map(([name,base,l,m,p])=>{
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
  if(data.rule.edited)return;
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

// O vínculo pertence ao marcador da Teriantropia. Não alteramos a ficha base.
async function syncTherian(actor){
  const form=actor.effects.find(e=>!e.disabled&&!timer(e)?.expired&&timer(e)?.therian);
  if(!form)return;
  const t=timer(form),wolf=get(actor),match=active(actor,wolf)?wolf:null;
  if((t.linkedWolf??null)===(match?.id??null))return;
  const changes=[],groups={},reserves={},prefix=path+'spellTimer.';
  let armor=0;
  function apply(to,amount){
    if(!amount||to==='none')return;
    const add=name=>changes.push({key:'system.'+name,mode:2,value:String(amount),priority:20});
    if(to==='def'){add('d_ativa.valor');add('d_passiva.valor');}
    else if(to==='rm'||to==='rf')add(to);
    else if(to==='armor')armor+=amount;
    else groups[to]=(groups[to]??0)+amount;
  }
  if(match){
    apply(t.therian.onColumn,match.rule.bonus);
    apply(t.therian.onDamage,match.rule.damage??match.rule.bonus);
  }
  if(armor>0)reserves.armor={max:armor,remaining:armor};
  const skill=Object.keys(groups).length?{all:true,column:true,groups:Object.keys(groups),groupValues:groups}:null;
  await form.update({changes,[prefix+'linkedWolf']:match?.id??null,[prefix+'skillDifficulty']:skill,
    [prefix+'extraReserves']:armor>0?reserves:null});
}

async function drawForm(token,texture){
  // Uma troca de imagem pode registrar um rascunho sem ID na lista de barras do ator.
  const actor=token.baseActor;
  const related=()=>actor?.getDependentTokens?.({scenes:token.parent,linked:true})??[];
  const before=new Set(related());
  await token.update({texture},{animate:false});
  await new Promise(resolve=>setTimeout(resolve,100));
  if(!token.actorLink||!actor?._unregisterDependentToken)return;
  for(const copy of related()){
    if(before.has(copy)||copy===token||copy.id||copy.object||copy.rendered||copy.parent!==token.parent||
      copy.x!==token.x||copy.y!==token.y||copy.actorId!==token.actorId||copy.texture.src!==texture.src)continue;
    actor._unregisterDependentToken(copy);
  }
}

async function settle(actor,data,marker){
  const scene=game.scenes.get(data.scene),source=scene?.tokens.get(data.source);
  await actor.unsetFlag(MODULE_ID,key);
  await syncTherian(actor);
  if(source&&data.texture&&source.actor?.uuid===actor.uuid)
    await drawForm(source,data.texture);
  const ids=actor.items.filter(item=>item.getFlag(MODULE_ID,weapon)===data.id).map(item=>item.id);
  if(ids.length)await actor.deleteEmbeddedDocuments('Item',ids);
  if(marker&&!marker.disabled)await marker.delete();
}

async function formTexture(data){
  if(data.rule.edited?!data.rule.wolfArt:data.level<5)return null;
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
  const r=data.rule,period=r.edited?r.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[r.unit]:3600;
  data={...data,phase:'active',starts,ends:starts+period,nextCheck:starts+(r.wolfRepeat??5)*15,ehAt:starts+(r.periodEH??60),efAt:starts+(r.periodEF??600),
    texture:null,rage:false,target:null,ehSilver:0,efSilver:0,attackTurn:starts};
  try{
    if(r.edited?r.wolfClaw||r.wolfBite:data.level>=3)await actor.createEmbeddedDocuments('Item',makeAttacks(actor,data));
    const art=await formTexture(data);
    if(art){
      data.texture=foundry.utils.deepClone(source._source.texture);
      await drawForm(source,{src:art});
    }
    if(data.rule.difficulty&&data.stress)await resistRage(actor,data);
    if(data.rage)await pickOpponent(actor,data,scene,source);
    await applyMarker(actor,item,{reviewedLevel:data.level,markerKey:data.id,lycanthropyStamp:data.id,
      effectName:'Licantropia Lupina '+data.level,duration:period,unit:'seconds',temporaryEH:data.rule.eh,temporaryEF:data.rule.ef,
      strictTemporaryEH:true,strictTemporaryEF:true,recoverableEH:true,recoverableEF:true,
      wolfSpeed:r.edited?r.speed:0,resourceMode:'bonuses',bonuses:!r.edited&&data.rule.speed?[{attribute:'VB',value:data.rule.speed}]:[],
      attackAugment:{column:data.rule.bonus,damage:r.damage??r.bonus,mundane:true},
      effectNote:r.edited?data.note:'Fraqueza a prata. Seguir Trilhas e sentidos de audição e olfato recebem +1 nível. A mesa conduz a agressividade.'},
      source.object,data.id,data.whisper,{clock:data.clock,endsAt:data.ends});
    await save(actor,data);
    await marker?.delete();
    await syncTherian(actor);
  }catch(error){
    await settle(actor,data,actor.effects.find(e=>timer(e)?.lycanthropy===data.id)??marker);
    throw error;
  }
}

export async function invokeLycanthropy({item,c,source,scene,record,message,karma,pay,applyMarker,sender}){
  const actor=item.actor;
  if(!karma||get(actor)||!alive(actor))throw Error('A ficha precisa estar viva e sem transformação lupina ativa.');
  if(c.lycanthropy.edited){
    const clock=calendarNow(game)===null?'world':'tagmar',id=message.id,level=c.reviewedLevel,rule=c.lycanthropy;
    const data={id,item:item.id,scene:scene.id,source:source.id,clock,level,rule,force:karma.force,
      whisper:message.whisper,stress:rule.wolfCheck,affection:[],note:c.effectNote};
    await pay(actor,karma);
    await activate(actor,null,data,scene,source,applyMarker);
    const current=get(actor);
    const pressure=rule.difficulty&&!data.stress?'<button type="button" data-lycan-stress>Registrar pressão ou hostilidade</button>':'';
    await message.update({[status]:'done',content:'<p>'+esc(item.name)+' · nível '+level+' · '+(current.rage?'Frenesi. A mesa escolhe as ações.':'Forma ativa.')+'</p><p>'+esc(c.effectNote??'')+'</p>'+pressure});
    return;
  }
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
  if(data?.rule?.edited)return;
  if(!data?.rage||!active(actor,data)||!['Combate','Magia','Habilidade','Tecnica_Combate'].includes(item.type))return;
  if(!borrowed)throw Error('Durante o frenesi, use apenas Garras ou Mordida da Licantropia.');
  if(Array.isArray(targets)&&(!data.target||targets.length!==1||targets[0]!==data.target))
    throw Error('Use Garras ou Mordida no alvo sorteado para o frenesi.');
}

const silverItem=item=>item.type==='Combate'&&(item.flags?.tagmarSync?.material==='prata'||
  /\b(?:de prata|pratead[oa])\b/u.test(fold(item.name)));
export function lycanthropicSilver(subject,item){
  const actor=subject?.actor??subject;
  if(!actor||!silverItem(item)||!active(actor))return false;
  const r=get(actor).rule,damage=r.silverHit??10;
  return damage||r.silverScar?{damage}:false;
}
export function trackWoundBefore(actor){
  return {eh:Number(actor.system[rs(actor,'eh')]?.value)||0,ef:Number(actor.system[rs(actor,'ef')]?.value)||0};
}
export async function trackSilverWound(actor,before){
  const data=get(actor);
  if(!before||!active(actor,data)||(data.rule.edited?!data.rule.silverScar:data.level!==9))return;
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
  const value=Math.min(ceiling,resource.value+count*(data.rule['mend'+field.toUpperCase()]??1));
  if(value>resource.value)await actor._aplicarDano({valor:value-resource.value,isCura:true,curaTipo:field.toUpperCase(),isCritico:false},source.object??source);
}

export async function lycanthropyStress(item,sender,request,message){
  const actor=item?.actor,data=get(actor),scene=data&&game.scenes.get(data.scene),source=scene?.tokens.get(data.source);
  if(!sender?.isGM||!data||!source||!active(actor,data)||request.original!==data.id||data.rage||
    !data.rule.difficulty||data.stress)throw Error('A mestragem pode registrar uma situação de pressão durante uma transformação racional.');
  const changed={...data,stress:true};
  await resistRage(actor,changed);
  if(changed.rage)await pickOpponent(actor,changed,scene,source);
  changed.nextCheck=stamp(changed)+(data.rule.wolfRepeat??5)*15;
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
        data.nextCheck=now+(data.rule.wolfRepeat??5)*15;
      }
      if(data.rage&&!data.rule.edited&&now>=data.attackTurn+15){
        data.attackTurn=now;
        await pickOpponent(actor,data,scene,source);
      }
      if(data.rule.edited?data.rule.mendEH:data.level===9)await regenerate(actor,data,now,'eh',data.rule.periodEH??60,source);
      if(data.rule.edited?data.rule.mendEF:data.level===9)await regenerate(actor,data,now,'ef',data.rule.periodEF??600,source);
      if(JSON.stringify(data)!==JSON.stringify(previous))await save(actor,data);
    }});
  };
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('canvasReady',sweep);
  for(const hook of ['createActiveEffect','updateActiveEffect'])Hooks.on(hook,e=>{
    if(isGM()&&timer(e)?.therian&&e.parent?.documentName==='Actor')void enqueue(()=>syncTherian(e.parent));
  });
  Hooks.on('deleteActiveEffect',effect=>{if(timer(effect)?.lycanthropy)sweep();});
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const button=html.querySelector('[data-lycan-stress]');
    if(!button||!game.user.isGM)return;
    button.addEventListener('click',async()=>{
      const original=message.getFlag(MODULE_ID,'castRequest');
      if(!original?.itemUuid)return;
      await ChatMessage.create({whisper:[game.user.id],content:'<p>Licantropia Lupina · conferindo pressão.</p>',
        flags:{[MODULE_ID]:{castRequest:{kind:'lycanthropy-stress',status:'pending',itemUuid:original.itemUuid,sceneId:original.sceneId,sourceId:original.sourceId,original:message.id}}}});
    });
  });
}

export async function rollLupineTracking(item){
  const key=fold(item.name);
  if(item.type!=='Habilidade'||!item.isOwner||!active(item.actor)||Number(item.system.nivel)<=0||
    !['seguir trilhas','usar os sentidos'].includes(key))return false;
  const bonus=get(item.actor).rule.wolfSenses??1;
  if(!bonus)return false;
  if(key==='usar os sentidos'){
    const add=await foundry.applications.api.DialogV2.confirm({window:{title:'Sentidos apurados'},
      content:'<p>O teste usa audição ou olfato?</p>',yes:{label:'Sim'},no:{label:'Não'},rejectClose:false});
    if(!add)return false;
  }
  const copy=item.clone({'system.nivel':Number(item.system.nivel)+bonus,'system.total':Number(item.system.total)+bonus},
    {keepId:true,parent:item.actor});
  await copy.rollHabilidade();
  return true;
}



