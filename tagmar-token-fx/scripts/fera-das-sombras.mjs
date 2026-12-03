import {MODULE_ID} from './core.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';

const mode='shadowBeastLight',fingerprint='529:1b455fc7930cedcd';
const lightAdjust={dark:-5,dim:-2,bright:0};
const normalize=value=>String(value??'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const skills=new Set(['escutar','observar','usar os sentidos','procurar','rastrear','seguir trilhas']);
const hasPower=actor=>actor?.items?.some(item=>item.type==='Magia'&&
  normalize(item.name)==='<fera das sombras efeitos especiais>'&&
  spellFingerprint(item.system.efeito?.trim()||item.system.descricao)===fingerprint);

export function camouflagePenalty(item,target){
  if(item.type!=='Habilidade'||!hasPower(target)||
    !skills.has(normalize(item.name))&&item.getFlag(MODULE_ID,'detectsCamouflage')!==true)return 0;
  return lightAdjust[target.getFlag(MODULE_ID,mode)]??0;
}

export function shadowBeastVision(token,result){
  const actor=token.document.actor,light=actor?.getFlag(MODULE_ID,mode);
  if(result.visionMode!=='basic'||!hasPower(actor)||!['dark','dim'].includes(light))return result;
  const {size,distance}=token.document.parent.grid;
  if(!(size>0&&distance>0))return result;
  return {...result,visionMode:'tagmarLowLight',radius:20*size/distance};
}

export async function resolveShadowBeast({item,c,source,message}){
  await item.actor.setFlag(MODULE_ID,mode,c.shadowBeast);
  source.object?.initializeVisionSource();
  const penalty=lightAdjust[c.shadowBeast];
  await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',
    content:penalty?'<p>Camuflagem: '+penalty+' colunas nos testes para detectar a Fera. Visão noturna de 20 m.</p>':
      '<p>Iluminação normal. Camuflagem inativa.</p>'});
}

export function registerShadowBeast(){
  const prototype=CONFIG.Token.objectClass?.prototype,original=prototype?._getVisionSourceData;
  if(!prototype||!original||original.tagmarShadowBeast)return;
  function vision(...args){return shadowBeastVision(this,original.apply(this,args));}
  vision.tagmarShadowBeast=true;
  prototype._getVisionSourceData=vision;
  Hooks.on('updateActor',(actor,changes)=>{
    if(!canvas.ready||!foundry.utils.hasProperty(foundry.utils.expandObject(changes),'flags.'+MODULE_ID+'.'+mode))return;
    for(const token of canvas.tokens.placeables)if(token.actor?.uuid===actor.uuid&&token.document.sight.enabled)token.initializeVisionSource();
  });
}
