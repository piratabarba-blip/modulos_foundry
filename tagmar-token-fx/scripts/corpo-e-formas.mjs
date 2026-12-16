import {spellResistance} from './spell-resistance.mjs';
import {editableForm,registeredShapeSpell,revisedBodyResource,revisedBodyShape} from './formas-revisadas.mjs';
import {MODULE_ID} from './core.mjs';
import {returnTransformation,resolveForm,beginTransformation,transformationState} from './transformation.mjs';
import {center} from './resistance-areas.mjs';

const normalize=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const copy=data=>foundry.utils.deepClone(data);
const fields=['ef','eh','karma'];
const type=actor=>actor.type==='NPC'?'_npc':'';
const physical=['FOR','FIS','AGI','PER'];
const skillTypes=new Set(['Habilidade','Tecnica_Combate']);
const normItem=item=>item.type+':'+normalize(item.name);
const number=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const flag='flags.'+MODULE_ID+'.castRequest.status';
const esc=value=>foundry.utils.escapeHTML(String(value));
const alienCategories=new Set(['MV','CD','DE','DI','EL','CE','CDE','CDV','CMV','CEL']);
const stage=actor=>Math.max(0,Math.floor(number(actor.system.estagio)));
const resource=(actor,name)=>actor.system[name+type(actor)];

export function parseMeasure(value,unit){
  const matches=String(value??'').trim().match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|m|cm)?$/iu);
  if(!matches)return null;
  const n=Number(matches[1].replace(',','.'));
  const given=matches[2]?.toLowerCase();
  return n>0?(given===unit||!given?n:given==='cm'&&unit==='m'?n/100:given==='g'&&unit==='kg'?n/1000:null):null;
}
function classification(actor){
  return actor.getFlag(MODULE_ID,'bodyClassification')??actor.flags?.tagmarSync?.bodyClassification??{};
}
function isOuter(actor){
  const raw=actor.flags?.tagmarSync?.categoryCode;
  return alienCategories.has(raw)||['extraplanar','morto-vivo','elemental','demonio'].includes(normalize(classification(actor).kind));
}
function checkAnimalForm(form,profile){
  const config=classification(form),category=form.flags?.tagmarSync?.categoryCode;
  if(isOuter(form)||category&&!['AD','AG'].includes(category)||config.kind&&normalize(config.kind)!=='animal')
    throw Error('A forma escolhida tem que ser de um animal.');
  if(stage(form)>profile.stageCap)throw Error('A forma supera o Estágio permitido pelo efeito.');
  if(config.faith&&normalize(config.faith)!=='maira nil')
    throw Error('Escolha uma criatura de Maira Nil.');
}
function checkBody(form,target,profile){
  if(profile.edited)return;
  const original=target.actor;
  if(profile.kind==='mutation'){
    const kind=normalize(classification(form).kind);
    const category=form.flags?.tagmarSync?.categoryCode;
    const animal=kind?kind==='animal':!category||['AD','AG','AO'].includes(category);
    if([3,5].includes(profile.level)&&!animal)
      throw Error('Neste nível de Mutação, escolha um animal entre o tamanho de um gato e o de um cavalo.');
    return;
  }
  if(profile.kind==='animal-add')return checkAnimalForm(form,profile);
  if(profile.kind==='collective'&&isOuter(form))throw Error('A forma não pode ser extraplanar ou morta-viva.');
  const fromWeight=parseMeasure(original.system.peso,'kg'),toWeight=parseMeasure(form.system.peso,'kg');
  if(fromWeight===null||toWeight===null)throw Error('Informe o peso das duas formas nas fichas.');
  const realFrom=fromWeight+(profile.kind==='collective'?Math.max(0,number(original.system.carga?.value)):0);
  if(realFrom>profile.maxWeight||toWeight>profile.maxWeight)
    throw Error('O peso da forma original ou escolhida ultrapassa '+profile.maxWeight+' kg.');
  if(toWeight<Math.min(0.3,fromWeight/2))throw Error('A forma seria leve demais para esta criatura.');
  if(profile.sizeRatio){
    const fromHeight=parseMeasure(original.system.altura,'m'),toHeight=parseMeasure(form.system.altura,'m');
    if(fromHeight&&toHeight&&(toHeight<fromHeight/profile.sizeRatio||toHeight>fromHeight*profile.sizeRatio))
      throw Error('A altura supera a proporção permitida por este efeito.');
  }
  if(profile.sameClass){
    const a=normalize(classification(original).class),b=normalize(classification(form).class);
    if(a&&b&&a!==b)throw Error('Neste nível, use uma criatura da mesma classe.');
  }
}
function bodyItems(actor,form,profile){
  const original=actor.items.filter(item=>!profile.fused||!['Combate','Defesa','Pertence'].includes(item.type)).map(item=>{
    const data=item.toObject();
    data._id=foundry.utils.randomID();
    return data;
  });
  const mutation=profile.edited?profile.onlyPhysical:profile.kind==='mutation';
  if(profile.onlyAppearance||['cosmetic','sampled','metamorph'].includes(profile.kind)||profile.kind!=='animal-add'&&!profile.copyNatural&&!mutation)return original;
  const byKey=new Map(original.map(item=>[normItem(item),item]));
  for(const item of form.items){
    if(profile.edited&&!(item.type==='Combate'?profile.copyMoves:profile.copyTalents))continue;
    if(mutation){
      const physicalSkill=item.type==='Habilidade'&&['FOR','FIS','AGI'].includes(item.system.ajuste?.atributo);
      const naturalAttack=item.type==='Combate'&&(item.system.tipo==='CD'||item.getFlag(MODULE_ID,'animalBodyAttack'));
      if(!physicalSkill&&!naturalAttack)continue;
    }
    const data=item.toObject(),existing=byKey.get(normItem(data));
    if(item.type==='Combate'&&item.system.tipo!=='MAG'&&(mutation||item.system.tipo!=='')&&!item.flags?.tagmarSync?.healTarget){
      data._id=foundry.utils.randomID();
      data.flags={...data.flags,[MODULE_ID]:{...data.flags?.[MODULE_ID],animalBodyAttack:true}};
      original.push(data);
    }else if(skillTypes.has(item.type)){
      const level=Math.max(0,number(data.system.nivel));
      if(existing)existing.system.nivel=(profile.edited?!profile.addTalents:profile.copyNatural||mutation)?Math.max(number(existing.system.nivel),level):number(existing.system.nivel)+level;
      else if(level){data._id=foundry.utils.randomID();data.system.nivel=level;original.push(data);}
    }
  }
  return original;
}

