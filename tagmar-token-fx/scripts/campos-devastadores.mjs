import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {attackResult} from './cast-rules.mjs';
import {center} from './resistance-areas.mjs';
import {fieldExposureStamp} from './persistent-fields.mjs';
import {calendarNow} from './timers.mjs';

const namespace='weatherFields', status='flags.'+MODULE_ID+'.castRequest.status';
const fields=scene=>scene.getFlag(MODULE_ID,namespace)??[];
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const esc=value=>foundry.utils.escapeHTML(String(value));
const clock=field=>field.clock==='world'?game.time.worldTime:calendarNow(game);
const keyFor=uuid=>uuid?.replaceAll('.','_');
const ford=(actor,key)=>actor.system[key+(actor.type==='NPC'?'_npc':'')];
const running=field=>!field.canceled&&field.ready<=clock(field)&&clock(field)<field.endsAt;
const gmWhisper=()=>game.users.filter(user=>user.isGM).map(user=>user.id);
const effectKey=(field,kind)=>'destructive-field-'+field.id+'-'+kind;
const activity=(scene,field)=>fieldExposureStamp(scene,field.started);
const supported=new Set(['starfall','vermin','weeds']);
export const destructiveField=field=>supported.has(field?.kind);
export const destructiveRadius=field=>field?.kind==='starfall';
const active=effect=>{
  const state=timer(effect);
  return !effect.disabled&&!state?.expired&&(!Number.isFinite(state?.endsAt)||clock(state)<state.endsAt);
};

function inField(scene,field,token){
  const point=center(token),scale=scene.grid.size/scene.grid.distance;
  if(!point||!(scale>0))return false;
  const x=Math.abs(point.x-field.x)/scale,y=Math.abs(point.y-field.y)/scale;
  return field.kind==='weeds'?Math.max(x,y)<=field.radius+0.001:Math.hypot(x,y)<=field.radius+0.001;
}

const tokensIn=(scene,field)=>new Map(scene.tokens.filter(token=>token.actor&&
  ['NPC','Personagem'].includes(token.actor.type)&&!token.actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')&&
  inField(scene,field,token)).map(token=>[token.actor.uuid,token]));

function byActor(scene,field,uuid){
  return scene.tokens.find(token=>token.actor?.uuid===uuid&&inField(scene,field,token));
}

export function verminPenalty(item,target,scene){
  const range=Number.parseFloat(String(item.system.alcance??'').replace(',','.'));
  if(!scene||!target)return 0;
  if(!(range>2)&&!['AD','Arco','Besta','PmA','PpA','PpB','DD','DP'].includes(item.system.tipo))return 0;
  return fields(scene).some(field=>field.kind==='vermin'&&running(field)&&
    (byActor(scene,field,item.actor.uuid)||byActor(scene,field,target.uuid)))?7:0;
}

export function destructiveFieldNote(field){
  if(field.kind==='starfall')return '<button type=button data-destructive-action="attack">Lançar feixes nos alvos marcados</button>'+
    '<label>Novo raio em metros <input type=number min="'+(field.minRadius??25)+'" max="'+field.maxRadius+'" value="'+field.radius+'" data-destructive-radius></label>'+
    '<button type=button data-destructive-action="resize">Alterar raio nesta rodada</button>';
  if(field.kind==='vermin')return '<button type=button data-destructive-action="attack">Concentrar e atacar os alvos marcados</button>';
  if(field.kind==='weeds')return '<button type=button data-destructive-action="burn">Atear fogo</button>'+
    (field.cling?'<button type=button data-destructive-action="remove">Começar a retirar os esporos no alvo marcado</button>':'');
  return '';
}

