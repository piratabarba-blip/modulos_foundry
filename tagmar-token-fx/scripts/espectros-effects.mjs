import {MODULE_ID} from './core.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {beginSummon,resolveSummonForm,summonPosition,dismissSummon} from './summoning.mjs';
import {center} from './resistance-areas.mjs';

const specters=new Map([
  ['<espectro maior efeitos especiais>','1131:82ea97e3582179'],
  ['<espectro menor efeitos especiais>','420:b36d600d54de36e3']
]);
const phoenix=new Map([['<fênix negra efeitos especiais>','336:9e2b0b4febbb8e7f']]);
const fold=value=>String(value??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');
function contains(actor,entries){
  return actor?.type==='NPC'&&actor.items.some(item=>item.type==='Magia'&&
    entries.get(fold(item.name))===spellFingerprint(item.system.efeito?.trim()||item.system.descricao));
}

export const specterPhysicalImmune=actor=>contains(actor,specters);
export const phoenixElementImmune=(actor,element)=>['fire','cold','ice'].includes(element)&&contains(actor,phoenix);

export function terrorForce(actor,config){
  const points=actor.system[actor.type==='NPC'?'eh_npc':'eh']?.max;
  if(!Number.isFinite(points))throw Error('Confira a EH máxima da vítima.');
  return points>0?config.heroic:config.vulnerable;
}

export async function summonSpecters({item,c,scene,source,request,message,sender,consume}){
  const blueprint='403ae9d9dc946d7d';
  const form=await resolveSummonForm('Compendium.'+game.system.id+'.criaturas-t3er.Actor.'+blueprint,sender,blueprint);
  const roll=await new Roll('2d10 + 1').evaluate(),size=scene.grid.size;
  const width=Number(form.prototypeToken.width)||1,height=Number(form.prototypeToken.height)||1;
  const area=canvas.dimensions.sceneRect,origin=center(source),spots=[];
  for(let ring=1;ring<=6&&spots.length<roll.total;ring++){
    for(let i=-ring;i<=ring&&spots.length<roll.total;i++){
      for(let j=-ring;j<=ring&&spots.length<roll.total;j++){
        if(Math.max(Math.abs(i),Math.abs(j))!==ring)continue;
        const point={x:origin.x+i*size*width,y:origin.y+j*size*height};
        if(point.x-width*size/2<area.x||point.x+width*size/2>=area.right||
           point.y-height*size/2<area.y||point.y+height*size/2>=area.bottom)continue;
        summonPosition(scene,point,width,height);
        if(scene.tokens.some(token=>{
          const existing=center(token);
          return existing&&Math.abs(existing.x-point.x)<(token.width+width)*size/2&&
            Math.abs(existing.y-point.y)<(token.height+height)*size/2;
        }))continue;
        spots.push(point);
      }
    }
  }
  if(spots.length!==roll.total)throw Error('Não há espaço livre para '+roll.total+' espectros perto do evocador.');
  const status='flags.'+MODULE_ID+'.castRequest.status',created=[];
  await message.update({[status]:'running'});
  try{
    for(const [i,origin] of spots.entries())created.push(await beginSummon(item,{...c,formUuid:form.uuid},
      {...request,origin},message,sender,{generatedForm:form,generatedKind:'specter',entryId:String(i)}));
    if(consume)await consume();
    await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:item.actor}),whisper:message.whisper,flavor:'Espectros menores convocados'});
    await message.update({[status]:'done',content:'<p>'+created.length+' espectro(s) menor(es) convocados por até um mês.</p>'});
  }catch(error){
    for(const {actor} of created)await dismissSummon(actor,'convocação interrompida',message.whisper);
    await message.update({[status]:'interrupted'});throw error;
  }
}
