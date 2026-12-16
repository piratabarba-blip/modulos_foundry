import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';

const mode='shadowBeastLight',fingerprint='529:1b455fc7930cedcd';
const normalize=value=>String(value??'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const skills=new Set(['escutar','observar','usar os sentidos','procurar','rastrear','seguir trilhas']);
const hasPower=actor=>actor?.items?.find(item=>item.type==='Magia'&&
  normalize(item.name)==='<fera das sombras efeitos especiais>'&&
  spellFingerprint(item.system.efeito?.trim()||item.system.descricao)===fingerprint);

const settings=power=>fxEnabled()?power?.getFlag(MODULE_ID,'dimensionSettings')?.[1]:undefined;
const adjust=(s,light)=>light==='dark'?-(s?.shadowDark??5):light==='dim'?-(s?.shadowDim??2):0;
export function camouflagePenalty(item,target){
  if(item.type!=='Habilidade')return 0;
  const power=hasPower(target),s=settings(power);
  if(!power)return 0;
  const list=s?.shadowSkills!=null?new Set(s.shadowSkills.split(',').map(normalize)):skills;
  if(!list.has(normalize(item.name))&&item.getFlag(MODULE_ID,'detectsCamouflage')!==true)return 0;
  return adjust(s,target.getFlag(MODULE_ID,mode));
}

export function shadowBeastVision(token,result){
  const actor=token.document.actor,light=actor?.getFlag(MODULE_ID,mode);
  if(result.visionMode!=='basic'||!['dark','dim'].includes(light))return result;
  const power=hasPower(actor),meters=settings(power)?.shadowNight??20;
  if(!power||!meters)return result;
  const {size,distance}=token.document.parent.grid;
  if(!(size>0&&distance>0))return result;
  return {...result,visionMode:'tagmarLowLight',radius:meters*size/distance};
}

export async function resolveShadowBeast({item,c,source,message}){
  await item.actor.setFlag(MODULE_ID,mode,c.shadowBeast);
  source.object?.initializeVisionSource();
  const s=settings(item),penalty=adjust(s,c.shadowBeast),meters=s?.shadowNight??20;
  await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',
    content:c.shadowBeast!=='bright'?'<p>Camuflagem: '+penalty+' colunas nos testes para detectar a Fera. '+(meters?'Visão noturna de '+Number(meters)+' m.':'')+'</p>':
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
