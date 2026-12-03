import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const path='flags.'+MODULE_ID+'.';
const status=path+'castRequest.status';
const deadFlag='divineWrathDeath';
const day=86400,roundSeconds=15;
const quota={1:2,3:2,5:3,7:5,9:1};
const radius={1:500,3:500,5:3000,7:6000,9:15000};
const plagues={
  1:'Maré de azar, acidentes menores e desperdício de recursos',
  3:'Superstições e terror entre os moradores comuns',
  5:'Animais inofensivos ou colheitas ruins',
  7:'Tragédias menores, pragas nocivas ou doenças leves',
  9:'Catástrofe que pode atingir inocentes'
};
const notes={
  1:'Coceiras intensas impõem −3 nas tabelas de resolução.',
  3:'Fuja do sacerdote. Se não for possível, fique tão longe quanto puder. O sacerdote recebe +5 em Persuasão contra este alvo.',
  5:'Livre-se dos animais em dois turnos. Para agir sem removê-los, passe em RF no turno.',
  7:'Você pode se mover com metade da VB. Outras ações exigem Resistência Física.',
  9:'Alvo no chão. Uma nova falha em até duas rodadas mata. Duas resistências bem-sucedidas deixam um membro aleatório inutilizado.'
};
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const mark=effect=>timer(effect)?.divineWrath;
const clock=()=>calendarNow(game)??game.time.worldTime;
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value??''));
const deity=actor=>actor?.system.deus?.name??actor?.system.deus?.nome??actor?.system.deus;
const active=actor=>actor.effects.filter(effect=>mark(effect)&&!effect.disabled&&!timer(effect).expired);
const efKey=actor=>'system.'+(actor.type==='NPC'?'ef_npc':'ef')+'.value';
const present=actor=>['NPC','Personagem'].includes(actor?.type);
const actionRolls=new Map();
const report=(message,text)=>message.update({[status]:'done',content:text});
const announce=(content,whisper)=>ChatMessage.create({content:'<p>'+content+'</p>',whisper});
const allActors=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor])).values();

export function validateWrathRevival(actor,kind,caster){
  const death=actor.getFlag(MODULE_ID,deadFlag);
  if(death?.deity&&['revive','martyr'].includes(kind)&&fold(deity(caster))===death.deity)
    throw Error('Um sacerdote da mesma divindade não pode reviver esta vítima da Ira Divina.');
}

export function wrathPersuasion(item,opponent){
  if(!opponent||item.type!=='Habilidade'||fold(item.name)!=='persuasao')return 0;
  return active(opponent).some(effect=>mark(effect).tier===3&&mark(effect).caster===item.actor.uuid)?5:0;
}

export async function allowWrathAction(item){
  const actor=item.actor;
  if(!present(actor)||!['Habilidade','Magia','Tecnica_Combate','Combate'].includes(item.type))return true;
  for(const effect of active(actor)){
    const row=mark(effect);
    if(row.mode!=='instant'||row.tier!==5&&row.tier!==7)continue;
    const combat=game.combats.find(fight=>fight.started&&fight.combatants.some(member=>member.actor?.uuid===actor.uuid));
    const stamp=combat?combat.id+'-'+combat.round+'-'+combat.turn:Math.floor(game.time.worldTime/roundSeconds);
    const prior=actionRolls.get(effect.uuid);
    if(row.tier===5&&prior?.stamp===stamp){
      if(!prior.allowed)ui.notifications.warn('A Ira Divina impede esta ação neste turno.');
      if(!prior.allowed)return false;
      continue;
    }
    const whisper=game.users.filter(user=>user.isGM||actor.testUserPermission(user,'OWNER')).map(user=>user.id);
    const result=await actor._rollResistencia(row.fa,'Física',{whisper});
    if(row.tier===5)actionRolls.set(effect.uuid,{stamp,allowed:result?.success===true});
    if(result?.success!==true){ui.notifications.warn('A Ira Divina impede esta ação.');return false;}
  }
  return true;
}

function battleStart(scene,target){
  const fight=game.combats.find(combat=>combat.started&&combat.scene?.id===scene.id&&combat.combatants.some(row=>row.tokenId===target.id));
  return fight?{combat:fight.id,round:fight.round}:null;
}

