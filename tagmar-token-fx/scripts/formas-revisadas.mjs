import {techniqueKind} from './technique-identity.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {chooseForm} from './corpo-e-formas.mjs';
import {beginTransformation,returnTransformation,transformationState} from './transformation.mjs';
import {rollSkillRank} from './seducao-effects.mjs';

const path='flags.'+MODULE_ID+'.',sampleKey='ritualFormSample',shiftKey='revisableShape',pendingKey='shapeEvocation';
const status=path+'castRequest.status',timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const now=()=>calendarNow(game)??game.time.worldTime;
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
const actorType=actor=>actor.type==='NPC'?'_npc':'';
const stage=actor=>Number(actor.system.estagio)||0;
const legalAnimal=form=>form.flags?.tagmarSync?.categoryCode?
  ['AD','AG'].includes(form.flags.tagmarSync.categoryCode):(!form.getFlag(MODULE_ID,'bodyClassification')?.kind||
    form.getFlag(MODULE_ID,'bodyClassification').kind==='animal');
const ownRoot=(token,actor)=>token.baseActor?.uuid??actor.uuid;
const clock=data=>data.clock==='world'?game.time.worldTime:calendarNow(game);
const currentForm=token=>transformationState(token)?.body;
const realTokens=()=>game.scenes.contents.flatMap(scene=>scene.tokens.contents);
const GM=()=>game.users.filter(user=>user.isGM).map(user=>user.id);

function ownedSample(actor,name){
  const found=actor.items.filter(entry=>entry.type==='Pertence'&&fold(entry.name)===fold(name));
  if(found.length!==1)throw Error('Informe uma amostra com nome único no inventário, como Dente do lobo.');
  return found[0];
}
function bodyTraits(form){
  const declared=form.flags?.tagmarSync?.bodyClassification??form.getFlag(MODULE_ID,'bodyClassification')??{};
  const tag=fold(form.name);
  const quality=fold(declared.characterization??declared.caracterizacao);
  const characterization=tag.match(/\((alfa|mini|gigante)\)\s*$/u)?.[1];
  return {quality:quality||characterization,size:fold(declared.size??declared.porte),
    sizeBand:fold(declared.sizeBand??declared.faixa)};
}

function checkSize(form,profile,declared){
  const traits=bodyTraits(form);
  if(profile.mode==='metamorph'){
    if(!legalAnimal(form))throw Error('Escolha uma ficha de animal.');
    const size=traits.size||fold(declared);
    const grades={pequeno:1,medio:2,grande:3,gigante:4};
    if(!grades[size]||grades[size]>profile.size||
      traits.quality==='alfa'&&profile.level<6||['mini','gigante'].includes(traits.quality)&&profile.level<8)
      throw Error('O porte ou a caracterização da ficha excede o limite deste efeito.');
  }else if(profile.level>1){
    const bands={'gato a cavalo':2,'rato a trol':8,'formiga a dragao':10};
    const minimum=bands[traits.sizeBand||fold(declared)];
    if(!minimum||minimum>profile.level)
      throw Error('Confirme a menor faixa aplicável à forma: gato a cavalo, rato a trol ou formiga a dragão.');
  }
}

async function preparedSample({item,form,gear,age,karma,pay,message}){
  const actor=item.actor,gold=Number(actor.system.dinheiro?.mo),cost=2*stage(form);
  if(!stage(form)||!Number.isFinite(gold)||gold<cost||
    (fold(age)!=='viva'&&(!age||!Number.isFinite(Number(age))||Number(age)<0||Number(age)>24)))
    throw Error('Informe viva ou as horas desde a morte, até 24, e confira o custo em moedas.');
  const saved=gear.getFlag(MODULE_ID,sampleKey);
  await gear.setFlag(MODULE_ID,sampleKey,{form:form.uuid,stage:stage(form),ready:now()+3600});
  try{await pay(actor,karma,{'system.dinheiro.mo':gold-cost});}
  catch(error){
    if(saved)await gear.setFlag(MODULE_ID,sampleKey,saved);
    else await gear.unsetFlag(MODULE_ID,sampleKey);
    throw error;
  }
  await message.update({[status]:'done',content:'<p>'+esc(gear.name)+' estará pronta após uma hora. Custo '+cost+' M.O.</p>'});
}

