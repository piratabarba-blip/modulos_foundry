import {managedAffinity} from './damage-affinities.mjs';
import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {calendarNow} from './timers.mjs';
import {insideArea} from './cast-rules.mjs';
import {center} from './resistance-areas.mjs';

const key='flags.'+MODULE_ID+'.spellTimer';
const status='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const escape=value=>foundry.utils.escapeHTML(String(value));
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const energy=(actor,name)=>'system.'+name+(actor.type==='NPC'?'_npc':'')+'.value';
const life=actor=>!actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead');
const known=(actor,title,fingerprint)=>actor?.type==='NPC'&&actor.items.some(item=>item.type==='Magia'&&fold(item.name)===title&&
  (!fingerprint||spellFingerprint(item.system.efeito?.trim()||item.system.descricao)===fingerprint));
const scarlet=actor=>known(actor,'fera escarlate efeitos especiais');
const lizardKey='lagarto-do-gelo-congela';

function passiveFX(actor,title,fingerprint){
  if(!fxEnabled())return;
  return actor?.items?.find(i=>i.type==='Magia'&&fold(i.name)===title&&
    spellFingerprint(i.system.efeito?.trim()||i.system.descricao)===fingerprint)?.getFlag(MODULE_ID,'dimensionSettings')?.[1];
}
export function isFireDragon(actor,element='fire',divine=false){
  if(managedAffinity(actor,element))return false;
  const title='dragao do fogo efeitos especiais',sig='267:1eb3422a2a41ff5e',s=passiveFX(actor,title,sig);
  return (!divine||s?.divineImmune===true)&&(s?.[element==='heat'?'heatImmune':'fireImmune']??known(actor,title,sig));
}
const isHorse=actor=>passiveFX(actor,'corcel demoniaco efeitos especiais','358:ed6d33c302419781')?.horseFear??
  known(actor,'corcel demoniaco efeitos especiais','358:ed6d33c302419781');
const fearNames=new Set(['medo','terror','covardia','cancao do medo','amplificar medo','aura de medo','olhar assustador']);
export function horseFearWard(actor,item,c){
  return isHorse(actor)&&(c.terror||c.frighteningGaze||fearNames.has(fold(item.name)));
}
const iceMarker=actor=>actor.effects.find(effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired&&timer(effect)?.markerKey===lizardKey);

async function injury(actor,physical,removeEH=false){
  const ef=energy(actor,'ef'),eh=energy(actor,'eh'),value=foundry.utils.getProperty(actor,ef);
  if(!Number.isFinite(value))throw Error('Confira a EF de '+actor.name+'.');
  await actor.update({[ef]:value-physical,...(removeEH?{[eh]:0}:{})});
}

export async function resolveLizardPower({item,c,scene,source,request,target,sender,message,applyMarker}){
  const fx=c.beastFx;
  if(c.iceLizard==='break'){
    const mark=target&&iceMarker(target.actor);
    if(!mark||!life(target.actor))throw Error('Marque uma vítima viva congelada pelo Sopro de Gelo.');
    await message.update({[status]:'running'});
    await injury(target.actor,fx?.shock??10);
    await mark.delete();
    await message.update({[status]:'done',content:'<p>Gelo quebrado · '+escape(target.name)+' perde '+(fx?.shock??10)+' EF.</p>'});
    return;
  }
  const origin=center(source),scale=scene.grid.size/scene.grid.distance;
  if(!origin||!(scale>0))throw Error('Confira a escala e o token do Lagarto do Gelo.');
  const recipients=new Map();
  for(const token of scene.tokens){
    const point=center(token);
    if(!token.actor||!point||token.actor.uuid===item.actor.uuid||!life(token.actor)||iceMarker(token.actor))continue;
    if(insideArea(point,origin,request.direction,c,scale)&&!recipients.has(token.actor.uuid))recipients.set(token.actor.uuid,token);
  }
  await message.update({[status]:'running'});
  try{
    const events=[];
    const now=calendarNow(game),clock=now===null?'world':'tagmar',start=now??game.time.worldTime;
    for(const token of recipients.values()){
      const who=token.actor,special=fx?.special!==false&&(fx?.marked?request.terrainKnown?.includes(token.id):scarlet(who));
      const execute=special&&fx?.lethal!==false,delay=fx?.delay??300;
      const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):message.whisper;
      const result=fx?.rm===false?{success:false}:await who._rollResistencia(fx?.force??20,'Magía',{whisper});
      if(typeof result?.success!=='boolean')throw Error('Confira a RM de '+who.name+'.');
      if(result.success)await injury(who,special?(fx?.extra??30):(fx?.loss??10),special&&fx?.drain!==false);
      else await applyMarker(who,item,{
        effectName:'Sopro de Gelo · congelado',reviewedLevel:1,markerKey:lizardKey,
        effectCondition:execute||fx?.timed?null:'Até quebrarem o gelo',...(execute?{iceExecution:true}:{}),
        ...(fx?.timed?{duration:c.duration,unit:c.unit}:{}),
        ...(fx?.stun===false?{}:{conditionStatus:'stunned'}),blocksMovement:fx?.movement??true,blocksSpells:fx?.magic??true,
        blocksTraining:fx?.skills??true,blocksWeaponAttacks:fx?.attacks??true,
        effectNote:execute?'Morte em '+delay+' s se não quebrarem o gelo.':'Uma pancada pode romper o gelo.'
      },token.object??{document:token},message.id,whisper,{clock,endsAt:execute?start+delay:undefined});
      if(!token.hidden||sender.isGM)events.push(escape(token.name)+' · '+(result.success?'passou na RM':'congelado'));
    }
    await message.update({[status]:'done',content:'<p>Sopro de Gelo · '+(events.join('<br>')||'Nenhum alvo visível')+'</p>'});
  }catch(error){await message.update({[status]:'interrupted'});throw error;}
}

export async function resolveIceExecution(actor,effect,state,now){
  if(!state.iceExecution||effect.disabled||!Number.isFinite(now)||now<state.endsAt)return;
  if(life(actor))await actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
  await effect.update({disabled:true,[key+'.expired']:true});
}