function instantTargets(scene,source,ids,tier,subject,rebound){
  if(rebound)return [source];
  const selected=ids.map(id=>scene.tokens.get(id)).filter(token=>token?.id!==source.id&&present(token?.actor));
  const distinct=[...new Map(selected.map(token=>[token.actor.uuid,token])).values()];
  if(tier===5){
    const enemies=String(subject??'').split('|')[1]?.split(',').map(fold).filter(Boolean)??[];
    const primary=distinct.filter(token=>enemies.includes(fold(token.name)));
    if(!primary.length||primary.length>quota[tier]||primary.length!==enemies.length)
      throw Error('Após o motivo, informe até três inimigos marcados por nome. Marque também aliados que estejam engajados, quando houver.');
    return distinct;
  }
  if(!distinct.length||distinct.length>quota[tier])throw Error('Marque de 1 a '+quota[tier]+' alvos.');
  return distinct;
}

async function ritual({item,c,scene,source,request,record,sender,message,karma,pay,applyMarker}){
  const tier=c.reviewedLevel,where=request.origin;
  if(!sender.isGM||!where||!Number.isFinite(where.x)||!Number.isFinite(where.y))
    throw Error('A mestragem deve confirmar o ponto e a condição do ritual.');
  const [reason,omen,scope]=String(record?.subject??'').split('|').map(value=>value.trim());
  if(!reason||!omen||!scope)throw Error('Informe o motivo, a praga e a condição dos afetados ou poupados.');
  const text=plagues[tier]+' · '+omen+'. Condição: '+scope+'.';
  const data={tier,mode:'ritual',caster:item.actor.uuid,scene:scene.id,x:where.x,y:where.y,radius:radius[tier],scope,reason,omen};
  await pay(item.actor,karma);
  await applyMarker(item.actor,item,{reviewedLevel:tier,markerKey:message.id,duration:7,unit:'days',
    effectName:'Ira Divina · ritual',effectNote:text,divineWrath:data},source.object,message.id,message.whisper);
  if(tier===3){
    const scale=scene.grid.size/scene.grid.distance;
    for(const token of (request.terrainKnown??[]).map(id=>scene.tokens.get(id))){
      if(!token?.actor||token.id===source.id||!present(token.actor)||
         Number(token.actor.system[token.actor.type==='NPC'?'eh_npc':'eh']?.max)>0)continue;
      const position=center(token);
      if(!position||!Number.isFinite(scale)||scale<=0||Math.hypot(position.x-where.x,position.y-where.y)>scale*radius[tier])continue;
      await applyMarker(token.actor,item,{reviewedLevel:tier,markerKey:message.id,duration:7,unit:'days',moraleBonus:-3,
        conditionStatus:'fear',effectName:'Ira Divina · terror na região',effectNote:'Apavorado. −3 colunas de Moral.'},token.object,message.id,message.whisper);
    }
  }
  await report(message,'<p>'+esc(text)+' Raio de '+radius[tier]+' m por sete dias.</p>');
}

