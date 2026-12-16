import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarMonthsSeconds,calendarNow} from './timers.mjs';
import {summonPosition} from './summoning.mjs';

const prefix='flags.'+MODULE_ID+'.';
const status=prefix+'castRequest.status';
const keyFlag='mysticPlaneKey',planeFlag='mysticPlane';
const day=86400,year=361*day,round=15;
const records={
  1:{dimensions:'10 × 10 × 10 cm',area:30,price:5,metal:'mp',months:1},
  2:{dimensions:'50 × 20 × 20 cm',area:60,price:2,metal:'mo',months:3},
  4:{dimensions:'2 × 2 × 1 m',area:20000,price:6,metal:'mo',months:6},
  6:{dimensions:'3 × 3 × 3 m',area:20000,price:10,metal:'mo',duration:year+day},
  8:{dimensions:'5 × 5 × 3 m',area:20000,price:20,metal:'mo',duration:year+day},
  10:{dimensions:'10 × 10 × 4 m',area:40000,price:50,metal:'mo',duration:13*year,stay:day}
};
export const planeDefaults=records;
function edited(c){
  return fxEnabled()&&typeof c.mysticPlaneAction==='object'?c.mysticPlaneAction:null;
}
function planeRule(s){
  const {dimensions,area,metal,toll:price,stay,recital,openingCost,mirrorReach,note}=s;
  const months=s.planeUnit==='months'?s.lifespan:0;
  const duration=s.lifespan*(s.planeUnit==='days'?day:1);
  return {dimensions,area,metal,price,stay,recital,openingCost,mirrorReach,note,months,duration};
}
const time=()=>calendarNow(game)??game.time.worldTime;
const fold=value=>String(value??'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
const info=item=>item?.getFlag(MODULE_ID,keyFlag);
const plane=effect=>effect?.getFlag(MODULE_ID,'spellTimer')?.mysticPlane;
const tell=(message,text)=>message.update({[status]:'done',content:'<p>'+esc(text)+'</p>'});
const selector=(actor,name,predicate)=>actor.items.filter(item=>predicate(item)&&(fold(item.name)===fold(name)||item.id===name||item.uuid===name));
const homeEffect=async ref=>ref?.effect&&await fromUuid(ref.effect);
const actorDocs=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));
const splitFields=value=>String(value??'').split('|').map(field=>field.trim());
const atClock=(world,seconds)=>({world:world+seconds,calendar:time()+seconds});
const reached=stamp=>game.time.worldTime>=stamp.world||time()>=stamp.calendar;
const readPlane=effect=>({effect,state:plane(effect),owner:effect?.parent});
const readyOpening=entry=>{
  const combat=entry.combatId&&game.combats.get(entry.combatId);
  return combat?.started?combat.round>=entry.combatRound:reached(entry.ready);
};

function cost(actor,rule,count=1){
  if(!rule.price)return {};
  const balance=Number(actor.system.dinheiro?.[rule.metal]),price=rule.price*count;
  if(!Number.isFinite(balance)||balance<price)throw Error('Faltam '+price+(rule.metal==='mp'?' moedas de prata.':' moedas de ouro.'));
  return {['system.dinheiro.'+rule.metal]:balance-price};
}

function keyItem(name,effect,tier){
  return {name:'Pérola · '+name,type:'Pertence',img:'icons/commodities/gems/pearl-rock-white.webp',
    flags:{[MODULE_ID]:{[keyFlag]:{effect,tier}}},
    system:{quant:1,descricao:'Chave de Plano Místico '+tier+'. Reabra a passagem diante de um espelho adequado.'}};
}

function itemData(item){
  const data=item.toObject();
  for(const field of ['_id','_stats','folder','ownership','sort'])delete data[field];
  return data;
}

function setPlane(effect,value){
  const timer=effect.getFlag(MODULE_ID,'spellTimer');
  return effect.update({[prefix+'spellTimer']:{...timer,mysticPlane:value}},{diff:false,recursive:false});
}

