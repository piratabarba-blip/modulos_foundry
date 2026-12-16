import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const status='flags.'+MODULE_ID+'.castRequest.status';
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const esc=text=>foundry.utils.escapeHTML(String(text));
const elements=new Set(['fire','water','cold','earth','air']);
const spellNames=new Set([
  'bola de fogo','piromanipulação','imolação','aura elemental','fogo divino',
  'aeroataque','rajada de vento','tufão','tornado','tromba de água','avalanche',
  'enxurrada','onda','jato de água','jato d’água','muralha de fogo','muralha de gelo',
  'congelamento','nevasca','chuva de gelo','tempestade de gelo','golpe de pedra',
  'estilhaços de gelo','projétil de gelo','terremoto','chuva de pedras','erupção'
].map(fold));

function present(object){
  return object&&['Pertence','Combate','Defesa'].includes(object.type)&&
    (object.type!=='Pertence'||Number(object.system.quant)>0)&&!object.system.inTransport;
}

export function elementalReceptacleBonus(item,c){
  if(item.type!=='Magia'||!item.actor||
    !(c.damage>0||c.resolution==='attack'))return null;
  const standard=elements.has(c.damageElement)||spellNames.has(fold(item.name));
  let best=null;
  for(const effect of item.actor.effects){
    const state=timer(effect),mark=state?.elementalReceptacle;
    if(!mark||(!standard&&!mark.all)||effect.disabled||effect.isSuppressed||state.expired||!present(item.actor.items.get(mark.object)))continue;
    const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
    if(!Number.isFinite(now)||now>=state.endsAt)continue;
    if(!best||mark.tier>best.tier)best=mark;
  }
  return best;
}

export async function prepareElementalReceptacle({item,c,record,source,message,karma,pay,applyMarker}){
  const actor=item.actor,name=fold(record?.subject);
  const matches=actor.items.filter(object=>object.id!==item.id&&(fold(object.name)===name||object.id===record.subject.trim()||object.uuid===record.subject.trim())&&present(object));
  if(!name||matches.length!==1)throw Error('Informe o nome exato e único do objeto que o místico está carregando.');
  if(!karma)throw Error('Confira o Karma reservado para o ritual.');
  const object=matches[0],rule=c.elementalReceptacle;
  const silver=Number(actor.system.dinheiro?.mp);
  if(rule.fee&&!(silver>=rule.fee))throw Error('Confira o pagamento de '+rule.fee+' MP para o objeto.');
  await message.update({[status]:'running'});
  await pay(actor,karma,rule.fee?{'system.dinheiro.mp':silver-rule.fee}:{});
  await applyMarker(actor,item,{reviewedLevel:c.reviewedLevel,...(rule.seconds?{duration:rule.seconds,unit:'seconds',longDuration:true}:{duration:2,unit:'days'}),
    useKey:'receptaculo-elemental:'+object.id,effectName:'Receptáculo de Elementos · '+object.name,
    elementalReceptacle:{...rule,object:object.id,tier:c.reviewedLevel},
    effectNote:'Com o objeto, +'+rule.damage+' no dano base e +'+rule.column+' colunas nas magias '+(rule.all?'':'elementais ')+'que causem dano ou tenham ataque.'
  },source.object,message.id,message.whisper);
  await message.update({[status]:'done',content:'<p>'+esc(object.name)+' recebe a energia dos quatro elementais por '+(rule.seconds?rule.seconds+' s':'dois dias')+'. '+esc(c.effectNote??'')+'</p>'});
}