export async function editableForm(input,user){
  const key=input?.trim();
  if(!key)throw Error('Informe nome, ID ou UUID da ficha.');
  let actor=game.actors.get(key);
  if(!actor&&/^(Actor|Compendium|Scene)\./.test(key))actor=await fromUuid(key);
  if(!actor){
    const candidates=game.actors.filter(a=>fold(a.name)===fold(key)&&(user.isGM||a.testUserPermission(user,'OBSERVER')));
    if(candidates.length>1)throw Error('Há fichas com esse nome. Use o ID ou UUID.');
    actor=candidates[0];
  }
  if(!actor)return chooseForm(key,user);
  if(actor.documentName!=='Actor'||!['Personagem','NPC'].includes(actor.type)||!user.isGM&&!actor.testUserPermission(user,'OBSERVER'))
    throw Error('Escolha uma ficha de personagem ou PNJ que você possa consultar.');
  return actor;
}

async function saveSample(item,form,name,p,karma,pay,message){
  const gear=ownedSample(item.actor,name),gold=Number(item.actor.system.dinheiro?.mo),price=p.goldRate*stage(form);
  if(p.chargeGold&&price>0&&!(gold>=price))throw Error('Confira as moedas do evocador.');
  const saved=gear.getFlag(MODULE_ID,sampleKey);
  await gear.setFlag(MODULE_ID,sampleKey,{form:form.uuid,stage:stage(form),ready:now()});
  try{await pay(item.actor,karma,p.chargeGold&&price?{'system.dinheiro.mo':gold-price}:{});}
  catch(error){
    if(saved)await gear.setFlag(MODULE_ID,sampleKey,saved);else await gear.unsetFlag(MODULE_ID,sampleKey);
    throw error;
  }
  await message.update({[status]:'done',content:'<p>'+esc(gear.name)+' · amostra de '+esc(form.name)+' preparada. '+
    (p.chargeGold?'Custo: ':'Referência: ')+price+' M.O.</p>'});
}

function profileFor(c,source,description){
  const p=c.revisedShape;
  if(p.edited){
    const morph=p.mode==='metamorph',sample=p.mode==='sampled';
    return {...p,kind:p.mode,ritualOwner:ownRoot(source,source.actor),fused:p.mode!=='cosmetic'&&p.fuse,
      onlyAppearance:p.mode==='cosmetic'||sample&&p.appearance,copyNatural:p.copyMoves,
      worksSpeech:p.speak,worksMagic:true,animalMagic:morph&&p.magicMoves,
      shapeConcentration:sample&&(p.concentration||p.breakZero),effectName:c.effectName};
  }
  return {kind:p.mode==='metamorph'?'metamorph':p.mode==='sampled'?'sampled':'cosmetic',
    ritualOwner:ownRoot(source,source.actor),fused:p.mode==='metamorph'||p.mode==='sampled'&&p.level>=4&&fold(description)!=='manter',
    level:p.level,efficiency:p.efficiency,onlyAppearance:p.level===1,copyNatural:p.mode==='sampled'||p.mode==='metamorph',
    worksSpeech:p.mode==='metamorph'&&p.level>=6||p.mode==='cosmetic'&&fold(description)==='fala e gestos',worksMagic:p.mode==='metamorph'&&p.level>=4,
    animalMagic:p.mode==='metamorph'&&p.level>=10,shapeConcentration:p.mode==='sampled',effectName:c.effectName};
}

