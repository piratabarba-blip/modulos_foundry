import {MODULE_ID} from './core.mjs';
import {aidLevel,spellByName} from './auxilio-incerto.mjs';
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

export const miracleName=key=>spellSources[deityName(key)]?.[0];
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
  if(!karma)throw Error('Confira o Karma do milagre.');
  const clock=calendarNow(game)===null?'world':'tagmar',time=clock==='world'?game.time.worldTime:calendarNow(game);
  const fx=c.grantFx,old=actor.getFlag(MODULE_ID,key);
  let spell;
  if(fx){
    if(fx.rest&&old?.clock===clock&&old.end>time)throw Error('Milagre Análogo em recarga por mais '+Math.ceil((old.end-time)/60)+' min.');
    const option=fx.choices.find(row=>fold(row)===fold(record.subject)||deityName(row.split('=')[0])===requested);
    if(!option)throw Error('Escolha uma opção da lista de milagres.');
    const [origin,name]=option.split('=').map(t=>t.trim());
    if(fold(miracleName(origin))===fold(name)){
      try{spell=await analogousSource(origin)}catch{spell=await spellByName(name)}
    }else spell=await spellByName(name);
    if(!spell&&Object.hasOwn(bookMiracles,name)){
      const data={name,type:'Magia',img:'icons/svg/book.svg',system:{efeito:bookMiracles[name].effect}};
      spell={...data,toObject:()=>foundry.utils.deepClone(data)};
    }
    if(!spell)throw Error('Confira o nome de '+name+' no compêndio ou ajuste a lista no FX.');
  }else spell=await analogousSource(requested);
  const native=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
  const levels=native.spellEffectLevels(spell).filter(level=>fx||level<=10);
  const desired=fx?.tier||c.reviewedLevel;
  const level=fx?.next?aidLevel(desired,levels):desired;
  if(!levels.includes(level))throw Error('Os efeitos de '+spell.name+' disponíveis por Milagre Análogo são '+(levels.join(', ')||'nenhum')+'.');
  await message.update({[status]:'running'});
  const {effect}=await grantCopiedSpell(item,spell,level,{
    level:c.reviewedLevel,minutes:fx?.minutes??10080,title:'Milagre Análogo',uses:fx?.uses??1,copyEditor:!!fx,prepaidForce:karma.spent
  },source.object,message,applyMarker);
  try{await pay(actor,karma,{['flags.'+MODULE_ID+'.'+key]:{clock,end:time+(fx?fx.rest*60:week)}});}
  catch(error){await effect.delete();throw error;}
  await message.update({[status]:'done',content:'<p>'+esc(spell.name)+' '+level+
    ' está na aba Magia para '+(fx?.uses??1)+' uso(s). '+(karma.paymentMode==='manual'?'Desconte manualmente '+karma.spent+' de Karma.':'Karma já debitado.')+'</p>'});
}

export async function resolvePersistence({item,c,record,message,karma,pay}){
  const actor=item.actor;
  const [name,grade,extra]=record.subject.split('|').map(value=>value.trim());
  const rating=Number(grade),fx=c.retryFx,step=fx?.retryStep??2;
  const options=actor.items.filter(skill=>skill.type==='Habilidade'&&(skill.id===name||fold(skill.name)===fold(name))&&(fx||Number(skill.system.nivel)>0));
  if(extra!==undefined||options.length!==1||!Number.isInteger(rating)||rating<1||rating>7||!fx&&rating+2>7)
    throw Error('Informe nome único ou ID da habilidade e dificuldade de 1 a 7.');
  const skill=options[0],data=skill.toObject();
  const trained=Number(skill.system.nivel)>0;
  data.system.total=(Number(skill.system.total)||0)+c.persistenceBonus;
  if(!trained&&fx)data.system.bonus=(Number(skill.system.bonus)||0)+c.persistenceBonus;
  const retry=new CONFIG.Item.documentClass(data,{parent:actor});
  await message.update({[status]:'running'});
  if(karma)await pay(actor,karma);
  const lines=[];
  for(let attempt=1;attempt<=(fx?.retryCount??2);attempt++){
    const raw=rating+step*attempt;
    if(raw>7&&(!fx||attempt>1))break;
    const difficulty=Math.min(7,raw);
    const result=await rollSkillRank(retry);
    const achieved=result>=difficulty;
    lines.push('Tentativa '+ranks[difficulty]+': '+(achieved?'sucesso':'falha')+'.');
    if(achieved||result<0||result===0&&(fx?.retryStop??true))break;
  }
  await message.update({[status]:'done',content:'<p>'+esc(skill.name)+' · ajuste de '+c.persistenceBonus+' colunas · '+esc(lines.join(' '))+'</p>'});
}
