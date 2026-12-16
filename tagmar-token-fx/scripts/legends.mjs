import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const escape=value=>foundry.utils.escapeHTML(String(value));
const timerOf=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const nowFor=clock=>clock==='world'?game.time.worldTime:calendarNow(game);

export async function createLegend(item,c,source,message,record,force,applyMarker){
  const markerKey='legend-'+message.id;
  const legend={...c.legend,force,subject:record.subject,story:record.trigger};
  await applyMarker(item.actor,item,{...c,markerKey,
    effectName:item.name+' · '+record.subject,
    effectNote:(legend.info??c.effectNote)+' Lenda e local: '+record.trigger},
    source.object,message.id,message.whisper,{legend});
  const button=(action,label)=>'<button type="button" data-legend-action="'+action+'">'+label+'</button>';
  return '<p><strong>'+escape(item.name)+'</strong> · '+escape(record.subject)+'</p><p>'+escape(record.trigger)+'</p>'+
    (legend.info?'<p>'+escape(legend.info)+'</p>':'')+
    '<p>Marque em cena as fichas que viram'+((legend.touchLegend??legend.kind==='vivid')?' ou tocaram':'')+' o objeto antes de aplicar.</p><p>'+
    button('known','Observadores que conhecem a lenda')+
    ((legend.allowNew??legend.kind==='vivid')?button('new','Observadores que desconhecem a lenda'):'')+'</p><p>'+
    (legend.breakRM===false?'':button('test-destruction','Testar RM para destruir o objeto'))+button('destroy','Confirmar destruição do objeto')+'</p>';
}

function candidates(){
  const unique=new Map();
  for(const token of game.user.targets){
    if(['NPC','Personagem'].includes(token.actor?.type))unique.set(token.actor.uuid,token);
  }
  return [...unique.values()];
}

async function resolveLegendAction(item,marker,message,action,targets,applyMarker){
  const timer=timerOf(marker),legend=timer?.legend,now=nowFor(timer?.clock);
  if(!legend||marker.disabled||timer.expired||now===null||now>=timer.endsAt)throw Error('O objeto lendário já perdeu o encanto.');
  if(action==='destroy'){
    if(legend.breakRM!==false&&!legend.canDestroy)throw Error('Resolva primeiro uma RM bem-sucedida para poder destruir o objeto.');
    await marker.delete();
    await message.update({content:'<p><strong>'+escape(item.name)+'</strong> · Objeto destruído. Os efeitos das testemunhas conservam o prazo original.</p>'});
    return;
  }
  if(!targets.length)throw Error('Marque na cena as fichas que participam desta ação.');
  if(action==='test-destruction'){
    if(targets.length!==1)throw Error('Marque somente quem tenta destruir o objeto.');
    const result=await spellResistance(targets[0].actor,legend.force,'Magía',{whisper:message.whisper,card:message,token:targets[0]});
    if(typeof result?.success!=='boolean')throw Error('A RM não retornou um resultado.');
    if(result.success)await marker.update({['flags.'+MODULE_ID+'.spellTimer.legend.canDestroy']:true});
    await ChatMessage.create({user:game.user.id,whisper:message.whisper,content:'<p>'+escape(targets[0].name)+' · '+(result.success?
      'A RM permite destruir o objeto. Confirme somente depois da destruição.':
      'A RM falhou. A pessoa teme ser amaldiçoada se destruir o objeto.')+'</p>'});
    return;
  }
  if(action!=='known'&&(action!=='new'||!(legend.allowNew??legend.kind==='vivid')))throw Error('Este grupo de observadores não se aplica à lenda.');
  const automatic=action==='known'?!(legend.knownRM??legend.kind!=='vivid'):legend.newRM===false;
  const rows=[];
  for(const token of targets){
    const key='legend-witness-'+message.id;
    if(token.actor.effects.some(effect=>!effect.disabled&&timerOf(effect)?.markerKey===key))continue;
    const result=automatic?{success:false}:await spellResistance(token.actor,legend.force,'Magía',{whisper:message.whisper,card:message,token:token});
    if(typeof result?.success!=='boolean')throw Error('A RM não retornou um resultado.');
    if(!result.success)await applyMarker(token.actor,item,{reviewedLevel:timer.effectLevel,longDuration:true,unit:'days',
      markerKey:key,effectName:item.name+' · '+legend.story,effectNote:legend.witnessNote??'Acredita no retorno da lenda. A mesa interpreta os presságios.'},
      token,message.id,message.whisper,{clock:timer.clock,endsAt:timer.endsAt});
    rows.push('<p><strong>'+escape(token.name)+'</strong> · '+(automatic?'Encanto aplicado sem RM.':result.success?'Passou na RM.':'Falhou na RM. Encanto aplicado.')+'</p>');
  }
  if(rows.length)await ChatMessage.create({user:game.user.id,whisper:message.whisper,content:rows.join('')});
}

export function registerLegends(enqueue,primary,applyMarker){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const request=message.getFlag(MODULE_ID,'castRequest');
    const root=html instanceof HTMLElement?html:html?.[0];
    for(const button of root?.querySelectorAll('[data-legend-action]')??[]){
      if(!game.user.isGM){button.remove();continue;}
      button.addEventListener('click',()=>{
        if(primary()?.id!==game.user.id||request?.status!=='done'||button.disabled)return;
        const targets=candidates(),action=button.dataset.legendAction;
        button.disabled=true;
        enqueue(async()=>{
          try{
            const item=await fromUuid(request.itemUuid);
            const marker=item?.actor?.effects.find(effect=>timerOf(effect)?.markerKey==='legend-'+message.id);
            if(!marker)throw Error('O objeto lendário já perdeu o encanto.');
            await resolveLegendAction(item,marker,message,action,targets,applyMarker);
          }finally{button.disabled=false;}
        });
      });
    }
  });
}