async function applyBody({source,target,item,form,c,profile,applyMarker,message,endsAt}){
  const duration=endsAt?Math.max(1,endsAt-now()):c.duration*(profile.edited?({hours:3600,days:86400,rounds:15,minutes:60,seconds:1})[c.unit]:3600);
  const bodyConfig={...c,duration,unit:'seconds'};
  const state=await beginTransformation(target,item,bodyConfig,form,message.id,profile);
  const owned=target.actor.items.get(item.id)??item;
  try{
    await applyMarker(target.actor,owned,{...bodyConfig,transform:true,markerKey:message.id,
      effectName:item.name+' · '+form.name,effectNote:profile.edited?[c.effectNote,profile.fused?'Equipamento fundido à forma.':''].filter(Boolean).join(' '):profile.fused?'Equipamento fundido à forma.':'A consciência e as capacidades mantidas seguem a regra.'},
      target.object,message.id,message.whisper,{clock:state.clock,endsAt:state.endsAt});
  }catch(error){
    await returnTransformation(target,'falha ao registrar o efeito',state.id);
    throw error;
  }
  return state;
}

function overlayCard(id,title,canShift,edited=false){
  return '<p>'+esc(title)+'</p><button type=button data-reviewed-shape-close="'+esc(id)+'">Encerrar a transformação</button>'+
    (canShift?(edited?'<label>Nova forma <input data-reviewed-shape-choice placeholder="Nome, ID ou UUID da ficha"></label>':'<label>Nova forma e amostra <input data-reviewed-shape-choice placeholder="Animal | Amostra | Porte"></label>')+
    '<button type=button data-reviewed-shape-swap="'+esc(id)+'">Trocar forma</button>'+
    '<button type=button data-reviewed-shape-revert="'+esc(id)+'">Assumir a forma original sem encerrar</button>':'');
}

export async function invokeRevisedShape({item,c,source,scene,targetIds,record,message,karma,pay,applyMarker,sender}){
  if(!karma)throw Error('Confirme o Karma da transformação.');
  const p=c.revisedShape,[subject,sample,description,sizeBand,...extra]=String(record?.subject??'').split('|').map(word=>word.trim());
  if(!subject||extra.length||sizeBand&&p.mode!=='sampled')throw Error('Informe a ficha da nova forma e os campos solicitados para a modalidade.');
  const form=await (p.edited?editableForm:chooseForm)(subject,sender),caster=item.actor;
  if(p.edited&&p.mode==='prepare')return saveSample(item,form,sample,p,karma,pay,message);
  if(p.mode==='prepare')return preparedSample({item,form,gear:ownedSample(caster,sample),age:description,karma,pay,message});
  if(!p.edited)checkSize(form,p,p.mode==='sampled'?sizeBand:description);
  if(!p.edited&&p.mode==='metamorph')ownedSample(caster,sample);
  if(!p.edited&&p.mode==='sampled'){
    const sampleData=ownedSample(caster,sample).getFlag(MODULE_ID,sampleKey);
    if(sampleData?.form!==form.uuid||sampleData.ready>now()||sampleData.stage>Number(item.system.nivel))
      throw Error('Prepare a amostra da ficha escolhida antes do uso. O Estágio está limitado pelo nível conhecido.');
  }
  const target=p.mode==='cosmetic'&&(!p.edited||targetIds.length)?scene.tokens.get(targetIds[0]):source;
  if(p.edited&&p.mode!=='cosmetic'&&!p.appearance&&!(Number(form.system['ef'+actorType(form)]?.value)>0))
    throw Error('A ficha precisa de EF positiva para fornecer os valores da nova forma.');
  if(!target?.actor||transformationState(target))throw Error('Defina um alvo sem outra transformação.');
  const profile=profileFor(c,source,p.mode==='cosmetic'?sample:description),casterRoot=profile.ritualOwner;
  if(!p.edited&&p.mode!=='metamorph'&&realTokens().filter(token=>currentForm(token)?.ritualOwner===casterRoot&&
     currentForm(token)?.kind!=='metamorph').length>=3)throw Error('O máximo é de três transformações vigentes.');
  if(p.mode==='cosmetic'&&target.id!==source.id&&p.rm!==false){
    await pay(caster,karma);
    const outcome=await spellResistance(target.actor,karma.force,'Magía',{whisper:message.whisper,card:message,token:target});
    if(outcome?.success!==false){
      await message.update({[status]:'done',content:'<p>O alvo passou na RM.</p>'});return;
    }
  }else if(p.mode==='sampled'&&!p.edited){
    if(source.getFlag(MODULE_ID,pendingKey))throw Error('Já há outra transformação em evocação.');
    const data={id:message.id,uuid:item.uuid,form:form.uuid,profile,due:now()+15,config:c,whisper:message.whisper};
    await source.setFlag(MODULE_ID,pendingKey,data);
    try{await pay(caster,karma);}catch(error){await source.unsetFlag(MODULE_ID,pendingKey);throw error;}
    await message.update({[status]:'done',content:'<p>A forma com amostra será aplicada após uma rodada de evocação.</p>'});
    return;
  }else await pay(caster,karma);
  const result=await applyBody({source,target,item,form,c,profile,applyMarker,message});
  const canShift=p.mode==='metamorph'&&(p.edited?p.switchBody:p.level===10);
  if(p.edited&&!canShift&&target.getFlag(MODULE_ID,shiftKey))await target.unsetFlag(MODULE_ID,shiftKey);
  if(canShift)
    await target.setFlag(MODULE_ID,shiftKey,{id:message.id,ends:result.endsAt,clock:result.clock,uuid:item.uuid,config:c,profile});
  await message.update({[status]:'done',content:overlayCard(target.uuid,item.name+' · '+form.name,canShift,p.edited)});
}

