import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {SPELL_UNITS} from './cast-rules.mjs';
import {calendarNow} from './timers.mjs';
import {demonRank} from './demon-control.mjs';
import {leaveScene,restoreDeparture} from './banishment.mjs';

const escape=value=>foundry.utils.escapeHTML(String(value));
const read=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const goldPath='system.dinheiro.mo';
const seconds=(state)=>state.clock==='world'?game.time.worldTime:calendarNow(game);

function current(effect){
  const state=read(effect);
  return Boolean(state&&!effect.disabled&&!effect.isSuppressed&&!state.expired&&
    (!Number.isFinite(state.endsAt)||seconds(state)<state.endsAt));
}

function tracked(){
  const actors=new Map([...game.actors,...Array.from(game.scenes).flatMap(scene=>scene.tokens.map(token=>token.actor))]
    .filter(Boolean).map(actor=>[actor.uuid,actor]));
  return [...actors.values()].flatMap(actor=>actor.effects.filter(effect=>read(effect)?.demonicPrison&&current(effect)));
}

export function demonicContainerField(item){
  const items=item.actor.items.filter(doc=>doc.type==='Pertence').sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  return '<label>Recipiente preparado<select data-demonic-container required><option value="">Escolha um pertence</option>'+
    items.map(doc=>'<option value="'+escape(doc.id)+'">'+escape(doc.name)+'</option>').join('')+'</select></label>';
}

export async function prepareDemonicPrison(item,c,source,targets,request){
  if(request.preparedContainer!==true||typeof request.demonicContainer!=='string')
    throw Error('Confirme o ritual de oito horas e escolha um recipiente preparado.');
  const container=item.actor.items.get(request.demonicContainer);
  if(container?.type!=='Pertence')throw Error('Escolha um objeto sem partes móveis entre os pertences do evocador.');
  const held=tracked().find(effect=>read(effect).demonicPrison.container===container.uuid);
  const old=read(held),target=held?await fromUuid(old.demonicPrison.token):targets[0];
  if(!target?.actor||target.actor.uuid===item.actor.uuid||(!held&&targets.length!==1)||
    (held&&targets.some(row=>row.uuid!==target.uuid)))
    throw Error('Marque um demônio ou selecione o recipiente da prisão que quer renovar.');
  if(held&&source.parent.id!==target.parent.id)throw Error('A mestragem precisa levar o token da prisão à cena do recipiente antes de renovar.');
  if(!c.demonicPrison.tableTarget&&target.actor.flags?.tagmarSync?.categoryCode!=='DE'&&demonRank(target.actor)===null)
    throw Error('A ficha do alvo precisa identificar um demônio.');
  const stage=Number(target.actor.system.estagio);
  if(!c.demonicPrison.tableTarget&&(!Number.isSafeInteger(stage)||stage<0||stage>c.demonicPrison.stage))
    throw Error('Este efeito aprisiona demônios de Estágio até '+c.demonicPrison.stage+'.');
  if(!held&&(target.getFlag(MODULE_ID,'planeDeparture')||tracked().some(effect=>effect.parent.uuid===target.actor.uuid)))
    throw Error('A criatura já está retirada ou aprisionada.');
  const gold=item.actor.system.dinheiro?.mo;
  const price=c.demonicPrison.gold??1;
  if(gold!==undefined&&(!Number.isFinite(Number(gold))||Number(gold)<price))throw Error('O ritual exige '+price+' MO.');
  return {container,target,held,old,payment:gold===undefined?{}:{[goldPath]:Number(gold)-price}};
}

