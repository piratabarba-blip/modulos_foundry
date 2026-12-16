import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const path=actor=>actor.type==='NPC'?'system.karma_npc':'system.karma';
const active=effect=>{
  const data=timer(effect);
  if(!data||data.expired||effect.disabled||effect.isSuppressed)return false;
  const now=data.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(now)&&now<data.endsAt;
};

export function interferenceMarks(actor){
  return actor?.effects.filter(effect=>timer(effect)?.karmaInterference&&active(effect))??[];
}

export function karmaInterference(item,context){
  const data=context?.source;
  if(!data?.id||!data.parent?.id)throw Error('Confira o token de origem da interferência.');
  return {...item,sourceId:data.id,sceneId:data.parent.id,sourceActor:data.actor.uuid,castId:context.castId};
}

export function assertKarmaReach(actor,scene){
  for(const mark of interferenceMarks(actor)){
    const rule=timer(mark).karmaInterference;
    if(rule.kind!=='shackle'||rule.tether===false)continue;
    const area=game.scenes.get(rule.sceneId),source=area?.tokens.get(rule.sourceId);
    const point=source&&center(source),scale=area?.grid.size/area?.grid.distance;
    const recipients=area?.tokens.filter(token=>token.actor?.uuid===actor.uuid)??[];
    if(scene?.id!==area?.id||!point||!recipients.some(token=>{
      const position=center(token);
      return position&&Math.hypot(point.x-position.x,point.y-position.y)<=(rule.radius??20)*scale+0.001;
    }))throw Error('Grilhão espiritual impede a magia fora dos '+(rule.radius??20)+' metros do evocador.');
  }
}

export function karmaSurcharge(actor,level){
  if(!Number.isSafeInteger(level)||level<=0)return 0;
  let shackle=0,theft=0;
  for(const mark of interferenceMarks(actor)){
    const rule=timer(mark).karmaInterference;
    if(rule.kind==='shackle')shackle=Math.max(shackle,rule.extra);
    else if(rule.kind==='theft')theft=Math.max(theft,level*(rule.perLevel??(rule.extra?1:0)));
  }
  return shackle+theft;
}

function evocationRounds(item){
  const text=String(item.system.efeito??item.system.descricao??'').replace(/<[^>]+>/g,' ');
  const entry=fold(text.match(/Evoca[cç][aã]o\s*:\s*([^;\r\n]{0,80})/iu)?.[1]??'');
  if(entry.startsWith('instant'))return 0;
  const value=Number(entry.match(/^\s*(\d+)/)?.[1]??(entry.includes('uma rodada')?1:0));
  if(/^\s*\d+\s*minuto/.test(entry))return value*4;
  if(/^\s*\d+\s*(hora|dia)/.test(entry))return Number.MAX_SAFE_INTEGER;
  return Math.max(1,value);
}

export async function resistManaDisturbance(item,message,preparation){
  if(item.type!=='Magia')return true;
  const marks=interferenceMarks(item.actor).filter(effect=>timer(effect).karmaInterference.kind==='theft'&&timer(effect).karmaInterference.check!==false);
  if(!marks.length)return true;
  const evocation=Number.isFinite(preparation)?Math.ceil(preparation/15):evocationRounds(item);
  if(!evocation)return true;
  const remaining=Math.max(...marks.map(effect=>{
    const data=timer(effect),now=data.clock==='world'?game.time.worldTime:calendarNow(game);
    return Math.ceil((data.endsAt-now)/15);
  }));
  const actor=item.actor;
  const skill=actor.items.find(row=>row.type==='Habilidade'&&fold(row.name)==='concentracao'&&Number(row.system.nivel)>0);
  const useSkill=Boolean(skill&&Number.isFinite(Number(skill.system.fa??skill.system.total)));
  const value=useSkill?Number(skill.system.fa??skill.system.total):Number(actor.system.atributos.INT);
  const required=Math.max(...marks.map(e=>timer(e).karmaInterference[useSkill?'concentration':'intellect']??(useSkill?4:5))),colors=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
  const column=game.tagmar.tabela_resol.find(row=>row[0]===Math.max(-7,Math.min(20,Math.trunc(value))));
  if(!column)throw Error('Confira Intelecto ou Concentração da ficha.');
  for(let i=1;i<=Math.min(evocation,remaining);i++){
    const roll=await new Roll('1d20').evaluate();
    const success=colors.indexOf(column[roll.total])>=required;
    await roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),whisper:message.whisper,
      flavor:'<p>Roubar Energia · '+(useSkill?'Concentração':'Intelecto')+' ('+['','Rotineiro','Fácil','Médio','Difícil','Muito Difícil','Absurdo','Impossível'][required]+')'+
        ' · rodada '+i+' · '+(success?'Passou':'Falhou')+'</p>'});
    if(!success)return false;
  }
  return true;
}

export async function creditStolenKarma(actor,spent){
  if(spent<=0)return;
  const mark=interferenceMarks(actor).find(effect=>timer(effect).karmaInterference.steals);
  if(!mark)return;
  const rule=timer(mark).karmaInterference;
  const source=game.scenes.get(rule.sceneId)?.tokens.get(rule.sourceId)?.actor;
  if(!source||source.uuid!==rule.sourceActor)return;
  const resource=foundry.utils.getProperty(source,path(source));
  if(!resource||!Number.isFinite(resource.value)||!Number.isFinite(resource.max))return;
  const every=Math.max(1,rule.every??3),carry=rule.carry??0,total=carry+spent,points=Math.floor(total/every);
  await mark.update({['flags.'+MODULE_ID+'.spellTimer.karmaInterference.carry']:total%every});
  if(points>0)await source.update({[path(source)+'.value']:Math.min(resource.max,resource.value+points)});
}