export function registerDestructiveCards(){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const buttons=html.querySelectorAll('[data-destructive-action]');
    if(!buttons.length)return;
    for(const button of buttons)button.addEventListener('click',async()=>{
      const previous=message.getFlag(MODULE_ID,'castRequest'),item=previous&&await fromUuid(previous.itemUuid);
      if(!item?.isOwner||!canvas.scene||canvas.scene.id!==previous.sceneId)return;
      await ChatMessage.create({whisper:[...new Set([game.user.id,...gmWhisper()])],
        content:'<p>Resolvendo '+esc(item.name)+'.</p>',flags:{[MODULE_ID]:{castRequest:{
          kind:'destructive-field-action',status:'pending',sceneId:previous.sceneId,original:message.id,
          mode:button.dataset.destructiveAction,itemUuid:item.uuid,targets:[...game.user.targets].map(token=>token.id),
          radius:Number(html.querySelector('[data-destructive-radius]')?.value)
        }}}});
    });
  });
}

async function applyTargetMarker(token,item,field,kind,config,applyMarker,endsAt=field.endsAt){
  const actor=token.actor,whisper=token.hidden?gmWhisper():field.whisper;
  return applyMarker(actor,item,{...config,reviewedLevel:field.level,useKey:effectKey(field,kind)},
    token.object??{document:token,center:center(token)},field.id,whisper,{clock:field.clock,endsAt});
}

async function clearMarker(actor,field,kind){
  const effects=actor?.effects.filter(effect=>timer(effect)?.useKey===effectKey(field,kind))??[];
  if(effects.length)await actor.deleteEmbeddedDocuments('ActiveEffect',effects.map(effect=>effect.id));
}

async function saveField(scene,field){
  await scene.setFlag(MODULE_ID,namespace,fields(scene).map(entry=>entry.id===field.id?field:entry));
}

function selectedTargets(scene,field,sender,ids){
  if(!Array.isArray(ids)||!ids.length||ids.length>field.targets)throw Error('Marque de 1 a '+field.targets+' alvos.');
  const found=new Map();
  for(const id of ids){
    const target=scene.tokens.get(id),actor=target?.actor;
    if(!actor||!['NPC','Personagem'].includes(actor.type)||target.hidden&&!sender.isGM||
      !inField(scene,field,target)||found.has(actor.uuid))throw Error('Marque alvos distintos dentro da área.');
    found.set(actor.uuid,target);
  }
  return found.values();
}

async function attackField(scene,field,item,sender,request,applyMarker){
  const targets=[...selectedTargets(scene,field,sender,request.targets)],round=activity(scene,field);
  if(field.actionRound===round)throw Error('A ação desta rodada já foi usada.');
  field.actionRound=round;
  await saveField(scene,field);
  for(const token of targets){
    const actor=token.actor,whisper=token.hidden?gmWhisper():field.whisper;
    if(field.kind==='vermin'&&field.fleeing?.[token.id])continue;
    const size=Math.max(token.width,token.height)*scene.grid.distance;
    const rays=field.kind==='starfall'?Math.max(1,Math.min(30,Math.floor(size/(field.raySize??4)))):1;
    for(let i=0;i<rays;i++){
      const roll=await new Roll('1d20').evaluate();
      const result=attackResult(game.tagmar.tabela_resol,field.force,roll.total,field.damage);
      const hit=field.kind==='starfall'?(result.percent>=25||result.color==='cinza'?field.damage:0):result.damage;
      const oldEF=ford(actor,'ef')?.value,oldEH=ford(actor,'eh')?.value;
      await roll.toMessage({speaker:ChatMessage.getSpeaker({actor,token}),whisper,
        flavor:esc(field.name)+' · '+esc(token.name)+' · '+result.color+' · '+hit+' de dano'});
      if(hit)await actor._aplicarDano({valor:hit,isCura:false,curaTipo:null,isCritico:false},token.object??token);
      if(field.kind!=='vermin')continue;
      if(result.color==='cinza')await ChatMessage.create({whisper,content:'<p>Crítico de Enxame de Pragas. A mesa resolve o crítico e confere a RF se houver dano na EF.</p>'});
      if(oldEF>ford(actor,'ef')?.value||result.percent>=100&&oldEH>ford(actor,'eh')?.value){
        const rf=await actor._rollResistencia(field.force,'Física',{whisper});
        if(rf?.success===false)await applyTargetMarker(token,item,field,'disease',{
          effectName:'Enxame de Pragas · Doença a definir',effectCondition:'Até a cura',
          effectNote:'A mesa determina a doença, a incubação e o tratamento convencional.'
        },applyMarker);
      }
      if(oldEH>0&&ford(actor,'eh')?.value<=0){
        const rm=await spellResistance(actor,field.force,'Magía',{whisper});
        if(rm?.success===false){
          (field.fleeing??={})[token.id]=true;
          await saveField(scene,field);
          await applyTargetMarker(token,item,field,'flight',{effectName:'Enxame de Pragas · Fugir',
            effectNote:'Fuja da área. À saída, as ações voltam ao normal. Faça outra RM ao tentar retornar.'},applyMarker);
        }
      }
    }
  }
}

