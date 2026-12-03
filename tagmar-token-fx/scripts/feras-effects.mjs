import {MODULE_ID} from './core.mjs';
import {beginSummon,summonPosition,summonState} from './summoning.mjs';
import {payFxKarma} from './karma-sphere.mjs';

const escape=value=>foundry.utils.escapeHTML(String(value));
const kindName=kind=>kind==='light'?'Fera de Luz':'Fera de Trevas';
const mind=new Set(['alucinação','domínio mental','iludir','medo','ordens','pesadelo','possessão','sono','sugestão']);

export function beastForm(item,profile,level){
  const {kind,ef,eh,height,weight,defense,defenseValue,rm,vb,columns,damage,light,flight}=profile;
  const name=kindName(kind)+' '+level,img=item.img;
  const items=[{name:'Defesa da fera',type:'Defesa',system:{defesa_base:{tipo:defense,valor:defenseValue}}}];
  if(columns){
    const values=Object.fromEntries(Array.from({length:12},(_,i)=>[(i+1)*25,Math.ceil((i+1)*damage/4)]).map(([p,value])=>['d'+p,value]));
    items.push({name:'Garras da fera',type:'Combate',img,system:{tipo:'CL',nivel:columns[0],
      def_l:0,def_m:columns[1]-columns[0],def_p:columns[2]-columns[0],dano:values,dano_base:values},
      flags:{tagmarSync:{magical:true}}});
  }
  const system={estagio:Number(level),atributos:{INT:0,AGI:0},ef_npc:{value:ef,max:ef},
    eh_npc:{value:eh,max:eh},vb,peso:weight,altura:height,...(rm===null?{}:{rm}),
    d_ativa:{categoria:defense,valor:defenseValue},d_passiva:{categoria:defense,valor:defenseValue},
    descricao:'Fera conjurada. Imune a ataques mentais e ilusórios.'+(flight?' Voa a '+flight+' m de altura.':'')};
  const prototype={width:1,height:1,texture:{src:img},
    ...(light?{light:{bright:light,dim:light,color:'#ffe6a0',alpha:0.35}}:{})};
  return {uuid:item.uuid,name,img,prototypeToken:{toObject:()=>prototype},
    toObject:()=>({name,type:'NPC',img,system,items})};
}

export async function castBeast({item,c,request,message,sender,scene,source,scale,karma}){
  if(!karma)throw Error('Informe o Karma de '+item.name+'.');
  if(Math.hypot(request.origin.x-source.object.center.x,request.origin.y-source.object.center.y)>5*scale+0.001)
    throw Error('Posicione a criatura a até 5 metros.');
  const form=beastForm(item,c.summonedBeast,c.reviewedLevel);
  summonPosition(scene,request.origin,1,1);
  const flag='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[flag]:'running'});
  const result=await beginSummon(item,c,request,message,sender,{generatedForm:form,generatedKind:'beast'});
  try{
    await payFxKarma(item.actor,karma);
  }catch(error){
    await message.update({[flag]:'interrupted',content:'<p>Criatura gerada. Confira o pagamento antes de usar novamente.</p>'});
    throw error;
  }
  await message.update({[flag]:'done',content:'<p>'+escape(form.name)+' apareceu na cena. Karma gasto: '+karma.spent+'.</p>'});
  return result;
}

export function beastOutsideLeash(actor,token){
  const state=summonState(token?.document??token)??summonState(actor);
  if(!state?.beastLeash)return false;
  const scene=game.scenes.get(state.sceneId);
  const self=token?.document??token??scene?.tokens.get(state.tokenId),source=scene?.tokens.get(state.sourceId);
  if(!scene||!self||!source?.actor)return true;
  const scale=scene.grid.size/scene.grid.distance;
  const center=doc=>[doc.x+doc.width*scene.grid.size/2,doc.y+doc.height*scene.grid.size/2];
  const [sx,sy]=center(self),[tx,ty]=center(source);
  return Math.hypot(sx-tx,sy-ty,((self.elevation??0)-(source.elevation??0))*scale)>state.beastLeash*scale+0.001;
}

export function beastWard(actor,item,c){
  if(!summonState(actor)?.beastLeash||item.type!=='Magia'||c.nonmagicalPower)return false;
  return Boolean(c.illusion||c.illusionLimit||c.illusionAddon||mind.has(item.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR')));
}

export function registerBeastMovement(){
  Hooks.on('preUpdateToken',(token,changes,_options,userId)=>{
    if(game.users.get(userId)?.isGM||!['x','y','elevation'].some(key=>Object.hasOwn(changes,key)))return;
    if(beastOutsideLeash(token.actor,token)){
      ui.notifications.warn('A fera está inanimada fora do alcance do evocador.');
      return false;
    }
  });
}
