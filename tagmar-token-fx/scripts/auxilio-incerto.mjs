import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {grantCopiedSpell} from './magia-copiada.mjs';
import {catalogueSpellData} from './catalogue-spell-data.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const flag='uncertainAid';
const optionsFlag='uncertainAidChoice';
const DAY=86400;
const label='Auxílio Incerto';
const normalize=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
const stamp=()=>calendarNow(game)??game.time.worldTime;
const systemPacks=['criando-fichas-t3er','terras-selvagens-t3er','o-imperio-t3er'];
export const aidLists={
  combat:['Apelo','Área de Paz','Ataque Impetuoso','Auxílio Natural','Bravura','Corrente','Dádivas da Guerra','Dardos de Gelo',
    'Degeneração Física','Feixes Incandescentes','Fogo Divino','Força Sagrada','Onda Destrutiva','Presença Intimidadora','Relâmpagos','Vigor'],
  exploration:['Detecção de Magia','Hidromanipulação','Lendas','Orientação','Perfeição','Persistência','Proteção Divina',
    'Purificação','Resistência','Resistência Elemental','Restauração','Santuário Natural','Sexto Sentido','Visão de Batalhas','Visão Mística','Visão Noturna'],
  social:['Amizade','Ato Falho','Avaliação','Convocação','Detectar Intenção','Empatia','Esplendor','Esquecimento','Linguagem',
    'Maldições','Proteção Mental','Modificar Espírito','Ordens','Sedução','Serenidade','Sugestão']
};
const roles={combat:{18:'gm',19:'player'},exploration:{18:'player',19:'gm'},social:{18:'player',19:'gm'}};
const packCandidates={'detectar intencao':['detectar intencao','detectar intencoes','deteccao de intencoes'],
  corrente:['corrente','correntes'],purificacao:['purificacao','purificacao da alma']};
const actorRecords=actor=>actor.getFlag(MODULE_ID,flag)??{};
const activeActors=()=>new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.map(token=>token.actor))]
  .filter(Boolean).map(actor=>[actor.uuid,actor]));

const special={'@menor':'least','@extra':'extra','@mestre':'gm','@jogador':'player'};
export function aidTableText(context){
  const end=roles[context][18]==='gm'?['@mestre','@jogador']:['@jogador','@mestre'];
  return ['@menor',...aidLists[context],...end,'@extra'].join('\n');
}
export function validAidTable(text){
  const rows=text.trimEnd().split(/\r?\n/).map(s=>s.trim());
  return rows.length===20&&rows.some(s=>!s.startsWith('@'))&&rows.every(s=>s&&s.length<=120&&(!s.startsWith('@')||Object.hasOwn(special,s)));
}
const choicesFor=data=>data.fx?[...new Set(data.fx.table.filter(v=>!v.startsWith('@')))]:aidLists[data.context];
const usage=data=>data.fx?data.fx.uses+' uso(s)':'um uso';
export function aidOutcome(context,roll,fx){
  const list=aidLists[context];
  if(!list||!Number.isInteger(roll)||roll<1||roll>20)throw Error('Confira o contexto e o resultado do dado.');
  if(fx){
    const answer=fx.table[roll-1];
    return Object.hasOwn(special,answer)?{role:special[answer]}:{name:answer};
  }
  if(roll===1)return {role:'least'};
  if(roll===20)return {role:'extra'};
  if(roll>=18)return {role:roles[context][roll]};
  return {name:list[roll-2]};
}
export function aidLevel(level,levels){
  const ordered=levels.filter(Number.isInteger).sort((a,b)=>a-b);
  return ordered.find(tier=>tier>=level)??ordered.at(-1);
}
export const persistenceAidDescription='<p>Permite repetir um teste de uma habilidade conhecida após falhar sem tirar verde. Cada nova tentativa é dois níveis mais difícil.</p>'+
  [1,3,5,7,9].map((level,i)=>'<p><b>Persistência '+level+'</b> · +'+((i+1)*3)+' colunas na repetição.</p>').join('');

export async function spellByName(name){
  const sought=normalize(name),aliases=packCandidates[sought]??[sought];
  for(const entry of aliases){
    for(const id of systemPacks){
      const pack=game.packs.get(game.system.id+'.'+id);
      if(!pack||pack.documentName!=='Item')continue;
      const index=await pack.getIndex({fields:['type']});
      const match=index.find(row=>row.type==='Magia'&&normalize(row.name)===entry);
      if(match)return pack.getDocument(match._id);
    }
  }
  if(sought==='persistencia'){
    const item={name:'Persistência',type:'Magia',img:'icons/svg/book.svg',system:{nivel:0,efeito:persistenceAidDescription}};
    return {...item,toObject:()=>foundry.utils.deepClone(item)};
  }
  return null;
}

