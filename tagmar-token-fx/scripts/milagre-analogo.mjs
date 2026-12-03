import {MODULE_ID} from './core.mjs';
import {bookMiracles} from './milagres-do-livro.mjs';
import {calendarNow} from './timers.mjs';
import {grantCopiedSpell} from './magia-copiada.mjs';
import {rollSkillRank} from './seducao-effects.mjs';

const key='analogousMiracleWeek';
const status='flags.'+MODULE_ID+'.castRequest.status';
const week=7*86400;
const esc=text=>foundry.utils.escapeHTML(String(text));
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const deityName=text=>fold(text).replace(/^maira[- ](?:mon|nil|vet)$/u,'maira').replace(/^crisagom$/u,'crizagom');
const spellSources={
  sevides:['Campo Abençoado','85d4b20d0b231ef1'],quiris:['Campo Abençoado','85d4b20d0b231ef1'],liris:['Campo Abençoado','85d4b20d0b231ef1'],
  ganis:['Controle Climático','2eac4334cda35204'],blator:['Força Sagrada','9d6077b17dda164f'],
  crizagom:['Coordenação','89628383d39a3cba'],crezir:['Ataque Impetuoso','7b3cd259160579f3'],
  maira:['Auxílio Natural','3b0a656f179b07b8'],selimom:['Área de Paz','45988ef9fd7739e2'],
  lena:['Persistência'],plandis:['Obstinação','4a5187fc963b490f'],cambu:['Contatos'],
  cruine:['Aura Divina','8b599a43dc41673d'],palier:['Detecção de Magia','fc886c6af16f6f3d'],
  parom:['Onda Destrutiva','d1ffc409eddf4e09']
};

const ranks=['Falha','Rotineiro','Fácil','Médio','Difícil','Muito Difícil','Absurdo','Impossível'];

export async function analogousSource(deity){
  const [name,id]=spellSources[deityName(deity)]??[];
  if(!name)throw Error('Escolha uma divindade da tabela de Milagre Análogo.');
  if(id){
    const pack=game.packs.get(game.system.id+'.criando-fichas-t3er');
    const spell=await pack?.getDocument(id);
    if(spell?.type!=='Magia'||fold(spell.name)!==fold(name))throw Error('O compêndio principal não contém '+name+' na origem esperada.');
    return spell;
  }
  const profile=bookMiracles[name];
  const data={name,type:'Magia',img:'icons/svg/book.svg',system:{efeito:profile.effect,descricao:profile.effect}};
  return {name,type:'Magia',system:data.system,toObject:()=>foundry.utils.deepClone(data)};
}

export async function prepareAnalogousMiracle({item,c,record,source,message,karma,pay,applyMarker}){
  const actor=item.actor,requested=deityName(record.subject);
  const own=deityName(actor.system.deus?.value??actor.system.deus?.nome??actor.system.deus);
  if(own&&own===requested)throw Error('Milagre Análogo reproduz um milagre de outra divindade.');
  if(!karma)throw Error('Confira o Karma do milagre.');
  const clock=calendarNow(game)===null?'world':'tagmar',time=clock==='world'?game.time.worldTime:calendarNow(game);
  const latest=actor.getFlag(MODULE_ID,key);
  if(latest?.clock===clock&&time<latest.end)throw Error('Milagre Análogo pode ser usado uma vez por semana.');
  const spell=await analogousSource(requested);
  const native=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
  const levels=native.spellEffectLevels(spell).filter(level=>level<=10);
  if(!levels.includes(c.reviewedLevel))throw Error('Os efeitos de '+spell.name+' disponíveis por Milagre Análogo são '+(levels.join(', ')||'nenhum')+'.');
  await message.update({[status]:'running'});
  const {effect}=await grantCopiedSpell(item,spell,c.reviewedLevel,{
    level:c.reviewedLevel,minutes:10080,title:'Milagre Análogo',uses:1,prepaidForce:karma.spent
  },source.object,message,applyMarker);
  try{await pay(actor,karma,{['flags.'+MODULE_ID+'.'+key]:{clock,end:time+week}});}
  catch(error){await effect.delete();throw error;}
  await message.update({[status]:'done',content:'<p>'+esc(spell.name)+' '+c.reviewedLevel+
    ' está na aba Magia para uma evocação. Use o milagre preparado; o Karma já foi debitado.</p>'});
}

export async function resolvePersistence({item,c,record,message,karma,pay}){
  const actor=item.actor;
  const [name,grade,extra]=record.subject.split('|').map(value=>value.trim());
  const rating=Number(grade);
  const options=actor.items.filter(skill=>skill.type==='Habilidade'&&fold(skill.name)===fold(name)&&Number(skill.system.nivel)>0);
  if(extra!==undefined||options.length!==1||!Number.isInteger(rating)||rating<1||rating+2>7)
    throw Error('Informe a habilidade treinada e uma dificuldade original que permita nova tentativa.');
  const skill=options[0],data=skill.toObject();
  data.system.total=Number(data.system.total)+c.persistenceBonus;
  const retry=new CONFIG.Item.documentClass(data,{parent:actor});
  await message.update({[status]:'running'});
  if(karma)await pay(actor,karma);
  const lines=[];
  for(const difficulty of [rating+2,rating+4].filter(value=>value<=7)){
    const result=await rollSkillRank(retry);
    const achieved=result>=difficulty;
    lines.push('Tentativa '+ranks[difficulty]+': '+(achieved?'sucesso':'falha')+'.');
    if(achieved||result<=0)break;
  }
  await message.update({[status]:'done',content:'<p>'+esc(skill.name)+' · '+esc(lines.join(' '))+'</p>'});
}
