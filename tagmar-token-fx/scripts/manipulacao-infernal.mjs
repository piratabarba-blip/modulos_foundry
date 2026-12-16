import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {attackResult} from './cast-rules.mjs';

const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const fields='infernalManipulationWalls';
const clock=()=>calendarNow(game)??game.time.worldTime;
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value??''));
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const mark=effect=>timer(effect)?.infernalManipulation;
const rows=scene=>scene.getFlag(MODULE_ID,fields)??[];
const ready=token=>['NPC','Personagem'].includes(token?.actor?.type);
const report=(message,text)=>message.update({[status]:'done',content:'<p>'+esc(text)+'</p>'});
const book=actor=>actor.items.filter(item=>item.type==='Magia'&&!item.getFlag(MODULE_ID,'copiedSpell'));
const rank=item=>Number(item?.system.nivel);
const distance=(scene,a,b)=>Math.hypot(a.x-b.x,a.y-b.y)/(scene.grid.size/scene.grid.distance);
const colors=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];

function active(actor){
  return actor?.effects.find(effect=>{
    const info=timer(effect);
    const stamp=info?.clock==='tagmar'?calendarNow(game):game.time.worldTime;
    return mark(effect)&&!info.expired&&!effect.disabled&&Number.isFinite(stamp)&&stamp<info.endsAt;
  });
}

function phase(scene){
  const combat=game.combats.find(combat=>combat.started&&combat.scene?.id===scene.id);
  const stamp=combat?combat.id+':'+combat.round:'time:'+Math.floor(clock()/15);
  return {stamp,combat,turn:combat?stamp+':'+combat.turn:stamp};
}

function targets(scene,source,ids,rule){
  const chosen=[...new Map(ids.map(id=>scene.tokens.get(id)).filter(ready).map(token=>[token.actor.uuid,token])).values()];
  const start=center(source);
  if(!start||!chosen.length||chosen.some(token=>token.id===source.id||!center(token)||
    distance(scene,start,center(token))>(rule.range??30)+0.001))throw Error('Marque alvos distintos a até '+(rule.range??30)+' m do evocador.');
  for(const [index,first] of chosen.entries())for(const next of chosen.slice(index+1)){
    if(distance(scene,center(first),center(next))>rule.spacing+0.001)
      throw Error('A distância entre quaisquer dois alvos deve ser de até '+rule.spacing+' m.');
  }
  return chosen;
}

async function duel(first,second){
  const line=async column=>{
    const roll=await new Roll('1d20').evaluate();
    return colors.indexOf(attackResult(game.tagmar.tabela_resol,column,roll.total,0).color);
  };
  for(let attempt=0;attempt<20;attempt++){
    const a=await line(first),b=await line(second);
    if(a!==b)return a>b;
    if(first!==second)return first>second;
  }
  throw Error('A disputa empatou repetidamente. Confira a tabela de resolução antes de repetir.');
}

function updateState(effect,state){
  return effect.update({[path+'spellTimer']:{...timer(effect),infernalManipulation:state}},{diff:false,recursive:false});
}

function acrobatics(actor){
  const ability=actor.items.find(item=>item.type==='Habilidade'&&fold(item.name)==='acrobacias');
  return rank(ability)>0?Number(ability.system.total) || rank(ability)+(Number(actor.system.atributos?.AGI)||0):-7;
}