async function createPlane({item,c,source,record,message,karma,pay,applyMarker,sender}){
  if(!sender.isGM)throw Error('A mestragem confirma os componentes e prepara a cena do plano.');
  const actor=item.actor,tier=c.reviewedLevel,fx=edited(c),rule=fx?planeRule(fx.settings):records[tier];
  const [name,insideUuid]=splitFields(record?.subject);
  if(!name||!karma)throw Error('Informe o nome para o Plano Místico.');
  const scene=insideUuid&&await fromUuid(insideUuid);
  if((fx?insideUuid:tier>=6)&&(scene?.documentName!=='Scene'||scene.id===source.parent.id))
    throw Error('Informe uma cena interna distinta no formato Nome | UUID da cena.');
  const payment=cost(actor,rule);
  if(actor.items.some(row=>info(row)&&fold(row.name)===fold('Pérola · '+name)))throw Error('Já existe uma pérola com esse nome.');
  const state={id:message.id,name,tier,...(fx?{settings:rule}:{}),sceneId:scene?.id??null,openings:{},occupants:{},stored:[]};
  let marker,pearl;
  try{
    await applyMarker(actor,item,{reviewedLevel:tier,markerKey:message.id,effectName:'Plano Místico · '+name,
      effectNote:fx?rule.dimensions+' · espelho de '+rule.area+' cm² a até '+rule.mirrorReach+' m. '+rule.note:
        rule.dimensions+' · espelho de pelo menos '+rule.area+' cm².',
      duration:rule.months?calendarMonthsSeconds(rule.months):rule.duration,unit:'seconds',longDuration:!!fx||tier>=10,mysticPlane:state},source.object,message.id,message.whisper);
    marker=actor.effects.find(effect=>plane(effect)?.id===state.id);
    if(!marker)throw Error('O plano não foi gravado.');
    [pearl]=await actor.createEmbeddedDocuments('Item',[keyItem(name,marker.uuid,tier)]);
    await pay(actor,karma,payment);
  }catch(error){
    if(pearl)await pearl.delete();
    if(marker)await marker.delete();
    throw error;
  }
  await tell(message,name+' criado. A pérola está nos Pertences. Dimensões: '+rule.dimensions+'.');
}

function findKey(actor,name,tier){
  const keys=selector(actor,name,item=>info(item)?.tier===tier&&Number(item.system.quant)>0&&!item.system.inTransport);
  if(keys.length!==1)throw Error('Informe o nome exato ou o ID da pérola do nível escolhido que estiver carregando.');
  return keys[0];
}

async function returnTraveler(row){
  const inside=await fromUuid(row.inside),outside=await fromUuid(row.outside);
  if(!outside)throw Error('A porta de entrada foi removida. Recoloque o viajante pela cena interna antes de fechar.');
  if(inside&&!outside.actorLink){
    const delta=inside.toObject().delta;
    if(delta)await outside.update({delta});
  }
  await outside.update({hidden:row.hidden,[prefix+'-=mysticPlaneTravel']:null},{animate:false});
  if(inside)await inside.delete();
}

async function enterPlane(effect,state,source){
  const destination=game.scenes.get(state.sceneId);
  if(!destination||source.parent.id===destination.id||source.getFlag(MODULE_ID,'mysticPlaneTravel'))
    throw Error('A cena interna precisa estar disponível e o viajante deve partir de fora do plano.');
  const position=summonPosition(destination,{x:destination.width/2,y:destination.height/2},source.width,source.height);
  const data=source.toObject();
  delete data._id;
  const [inside]=await destination.createEmbeddedDocuments('Token',[{...data,x:Math.round(position.x),y:Math.round(position.y),
    elevation:0,hidden:false,flags:{...data.flags,[MODULE_ID]:{...data.flags?.[MODULE_ID],mysticPlaneTravel:effect.uuid}}}]);
  try{
    await source.update({hidden:true,[prefix+'mysticPlaneTravel']:effect.uuid});
    const stay=(state.settings??records[state.tier]).stay;
    const row={inside:inside.uuid,outside:source.uuid,hidden:data.hidden,
      ...(stay?{expires:atClock(game.time.worldTime,stay)}:{})};
    await setPlane(effect,{...state,occupants:{...state.occupants,[inside.id]:row}});
  }catch(error){
    await source.update({hidden:data.hidden,[prefix+'-=mysticPlaneTravel']:null});
    await inside.delete();
    throw error;
  }
  return destination.name;
}