function remainingMinutes(record){
  if(record.fx)return (record.chosenAt+60*record.fx.minutes-stamp())/60;
  if(record.context==='exploration')return (record.readyAt+DAY-stamp())/60;
  return Math.max(0,(record.chosenAt+60-stamp())/60);
}

async function gift(item,source,name,record,message,applyMarker){
  const spell=await spellByName(name),minutes=remainingMinutes(record);
  if(!spell||minutes<=0)throw Error('A resposta precisa estar disponível no compêndio e dentro do prazo.');
  const {spellEffectLevels}=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
  const fingerprint=spellFingerprint(spell.system.efeito??spell.system.descricao);
  const manual=catalogueSpellData[spell.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR')]?.[fingerprint]?.levels;
  const level=aidLevel(record.fx?.tier||record.level,[...new Set([...spellEffectLevels(spell),...Object.keys(manual??{}).map(Number)])]);
  if(!level)throw Error('A magia sorteada não tem efeitos de nível cadastrados para usar.');
  return {name:spell.name,level,...await grantCopiedSpell(item,spell,level,{title:label,level:record.level,minutes,uses:record.fx?.uses??1,copyEditor:!!record.fx,
    prepaidForce:record.spent},source.object,message,applyMarker)};
}

function chooser(outcome,context,record){
  if(outcome.name)return '';
  const title={least:'A mestragem indica a ajuda menos eficaz',gm:'A mestragem escolhe uma ajuda favorável',
    player:'O jogador escolhe a ajuda',extra:'O jogador escolhe a ajuda e a mesa registra o acontecimento inusitado'};
  const choices=choicesFor(record).map(name=>'<option value="'+esc(name)+'">'+esc(name)+'</option>').join('');
  return '<p>'+esc(title[outcome.role])+'.</p><label>Ajuda <select data-tagmar-aid-name="'+context+'">'+
    '<option value="">Escolha</option>'+choices+'</select></label>'+
    (outcome.role==='gm'?'<label>Outra magia do compêndio <input data-tagmar-aid-other></label>':'')+
    (outcome.role==='extra'?'<label>Acontecimento definido pela mesa <input data-tagmar-aid-event></label>':'')+
    '<button type="button" data-tagmar-aid-choose>Confirmar ajuda</button>';
}

async function respond({item,source,record,message,applyMarker}){
  const result=await new Roll('1d20').evaluate(),roll=result.total,answer=aidOutcome(record.context,roll,record.fx);
  const chosenRecord={...record,chosenAt:stamp(),roll};
  let explanation='',outcome=answer;
  if(answer.name){
    let granted;
    try{granted=await gift(item,source,answer.name,chosenRecord,message,applyMarker)}
    catch(error){
      if(!record.fx)throw error;
      explanation='<p>'+esc(answer.name)+' · '+esc(error.message)+' A mesa pode indicar outra ajuda sem novo gasto.</p>';
      outcome={role:'gm'};
    }
    if(granted){
      await message.update({[status]:'done',rolls:[result.toJSON()],
        content:'<p>'+label+' · '+roll+' no d20. '+esc(granted.name)+' '+granted.level+' está na aba Magia por '+usage(record)+'.</p>'});
      return;
    }
  }
  await message.update({[status]:'done',rolls:[result.toJSON()],['flags.'+MODULE_ID+'.'+optionsFlag]:{...chosenRecord,outcome,selected:false},
    content:'<p>'+label+' · '+roll+' no d20.</p>'+explanation+chooser(outcome,record.context,record)});
}

export async function resolveAid({item,c,source,message,karma,pay,applyMarker}){
  if(!karma||karma.spent!==c.reviewedLevel)throw Error('Escolha o nível primeiro e gaste o mesmo valor em Karma para sortear a ajuda.');
  const actor=item.actor,old=actorRecords(actor),context=c.uncertainAid;
  const day=Math.floor(stamp()/DAY);
  if(c.grantFx){
    const fx=c.grantFx,previous=old[context],count=previous?.day===day?previous.count:0;
    if(fx.daily&&count>=fx.daily)throw Error('Os usos de '+label+' para este contexto já foram gastos hoje.');
    const record={context,fx,level:c.reviewedLevel,spent:karma.spent,token:source.uuid,readyAt:stamp(),item:item.uuid,message:message.id};
    await pay(actor,karma,{['flags.'+MODULE_ID+'.'+flag+'.'+context]:{day,count:count+1}});
    return respond({item,source,record,message,applyMarker});
  }
  if(context==='exploration'&&(old.day===day||old.pending))throw Error('A preparação de Auxílio Incerto já foi usada neste dia ou aguarda a conclusão.');
  if(context==='combat'&&!game.combats.some(fight=>fight.started&&fight.scene?.id===source.parent.id))
    throw Error('Use a tabela de combate durante um combate iniciado.');
  const record={context,level:c.reviewedLevel,spent:karma.spent,token:source.uuid,readyAt:stamp()+(context==='exploration'?600:0),
    item:item.uuid,message:message.id};
  if(context==='exploration'){
    await pay(actor,karma,{['flags.'+MODULE_ID+'.'+flag]:{day,pending:record}});
    await message.update({[status]:'done',content:'<p>A oração demora dez minutos. A ajuda sorteada ficará disponível por 24 horas.</p>'});
    return;
  }
  await pay(actor,karma);
  await respond({item,source,record,message,applyMarker});
}

export async function chooseAid({item,sender,request,message,applyMarker}){
  const card=game.messages.get(request.original),data=card?.getFlag(MODULE_ID,optionsFlag);
  const origin=card?.getFlag(MODULE_ID,'castRequest');
  if(!data||data.selected||origin?.itemUuid!==item.uuid||data.item!==item.uuid||!sender||!item.actor.testUserPermission(sender,'OWNER'))
    throw Error('A ajuda não está disponível neste cartão.');
  const {role}=data.outcome,subject=String(request.choice??'').trim().slice(0,160);
  if(role!=='player'&&!sender.isGM)throw Error('A mestragem confirma esta resposta de Plandis.');
  if(role!=='gm'&&!choicesFor(data).includes(subject))throw Error('Escolha uma magia da tabela sorteada.');
  const event=String(request.event??'').trim().slice(0,600);
  if(role==='extra'&&!event)throw Error('Registre o acontecimento inusitado decidido pela mesa.');
  const source=await fromUuid(data.token);
  if(!source?.object||source.actor.uuid!==item.actor.uuid)throw Error('Volte à cena da oração para usar a ajuda.');
  const result=await gift(item,source,subject,data,card,applyMarker);
  try{
    await card.update({['flags.'+MODULE_ID+'.'+optionsFlag+'.selected']:true,
      content:'<p>'+label+' · '+data.roll+' no d20. '+esc(result.name)+' '+result.level+' está na aba Magia por '+usage(data)+'.</p>'+
        (event?'<p>Acontecimento definido pela mesa · '+esc(event)+'</p>':'')});
  }catch(error){await result.effect.delete();throw error;}
  await message.update({[status]:'done',content:'<p>Resposta de Plandis registrada.</p>'});
}

export function registerAid(enqueue,isGM,applyMarker){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const actor of activeActors().values()){
        const state=actorRecords(actor),record=state.pending;
        if(!record||stamp()<record.readyAt)continue;
        const item=await fromUuid(record.item),source=await fromUuid(record.token),card=game.messages.get(record.message);
        if(item&&card&&source?.object&&source.actor.uuid===item.actor.uuid&&stamp()-record.readyAt<DAY)
          await respond({item,source,record,message:card,applyMarker});
        else if(item&&card&&source&&!source.object&&stamp()-record.readyAt<DAY)continue;
        await actor.unsetFlag(MODULE_ID,flag+'.pending');
      }
    });
  };
  for(const hook of ['updateWorldTime','canvasReady'])Hooks.on(hook,sweep);
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const button=html.querySelector('[data-tagmar-aid-choose]');
    if(!button)return;
    const data=message.getFlag(MODULE_ID,optionsFlag);
    button.hidden=!game.user.isGM&&data?.outcome.role!=='player';
    button.addEventListener('click',async()=>{
      const item=await fromUuid(data.item);
      if(!item?.isOwner)return;
      await ChatMessage.create({content:'<p>Resolvendo a resposta de Plandis.</p>',whisper:message.whisper,
        flags:{[MODULE_ID]:{castRequest:{kind:'choose-uncertain-aid',status:'pending',itemUuid:item.uuid,original:message.id,
          choice:html.querySelector('[data-tagmar-aid-other]')?.value.trim()||html.querySelector('[data-tagmar-aid-name]')?.value,
          event:html.querySelector('[data-tagmar-aid-event]')?.value}}}});
    });
  });
}