export async function changeRevisedShape(item,sender,request,message,applyMarker){
  const token=await fromUuid(request.token),running=token&&transformationState(token),shift=token?.getFlag(MODULE_ID,shiftKey);
  if(!token?.actor||!sender||!sender.isGM&&!item?.actor?.testUserPermission(sender,'OWNER'))throw Error('Selecione uma transformação sob seu controle.');
  if((shift?.config?.revisedShape?.edited||running?.body?.edited)&&
      (shift?shift.id!==request.original:running.castId!==request.original))throw Error('Este cartão já não corresponde à forma atual.');
  const authorised=shift?.uuid===item?.uuid||running?.source===item?.uuid||
    running?.body?.ritualOwner===item?.actor?.uuid&&running?.castId===request.original;
  if(!authorised)throw Error('O item não aplicou esta forma.');
  if(request.mode==='end'){
    if(running)await returnTransformation(token,'encerrada a pedido da ficha',running.id);
    if(shift)await token.unsetFlag(MODULE_ID,shiftKey);
  }else{
    if(!shift||shift.id!==request.original||clock(shift)>=shift.ends)throw Error('A troca de forma não está ativa.');
    if(request.mode==='revert'){
      if(!running)throw Error('A forma original já está ativa.');
      await returnTransformation(token,'voltou à forma original durante Metamorfose',running.id);
    }else if(request.mode==='swap'){
      const [title,sample,declared,...extra]=String(request.choice??'').split('|').map(value=>value.trim());
      const edited=shift.config.revisedShape.edited;
      if(!title||!edited&&(!sample||extra.length))throw Error(edited?'Escolha uma ficha.':'Use Animal | Amostra | Porte.');
      const form=await (edited?editableForm:chooseForm)(title,sender);
      if(!edited){ownedSample(item.actor,sample);checkSize(form,shift.config.revisedShape,declared);}
      else if(!(Number(form.system['ef'+actorType(form)]?.value)>0))throw Error('Confira a EF da nova forma.');
      if(running)await returnTransformation(token,'troca feita por Metamorfose',running.id);
      await applyBody({source:token,target:token,item,form,c:shift.config,profile:shift.profile,applyMarker,message,endsAt:shift.ends});
    }else throw Error('Ação de transformação indisponível.');
  }
  await message.update({[status]:'done',content:'<p>Forma atualizada.</p>'});
}

