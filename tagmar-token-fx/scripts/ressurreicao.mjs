import {MODULE_ID} from './core.mjs';
import {sacrificeBodyUnavailable} from './sacrificio-vital.mjs';
import {reducedByCruine} from './milagres-decisao.mjs';
import {calendarNow} from './timers.mjs';

const day=86400, yearDays=361, fatalEF=-16;
const defeated=()=>CONFIG.specialStatusEffects?.DEFEATED??'dead';
const efKey=actor=>actor.type==='NPC'?'ef_npc':'ef';
const flag=`flags.${MODULE_ID}.deathRites`;
const stabilization='resurrection-stabilized';
const timerOf=effect=>effect.getFlag(MODULE_ID,'spellTimer');

export function prepareDivineReturnPayment(cost,extra){
  const spent=cost.spent+extra,draw=Math.max(0,spent-cost.available-(cost.seedDraw??0));
  if(draw>(cost.sphere??0)||cost.prepaid)throw Error('Karma insuficiente para o custo adicional de Última Batalha.');
  return {...cost,spent,sphereDraw:draw};
}

export function validateDeathRite(actor,rite,elapsed,level){
  if(!['Personagem','NPC'].includes(actor?.type))throw Error('Marque a ficha da pessoa ou criatura falecida.');
  if(rite.kind==='martyr'&&rite.fx){
    const ef=actor.system[efKey(actor)],stage=Number(actor.system.estagio),battle=actor.getFlag(MODULE_ID,'lastBattle');
    if(!Number.isFinite(ef?.value)||ef.value>fatalEF&&!actor.statuses.has(defeated()))throw Error('Marque uma ficha falecida.');
    if(!Number.isSafeInteger(elapsed)||elapsed<0)throw Error('Confira os dias desde a morte.');
    if(!Number.isInteger(stage)||stage<0||!Number.isFinite(ef.max)||ef.max<=0)throw Error('Confira Estágio e EF máxima na ficha.');
    const loss=rite.loss*Math.floor(elapsed/rite.period);
    return {ef,stage:Math.min(stage,Math.max(rite.min,stage-loss)),restore:Math.ceil(ef.max*rite.pool/100),
      clearBattle:battle?.status==='fallen'};
  }
  if(sacrificeBodyUnavailable(actor))throw Error('O corpo foi levado por Selimom.');
  if(['revive','martyr'].includes(rite.kind)&&reducedByCruine(actor))throw Error('O veredicto de Cruine impede a ressurreição.');
  const ef=actor.system[efKey(actor)];
  if(!Number.isFinite(ef?.value)||ef.value>fatalEF)
    throw Error('Marque um alvo falecido com EF de −16 ou menos.');
  if(!Number.isSafeInteger(elapsed)||elapsed<0)throw Error('Informe o tempo desde a morte.');
  const history=actor.getFlag(MODULE_ID,'deathRites')??{};
  const lastBattle=actor.getFlag(MODULE_ID,'lastBattle');
  if(lastBattle?.status==='fallen'&&(rite.kind==='martyr'||rite.kind==='revive'&&!(level>lastBattle.level)))
    throw Error('Esta morte exige Ressurreição acima do nível '+lastBattle.level+' de Última Batalha.');
  if(rite.kind==='martyr'){
    const stage=Number(actor.system.estagio);
    if(!Number.isInteger(stage)||stage<0||!Number.isFinite(ef.max)||ef.max<=0)
      throw Error('Confira o Estágio e a EF máxima na ficha do alvo.');
    if(rite.maxYears!==null&&elapsed>rite.maxYears*yearDays)throw Error('O alvo morreu há tempo demais para este nível.');
    return {history,ef,stage:Math.max(1,stage-Math.floor(elapsed/yearDays))};
  }
  if(rite.kind==='words'&&history.words)throw Error('As últimas palavras já foram evocadas nesta morte.');
  if(rite.kind==='preserve'&&history.preserve)throw Error('A alma já foi preservada nesta morte.');
  const soul=actor.effects.find(effect=>{
    const timer=timerOf(effect);
    const now=timer?.clock==='world'?game.time.worldTime:calendarNow(game);
    return timer?.markerKey==='resurrection-soul'&&!timer.expired&&!effect.disabled&&Number.isFinite(now)&&now<timer.endsAt;
  });
  if(elapsed>rite.limitSeconds&&!(rite.kind==='revive'&&soul))throw Error('O prazo desde a morte foi excedido.');
  if(rite.kind==='revive'&&ef.value<rite.floor)throw Error('O dano na EF excede o que este nível pode reparar.');
  return {history,ef,soul,lastBattle:rite.kind==='revive'&&lastBattle?.status==='fallen'?lastBattle:null};
}

