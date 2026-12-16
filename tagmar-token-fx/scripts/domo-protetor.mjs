import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {attackResult} from './cast-rules.mjs';
import {itemAttackResult} from './item-attack.mjs';
import {attackColumnAddition,attackDamageAddition} from './attack-augments.mjs';
import {roarAttackPenalty} from './roar-effects.mjs';

const timerKey='flags.'+MODULE_ID+'.spellTimer';
const state=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const primaryRound=()=>game.combat?.started?game.combat:null;
const esc=value=>foundry.utils.escapeHTML(String(value));

function usable(effect,timer){
  if(!timer?.dome||effect.disabled||effect.isSuppressed||timer.expired)return false;
  const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
  return !Number.isFinite(now)||!Number.isFinite(timer.endsAt)||now<timer.endsAt;
}

function actorsFor(scene){
  const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
  return actors.values();
}

export function crossingCircle(start,end,point,radius){
  const x=start.x-point.x,y=start.y-point.y,dx=end.x-start.x,dy=end.y-start.y;
  const a=dx*dx+dy*dy,b=2*(x*dx+y*dy),c=x*x+y*y-radius*radius;
  if(a<=0)return null;
  const discriminant=b*b-4*a*c;
  if(discriminant<0)return null;
  const root=Math.sqrt(discriminant);
  return [(-b-root)/(2*a),(-b+root)/(2*a)].find(t=>t>=0&&t<=1)??null;
}

export function crossedDome(scene,source,target,origin=null){
  if(!scene||!source||!target||source.id===target.id)return null;
  const start=origin??center(source),end=center(target),scale=scene.grid.size/scene.grid.distance;
  if(!start||!end||!(scale>0))return null;
  let first=null;
  for(const actor of actorsFor(scene))for(const effect of actor.effects){
    const timer=state(effect),dome=timer?.dome;
    if(!usable(effect,timer)||!dome.active||dome.sceneId!==scene.id)continue;
    const hit=crossingCircle(start,end,dome,dome.radius*scale);
    if(hit!==null&&(!first||hit<first.hit))first={effect,dome,hit};
  }
  return first;
}

export async function resolveDomeImpact({barrier,item,c,roll,force,augments,table}){
  roll??=await new Roll('1d20').evaluate();
  const {effect,dome}=barrier;
  let result;
  if(item.type==='Combate'){
    const target={system:{d_ativa:{categoria:'P',valor:dome.defense}}};
    result=itemAttackResult(item,target,table,roll.total,attackColumnAddition(augments));
    result.damage+=attackDamageAddition(augments,item,result);
  }else{
    const column=(force??c.fa)-roarAttackPenalty(item.actor);
    const raw=c.fireballLevel||c.spellAttack?column:c.column-(c.defense?dome.defense:0);
    result=attackResult(table,raw,roll.total,c.damage);
  }
  const base='O ataque atingiu a barreira P'+dome.defense+' do Domo Protetor.';
  if(result.critical&&result.color==='cinza')
    return {roll,description:base+' Resolva o crítico contra o domo e registre o dano final em Efeitos.'};
  if(result.damage<=0)return {roll,description:'O ataque não causou dano à barreira do Domo Protetor.'};
  const broken=result.damage>dome.absorption;
  if(broken)await effect.delete();
  return {roll,description:base+' Impacto: '+result.damage+'. '+(broken?'O domo se rompeu.':'O domo absorveu o golpe.')};
}

async function removeRegion(dome){
  const scene=game.scenes.get(dome?.sceneId);
  const doc=scene?.regions.get(dome?.regionId);
  if(doc)await doc.delete();
}

function exitPoint(token,origin,radius){
  const position=center(token.document),size=Math.max(token.w,token.h)/2;
  let dx=position.x-origin.x,dy=position.y-origin.y;
  if(Math.hypot(dx,dy)<0.01)dx=1;
  const ratio=(radius+size+1)/Math.hypot(dx,dy);
  const destination={x:origin.x+dx*ratio,y:origin.y+dy*ratio};
  const x=destination.x-token.w/2,y=destination.y-token.h/2,rect=canvas.dimensions.sceneRect;
  if(x<rect.x||y<rect.y||x+token.w>rect.right||y+token.h>rect.bottom)return null;
  if(token.checkCollision(destination,{origin:position,type:'move'}))return null;
  return {x,y};
}

