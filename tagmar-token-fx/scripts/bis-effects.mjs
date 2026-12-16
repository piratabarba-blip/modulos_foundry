import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {grantCopiedSpell,prepaidCopy} from './magia-copiada.mjs';
import {castConfiguration} from './cast-rules.mjs';

const historyKey='bardsEncoreHistory';
const status='flags.'+MODULE_ID+'.castRequest.status';
const historyWindow=1000*15;
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const esc=value=>foundry.utils.escapeHTML(String(value));
const clock=()=>({tagmar:calendarNow(game),world:game.time.worldTime});
const elapsed=(cast,time)=>{
  const delta=Number.isFinite(cast.tagmar)&&Number.isFinite(time.tagmar)?time.tagmar-cast.tagmar:time.world-cast.world;
  return Number.isFinite(delta)&&delta>=0?delta:Infinity;
};

export async function rememberBardCast(message,{resolved=false}={}){
  const request=message.getFlag(MODULE_ID,'castRequest');
  if(!request?.itemUuid)return;
  const item=await fromUuid(request.itemUuid);
  if(item?.type!=='Magia'||item.getFlag(MODULE_ID,'copiedSpell')||fold(item.name)==='bis'||
    !item.actor?.items.some(spell=>spell.type==='Magia'&&fold(spell.name)==='bis'))return;
  const outcome=game.messages.find(row=>row.getFlag(MODULE_ID,'sourceRequestId')===message.id&&row.getFlag(MODULE_ID,'castRequest')?.status==='done')??message;
  const level=request.effectLevel??request.reviewedLevel??request.fireballLevel,spent=request.karmaSpent;
  if(!Number.isInteger(level)||!Number.isInteger(spent)||!resolved&&outcome.getFlag(MODULE_ID,'castRequest')?.status!=='done'||
    /impediu a evoca|interrompeu a evoca/iu.test(outcome.content))return;
  const time=clock();
  const prior=item.actor.getFlag(MODULE_ID,historyKey)??[];
  if(prior.some(row=>row.cast===message.id))return;
  const entries=prior.filter(row=>elapsed(row,time)<=historyWindow&&row.item!==item.uuid).slice(-199);
  await item.actor.setFlag(MODULE_ID,historyKey,[...entries,{cast:message.id,item:item.uuid,name:item.name,level,spent,variant:request.variant,...time}]);
}

export function repeatedCastTag(item){
  return prepaidCopy(item)?.getFlag(MODULE_ID,'spellTimer')?.copiedSpell?.encore??null;
}

export function encoreSuppressesSave(target,echo){
  if(!echo||echo.skip===false)return false;
  const time=clock();
  return target.effects.some(effect=>{
    const active=effect.getFlag(MODULE_ID,'spellTimer');
    if(!active||effect.disabled||effect.isSuppressed||active.expired||active.endedByRM||active.source!==echo.item||active.effectLevel!==echo.level)return false;
    const at=active.clock==='world'?time.world:time.tagmar;
    return active.endsAt===null||Number.isFinite(at)&&at<active.endsAt;
  });
}

export async function prepareBardEncore({item,c,record,source,message,karma,pay,applyMarker}){
  const actor=item.actor,name=fold(record?.subject);
  if(!karma||!name)throw Error('Indique a magia anterior e o Karma do Bis.');
  const time=clock();
  const {rounds=5,uses=1,skip=true}=c.bardEncore;
  const echoWindow=rounds*15;
  const row=(actor.getFlag(MODULE_ID,historyKey)??[]).findLast(row=>fold(row.name)===name&&elapsed(row,time)<echoWindow);
  if(!row)throw Error('O Bis precisa de uma evocação desta ficha registrada nas últimas '+rounds+' rodada(s).');
  if(row.level>c.bardEncore.limit)throw Error('Este nível do Bis repete até o efeito '+c.bardEncore.limit+'.');
  const spell=await fromUuid(row.item);
  if(spell?.actor?.uuid!==actor.uuid||spell.type!=='Magia')throw Error('A magia original precisa estar na ficha.');
  if(castConfiguration(spell,row.level).innatePower)throw Error('O Bis repete uma magia tocada pelo bardo.');
  const minutes=(echoWindow-elapsed(row,time))/60;
  await message.update({[status]:'running'});
  const {effect}=await grantCopiedSpell(item,spell,row.level,{level:c.reviewedLevel,minutes,title:'Bis',uses,
    prepaidForce:row.spent,encore:{skip,item:row.item,level:row.level,variant:row.variant}
  },source.object,message,applyMarker);
  try{await pay(actor,karma);}
  catch(error){await effect.delete();throw error;}
  await message.update({[status]:'done',content:'<p>'+esc(spell.name)+' '+row.level+
    ' está preparada para '+uses+' repetição(ões) dentro do prazo original de '+rounds+' rodada(s). O Karma do Bis já foi debitado.</p>'});
}
