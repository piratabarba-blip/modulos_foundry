import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {grantCopiedSpell,spendableCopy} from './magia-copiada.mjs';
import {fxKarmaCost} from './karma-sphere.mjs';
import {summonState} from './summoning.mjs';
import {isInnatePower,isFreeActivation,reviewedTiers} from './reviewed-spells.mjs';

const daily='ascensionDailyUse';
const status='flags.'+MODULE_ID+'.castRequest.status';
const day=86400;
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const esc=value=>foundry.utils.escapeHTML(String(value));

export function freeCopiedPower(item){
  const effect=item&&spendableCopy(item);
  return effect?.getFlag(MODULE_ID,'spellTimer')?.copiedSpell?.freeStored?effect:null;
}

export async function consumeAscendedPower(message){
  const request=message.getFlag(MODULE_ID,'castRequest');
  if(!request?.itemUuid)return;
  const item=await fromUuid(request.itemUuid);
  const borrowed=freeCopiedPower(item);
  if(!borrowed)return;
  const ended=message.getFlag(MODULE_ID,'castRequest')?.status==='done'||
    game.messages.some(row=>row.getFlag(MODULE_ID,'sourceRequestId')===message.id&&row.getFlag(MODULE_ID,'castRequest')?.status==='done');
  if(ended)await borrowed.delete();
}

export async function prepareAscension({item,c,record,target,message,sender,pay,applyMarker}){
  const owner=item.actor,master=target?.actor;
  const fx=c.ascendFx;
  if(!fx&&(owner.type!=='NPC'||!/^homunculo(?:\s|$)/u.test(fold(owner.name))&&!summonState(owner)))
    throw Error('Use Ascensão na ficha do homúnculo.');
  if(!master||!fx&&master.uuid===owner.uuid||!master.testUserPermission(sender,'OWNER'))
    throw Error('Marque a ficha que receberá a cópia e confira a permissão de edição.');
  const linked=summonState(owner)?.casterUuid??owner.getFlag(MODULE_ID,'ascensionMaster');
  if(!fx&&(linked&&linked!==master.uuid||!linked&&!sender.isGM))throw Error('Somente o criador do homúnculo recebe Ascensão. A mestragem confirma o vínculo inicial.');
  const latest=owner.getFlag(MODULE_ID,daily);
  const world=game.time.worldTime,calendar=calendarNow(game),time=calendar??world;
  const today=Math.floor(time/day);
  const priorDay=calendar===null?latest?.worldDay:latest?.calendarDay;
  const count=(priorDay===today||latest&&priorDay===undefined&&latest.worldDay===Math.floor(world/day))?(latest.count??1):0;
  const limit=fx?.ascUses??1;
  if(limit&&count>=limit)throw Error('Os usos de Ascensão de hoje foram gastos.');
  const [name,levelText,karmaText,extra]=record.subject.split('|').map(value=>value.trim());
  const level=Number(levelText),upgraded=level+(fx?.ascGain??2);
  const options=master.items.filter(spell=>spell.type==='Magia'&&!spell.getFlag(MODULE_ID,'copiedSpell')&&(spell.id===name||fold(spell.name)===fold(name)));
  if(!Number.isSafeInteger(level)||level<1||options.length!==1||extra!==undefined)
    throw Error('Informe uma magia ou um poder conhecido, seguido do nível original.');
  const spell=options[0];
  const native=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
  const levels=native.spellEffectLevels(spell);
  const tiers=native.availableSpellEffects(spell);
  if(!tiers.includes(level)||!levels.includes(upgraded))throw Error('Escolha um nível conhecido com efeito disponível no nível '+upgraded+'.');
  const free=isInnatePower(spell)||isFreeActivation(spell);
  if(free&&!reviewedTiers(spell)?.includes(upgraded))throw Error('O poder precisa ter efeito automatizado nos dois níveis.');
  if(free&&karmaText&&Number(karmaText)!==0)throw Error('Este poder não gasta Karma.');
  const karma=free?null:fxKarmaCost(native,spell,level,Number(karmaText??level));
  const minutes=fx&&!fx.ascToday?fx.ascMinutes:Math.max(1/60,((today+1)*day-time)/60);
  await message.update({[status]:'running'});
  const {effect}=await grantCopiedSpell(spell,spell,upgraded,{level:c.reviewedLevel,minutes,title:'Ascensão',copyEditor:!!fx,
    ...(free?{stored:true,freeStored:true}:{uses:1,prepaidForce:karma.nominal??karma.spent})
  },target.object,message,applyMarker);
  try{
    if(karma)await pay(master,karma);
    await owner.update({...(fx?{}:{['flags.'+MODULE_ID+'.ascensionMaster']:master.uuid}),
      ['flags.'+MODULE_ID+'.'+daily]:{count:count+1,worldDay:Math.floor(world/day),...(calendar===null?{}:{calendarDay:today})}});
  }catch(error){await effect.delete();await message.update({[status]:'interrupted'});throw error;}
  await message.update({[status]:'done',content:'<p>'+esc(master.name)+' pode usar '+esc(spell.name)+' '+upgraded+
    ' uma vez. '+(fx&&!fx.ascToday?'Prazo de '+minutes+' min. ':'Até o fim do dia. ')+(limit?'Usos restantes hoje: '+(limit-count-1)+'. ':'')+(!karma?'Uso do poder sem Karma.':karma.paymentMode==='manual'?'Desconte manualmente '+karma.spent+' de Karma na ficha de quem recebeu a cópia.':'Karma do efeito '+level+' já debitado.')+'</p>'});
}
