import {MODULE_ID} from './core.mjs';
import {bloodFuryEffect} from './furia-de-sangue.mjs';

const fold=name=>String(name??'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
const defenses=new Set(['aparar','desviar','egide']);

export function furorState(actor){
  return bloodFuryEffect(actor)?.getFlag(MODULE_ID,'spellTimer')?.bloodFury?.furor??null;
}

export function findFuryForFuror(actor,level){
  const spells=actor.items.filter(item=>item.type==='Magia'&&fold(item.name)==='furia de sangue')
    .sort((a,b)=>Number(b.system.nivel)-Number(a.system.nivel));
  const item=spells.find(document=>Number(document.system.nivel)>=level);
  if(!item)throw Error('A ficha precisa conhecer Fúria de Sangue no nível escolhido.');
  return item;
}

export const furorOverflow=actor=>furorState(actor)?.overflow??(Number(furorState(actor)?.level)>=3);
export const furorDisarmImmune=actor=>furorState(actor)?.disarm??(Number(furorState(actor)?.level)>=3);
export const furorFearImmune=actor=>furorState(actor)?.fear??Boolean(furorState(actor));

export function furorAttackRelief(actor,penalty){
  const state=furorState(actor);
  return (state?.relief??state?.level===5)?Math.min(state.force*(state.perFA??1),Math.max(0,penalty)):0;
}

export function furorDefenseColumn(item,attacker){
  const state=furorState(attacker);
  if(!(state?.defense??state?.level===5)||!['Tecnica_Combate','Magia'].includes(item.type)||!defenses.has(fold(item.name)))return 0;
  return -state.defensePenalty*(state.perTotal??1);
}

export function furorDefenseNote(item,attacker){
  const penalty=furorDefenseColumn(item,attacker);
  return penalty?'<p><strong>Furor Vigoroso</strong> · '+penalty+' colunas para tentar reduzir ou anular o dano.</p>':'';
}
