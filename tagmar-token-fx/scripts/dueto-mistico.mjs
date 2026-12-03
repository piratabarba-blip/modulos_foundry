import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const esc=text=>foundry.utils.escapeHTML(String(text));
const loc=(token,axis)=>token._source[axis]+token[axis==='x'?'width':'height']*token.parent.grid.size/2;
const path=(actor,key)=>'system.'+key+(actor.type==='NPC'?'_npc':'')+'.value';
const get=(actor,key)=>Number(foundry.utils.getProperty(actor,path(actor,key)));
const protectedStatus=actor=>['dead','unconscious','defeated'].some(id=>actor?.statuses.has(id));
const ending=new Set();

function active(effect){
  const state=timer(effect);
  if(!state?.mysticDuet||effect.disabled||effect.isSuppressed||state.expired)return false;
  const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(now)&&now<state.endsAt;
}
const profiles=actor=>actor?.effects?.filter(active)??[];

function paired(effect){
  const data=timer(effect)?.mysticDuet,scene=game.scenes.get(data?.scene);
  const token=scene?.tokens.get(data.token),partner=scene?.tokens.get(data.partner);
  const counterpart=partner?.actor?.effects.find(mark=>active(mark)&&timer(mark)?.mysticDuet.id===data.id);
  if(!token?.actor||token.actor.uuid!==effect.parent.uuid||!counterpart)return null;
  return {token,partner,mark:effect,counterpart,data};
}

function inside(left,right,radius){
  const scale=left?.parent?.grid.size/left?.parent?.grid.distance;
  return Number.isFinite(scale)&&scale>0&&left.parent.id===right?.parent?.id&&
    Math.hypot(loc(left,'x')-loc(right,'x'),loc(left,'y')-loc(right,'y'))<=scale*radius+0.001;
}

export function activeDuet(actor){
  const pairs=profiles(actor).map(paired).filter(pair=>pair&&get(pair.partner.actor,'karma')>0&&get(actor,'karma')>0&&
    !protectedStatus(actor)&&!protectedStatus(pair.partner.actor)&&inside(pair.token,pair.partner,pair.data.radius));
  return pairs.sort((a,b)=>b.data.level-a.data.level)[0];
}

export function duetKarmaCost(item,cost){
  const duet=activeDuet(item.actor);
  if(!duet||cost.prepaid)return cost;
  const companion=duet.partner.actor,extra=Math.min(get(companion,'karma'),Math.ceil(cost.spent/5));
  return extra>0?{...cost,force:cost.force+extra,duet:{id:duet.data.id,extra}}:cost;
}

function requireDuet(actor,data){
  const pair=activeDuet(actor);
  if(!pair||pair.data.id!==data.id||get(pair.partner.actor,'karma')<data.extra)
    throw Error('O parceiro mudou de posição ou ficou sem o Karma previsto. Confira o Dueto antes de evocar.');
  return pair;
}

export async function withDuetDebit(actor,cost,changes,debit){
  if(!cost.duet)return debit(changes);
  const duet=requireDuet(actor,cost.duet),partner=duet.partner.actor;
  const personalEF=path(actor,'ef'),value=Number(changes[personalEF]);
  const originalEF=get(actor,'ef'),split=Number.isFinite(value)&&value<originalEF?Math.floor((originalEF-value)/2):0;
  const beforePartner=get(partner,'karma'),beforeEF=get(partner,'ef'),extra=cost.duet.extra;
  const restore={[path(partner,'karma')]:beforePartner,...(split?{[path(partner,'ef')]:beforeEF}:{})};
  await partner.update({[path(partner,'karma')]:beforePartner-extra,...(split?{[path(partner,'ef')]:beforeEF-split}:{})},{duetDebit:true});
  try{
    await debit(split?{...changes,[personalEF]:value+split}:changes);
  }catch(error){await partner.update(restore);throw error;}
  if(beforePartner===extra||get(actor,'karma')===0||split&&beforeEF-split<=0)await dissolve(duet.mark);
}

export async function splitDuetCastLife(actor,damage){
  if(!Number.isSafeInteger(damage)||damage<2)return damage;
  const pair=activeDuet(actor);
  if(!pair)return damage;
  const partner=pair.partner.actor,shared=Math.floor(damage/2),before=get(partner,'ef');
  if(!Number.isFinite(before))throw Error('Confira a EF do parceiro do Dueto.');
  await partner.update({[path(partner,'ef')]:before-shared});
  return damage-shared;
}

