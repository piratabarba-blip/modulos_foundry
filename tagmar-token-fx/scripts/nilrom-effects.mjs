import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {rollSkillRank} from './seducao-effects.mjs';

import {curseRule} from './curse-editor.mjs';
import {catalogueSpellData} from './catalogue-spell-data.mjs';
const grades=['','Rotineiro','Fácil','Médio','Difícil','Muito difícil','Absurdo','Impossível'];
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const esc=value=>foundry.utils.escapeHTML(String(value));
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const ef=actor=>actor?.system[actor.type==='NPC'?'ef_npc':'ef'];
const status='flags.'+MODULE_ID+'.castRequest.status';
const busy=new Set();
const defensive=new Set(['aparar','esquiva','combate com escudo','postura defensiva','defletir ataque']);
const state=(actor,kind)=>actor?.effects?.find(effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired&&timer(effect)?.creatureState?.kind===kind);

export function nilromPower(actor){
  return actor?.type==='NPC'&&actor.items.find(item=>item.type==='Magia'&&fold(item.name)==='<nilroml efeitos especiais>'&&
    spellFingerprint(item.system.efeito?.trim()||item.system.descricao)==='695:9e1b790e0dc392e6');
}

export function heldMelee(item,source,target){
  if(item.type!=='Combate'||item.system.tipo==='MAG'||item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return false;
  const name=fold(item.name);
  if(/\b(arco|besta|funda|zarabatana|arremess[oa]|mordida|garra[s]?|chifre[s]?|cauda|soco|chute|punho|tentaculo[s]?|desarmado)\b/u.test(name))return false;
  if(item.actor.type==='NPC'&&!/\b(espada|montante|maca|machado|lanca|martelo|adaga|punhal|clava|bastao|foice|sabre|alabarda|azagaia|tridente|cimitarra|florete|rapieira)\b/u.test(name))return false;
  if(!source||!target||source.parent?.id!==target.parent?.id)return true;
  const scene=target.parent,dx=Math.max(0,source.x-target.x-target.width*scene.grid.size,target.x-source.x-source.width*scene.grid.size);
  const dy=Math.max(0,source.y-target.y-target.height*scene.grid.size,target.y-source.y-source.height*scene.grid.size);
  return Math.hypot(dx,dy)*scene.grid.distance/scene.grid.size<=scene.grid.distance&&
    Math.abs(source.elevation-target.elevation)<=scene.grid.distance;
}

export const nilromGrip=actor=>{
  const e=state(actor,'nilrom-grip');
  return !!e&&timer(e).creatureState.fx?.spells!==false;
};
export const nilromOption=(actor,key)=>{
  const e=state(actor,'nilrom-rage');
  return e?(timer(e).creatureState.fx?.[key]??({column:3,negative:10,fear:true,pain:true,defense:true})[key]):0;
};
export const nilromRage=actor=>Boolean(state(actor,'nilrom-rage'));
export const nilromFuryDefense=item=>item.type==='Tecnica_Combate'&&nilromOption(item.actor,'defense')&&defensive.has(fold(item.name));

async function strengthRank(actor,whisper){
  const column=Math.max(-7,Number(actor.system.valor_teste?.FOR));
  const table=game.tagmar.tabela_resol;
  if(!Number.isSafeInteger(column)||column>200)throw Error('Confira a Força do atacante.');
  const parts=column<=20?[column]:[...Array(Math.floor(column/20)).fill(20),...(column%20?[column%20]:[])];
  const rank={verde:0,branco:1,amarelo:2,laranja:3,vermelho:4,azul:5,roxo:6,cinza:7};
  let best=0;
  for(const part of parts){
    const roll=await new Roll('1d20').evaluate();
    const color=table.find(row=>row[0]===part)?.[roll.total];
    if(!Object.hasOwn(rank,color))throw Error('Resultado de Força inválido.');
    best=Math.max(best,rank[color]);
    await roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),whisper,flavor:'Nilrom · teste de Força · '+color});
  }
  return best;
}

async function rage(actor,power,token,id,whisper,applyMarker,fx){
  if(nilromRage(actor))return false;
  const health=ef(actor);
  if(!fx&&(!health||health.max<=0||health.value>health.max/2||health.value< -10))return false;
  const combat=game.combats.find(fight=>fight.started&&fight.scene?.id===token.parent.id&&
    fight.combatants.some(entry=>entry.tokenId===token.id));
  return applyMarker(actor,power,{reviewedLevel:1,effectName:'Nilrom · Fúria',useKey:'nilrom-rage',
    effectCondition:'Até encerrar a Fúria',nonmagicalPower:true,
    creatureState:{kind:'nilrom-rage',combatId:combat?.id,...(fx?{fx}:{})},
    effectNote:fx?'Fúria de +'+fx.column+' coluna(s), luta até −'+fx.negative+' EF.':'Fúria: +3 colunas, imunidade a medo e dor, luta até −10 EF. Ataca a cada rodada. A mestragem decide a conduta quando os inimigos forem derrotados.'
  },token.object,id,whisper);
}

export async function nilromAfterHit(weapon,source,target,beforeEF,message,applyMarker){
  const actor=target.actor,power=nilromPower(actor);
  if(!power||!Number.isFinite(beforeEF)||ef(actor).value>=beforeEF)return null;
  const base=catalogueSpellData['<nilroml efeitos especiais>']?.['695:9e1b790e0dc392e6'];
  const modes=fxEnabled()?curseRule(power,base)?.levels?.[1]?.variants:null;
  const f=modes?.rage.nilFx,g=modes?.grip.nilFx,limit=ef(actor).max*(f?.threshold??50)/100;
  const raging=f?.auto!==false&&beforeEF>limit&&ef(actor).value<=limit&&ef(actor).value>=-(f?.negative??10)&&
    await rage(actor,power,target,message.id,message.whisper,applyMarker,f);
  if(g?.react===false||!heldMelee(weapon,source,target)||ef(actor).value< -(f?.negative??10)||state(weapon.actor,'nilrom-grip'))return raging?'Nilrom entrou em Fúria.':null;
  return hold(power,target,weapon.actor,source,message,applyMarker,g,raging,weapon);
}

