import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const escape=value=>foundry.utils.escapeHTML(String(value));
const timerFor=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const dead=actor=>actor.statuses.has('dead')||Number(actor.system.ef?.value??actor.system.ef_npc?.value)<-15;
function allActors(){
  const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const scene of game.scenes)for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
  return [...actors.values()];
}
function pacifiable(actor){
  const sync=actor.flags?.tagmarSync,category=sync?.categoryCode;
  const identity=String(sync?.syncKey??actor.name).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  return category!=='MV'&&
    !/^(?:de:)?demonio(?:\s|$)/.test(identity)&&
    !/^(?:cc:)?(?:arvores? animadas?|estatuas? animadas?|golem|eetam|monstro de argila)\b/.test(identity);
}
export function preparePacification(c,scene,ids,source,amount){
  const mode=c.pacification.kind;
  const tokens=ids.map(id=>scene.tokens.get(id)?.object);
  if(tokens.some(token=>!['Personagem','NPC'].includes(token?.actor?.type))||
    new Set(tokens.map(token=>token.actor.uuid)).size!==tokens.length)throw Error('Marque fichas distintas na cena.');
  if(mode==='treaty'&&(!Number.isInteger(amount)||amount<(c.amountMin??1)||amount>(c.amountMax??20)))throw Error('Confira o número de páginas configurado.');
  if(mode==='peace'){
    const eligible=c.pacification.blocksAttacks!==undefined?tokens:tokens.filter(token=>pacifiable(token.actor));
    if(!eligible.length)throw Error('Nenhum alvo elegível para Comando de Paz.');
    if(eligible.length>c.pacification.limit)throw Error('Marque até '+c.pacification.limit+' alvos elegíveis.');
    const reviews=eligible.map(token=>{
      const rm=Number(token.actor.system.rm);
      if(!Number.isFinite(rm))throw Error('Confira a RM de '+token.name+'.');
      return {token,resist:!((c.pacification.automatic??(c.pacification.autoFail!==undefined))&&rm<=c.pacification.autoFail)};
    });
    return {mode,rows:reviews,ignored:tokens.length-eligible.length};
  }
  if(mode==='diplomacy'){
    const living=allActors().filter(actor=>!dead(actor));
    const controlled=living.filter(actor=>actor.effects.some(effect=>{
      const timer=timerFor(effect);
      return !effect.disabled&&!timer?.expired&&['diplomacy','diplomacy-persistent'].includes(timer?.controlKind)&&timer.controller===source.actor.uuid;
    }));
    if(dead(tokens[0].actor))throw Error('Marque um alvo vivo.');
    if(controlled.some(actor=>actor.uuid===tokens[0].actor.uuid))throw Error('O alvo já está sob Diplomacia deste sacerdote.');
    if(controlled.length>=c.pacification.limit)throw Error('Este nível permite até '+c.pacification.limit+' alvos vivos sob Diplomacia.');
  }
  return {mode,rows:tokens.map(token=>({token,resist:mode==='diplomacy'}))};
}

export async function applyPacification(plan,item,c,fa,message,record,amount,applyMarker){
  const markerKey='pacification-'+message.id,rows=[];
  for(const {token,resist} of plan.rows){
    const result=resist?await spellResistance(token.actor,fa,'Magía',{whisper:message.whisper,card:message,token:token}):{success:false};
    if(typeof result?.success!=='boolean')throw Error('A RM não retornou um resultado.');
    const effect={...c,markerKey,controlKind:plan.mode==='diplomacy'?(c.pacification.endOnDeath===false?'diplomacy-persistent':'diplomacy'):undefined};
    if(plan.mode==='peace'){
      effect.blocksWeaponAttacks=!result.success&&(c.pacification.blocksAttacks??(c.reviewedLevel>1));
      effect.combatModifier=result.success?c.pacification.penalty:0;
      effect.effectName=item.name+(result.success?' · Hostilidade reduzida':' · '+(effect.blocksWeaponAttacks?'Postura defensiva':'Discussão acalmada'));
      effect.effectNote=c.effectNote+(result.success?' Resistiu ao recuo.':' A mesa conduz o recuo ou a Persuasão conforme o nível.');
    }else if(plan.mode==='diplomacy'&&c.pacification.attitude){
      effect.effectName=item.name+' · '+c.pacification.attitude;
    }else if(plan.mode==='treaty'){
      effect.effectName=item.name+' · '+record.subject;
      effect.effectNote=c.effectNote+' '+amount+' página(s), '+plan.rows.length+' signatário(s).';
    }
    if(plan.mode==='peace'||!result.success)await applyMarker(token.actor,item,effect,token,message.id,message.whisper);
    const action=plan.mode==='treaty'?' <button type="button" data-pacification-action="break-treaty" data-token="'+escape(token.document.uuid)+'">Testar RM para romper</button>':'';
    const outcome=plan.mode==='treaty'?'Assinatura registrada.':resist?(result.waived?'Aceitou o efeito (sem RM).':result.success?'Passou na RM.':'Falhou na RM.'):'Falhou na RM automaticamente.';
    rows.push('<p><strong>'+escape(token.name)+'</strong> · '+outcome+action+'</p>');
  }
  if(plan.mode==='peace'){
    if(plan.ignored)rows.push('<p>Alvos imunes ignorados: '+plan.ignored+'.</p>');
    rows.push('<p><button type="button" data-pacification-action="end-peace">Encerrar Comando de Paz</button></p>');
  }
  return rows.join('');
}

