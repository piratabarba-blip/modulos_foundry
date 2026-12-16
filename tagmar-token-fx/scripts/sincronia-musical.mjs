import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {silenceContains} from './silencio-effects.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const flag='flags.'+MODULE_ID+'.spellTimer';
const key='soundFields';
const esc=value=>foundry.utils.escapeHTML(String(value));
const norm=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
export const isMusicSync=item=>item.type==='Magia'&&norm(item.name)==='sincronia musical'&&
  spellFingerprint(item.system.efeito?.trim()||item.system.descricao)==='1012:7402880170a31a3f';

function alive(state,effect){
  const current=state.clock==='world'?game.time.worldTime:calendarNow(game);
  return !effect.disabled&&!effect.isSuppressed&&!state.expired&&
    (state.endsAt===null||Number.isFinite(current)&&current<state.endsAt);
}

export function synchronizedAnchor(scene,entry){
  return scene.tokens.get(entry.musicSync?.anchor??entry.source);
}

async function activeSongs(source,scene){
  const actor=source.actor;
  const roster=[];
  for(const entry of scene.getFlag(MODULE_ID,key)??[]){
    if(entry.source!==source.id||entry.musicSync)continue;
    const spell=await fromUuid(entry.item);
    const mark=actor.effects.find(effect=>timer(effect)?.markerKey===entry.id&&alive(timer(effect),effect));
    if(spell&&mark)roster.push({spell,field:entry,mark,level:entry.level,spent:entry.karmaSpent});
  }
  for(const mark of actor.effects){
    const state=timer(mark),song=state?.songChannel;
    if(!song||song.sceneId!==scene.id||song.synchronized||!alive(state,mark))continue;
    const spell=await fromUuid(state.source);
    if(spell)roster.push({spell,channel:song,mark,level:state.effectLevel,spent:state.castKarma});
  }
  return roster;
}

export async function synchronizeMusic({item,c,settings={},record,source,target,scene,message,karma,pay}){
  const actor=item.actor;
  const [name,sourceType,extra]=String(record.subject).split('|').map(norm);
  const voice=sourceType==='voz'||sourceType==='canto';
  if(!name||(!voice&&sourceType!=='instrumento')||extra!==undefined)
    throw Error('Informe “Nome da magia | voz” ou “Nome da magia | instrumento”.');
  const anchor=voice?source:target;
  if(!anchor||anchor.parent.id!==scene.id||silenceContains(scene,anchor))throw Error('Marque a fonte tocada do instrumento ou verifique o Silêncio.');
  const roster=(await activeSongs(source,scene)).filter(row=>norm(row.spell.name)===name);
  if(roster.length!==1)throw Error('Escolha uma magia musical ativa da sua ficha que ainda exija concentração.');
  const song=roster[0];
  if(settings.matchLevel!==false&&song.level!==c.reviewedLevel)
    throw Error('Use o nível '+song.level+' da música original.');
  if(!karma||settings.matchKarma!==false&&song.spent!==karma.spent)
    throw Error('Use o mesmo Karma da música original'+(song.spent?': '+song.spent+'.':'.'));
  await message.update({[status]:'running'});
  await pay(actor,karma);
  const origin={anchor:anchor.id,voice};
  if(song.field){
    const fields=scene.getFlag(MODULE_ID,key)??[];
    await scene.setFlag(MODULE_ID,key,fields.map(row=>row.id===song.field.id?{...row,musicSync:origin}:row));
    await song.mark.update({[flag+'.note']:'Sincronia Musical mantém o som na fonte. Use a magia original para encerrar.'});
  }else{
    const actors=new Map(scene.tokens.filter(token=>token.actor).map(token=>[token.actor.uuid,token.actor]));
    for(const receiver of actors.values()){
      for(const effect of receiver.effects){
        const temp=timer(effect),link=temp?.song;
        if(link?.id===song.channel.id&&alive(temp,effect))
          await effect.update({[flag+'.song.sourceId']:anchor.id,[flag+'.song.synchronized']:true});
      }
    }
    await song.mark.update({[flag+'.songChannel.synchronized']:true,[flag+'.note']:
      'Sincronia Musical mantém a canção na fonte. Remova este efeito para interrompê-la.'});
  }
  await message.update({[status]:'done',content:'<p>'+esc(song.spell.name)+' continua pela fonte '+esc(anchor.name)+
    ' pelo prazo original. O evocador pode conjurar outras magias.</p>'});
}