export async function destructiveFieldAction({item,sender,request,message,applyMarker}){
  const scene=game.scenes.get(request.sceneId);
  const field=scene&&structuredClone(fields(scene).find(entry=>entry.id===request.original));
  if(!field||!destructiveField(field)||!running(field)||item?.uuid!==field.itemUuid||!sender||
    !item.actor.testUserPermission(sender,'OWNER'))throw Error('Esse campo não está disponível.');
  if(request.mode==='attack'&&['starfall','vermin'].includes(field.kind)){
    if(field.kind==='vermin'&&(!scene.tokens.has(field.sourceId)||ford(item.actor,'ef')?.value<=0||
      item.actor.statuses.has('unconscious')))throw Error('O evocador precisa concentrar-se para mover o enxame.');
    await attackField(scene,field,item,sender,request,applyMarker);
  }else if(request.mode==='resize'&&field.kind==='starfall'){
    const radius=request.radius,round=activity(scene,field);
    if(!Number.isSafeInteger(radius)||radius<(field.minRadius??25)||radius>field.maxRadius||round===field.actionRound)
      throw Error('Informe um raio permitido. Alterar o raio usa a ação da rodada.');
    const region=scene.regions.get(field.regionId),scale=scene.grid.size/scene.grid.distance;
    if(!region)throw Error('A região de Chuva Estelar foi removida.');
    await region.update({shapes:[{type:'ellipse',x:field.x,y:field.y,radiusX:radius*scale,radiusY:radius*scale}]});
    field.actionRound=round;
    field.radius=radius;
    await saveField(scene,field);
  }else if(request.mode==='burn'&&field.kind==='weeds'&&sender.isGM&&!field.burnEnds){
    field.burnEnds=clock(field)+15*(field.burnTurns??2);
    field.endsAt=field.burnEnds;
    const marker=item.actor.effects.find(effect=>timer(effect)?.weatherOrigin?.id===field.id);
    if(marker)await marker.update({['flags.'+MODULE_ID+'.spellTimer.endsAt']:field.endsAt});
    await saveField(scene,field);
    await reconcileDestructiveField(scene,field,applyMarker);
    await saveField(scene,field);
  }else if(request.mode==='remove'&&field.cling&&request.targets?.length===1){
    const actor=scene.tokens.get(request.targets[0])?.actor,entry=actor&&field.clinging?.[keyFor(actor.uuid)];
    if(!entry||entry.removal)throw Error('Marque uma ficha com esporos aderidos, sem remoção em curso.');
    if(!sender.isGM&&!actor.testUserPermission(sender,'OWNER'))throw Error('A remoção exige controle da ficha atingida.');
    entry.removal=clock(field)+15*(field.removeTurns??2)*entry.rounds;
    await saveField(scene,field);
  }else throw Error('Ação indisponível para este campo.');
  await message.update({[status]:'done',content:'<p>'+esc(field.name)+' · ação resolvida.</p>'});
}

