import {MODULE_ID,edgeDistance} from './core.mjs';
import {summonState,dismissSummon} from './summoning.mjs';
import {center} from './resistance-areas.mjs';

const path='flags.'+MODULE_ID+'.',status=path+'castRequest.status';
const pending='pendingDeformedUndead',used='deformedCorpseReservation',built='deformedUndead';
const norm=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
const dead=actor=>actor?.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||
  Number(actor?.system[actor.type==='NPC'?'ef_npc':'ef']?.value)<=-16;
const marked=(token)=>token.getFlag(MODULE_ID,used);
const range=(scene,a,b)=>{
  if(!a||!b)return Infinity;
  const scale=scene.grid.distance/scene.grid.size;
  return Math.hypot((a.x-b.x)*scale,(a.y-b.y)*scale,(a.elevation??0)-(b.elevation??0));
};
const at=(token)=>{
  const point=token&&center(token);
  return point?{...point,elevation:token.elevation}:null;
};
const updateToken=async(token,data)=>token.update(data,{animate:false});

export function deformedBonuses(rule,count){
  if(!Number.isInteger(count)||count<2||(rule.kind==='per-corpse'?count>rule.bodies:count!==rule.bodies))
    throw Error(rule.kind==='per-corpse'?'Essa versão aceita de 2 a '+rule.bodies+' cadáveres no ritual.':
      'Esse efeito exige '+rule.bodies+' cadáveres por criatura.');
  const scale=rule.kind==='per-corpse'?count:1;
  return {ef:rule.ef*scale,eh:rule.eh*scale,column:rule.column*scale,damage:rule.damage??0,count};
}

function tooFar(scene,source,token,{distance=2}={}){
  if(distance===null)return false;
  const meters=distance===1||distance===1.5?edgeDistance(scene,source,token,{elevation:true}):range(scene,at(source),at(token));
  return meters>distance+0.001;
}

function validateCorpses(scene,ids,source,owner,sender,rule={}){
  const documents=ids.map(id=>scene.tokens.get(id));
  if(documents.some(token=>!token?.actor||token.actor.uuid===owner.uuid||token.hidden&&!sender.isGM||
    (!dead(token.actor)&&(rule.checkDeath!==false||!sender.isGM&&!token.actor.testUserPermission(sender,'OWNER')))||
    marked(token)||tooFar(scene,source,token,rule)))
    throw Error('Confira os corpos disponíveis, o alcance e a permissão para usar cada ficha.');
  if(new Set(documents.map(token=>token.actor.uuid)).size!==documents.length)
    throw Error('Cada cadáver precisa de uma ficha distinta.');
  return documents;
}
export async function prepareDeformedUndead({item,c,scene,source,targetIds,record,message,karma,pay,sender}){
  const actor=item.actor,rule=c.deformedUndead;
  if(rule.action==='abandon'){
    const active=actor.getFlag(MODULE_ID,pending);
    if(!active)throw Error('Nenhuma aglutinação pendente.');
    await actor.unsetFlag(MODULE_ID,pending);
    await message.update({[status]:'done',content:'<p>A aglutinação pendente foi cancelada. O Karma já gasto permanece gasto.</p>'});
    return;
  }
  if(!karma)throw Error('Confirme o Karma de Criatura Disforme.');
  if(rule.action==='upgrade')return upgradeDeformed({item,c,scene,source,targetIds,message,karma,pay,sender});
  if(actor.getFlag(MODULE_ID,pending))throw Error('Conclua ou cancele a aglutinação já preparada antes de começar outra.');
  const roots=String(record?.subject??'').split('|').map(value=>value.trim()).filter(Boolean);
  const groups=roots.map(label=>label.split(',').map(name=>name.trim()).filter(Boolean));
  if(!groups.length&&targetIds.length)groups.push(targetIds);
  if(!groups.length||groups.some(group=>!group.length))throw Error('Organize os nomes dos cadáveres em um grupo por criação.');
  const options=validateCorpses(scene,targetIds,source,actor,sender,rule),seen=new Set();
  const plans=groups.map(group=>{
    const bonus=deformedBonuses(rule,group.length);
    const corpses=group.map(label=>{
      const tokens=options.filter(token=>norm(token.name)===norm(label)||token.id===label);
      if(tokens.length!==1||seen.has(tokens[0].id))throw Error('Confira nomes únicos ou IDs e marque todos os cadáveres escolhidos.');
      seen.add(tokens[0].id);
      return tokens[0].id;
    });
    return {...bonus,corpses,distance:rule.distance,checkDeath:rule.checkDeath};
  });
  if(seen.size!==options.length)throw Error('Inclua todos os cadáveres marcados nos grupos do ritual.');
  await pay(actor,karma,{[path+pending]:{id:message.id,spell:item.uuid,scene:scene.id,level:c.reviewedLevel,kind:rule.kind,plans}});
  await message.update({[status]:'done',content:'<p>Aglutinação preparada. Complete o ritual de Criação posicionando a criatura sobre o primeiro cadáver de cada grupo.</p>'});
}

