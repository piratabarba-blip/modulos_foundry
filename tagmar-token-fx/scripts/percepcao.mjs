import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const now=state=>state.clock==='world'?game.time.worldTime:calendarNow(game);
const active=(effect,state)=>state&&!effect.disabled&&!effect.isSuppressed&&!state.expired&&Number.isFinite(now(state))&&
  (!Number.isFinite(state.endsAt)||now(state)<state.endsAt);
const escape=value=>foundry.utils.escapeHTML(String(value));

function meters(scene,first,second){
  const a=center(first),b=center(second),scale=scene.grid.size/scene.grid.distance;
  return a&&b&&scale>0?Math.hypot(a.x-b.x,a.y-b.y)/scale:Infinity;
}

function sourceFor(scene,actor,state){
  const original=scene.tokens.get(state.perception.tokenId);
  if(original?.actor?.uuid===actor.uuid)return original;
  const selected=canvas.tokens?.controlled.filter(token=>token.actor?.uuid===actor.uuid)??[];
  return selected.length===1?selected[0].document:null;
}

function inRange(scene,source,range){
  const entries=new Map();
  for(const token of scene.tokens){
    const actor=token.actor;
    if(!actor||actor.uuid===source.actor.uuid||!['Personagem','NPC'].includes(actor.type))continue;
    const distance=meters(scene,source,token);
    if(distance<=range+0.001&&distance<(entries.get(actor.uuid)?.distance??Infinity))
      entries.set(actor.uuid,{token,actor,distance});
  }
  return [...entries.values()].sort((a,b)=>a.distance-b.distance);
}

export function inspectPerception(actor,effect,scene){
  if(!game.user.isGM)throw Error('A leitura da cena é reservada ao mestre.');
  const state=timer(effect),rule=state?.perception;
  if(!rule||!active(effect,state)||!scene||scene.id!==canvas.scene?.id)throw Error('Abra a cena da magia enquanto o efeito estiver ativo.');
  const source=sourceFor(scene,actor,state);
  if(!source)throw Error('Selecione o token do evocador nesta cena.');
  const entries=inRange(scene,source,rule.range);
  if(rule.kind==='sound')return {kind:rule.kind,range:rule.range,entries};
  const level=state.effectLevel,elapsed=Math.floor((now(state)-rule.started)/15);
  const category=(entry,code)=>entry.actor.flags?.tagmarSync?.categoryCode===code;
  const countAura=value=>entries.filter(({actor})=>Number.isFinite(actor.system.atributos?.AUR)&&actor.system.atributos.AUR>=value).length;
  const lines=[];
  for(const [min,code,label] of [[11,'DE','Demônios'],[13,'EL','Elementais'],[17,'MV','Mortos-vivos']]){
    if(level<min)continue;
    const qty=entries.filter(entry=>category(entry,code)).length;
    lines.push(label+': '+(level>=17?qty:qty>0?'presença percebida':'sem presença registrada'));
  }
  for(const [present,count,value] of [[11,13,9],[14,15,7],[17,18,5],[19,19,3],[20,20,0]]){
    if(level<present||value===0&&elapsed<2)continue;
    const qty=countAura(value);
    lines.push('Criaturas com Aura ≥ '+value+': '+(level>=count?qty:qty?'presença percebida':'sem presença registrada'));
  }
  if(level>=15)lines.push('Para identificar um item, confira duas rodadas de observação a menos de 1 m.');
  if(level>=18&&elapsed>=1){
    const scopes=new Set([source.actor,...entries.map(entry=>entry.actor)]);
    const found=[...scopes].some(a=>a.effects.some(e=>{
      const f=timer(e);
      return e!==effect&&active(e,f)&&!f.nonmagicalPower&&Number.isInteger(f.effectLevel);
    }));
    lines.push(found?'Há efeito de magia registrado no alcance.':'Sem outro efeito de magia registrado nas fichas.');
  }
  if(level>=19){
    const actors=[source.actor,...entries.map(entry=>entry.actor)];
    const items=actors.flatMap(actor=>Array.from(actor.items));
    const objects=items.filter(item=>item.type==='Combate'&&Number(item.system.bonus_magico)!==0&&Number.isFinite(item.system.bonus_magico)||
      item.getFlag(MODULE_ID,'conjuredWeapon'));
    const focus=actors.some(actor=>Number(actor.system.focus?.value)>0)||items.some(item=>Number(item.system.focus?.valor??item.system.focus?.value)>0);
    lines.push('Indícios nas fichas: '+objects.length+' arma(s) com bônus mágico ou conjuradas; '+(focus?'foco registrado.':'sem foco registrado.'));
  }
  if(level>=20&&elapsed>=2)lines.push('Para uma ilusão no campo de visão, a mesa resolve Percepção (Médio) e os ajustes de nova tentativa.');
  return {kind:rule.kind,range:rule.range,lines};
}

