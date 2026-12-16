import {MODULE_ID} from './core.mjs';
import {summonPosition} from './summoning.mjs';

const state=actor=>actor?.getFlag(MODULE_ID,'flyingServant');
const controls=(actor,caster)=>{
  const mark=state(actor);
  return mark?.caster===caster.uuid&&mark.active===true&&Number(actor.system.ef_npc?.value)>0;
};

export function prepareFlyingServant({item,config,source,scene,request,record,targetIds}){
  if(config.flyingServant==='create'){
    const position=summonPosition(scene,request.origin,1,1);
    return {position,name:record.subject};
  }
  const targeted=scene.tokens.get(targetIds[0]);
  const fromOwner=['defense','return'].includes(config.flyingServant);
  const servant=fromOwner?game.actors.find(actor=>controls(actor,item.actor)):targeted?.actor;
  if(!controls(servant,item.actor))throw Error('É preciso um Servo Voador ativo criado por este evocador.');
  if(config.flyingServant==='defense')return {actor:item.actor,target:source.object};
  return {actor:servant,target:fromOwner?null:targeted.object};
}

export async function applyFlyingServant(plan,{item,config,source,scene,message,sender,applyMarker}){
  if(config.flyingServant!=='create'){
    await applyMarker(plan.actor,item,config,plan.target,message.id,message.whisper);
    return `${config.effectName} registrado na ficha de ${plan.actor.name}.`;
  }
  const name='Servo Voador · '+plan.name;
  const caster=item.actor;
  const ef=config.servantEF??10,defense=config.servantDefense??7,speed=config.servantSpeed??30;
  const previous=game.actors.filter(actor=>state(actor)?.caster===caster.uuid&&state(actor).active);
  const mark={caster:caster.uuid,active:true,source:item.uuid,id:message.id};
  const ownership={default:0,[sender.id]:3};
  for(const user of game.users)if(!user.isGM&&caster.testUserPermission(user,'OWNER'))ownership[user.id]=3;
  const image=item.img||'icons/svg/wing.svg';
  const actor=await Actor.create({name,type:'NPC',img:image,ownership,
    system:{estagio:0,ef_npc:{value:ef,max:ef},eh_npc:{value:0,max:0},vb:speed,v_base:speed,
      d_ativa:{valor:defense,categoria:'L'},defesa:{valor:defense,categoria:'L'}},
    flags:{[MODULE_ID]:{flyingServant:mark}},prototypeToken:{name,actorLink:true,disposition:source.disposition,texture:{src:image}}});
  const tokens=[];
  try{
    const data=(await actor.getTokenDocument({...plan.position,actorLink:true,hidden:false,flags:{[MODULE_ID]:{flyingServant:message.id}}},{parent:scene})).toObject();
    delete data._id;
    tokens.push(...await scene.createEmbeddedDocuments('Token',[data]));
    if(tokens.length!==1)throw Error('O token do Servo Voador não foi criado.');
  }catch(error){
    if(!scene.tokens.some(doc=>doc.actorId===actor.id))await actor.delete();
    throw error;
  }
  for(const old of previous){
    const oldState=state(old);
    await old.setFlag(MODULE_ID,'flyingServant',{...oldState,active:false,replacedBy:actor.uuid});
    for(const map of game.scenes){
      const ids=map.tokens.filter(token=>token.actorId===old.id&&token.getFlag(MODULE_ID,'flyingServant')===oldState.id).map(token=>token.id);
      if(ids.length)await map.deleteEmbeddedDocuments('Token',ids);
    }
  }
  return `${name} criado com EF ${ef}, Defesa L${defense} e VB aérea ${speed}.`;
}