export function planDeformedCreation(item,c,scene,points,sender,source){
  const actor=item.actor,plan=actor.getFlag(MODULE_ID,pending);
  if(!plan||!(c.lastingCreation||c.summon)||norm(item.name)!=='criacao')return null;
  if(plan.scene!==scene.id)throw Error('Conclua a aglutinação na cena em que estão os cadáveres.');
  const selected=new Set(),matches=points.map(origin=>{
    const matching=plan.plans.filter(group=>!selected.has(group.corpses[0])&&
      range(scene,{...origin,elevation:source.elevation},at(scene.tokens.get(group.corpses[0])))<=scene.grid.distance/2+0.001);
    if(matching.length!==1)throw Error('Posicione cada criação sobre o primeiro cadáver do seu grupo.');
    const row=matching[0];
    validateCorpses(scene,row.corpses,source,actor,sender,row);
    selected.add(row.corpses[0]);
    return {...row,kind:plan.kind,level:plan.level,spell:plan.spell};
  });
  return {groups:matches,remaining:plan.plans.filter(group=>!selected.has(group.corpses[0])),plan};
}
export function deformedPayment(plan){
  if(!plan)return {};
  return plan.remaining.length?{[path+pending]:{...plan.plan,plans:plan.remaining}}:{[path+'-='+pending]:null};
}
function addBonuses(actor,diff){
  const system=actor.system,updates={};
  for(const [record,key] of [['ef','ef_npc'],['eh','eh_npc']]){
    const value=Number(system[key]?.value),max=Number(system[key]?.max);
    if(!Number.isFinite(value)||!Number.isFinite(max)||max<0)throw Error('Confira a EF e a EH da ficha-base do morto-vivo.');
    updates['system.'+key+'.value']=value+diff[record];
    updates['system.'+key+'.max']=max+diff[record];
  }
  const items=actor.items.filter(item=>item.type==='Combate'&&item.system.tipo!=='MAG'&&!item.flags?.tagmarSync?.healTarget).map(item=>{
    const row={_id:item.id,'system.bonus_magico':(Number(item.system.bonus_magico)||0)+diff.column};
    for(const [key,value] of Object.entries(item.system.dano??{})){
      if(/^d\d+$/u.test(key)&&Number(value)>0)row['system.dano.'+key]=Number(value)+diff.damage;
    }
    return row;
  });
  return {updates,items};
}
async function claimBodies(scene,ids,owner,claim,source,sender,rule){
  const tokens=validateCorpses(scene,ids,source,owner,sender,rule),done=[];
  try{
    for(const token of tokens){
      await updateToken(token,{hidden:true,[path+used]:{claim,owner:owner.uuid,wasHidden:token.hidden}});
      done.push(token);
    }
  }catch(error){
    await releaseBodies(done,claim);
    throw error;
  }
  return tokens;
}
async function releaseBodies(tokens,claim){
  for(const token of tokens){
    const state=marked(token);
    if(state?.claim===claim)await updateToken(token,{hidden:state.wasHidden,[path+'-='+used]:null});
  }
}
export async function releaseDeformedBodies(actor,state){
  const data=actor.getFlag(MODULE_ID,built);
  if(!data||data.creation!==state.id||data.scene!==state.sceneId)return;
  const scene=game.scenes.get(data.scene);
  if(scene)await releaseBodies(data.corpses.map(id=>scene.tokens.get(id)).filter(Boolean),state.id);
}
function summary(data){
  return 'EF +'+data.ef+' · EH +'+data.eh+' · coluna +'+data.column+' · dano +'+data.damage;
}
export async function attachDeformedCreation(item,group,result,scene,source,sender){
  const actor=result.token.actor,original=result.actor,creation=summonState(original);
  const state={...group,owner:item.actor.uuid,creation:creation.id,scene:scene.id,tokenId:result.token.id};
  const stats=addBonuses(actor,group);
  const bodies=await claimBodies(scene,group.corpses,item.actor,creation.id,source,sender,group);
  try{
    await actor.update({...stats.updates,[path+built]:state});
    if(stats.items.length)await actor.updateEmbeddedDocuments('Item',stats.items);
    await original.setFlag(MODULE_ID,built,state);
  }catch(error){
    await releaseBodies(bodies,creation.id);
    throw error;
  }
  return summary(state);
}
async function upgradeDeformed({item,c,scene,source,targetIds,message,karma,pay,sender}){
  const markedCreation=scene.tokens.get(targetIds.find(id=>scene.tokens.get(id)?.actor?.getFlag(MODULE_ID,built)));
  const actor=markedCreation?.actor,old=actor?.getFlag(MODULE_ID,built),level=c.reviewedLevel,rule=c.deformedUndead;
  if(!old||old.owner!==item.actor.uuid||level<=old.level||old.spell!==item.uuid||dead(actor)||
    tooFar(scene,source,markedCreation,rule))
    throw Error('Marque uma criação ativa deste encanto, ao toque, e use um nível maior.');
  const additions=targetIds.filter(id=>id!==markedCreation.id);
  const next={...old,kind:rule.kind,...deformedBonuses(rule,old.corpses.length+additions.length),level,corpses:[...old.corpses,...additions]};
  const delta=Object.fromEntries(['ef','eh','column','damage'].map(field=>[field,next[field]-old[field]]));
  const stats=addBonuses(actor,delta),tokens=await claimBodies(scene,additions,item.actor,old.creation,source,sender,rule);
  try{
    await pay(item.actor,karma);
    await actor.update({...stats.updates,[path+built]:next});
    if(stats.items.length)await actor.updateEmbeddedDocuments('Item',stats.items);
    await markedCreation.baseActor?.setFlag(MODULE_ID,built,next);
  }catch(error){
    await releaseBodies(tokens,old.creation);
    throw error;
  }
  await message.update({[status]:'done',content:'<p>Forma fortalecida. '+esc(summary(next))+'. Prazo da criação preservado.</p>'});
}
export function registerDeformedUndead(enqueue,isGM){
  Hooks.on('updateActor',actor=>{
    if(!isGM()||!actor.getFlag(MODULE_ID,built)||!dead(actor))return;
    void enqueue(async()=>{
      const data=actor.getFlag(MODULE_ID,built),scene=game.scenes.get(data.scene),token=scene?.tokens.get(data.tokenId);
      const original=token?.baseActor;
      if(!original||summonState(original)?.id!==data.creation)return;
      await dismissSummon(original,'o morto-vivo se despedaçou');
    });
  });
}