const gm=()=>game.users.filter(user=>user.isGM).map(user=>user.id);

export async function postPerception(actor,effect){
  const report=inspectPerception(actor,effect,canvas.scene);
  const lines=report.kind==='sound'?report.entries.map(({token,distance})=>token.name+' · '+Number(distance.toFixed(1))+' m'):report.lines;
  const content='<h3>'+escape(effect.name)+' · '+report.range+' m</h3>'+
    (lines.length?'<ul>'+lines.map(line=>'<li>'+escape(line)+'</li>').join('')+'</ul>':'<p>Sem tokens elegíveis no raio.</p>')+
    '<p>'+escape(report.kind==='sound'?'Verifique quais conversas estão acontecendo e se há isolamento acústico ou magia interferindo.':'Confira a classificação, objetos e magias que ainda não estejam registrados na cena antes de narrar a percepção.')+'</p>';
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper:gm(),content});
}

export function registerMysticChord(isPrimary){
  const notice=async (scene,source)=>{
    if(!scene||!source?.actor||!isPrimary())return;
    const notified=new Set();
    for(const token of scene.tokens){
      const actor=token.actor;
      if(!actor||actor.uuid===source.actor.uuid||notified.has(actor.uuid))continue;
      const chord=actor.effects.find(effect=>{
        const f=timer(effect);
        return f?.perception?.kind==='chord'&&f.effectLevel>=14&&active(effect,f)&&
          f.perception.tokenId===token.id&&meters(scene,token,source)<=f.perception.range+0.001;
      });
      if(!chord)continue;
      notified.add(actor.uuid);
      await ChatMessage.create({whisper:gm(),content:'<p>'+escape(actor.name)+' · Acorde Místico percebeu uma evocação no alcance.</p>'});
    }
  };
  const run=(scene,source)=>{void notice(scene,source).catch(error=>console.warn('Tagmar FX | Acorde Místico',error));};
  const inspectCast=req=>{
    const scene=game.scenes.get(req.sceneId);
    void fromUuid(req.itemUuid).then(item=>{if(item?.type==='Magia')run(scene,scene?.tokens.get(req.sourceId));})
      .catch(error=>console.warn('Tagmar FX | Acorde Místico',error));
  };
  Hooks.on('updateChatMessage',(message,changes)=>{
    const req=message.getFlag(MODULE_ID,'castRequest');
    if(!isPrimary()||req?.status!=='done'||!Object.hasOwn(foundry.utils.flattenObject(changes),'flags.'+MODULE_ID+'.castRequest.status'))return;
    inspectCast(req);
  });
  Hooks.on('deleteChatMessage',message=>{
    const req=message.getFlag(MODULE_ID,'castRequest'),rows=message.getFlag(MODULE_ID,'castResults');
    if(isPrimary()&&req?.status==='running'&&rows?.length&&rows.every(row=>row.stage==='done'))inspectCast(req);
  });
  Hooks.on('createChatMessage',message=>{
    if(!isPrimary()||!message.flavor?.includes('data-item-id='))return;
    const scene=game.scenes.get(message.speaker?.scene),source=scene?.tokens.get(message.speaker?.token);
    const id=new DOMParser().parseFromString(message.flavor,'text/html').querySelector('[data-item-id]')?.dataset.itemId;
    if(id&&source?.actor?.items.get(id)?.type==='Magia')run(scene,source);
  });
}