export function registerPacification(enqueue,primaryGM){
  const busy=new Set();
  const clearDead=actor=>{
    if(!actor?.effects||primaryGM()?.id!==game.user.id||!dead(actor)||
      !actor.effects.some(effect=>timerFor(effect)?.controlKind==='diplomacy'))return;
    enqueue(async()=>{
      if(!dead(actor))return;
      const ids=actor.effects.filter(effect=>timerFor(effect)?.controlKind==='diplomacy').map(effect=>effect.id);
      if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
    });
  };
  Hooks.on('updateActor',clearDead);
  Hooks.on('createActiveEffect',effect=>clearDead(effect.parent));
  Hooks.on('updateActiveEffect',effect=>clearDead(effect.parent));
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const root=html instanceof HTMLElement?html:html?.[0];
    for(const button of root?.querySelectorAll('[data-pacification-action]')??[]){
      if(!game.user.isGM){button.remove();continue;}
      button.addEventListener('click',async()=>{
        if(primaryGM()?.id!==game.user.id||busy.has(message.id))return;
        busy.add(message.id);
        for(const action of root.querySelectorAll('[data-pacification-action]'))action.disabled=true;
        try{
          const matching=effect=>!effect.disabled&&timerFor(effect)?.markerKey==='pacification-'+message.id&&!timerFor(effect).expired;
          const effects=allActors().flatMap(actor=>actor.effects.filter(matching));
          const request=message.getFlag(MODULE_ID,'castRequest');
          if(request?.status!=='done'||!effects.length)throw Error('O efeito já terminou.');
          let result;
          if(button.dataset.pacificationAction==='break-treaty'){
            const token=await fromUuid(button.dataset.token);
            const marker=token?.actor?.effects.find(matching);
            const timer=marker&&timerFor(marker);
            if(!timer||!Number.isInteger(timer.effectLevel))throw Error('O signatário não tem este Tratado ativo.');
            const save=await spellResistance(token.actor,timer.effectLevel,'Magía',{whisper:message.whisper,card:message,token:token});
            if(typeof save?.success!=='boolean')throw Error('A RM não retornou um resultado.');
            if(!save.success)return;
            result='Tratado rompido. O contrato queima.';
          }else{
            const now=calendarNow(game);
            if(!effects.some(effect=>{
              const timer=timerFor(effect),clock=timer.clock==='world'?game.time.worldTime:now;
              return !Number.isFinite(timer.endsAt)||clock===null||timer.endsAt>clock;
            }))throw Error('O efeito já terminou.');
            result='Comando de Paz encerrado.';
          }
          for(const effect of effects)await effect.delete();
          await message.update({content:message.content.replace(/<button\b[^>]*data-pacification-action[^>]*>[^<]*<\/button>/g,'')+'<p>'+result+'</p>'});
        }catch(error){ui.notifications.error(error.message);}
        finally{
          busy.delete(message.id);
          for(const action of root.querySelectorAll('[data-pacification-action]'))action.disabled=false;
        }
      });
    }
  });
}
