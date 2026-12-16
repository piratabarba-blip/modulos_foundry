import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {center} from './resistance-areas.mjs';
import {beginSummon,dismissSummon,summonPosition,summonState} from './summoning.mjs';

const setting='flyingCloud';
const status='flags.'+MODULE_ID+'.castRequest.status';
const esc=value=>foundry.utils.escapeHTML(String(value));
const normalize=value=>String(value).trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const clouds=()=>game.actors.filter(actor=>summonState(actor)?.cloud&&actor.getFlag(MODULE_ID,setting));
const pointDistance=(scene,a,b)=>Math.hypot(a.x-b.x,a.y-b.y)*scene.grid.distance/scene.grid.size;
const result=(message,content)=>message.update({[status]:'done',content:'<p>'+esc(content)+'</p>'});

function roundOf(scene){
  const combat=game.combats.find(doc=>doc.scene?.id===scene.id&&doc.started);
  return combat?{track:combat.id,number:combat.round}:{track:'world',number:Math.floor(game.time.worldTime/15)};
}

export function cloudCapacity(rule,cargo){
  const total=cargo.reduce((sum,entry)=>sum+entry.kg,0);
  const people=cargo.filter(entry=>entry.tokenId).length;
  const overloaded=people>rule.people||total>rule.kg;
  return {total,people,overloaded,speed:rule.speed*(overloaded?(rule.heavy??0.5):total<=rule.kg*(rule.light??50)/100?(rule.factor??2):1)};
}

function prepareCargo(scene,cloud,request,sender,subject){
  const docs=[...new Set(request.cloudTargets??[])].map(id=>scene.tokens.get(id));
  if(docs.length>30)throw Error('Marque até 30 passageiros.');
  const passengers=docs.map(token=>{
    const actor=token?.actor;
    if(!actor||token.id===cloud.id||summonState(token)?.cloud||token.hidden&&!sender.isGM||!sender.isGM&&!actor.testUserPermission(sender,'OWNER'))
      throw Error('Marque passageiros sob seu controle ou peça à mestragem para embarcá-los.');
    if(pointDistance(scene,center(token),center(cloud))>scene.grid.distance+0.001)
      throw Error('Aproxime '+token.name+' da nuvem antes de embarcar.');
    const weight=Number(actor.system.peso),equipment=Number(actor.system.carga?.value??0);
    if(!(weight>0)||!Number.isFinite(equipment)||equipment<0)throw Error('Preencha o peso e a carga na ficha de '+token.name+'.');
    return {tokenId:token.id,name:token.name,kg:weight+equipment};
  });
  const items=subject?.split(';').map(field=>field.trim()).filter(Boolean).map(field=>{
    const [name,mass,extra]=field.split('=').map(part=>part.trim());
    const kg=Number(mass?.replace(',','.'));
    if(!name||extra||!Number.isFinite(kg)||!(kg>0))throw Error('Use nome=peso em kg para cada objeto, separado por ponto e vírgula.');
    return {name,kg};
  })??[];
  return [...passengers,...items];
}