export function bodyShape(actor,form,profile){
  if(profile.kind==='pair'){
    const system=copy(actor.toObject().system),items=bodyItems(actor,form,profile);
    for(const [key,ratio] of [['ef',profile.ef],['eh',profile.eh],['karma',profile.joinKarma/100]]){
      const a=resource(actor,key),b=resource(form,key);
      if(!a||!b||!ratio)continue;
      system[key+type(actor)]={...a};
      for(const part of ['value','max'])system[key+type(actor)][part]=number(a[part])+Math.floor(Math.max(0,number(b[part]))*ratio);
    }
    if(profile.shareMagic)for(const spell of form.items){
      if(spell.type!=='Magia')continue;
      const data=spell.toObject();
      items.push({_id:foundry.utils.randomID(),name:data.name,img:data.img,type:data.type,system:data.system,
        effects:[],flags:{[MODULE_ID]:{...data.flags?.[MODULE_ID],fusionCopy:true}}});
    }
    return {system,items};
  }
  if(['cosmetic','sampled','metamorph'].includes(profile.kind))return revisedBodyShape(actor,form,profile,bodyItems(actor,form,profile));
  const system=copy(actor.toObject().system),body=form.system,add=profile.edited?profile.addStats:profile.kind==='animal-add';
  if(profile.onlyAppearance)return {system,items:bodyItems(actor,form,profile)};
  const stats=(add?['INT','AUR','CAR',...physical]:physical).filter(name=>!(profile.edited?profile.keepFis:profile.kind==='collective')||name!=='FIS');
  for(const attr of stats){
    const value=number(body.atributos?.[attr]);
    system.atributos[attr]=value+(add?number(system.atributos[attr]):0);
  }
  for(const key of ['peso','altura','d_ativa','d_passiva','absorcao'])if(body[key]!==undefined){
    if(add&&['d_ativa','d_passiva','absorcao'].includes(key))continue;
    system[key]=copy(body[key]);
  }
  const speed=number(body.v_base??body.vb);
  if(speed>0)system[actor.type==='NPC'?'v_base':'vb']=speed;
  if(profile.edited?profile.addVital:add){
    for(const key of ['ef','eh']){
      const a=resource(actor,key),b=resource(form,key);
      system[key+type(actor)]={...a,value:number(a.value)+number(b?.value),max:number(a.max)+number(b?.max)};
    }
  }
  return {system,items:bodyItems(actor,form,profile)};
}

