import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';

const names=new Set(['ver no escuro','visão noturna (pe)']);
const fingerprint='245:96c6998b71378765';
const modeId='tagmarLowLight';
const fold=value=>String(value??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');

export function isCanidVision(item){
  return item?.type==='Magia'&&names.has(fold(item.name))&&
    spellFingerprint(item.system.efeito?.trim()||item.system.descricao)===fingerprint;
}

function passiveVision(item){
  return isCanidVision(item)&&item.getFlag(MODULE_ID,'curseEdits')?.find(row=>Number(row.level)===1)?.values?.sightFx?.apply!==false;
}
export function visionFor(actor,result,scene){
  if(!actor)return result;
  let low=actor.items.some(passiveVision),dark=false,scale=1;
  for(const e of actor.effects){
    const t=e.getFlag(MODULE_ID,'spellTimer'),v=t?.sightFx;
    if(!v||e.disabled||e.isSuppressed||t.expired)continue;
    const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
    if(t.endsAt!=null&&!(Number.isFinite(now)&&now<t.endsAt))continue;
    if(v.apply){
      low=true;
      dark||=v.dark;
    }
    if(v.normal){
      const light=scene?.environment?.darknessLevel??scene?.darkness??0;
      scale=Math.max(scale,light>=1?v.black??1:light>0?v.dim??1:v.normal);
    }
  }
  if(!low&&scale===1)return result;
  const options={...result};
  if(dark&&['basic',modeId].includes(result.visionMode))options.visionMode='darkvision';
  else if(low&&result.visionMode==='basic')options.visionMode=modeId;
  if(scale>1&&Number.isFinite(result.radius)&&result.radius>0)
    options.radius=Math.min(result.radius*scale,scene?.dimensions?.maxR??Infinity);
  return options;
}

const rangedTypes=new Set(['CLD','PmA','PpA','PpB','MAG']);
function sightState(e){
  const t=e.getFlag(MODULE_ID,'spellTimer');
  if(!t?.sightFx||e.disabled||e.isSuppressed||t.expired||t.endedByRM)return;
  const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
  if(t.endsAt==null||now<t.endsAt)return t.sightFx;
}
function bindThirdEye(){
  const proto=CONFIG.Item.documentClass?.prototype,original=proto?.incomingAttackPenalties;
  if(typeof original!=='function'||original.tagmarThirdEye)return;
  function penalties(target,options){
    const entries=original.apply(this,arguments);
    const ranged=options?.ranged??(this.type==='Magia'||rangedTypes.has(this.system?.tipo));
    for(const e of target?.effects??[]){
      const v=sightState(e);
      if(v?.closePenalty==null||v.focus&&v.opponent!==this.actor?.uuid)continue;
      const value=-Math.abs(ranged?v.farPenalty:v.closePenalty);
      if(value)entries.push({name:e.name,value,degree:false});
    }
    for(const e of this.actor?.effects??[]){
      const v=sightState(e);
      if(v?.attackBonus&&v.opponent===target?.uuid)
        entries.push({name:e.name,value:v.attackBonus,degree:false});
    }
    return entries;
  }
  penalties.tagmarThirdEye=true;
  proto.incomingAttackPenalties=penalties;
}

export async function endProjectionOnHit(actor,beforeEF,beforeEH,percent){
  if(!actor)return;
  const npc=actor.type==='NPC';
  const ef=Number.isFinite(beforeEF)&&actor.system[npc?'ef_npc':'ef']?.value<beforeEF;
  const eh=Number.isFinite(beforeEH)&&actor.system[npc?'eh_npc':'eh']?.value<beforeEH;
  if(!ef&&!eh)return;
  for(const e of [...actor.effects]){
    const v=sightState(e);
    if(v?.breakOnHurt||v?.breakOnEF&&ef||v?.fullHit&&eh&&percent>=100)await e.delete();
  }
}

export function registerCanidVision(){
  bindThirdEye();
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
    return visionFor(actor,result,this.document.parent);
  }
  getVision.tagmarCanidVision=true;
  proto._getVisionSourceData=getVision;

  const refresh=item=>{
    if(item.type!=='Magia'||!canvas.ready)return;
    for(const token of canvas.tokens.placeables)
      if(token.actor?.uuid===item.actor?.uuid&&token.document.sight.enabled)token.initializeVisionSource();
  };
  for(const hook of ['createItem','updateItem','deleteItem'])Hooks.on(hook,refresh);
  const refreshEffect=(effect,changes)=>{
    if(!canvas?.ready||(!effect.getFlag(MODULE_ID,'spellTimer')?.sightFx&&!changes?.flags?.[MODULE_ID]?.spellTimer))return;
    for(const token of canvas.tokens.placeables)
      if(token.actor?.uuid===effect.parent?.uuid&&token.document.sight.enabled)token.initializeVisionSource();
  };
  for(const hook of ['createActiveEffect','updateActiveEffect','deleteActiveEffect'])Hooks.on(hook,refreshEffect);
  if(canvas.ready)for(const token of canvas.tokens.placeables)
    if(token.document.sight.enabled&&token.actor?.items.some(isCanidVision))token.initializeVisionSource();
}
