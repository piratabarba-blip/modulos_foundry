import {MODULE_ID} from './core.mjs';
import {center} from './resistance-areas.mjs';
import {changeTokenActor} from './token-actor-lifecycle.mjs';
import {transformationState} from './transformation.mjs';

const flag='permanentTree';
const status='flags.'+MODULE_ID+'.castRequest.status';
const tidy=value=>String(value??'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const distance=(scene,a,b)=>Math.hypot(a.x-b.x,a.y-b.y)*scene.grid.distance/scene.grid.size;
const assigned=actor=>actor?.getFlag(MODULE_ID,flag);
const dead=actor=>actor?.statuses.has('dead')||Number(actor?.system.ef_npc?.value)<=-16;
const codes={menor:'menor',pequena:'small',media:'medium',grande:'large'};
function sizeOf(token){
  const actor=token?.actor;
  if(actor?.type!=='NPC'||transformationState(token))return null;
  const name=tidy(actor.flags.tagmarSync?.normalizedName??actor.name);
  return codes[name.match(/^arvores? animadas? (menor|pequena|media|grande)$/u)?.[1]]??null;
}

function prepareTree(target,source,user,level){
  const model=target.actor,data=model.toObject();
  const ef=Number(model.system.ef_npc?.max);
  const attributes=model.system.atributos;
  if(!Number.isFinite(ef)||ef<=0||!attributes)throw Error('Confira a EF e os atributos de '+target.name+'.');
  for(const key of ['_id','_stats','folder','sort','ownership'])delete data[key];
  data.name=target.name+' (Animação Final)';
  data.system.ef_npc={...data.system.ef_npc,max:ef*2,value:ef*2};
  data.system.eh_npc={...data.system.eh_npc,max:40,value:40};
  data.system.atributos=Object.fromEntries(Object.entries(attributes).map(([name,value])=>[name,Number.isFinite(value)?value*2:value]));
  const strengthDelta=Number(attributes.FOR)||0;
  data.items=(data.items??[]).map(attack=>{
    if(attack.type==='Combate'&&/^punhos?$/u.test(tidy(attack.name))){
      for(const defense of ['def_l','def_m','def_p'])if(attack.system.bonus!=='FOR')
        attack.system[defense]=(Number(attack.system[defense])||0)+strengthDelta;
      for(const [key,value] of Object.entries(attack.system.dano??{})){
        const percent=Number(key.slice(1));
        if(percent>0&&Number.isFinite(value))attack.system.dano[key]=Math.max(0,value+strengthDelta);
      }
    }
    if(attack.flags?.[MODULE_ID])delete attack.flags[MODULE_ID].activeJb2a;
    return attack;
  });
  data.effects=(data.effects??[]).filter(effect=>!effect.flags?.[MODULE_ID]?.spellTimer);
  data.ownership={default:0,[user.id]:CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER};
  for(const owner of game.users)if(!owner.isGM&&source.actor.testUserPermission(owner,'OWNER'))
    data.ownership[owner.id]=CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
  data.flags??={};
  data.flags[MODULE_ID]={[flag]:{caster:source.actor.uuid,level,tokenUuid:target.uuid,mentalBond:true}};
  return data;
}

export async function animateFinalTrees({item,c,scene,source,sender,request,targetIds,message,karma,pay}){
  const mode=c.ultimateTree;
  if(!karma)throw Error('Informe o Karma da Animação Final.');
  if(mode.area&&!sender.isGM)throw Error('A mestragem escolhe a área do ritual e as árvores registradas nela.');
  const chosen=mode.area?scene.tokens.filter(token=>sizeOf(token)&&!dead(token.actor)&&!assigned(token.actor)&&
    distance(scene,center(token),request.origin)<=60.00001):
    targetIds.map(id=>scene.tokens.get(id));
  if(!chosen?.length||!mode.area&&chosen.length!==1)throw Error('Registre na cena as fichas-base das árvores a animar.');
  if(chosen.some(token=>!sizeOf(token)||!mode.area&&sizeOf(token)!==mode.size||assigned(token.actor)||dead(token.actor)))
    throw Error('Escolha fichas-base vivas de Árvore Animada e confira o porte exigido.');
  const count=game.actors.filter(actor=>assigned(actor)?.caster===item.actor.uuid&&
    assigned(actor).level!==20&&(!dead(actor)||!assigned(actor).burned)).length;
  const limit=Math.max(3,Math.floor(Number(item.actor.system.estagio)/4));
  if(!mode.area&&count>=limit)throw Error('O evocador atingiu o limite de '+limit+' árvores. A mestragem precisa registrar uma árvore destruída e queimada.');
  const gold=item.actor.system.dinheiro?.mo;
  if(!Number.isFinite(gold)||gold<mode.gold)throw Error('O ritual exige '+mode.gold+' moedas de ouro.');
  const planned=chosen.map(token=>({token,data:prepareTree(token,source,sender,c.reviewedLevel),
    previous:{actorId:token.actorId,actorLink:token.actorLink,delta:token.delta?.toObject()??{},name:token.name}}));
  await message.update({[status]:'running'});
  const created=await Actor.createDocuments(planned.map(plan=>plan.data),{renderSheet:false});
  try{
    for(const [index,plan] of planned.entries()){
      const actor=created[index];
      if(!actor)throw Error('Não foi possível preparar todas as árvores.');
      await changeTokenActor(plan.token,()=>plan.token.update({actorId:actor.id,actorLink:true,delta:{},name:actor.name},
        {recursive:false,diff:false}));
      if(plan.token.actorId!==actor.id)throw Error('Uma das árvores não recebeu a ficha.');
    }
    await pay(item.actor,karma,{'system.dinheiro.mo':gold-mode.gold});
  }catch(error){
    for(const [index,plan] of planned.entries()){
      const actor=created[index];if(!actor)continue;
      if(plan.token.actorId===actor.id)await changeTokenActor(plan.token,()=>plan.token.update(plan.previous,{recursive:false,diff:false}));
      if(plan.token.actorId!==actor.id)await actor.delete();
    }
    throw error;
  }
  await message.update({[status]:'done',content:'<p>'+created.length+' árvore(s) receberam animação permanente e elo mental com '+foundry.utils.escapeHTML(item.actor.name)+'.</p>'});
}

export async function releaseBurnedTree({item,target,sender,message}){
  const state=assigned(target?.actor);
  if(!sender.isGM||state?.caster!==item.actor.uuid||!dead(target?.actor)||state.burned)
    throw Error('A mestragem deve marcar uma árvore destruída e queimada vinculada a este evocador.');
  await target.actor.setFlag(MODULE_ID,flag,{...state,burned:true});
  await message.update({[status]:'done',content:'<p>A árvore queimada deixou de ocupar uma vaga na animação.</p>'});
}

