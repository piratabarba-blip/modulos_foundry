import {fxEnabled} from './fx-enabled.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {spectralSensoryImmunity} from './aura-espectral.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {center} from './resistance-areas.mjs';

const flag='flags.'+MODULE_ID+'.spellTimer';
const state=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const active=effect=>{
  const t=state(effect),now=t?.clock==='world'?game.time.worldTime:calendarNow(game);
  return t&&!effect.disabled&&!effect.isSuppressed&&!t.expired&&Number.isFinite(now)&&(t.endsAt===null||now<t.endsAt);
};
const normalize=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const escape=text=>foundry.utils.escapeHTML(String(text));
const labels=['Total Pacifismo','Muito Pacifismo','Pacifismo','Neutro','Indisposto','Agressivo','Extremamente Agressivo'];

const auraConfig=item=>fxEnabled()?item.getFlag(MODULE_ID,'dimensionSettings')?.[1]:null;
export function deflectiveAura(actor){
  return actor?.items?.find(item=>item.type==='Magia'&&normalize(item.name)==='aura deflectiva'&&
    (actor.type==='NPC'||auraConfig(item)?.mirrorMood===true)&&auraConfig(item)?.mirrorMood!==false&&
    spellFingerprint(item.system.efeito?.trim()||item.system.descricao)==='516:b304aa5dc892dbcc');
}
export function isInsanityAttack(item){
  return item.type==='Combate'&&!['','MAG'].includes(item.system.tipo)&&!item.flags?.tagmarSync?.healTarget&&
    !item.flags?.tagmarSync?.healingMode&&deflectiveAura(item.actor);
}

export async function reflectDirected({item,c,token,source,message,force,count}){
  if(count!==1||item.type!=='Magia'||c.nonmagicalPower||c.innatePower||c.healing||c.targetMode!=='targets'||
    !['rm','attack'].includes(c.resolution)||token.actor.uuid===source.actor.uuid||c.linked||c.sharedResistance||
    c.deferredEvocation||c.leaveTarget||c.shape!=='targets'||
    /\balcance\s*:\s*(?:o )?toque\b/u.test(normalize(String(item.system.efeito??'').replace(/<[^>]*>/g,' '))))return null;
  if(!Number.isSafeInteger(c.reviewedLevel)||c.reviewedLevel<1||!Number.isFinite(force))return null;
  const marker=token.actor.effects.filter(e=>active(e)&&state(e)?.reflection?.max>=c.reviewedLevel&&state(e).remainingUses>0)
    .sort((a,b)=>state(b).reflection.level-state(a).reflection.level)[0];
  if(!marker)return null;
  const details=state(marker),level=details.reflection.level,left=details.remainingUses-1;
  await marker.update({[flag+'.remainingUses']:left,...(left?{}:{disabled:true,[flag+'.expired']:true})});
  const whisper=token.document.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):message.whisper;
  const outcome=await spellResistance(token.actor,force,'Magía',{whisper,token:token});
  if(typeof outcome?.success!=='boolean')throw Error('Confira a RM do alvo antes de refletir.');
  if(outcome.success)await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:token.actor,token:token.document}),whisper,
    content:'<p>'+escape(marker.name)+' devolveu '+escape(item.name)+' com FA '+level+'.</p>'});
  return {returned:outcome.success?level:null,outcome};
}

function baseline(token){
  const setting=token.getFlag(MODULE_ID,'spiritBaseline')??token.actor.getFlag(MODULE_ID,'spiritBaseline');
  if(Number.isInteger(setting?.state)&&setting.state>=0&&setting.state<=6&&
    Number.isInteger(setting.min)&&Number.isInteger(setting.max)&&setting.min>=0&&setting.max<=6&&
    setting.min<=setting.state&&setting.state<=setting.max)return setting;
  return {state:3,min:0,max:6,estimated:true};
}
function moodFor(token){
  const initial=baseline(token);
  const previous=token.actor.effects.filter(effect=>active(effect)&&Number.isInteger(state(effect)?.spiritMood?.mood)&&
    state(effect).spiritMood.tokenUuid===token.uuid).sort((a,b)=>(state(b).castWorldTime??0)-(state(a).castWorldTime??0))[0];
  return {...initial,state:state(previous)?.spiritMood.mood??initial.state};
}
async function addMood(token,item,level,steps,message,applyMarker,config={}){
  const before=moodFor(token);
  const mood=Math.max(before.min,Math.min(before.max,before.state+steps));
  if(mood===before.state)return labels[mood];
  const profile={mood,calming:steps<0&&config.spiritRules?.breakOnAttack!==false,source:item.actor.uuid,tokenUuid:token.uuid};
  const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):message.whisper;
  await applyMarker(token.actor,item,{
    effectName:(item.name==='Aura Deflectiva'?'Insanidade':item.name)+' · '+labels[mood],duration:config.duration??1,unit:config.unit??'hours',
    reviewedLevel:level,spiritMood:profile,markerKey:'espírito:'+token.uuid,
    effectNote:labels[before.state]+' → '+labels[mood]+(before.estimated?'. Estado inicial neutro quando a ficha não informa a índole.':'.')
  },token.object??{document:token},message.id,whisper);
  return labels[mood];
}

