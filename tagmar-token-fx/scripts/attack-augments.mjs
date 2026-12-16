import {serenityAttackEffect} from './serenidade.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {perfectionAugment} from './perfeicao-effects.mjs';

const weapon=item=>item.type==='Combate'&&item.actor&&!['','MAG'].includes(item.system.tipo);

export function weaponAugments(item){
  if(!weapon(item))return [];
  const timed=Array.from(item.actor.effects).flatMap(effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer');
    if(!state||state.expired||effect.disabled||effect.isSuppressed)return [];
    const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
    if(Number.isFinite(state.endsAt)&&Number.isFinite(now)&&state.endsAt<=now)return [];
    const claw=state.clawAttack;
    const independent=claw&&claw.name.trim().localeCompare(item.name.trim(),'pt-BR',{sensitivity:'base'})===0?[{effect,rule:{baseDamage:claw.damage}}]:[];
    if(state.secondStrike?.enabled&&!item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode)
      independent.push({effect,rule:{secondStrike:state.secondStrike}});
    let rule=state.attackAugment;
    // Efeitos criados antes da automação já guardam o nível escolhido.
    if(!rule && /^Chuva de Flechas(?: \(CR\))?(?: \d+)?$/iu.test(effect.name)){
      const bonus={5:5,9:10}[state.effectLevel];
      if(bonus)rule={bowOnly:true,column:bonus,damage:bonus};
    }
    if(!rule||rule.disabled)return independent;
    if(rule.attackName&&rule.attackName.trim().localeCompare(item.name.trim(),'pt-BR',{sensitivity:'base'})!==0)return independent;
    if(rule.bowOnly&&!['PmA','PpA','Arco'].includes(item.system.tipo))return independent;
    if(rule.charge&&!/^(presas?|marfins?)$/iu.test(item.name.trim()))return independent;
    if(rule.weaponId&&rule.weaponId!==item.id)return independent;
    const round=state.attackAugmentRound;
    if(round&&(game.combat?.id!==round.id||game.combat.round!==round.round))return independent;
    return [...independent,{effect,rule}];
  });
  const serene=serenityAttackEffect(item);
  if(serene)timed.push({effect:serene,rule:{mundane:true}});
  const perfection=perfectionAugment(item);
  return perfection?[...timed,perfection]:timed;
}

export function checkAugmentRound(item,rule){
  if(!rule?.once||!rule.roundOnly||!game.combat?.started)return;
  const already=item.actor.effects.some(effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer'),round=state?.attackAugmentRound;
    return state?.source===item.uuid&&round?.id===game.combat.id&&round.round===game.combat.round;
  });
  if(already)throw Error('Este efeito já foi evocado nesta rodada.');
}

export function attackColumnAddition(augments){
  return augments.reduce((total,{rule})=>total+(rule.column??0),0);
}

export function attackDamageAddition(augments,item,result){
  if(result.critical||result.percent<=0)return 0;
  const combatColor=['amarelo','laranja','vermelho','azul','roxo'].indexOf(result.color);
  const aura=Number(item.actor.system.atributos?.AUR)||0;
  return augments.reduce((total,{rule})=>{
    const extra=rule.byColor?.[Math.min(combatColor,3)]??0;
    return total+extra+(rule.damage??0)+(rule.addAura?aura:0);
  },0);
}

export async function spendAttackAugments(augments){
  for(const {effect,rule} of augments){
    if(rule.once)await effect.update({disabled:true,['flags.'+MODULE_ID+'.spellTimer.expired']:true});
  }
}

export function maxSpellWeight(weight,targets){
  if(!weight)return;
  for(const {actor,name} of targets){
    const value=Number(String(actor.system.peso??'').trim().replace(',','.').replace(/\s*kg$/i,''));
    if(!Number.isFinite(value)||value<=0)throw Error('Confira o peso de '+name+' na ficha.');
    if(value>weight)throw Error(name+' ultrapassa o limite de '+weight+' kg deste efeito.');
  }
}