export async function resolveDivineWrath(ctx){
  const {item,c,scene,source,targetIds,sender,record,message,karma,pay,applyMarker}=ctx,tier=c.reviewedLevel;
  if(!sender.isGM||!record?.subject)throw Error('A mestragem deve confirmar a ofensa e a proporcionalidade da Ira Divina.');
  if(c.divineWrath==='cancel'){
    const token=scene.tokens.get(targetIds[0]),actor=token?.actor;
    const effect=actor&&active(actor).find(effect=>mark(effect).tier===9&&mark(effect).phase==='tests'&&mark(effect).caster===item.actor.uuid);
    if(!effect||Number(foundry.utils.getProperty(actor,efKey(actor)))<=-16)
      throw Error('Marque a vítima viva da sua Ira Divina 9 enquanto os testes estão em andamento.');
    await effect.delete();
    return report(message,'<p>Ira Divina cancelada antes do desfecho.</p>');
  }
  if(!karma)throw Error('Confira o Karma para evocar Ira Divina.');
  if(c.divineWrath==='ritual')return ritual(ctx);
  const [reason]=record.subject.split('|');
  if(!reason.trim())throw Error('Informe o motivo da Ira Divina.');
  const targets=instantTargets(scene,source,targetIds,tier,record.subject,c.divineWrath==='rebound');
  await pay(item.actor,karma);
  const results=[];
  for(const target of targets){
    const actor=target.actor;
    const resist=await spellResistance(actor,karma.force,'Magía',{whisper:message.whisper,card:message});
    if(typeof resist?.success!=='boolean')throw Error('A RM do alvo não retornou resultado.');
    results.push('<p><strong>'+esc(target.name)+':</strong> '+(resist.success?'Passou na RM.':'Falhou na RM.')+'</p>');
    if(resist.success)continue;
    const normalizedDeity=fold(deity(item.actor));
    const data={tier,mode:'instant',caster:item.actor.uuid,deity:normalizedDeity,fa:karma.force,whisper:message.whisper,
      ...(tier===9?{phase:'tests',count:0,start:clock(),token:target.uuid,combat:battleStart(scene,target)}:{})};
    const markerKey=message.id+'-'+target.id;
    await applyMarker(actor,item,{reviewedLevel:tier,markerKey,effectName:'Ira Divina '+tier,effectNote:notes[tier],divineWrath:data,
      ...(tier===9?{effectCondition:'Até concluir duas rodadas de RM',conditionStatus:'prone',blocksMovement:true,
        blocksSpells:true,blocksTraining:true,blocksWeaponAttacks:true}:tier===5?{duration:2,unit:'rounds'}:{duration:1,unit:'days'}),
      ...(tier===1?{combatModifier:-3,skillModifier:-3,resistanceModifier:-3}:{}),
      ...(tier===3?{conditionStatus:'fear'}:{})},target.object,message.id,message.whisper);
    if(tier===7){
      const effect=active(actor).find(effect=>timer(effect).markerKey===markerKey);
      const changes=['system.vb','system.v_base'].filter(key=>Number.isFinite(foundry.utils.getProperty(actor,key)))
        .map(key=>({key,mode:1,value:'0.5',priority:30}));
      if(effect&&changes.length)await effect.update({changes:[...effect.changes,...changes]});
    }
  }
  await report(message,'<h3>Resumo da magia</h3>'+results.join('')+'<p>Resultados comuns já aplicados.</p>');
}

async function advanceLastWrath(actor,effect,item,applyMarker){
  let state=mark(effect);
  const token=await fromUuid(state.token);
  const fight=state.combat&&game.combats.get(state.combat.combat);
  const round=fight?.started?fight.round-state.combat.round:Math.floor((clock()-state.start)/roundSeconds);
  if(round<=state.count||!token||!item)return;
  while(state.count<Math.min(2,round)){
    const count=state.count+1;
    const resist=await spellResistance(actor,state.fa,'Magía',{whisper:state.whisper});
    if(typeof resist?.success!=='boolean')throw Error('A RM de Ira Divina não retornou resultado.');
    if(!resist.success){
      await actor.update({[efKey(actor)]:Math.min(-16,Number(foundry.utils.getProperty(actor,efKey(actor)))),
        [path+deadFlag]:{deity:state.deity,caster:state.caster}});
      await actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
      await effect.delete();
      await announce(esc(actor.name)+' falhou na RM e morreu pela Ira Divina.',state.whisper);
      return;
    }
    state={...state,count};
    await effect.update({[path+'spellTimer.divineWrath.count']:count});
  }
  if(state.count===2){
    const limb=(await new Roll('1d4').evaluate()).total;
    const label=['','Braço direito','Braço esquerdo','Perna direita','Perna esquerda'][limb];
    await applyMarker(actor,item,{reviewedLevel:9,markerKey:effect.id+'-limb',effectName:'Ira Divina · '+label,
      effectCondition:'Permanente',effectNote:label+' perdeu o funcionamento. A mesa conduz as ações que dependem do membro.',
      divineWrath:{...state,phase:'limb',limb:label}},token.object,effect.id,state.whisper);
    await effect.delete();
    await announce(esc(actor.name)+' resistiu às duas RM e perdeu o funcionamento do membro: '+esc(label)+'.',state.whisper);
  }
}

export function registerDivineWrath(enqueue,isGM,applyMarker){
  const scan=()=>{if(isGM())void enqueue(async()=>{
    for(const actor of allActors())for(const effect of active(actor)){
      const state=mark(effect);
      if(state.tier!==9||state.phase!=='tests')continue;
      await advanceLastWrath(actor,effect,await fromUuid(timer(effect).source),applyMarker);
    }
  });};
  Hooks.on('updateWorldTime',scan);
  Hooks.on('updateCombat',scan);
  Hooks.on('deleteActiveEffect',effect=>actionRolls.delete(effect.uuid));
}