export async function prepareInfernalAction({item,c,scene,source,record,targetIds,sender,message,karma,pay,applyMarker,attackToChat}){
  const actor=item.actor,tier=c.reviewedLevel,rule=c.infernalManipulation,action=c.infernalAction;
  if(action==='evoke'){
    if(rule.wallCost==null&&!['maldicoes','putrefacao'].every(name=>book(actor).some(spell=>fold(spell.name)===name&&rank(spell)>=10)))
      throw Error('Manipulação Infernal exige Maldições 10 e Putrefação 10 na ficha.');
    if(!karma)throw Error('Confira o Karma da evocação.');
    await pay(actor,karma);
    const state={source:source.uuid,tier,itemId:item.uuid,scene:scene.id,started:clock(),fa:karma.force,
      known:rank(item),damage:rule.damage,quota:rule.quota,spacing:rule.spacing};
    await applyMarker(actor,item,{reviewedLevel:tier,markerKey:'infernal-energy',duration:rule.rounds,unit:'rounds',
      effectName:'Manipulação Infernal',effectNote:'Ataque físico ou barreira. Defesa deve ser preparada antes da iniciativa.',
      infernalManipulation:state},source.object,message.id,message.whisper);
    if(rule.sulfurDays!==0)await applyMarker(actor,item,{reviewedLevel:tier,markerKey:'infernal-sulfur',duration:rule.sulfurDays??5,unit:'days',
      effectName:'Manipulação Infernal · cheiro de enxofre',effectNote:'Prazo mínimo se o evocador se limpar constantemente. A mesa decide quando cessa.'},
      source.object,message.id,message.whisper);
    await report(message,'Energia disponível por '+rule.rounds+' rodadas. Alcance de '+(rule.range??30)+' m.');
    return false;
  }
  const effect=active(actor),state=effect&&mark(effect);
  if(state?.tier!==tier||state.scene!==scene.id||state.source!==source.uuid)
    throw Error('Evoque a Manipulação Infernal neste nível e mantenha o token de origem na cena.');
  const selected=targets(scene,source,targetIds,rule);
  const {stamp,combat}=phase(scene);
  const spent=state.turn?.stamp===stamp?state.turn.spent:0;
  if(action==='protect'){
    if(!sender.isGM)throw Error('A mestragem confirma a declaração de proteção antes da iniciativa.');
    if(selected.length>state.quota)throw Error('Máximo de '+state.quota+' alvos na proteção.');
    const declared=combat?combat.id+':'+(combat.round+1):null;
    await updateState(effect,{...state,guard:{actors:selected.map(token=>token.actor.uuid),stamp:declared,answers:{}}});
    await report(message,'Proteção preparada '+(combat?'para a próxima rodada':'para a próxima iniciativa')+'. A disputa ocorre quando energia infernal ameaça um destes alvos.');
    return false;
  }
  if(state.guard?.stamp===stamp||state.guard?.stamp===null)throw Error('A proteção declarada ocupa a rodada.');
  const cost=selected.length*(action==='wall'?(rule.wallCost??2):1);
  if(spent+cost>state.quota)throw Error('A energia restante na rodada não cobre esta escolha.');
  await updateState(effect,{...state,turn:{stamp,spent:spent+cost}});
  if(action==='attack'){
    Object.assign(c,{fa:state.fa,damage:state.damage});
    return true;
  }
  const willing=new Set(String(record?.subject??'').split(',').map(fold));
  const found=[];
  for(const token of selected){
    if(!willing.has(fold(token.name))&&await duel(acrobatics(token.actor),state.known)){
      found.push(token.name+' escapou antes da barreira se fechar');
      continue;
    }
    const extent=Math.max(token.width,token.height)*scene.grid.distance/2;
    if(rule.wallCost==null&&extent>1)throw Error('Confirme com a mesa a energia necessária para cercar criaturas maiores que um humano.');
    const wall={id:message.id+'-'+token.id,owner:actor.uuid,effect:effect.id,spell:item.uuid,
      center:center(token),radius:Math.max(0.75,extent+0.2),force:state.fa,damage:state.damage,whisper:message.whisper,hits:{}};
    await scene.setFlag(MODULE_ID,fields,[...rows(scene),wall]);
    found.push(token.name+' cercado pela energia');
    if(!willing.has(fold(token.name)))await strike(wall,token,attackToChat);
  }
  await report(message,found.join('. ')+'.');
  return false;
}

