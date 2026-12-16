import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {activeWeaponEnchantments,resolveWeaponIds} from './armas-encantadas-effects.mjs';
import {applyAmuletLoss} from './amulet.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const escape=value=>foundry.utils.escapeHTML(String(value));
const normalize=value=>String(value??'').normalize('NFC').trim().toLocaleLowerCase('pt-BR');

export async function prepareDeathPronouncement({item,c,target,request,message,karmaCost,applyMarker,pay}){
  if(!target?.actor||!karmaCost)throw Error('Marque quem ouviu o anúncio e confirme o Karma.');
  const [weapon]=resolveWeaponIds([],item.actor,request.weaponEnchantments,1);
  const path='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[path]:'running'});
  try{
    await pay(item.actor,karmaCost);
    await applyMarker(item.actor,item,{...c,
      effectName:'Morte Anunciada · '+weapon.name+' contra '+target.name,
      useKey:'morte-anunciada-'+weapon.id+'-'+target.actor.id,
      weaponEnchantment:{...c.deathPronouncement,kind:'pronouncement',id:weapon.id,
        targetUuid:target.actor.uuid,spellUuid:item.uuid,force:karmaCost.force,level:c.reviewedLevel}
    },null,message.id,message.whisper);
    await message.update({[path]:'done',content:'<p>Morte Anunciada · '+escape(weapon.name)+' contra '+escape(target.name)+' por '+c.duration+' '+(c.unit==='rounds'?'rodada(s)':({hours:'hora(s)',minutes:'minuto(s)',days:'dia(s)'})[c.unit])+'.</p>'});
  }catch(error){await message.update({[path]:'interrupted'});throw error;}
}

export function deathPronouncementForHit(weapon,target){
  return activeWeaponEnchantments(weapon).find(row=>row.kind==='pronouncement'&&(!target||row.targetUuid===target.uuid));
}

export async function applyDeathPronouncement({weapon,target,beforeEF,beforeEH,result,message,applyMarker}){
  const actor=target.actor,rule=deathPronouncementForHit(weapon,actor);
  if(!rule||result.critical)return false;
  const suffix=actor.type==='NPC'?'_npc':'',eh='eh'+suffix,ef='ef'+suffix;
  const physical=actor.system[ef],heroic=actor.system[eh];
  if(!(physical.value<beforeEF||result.percent>=100&&heroic.value<beforeEH))return false;
  const resistance=await spellResistance(actor,rule.force,'Magía',{whisper:message.whisper,card:message});
  if(typeof resistance?.success!=='boolean')throw Error('A RM de Morte Anunciada não retornou resultado.');
  if(resistance.success)return false;
  if(![physical.value,physical.max,heroic.value,heroic.max].every(Number.isFinite))throw Error('Confira a EH e a EF da vítima.');
  const mark=weapon.actor.effects.find(effect=>{
    const profile=timer(effect)?.weaponEnchantment;
    return !effect.disabled&&profile?.kind==='pronouncement'&&profile.id===weapon.id&&profile.targetUuid===actor.uuid;
  });
  const spell=await fromUuid(rule.spellUuid);
  if(!mark||!spell)return false;
  await mark.delete();
  const losses={eh:Math.min(Math.max(0,heroic.value),Math.floor(heroic.max*rule.eh/100)),ef:Math.floor(physical.max*rule.ef/100)};
  await actor.update(applyAmuletLoss(actor,{['system.'+eh+'.value']:heroic.value-losses.eh,['system.'+ef+'.value']:physical.value-losses.ef}));
  await applyMarker(actor,spell,{
    reviewedLevel:rule.level,effectName:'Morte Anunciada · penalidade',useKey:'morte-anunciada-penalidade',
    duration:rule.penaltyTurns??5,unit:'rounds',combatModifier:-rule.penalty,skillModifier:-rule.penalty,
    effectNote:'Perda de '+losses.eh+' EH e '+losses.ef+' EF. A recuperação desses pontos segue a regra normal.'
  },target,message.id,message.whisper);
  await ChatMessage.create({whisper:message.whisper,content:'<p>Morte Anunciada · '+escape(target.name)+' perdeu '+losses.eh+' EH e '+losses.ef+' EF.</p>'});
  return true;
}

export async function resolveGroupCurse({item,c,scene,targetIds,record,message,karmaCost,applyMarker,pay}){
  const tokens=targetIds.map(id=>scene.tokens.get(id));
  const matching=tokens.filter(token=>normalize(token?.name)===normalize(record?.subject?.split(' / ')[0]));
  if(matching.length!==1||!karmaCost)throw Error('Marque as pessoas envolvidas e identifique a vítima principal pelo nome exato.');
  const primary=matching[0],path='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[path]:'running'});
  try{
    await pay(item.actor,karmaCost);
    const affected=[];
    for(const target of [primary,...tokens.filter(token=>token!==primary)]){
      const result=await spellResistance(target.actor,karmaCost.force,'Magía',{whisper:message.whisper,card:message,token:target});
      if(typeof result?.success!=='boolean')throw Error('A RM de Maldições não retornou resultado.');
      if(result.success){if(target===primary)break;continue;}
      await applyMarker(target.actor,item,{...c,effectName:target===primary?'Maldições 6':'Maldições 6 · influência',
        effectNote:c.effectNote},target.object,message.id,message.whisper);
      affected.push(target.name);
    }
    await message.update({[path]:'done',content:'<p>Maldições 6 · '+(affected.map(escape).join(', ')||'a vítima resistiu')+'.</p>'});
  }catch(error){await message.update({[path]:'interrupted'});throw error;}
}

