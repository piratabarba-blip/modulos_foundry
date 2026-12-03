import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {center} from './resistance-areas.mjs';
import {attackResult} from './cast-rules.mjs';
import {applyEnchantment} from './enchantment-actions.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const active=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const escape=value=>foundry.utils.escapeHTML(String(value));
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const fieldKey=field=>'nature:'+field.id;
export const natureField=field=>['nature-aid','ethereal-rain'].includes(field?.kind);

const terrain={
  'maira vet':new Set(['planicie','floresta']),
  'maira nil':new Set(['planicie','floresta']),
  'maira mon':new Set(['montanha','caverna']),
  ganis:new Set(['alto mar','praia','lago']),
  sevides:new Set(['campo','plantacao','floresta','beira de rio','horta','solo fertil'])
};
const deityAliases={vet:'maira vet',nil:'maira nil',mon:'maira mon'};
export function validateNatureAid(actor,declared){
  const faith=fold(actor.system.deus).replace(/[-‐]/g,' ').replace(/\s+/g,' ');
  const name=deityAliases[faith]??faith;
  if(!terrain[name]?.has(fold(declared)))throw Error('Confira a divindade na ficha e informe um ambiente permitido para Auxílio Natural.');
}

const location=(scene,field,token)=>{
  const point=center(token),scale=scene.grid.size/scene.grid.distance;
  return point&&scale>0&&Math.hypot(point.x-field.x,point.y-field.y)<=field.radius*scale+0.001;
};
function enemy(scene,field,token){
  const caster=scene.tokens.get(field.sourceId);
  return token.actor.uuid!==field.casterUuid&&(field.designated?.includes(token.id)||
    (token.disposition===-1&&caster?.disposition===1||token.disposition===1&&caster?.disposition===-1));
}
function creatureOfDarkness(token,field){
  const tag=fold(token.actor.system.categoria??token.actor.system.tipo_criatura);
  const category=token.actor.flags?.tagmarSync?.categoryCode;
  return field.designated?.includes(token.id)||category==='CMV'||category==='CDE'||
    /mort[oa]s?[- ]viv|d[eê]mon/.test(tag)||
    token.actor.items.some(item=>/^<(esqueleto|espectro|zumbi|fantasma|mumia|necrodragao)\b/.test(fold(item.name)));
}
function strongestAt(scene,field,token,clock){
  return (scene.getFlag(MODULE_ID,'weatherFields')??[])
    .filter(other=>other.kind==='nature-aid'&&!other.canceled&&other.clock===field.clock&&other.ready<=clock&&
      clock<other.endsAt&&location(scene,other,token))
    .sort((a,b)=>b.level-a.level||a.ready-b.ready||a.id.localeCompare(b.id))[0]?.id===field.id;
}
export async function removeNatureMarker(uuid,field){
  const actor=await fromUuid(uuid),effect=actor?.effects.find(e=>timer(e)?.useKey===fieldKey(field));
  if(effect)await effect.delete();
}

async function rainBreaksCasts(scene,field,sources){
  const seen=new Set(field.dispelled??[]);
  const candidates=new Map([...game.actors].map(actor=>[actor.uuid,actor]));
  for(const target of scene.tokens)if(target.actor)candidates.set(target.actor.uuid,target.actor);
  const names=new Map();
  for(const actor of candidates.values())for(const effect of actor.effects){
    const data=timer(effect);
    if(!active(effect)||!data?.source||seen.has(effect.uuid)||data.weatherOrigin?.id===field.id||data.useKey===fieldKey(field)||
       !Number.isInteger(data.effectLevel)||field.karma<=data.effectLevel)continue;
    const item=await fromUuid(data.source);
    const token=item?.type==='Magia'&&sources.get(item.actor?.uuid);
    if(!token)continue;
    seen.add(effect.uuid);
    await applyEnchantment({effect},()=>{});
    names.set(token,[...(names.get(token)??[]),effect.name]);
  }
  field.dispelled=[...seen];
  for(const [token,effects] of names)await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:token.actor,token}),
    whisper:token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):field.whisper,
    content:'<p>Chuva Etérea desfez '+effects.map(escape).join(', ')+'.</p>'});
}
async function rollNatureAttack(actor,token,field,whisper){
  const roll=await new Roll('1d20').evaluate();
  const result=attackResult(game.tagmar.tabela_resol,field.force,roll.total,field.damage);
  const amount=Math.min(field.damage,result.damage);
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor,token}),whisper,
    flavor:'Auxílio Natural · '+(result.color==='cinza'?'crítico, confira com a mesa':escape(result.color)+' · '+amount+' de dano')});
  if(amount)await actor._aplicarDano({valor:amount,isCura:false,curaTipo:null,isCritico:false},token.object??token);
}
export async function reconcileNature(scene,field,now,applyMarker){
  if(now<field.ready)return;
  const qualified=new Map();
  for(const token of scene.tokens){
    if(!token.actor||!location(scene,field,token)||qualified.has(token.actor.uuid)||
      token.actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))continue;
    if(field.kind==='nature-aid'&&(!enemy(scene,field,token)||!strongestAt(scene,field,token,now)))continue;
    qualified.set(token.actor.uuid,token);
  }
  if(field.kind==='ethereal-rain')await rainBreaksCasts(scene,field,qualified);
  for(const uuid of field.inside)if(!qualified.has(uuid))await removeNatureMarker(uuid,field);
  const source=await fromUuid(field.itemUuid);
  if(!source)return;
  for(const [uuid,token] of qualified){
    const actor=token.actor,id=actor.uuid.replaceAll('.','_');
    const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):field.whisper;
    if(field.kind==='ethereal-rain'&&!creatureOfDarkness(token,field))continue;
    const first=!Object.hasOwn(field.resistance,id);
    if(first){
      const result=await spellResistance(actor,field.force,'Magía',{whisper});
      if(typeof result?.success!=='boolean')throw Error('Confira a RM de '+actor.name+'.');
      field.resistance[id]=result.success;
      if(!result.success&&field.kind==='nature-aid'&&field.damage)await rollNatureAttack(actor,token,field,whisper);
    }
    if(!field.resistance[id]&&!actor.effects.some(effect=>active(effect)&&timer(effect)?.useKey===fieldKey(field)))
      await applyMarker(actor,source,{reviewedLevel:field.level,effectName:field.name+' '+field.level,
        useKey:fieldKey(field),combatModifier:-field.penalty,skillModifier:-field.penalty,
        effectNote:'A penalidade termina ao sair da área ou quando o efeito termina.'
      },token.object??{document:token},field.id,whisper,{clock:field.clock,endsAt:field.endsAt});
  }
  field.inside=[...qualified.keys()];
}
