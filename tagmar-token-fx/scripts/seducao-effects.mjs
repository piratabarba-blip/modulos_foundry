import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {spellWard} from './protecao.mjs';
import {validLivingTarget} from './attack-aftermath.mjs';
import {spectralSensoryImmunity} from './aura-espectral.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const eligible=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=text=>foundry.utils.escapeHTML(String(text));
const status='flags.'+MODULE_ID+'.castRequest.status';
const context=new Map();
const ranks={verde:0,branco:1,amarelo:2,laranja:3,vermelho:4,azul:5,roxo:6,cinza:7};
const grades=['','Rotineiro','Fácil','Médio','Difícil','Muito Difícil','Absurdo','Impossível'];

export function seductionDifficulty(original,rule){
  if(!Number.isInteger(original)||!grades[original])throw Error('Selecione a dificuldade original da habilidade.');
  return original===7?(rule.reduction===5?5:7):Math.max(1,original-rule.reduction);
}

export const skillRankInProgress=skill=>context.has(skill.uuid);
export async function rollSkillRank(skill,operation){
  if(context.has(skill.uuid))throw Error('O teste anterior desta habilidade está em andamento.');
  const current={best:-1};
  context.set(skill.uuid,current);
  try{
    if(operation)await operation();
    else if(skill.type==='Tecnica_Combate')await skill.rollTecnica_Combate();
    else await skill.rollHabilidade();
    return current.best;
  }
  finally{context.delete(skill.uuid);}
}

export function registerSeduction(){
  const proto=CONFIG.Item.documentClass?.prototype,original=proto?.evalHab;
  if(!original||original.tagmarSeduction)return;
  function evaluate(color,...args){
    const current=context.get(this.uuid);
    if(current&&Object.hasOwn(ranks,color))current.best=Math.max(current.best,ranks[color]);
    return original.call(this,color,...args);
  }
  evaluate.tagmarSeduction=true;
  proto.evalHab=evaluate;
  const technique=proto.tecnicaToChat;
  if(technique)proto.tecnicaToChat=function (color,...args){
    const current=context.get(this.uuid);
    if(current&&Object.hasOwn(ranks,color))current.best=Math.max(current.best,ranks[color]);
    return technique.call(this,color,...args);
  };
}

function paralysis(target){
  return target?.effects?.filter(effect=>eligible(effect)&&timer(effect)?.seduction?.kind==='paralysis')??[];
}

export function hasParalyzingSeduction(target){return paralysis(target).length>0;}

export function verifySeductionAttack(source,targets){
  if(targets.some(target=>paralysis(target?.actor).some(effect=>timer(effect).seduction.caster===source.uuid)))
    throw Error('Enquanto a Sedução paralisante durar, o evocador não pode atacar esse alvo.');
}

export async function endSeductionForAttack(targets){
  for(const {actor} of targets.filter(token=>token?.actor)){
    const ids=paralysis(actor).map(effect=>effect.id);
    if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
  }
}

export async function resolveSeduction({item,c,target,message,request,sender,karma,pay,applyMarker}){
  const actor=target?.actor,rule=c.seduction;
  if(!actor||item.actor.uuid===actor.uuid||!validLivingTarget(actor)||actor.flags?.tagmarSync?.categoryCode==='AN')
    throw Error('Escolha um alvo de raça civilizada, a até 10 metros.');
  if(!karma)throw Error('Informe o Karma da evocação.');
  const skill=rule.skill?item.actor.items.find(item=>item.type==='Habilidade'&&fold(item.name)===fold(rule.skill)):null;
  if(rule.skill&&!skill)throw Error('Adicione '+rule.skill+' à ficha para fazer o teste.');
  const reduced=rule.skill?seductionDifficulty(request.amount,rule):null;
  const compatibility=fold(request.record?.subject);
  if(rule.compatibility&&!['sim','nao'].includes(compatibility))throw Error('Informe Sim ou Não conforme a decisão da mestragem.');
  const whisper=target.hidden?game.users.filter(u=>u.isGM).map(u=>u.id):[...message.whisper];
  const finish=content=>message.update({[status]:'done',content:'<p><strong>'+esc(item.name+' '+c.reviewedLevel)+'</strong> · '+esc(content)+'</p>'});
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  if(spellWard(actor,item,c)||spectralSensoryImmunity(actor,{name:'Amizade'},{})){
    await finish('O alvo é imune ao efeito.');
    return;
  }
  if(rule.skill){
    const result=reduced===7?-1:await rollSkillRank(skill);
    const note=grades[request.amount]+' → '+grades[reduced];
    await finish(rule.skill+' · '+note+(result<0?'.':result>=reduced?' · conseguiu.':' · falhou.'));
    return;
  }
  const result=await spellResistance(actor,karma.force,'Magía',{whisper});
  if(typeof result?.success!=='boolean')throw Error('Confira o resultado da RM.');
  if(result.success||rule.compatibility&&compatibility==='nao'){
    await finish(result.success?'O alvo passou na RM.':'O encanto se interrompeu.');
    return;
  }
  const immobilized=rule.kind==='paralysis';
  await applyMarker(actor,item,{
    ...c,effectName:item.name+' '+c.reviewedLevel+' · '+(immobilized?'paralisia':'influência'),markerKey:'sedução:'+item.actor.uuid,
    seduction:{kind:rule.kind,caster:item.actor.uuid},
    ...(immobilized?{conditionStatus:'stunned',blocksMovement:true,blocksWeaponAttacks:true,blocksSpells:true,blocksTraining:true}:{})
  },target.object??target,message.id,whisper);
  await finish(immobilized?'Alvo paralisado por '+c.duration+' rodadas.':'O alvo fica sob influência por '+c.duration+' hora(s).');
}
