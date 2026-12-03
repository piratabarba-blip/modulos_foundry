import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {battleInScene} from './battle-grants.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const mark='heroic-blood-tattoo',buff='heroic-blood-active',deathFlag='heroicBloodDeath';
const groupCodes=['CD','CI','CL','CLD','EL','CmE','CmM','EM','PmA','PmL','CpE','CpM','EP','PP','PpA','PpB'];
const itemTypes={H:'Habilidade',T:'Tecnica_Combate'};
const tag=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const ew=actor=>'system.'+(actor?.type==='NPC'?'ef_npc':'ef')+'.value';
const fold=value=>String(value??'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
const esc=value=>foundry.utils.escapeHTML(String(value));
const rank=(actor,group)=>Number(actor.system.grupos?.[group])||0;
const learned=item=>Number(item.system.nivel)>0||item.actor?.type==='NPC'&&Number(item.system.total?.value??item.system.total??item.system.fa)>0;

function existing(actor,label){
  return actor.effects.find(effect=>{
    const data=tag(effect),now=data?.clock==='world'?game.time.worldTime:calendarNow(game);
    return data?.markerKey===label&&!effect.disabled&&!data.expired&&Number.isFinite(now)&&data.endsAt>now;
  });
}

function donorFor({actor,scene,source,record,sender}){
  const donors=scene.tokens.filter(token=>token.actor&&token.id!==source.id&&(sender.isGM||!token.hidden)&&
    fold(token.name)===fold(record?.subject));
  if(donors.length!==1)throw Error('Indique o nome exato e único do adversário morto.');
  const donor=donors[0].actor,ef=foundry.utils.getProperty(donor,ew(donor)),stage=Number(donor.system.estagio);
  if(!(ef<=-16||donor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))||
     !Number.isFinite(stage)||stage<Math.floor(Number(actor.system.estagio)/2))
    throw Error('O inimigo deve estar morto e ter pelo menos metade do Estágio do evocador.');
  const death=donor.getFlag(MODULE_ID,deathFlag),combat=battleInScene(scene);
  if(death&&(game.time.worldTime-death.time>60||combat?.id===death.combat&&combat.round-death.round>4))
    throw Error('Já passaram mais de quatro rodadas desde a morte.');
  return donor;
}

function available(donor){
  const docs=donor.items.filter(item=>Object.values(itemTypes).includes(item.type)&&learned(item)).map(item=>{
    const data=item.toObject();
    for(const field of ['_id','folder','_stats','ownership','sort'])delete data[field];
    if(data.flags)delete data.flags[MODULE_ID];
    return {name:item.name,type:item.type,data};
  });
  return {docs,groups:groupCodes.filter(group=>rank(donor,group)>0)};
}

function selected(actor,body,record,level){
  const entries=String(record?.subject??'').split(';').map(value=>value.trim()).filter(Boolean);
  if(!entries.length||entries.length>(level+1)/2)throw Error('Confira a quantidade de capacidades deste nível.');
  const ids=new Set(),choices=[];
  for(const entry of entries){
    const parts=/^([HTG])\s*:\s*(.+)$/i.exec(entry);
    if(!parts)throw Error('Use H: Nome, T: Nome ou G: Código. Separe capacidades diferentes com ponto e vírgula.');
    const type=parts[1].toUpperCase(),name=fold(parts[2]),id=type+':'+name;
    if(ids.has(id))throw Error('Escolha capacidades diferentes.');
    ids.add(id);
    if(type==='G'){
      const group=body.groups.find(code=>fold(code)===name);
      if(!group||level<5&&rank(actor,group)>0)throw Error(parts[2]+' não é um grupo elegível neste nível.');
      choices.push({group});continue;
    }
    const doc=body.docs.find(item=>item.type===itemTypes[type]&&fold(item.name)===name);
    const own=actor.items.find(item=>item.type===itemTypes[type]&&fold(item.name)===name&&!item.getFlag(MODULE_ID,'spiritBorrowed'));
    if(!doc||level<5&&own&&learned(own))throw Error(parts[2]+' não é elegível neste nível.');
    choices.push({doc,own});
  }
  return choices;
}