export function relatedBodyResources(actor,system){
  return Object.fromEntries(fields.map(name=>{
    const path=name+type(actor);
    return [path,{original:resource(actor,name)?.value,transformed:system[path]?.value}];
  }));
}
export async function carryBodyResources(actor,resources,remaining,profile){
  const update={};
  for(const [name,snapshot] of Object.entries(resources??{})){
    const path='system.'+name+'.value',value=remaining?.[name],max=actor.system[name]?.max;
    if(!Number.isFinite(max)||!Number.isFinite(value)||!Number.isFinite(snapshot.transformed)||
       !Number.isFinite(actor.system[name]?.value))continue;
    const balance=(profile&&revisedBodyResource(profile,name,snapshot,value,max))??Math.min(max,actor.system[name].value+(value-snapshot.transformed));
    update[path]=name==='ef'||name==='ef_npc'?balance:Math.max(0,balance);
  }
  if(Object.keys(update).length)await actor.update(update);
}

export function assertBodyUse(item,scene){
  if(!item.actor||!scene)return;
  const candidate=scene.tokens.find(token=>token.actor?.uuid===item.actor.uuid),body=transformationState(candidate)?.body;
  if(!body)return;
  if(body.animalCastingOnly&&item.type==='Magia'&&item.getFlag(MODULE_ID,'canCastInAnimalBody')!==true)
    throw Error('Nesta forma, a mestragem precisa liberar a magia instantânea, sem fala e sem materiais.');
  if(['cosmetic','metamorph'].includes(body.kind)&&item.type==='Magia'&&!registeredShapeSpell(item,body)&&
    !(body.kind==='metamorph'&&/^\s*<|efeitos especiais/iu.test(item.name)))
    throw Error('Esta forma não permite evocar esta magia.');
  if(body.fused&&!item.getFlag(MODULE_ID,'animalBodyAttack')&&['Combate','Defesa','Pertence'].includes(item.type))
    throw Error('Este equipamento está fundido à forma.');
}

export async function chooseForm(subject,sender){
  const input=subject?.trim();
  if(!input)throw Error('Informe a forma ou selecione uma ficha de PNJ.');
  if(/^(Actor|Compendium|Scene)\./.test(input))return resolveForm(input,sender);
  const key=normalize(input);
  const matched=game.actors.find(actor=>actor.type==='NPC'&&normalize(actor.name)===key&&
    (sender.isGM||actor.testUserPermission(sender,'OBSERVER')));
  if(matched)return resolveForm(matched.uuid,sender);
  const pack=game.packs.get(game.system.id+'.criaturas-t3er');
  const row=(await pack?.getIndex())?.find(entry=>entry.type==='NPC'&&normalize(entry.name)===key);
  if(!row)throw Error('Encontre a forma pelo nome exato ou informe o UUID da criatura.');
  return resolveForm('Compendium.'+pack.collection+'.Actor.'+row._id,sender);
}

