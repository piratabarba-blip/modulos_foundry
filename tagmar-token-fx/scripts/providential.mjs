import {lodgedArrowPenalty} from './ritos-de-combate.mjs';
import {wrathPersuasion} from './ira-divina.mjs';
import {pactTraining} from './pactos.mjs';
import {houndPerceptionColor} from './feras-de-combate.mjs';
import {goldenPerceptionColor,goldenSkillTotal} from './poderes-draconianos.mjs';
import {campfireSkillColor} from './segredos-da-fogueira.mjs';
import {ancestralRank} from './ancestral-treino.mjs';
import {spiritTraining} from './espirito-treino.mjs';
import {assimilatedTraining} from './assimilated.mjs';
import {temporarySkillCopy} from './forma-e-mimetismo.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const trainingFlag='flags.'+MODULE_ID+'.spellTimer';
const deadline=7200,benefit=86400;
const categories=['Habilidade','Tecnica_Combate','Combate'];
const state=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const asleep=actor=>actor.statuses.has('sleep');
const timestamp=timer=>timer.clock==='world'?game.time.worldTime:calendarNow(game);
const escape=value=>foundry.utils.escapeHTML(String(value));
const labels={1:'Bônus de +1',2:'Bônus de +2',4:'Tarefa aperfeiçoada ou aprimoramento',
  6:'Uma graduação provisória',8:'Subir um resultado de ataque'};

const eligible=item=>categories.includes(item.type)&&
  (item.type!=='Combate'||item.system.tipo&&!['MAG','CURA'].includes(item.system.tipo)&&!item.flags?.tagmarSync?.healingMode);
const checks=(item,tier)=>eligible(item)&&(tier===6?Number(item.system.nivel)===0:
  Number(item.system.nivel)>0&&(tier!==8||item.type==='Combate')&&(tier!==4||item.type!=='Combate'));

export function providentialFields(rule,item){
  if(!rule.providential)return '';
  const recipient=[...game.user.targets][0]?.actor??item.actor;
  const items=recipient.items.filter(eligible).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  const tiers=rule.reviewedLevel===10?[1,2,4,6,8]:[rule.reviewedLevel];
  const selections=Array.from({length:rule.reviewedLevel===10?2:1},(_,i)=>{
    const inputs=tiers.map(tier=>'<optgroup label="'+escape(labels[tier])+'">'+items.filter(doc=>checks(doc,tier))
      .map(doc=>'<option value="'+tier+':'+escape(doc.id)+'">'+escape(doc.name)+'</option>').join('')+'</optgroup>').join('');
    return '<label>Instrução '+(i+1)+' para '+escape(recipient.name)+'<select data-providential-choice><option value="">Escolha</option>'+inputs+
      '</select></label><label data-providential-details-row hidden>Qual tarefa ou aprimoramento?<input maxlength="180" data-providential-details></label>';
  });
  return '<div data-providential-form>'+selections.join('')+'</div>';
}

export function readProvidentialFields(row){
  const choices=[...row.querySelectorAll('[data-providential-choice]')];
  const details=[...row.querySelectorAll('[data-providential-details]')];
  return choices.map((field,i)=>({value:field.value,details:details[i].value.trim()}));
}

export function validateTraining(actor,level,input){
  const tiers=level===10?[1,2,4,6,8]:[level],count=level===10?2:1;
  if(!Array.isArray(input)||input.length!==count)throw Error('Escolha '+count+' instrução(ões) para o sonho.');
  return input.map(row=>{
    const [tierText,id]=String(row?.value??'').split(':');
    const tier=Number(tierText),item=actor.items.get(id);
    if(!tiers.includes(tier)||!item||!checks(item,tier))throw Error('Escolha uma instrução disponível na ficha do beneficiário.');
    const details=String(row.details??'').trim();
    if(tier===4&&(!details||details.length>180))throw Error('Descreva a tarefa aperfeiçoada ou o aprimoramento.');
    return {id:item.id,name:item.name,type:item.type,tier,...(tier===4?{details}:{})};
  });
}

export async function queueTraining(actor,item,c,token,message,choices,applyMarker){
  const clock=calendarNow(game)===null?'world':'tagmar';
  const began=asleep(actor)?timestamp({clock}):null;
  await applyMarker(actor,item,{...c,markerKey:'providential',effectName:'Sonho Providencial · Aguardando descanso',
    effectCondition:'Duas horas de sono e despertar',effectNote:'Durante o sono que prepara as instruções, não se recupera Karma.'},
    token.object,message.id,message.whisper,{clock,providential:{phase:'waiting',began,choices}});
}

export function blocksProvidentialKarma(actor){
  return asleep(actor)&&actor.effects.some(effect=>!effect.disabled&&state(effect)?.providential?.phase==='waiting');
}

import {griefAttack} from './lagrimas-de-nil.mjs';
import {animalTrainingBonus} from './animal-bonds.mjs';
import {dominationSkillNote} from './dominacao-animal.mjs';

import {nourishmentTraining,youthCombat} from './poceiro.mjs';
import {metalClimbBonus} from './membros-metalicos.mjs';
import {camouflagePenalty} from './fera-das-sombras.mjs';
import {wildTrainingAdjustment} from './bencao-selvagem.mjs';
import {bloodFurySkillNote} from './furia-de-sangue.mjs';
import {traditionGroupRank,traditionRollValue} from './tradicao-tatuagem.mjs';
import {furorDefenseColumn,furorDefenseNote} from './furor-vigoroso.mjs';

