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

function prepareTree(target,source,user,level,mode){
  const model=target.actor,data=model.toObject();
  const ef=Number(model.system.ef_npc?.max);
  const attributes=model.system.atributos;
  if(!Number.isFinite(ef)||ef<=0||!attributes)throw Error('Confira a EF e os atributos de '+target.name+'.');
  for(const key of ['_id','_stats','folder','sort','ownership'])delete data[key];
  data.name=target.name+' (Animação Final)';
  data.system.ef_npc={...data.system.ef_npc,max:ef*(mode.ef??2),value:ef*(mode.ef??2)};
  data.system.eh_npc={...data.system.eh_npc,max:mode.eh??40,value:mode.eh??40};
  data.system.atributos=Object.fromEntries(Object.entries(attributes).map(([name,value])=>[name,Number.isFinite(value)?value*(mode.attributes??2):value]));
  const strengthDelta=mode.adjust===false?0:(Number(attributes.FOR)||0)*((mode.attributes??2)-1);
  data.items=(data.items??[]).map(attack=>{
    if(attack.type==='Combate'&&(mode.edited||/^punhos?$/u.test(tidy(attack.name)))){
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
  data.flags[MODULE_ID]={[flag]:{caster:source.actor.uuid,level,tokenUuid:target.uuid,mentalBond:mode.bond??true,limited:mode.edited?mode.limit:level!==20}};
  return data;
}

export async function animateFinalTrees({item,c,scene,source,sender,request,targetIds,message,karma,pay}){
  const mode=c.ultimateTree;
  if(!karma)throw Error('Informe o Karma da Animação Final.');
  if(mode.area&&!sender.isGM)throw Error('A mestragem escolhe a área do ritual e as árvores registradas nela.');
  const marked=[...new Set(targetIds)].map(id=>scene.tokens.get(id));
  const chosen=mode.edited?marked.filter(t=>t&&(!mode.area||distance(scene,center(t),request.origin)<=mode.radius+0.00001)):
    mode.area?scene.tokens.filter(token=>sizeOf(token)&&!dead(token.actor)&&!assigned(token.actor)&&
    distance(scene,center(token),request.origin)<=60.00001):
    targetIds.map(id=>scene.tokens.get(id));
  if(!chosen?.length||!mode.area&&chosen.length!==1)throw Error('Registre na cena as fichas-base das árvores a animar.');
  if(mode.edited&&chosen.some(t=>t.actor?.type!=='NPC'||t.id===source.id||assigned(t.actor)||transformationState(t)||
     t.actor.getFlag(MODULE_ID,'summon')||(!sender.isGM&&!t.actor.testUserPermission(sender,'OWNER'))))
    throw Error('Marque fichas-base de criatura livres e sob seu controle. O mestre pode selecionar outras fichas.');
  if(!mode.edited&&chosen.some(token=>!sizeOf(token)||!mode.area&&sizeOf(token)!==mode.size||assigned(token.actor)||dead(token.actor)))
    throw Error('Escolha fichas-base vivas de Árvore Animada e confira o porte exigido.');
  const count=game.actors.filter(actor=>assigned(actor)?.caster===item.actor.uuid&&
    (assigned(actor).limited??(assigned(actor).level!==20))&&(!dead(actor)||!assigned(actor).burned)).length;
  const limit=Math.max(mode.minimum??3,Math.floor(Number(item.actor.system.estagio)/(mode.divisor||4)));
  if((mode.edited?mode.limit:!mode.area)&&count+chosen.length>limit)throw Error('O evocador atingiu o limite de '+limit+' árvores. A mestragem precisa registrar uma árvore destruída e queimada.');
  const gold=item.actor.system.dinheiro?.mo;
  const price=mode.charge===false?0:mode.gold;
  if(price&&(!Number.isFinite(gold)||gold<price))throw Error('O ritual exige '+mode.gold+' moedas de ouro.');
  const planned=chosen.map(token=>({token,data:prepareTree(token,source,sender,c.reviewedLevel,mode),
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
    await pay(item.actor,karma,price?{'system.dinheiro.mo':gold-price}:{});
  }catch(error){
    for(const [index,plan] of planned.entries()){
      const actor=created[index];if(!actor)continue;
      if(plan.token.actorId===actor.id)await changeTokenActor(plan.token,()=>plan.token.update(plan.previous,{recursive:false,diff:false}));
      if(plan.token.actorId!==actor.id)await actor.delete();
    }
    throw error;
  }
  await message.update({[status]:'done',content:'<p>'+created.length+' árvore(s) receberam animação permanente'+(mode.bond===false?' de ':' e elo mental com ')+foundry.utils.escapeHTML(item.actor.name)+'.</p>'});
}

export async function imprintSpell({item,c,target,message,record,karma,pay,applyMarker,reviewedTiers}){
  const actor=target?.actor,owner=item.actor,f=c.imprintFx,id=message.id;
  if(!actor||!karma)throw Error('Marque uma ficha e escolha o nível da animação.');
  const name=(f.spell.trim()||record?.subject||'').trim();
  const choices=owner.items.filter(i=>i.type==='Magia'&&(i.id===name||i.uuid===name||tidy(i.name)===tidy(name)));
  const original=choices[0];
  if(name&&(choices.length!==1||original.id===item.id||original.getFlag(MODULE_ID,'animatedSpell')||!reviewedTiers(original)?.includes(f.level)))
    throw Error('Indique uma única magia da ficha com o nível a gravar disponível no FX.');
  const price=f.charge?f.gold:0,gold=Number(owner.system.dinheiro?.mo??0);
  if(price&&(!Number.isFinite(gold)||price<0||gold<price))throw Error('Confira o ouro necessário para a animação.');
  let mark,copy;
  await message.update({[status]:'running'});
  try{
    await applyMarker(actor,item,{...c,longDuration:true,markerKey:id,effectName:'Animação Mágica · '+(original?.name??'registro manual')},target.object,id,message.whisper);
    mark=actor.effects.find(e=>e.getFlag(MODULE_ID,'spellTimer')?.markerKey===id);
    if(!mark)throw Error('A animação não pôde ser vinculada à ficha.');
    if(original){
      const data=original.toObject();
      delete data._id;delete data._stats;delete data.folder;delete data.ownership;
      data.system.nivel=f.level;
      data.flags??={};
      const flags=data.flags[MODULE_ID]??={};
      delete flags.activeJb2a;
      flags.animatedSpell={id,level:f.level};
      [copy]=await actor.createEmbeddedDocuments('Item',[data]);
      await mark.setFlag(MODULE_ID,'imprint',{itemId:copy.id,level:f.level,cooldown:f.byLevel?f.level:f.cooldown});
    }
    await pay(owner,karma,price?{'system.dinheiro.mo':gold-price}:{});
  }catch(error){
    try{await copy?.delete()}finally{await mark?.delete()}
    throw error;
  }
  await message.update({[status]:'done',content:copy?'Animação Mágica · nível '+f.level+' gravado na ficha.':'Animação Mágica · registro manual.'});
}

export function registerImprints(enqueue,primaryGM){
  const expire=effect=>{
    if(primaryGM()?.id!==game.user.id)return;
    const link=effect.getFlag?.(MODULE_ID,'imprint'),id=effect.getFlag?.(MODULE_ID,'spellTimer')?.markerKey;
    if(!link||!id)return;
    const actor=effect.parent;
    void enqueue(async()=>{
      const copy=actor?.items?.get(link.itemId);
      if(copy?.getFlag(MODULE_ID,'animatedSpell')?.id===id)await copy.delete();
    });
  };
  Hooks.on('deleteActiveEffect',expire);
  Hooks.on('updateActiveEffect',effect=>{if(effect.disabled||effect.getFlag(MODULE_ID,'spellTimer')?.expired)expire(effect)});
}

export async function releaseBurnedTree({item,target,sender,message}){
  const state=assigned(target?.actor);
  if(!sender.isGM||state?.caster!==item.actor.uuid||!dead(target?.actor)||state.burned)
    throw Error('A mestragem deve marcar uma árvore destruída e queimada vinculada a este evocador.');
  await target.actor.setFlag(MODULE_ID,flag,{...state,burned:true});
  await message.update({[status]:'done',content:'<p>A árvore queimada deixou de ocupar uma vaga na animação.</p>'});
}

