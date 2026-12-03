import {spellFingerprint} from './catalogue-spell-text.mjs';

const names=new Set(['ver no escuro','visão noturna (pe)']);
const fingerprint='245:96c6998b71378765';
const modeId='tagmarLowLight';
const fold=value=>String(value??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');

export function isCanidVision(item){
  return item?.type==='Magia'&&names.has(fold(item.name))&&
    spellFingerprint(item.system.efeito?.trim()||item.system.descricao)===fingerprint;
}

export function registerCanidVision(){
  const initial=CONFIG.Canvas.visionModes.darkvision,proto=CONFIG.Token.objectClass?.prototype;
  const source=proto?._getVisionSourceData;
  if(!initial||typeof source!=='function'||source.tagmarCanidVision)return;
  const data=initial.toObject();
  CONFIG.Canvas.visionModes[modeId]=new initial.constructor({
    ...data,id:modeId,label:'Visão noturna dos canídeos',tokenConfig:false,
    canvas:{...initial.canvas,uniforms:{...initial.canvas.uniforms,saturation:0}},
    vision:{...data.vision,defaults:{...data.vision.defaults,saturation:0}}
  });
  function getVision(...args){
    const result=source.apply(this,args),actor=this.document.actor;
    if(result.visionMode==='basic'&&actor?.items.some(isCanidVision))
      return {...result,visionMode:modeId};
    return result;
  }
  getVision.tagmarCanidVision=true;
  proto._getVisionSourceData=getVision;

  const refresh=item=>{
    if(item.type!=='Magia'||!canvas.ready)return;
    for(const token of canvas.tokens.placeables)
      if(token.actor?.uuid===item.actor?.uuid&&token.document.sight.enabled)token.initializeVisionSource();
  };
  for(const hook of ['createItem','updateItem','deleteItem'])Hooks.on(hook,refresh);
  if(canvas.ready)for(const token of canvas.tokens.placeables)
    if(token.document.sight.enabled&&token.actor?.items.some(isCanidVision))token.initializeVisionSource();
}