export async function insanityHit({weapon,token,beforeEF,beforeEH,percent,message,applyMarker}){
  const aura=isInsanityAttack(weapon),actor=token.actor;
  if(!aura||spectralSensoryImmunity(actor,{name:'Insanidade'},{} )||actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))return;
  const suffix=actor.type==='NPC'?'_npc':'';
  const ef=actor.system['ef'+suffix]?.value,eh=actor.system['eh'+suffix]?.value;
  const fx=auraConfig(aura);
  if(!(fx?.mirrorEF!==false&&ef<beforeEF||fx?.mirrorEH!==false&&percent>=(fx?.mirrorPercent??100)&&eh<beforeEH))return;
  const whisper=token.document.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):message.whisper;
  const power=fx?.mirrorPower??9,force=fx?.mirrorForce||power+(Number(weapon.actor.system.atributos?.AUR)||0);
  const answer=fx?.mirrorRM===false?{success:false}:await spellResistance(actor,force,'Magía',{whisper});
  if(typeof answer?.success!=='boolean')throw Error('Confira a RM contra Insanidade.');
  if(!answer.success)await addMood(token.document,aura,power,fx?.mirrorSteps??4,message,applyMarker,{duration:fx?.mirrorSpan,unit:fx?.mirrorUnit});
}

export async function resolveSpirit({item,c,source,scene,message,karma,pay,applyMarker}){
  if(!karma)throw Error('Informe o Karma.');
  const start=center(source),scale=scene.grid.size/scene.grid.distance;
  if(!start||!(scale>0))throw Error('Confira a escala da cena.');
  const targets=new Map();
  const edited=c.spiritRules?.edited, radius=edited?c.distance:10;
  for(const token of scene.tokens){
    const point=center(token);
    if(!point||!token.actor||(!(edited&&c.includeCaster)&&token.actor.uuid===item.actor.uuid)||Math.hypot(point.x-start.x,point.y-start.y)>radius*scale+0.001)continue;
    if(!targets.has(token.actor.uuid))targets.set(token.actor.uuid,token);
  }
  const status='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[status]:'running'});
  try{
    await pay(item.actor,karma);
    const rows=[],secret=[];
    for(const target of targets.values()){
      const whisper=target.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):message.whisper;
      let result=labels[moodFor(target).state];
      if(c.spiritShift&&spectralSensoryImmunity(target.actor,item,c))result='Imunidade';
      else if(c.spiritShift){
        const save=edited&&c.resolution==='none'?{success:false}:await spellResistance(target.actor,karma.force,edited&&c.resolution==='rf'?'Física':'Magía',{whisper,token:target,card:message});
        if(typeof save?.success!=='boolean')throw Error('Confira a RM de '+target.name+'.');
        result=save.success?'Resistiu':await addMood(target,item,c.reviewedLevel,c.spiritShift,message,applyMarker,edited?c:undefined);
      }
      (target.hidden?secret:rows).push(escape(target.name)+' · '+escape(result));
    }
    if(secret.length)await ChatMessage.create({whisper:game.users.filter(user=>user.isGM).map(user=>user.id),content:'<p>'+secret.join('<br>')+'</p>'});
    await message.update({[status]:'done',content:'<p>'+escape(item.name)+' · '+(rows.join('<br>')||'Sem alvos visíveis')+'</p>'});
  }catch(error){await message.update({[status]:'interrupted'});throw error;}
}

export async function endCalmedWhenAttacked(weapon,token,scene){
  if(weapon.type!=='Combate'||weapon.flags?.tagmarSync?.healTarget||weapon.flags?.tagmarSync?.healingMode)return;
  for(const effect of token.actor.effects){
    const mood=state(effect)?.spiritMood;
    if(!active(effect)||!mood?.calming)continue;
    const origin=scene.tokens.find(row=>row.actor?.uuid===mood.source);
    const attacker=scene.tokens.find(row=>row.actor?.uuid===weapon.actor.uuid);
    if(weapon.actor.uuid===mood.source||origin?.disposition&&attacker?.disposition===origin.disposition)
      await effect.delete();
  }
}
