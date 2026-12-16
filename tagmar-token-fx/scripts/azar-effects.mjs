import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spellWard} from './protecao.mjs';
import {secondsFor} from './cast-rules.mjs';

const time=clock=>clock==='world'?game.time.worldTime:calendarNow(game);
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const status='flags.'+MODULE_ID+'.castRequest.status';
const lock='badLuckTarget';
const esc=value=>foundry.utils.escapeHTML(String(value));
const norm=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const ownedAttack=item=>item.type==='Combate'&&!item.flags?.tagmarSync?.healTarget&&item.system.tipo!=='MAG';
const active=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired&&time(timer(effect)?.clock)<timer(effect)?.endsAt;
const defeated=actor=>actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||actor.statuses.has('unconscious');

export function badLuckDifficulty(actor){
  return Math.max(0,...Array.from(actor?.effects??[],effect=>active(effect)?Number(timer(effect)?.badLuck?.difficulty)||0:0));
}

async function checkLock(actor){
  if(actor.effects.some(effect=>timer(effect)?.badLuckPending&&active(effect)))throw Error('A evocação anterior do Azar ainda está em andamento.');
  const last=actor.getFlag(MODULE_ID,lock);
  const target=last&&await fromUuid(last.actor);
  if(target?.effects.some(effect=>timer(effect)?.badLuck?.lock===last.id&&active(effect)))
    throw Error('Aguarde o término do descontrole antes de evocar Azar novamente.');
}

function injuryFromAttack(actor,attacking,percent){
  if(!percent)return 0;
  const wanted=norm(attacking);
  const rows=actor.items.filter(item=>ownedAttack(item)&&norm(item.name)===wanted);
  if(rows.length!==1)throw Error('Informe o nome exato e único de uma arma ou ataque físico do alvo.');
  const item=rows[0],key='d'+percent;
  const damage=Number(item.system.dano?.[key]??item.system.dano_base?.[key]);
  if(!Number.isFinite(damage)||damage<0)throw Error('O dano de '+item.name+' precisa estar preenchido na ficha.');
  return damage;
}

async function savingThrow(token,item,rule,force,whisper){
  const actor=token.actor;
  if(spellWard(actor,item,rule))return true;
  const roll=await spellResistance(actor,force,'Magía',{whisper});
  if(typeof roll?.success!=='boolean')throw Error('Confira o resultado da RM de '+actor.name+'.');
  return roll.success;
}
async function affect({item,token,rule,level,force,clock,endsAt,damage,whisper,id,applyMarker}){
  const actor=token.actor;
  if(rule.resist!==false&&await savingThrow(token,item,{reviewedLevel:level},force,whisper))return 'O alvo resistiu.';
  if(damage>0)await actor._aplicarDano({valor:damage,isCura:false,curaTipo:null,isCritico:false},token.object??token);
  const combat=rule.mode==='combat',blocks=rule.noAttack?{blocksWeaponAttacks:true}:rule.cough?{blocksTraining:true,blocksSpells:true}:{};
  await applyMarker(actor,item,{
    effectName:'Azar '+level+(combat?' · descontrole':''),reviewedLevel:level,markerKey:'azar:'+item.uuid,
    combatLimitRounds:rule.combatLimitRounds,combatModifier:-(rule.penalty??0),skillModifier:-(rule.penalty??0),badLuck:{difficulty:rule.difficulty??0,
      lock:combat&&rule.penalty?id:null},effectNote:rule.note,...blocks
  },token.object??token,id,whisper,{clock,endsAt});
  if(combat&&rule.penalty)await item.actor.setFlag(MODULE_ID,lock,{actor:actor.uuid,id});
  return damage?'O alvo causou '+damage+' de dano em si mesmo. '+rule.note:rule.note;
}

export async function resolveBadLuck({item,c,target,scene,source,message,karma,request,pay,applyMarker}){
  const rule=c.badLuck;
  if(!target?.actor||defeated(target.actor)||item.actor.uuid===target.actor.uuid||!karma)throw Error('Selecione um adversário válido e confirme o Karma.');
  await checkLock(item.actor);
  const combat=game.combats.some(fight=>fight.started&&fight.scene?.id===scene.id);
  if(combat!==(rule.mode==='combat'))throw Error('Escolha a modalidade que corresponde à situação de combate nesta cena.');
  const damage=injuryFromAttack(target.actor,request.record?.subject,rule.percent??0);
  const calendar=calendarNow(game),clock=calendar===null?'world':'tagmar',now=calendar??game.time.worldTime;
  const whisper=target.hidden?game.users.filter(u=>u.isGM).map(u=>u.id):[...message.whisper];
  const id=message.id,level=c.reviewedLevel,force=karma.force;
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  let text;
  const delayRounds=rule.delayRounds??2;
  if(combat||delayRounds===0){
    text=await affect({item,token:target,rule,level,force,clock,endsAt:now+secondsFor(c),damage,whisper,id,applyMarker});
  }else{
    const pending={id,rule,level,force,delay:now+15*delayRounds,seconds:secondsFor(c),sceneId:scene.id,
      casterId:source.id,targetId:target.id,whisper};
    await applyMarker(item.actor,item,{effectName:'Azar · evocando',reviewedLevel:level,markerKey:'azar-pendente',
      effectNote:'O efeito será resolvido após '+delayRounds+' rodada(s) de evocação.',badLuckPending:pending},source.object,id,whisper,{clock,endsAt:pending.delay});
    text='Evocação em '+delayRounds+' rodada(s).';
  }
  await message.update({[status]:'done',content:'<p><strong>Azar '+level+'</strong> · '+esc(text)+'</p>'});
}

export async function advanceBadLuck(effect,state,applyMarker){
  const pending=state.badLuckPending,now=time(state.clock);
  if(!pending||!Number.isFinite(now)||now<pending.delay||effect.disabled||state.expired)return;
  const item=await fromUuid(state.source),scene=game.scenes.get(pending.sceneId);
  const caster=scene?.tokens.get(pending.casterId),target=scene?.tokens.get(pending.targetId);
  await effect.delete();
  if(!item||!caster?.actor||defeated(caster.actor)||!target?.actor||defeated(target.actor))return;
  if(now>=pending.delay+pending.seconds)return;
  const text=await affect({item,token:target,...pending,clock:state.clock,endsAt:pending.delay+pending.seconds,damage:0,applyMarker});
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:item.actor}),whisper:pending.whisper,content:'<p><strong>Azar '+pending.level+'</strong> · '+esc(text)+'</p>'});
}
