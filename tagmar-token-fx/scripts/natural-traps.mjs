import {MODULE_ID} from './core.mjs';
import {attackResult} from './cast-rules.mjs';
import {attackToChat} from './attack-chat.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';

const PATH='flags.'+MODULE_ID+'.spellTimer';
const timer=e=>e.getFlag(MODULE_ID,'spellTimer');
const point=(scene,origin,other,radius)=>{
  const scale=scene.grid.size/scene.grid.distance;
  return Number.isFinite(scale)&&scale>0&&other&&Math.hypot(origin.x-other.x,origin.y-other.y)<=radius*scale+0.001;
};

export function prepareTrap(scene,origin,profile,force,whisper){
  return {...profile,force,whisper,
    occupants:scene.tokens.filter(t=>t.actor&&point(scene,origin,center(t),profile.radius)).map(t=>t.id)};
}

export async function triggerTrap(token,applyMarker) {
  const scene=token.parent,target=token.object;
  if(!target||canvas.scene?.id!==scene.id||!['Personagem','NPC'].includes(token.actor?.type))return;
  const owners=new Map([...game.actors,...scene.tokens.map(t=>t.actor)].filter(Boolean).map(a=>[a.uuid,a]));
  for(const owner of owners.values())for(const effect of owner.effects){
    const state=timer(effect),trap=state?.naturalTrap,origin=state?.scenePoint;
    if(!trap||origin?.sceneId!==scene.id||effect.disabled||state.expired)continue;
    const clock=state.clock==='world'?game.time.worldTime:calendarNow(game);
    if(!Number.isFinite(clock)||clock>=state.endsAt)continue;
    const inside=point(scene,origin,center(token),trap.radius);
    const wasHere=trap.occupants.includes(token.id);
    if(wasHere&&!inside){
      await effect.update({[PATH+'.naturalTrap.occupants']:trap.occupants.filter(id=>id!==token.id)});
      continue;
    }
    if(!inside||wasHere)continue;
    const item=await fromUuid(state.source)??{uuid:state.source,name:'Armadilha Natural',img:effect.img,actor:owner};
    await effect.update({disabled:true,[PATH+'.expired']:true,[PATH+'.naturalTrap.triggeredBy']:token.uuid});
    const roll=await new Roll('1d20').evaluate();
    const result=attackResult(game.tagmar.tabela_resol,trap.force,roll.total,trap.damage);
    const whisper=token.hidden?game.users.filter(u=>u.isGM).map(u=>u.id):trap.whisper;
    if(token.hidden)await ChatMessage.create({
      whisper:trap.whisper,content:'<p>Você sentiu uma de suas Armadilhas Naturais disparar.</p>'
    });
    if(result.damage>0)await token.actor._aplicarDano({valor:result.damage,isCura:false,curaTipo:null,isCritico:false},target);
    await attackToChat(item,target,roll,{total:trap.force,...result},
      {whisper,damageApplied:result.damage>0,requestId:effect.uuid,useNativeCard:false,criticalDamageBase:trap.damage});
    if((result.percent??0)<(trap.triggerPercent??50)||!trap.trapStatus&&!trap.conditionSeconds)return;
    const marker=(key,fields)=>applyMarker(token.actor,item,{
      reviewedLevel:trap.tier,markerKey:effect.id+'-'+key,...fields
    },target,effect.id,whisper);
    if(trap.conditionSeconds)await marker('condicao',{
      effectName:item.name+' · '+(trap.status==='stun'?'atordoamento':'desmaio'),
      unit:'seconds',duration:trap.conditionSeconds,conditionStatus:trap.status
    });
    if(trap.penalty)await marker('penalidade',{
      effectName:item.name+' · penalidade',unit:'days',duration:trap.penaltyDays,
      skillModifier:trap.penalty,combatModifier:trap.penalty
    });
    if(trap.trapped)await marker('preso',{effectName:item.name+' · preso',
      effectCondition:'Até se libertar',effectNote:'O mestre escolhe a habilidade pertinente e pede um teste Difícil.'});
  }
}

export function registerNaturalTraps(enqueue,isGM,applyMarker){
  const trigger=token=>{if(isGM()&&token?.parent)void enqueue(()=>triggerTrap(token,applyMarker));};
  Hooks.on('createToken',trigger);
  Hooks.on('updateToken',(token,change)=>{if(Object.hasOwn(change,'x')||Object.hasOwn(change,'y'))trigger(token);});
}