export function registeredShapeSpell(item,profile){
  if(profile.edited)return true;
  if(profile.kind==='cosmetic'){
    const form=item.actor.getFlag(MODULE_ID,'bodyClassification');
    if(profile.worksSpeech||form?.speechAndGestures===true||item.getFlag(MODULE_ID,'canCastInAnimalBody')===true)return true;
    const description=fold(String(item.system.efeito??item.system.descricao).replace(/<[^>]+>/g,' '));
    return /evocacao\s*:\s*instantanea/u.test(description);
  }
  if(profile.kind!=='metamorph')return true;
  const description=fold(String(item.system.efeito??item.system.descricao).replace(/<[^>]+>/g,' '));
  return profile.worksMagic&&!/evocacao\s*:\s*ritual|ritual\s+de/u.test(description);
}

export const naturalMagicAttack=item=>item?.getFlag?.(MODULE_ID,'animalBodyMagic')===true;

export async function checkShapeConcentration(token,before,information){
  const doc=token.document??token,actor=doc.actor,state=transformationState(doc);
  if(!state?.body?.shapeConcentration||!before||!actor)return;
  const ef=Number(actor.system['ef'+actorType(actor)]?.value);
  if(ef<=0&&state.body.breakZero!==false){
    await returnTransformation(doc,'EF chegou a zero',state.id);
    return;
  }
  if(state.body.concentration===false||ef>=before.ef&&information?.percent<100)return;
  const skill=actor.items.find(entry=>['Tecnica_Combate','Habilidade'].includes(entry.type)&&(entry.type==='Habilidade'?fold(entry.name)==='concentracao':techniqueKind(entry)==='concentrate')&&
    Number(entry.system.nivel)>0);
  if(!skill||await rollSkillRank(skill)<3)await returnTransformation(doc,'falha na Concentração Média',state.id);
}

export function registerRevisedShapes(enqueue,isGM,applyMarker){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{for(const token of realTokens()){
      const active=token.getFlag(MODULE_ID,shiftKey);
      if(active&&clock(active)>=active.ends)await token.unsetFlag(MODULE_ID,shiftKey);
      const pending=token.getFlag(MODULE_ID,pendingKey);
      if(!pending||pending.due>now()||!token.object)continue;
      const item=await fromUuid(pending.uuid),form=await fromUuid(pending.form),message=game.messages.get(pending.id);
      await token.unsetFlag(MODULE_ID,pendingKey);
      if(!item||!form||!message||transformationState(token))continue;
      try{
        await applyBody({source:token,target:token,item,form,c:pending.config,profile:pending.profile,applyMarker,message});
        await message.update({content:overlayCard(token.uuid,item.name+' · '+form.name,false)});
      }catch(error){await message.update({content:'<p>Transformação interrompida. '+esc(error.message)+'</p>'});}
    }});
  };
  Hooks.on('updateWorldTime',sweep);Hooks.on('canvasReady',sweep);
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    for(const button of html.querySelectorAll('[data-reviewed-shape-close],[data-reviewed-shape-swap],[data-reviewed-shape-revert]')){
      button.addEventListener('click',async()=>{
        const prior=message.getFlag(MODULE_ID,'castRequest');
        if(!prior)return;
        const token=button.dataset.reviewedShapeClose??button.dataset.reviewedShapeSwap??button.dataset.reviewedShapeRevert;
        const mode=button.dataset.reviewedShapeClose?'end':button.dataset.reviewedShapeSwap?'swap':'revert';
        const view=await fromUuid(token);
        const origin=await fromUuid(prior.itemUuid);
        if(!view?.actor||!origin?.isOwner)return;
        await ChatMessage.create({whisper:[...new Set([game.user.id,...GM()])],content:'<p>Alterando a forma.</p>',
          flags:{[MODULE_ID]:{castRequest:{kind:'revised-shape-action',status:'pending',itemUuid:prior.itemUuid,
            mode,token,original:message.id,choice:html.querySelector('[data-reviewed-shape-choice]')?.value}}}});
      });
    }
  });
}