export async function infernalGuard(item,level,target,scene,castId,whisper){
  if(!['energia infernal','ataque infernal'].includes(fold(item.name)))return false;
  const {stamp}=phase(scene);
  for(const token of scene.tokens){
    if(!ready(token)||token.actor.uuid===item.actor.uuid)continue;
    const effect=active(token.actor),state=effect&&mark(effect),guard=state?.guard;
    if(!guard||(guard.stamp!==null&&guard.stamp!==stamp)||state.scene!==scene.id||!guard.actors.includes(target.actor.uuid))continue;
    const cached=guard.answers[castId+'-'+target.id];
    if(cached===true)return true;
    if(cached===false)continue;
    const enemyLevel=rank(item)||Number(level);
    if(!Number.isSafeInteger(enemyLevel)||enemyLevel<1)continue;
    const success=await duel(state.known,enemyLevel);
    await updateState(effect,{...state,guard:{...guard,stamp,answers:{...guard.answers,[castId+'-'+target.id]:success}}});
    await ChatMessage.create({whisper,content:'<p>'+esc(token.name)+' '+(success?'protegeu ':'tentou proteger ')+esc(target.name)+' com Manipulação Infernal.</p>'});
    if(success)return true;
  }
  return false;
}

async function strike(wall,target,attackToChat){
  const item=await fromUuid(wall.spell),token=target.object;
  if(!item||!token)return;
  const roll=await new Roll('1d20').evaluate(),result={...attackResult(game.tagmar.tabela_resol,wall.force,roll.total,wall.damage),total:wall.force};
  const applied=!result.critical&&result.damage>0;
  if(applied)await target.actor._aplicarDano({valor:result.damage,isCura:false,curaTipo:null,isCritico:false},token);
  await attackToChat(item,token,roll,result,{whisper:wall.whisper,damageApplied:applied,criticalDamageBase:wall.damage,useNativeCard:false});
}

function crosses(scene,wall,from,to){
  if(!from||!to||from.x===to.x&&from.y===to.y)return false;
  const a=distance(scene,from,wall.center),b=distance(scene,to,wall.center);
  if(a<=wall.radius||b<=wall.radius)return Math.min(a,b)<=wall.radius&&Math.max(a,b)>=wall.radius;
  const dx=to.x-from.x,dy=to.y-from.y;
  const t=Math.max(0,Math.min(1,((wall.center.x-from.x)*dx+(wall.center.y-from.y)*dy)/(dx*dx+dy*dy)));
  return distance(scene,{x:from.x+t*dx,y:from.y+t*dy},wall.center)<=wall.radius;
}

export function registerInfernalManipulation(enqueue,isGM,attackToChat){
  const previous=new Map();
  Hooks.on('preUpdateToken',(token,changes)=>{
    if(isGM()&&rows(token.parent).length&&('x' in changes||'y' in changes))previous.set(token.uuid,center(token));
  });
  Hooks.on('updateToken',(token,changes)=>{
    if(!isGM()||!ready(token)||!('x' in changes||'y' in changes))return;
    const from=previous.get(token.uuid),to=center(token),scene=token.parent;
    previous.delete(token.uuid);
    if(!from||!to)return;
    void enqueue(async()=>{
      const {turn}=phase(scene);
      for(const wall of rows(scene)){
        if(wall.hits[token.id]===turn||!crosses(scene,wall,from,to))continue;
        const actor=await fromUuid(wall.owner);
        if(active(actor)?.id!==wall.effect)continue;
        await scene.setFlag(MODULE_ID,fields,rows(scene).map(row=>row.id===wall.id?{...row,hits:{...row.hits,[token.id]:turn}}:row));
        await strike(wall,token,attackToChat);
      }
    });
  });
  Hooks.on('updateWorldTime',()=>{if(isGM())void enqueue(async()=>{
    for(const scene of game.scenes){
      const current=rows(scene),kept=[];
      for(const wall of current)if(active(await fromUuid(wall.owner))?.id===wall.effect)kept.push(wall);
      if(kept.length!==current.length)await scene.setFlag(MODULE_ID,fields,kept);
    }
  });});
}