export function militaryBrief(tokens,level,fx){
  if(fx?.briefTime!=null){
    const fields=tokens.map(t=>{
      const stats=t.actor.system,suffix=t.actor.type==='NPC'?'_npc':'';
      const data=[['briefVB','Velocidade base',stats.vb],['briefEH','EH',stats['eh'+suffix]?.value],['briefEF','EF',stats['ef'+suffix]?.value],
        ['briefKarma','Karma',stats['karma'+suffix]?.value],['briefRM','RM',stats.rm],['briefSpec','Especialização',stats.especializacao]];
      const picked=data.filter(([k])=>fx[k]).map(([,label,v])=>label+' '+escape(typeof v==='string'&&v.trim()||Number.isFinite(v)?String(v):'—'));
      return '<p><strong>'+escape(t.name)+'</strong> '+picked.join(' · ')+'</p>';
    });
    const types=[fx.briefStrategy&&'tática',fx.briefMagic&&'mágica',fx.briefMorale&&'moral'].filter(Boolean);
    return '<p>Observação de '+tokens.length+' indivíduo(s) · '+(fx.briefTime*tokens.length)+' s</p>'+fields.join('')+
      (types.length?'<p>Vulnerabilidades a critério do mestre · '+types.join(', ')+'</p>':'')+
      (fx.briefCha?'<p>+'+Number(fx.briefCha)+' nos testes de Carisma que usarem estas informações. '+escape(fx.briefTerm)+'</p>':'')+
      '<p>'+escape(fx.note)+'</p>';
  }
  const rows=[];
  for(const token of tokens){
    const suffix=token.actor.type==='NPC'?'_npc':'';
    const stats=token.actor.system;
    const value=number=>Number.isFinite(number)?String(number):'—';
    const fields=[['Velocidade base',stats.vb],['EH',stats['eh'+suffix]?.value],['EF',stats['ef'+suffix]?.value]];
    if(level>=13)fields.push(['Karma',stats['karma'+suffix]?.value],['RM',stats.rm]);
    if(level>=15&&typeof stats.especializacao==='string'&&stats.especializacao.trim())fields.push(['Especialização',stats.especializacao]);
    rows.push('<p><strong>'+escape(token.name)+'</strong> · '+fields.map(([name,stat])=>name+' '+escape(typeof stat==='string'?stat:value(stat))).join(' · ')+'</p>');
  }
  const discretion=level<15?'':level<17?'tática':level<20?'tática e mágica':'tática, mágica e moral';
  return '<p>Evocação: '+tokens.length+' segundo(s) para '+tokens.length+' indivíduo(s) marcado(s).</p>'+rows.join('')+
    (discretion?'<p>O mestre informa a vulnerabilidade '+discretion+' que a ficha e a situação permitirem.</p>':'');
}

export async function applyBattleVision(item,c,scene,tokens,message,applyMarker){
  const combat=game.combats.find(entry=>entry.scene?.id===scene.id&&entry.round>0);
  for(const token of tokens){
    const combatId=c.battleVision.follow!==false&&combat?.combatants.some(row=>row.tokenId===token.id)?combat.id:null;
    await applyMarker(token.actor,item,{...c,markerKey:'battle-vision',
      ...(combatId?{effectCondition:'Até o fim do combate'}:{})},
      token.object??token,message.id,message.whisper,{
        battleVision:{sceneId:scene.id,tokenId:token.id,combatId,...c.battleVision}
      });
  }
  return '<p>'+tokens.length+' beneficiário(s) com o ajuste de iniciativa registrado em Efeitos.</p><p>'+escape(c.effectNote)+'</p>';
}

export function registerBattleVisions(enqueue,primary){
  const reconcile=(combat,ended=false)=>{
    if(primary()?.id!==game.user.id||!combat.scene||(!ended&&combat.round<1))return;
    enqueue(async()=>{
      const scene=combat.scene;
      if(!scene)return;
      const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
      for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
      for(const actor of actors.values())for(const effect of actor.effects){
        const timer=timerOf(effect),vision=timer?.battleVision;
        if(!vision||vision.follow===false||vision.sceneId!==scene.id||effect.disabled||timer.expired)continue;
        const participating=combat.combatants.some(row=>row.tokenId===vision.tokenId&&row.actor?.uuid===actor.uuid);
        if(vision.combatId===combat.id){
          if(ended||!participating)await effect.delete();
          continue;
        }
        if(ended||vision.combatId||!participating)continue;
        const now=nowFor(timer.clock);
        if(now===null||now>=timer.endsAt)continue;
        const key='flags.'+MODULE_ID+'.spellTimer';
        await effect.update({[key+'.battleVision.combatId']:combat.id,[key+'.endsAt']:null,
          [key+'.condition']:'Até o fim do combate','duration.seconds':null});
      }
    });
  };
  Hooks.on('updateCombat',(combat,changes)=>{if(Object.hasOwn(changes,'round'))reconcile(combat,combat.round<1);});
  Hooks.on('createCombatant',row=>reconcile(row.parent));
  Hooks.on('deleteCombatant',row=>reconcile(row.parent));
  Hooks.on('deleteCombat',combat=>reconcile(combat,true));
}