async function hold(power,target,attacker,source,message,applyMarker,fx,raging=false,weapon=null){
  const actor=power.actor,whisper=message.whisper;
  const save=fx?.test===false?{success:false}:await attacker._rollResistencia(fx?.force??15,'Física',{whisper});
  if(typeof save?.success!=='boolean')throw Error('O teste de RF contra o Nilrom não retornou resultado.');
  if(save.success)return raging?'Nilrom entrou em Fúria.':null;
  await applyMarker(attacker,power,{reviewedLevel:1,effectName:'Nilrom · mão e arma presas',useKey:'nilrom-grip',
    effectCondition:'Até se libertar',nonmagicalPower:true,blocksWeaponAttacks:fx?.attacks??true,
    creatureState:{kind:'nilrom-grip',source:actor.uuid,sourceToken:target.uuid,weapon:weapon?.uuid??null,...(fx?{fx}:{})},
    effectNote:'Para se libertar, use Escapar '+grades[fx?.escape??5]+' ou Força '+grades[fx?.strength??6]+'.'
  },source?.object,message.id,whisper);
  const grip=state(attacker,'nilrom-grip');
  if(grip)await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:attacker,token:source}),whisper,
    content:'<p>'+esc(attacker.name)+' teve a mão e a arma presas pelo Nilrom.</p>'+
      '<button type="button" data-nilrom-escape="skill">Escapar · '+grades[fx?.escape??5]+'</button> '+
      '<button type="button" data-nilrom-escape="strength">Força · '+grades[fx?.strength??6]+'</button>',
    flags:{[MODULE_ID]:{nilromGrip:grip.uuid}}});
  return raging?'Nilrom entrou em Fúria e prendeu a arma e a mão.':'Nilrom prendeu a arma e a mão.';
}

async function finishRage(effect){
  const actor=effect.parent;
  await effect.delete();
  if(ef(actor)?.value<0&&!actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))
    await actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
}

export async function resolveNilromPower({item,c,source,target,message,applyMarker}){
  const actor=item.actor;
  if(c.nilromMode==='grip'||c.nilromMode==='free'){
    if(!target?.actor||target.actor.uuid===actor.uuid)throw Error('Marque outro token.');
    const grip=state(target.actor,'nilrom-grip');
    let text;
    if(c.nilromMode==='free'){
      if(!grip||timer(grip).creatureState.source!==actor.uuid)throw Error('Esta vítima não está presa por este Nilrom.');
      await grip.delete();text='Vítima solta.';
    }else{
      if(grip)throw Error('A vítima já está presa.');
      text=await hold(item,source,target.actor,target,message,applyMarker,c.nilFx)??'A vítima resistiu.';
    }
    return message.update({[status]:'done',content:'<p>'+text+'</p>'});
  }
  if(c.nilromMode==='rage'){
    if(!await rage(actor,item,source,message.id,message.whisper,applyMarker,c.nilFx))
      throw Error(c.nilFx?'A Fúria já está ativa.':'A Fúria começa com até metade da EF e só pode ser ativada uma vez por vez.');
  }else{
    const effect=state(actor,'nilrom-rage');
    if(!effect)throw Error('O Nilrom está fora da Fúria.');
    await finishRage(effect);
  }
  await message.update({[status]:'done',content:c.nilromMode==='rage'?'<p>Nilrom entrou em Fúria.</p>':'<p>Fúria do Nilrom encerrada.</p>'});
}

export function registerNilrom(enqueue,primary){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const uuid=message.getFlag(MODULE_ID,'nilromGrip');
    if(!uuid)return;
    for(const button of html.querySelectorAll('[data-nilrom-escape]')){
      button.addEventListener('click',async()=>{
        if(busy.has(uuid))return;
        busy.add(uuid);
        try{
          const grip=await fromUuid(uuid),actor=grip?.parent;
          if(!actor?.isOwner||state(actor,'nilrom-grip')?.uuid!==uuid)throw Error('A ficha precisa estar sob seu controle e com a mão presa.');
          const strength=button.dataset.nilromEscape==='strength';
          const skill=actor.items.find(item=>item.type==='Habilidade'&&fold(item.name)==='escapar');
          if(!strength&&!skill)throw Error('Escapar não está cadastrado nesta ficha. Use a opção Força.');
          const score=strength?await strengthRank(actor,message.whisper):await rollSkillRank(skill);
          const fx=timer(grip).creatureState.fx;
          if(score>=(strength?(fx?.strength??6):(fx?.escape??5)))await grip.delete();
          else ui.notifications.info('O Nilrom ainda mantém a arma e a mão presas.');
        }catch(error){ui.notifications.warn(error.message);}
        finally{busy.delete(uuid);}
      });
    }
  });
  const endFight=fight=>{
    if(primary()?.id!==game.user.id)return;
    for(const actor of new Map(fight.combatants.filter(row=>row.actor).map(row=>[row.actor.uuid,row.actor])).values()){
      const effect=state(actor,'nilrom-rage');
      if(effect&&timer(effect).creatureState.fx?.finish!==false&&timer(effect).creatureState.combatId===fight.id)void enqueue(()=>finishRage(effect));
    }
  };
  Hooks.on('deleteCombat',endFight);
  Hooks.on('updateCombat',fight=>{if(!fight.started)endFight(fight);});
}
