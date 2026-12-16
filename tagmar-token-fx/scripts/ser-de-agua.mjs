import {MODULE_ID,edgeDistance} from './core.mjs';
import {payFxKarma} from './karma-sphere.mjs';
import {beginSummon,dismissSummon,resolveCreatureModel,summonPosition,summonState} from './summoning.mjs';

const physicalEnergy=actor=>actor.type==='NPC'?'ef_npc':'ef';
const order='Proteger o evocador.';

function waterForm(item,{level,ef,defense,height,weight,damage,vb=10,category='L',reach=3,piercing=25},force) {
  const name='Ser de Água '+level,img=item.img;
  const armor={name:'Forma aquática',type:'Defesa',img,system:{defesa_base:{tipo:category,valor:defense}}};
  const items=[armor];
  if(damage){
    const values=Object.fromEntries(damage.map((value,index)=>['d'+(100-index*25),value]));
    items.push({name:'Punhos de água',type:'Combate',img,system:{tipo:'',nivel:force,dano:values,dano_base:values}});
  }
  const system={estagio:level,atributos:{INT:0,AGI:0},ef_npc:{value:ef,max:ef},vb,peso:weight,altura:height,
    d_ativa:{categoria:category,valor:defense},d_passiva:{categoria:category,valor:defense},
    descricao:'Obedece ao evocador, pode carregar '+weight+' kg.'+(reach?' Pode se esticar até '+reach+' vezes a própria altura.':'')+' Passa por frestas na velocidade da água comum.'+(piercing?' A mesa aplica −'+piercing+'% de dano por perfuração.':'')};
  const prototype={width:1,height:1,texture:{src:img}};
  return {uuid:item.uuid,name,img,prototypeToken:{toObject:()=>prototype},
    toObject:()=>({name,type:'NPC',img,system,items})};
}

export async function createWaterCreature(item,c,request,message,sender,scene,source,scale,cost) {
  const actor=item.actor,rule=c.waterCreature;
  if(!cost)throw Error('Informe o Karma de Ser de Água.');
  const cap=rule.cap??1;
  if(cap&&game.actors.filter(a=>{
    const state=summonState(a);
    return state?.waterCreature&&state.casterUuid===actor.uuid;
  }).length>=cap)throw Error('Limite de seres ativos atingido: '+cap+'.');
  const center=source.object?.center,range=rule.range??20;
  if(range&&(!center||(range===1?edgeDistance(scene,source,request.origin,{point:true}):
    Math.hypot(request.origin.x-center.x,request.origin.y-center.y)/scale)>range+0.001))
    throw Error('Posicione o Ser de Água a até '+range+' m do evocador.');
  summonPosition(scene,request.origin,1,1);
  const key=physicalEnergy(actor),ef=Number(actor.system[key]?.value);
  if(rule.donation&&(!Number.isFinite(ef)||ef<rule.donation))throw Error('O evocador precisa doar '+rule.donation+' EF do próprio corpo.');
  const form=rule.model?await resolveCreatureModel(rule.model,sender):waterForm(item,rule,rule.byForce===false?rule.column:cost.force);
  const flag='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[flag]:'running'});
  try{
    const created=await beginSummon(item,c,request,message,sender,{generatedForm:form});
    try{
      await payFxKarma(actor,cost,rule.donation?{['system.'+key+'.value']:ef-rule.donation}:{});
    }catch(error){
      await dismissSummon(created.actor,'pagamento interrompido',message.whisper);
      throw error;
    }
    await message.update({[flag]:'done',content:'<p><strong>'+foundry.utils.escapeHTML(form.name)+'</strong> criado. Karma gasto: '+cost.spent+'. Doação: '+rule.donation+' EF.</p>'});
  }catch(error){
    await message.update({[flag]:'interrupted',content:'<p>Criação interrompida. Confira a cena, a EF e o Karma antes de tentar novamente.</p>'});
    throw error;
  }
}

export async function checkWaterLink(actor,state) {
  const scene=game.scenes.get(state.sceneId),source=scene?.tokens.get(state.sourceId),token=scene?.tokens.get(state.tokenId);
  if(!source?.actor)return 'vínculo com o sacerdote encerrado';
  const casterEF=Number(source.actor.system[physicalEnergy(source.actor)]?.value);
  // A ficha aplica o mesmo estado de derrota a qualquer EF negativa. Esta magia usa EF < 0 para a proteção.
  if(state.waterEndsOnDeath!==false&&casterEF>=0&&source.actor.statuses?.has('dead'))return 'morte do evocador';
  if((token?.actor??actor).statuses?.has('dead'))return 'criatura destruída';
  if(!token)return null;
  const scale=scene.grid.size/scene.grid.distance;
  const center=doc=>[doc.x+doc.width*scene.grid.size/2,doc.y+doc.height*scene.grid.size/2];
  const [sx,sy]=center(source),[tx,ty]=center(token);
  const limit=state.waterLimit??20;
  if(limit&&scale>0&&(limit===1?edgeDistance(scene,source,token,{elevation:true}):
    Math.hypot(sx-tx,sy-ty,(source.elevation-token.elevation)*scale)/scale)>limit+0.001)
    return 'vínculo rompido por distância superior a '+limit+' m';
  if(state.waterProtect!==false&&casterEF<0&&state.order!==order){
    await actor.update({['flags.'+MODULE_ID+'.summon.order']:order});
    await ChatMessage.create({speaker:ChatMessage.getSpeaker({token:source}),content:'<p>O Ser de Água interrompe a tarefa atual para proteger o evocador.</p>'});
  }
  return null;
}
