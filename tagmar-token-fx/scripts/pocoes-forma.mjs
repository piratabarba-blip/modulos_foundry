import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {beginTransformation,transformationState} from './transformation.mjs';

const waiting='pendingShapePotion';
const opening='potion-physical-transition';
const status='flags.'+MODULE_ID+'.castRequest.status';
const fold=value=>String(value??'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const clock=()=>game.time.worldTime;
const notes={
  area:'A mestragem resolve roupas, cordas, armaduras e outros objetos rompidos pela forma nova.',
  limits:'A mestragem resolve a RM contra qualquer limitação mágica que impeça a mudança.'
};
const sameBody=actor=>fold(actor.getFlag(MODULE_ID,'bodyClassification')?.species??actor.system.raca?.value??
  (typeof actor.system.raca==='string'?actor.system.raca:''));
const stage=actor=>Number(actor.system.estagio);
const kg=actor=>Number(String(actor.system.peso??'').trim().replace(/\s*kg$/iu,'').replace(',','.'));
const state=token=>token?.getFlag?.(MODULE_ID,waiting);
const spellState=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const onScene=token=>game.scenes.get(token?.parent?.id)?.tokens?.get(token.id)===token;
const normalizedDeath=()=>CONFIG.specialStatusEffects?.DEFEATED??'dead';

function kind(actor){
  const declared=fold(actor.getFlag(MODULE_ID,'bodyClassification')?.kind);
  if(declared)return declared;
  const category=actor.flags?.tagmarSync?.categoryCode;
  if(['AD','AG'].includes(category))return 'animal';
  if(['MV','CC'].includes(category))return 'invalid';
  if(['DE','DI'].includes(category))return 'infernal';
  if(['DV','CDV'].includes(category))return 'celestial';
  if(['TI','TIT'].includes(category))return 'titanica';
  return actor.type==='Personagem'||Boolean(category)?'material':'indefinida';
}

function eligible(form,user,recipe){
  const category=kind(form);
  const material=['animal','material','humanoide'].includes(category);
  if(['invalid','artificial','morto-vivo','morto vivo'].includes(category))return false;
  if(recipe.formMode==='guise'){
    const original=sameBody(user),copied=sameBody(form);
    const humanoids=new Set(['humano','humana','anao','ana','elfo','elfa','meio-elfo','meia-elfa','goura','bestial','pequenino']);
    return Boolean(original&&copied&&(original===copied||recipe.double&&humanoids.has(original)&&humanoids.has(copied)));
  }
  if(recipe.formMode==='animal')return category==='animal';
  if(recipe.formMode==='infernal')return ['infernal','eter'].includes(category)&&stage(form)<=stage(user);
  if(recipe.formMode==='celestial')return ['celestial','dartel'].includes(category)&&stage(form)<=stage(user);
  if(recipe.formMode==='titans')return category==='titanica'&&stage(form)<=stage(user);
  if(recipe.formMode==='complete'&&category==='indefinida'||recipe.formMode==='material'&&!material)return false;
  if(recipe.ratio){
    if(!(kg(user)>0&&kg(form)>0))throw Error('Preencha o peso das duas formas nas fichas.');
    const ratio=kg(form)/kg(user);
    return ratio<=recipe.ratio&&ratio>=1/recipe.ratio;
  }
  return true;
}

async function potionForm(key,sender){
  const visible=a=>a?.documentName==='Actor'&&['NPC','Personagem'].includes(a.type)&&
    (sender.isGM||a.testUserPermission(sender,'OBSERVER'));
  if(!key)throw Error('Informe a ficha da forma no preparo ou no FX.');
  const byId=game.actors.get(key);
  if(visible(byId))return byId;
  if(/^(?:Actor|Compendium|Scene)\./u.test(key)){
    const found=await fromUuid(key);
    const actor=found?.documentName==='Token'?found.actor:found;
    if(visible(actor))return actor;
  }else{
    const matches=game.actors.filter(a=>visible(a)&&fold(a.name)===fold(key));
    if(matches.length===1)return matches[0];
    if(matches.length>1)throw Error('Há várias fichas com esse nome. Use o ID ou UUID.');
    const pack=game.packs.get(game.system.id+'.criaturas-t3er');
    const entries=(await pack?.getIndex())?.filter(entry=>fold(entry.name)===fold(key))??[];
    if(entries.length===1){
      const found=await pack.getDocument(entries[0]._id);
      if(visible(found))return found;
    }
  }
  throw Error('Escolha uma ficha de forma disponível para consulta.');
}

export function shapePotion(recipe){return recipe?.kind==='shape-potion';}

export async function validateShapePotionBrew(item,batch,record,sender,cost){
  const recipe=batch.effects.find(shapePotion);
  if(!recipe)return {};
  if(!cost)throw Error('Informe o Karma da poção.');
  if(recipe.edited){
    const form=await potionForm(record?.subject?.trim()||recipe.modelRef,sender);
    batch.effects=batch.effects.map(effect=>effect===recipe?{...effect,formUuid:form.uuid,formName:form.name,
      note:effect.note+' Forma: '+form.name+'.'}:effect);
    if(!recipe.charge||!batch.cost)return {};
    const gold=item.actor.system.dinheiro?.mo;
    if(!Number.isFinite(gold)||gold<batch.cost)throw Error('Confira as '+batch.cost+' moedas de ouro dos materiais.');
    return {'system.dinheiro.mo':gold-batch.cost};
  }
  const uuid=record.subject.trim();
  if(!/^(?:Actor|Compendium)\./u.test(uuid))throw Error('Informe o UUID da ficha da forma escolhida.');
  const form=await fromUuid(uuid);
  if(form?.documentName!=='Actor'||!['NPC','Personagem'].includes(form.type)||
    !sender.isGM&&!form.testUserPermission(sender,'OBSERVER'))throw Error('Escolha uma ficha de forma disponível para consulta.');
  if(['invalid','artificial','morto-vivo','morto vivo'].includes(kind(form)))throw Error('Escolha uma criatura elegível à transformação.');
  if(!recipe.double&&(!Number.isFinite(stage(form))||stage(form)>Math.min(stage(item.actor),cost.spent)))
    throw Error('O Estágio da forma supera o nível do evocador ou o Karma gasto na poção.');
  if(recipe.formMode==='animal'&&kind(form)!=='animal')throw Error('Escolha uma forma animal.');
  const gold=item.actor.system.dinheiro?.mo;
  if(!Number.isFinite(gold)||gold<batch.cost)throw Error('Confira as '+batch.cost+' moedas de ouro dos materiais.');
  batch.effects=batch.effects.map(effect=>effect===recipe?{...effect,formUuid:form.uuid,formName:form.name}:effect);
  return {'system.dinheiro.mo':gold-batch.cost};
}

export function shapePotionArmor(token){
  const current=state(token);
  return !!current&&clock()<current.dueAt&&(current.recipe.edited?!!current.recipe.guard:current.recipe.double===true);
}

export function shapePotionDamage(token,damage){
  if(!shapePotionArmor(token))return damage;
  const rate=state(token).recipe.guard?.rate??25;
  return Math.ceil(damage*(100-rate)/100);
}

export async function consumeShapePotion({recipe,target,source,dose,level,fa,message,request,applyMarker}){
  const doc=target.token?.document??target.actor.getActiveTokens()[0]?.document;
  if(!onScene(doc)||doc.actor?.uuid!==target.actor.uuid)throw Error('Abra a cena e escolha um token do usuário da poção.');
  if(state(doc)||transformationState(doc))throw Error('Encerre a transformação anterior.');
  const shape=await fromUuid(recipe.formUuid);
  if(!shape||shape.documentName!=='Actor')throw Error('A ficha da forma registrada na poção não está mais disponível.');
  if(recipe.edited&&recipe.refusal&&request.shapeRefused===true){
    const {value,seconds}=recipe.refusal;
    if(value)await applyMarker(target.actor,source,{effectName:'Dores abdominais · Poção do Duplo',reviewedLevel:level,
      duration:seconds,unit:'seconds',useKey:'duplo-abdome',effectNote:value+' em testes físicos.',
      combatModifier:value,potionPhysicalPain:value},target.token,message.id,message.whisper);
    return 'A mesa recusou a forma. '+(value?'Dor abdominal registrada.':'Sem penalidade.');
  }
  if(recipe.edited?recipe.optionalResistance:!recipe.double){
    const save=await spellResistance(target.actor,fa,'Magía',{whisper:message.whisper,card:message,token:target});
    if(typeof save?.success!=='boolean')throw Error('Confira a RM de '+target.actor.name+'.');
    if(save.success)return target.actor.name+' passou na RM contra a poção.';
  }
  if(!recipe.edited&&!eligible(shape,target.actor,recipe)){
    if(recipe.double)await applyMarker(target.actor,source,{effectName:'Dores abdominais · Poção do Duplo',reviewedLevel:level,
      duration:2,unit:'hours',useKey:'duplo-abdome',effectNote:'−1 em testes físicos.',
      combatModifier:-1,potionPhysicalPain:true},target.token,message.id,message.whisper);
    return 'A forma escolhida é incompatível com este usuário.';
  }
  const rounds=recipe.transition??1;
  const guard=recipe.edited?recipe.guard:recipe.double?{category:'P',score:1,rate:25}:null;
  if(rounds){
    await applyMarker(target.actor,source,{effectName:'Transformação em curso',reviewedLevel:level,duration:rounds,unit:'rounds',
      blocksSpells:!recipe.edited,blocksWeaponAttacks:!recipe.edited,blocksTraining:!recipe.edited,useKey:opening,
      effectNote:recipe.edited?recipe.note:recipe.double?'Uma rodada sem ações, Defesa P1 e −25% de dano.':'A transformação vai se completar em uma rodada.'},
      target.token,message.id,message.whisper,{clock:'world'});
    if(guard){
      const marked=target.actor.effects.find(effect=>spellState(effect)?.useKey===opening);
      await marked?.update({changes:['d_ativa','d_passiva'].flatMap(field=>[
        {key:'system.'+field+'.categoria',mode:5,value:guard.category,priority:91},
        {key:'system.'+field+'.valor',mode:5,value:String(guard.score),priority:91}
      ])});
    }
  }
  const combat=game.combats.find(fight=>fight.started&&fight.scene?.id===doc.parent?.id);
  await doc.setFlag(MODULE_ID,waiting,{recipe,source:source.uuid,item:dose.uuid,level,castId:message.id,dueAt:clock()+15*rounds,
    fight:combat?.id??null,round:combat?.round??null,whisper:message.whisper});
  if(!rounds){
    await activatePending(doc,applyMarker);
    return 'Forma assumida: '+shape.name+'.';
  }
  return 'Transformação em andamento. A forma será '+shape.name+'.';
}

function blocked(actor){
  return actor.statuses.has(normalizedDeath())||Number(actor.system[actor.type==='NPC'?'ef_npc':'ef']?.value)<=-16;
}

export async function markShapePain(actor,source,level,token,castId,whisper,applyMarker,pain){
  const value=pain?.value??-2,seconds=pain?.seconds??300;
  if(!value)return;
  return applyMarker(actor,source,{effectName:'Dor da Metamorfose',reviewedLevel:level,duration:seconds,unit:'seconds',
    useKey:'dor-metamorfose',skillModifier:value,combatModifier:value,resistanceModifier:value,effectNote:value+' nas ações por '+seconds+' s.'},
    token,castId,whisper);
}

async function activatePending(doc,applyMarker){
  const pending=state(doc),fight=game.combats.get(pending?.fight);
  if(!pending||pending.dueAt>clock()&&!(fight?.started&&fight.round>=pending.round+(pending.recipe.transition??1)))return;
  await doc.unsetFlag(MODULE_ID,waiting);
  if(!doc.actor||blocked(doc.actor)||transformationState(doc))return;
  const original=await fromUuid(pending.source)??await fromUuid(pending.item);
  const form=await fromUuid(pending.recipe.formUuid);
  if(!original||!form)throw Error('A forma ou a fonte da poção não está mais disponível.');
  const moving=doc.actor.effects.filter(effect=>spellState(effect)?.useKey===opening);
  if(moving.length)await doc.actor.deleteEmbeddedDocuments('ActiveEffect',moving.map(effect=>effect.id));
  const recipe=pending.recipe,untilSleep=recipe.untilSleep??recipe.double,c={reviewedLevel:pending.level,duration:recipe.seconds??15,unit:'seconds',
    effectCondition:untilSleep?'Até dormir ou perder a consciência':null};
  const profile={kind:'potion-shape',fromPotion:true,ownerCanEnd:false,untilSleep:recipe.double===true,
    animalCastingOnly:recipe.formMode==='animal'||recipe.formMode==='complete',returnPain:recipe.double!==true,
    copyNatural:recipe.formMode!=='guise',copyName:recipe.double===true,copyIdentity:recipe.double?form.name:null,
    level:pending.level,whisper:pending.whisper};
  if(recipe.edited)Object.assign(profile,recipe.body,{untilSleep,animalCastingOnly:false,returnPain:recipe.pain.end,shapePain:recipe.pain});
  const applied=await beginTransformation(doc,original,c,form,pending.castId,profile);
  if(recipe.pain?.start??!recipe.double)await markShapePain(doc.actor,original,pending.level,doc.object,pending.castId,pending.whisper,applyMarker,recipe.pain);
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:doc.actor,token:doc}),whisper:pending.whisper,
    content:'<p>'+foundry.utils.escapeHTML(doc.name)+' assumiu a forma preparada.'+(recipe.double?' '+notes.area+' '+notes.limits:'')+'</p>'});
  return applied;
}

export function registerShapePotions(enqueue,activeGM,applyMarker){
  const advance=()=>{
    if(!activeGM())return;
    const tokens=game.scenes.contents.flatMap(scene=>scene.tokens.filter(token=>state(token)));
    if(tokens.length)void enqueue(async()=>{
      for(const token of tokens)if(onScene(token))await activatePending(token,applyMarker);
    });
  };
  Hooks.on('updateWorldTime',advance);
  Hooks.on('updateCombat',(_combat,changes)=>{if('round' in changes)advance();});
  Hooks.on('canvasReady',advance);
  advance();
}