export async function applyDeathRite({item,target,rite,plan,level,message,applyMarker}){
  const actor=target.actor;
  const marker=(name,config)=>applyMarker(actor,item,{
    effectName:name,reviewedLevel:level,...config
  },target,message.id,message.whisper);
  if(rite.kind==='words'||rite.kind==='preserve'){
    const words=rite.kind==='words';
    await marker(words?'Últimas palavras':'Alma preservada',{
      markerKey:words?'resurrection-words':'resurrection-soul',
      duration:words?2:day,unit:words?'rounds':'seconds',
      effectNote:words?'A mesa decide uma ou duas frases ditas pelo falecido.':'Impede a decomposição e mantém a alma ligada ao corpo por mais 24 horas.'
    });
    await actor.update({[flag]:{...plan.history,[rite.kind]:true}});
    return words?'O falecido pode dizer uma ou duas frases em até duas rodadas.':'Alma preservada por 24 horas.';
  }
  const martyr=rite.kind==='martyr',efPath=`system.${efKey(actor)}.value`;
  if(!martyr){
    await marker('Estabilizado pela Ressurreição',{
      markerKey:stabilization,effectCondition:'Até recuperar a EF ou sofrer um ferimento fatal',
      conditionStatus:'unconscious',blocksSpells:true,blocksWeaponAttacks:true,blocksPhysicalSkills:true,
      effectNote:'Retornou com −15 de EF e está estabilizado. Permanece inconsciente enquanto a EF estiver abaixo de −5.'
    });
  }
  const wasDefeated=actor.statuses.has(defeated());
  if(wasDefeated)await actor.toggleStatusEffect(defeated(),{active:false});
  try{
    await actor.update({[efPath]:martyr?(plan.restore??plan.ef.max):-15,[flag]:null,...(plan.lastBattle||plan.clearBattle?{['flags.'+MODULE_ID+'.-=lastBattle']:null}:{}),...(martyr?{'system.estagio':plan.stage}:{})});
  }catch(error){
    if(wasDefeated&&actor.system[efKey(actor)]?.value<=fatalEF)
      await actor.toggleStatusEffect(defeated(),{active:true});
    throw error;
  }
  const obsolete=actor.effects.filter(effect=>['resurrection-soul','resurrection-words'].includes(timerOf(effect)?.markerKey));
  if(obsolete.length)await actor.deleteEmbeddedDocuments('ActiveEffect',obsolete.map(effect=>effect.id));
  return martyr?'Corpo restaurado, '+(plan.restore??plan.ef.max)+' EF e Estágio '+plan.stage+'. A mesa encerra ferimentos críticos registrados fora da EF.'
    :'Alvo vivo e estabilizado com −15 de EF.';
}

export function registerDeathRites(enqueue,isGM){
  const stabilizationOf=actor=>actor.effects?.find(effect=>
    !effect.disabled&&timerOf(effect)?.markerKey===stabilization);
  Hooks.on('preCreateActiveEffect',(effect,_data,_options,userId)=>{
    const actor=effect.parent;
    if(!actor?.system||userId!==game.user.id||!effect.statuses.has(defeated()))return;
    const ef=actor.system[efKey(actor)]?.value;
    if(ef<0&&ef>fatalEF&&stabilizationOf(actor))return false;
  });
  Hooks.on('updateActor',(actor,changes)=>{
    const path=`system.${efKey(actor)}.value`;
    if(!isGM()||!Object.hasOwn(foundry.utils.flattenObject(changes),path))return;
    const effect=stabilizationOf(actor), value=actor.system[efKey(actor)]?.value;
    if(effect&&(value>=0||value<=fatalEF))void enqueue(()=>effect.delete());
    else if(effect?.statuses.has('unconscious')&&value>=-5)void enqueue(()=>effect.update({statuses:[]}));
    else if(effect&&value<-5&&!effect.statuses.has('unconscious')&&CONFIG.statusEffects.some(status=>status.id==='unconscious'))
      void enqueue(()=>effect.update({statuses:['unconscious']}));
    if(value>=0&&actor.getFlag(MODULE_ID,'deathRites'))void enqueue(()=>actor.unsetFlag(MODULE_ID,'deathRites'));
  });
}
