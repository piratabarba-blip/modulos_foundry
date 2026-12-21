import {attackResult} from './cast-rules.mjs';
import {attackToChat} from './attack-chat.mjs';
import {absorbElement} from './elemental-protection.mjs';
import {animationConfiguration,playAnimation} from './jb2a.mjs';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const arc=angles=>{
  if(angles.length<2)return 0;
  angles.sort((a,b)=>a-b);
  const gaps=angles.map((angle,i)=>(angles[i+1]??angles[0]+2*Math.PI)-angle);
  return 2*Math.PI-Math.max(...gaps);
};

export function chooseBreathTargets(dose,source,outcome,attack){
  if(source?.actor?.uuid!==dose.actor.uuid&&outcome===undefined)
    throw Error('Informe o resultado Médio de Malabarismo antes de usar uma dose feita por outra pessoa.');
  const targets=attack&&outcome!=='failure'?[...game.user.targets]:[];
  if(attack&&outcome!=='failure'&&!targets.length)throw Error('Marque os alvos da rajada.');
  const token=dose.actor.getActiveTokens().find(t=>t.controlled)??dose.actor.getActiveTokens()[0];
  return {sceneId:token?.document.parent.id,sourceId:token?.id,targets:targets.map(t=>t.id),outcome};
}

export function breathTargets(dose,recipe,original,request,sender){
  const caster=original?.actor?.uuid===dose.actor.uuid;
  const outcome=request.outcome;
  if(!caster&&!['success','failure'].includes(outcome))
    throw Error('Informe o resultado Médio de Malabarismo.');
  if(!caster&&outcome==='failure'){
    const token=dose.actor.getActiveTokens()[0];
    if(recipe.element!=='karma'&&!token)throw Error('Abra a cena do usuário para aplicar a falha de Malabarismo.');
    return {backfire:true,token};
  }
  const ids=Array.isArray(request.targets)?[...new Set(request.targets)]:[];
  if(!ids.length)return {targets:[]};
  const scene=game.scenes.get(request.sceneId);
  const source=scene?.tokens.get(request.sourceId)?.object;
  const scale=scene?.grid.size/scene?.grid.distance;
  if(!source||source.actor.uuid!==dose.actor.uuid||!canvas.ready||canvas.scene.id!==scene.id||!Number.isFinite(scale)||scale<=0)
    throw Error('Abra a cena do usuário e selecione seu token.');
  const targets=ids.map(id=>scene.tokens.get(id)?.object);
  if(ids.length>recipe.maxTargets)throw Error('Esta dose permite até '+recipe.maxTargets+' alvo(s).');
  if(targets.some(t=>!t?.actor||t.actor.uuid===dose.actor.uuid||t.document.hidden&&!sender.isGM||!recipe.unlimitedRange&&distance(t.center,source.center)>(recipe.range??4)*scale+0.001))
    throw Error('Escolha criaturas visíveis a até '+(recipe.range??4)+' metros do usuário.');
  if(new Set(targets.map(token=>token.actor.uuid)).size!==targets.length)throw Error('Marque um token por ficha.');
  if(targets.some(a=>targets.some(b=>distance(a.center,b.center)>(recipe.spacing??3)*scale+0.001))||
     recipe.halfCircle!==false&&arc(targets.map(t=>Math.atan2(t.center.y-source.center.y,t.center.x-source.center.x)))>Math.PI+0.001)
    throw Error('Confira a posição dos alvos e o espaçamento de '+(recipe.spacing??3)+' m da rajada.');
  return {source,targets};
}

async function reduceDamage(actor,amount,element,token){
  if(element==='karma'){
    const key=actor.type==='NPC'?'karma_npc':'karma';
    const current=actor.system[key]?.value;
    if(!Number.isFinite(current))throw Error('Confira o Karma de '+actor.name+'.');
    const spent=Math.min(Math.max(0,current),amount);
    if(spent)await actor.update({['system.'+key+'.value']:current-spent});
    return spent;
  }
  const reduced=await absorbElement(actor,element,amount);
  if(!reduced.damage)return 0;
  if(!token)throw Error('Abra a cena do token para aplicar o dano da rajada.');
  await actor._aplicarDano({valor:reduced.damage,isCura:false,curaTipo:null,isCritico:false},token);
  return reduced.damage;
}

export async function applyBreath({dose,plan,recipe,original,fa,message}){
  if(!Number.isFinite(fa))throw Error('Esta dose está sem a FA registrada no ritual.');
  if(plan.backfire){
    await reduceDamage(dose.actor,recipe.damage,recipe.element,plan.token);
    return 'Falha no Malabarismo. A rajada se ativou na boca do usuário com dano integral.';
  }
  if(!plan.targets.length)return 'Rajada liberada sem atacar.';
  const hits=[];
  for(const target of plan.targets){
    const roll=await new Roll('1d20').evaluate();
    const result={...attackResult(game.tagmar.tabela_resol,fa,roll.total,recipe.damage),total:fa};
    if(result.color==='branco')Object.assign(result,{damage:0,percent:0});
    if(result.damage>0&&!result.critical){
      const dealt=await reduceDamage(target.actor,result.damage,recipe.element,target);
      if(recipe.element!=='karma')result.absorbed=Math.max(0,result.damage-dealt);
      result.damage=dealt;
    }
    await attackToChat(dose,target,roll,result,{whisper:message.whisper,damageApplied:result.damage>0,requestId:message.id,
      useNativeCard:false,criticalDamageBase:recipe.element==='karma'?0:recipe.damage,damageElement:recipe.element});
    if(result.percent>0||result.color==='cinza')hits.push(target);
  }
  const visual=original&&animationConfiguration(original);
  if(visual?.enabled&&hits.length){
    try{
      await playAnimation(dose,{...visual,mode:recipe.visualMode,file:recipe.visual,timeMode:'animation'},
        {game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:plan.source,user:{isGM:true,targets:new Set(hits)}});
    }catch(error){ui.notifications.warn('Ataque resolvido. O visual ficou indisponível: '+error.message);}
  }
  return plan.targets.length+' alvo(s) · FA '+fa+'.'+(recipe.element==='karma'?' Confira o dano de Karma nos críticos conforme o cartão.':'');
}