async function closePlane(effect,state,persist=true){
  for(const row of Object.values(state.occupants))await returnTraveler(row);
  for(const entry of state.stored){
    const actor=await fromUuid(entry.holder)??effect.parent;
    if(!actor.items.some(item=>item.getFlag(MODULE_ID,'mysticPlaneReturn')===entry.id))
      await actor.createEmbeddedDocuments('Item',[{...entry.item,flags:{...entry.item.flags,
        [MODULE_ID]:{...entry.item.flags?.[MODULE_ID],mysticPlaneReturn:entry.id}}}]);
  }
  for(const actor of actorDocs().values()){
    const keys=actor.items.filter(item=>info(item)?.effect===effect.uuid);
    if(keys.length)await actor.deleteEmbeddedDocuments('Item',keys.map(item=>item.id));
  }
  if(persist)await setPlane(effect,{...state,closed:true,stored:[],occupants:{},openings:{}});
}

export async function resolveMysticPlane(ctx){
  const {item,c,source,scene,targetIds,record,sender,message,karma,pay}=ctx;
  const actor=item.actor,tier=c.reviewedLevel,fx=edited(c),action=fx?.action??c.mysticPlaneAction;
  if(action==='create')return createPlane(ctx);
  const [reference,value]=splitFields(record?.subject);
  const pearl=action==='exit'?null:findKey(actor,reference,tier);
  const travel=source.getFlag(MODULE_ID,'mysticPlaneTravel');
  if(!pearl&&!travel)throw Error('Use o token que está dentro do plano.');
  const effect=pearl?await homeEffect(info(pearl)):await fromUuid(travel);
  const {state,owner}=readPlane(effect);
  if(!state||state.tier!==tier||state.closed||effect.disabled||effect.getFlag(MODULE_ID,'spellTimer')?.expired)
    throw Error('A pérola não está vinculada a um plano místico ativo neste nível.');
  const rule=state.settings??records[tier],rounds=rule.recital??3;
  const entrance=source.parent.id+'-'+source.id,opening=state.openings[entrance];
  if(action==='duplicate'){
    const receiver=scene.tokens.get(targetIds[0])?.actor??actor;
    if(!sender.isGM||owner.uuid!==actor.uuid)throw Error('A mestragem registra cópias da chave durante o ritual de criação.');
    if(state.keysSealed&&!state.settings)throw Error('As cópias da chave são preparadas no ritual inicial.');
    const payment=cost(actor,rule);
    const [copy]=await receiver.createEmbeddedDocuments('Item',[keyItem(state.name,effect.uuid,tier)]);
    try{await actor.update(payment);}catch(error){await copy.delete();throw error;}
    return tell(message,'Cópia da pérola entregue a '+receiver.name+'.');
  }
  if(action==='start'){
    const area=state.settings?rule.area:Number(String(value??'').replace(',','.'));
    if(!Number.isFinite(area)||area<rule.area)throw Error('O espelho precisa medir pelo menos '+rule.area+' cm².');
    const combat=game.combats.find(row=>row.started&&row.scene?.id===scene.id&&row.combatants.some(entry=>entry.tokenId===source.id));
    await setPlane(effect,{...state,openings:{...state.openings,[entrance]:{ready:atClock(game.time.worldTime,rounds*round),open:false,area,
      ...(combat?{combatId:combat.id,combatRound:combat.round+rounds}:{})}},
      keysSealed:true});
    return tell(message,rounds?'Recitação iniciada. Conclua a abertura após '+rounds+' rodada(s).':'Já pode concluir a abertura.');
  }
  if(action==='open'){
    const charge=fx?fx.settings.openingCost:true;
    if(!opening||opening.open||!readyOpening(opening))throw Error('Inicie a recitação e aguarde '+rounds+' rodada(s) antes de abrir.');
    if(charge){
      if(karma?.spent!==tier)throw Error('Informe '+tier+' de Karma para abrir o plano.');
      await pay(actor,karma);
    }
    await setPlane(effect,{...state,openings:{...state.openings,[entrance]:{...opening,open:true}}});
    return tell(message,'Portal de '+state.name+' aberto por '+actor.name+'.');
  }
  if(action==='exit'){
    const row=state.occupants[source.id];
    if(!row||row.inside!==source.uuid)throw Error('Use o token que está dentro do plano.');
    await returnTraveler(row);
    const occupants={...state.occupants};
    delete occupants[source.id];
    await setPlane(effect,{...state,occupants});
    return tell(message,'O viajante voltou pela porta em que entrou.');
  }
  if(action==='break'){
    if(!sender.isGM||!Object.values(state.openings).some(entry=>entry.open))
      throw Error('Confirme com a mestragem que um espelho foi quebrado enquanto o portal estava aberto.');
    await closePlane(effect,state);
    await effect.delete();
    return tell(message,'A passagem se desfez. Viajantes e pertences retornaram.');
  }
  if(!opening?.open)throw Error('Abra a passagem a partir deste token primeiro.');
  if(action==='enter'){
    if(state.settings&&!state.sceneId)throw Error('Este plano foi criado sem cena interna. Registre a entrada na mesa.');
    if(!state.settings&&(tier<6||tier===6&&actor.uuid!==owner.uuid))throw Error('Este nível não permite a entrada deste viajante.');
    const sceneName=await enterPlane(effect,state,source);
    return tell(message,'Viajante na cena '+sceneName+'.');
  }
  if(action==='deposit'){
    const matches=selector(actor,value,row=>['Pertence','Defesa','Combate'].includes(row.type)&&!info(row)&&!row.system.inTransport);
    if(matches.length!==1)throw Error('Informe o nome ou ID único do objeto que cabe dentro do plano.');
    const object=matches[0],entry={id:message.id,holder:actor.uuid,item:itemData(object)};
    await setPlane(effect,{...state,stored:[...state.stored,entry]});
    try{await object.delete();}catch(error){await setPlane(effect,state);throw error;}
    return tell(message,object.name+' guardado em '+state.name+'.');
  }
  if(action==='retrieve'){
    const found=state.stored.filter(row=>row.id===value||fold(row.item.name)===fold(value));
    if(found.length!==1)throw Error('Informe o nome exato e único do objeto que deseja retirar.');
    const [entry]=found,[taken]=await actor.createEmbeddedDocuments('Item',[entry.item]);
    try{await setPlane(effect,{...state,stored:state.stored.filter(row=>row.id!==entry.id)});}catch(error){await taken.delete();throw error;}
    return tell(message,taken.name+' retirado de '+state.name+'.');
  }
  return tell(message,state.name+' · '+rule.dimensions+' · '+(state.stored.map(row=>row.item.name+' ('+row.id+')').join(', ')||'nenhum objeto guardado')+'.');
}