async function witchMalady(token,item,field,applyMarker){
  const actor=token.actor;
  if(actor.effects.some(effect=>active(effect)&&timer(effect)?.witchMalady))return;
  const start=clock(field)+86400,end=start+5*86400;
  await applyTargetMarker(token,item,field,'incubation',{effectName:'Mal do Bruxo · Incubação',
    witchMalady:{start,end,incubation:true,item:item.uuid},
    effectNote:'Sintomas após um dia. Durante cinco dias, −3 em testes e recuperação natural suspensa.'
  },applyMarker,end);
}

async function removeAbsorption(actor,damage){
  const balance=Number(actor.system.absorcao?.value);
  if(Number.isFinite(balance)&&balance>0)await actor.update({'system.absorcao.value':Math.max(0,balance-damage)});
}

async function reconcileWeeds(scene,field,item,applyMarker){
  const now=clock(field),round=activity(scene,field),targets=tokensIn(scene,field);
  const burning=Boolean(field.burnEnds&&now<field.burnEnds);
  const weeds=now<field.originalEnds&&!field.burnEnds;
  field.clinging??={};
  for(const uuid of field.inside.filter(id=>!targets.has(id)||!weeds)){
    const actor=await fromUuid(uuid);
    await clearMarker(actor,field,'terrain');
  }
  if(weeds)for(const [uuid,token] of targets){
    const actor=token.actor,id=token.id;
    if(!field.inside.includes(uuid)){
      await applyTargetMarker(token,item,field,'terrain',{
        effectName:'Erva daninha · Terreno difícil',combatModifier:-field.penalty,skillModifier:-field.penalty,
        weedsSense:field.senses??0,
        effectNote:'Em deslocamento a pé, custo adicional de VB +2. '+(field.senses?'Usar os Sentidos tem −'+field.senses+'.':'')
      },applyMarker,field.originalEnds);
      if(field.disease&&!Object.hasOwn(field.resistance,id)){
        const rf=await actor._rollResistencia(field.force,'Física',{whisper:token.hidden?gmWhisper():field.whisper});
        field.resistance[id]=rf?.success;
        if(rf?.success===false)await witchMalady(token,item,field,applyMarker);
      }
    }
    if(field.hits[id]===round)continue;
    field.hits[id]=round;
    if(field.armor)await removeAbsorption(actor,field.armor);
    if(field.cling){
      const entry=field.clinging[keyFor(uuid)]??={uuid,rounds:0};
      entry.rounds+=1;
      entry.removal=null;
    }else if(field.damage)await actor._aplicarDano({valor:field.damage,isCura:false,curaTipo:null,isCritico:false},token.object??token);
  }
  if(!field.burnEnds&&now<field.originalEnds)for(const [key,data] of Object.entries(field.clinging)){
    const {uuid}=data,actor=await fromUuid(uuid);
    if(!actor||data.removal&&data.removal<=now){
      await clearMarker(actor,field,'spores');
      delete field.clinging[key];
      continue;
    }
    if(!actor.effects.some(effect=>active(effect)&&timer(effect)?.useKey===effectKey(field,'spores'))){
      const token=scene.tokens.find(entry=>entry.actor?.uuid===uuid);
      if(token)await applyTargetMarker(token,item,field,'spores',{effectName:'Erva daninha · Esporos sanguessuga',
        effectNote:(field.damage??2)+' de dano por rodada até o fim da magia ou da retirada. Para retirar, gaste '+(field.removeTurns??2)+' rodada(s) por rodada de exposição.'},
        applyMarker,field.originalEnds);
    }
    const token=scene.tokens.find(entry=>entry.actor?.uuid===uuid);
    if(token&&data.hit!==round){
      data.hit=round;
      await actor._aplicarDano({valor:field.damage??2,isCura:false,curaTipo:null,isCritico:false},token.object??token);
    }
  }
  if(burning)for(const token of targets.values()){
    if(field.hits[token.id+':fire']===round)continue;
    field.hits[token.id+':fire']=round;
    // Fogo das ervas segue a aplicação normal de dano, inclusive EH.
    await token.actor._aplicarDano({valor:3,isCura:false,curaTipo:null,isCritico:false},token.object??token);
  }
  if(!weeds)for(const {uuid} of Object.values(field.clinging))await clearMarker(await fromUuid(uuid),field,'spores');
  field.inside=weeds?[...targets.keys()]:[];
}