async function assistCasting(scene,source,c,record,sender){
  if(c.body.kind!=='collective'||!record.trigger||normalize(record.trigger)==='sem apoio')return [];
  if(!sender.isGM)throw Error('A mestragem confirma os evocadores auxiliares.');
  const names=new Set(record.trigger.split(',').map(normalize).filter(Boolean)),chosen=[];
  for(const name of names){
    const candidates=scene.tokens.filter(token=>token.id!==source.id&&token.actor&&normalize(token.name)===name);
    const token=candidates[0],known=token?.actor.items.find(spell=>spell.type==='Magia'&&normalize(spell.name)==='transformacao coletiva'&&
      stage(token.actor)>=c.reviewedLevel&&Number(spell.system.nivel)>=c.reviewedLevel);
    if(candidates.length!==1||!known)throw Error('Confira o evocador auxiliar "'+name+'" e seu nível em Transformação Coletiva.');
    const key='karma'+type(token.actor),available=token.actor.system[key]?.value;
    if(!(available>=c.reviewedLevel))throw Error('Karma insuficiente para '+token.name+'.');
    if(chosen.some(row=>row.actor.uuid===token.actor.uuid))throw Error('Evocador registrado duas vezes.');
    chosen.push({actor:token.actor,key,available});
  }
  return chosen;
}

export async function resolveBodyCast({item,c,record,source,scene,targetIds,sender,message,karma,pay,applyMarker}){
  if(!karma)throw Error('Informe o Karma.');
  const profile={...c.body},form=await (profile.edited?editableForm:chooseForm)(record?.subject,sender);
  const assistants=profile.edited?[]:await assistCasting(scene,source,c,record??{},sender);
  if(assistants.length)profile.maxWeight+=assistants.length*100;
  const targets=targetIds.map(id=>scene.tokens.get(id)).filter(token=>token?.actor);
  if(!targets.length)throw Error('Escolha pelo menos um alvo.');
  const accepted=[],refused=[];
  for(const token of targets){
    const live=transformationState(token);
    let problem;
    if(live)problem='já está transformado';
    else try{checkBody(form,token,profile);}catch(error){problem=error.message;}
    if(problem)refused.push(token.name+' · '+problem);else accepted.push(token);
  }
  if(!accepted.length)throw Error(refused.join(' / '));
  await message.update({[flag]:'running'});
  try{
    await pay(item.actor,karma);
    for(const {actor,key,available} of assistants)await actor.update({['system.'+key+'.value']:available-c.reviewedLevel});
    for(const token of accepted){
      if(profile.edited?profile.rm&&token.id!==source.id:profile.kind==='collective'||profile.kind==='basic'&&c.bodyResists&&token.id!==source.id){
        const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):message.whisper;
        const outcome=await spellResistance(token.actor,karma.force,'Magía',{whisper,token:token});
        if(typeof outcome?.success!=='boolean')throw Error('Confira a RM de '+token.name+'.');
        if(outcome.success){refused.push(token.name+' · passou na RM');continue;}
      }
      const body=await beginTransformation(token,item,c,form,message.id,profile);
      const appliedItem=token.actor.items.get(item.id)??item;
      try{await applyMarker(token.actor,appliedItem,{...c,transform:true,markerKey:message.id,
        effectName:item.name+' · '+form.name,effectNote:profile.fused?'O equipamento permanece fundido à forma.':'Forma aplicada sem alterar o Karma ou a vitalidade além da regra.'
      },token.object,message.id,message.whisper,{clock:body.clock,endsAt:body.endsAt??undefined,castKarma:karma.spent});}catch(error){await returnTransformation(token,'Falha ao aplicar o efeito',body.id);throw error;}
    }
    const publicSummary=refused.map(line=>esc(line)).join('<br>');
    await message.update({[flag]:'done',content:'<p>'+esc(item.name)+' · forma '+esc(form.name)+'.</p>'+(publicSummary?'<p>'+publicSummary+'</p>':'')});
  }catch(error){await message.update({[flag]:'interrupted'});throw error;}
}
