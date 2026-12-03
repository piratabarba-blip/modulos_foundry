import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const esc=value=>foundry.utils.escapeHTML(String(value));
const efKey=actor=>actor.type==='NPC'?'ef_npc':'ef';

function stateIsActive(effect){
  const state=timer(effect);
  if(effect.disabled||effect.isSuppressed||state?.expired)return false;
  if(!Number.isFinite(state?.endsAt))return true;
  const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(now)&&now<state.endsAt;
}

function transferKind(effect){
  const state=timer(effect),name=fold(effect.name);
  if(Number.isInteger(state?.venomRank))return {kind:'venom',rank:state.venomRank};
  if(state?.diseaseRank||state?.disease||/^doenca\b/u.test(name))return {kind:'disease'};
  if(state?.possession||state?.transferredSpirit||/^espirito\b|^possessao\b/u.test(name))return {kind:'spirit'};
  if(state?.curse||state?.bloodCurse||/^maldic(?:ao|oes)\b/u.test(name))return {kind:'curse'};
  return null;
}

function makePlan(c,record,tokens,source,sender){
  const entries=String(record.subject).split('|').map(value=>value.trim());
  const wound=c.celestialTransfer.kind==='wound';
  const [name,label,consent]=wound?[entries[0],null,entries[1]]:entries;
  if(!name||!['aceita','resiste'].includes(fold(consent))||entries.length!==(wound?2:3))throw Error('Informe o doador, o efeito quando houver e se o receptor aceita ou resiste.');
  const pair=tokens.length===1?[source,tokens[0]]:tokens;
  if(pair.length!==2||!pair.every(token=>['Personagem','NPC'].includes(token?.actor?.type))||pair[0].actor.uuid===pair[1].actor.uuid)
    throw Error('Marque dois corpos distintos ou um corpo quando o sacerdote participar.');
  const donor=pair.find(token=>fold(token.name)===fold(name)),recipient=pair.find(token=>token!==donor);
  if(!donor||!recipient||fold(donor.name)===fold(recipient.name))throw Error('Use o nome exato e único do doador.');
  const accepted=fold(consent)==='aceita';
  if(accepted&&!recipient.actor.testUserPermission(sender,'OWNER'))throw Error('O receptor ou a mestragem precisa confirmar o aceite.');
  if(wound){
    const from=donor.actor.system[efKey(donor.actor)],to=recipient.actor.system[efKey(recipient.actor)];
    const amount=Number(from?.max)-Number(from?.value);
    if(!Number.isSafeInteger(amount)||amount<=0||Number(from?.value)< -15||!Number.isFinite(to?.value))throw Error('Confira a perda de EF no doador e a EF do receptor.');
    return {donor,recipient,accepted,wounds:amount};
  }
  const options=donor.actor.effects.filter(effect=>stateIsActive(effect)&&fold(effect.name)===fold(label));
  if(options.length!==1)throw Error('Informe o nome exato de um efeito ativo do doador.');
  const effect=options[0],metadata=transferKind(effect);
  if(metadata?.kind!==c.celestialTransfer.kind||metadata.kind==='venom'&&metadata.rank>c.celestialTransfer.rank)
    throw Error('Este efeito não corresponde à modalidade ou ao nível escolhido.');
  if(recipient.actor.effects.some(entry=>stateIsActive(entry)&&fold(entry.name)===fold(label)))
    throw Error('O receptor já possui esse efeito. A mestragem verifica como os efeitos se combinam.');
  return {donor,recipient,accepted,effect};
}

function remap(value,from,to){
  if(value===from.uuid)return to.uuid;
  if(Array.isArray(value))return value.map(entry=>remap(entry,from,to));
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,entry])=>[key,remap(entry,from,to)]));
  return value;
}

async function moveEffect({donor,recipient,effect},kind){
  const data=effect.toObject();
  delete data._id;delete data._stats;delete data._source;
  data.flags=remap(data.flags,donor,recipient);
  if(kind==='spirit'){
    const originalState=data.flags?.[MODULE_ID]?.spellTimer;
    if(originalState)originalState.transferredSpirit=true;
  }
  const [received]=await recipient.actor.createEmbeddedDocuments('ActiveEffect',[data]);
  try{await effect.delete();}
  catch(error){await received.delete();throw error;}
}

async function moveWounds({donor,recipient,wounds}){
  const from=donor.actor,to=recipient.actor,key='system.'+efKey(to)+'.value';
  const original=to.system[efKey(to)].value;
  await to.update({[key]:original-wounds});
  try{await from.update({['system.'+efKey(from)+'.value']:from.system[efKey(from)].max});}
  catch(error){await to.update({[key]:original});throw error;}
  await game.modules.get(MODULE_ID)?.api?.wakeFromDamage?.(to);
}

async function resisted(target,force,whisper){
  const actor=target.actor,bonus=Number(actor.system.estagio);
  if(!Number.isFinite(bonus))throw Error('Confira o Estágio do receptor.');
  const proxy=new Proxy(actor,{get(doc,key){
    if(key==='system')return new Proxy(doc.system,{get(system,property){
      if(property==='rm')return Number(system.rm)+bonus;
      return Reflect.get(system,property,system);
    }});
    return Reflect.get(doc,key,doc);
  }});
  const answer=await spellResistance(actor,force,'Magía',{whisper,rollAs:proxy});
  if(typeof answer?.success!=='boolean')throw Error('A RM do receptor não retornou resultado.');
  return answer.success;
}

export async function transferCelestial({item,c,record,source,targets,message,karma,pay,sender}){
  const plan=makePlan(c,record,targets,source,sender);
  if(!karma)throw Error('Informe o Karma da evocação.');
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  if(!plan.accepted&&await resisted(plan.recipient,karma.force,message.whisper)){
    await message.update({[status]:'done',content:'<p>'+esc(plan.recipient.name)+' passou na RM com bônus igual ao Estágio.</p>'});
    return;
  }
  if(plan.wounds)await moveWounds(plan);
  else await moveEffect(plan,c.celestialTransfer.kind);
  const moved=plan.wounds?plan.wounds+' EF em ferimentos':plan.effect.name;
  await message.update({[status]:'done',content:'<p>'+esc(moved)+' transferido de '+esc(plan.donor.name)+' para '+esc(plan.recipient.name)+'.</p>'});
}