export async function resolveFlyingCloud({item,c,record,scene,source,sender,request,message,karma,pay}){
  const [name,items,extra]=record.subject.split('|').map(field=>field.trim());
  const rule=c.flyingCloud;
  if(!name||name.length>60||extra)throw Error('Informe o nome da nuvem e, para embarcar carga, os objetos após |.');
  const active=clouds().find(actor=>{
    const summon=summonState(actor),state=actor.getFlag(MODULE_ID,setting);
    return summon.casterUuid===item.actor.uuid&&normalize(state.name)===normalize(name);
  });
  if(rule.mode==='create'){
    if(active||!karma)throw Error(active?'Já existe uma nuvem com esse nome.':'Informe o Karma da evocação.');
    const range=rule.range??30;
    if(rule.limited!==false&&pointDistance(scene,center(source),request.origin)>range+0.00001)throw Error('Posicione a nuvem a até '+range+' m.');
    const proto={width:1,height:1,texture:{src:item.img},displayName:CONST.TOKEN_DISPLAY_MODES.HOVER};
    const model={uuid:item.uuid,name,prototypeToken:{toObject:()=>proto},
      toObject:()=>({name,img:item.img,type:'NPC',prototypeToken:proto})};
    await message.update({[status]:'running'});
    const summon=await beginSummon(item,{...c,cloud:true},request,message,sender,{generatedForm:model,generatedKind:'cloud'});
    try{
      await summon.actor.setFlag(MODULE_ID,setting,{name,rule,cargo:[],loadRound:null,movement:null});
      await pay(item.actor,karma);
    }catch(error){
      await dismissSummon(summon.actor,'não foi possível concluir a evocação',message.whisper);
      throw error;
    }
    await result(message,name+' foi criada por '+c.duration+(c.unit==='seconds'?' s':' h')+'. Limites: '+rule.people+' pessoas ou '+rule.kg+' kg.');
    return;
  }
  const summon=summonState(active),token=scene.tokens.get(summon?.tokenId);
  if(summon?.sceneId!==scene.id||summon?.summonTier!==c.reviewedLevel||!token?.object)
    throw Error('Escolha uma nuvem ativa deste nível nesta cena.');
  const state=active.getFlag(MODULE_ID,setting),round=roundOf(scene);
  if(rule.mode==='load'){
    const cargo=prepareCargo(scene,token,request,sender,items);
    const otherPassengers=new Set(clouds().filter(other=>other.id!==active.id&&summonState(other).sceneId===scene.id).flatMap(other=>other.getFlag(MODULE_ID,setting).cargo.map(entry=>entry.tokenId)));
    if(cargo.some(entry=>entry.tokenId&&otherPassengers.has(entry.tokenId)))throw Error('Desembarque os passageiros da outra nuvem primeiro.');
    const load=cloudCapacity(state.rule,cargo);
    const previous=cloudCapacity(state.rule,state.cargo);
    const loadRound=load.overloaded?(previous.overloaded&&state.loadRound?state.loadRound:round):null;
    await active.setFlag(MODULE_ID,setting,{...state,cargo,loadRound,lastEjection:loadRound&&previous.overloaded?state.lastEjection:null});
    await result(message,name+' leva '+load.people+' passageiro(s) e '+load.total+' kg no total. Velocidade: '+load.speed+' m por rodada.');
    return;
  }
  const load=cloudCapacity(state.rule,state.cargo),position=summonPosition(scene,request.origin,token.width,token.height);
  const dx=position.x-token._source.x,dy=position.y-token._source.y;
  const distance=Math.hypot(dx,dy)*scene.grid.distance/scene.grid.size;
  const already=state.movement?.track===round.track&&state.movement.number===round.number?state.movement.distance:0;
  if(already+distance>load.speed+0.001)throw Error('A nuvem tem '+Math.max(0,load.speed-already).toFixed(1)+' m disponíveis nesta rodada.');
  const updates=[{_id:token.id,...position}];
  for(const entry of state.cargo.filter(row=>row.tokenId)){
    const passenger=scene.tokens.get(entry.tokenId);
    if(!passenger)continue;
    const current=center(passenger);
    const destination=summonPosition(scene,{x:current.x+dx,y:current.y+dy},passenger.width,passenger.height);
    updates.push({_id:passenger.id,...destination});
  }
  await scene.updateEmbeddedDocuments('Token',updates,{animate:false,tagmarFlyingCloud:true});
  await active.setFlag(MODULE_ID,setting,{...state,movement:{...round,distance:already+distance}});
  await result(message,name+' avançou '+distance.toFixed(1)+' m com sua carga.');
}