async function dissolve(effect){
  const data=timer(effect)?.mysticDuet;
  if(!data||ending.has(data.id))return;
  ending.add(data.id);
  try{
    const scene=game.scenes.get(data.scene);
    for(const id of [data.token,data.partner]){
      const actor=scene?.tokens.get(id)?.actor;
      const mark=actor?.effects.find(entry=>timer(entry)?.mysticDuet?.id===data.id);
      if(mark)await mark.delete();
    }
  }finally{ending.delete(data.id);}
}

export async function prepareMysticDuet({item,c,source,targets,message,karma,pay,sender,applyMarker}){
  const pair=targets.length===1?[source,targets[0]]:targets;
  if(pair.length!==2||!pair.every(token=>token?.actor)||pair[0].actor.uuid===pair[1].actor.uuid)
    throw Error('Marque dois místicos distintos ou um se o evocador participar do Dueto.');
  const radius=c.mysticDuet.radius;
  if(!inside(pair[0],pair[1],radius))throw Error('Os dois místicos precisam começar a no máximo '+radius+' m.');
  if(pair.some(token=>!token.actor.testUserPermission(sender,'OWNER')))
    throw Error('A mestragem precisa confirmar o consentimento dos dois místicos.');
  if(pair.some(token=>get(token.actor,'karma')<=0||protectedStatus(token.actor)||!token.actor.items.some(entry=>entry.type==='Magia')))
    throw Error('Cada participante precisa estar consciente e ter Karma e uma magia na ficha.');
  if(!karma)throw Error('Informe o Karma do ritual.');
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  if(pair.some(token=>get(token.actor,'karma')===0)){
    await message.update({[status]:'done',content:'<p>O Dueto cessou porque um dos místicos ficou sem Karma.</p>'});
    return;
  }
  for(const [index,token] of pair.entries()){
    const companion=pair[1-index];
    await applyMarker(token.actor,item,{effectName:'Dueto Místico · '+companion.name,reviewedLevel:c.reviewedLevel,
      markerKey:message.id,duration:c.reviewedLevel,unit:'days',
      mysticDuet:{id:message.id,token:token.id,partner:companion.id,scene:token.parent.id,radius,level:c.reviewedLevel},
      effectNote:'Compartilha Karma e Aura em até '+radius+' m. Remova o efeito para encerrar o vínculo nas duas fichas.'
    },token.object,message.id,message.whisper);
  }
  await message.update({[status]:'done',content:'<p>'+esc(pair[0].name)+' e '+esc(pair[1].name)+' estão ligados por '+c.reviewedLevel+' dia(s).</p>'});
}

export function registerMysticDuet(enqueue,primary){
  const proto=CONFIG.Actor.documentClass?.prototype,original=proto?._rollResistencia;
  if(original&&!original.tagmarMysticDuet){
    async function resistance(force,kind,...args){
      const pair=/^mag/i.test(String(kind))?activeDuet(this):null;
      const aura=Number(pair?.partner.actor.system.atributos?.AUR)||0;
      if(!aura)return original.call(this,force,kind,...args);
      const actor=new Proxy(this,{get(document,key){
        if(key==='system')return new Proxy(document.system,{get(system,field){
          return field==='rm'?Number(system.rm)+aura:Reflect.get(system,field,system);
        }});
        return Reflect.get(document,key,document);
      }});
      return original.call(actor,force,kind,...args);
    }
    resistance.tagmarMysticDuet=true;
    proto._rollResistencia=resistance;
  }
  const primaryGM=()=>primary()?.id===game.user.id;
  const expire=effect=>{
    const state=timer(effect);
    if(primaryGM()&&state?.mysticDuet)void enqueue(()=>dissolve(effect));
  };
  Hooks.on('deleteActiveEffect',expire);
  Hooks.on('updateActiveEffect',effect=>{if(effect.disabled||timer(effect)?.expired)expire(effect);});
  Hooks.on('createActiveEffect',effect=>{
    if(primaryGM()&&effect.parent?.documentName==='Actor'&&protectedStatus(effect.parent))
      for(const mark of profiles(effect.parent))expire(mark);
  });
  Hooks.on('updateActor',(actor,changes,options)=>{
    if(primaryGM()&&!options?.duetDebit&&(get(actor,'karma')<=0||get(actor,'ef')<=0||protectedStatus(actor)))
      for(const mark of profiles(actor))expire(mark);
  });
}