export async function reconcileDestructiveField(scene,field,applyMarker){
  if(!running(field))return;
  const item=await fromUuid(field.itemUuid);
  if(!item)return;
  if(field.kind==='weeds')return reconcileWeeds(scene,field,item,applyMarker);
  if(field.kind!=='vermin')return;
  const previous=new Set(field.inside),inside=tokensIn(scene,field);
  for(const uuid of previous)if(!inside.has(uuid))await clearMarker(await fromUuid(uuid),field,'flight');
  for(const [uuid,token] of inside){
    if(previous.has(uuid)||!field.fleeing?.[token.id])continue;
    const rm=await spellResistance(token.actor,field.force,'Magía',{whisper:token.hidden?gmWhisper():field.whisper,token:token});
    if(rm?.success===true)delete field.fleeing[token.id];
    else await applyTargetMarker(token,item,field,'flight',{effectName:'Enxame de Pragas · Fugir',
      effectNote:'Falhou na RM ao voltar. Deixe a área do enxame.'
    },applyMarker);
  }
  field.inside=[...inside.keys()];
}

export async function clearDestructiveField(field){
  for(const uuid of new Set([...field.inside,...Object.values(field.clinging??{}).map(entry=>entry.uuid)])){
    const actor=await fromUuid(uuid);
    for(const kind of ['terrain','spores','flight'])await clearMarker(actor,field,kind);
  }
}

export function registerWitchMalady(enqueue,isGM,applyMarker){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      const actors=new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
        .filter(Boolean).map(actor=>[actor.uuid,actor]));
      for(const actor of actors.values())for(const effect of actor.effects){
        const state=timer(effect), disease=state?.witchMalady;
        if(!disease?.incubation||!active(effect)||clock(state)<disease.start)continue;
        const item=await fromUuid(disease.item);
        if(!item)continue;
        await applyMarker(actor,item,{effectName:'Mal do Bruxo · Sintomas',reviewedLevel:4,markerKey:'witch-malady',
          witchMalady:{...disease,incubation:false},combatModifier:-3,skillModifier:-3,resistanceModifier:-3,
          effectNote:'Recuperação natural de EF, EH e Karma suspensa durante os sintomas.'
        },{document:actor.token},effect.id,gmWhisper(),{clock:state.clock,endsAt:disease.end});
        await effect.delete();
      }
    });
  };
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('canvasReady',sweep);
  Hooks.on('renderActorSheet',(app,html)=>{
    const root=html instanceof HTMLElement?html:html?.[0];
    root?.addEventListener('click',event=>{
      if(!event.target.closest?.('.descansar')||!witchMaladySymptoms(app.actor??app.document))return;
      event.preventDefault();event.stopImmediatePropagation();
      ui.notifications.warn('Mal do Bruxo impede descanso e recuperação natural.');
    },true);
  });
}

export const witchMaladySymptoms=actor=>actor.effects.some(effect=>active(effect)&&timer(effect)?.witchMalady?.incubation===false);
export const weedSensePenalty=actor=>Math.max(0,...actor.effects.filter(active).map(effect=>timer(effect)?.weedsSense??0));

export async function rollWeedSense(item){
  if(item.type!=='Habilidade'||!item.isOwner||item.name.toLocaleLowerCase('pt-BR')!=='usar os sentidos'||
    !weedSensePenalty(item.actor)||Number(item.system.nivel)<=0)return false;
  const extra=weedSensePenalty(item.actor)-1;
  const proxy=item.clone({'system.total':Number(item.system.total)-extra},{keepId:true,parent:item.actor});
  if(typeof proxy.rollHabilidade!=='function')return false;
  await proxy.rollHabilidade();
  return true;
}