// Atualiza só as penalidades criadas por este efeito, inclusive ao sair do raio.
function registerWings(enqueue,activeGM){
  if(!fxEnabled())return;
  const wing=e=>e.getFlag(MODULE_ID,'spellTimer')?.wingFx;
  const tag=e=>e.getFlag(MODULE_ID,'wingPenalty');
  async function reconcile(scene,deleted){
    if(!activeGM()||!scene)return;
    const actors=new Map(),wanted=new Map();
    if(deleted)actors.set(deleted.uuid,deleted);
    for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
    for(const src of scene.tokens){
      if(!src.actor)continue;
      for(const effect of src.actor.effects){
        const aura=wing(effect);
        if(!aura||effect.disabled||aura.source!==src.uuid||aura.apply==='manual'||!aura.penalty)continue;
        for(const token of scene.tokens){
          if(!token.actor||src.actor.uuid===token.actor.uuid||src._source.level!==token._source.level)continue;
          if(aura.apply==='opposing'&&!(src.disposition*token.disposition<0))continue;
          if(pointDistance(scene,center(src),center(token))>aura.radius+0.00001)continue;
          const entries=wanted.get(token.actor.uuid)??new Map();
          entries.set(effect.uuid,{value:-aura.penalty,name:effect.name});
          wanted.set(token.actor.uuid,entries);
        }
      }
    }
    for(const [uuid,actor] of actors){
      const pending=wanted.get(uuid)??new Map();
      const obsolete=[];
      for(const e of actor.effects){
        const key=tag(e);
        if(key?.scene!==scene.id)continue;
        if(pending.get(key.origin)?.value===key.value)pending.delete(key.origin);
        else obsolete.push(e.id);
      }
      if(obsolete.length)await actor.deleteEmbeddedDocuments('ActiveEffect',obsolete);
      if(pending.size)await actor.createEmbeddedDocuments('ActiveEffect',[...pending].map(([origin,{value,name}])=>({
        name:name+' · Aura',changes:[{key:'system.tagmarFxCombatAdjustment',mode:2,value:String(value),priority:20}],
        flags:{[MODULE_ID]:{wingPenalty:{scene:scene.id,origin,value}}}
      })));
    }
  }
  const update=(scene,actor)=>{
    if(activeGM()&&scene)enqueue(()=>reconcile(scene,actor));
  };
  for(const event of ['createActiveEffect','updateActiveEffect','deleteActiveEffect'])Hooks.on(event,e=>{
    const data=wing(e);
    if(data?.source)update(game.scenes.get(data.source.split('.')[1]));
  });
  const moved=(token,deleted=false)=>{
    const scene=token.parent;
    const relevant=doc=>doc?.actor?.effects.some(e=>wing(e)||tag(e));
    if(relevant(token)||scene?.tokens.some(relevant))update(scene,deleted?token.actor:null);
  };
  Hooks.on('createToken',t=>moved(t));
  Hooks.on('deleteToken',t=>moved(t,true));
  Hooks.on('updateToken',(t,d)=>{if(['x','y','level','width','height','disposition'].some(k=>k in d))moved(t)});
  Hooks.on('canvasReady',()=>update(canvas.scene));
}

export function registerFlyingClouds(enqueue,activeGM){
  registerWings(enqueue,activeGM);
  function check(){
    if(!activeGM())return;
    void enqueue(async()=>{
      for(const actor of clouds()){
        const summon=summonState(actor),scene=game.scenes.get(summon.sceneId);
        if(!scene)continue;
        const state=actor.getFlag(MODULE_ID,setting);
        const cloud=scene.tokens.get(summon.tokenId);
        if(!cloud)continue;
        const cargo=state.cargo.filter(entry=>!entry.tokenId||scene.tokens.has(entry.tokenId));
        const round=roundOf(scene),overloaded=cloudCapacity(state.rule,cargo).overloaded;
        if(!overloaded){
          if(state.loadRound||cargo.length!==state.cargo.length)await actor.setFlag(MODULE_ID,setting,{...state,cargo,loadRound:null});
          continue;
        }
        if(state.loadRound?.track!==round.track||state.loadRound.number>round.number){
          await actor.setFlag(MODULE_ID,setting,{...state,cargo,loadRound:round,lastEjection:null});continue;
        }
        const recent=state.lastEjection?.track===round.track?state.lastEjection.number:state.loadRound.number+(state.rule.delay??4)-1;
        const ejected=[];
        for(let step=recent+1;step<=round.number&&cloudCapacity(state.rule,cargo).overloaded;step++){
          const heaviest=cargo.reduce((a,b)=>a.kg>=b.kg?a:b);
          cargo.splice(cargo.indexOf(heaviest),1);ejected.push(heaviest.name);
        }
        if(!ejected.length)continue;
        await actor.setFlag(MODULE_ID,setting,{...state,cargo,loadRound:cloudCapacity(state.rule,cargo).overloaded?state.loadRound:null,lastEjection:round});
        await ChatMessage.create({content:'<p>'+esc(state.name)+' soltou '+esc(ejected.join(', '))+'. Confira a altura e a queda.</p>'});
      }
    });
  }
  Hooks.on('updateWorldTime',check);
  Hooks.on('updateCombat',(_combat,changes)=>{if('round' in changes)check();});
  Hooks.on('preUpdateToken',(token,changes,options)=>{
    if(summonState(token)?.cloud&&!options.tagmarFlyingCloud&&('x' in changes||'y' in changes)){
      ui.notifications.warn('Use Mover nuvem na magia para respeitar a velocidade e levar os passageiros.');
      return false;
    }
  });
}