export function registerMysticPlanes(enqueue,isGM){
  const scan=()=>{if(isGM())void enqueue(async()=>{
    for(const actor of actorDocs().values()){
      for(const effect of actor.effects){
        const state=plane(effect);
        if(!state||state.closed)continue;
        const timer=effect.getFlag(MODULE_ID,'spellTimer');
        const stamp=timer.clock==='world'?game.time.worldTime:calendarNow(game);
        if(timer.expired||Number.isFinite(stamp)&&stamp>=timer.endsAt){
          await closePlane(effect,state);
          continue;
        }
        const due=Object.values(state.occupants).filter(row=>row.expires&&reached(row.expires));
        if(!due.length)continue;
        for(const row of due)await returnTraveler(row);
        const occupants=Object.fromEntries(Object.entries(state.occupants).filter(([,row])=>!due.includes(row)));
        await setPlane(effect,{...state,occupants});
      }
    }
  });};
  Hooks.on('updateWorldTime',scan);
  Hooks.on('updateActiveEffect',effect=>{if(plane(effect)&&effect.getFlag(MODULE_ID,'spellTimer').expired)scan();});
  Hooks.on('deleteActiveEffect',effect=>{const state=plane(effect);if(state&&!state.closed&&isGM())void enqueue(()=>closePlane(effect,state,false));});
}
