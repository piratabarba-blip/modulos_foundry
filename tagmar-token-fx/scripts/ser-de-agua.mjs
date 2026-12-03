import {MODULE_ID} from './core.mjs';
import {payFxKarma} from './karma-sphere.mjs';
import {beginSummon,summonPosition,summonState} from './summoning.mjs';

const physicalEnergy=actor=>actor.type==='NPC'?'ef_npc':'ef';
const order='Proteger o sacerdote.';

function waterForm(item,{level,ef,defense,height,weight,damage},force) {
  const name='Ser de Água '+level,img=item.img;
  const armor={name:'Forma aquática',type:'Defesa',img,system:{defesa_base:{tipo:'L',valor:defense}}};
  const items=[armor];
  if(damage){
    const values=Object.fromEntries(damage.map((value,index)=>['d'+(100-index*25),value]));
    items.push({name:'Punhos de água',type:'Combate',img,system:{tipo:'',nivel:force,dano:values,dano_base:values}});
  }
  const system={estagio:level,atributos:{INT:0,AGI:0},ef_npc:{value:ef,max:ef},vb:10,peso:weight,altura:height,
    d_ativa:{categoria:'L',valor:defense},d_passiva:{categoria:'L',valor:defense},
    descricao:'Obedece ao evocador, pode carregar '+weight+' kg e pode se esticar até três vezes a própria altura. Passa por frestas na velocidade da água comum. Não consegue manipular fechaduras, chaves nem alavancas. Armas perfurantes causam −25% de dano.'};
  const prototype={width:1,height:1,texture:{src:img}};
  return {uuid:item.uuid,name,img,prototypeToken:{toObject:()=>prototype},
    toObject:()=>({name,type:'NPC',img,system,items})};
}

export async function createWaterCreature(item,c,request,message,sender,scene,source,scale,cost) {
  const actor=item.actor,rule=c.waterCreature;
  if(!cost)throw Error('Informe o Karma de Ser de Água.');
  if(game.actors.some(a=>{
    const state=summonState(a);
    return state?.waterCreature&&state.casterUuid===actor.uuid;
  }))throw Error('Já há um Ser de Água ativo para este sacerdote.');
  const center=source.object?.center;
  if(!center||Math.hypot(request.origin.x-center.x,request.origin.y-center.y)>20*scale+0.001)
    throw Error('Posicione o Ser de Água a até 20 metros do sacerdote.');
  summonPosition(scene,request.origin,1,1);
  const key=physicalEnergy(actor),ef=Number(actor.system[key]?.value);
  if(!Number.isFinite(ef)||ef<rule.donation)throw Error('O sacerdote precisa doar EF do próprio corpo.');
  const form=waterForm(item,rule,cost.force);
  const flag='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[flag]:'running'});
  try{
    await payFxKarma(actor,cost,{['system.'+key+'.value']:ef-rule.donation});
    await beginSummon(item,c,request,message,sender,{generatedForm:form});
    await message.update({[flag]:'done',content:'<p><strong>'+form.name+'</strong> criado. Karma gasto: '+cost.spent+'. Doação: '+rule.donation+' EF.</p>'});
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
  if(casterEF>=0&&source.actor.statuses?.has('dead'))return 'morte do sacerdote';
  if((token?.actor??actor).statuses?.has('dead'))return 'criatura destruída';
  if(!token)return null;
  const scale=scene.grid.size/scene.grid.distance;
  const center=doc=>[doc.x+doc.width*scene.grid.size/2,doc.y+doc.height*scene.grid.size/2];
  const [sx,sy]=center(source),[tx,ty]=center(token);
  if(scale>0&&Math.hypot(sx-tx,sy-ty,(source.elevation-token.elevation)*scale)>20*scale+0.001)
    return 'vínculo rompido por distância superior a 20 m';
  if(casterEF<0&&state.order!==order){
    await actor.update({['flags.'+MODULE_ID+'.summon.order']:order});
    await ChatMessage.create({content:'<p>O Ser de Água interrompe a tarefa atual para proteger o sacerdote.</p>'});
  }
  return null;
}
