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
  if(owner.type!=='NPC'||!/^homunculo(?:\s|$)/u.test(fold(owner.name))&&!summonState(owner))
    throw Error('Use Ascensão na ficha do homúnculo.');
  if(!master||master.uuid===owner.uuid||!master.testUserPermission(sender,'OWNER'))
    throw Error('Marque a ficha do místico que criou o homúnculo e confira o acesso à ficha.');
  const linked=summonState(owner)?.casterUuid??owner.getFlag(MODULE_ID,'ascensionMaster');
  if(linked&&linked!==master.uuid||!linked&&!sender.isGM)throw Error('Somente o criador do homúnculo recebe Ascensão. A mestragem confirma o vínculo inicial.');
  const latest=owner.getFlag(MODULE_ID,daily);
  const world=game.time.worldTime,calendar=calendarNow(game),time=calendar??world;
  const today=Math.floor(time/day);
  const priorDay=calendar===null?latest?.worldDay:latest?.calendarDay;
  if(priorDay===today||latest&&priorDay===undefined&&latest.worldDay===Math.floor(world/day))
    throw Error('O homúnculo já usou Ascensão neste dia.');
  const [name,levelText,karmaText,extra]=record.subject.split('|').map(value=>value.trim());
  const level=Number(levelText),upgraded=level+2;
  const options=master.items.filter(spell=>spell.type==='Magia'&&!spell.getFlag(MODULE_ID,'copiedSpell')&&fold(spell.name)===fold(name));
  if(!Number.isSafeInteger(level)||level<1||options.length!==1||extra!==undefined)
    throw Error('Informe uma magia ou um poder conhecido, seguido do nível original.');
  const spell=options[0];
  const native=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
  const levels=native.spellEffectLevels(spell);
  const tiers=native.availableSpellEffects(spell);
  if(!tiers.includes(level)||!levels.includes(upgraded))throw Error('A ficha deve conhecer o efeito original e a regra precisa definir um efeito exatamente dois níveis acima.');
  const free=isInnatePower(spell)||isFreeActivation(spell);
  if(free&&!reviewedTiers(spell)?.includes(upgraded))throw Error('O poder precisa ter efeito automatizado nos dois níveis.');
  if(free&&karmaText&&Number(karmaText)!==0)throw Error('Este poder não gasta Karma.');
  const karma=free?null:fxKarmaCost(native,spell,level,Number(karmaText??level));
  const minutes=Math.max(1/60,((today+1)*day-time)/60);
  await message.update({[status]:'running'});
  const {effect}=await grantCopiedSpell(spell,spell,upgraded,{level:c.reviewedLevel,minutes,title:'Ascensão',
    ...(free?{stored:true,freeStored:true}:{uses:1,prepaidForce:karma.nominal??karma.spent})
  },target.object,message,applyMarker);
  try{
    if(karma)await pay(master,karma);
    await owner.update({['flags.'+MODULE_ID+'.ascensionMaster']:master.uuid,
      ['flags.'+MODULE_ID+'.'+daily]:{worldDay:Math.floor(world/day),...(calendar===null?{}:{calendarDay:today})}});
  }catch(error){await effect.delete();await message.update({[status]:'interrupted'});throw error;}
  await message.update({[status]:'done',content:'<p>'+esc(master.name)+' pode usar '+esc(spell.name)+' '+upgraded+
    ' uma vez nesta data. '+(karma?'Karma do efeito '+level+' já debitado.':'Uso do poder sem Karma.')+'</p>'});
}