async function activate(actor,item,c,source,message,body,choices,applyMarker){
  const stage=Number(actor.system.estagio),created=[],benefits=[];
  if(!(stage>0))throw Error('Confira o Estágio do evocador.');
  try{
    for(const {group,doc,own} of choices){
      if(group){benefits.push({group,bonus:Math.max(0,stage-rank(actor,group))});continue;}
      let id=own?.id;
      if(!id){
        const [copy]=await actor.createEmbeddedDocuments('Item',[{...doc.data,system:{...doc.data.system,nivel:0},
          flags:{...doc.data.flags,[MODULE_ID]:{spiritBorrowed:message.id}}}]);
        id=copy.id;created.push(id);
      }
      benefits.push({itemId:id,rank:stage});
    }
    await applyMarker(actor,item,{...c,markerKey:buff,useKey:buff,effectName:'Sangue Heroico · capacidades de '+body.donor,
      spiritTrainingState:{created,benefits,cast:message.id}
    },source.object,message.id,message.whisper);
  }catch(error){
    if(created.length)await actor.deleteEmbeddedDocuments('Item',created);
    throw error;
  }
}

export async function resolveHeroicBlood({item,c,source,scene,sender,record,message,karma,pay,applyMarker}){
  const actor=item.actor,level=c.reviewedLevel;
  if(karma?.spent!==level)throw Error('Este rito gasta exatamente '+level+' Karma.');
  if(c.heroicBlood==='inscribe'){
    const donor=donorFor({actor,scene,source,record,sender}),body={...available(donor),donor:donor.name,level};
    if(!body.docs.length&&!body.groups.length)throw Error('A ficha do adversário não contém capacidades elegíveis.');
    await message.update({[status]:'running'});
    await pay(actor,karma);
    const previous=actor.effects.filter(effect=>[mark,buff].includes(tag(effect)?.markerKey)).map(effect=>effect.id);
    if(previous.length)await actor.deleteEmbeddedDocuments('ActiveEffect',previous);
    await applyMarker(actor,item,{...c,markerKey:mark,heroicBloodState:body,effectName:'Sangue Heroico · tatuagem',
      effectNote:'Tatuagem criada com o sangue de '+donor.name+'.'
    },source.object,message.id,message.whisper);
    const choices=[...body.docs.map(doc=>(doc.type==='Habilidade'?'H: ':'T: ')+doc.name),...body.groups.map(group=>'G: '+group)];
    await message.update({[status]:'done',content:'<p>Tatuagem preparada por 30 dias.</p><p>'+choices.map(esc).join('; ')+'</p>'});
    return;
  }
  const body=tag(existing(actor,mark))?.heroicBloodState;
  if(!body||level>body.level)throw Error('É necessária uma tatuagem ativa deste nível ou superior.');
  const combat=battleInScene(scene);
  if(combat&&combat.combatant?.tokenId!==source.id)throw Error('Ative a tatuagem no turno do evocador.');
  const choices=selected(actor,body,record,level);
  await message.update({[status]:'running'});
  await pay(actor,karma);
  await activate(actor,item,c,source,message,body,choices,applyMarker);
  await message.update({[status]:'done',content:'<p>'+choices.length+' capacidade(s) disponível(is) por 10 rodadas.</p>'});
}

export function registerBloodDonors(){
  Hooks.on('preUpdateActor',(actor,changes)=>{
    const path=ew(actor),incoming=foundry.utils.flattenObject(changes)[path];
    if(!Number.isFinite(incoming)||incoming>-16||!(foundry.utils.getProperty(actor,path)>-16))return;
    const fight=game.combats.find(combat=>combat.started&&combat.combatants.some(fighter=>fighter.actor?.uuid===actor.uuid));
    changes['flags.'+MODULE_ID+'.'+deathFlag]={combat:fight?.id??null,round:fight?.round??0,time:game.time.worldTime};
  });
}