export async function resolveDome({item,c,scene,source,request,message,targetIds,karmaCost,applyMarker,payFxKarma}){
  const actor=item.actor,radius=Number(request.amount),origin=center(source),scale=scene.grid.size/scene.grid.distance;
  if(!origin||!(scale>0)||!Number.isSafeInteger(radius)||radius<1||radius>(c.amountMax??6)||!karmaCost)
    throw Error('Confira o raio de 1 a '+(c.amountMax??6)+' metros, a escala e o Karma do Domo Protetor.');
  const protectedIds=new Set([source.id,...targetIds]);
  const unprotected=canvas.tokens.placeables.filter(token=>token.actor&&['NPC','Personagem'].includes(token.actor.type)&&
    !protectedIds.has(token.id)&&Math.hypot(token.center.x-origin.x,token.center.y-origin.y)<=radius*scale);
  const status='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[status]:'running'});
  let region;
  try{
    await payFxKarma(actor,karmaCost);
    [region]=await scene.createEmbeddedDocuments('Region',[{
      name:'Domo Protetor',color:'#94ccf6',visibility:CONST.REGION_VISIBILITY.ALWAYS,
      shapes:[{type:'ellipse',x:origin.x,y:origin.y,radiusX:radius*scale,radiusY:radius*scale}],
      flags:{[MODULE_ID]:{domeCast:message.id}}
    }]);
    if(!region)throw Error('Não foi possível registrar o círculo do domo.');
    const dome={...c.dome,active:true,sceneId:scene.id,regionId:region.id,x:origin.x,y:origin.y,radius};
    await applyMarker(actor,item,{...c,useKey:'domo-protetor-'+message.id,domeState:dome},source.object,message.id,message.whisper,
      {scenePoint:{sceneId:scene.id,x:origin.x,y:origin.y},castKarma:karmaCost.spent});
    const results=[];
    for(const token of unprotected){
      const outcome=await spellResistance(token.actor,karmaCost.force,'Magía',{whisper:message.whisper,card:message,token:token});
      if(typeof outcome?.success!=='boolean')throw Error('Confira o resultado da RM de '+token.name+'.');
      if(outcome.success)continue;
      const destination=exitPoint(token,origin,radius*scale);
      if(destination)await token.document.update(destination,{animate:false});
      results.push(token.name+(destination?' saiu do domo.':' deve sair do domo pela rota indicada pelo mestre.'));
    }
    await message.update({[status]:'done',content:'<p>Domo Protetor de '+radius+' m · P'+dome.defense+' · absorção '+dome.absorption+' por golpe.</p>'+
      results.map(result=>'<p>'+esc(result)+'</p>').join('')});
  }catch(error){
    if(region&&!actor.effects.some(effect=>state(effect)?.dome?.regionId===region.id))await region.delete();
    await message.update({[status]:'interrupted',content:'<p>Confira o domo, o Karma e os deslocamentos antes de repetir.</p>'});
    throw error;
  }
}

export async function toggleDome(effect){
  const timer=state(effect),dome=timer?.dome,combat=primaryRound();
  if(!effect?.parent?.isOwner||!usable(effect,timer)||!dome?.toggle)throw Error('Este domo não pode ser alternado.');
  const round=combat?combat.id+':'+combat.round:'world:'+Math.floor(game.time.worldTime/15);
  if(dome.lastToggle===round)throw Error('Só é possível alternar o domo uma vez por rodada.');
  await effect.update({[timerKey+'.dome.active']:!dome.active,[timerKey+'.dome.lastToggle']:round});
}

export function registerDomes(enqueue,isPrimary){
  Hooks.on('deleteActiveEffect',effect=>{
    const dome=state(effect)?.dome;
    if(dome&&isPrimary())enqueue(()=>removeRegion(dome));
  });
  Hooks.on('updateActiveEffect',effect=>{
    const timer=state(effect),dome=timer?.dome;
    if(!dome||!isPrimary())return;
    enqueue(async()=>{
      const current=state(effect);
      if(!usable(effect,current)){await removeRegion(dome);return;}
      const region=game.scenes.get(dome.sceneId)?.regions.get(dome.regionId);
      if(region&&region.hidden===current.dome.active)await region.update({hidden:!current.dome.active});
    });
  });
}