export function providentialTraining(item,target=undefined){
  const result={bonus:0,trained:false,step:0,details:[]};
  if(!item?.actor)return result;
  const marked=target===undefined?Array.from(game.user?.targets??[]):[];
  const opponent=target===undefined&&marked.length===1?marked[0].actor:target;
  const adjustment=wildTrainingAdjustment(item,opponent)+(item.type==='Tecnica_Combate'?furorDefenseColumn(item,opponent):0);
  result.bonus=animalTrainingBonus(item)+adjustment+camouflagePenalty(item,opponent)+metalClimbBonus(item)+nourishmentTraining(item,opponent)+griefAttack(item,opponent)+
    (item.type==='Combate'&&item.system.tipo&&item.system.tipo!=='MAG'?youthCombat(item.actor).column:0);
  if(asleep(item.actor))return result;
  const pact=pactTraining(item);
  result.bonus+=pact.bonus+wrathPersuasion(item,opponent)+lodgedArrowPenalty(item);
  result.trained=pact.trained;
  result.step=pact.step;
  for(const effect of item.actor.effects){
    const at=state(effect);
    if(effect.disabled||at?.expired||at?.providential?.phase!=='active'||timestamp(at)>=at.endsAt)continue;
    for(const choice of at.providential.choices.filter(row=>row.id===item.id)){
      if([1,2].includes(choice.tier))result.bonus+=choice.tier;
      else if(choice.tier===4)result.details.push(choice.details);
      else if(choice.tier===6)result.trained=true;
      else if(choice.tier===8)result.step++;
    }
  }
  const memory=assimilatedTraining(item);
  const spirit=spiritTraining(item),rank=Math.max(memory.rank,spirit.rank,ancestralRank(item));
  result.column=spirit.column===null?memory.column:Math.max(memory.column??0,spirit.column);
  result.bonus+=memory.weapon+spirit.bonus;
  if(rank){
    const startsAtZero=Number(item.system.nivel)<=0&&!result.trained;
    result.bonus+=rank-(startsAtZero?1:0);
    if(startsAtZero)result.trained=true;
  }
  if(Number.isFinite(result.column)){result.trained=true;result.column+=adjustment;}
  const groupRank=traditionGroupRank(item);
  const known=Number(item.system.nivel)||0;
  if(groupRank>known&&!Number.isFinite(result.column)){
    const fallback=known>0?known:1;
    result.bonus+=Math.max(0,groupRank-fallback-Math.max(0,result.bonus));
    if(known<=0)result.trained=true;
  }
  const ritualBonus=traditionRollValue(item);
  if(ritualBonus)result.bonus+=Math.max(0,ritualBonus-Math.max(0,result.bonus));
  temporarySkillCopy(item,result);
  result.column=goldenSkillTotal(item,result.column);
  if(Number.isFinite(result.column))result.trained=true;
  return result;
}

export function providentialColor(item,color){
  const colors=['branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
  const index=colors.indexOf(color),step=providentialTraining(item).step;
  return houndPerceptionColor(item,goldenPerceptionColor(item,campfireSkillColor(item,step&&index>=0?colors[Math.min(index+step,colors.length-1)]:color)));
}

export function providentialNotes(item){
  return providentialTraining(item).details.map(text=>'<p><strong>Sonho Providencial</strong> · '+escape(text)+'</p>').join('')+dominationSkillNote(item)+bloodFurySkillNote(item)+furorDefenseNote(item,game.user?.targets?.size===1?[...game.user.targets][0].actor:null);
}

async function reconcile(actor){
  for(const effect of actor.effects){
    const timer=state(effect),training=timer?.providential;
    if(!training||effect.disabled||timer.expired)continue;
    if(training.phase==='active'){
      if(asleep(actor))await effect.delete();
      continue;
    }
    const now=timestamp(timer);
    if(!Number.isFinite(now))continue;
    if(asleep(actor)){
      if(!Number.isFinite(training.began))await effect.update({[trainingFlag+'.providential.began']:now});
      continue;
    }
    if(!Number.isFinite(training.began))continue;
    if(now-training.began<deadline){await effect.update({[trainingFlag+'.providential.began']:null});continue;}
    const note=training.choices.map(choice=>labels[choice.tier]+' · '+choice.name+(choice.details?' · '+choice.details:'')).join('\n');
    await effect.update({name:'Sonho Providencial · Instruções recebidas',[trainingFlag+'.providential.phase']:'active',
      [trainingFlag+'.endsAt']:now+benefit,[trainingFlag+'.condition']:null,[trainingFlag+'.note']:note,
      'duration.startTime':game.time.worldTime,'duration.seconds':benefit});
  }
}

export function registerProvidential(enqueue,primary){
  const watch=actor=>{
    if(primary()?.id===game.user.id&&actor?.effects?.some(effect=>state(effect)?.providential))
      enqueue(()=>reconcile(actor));
  };
  Hooks.once('ready',()=>{
    if(primary()?.id!==game.user.id)return;
    const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
    for(const scene of game.scenes)for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
    for(const actor of actors.values())watch(actor);
  });
  Hooks.on('createActiveEffect',effect=>watch(effect.parent));
  Hooks.on('updateActiveEffect',effect=>watch(effect.parent));
  Hooks.on('deleteActiveEffect',effect=>watch(effect.parent));
  Hooks.on('updateActor',watch);
}