export function revisedBodyShape(actor,form,profile,originalItems){
  const copy=value=>foundry.utils.deepClone(value),system=copy(actor.toObject().system);
  if(profile.kind==='cosmetic'||profile.onlyAppearance)return {system,items:originalItems};
  const body=form.system,metamorph=profile.kind==='metamorph',difference=metamorph&&profile.scaleStage!==false?stage(actor)-stage(form):0;
  const physical=['FOR','FIS','AGI','PER',...(metamorph?['CAR']:[])];
  for(const attr of physical)system.atributos[attr]=Number(body.atributos?.[attr])||0;
  for(const attr of ['peso','altura','d_ativa','d_passiva','absorcao'])if(body[attr]!==undefined)system[attr]=copy(body[attr]);
  const speed=Number(body.v_base)||Number(body.vb);
  if(speed>0){
    system.vb=speed;
    if(actor.type==='NPC')system.v_base=speed;
  }
  for(const attr of metamorph?['rf','rm']:['rf'])if(Number.isFinite(Number(body[attr])))
    system[attr]=Number(body[attr])+difference;
  const base=actorType(actor),formSuffix=actorType(form);
  const original=actor.system['ef'+base],physicalPool=body['ef'+formSuffix];
  const cap=metamorph?Infinity:Number(original.max)*profile.efficiency;
  system['ef'+base]={...system['ef'+base],value:Math.min(cap,Number(physicalPool?.value)||0),
    max:Math.min(cap,Number(physicalPool?.max)||0)};
  if(metamorph){
    for(const type of ['value','max'])system['eh'+base][type]=Number(actor.system['eh'+base][type])+
      Math.floor(Math.max(0,Number(body['eh'+formSuffix]?.[type])||0)*(profile.heroPercent??50)/100);
  }
  for(const entry of form.items){
    const data=entry.toObject();
    if(entry.type==='Combate'&&profile.copyMoves!==false&&!['MAG',''].includes(entry.system.tipo)&&!entry.flags?.tagmarSync?.healTarget){
      data.system.nivel=Math.max(1,Number(data.system.nivel)+difference);
      data.flags={...data.flags,[MODULE_ID]:{...data.flags?.[MODULE_ID],
        animalBodyAttack:true,...(profile.animalMagic?{animalBodyMagic:true}:{})}};
    }else if(metamorph&&profile.copyTalents!==false&&['Habilidade','Tecnica_Combate'].includes(entry.type)&&Number(entry.system.nivel)>0){
      const level=Math.max(1,Number(entry.system.nivel)+difference);
      const existing=originalItems.find(item=>item.type===entry.type&&fold(item.name)===fold(entry.name));
      if(existing){
        existing.system.nivel=Math.max(Number(existing.system.nivel)||0,level);
        continue;
      }
      data.system.nivel=level;
    }else if(!metamorph||profile.copyPowers===false||entry.type!=='Magia'||!/^\s*<|efeitos especiais/u.test(fold(entry.name)))continue;
    data._id=foundry.utils.randomID();
    originalItems.push(data);
  }
  return {system,items:originalItems};
}

export function revisedBodyResource(profile,entry,snapshot,current,maximum){
  if(entry.startsWith('ef')&&profile.kind==='sampled'){
    if(current<=0)return current;
    return snapshot.transformed<snapshot.original?Math.max(0,Math.min(maximum,snapshot.original+current-snapshot.transformed)):
      Math.min(maximum,snapshot.original,current);
  }
  return null;
}