export async function captureDemon(item,c,plan,cost,message,applyMarker,pay){
  await pay(item.actor,cost,plan.payment);
  const {container,target,held,old}=plan,actor=target.actor;
  const answer=await spellResistance(actor,cost.force,'Magía',{whisper:message.whisper,card:message});
  if(typeof answer?.success!=='boolean')throw Error('O sistema precisa retornar o resultado da RM.');
  if(answer.success)return {mark:null,text:held?'Passou na nova RM. O prazo anterior foi preservado.':'Passou na RM. O recipiente não aprisionou o demônio.'};
  if(!held)await leaveScene(target,message);
  try{
    const rageRounds=c.demonicPrison.rageRounds??20;
    const duration=c.duration*SPELL_UNITS[c.unit];
    const endsAt=old?Math.max(old.endsAt,seconds(old)+duration):undefined;
    await applyMarker(actor,item,{
      ...c,useKey:'prisao-demoniaca',effectName:'Prisão Demoníaca · '+container.name,
      effectNote:'Prisioneiro no recipiente '+container.name+'. Ao sair, rodadas de fúria: '+rageRounds+'.',
      blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,globalMovementBlock:true,
      demonicPrison:{container:container.uuid,token:target.uuid,departure:old?.demonicPrison.departure??message.id,
        card:message.id,rageRounds,level:c.reviewedLevel,whisper:message.whisper}
    },target.object,message.id,message.whisper,{clock:old?.clock,endsAt});
  }catch(error){
    if(!held)await restoreDeparture(target,message.id);
    throw error;
  }
  const controls=actor.effects.filter(effect=>read(effect)?.controlKind?.startsWith('demon-')&&!effect.disabled).map(effect=>effect.id);
  if(controls.length)await actor.deleteEmbeddedDocuments('ActiveEffect',controls);
  const mark=actor.effects.find(effect=>read(effect)?.demonicPrison?.card===message.id);
  return {mark,text:held?'Falhou na nova RM. O prazo da prisão foi renovado.':'Falhou na RM. O demônio está preso no recipiente.'};
}

async function releaseDemon(effect,state,applyMarker){
  const prison=state.demonicPrison,token=await fromUuid(prison.token);
  if(!token?.actor||token.getFlag(MODULE_ID,'planeDeparture')?.castId!==prison.departure)return;
  const container=await fromUuid(prison.container);
  const holders=container?.actor?token.parent.tokens.filter(doc=>doc.actor?.uuid===container.actor.uuid&&!doc.hidden):[];
  const [carrier]=holders;
  const relocate=holders.length===1?{x:carrier._source.x,y:carrier._source.y}:null;
  await restoreDeparture(token,prison.departure,{show:true,relocate});
  const rageRounds=prison.rageRounds??20;
  if(!rageRounds){
    await ChatMessage.create({whisper:prison.whisper,content:'<p>'+escape(token.name)+' saiu da Prisão Demoníaca.</p>'});
    return;
  }
  const source={uuid:state.source,name:'Prisão Demoníaca',img:effect.img,actor:token.actor};
  await applyMarker(token.actor,source,{
    reviewedLevel:prison.level,effectName:'Prisão Demoníaca · fúria da soltura',
    effectNote:'Por '+rageRounds+' rodadas, a mesa conduz os ataques do demônio contra as criaturas próximas. Depois, retorna aos planos infernais.',
    duration:rageRounds,unit:'rounds',markerKey:prison.departure+'-furia',
    demonicRage:{token:token.uuid,whisper:prison.whisper}
  },token.object,prison.departure,prison.whisper);
  await ChatMessage.create({whisper:prison.whisper,content:'<p>'+escape(token.name)+' saiu da Prisão Demoníaca. Fúria por '+rageRounds+' rodadas.</p>'});
}

export function registerDemonicPrison(enqueue,primary,applyMarker){
  const gm=()=>primary()?.id===game.user.id;
  const finish=(effect,deleted)=>{
    const state=read(effect);
    if(!gm()||(!state?.demonicPrison&&!state?.demonicRage)||!deleted&&!effect.disabled&&!state.expired)return;
    void enqueue(async()=>{
      if(state.demonicPrison){await releaseDemon(effect,state,applyMarker);return;}
      const rage=state.demonicRage,token=await fromUuid(rage.token);
      if(!state.expired||!token?.actor||token.getFlag(MODULE_ID,'planeDeparture'))return;
      const message=await ChatMessage.create({whisper:rage.whisper,content:'<p>'+escape(token.name)+' retornou aos planos infernais.</p>'});
      await leaveScene(token,message);
    });
  };
  Hooks.on('updateActiveEffect',effect=>finish(effect,false));
  Hooks.on('deleteActiveEffect',effect=>finish(effect,true));
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const root=html instanceof HTMLElement?html:html?.[0],button=root?.querySelector('[data-release-demonic-prison]');
    if(!button)return;
    if(!gm()){button.remove();return;}
    button.addEventListener('click',async()=>{
      const confirmed=await foundry.applications.api.DialogV2.confirm({
        window:{title:'Libertar demônio'},content:'<p>Confirme que o recipiente foi destruído ou que o encanto foi quebrado.</p>'
      });
      if(!confirmed)return;
      button.disabled=true;
      void enqueue(async()=>{
        const mark=await fromUuid(button.dataset.releaseDemonicPrison);
        if(!mark||read(mark)?.demonicPrison?.card!==message.id||!current(mark))
          throw Error('A prisão foi renovada ou já está encerrada.');
        await mark.update({disabled:true});
      });
    });
  });
}
