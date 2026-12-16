import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {powerUse} from './innate-powers.mjs';
import {chooseForm} from './corpo-e-formas.mjs';
import {beginSummon,dismissSummon,summonPosition,summonState} from './summoning.mjs';
import {calendarNow} from './timers.mjs';

const root='flags.'+MODULE_ID+'.';
const status=root+'castRequest.status';
const selection='goldenDragonPowers';
const formKey='goldenDragonShape',elementKey='goldenDragonElementals';
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
export const goldenPowers=['Membro de Colégio','Sacerdote Consagrado','Couraça Impenetrável','Imunidade Parcial','Fúria Apavorante',
  'Sentidos Super Apurados','Imune a Ilusões','Defesa Mágica','Lorde dos Elementos','Causar Ventania','Habilidades Fenomenais','Transformação Arcana'];
const colleges=['alquimico','conhecimento','ilusoes','naturalista','necromantico'];
const mind=new Set(['amizade','alucinacao','amedrontar','aterrorizar','cancao do medo','cegueira','cegar','controle','covardia','distracao',
  'dominio mental','empatia','esquecimento','insanidade','invasao mental','medo','modificar espirito','ordens','pesadelo','possessao',
  'privacao sensorial','pseudoconsciencia','sono','sugestao','terror']);
const illusions=new Set(['aparencia','imagem','ilusao','ilusoes','invisibilidade','pseudoconsciencia','pseudomateria','sons ilusorios','ventriloquismo']);
const actors=new Map([
  ['<dragao imperial dourado>',['golden','1442:1e9e0e534c54ed84']],
  ['<necrodragao efeitos especiais>',['necro','4163:436af767c1e15180']],
  ['<dragao fantasma efeitos especiais>',['ghost','355:b35888227c57ce1e']]
]);
export function dragonProfile(actor){
  if(actor?.type!=='NPC')return null;
  for(const item of actor.items){
    if(item.type!=='Magia')continue;
    const profile=actors.get(fold(item.name));
    if(profile&&spellFingerprint(item.system.efeito?.trim()||item.system.descricao)===profile[1])return {kind:profile[0],item};
  }
  return null;
}
export const goldenSelection=actor=>dragonProfile(actor)?.kind==='golden'?actor.getFlag(MODULE_ID,selection):null;
function settings(actor,variant){
  if(!fxEnabled())return {};
  const profile=dragonProfile(actor);
  return profile?.kind==='golden'?profile.item.getFlag(MODULE_ID,'curseEdits')?.find(r=>r.variant===variant)?.values?.goldFx??{}:{};
}
const hasPower=(actor,index)=>goldenSelection(actor)?.powers.includes(index)??false;
export const dragonOrdinaryImmunity=actor=>['necro','ghost'].includes(dragonProfile(actor)?.kind)||hasPower(actor,3);
export function dragonSpellWard(actor,item,c,karma){
  if(item.type!=='Magia'||c.nonmagicalPower)return null;
  const name=fold(c.powerAlias??item.name);
  if(dragonProfile(actor)?.kind==='necro'&&(c.mental||c.memoryEffect||c.sensoryEffect||c.blindness||c.asleep||mind.has(name)))
    return 'imunidade mental e sensorial do Necrodragão';
  if(hasPower(actor,4)&&Number.isFinite(karma?.spent)&&karma.spent<=(settings(actor,'powers').immunity??10))return 'Imunidade Parcial';
  if(hasPower(actor,7)&&name!=='alucinacao'&&(c.illusion||c.invisible||illusions.has(name)))return 'Imune a Ilusões';
  return null;
}
export function goldenPerceptionColor(item,color){
  const state=goldenSelection(item.actor);
  if(!state||item.type!=='Habilidade')return color;
  const rank=['verde','branco','amarelo','laranja','vermelho','azul','roxo','cinza'];
  const result=rank.indexOf(color);
  return state.powers.includes(6)&&result>=1&&result<7&&/^(usar os sentidos|observar|escutar)$/u.test(fold(item.name))?
    rank[Math.min(result+(settings(item.actor,'powers').perception??3),6)]:color;
}
export function checkGoldenPower(item,c){
  if(c.goldenPower&&!hasPower(item.actor,c.goldenPower))throw Error('Este poder precisa estar entre as escolhas da ficha do dragão.');
}
export async function cancelGoldenSpell(actor){
  const choice=goldenSelection(actor);
  if(!choice?.reserveDefense||!hasPower(actor,8)&&!(choice.manualWard&&fxEnabled()))return false;
  const amount=Number(actor.system.karma_npc?.value),cost=settings(actor,'ward').karma??20;
  if(!Number.isFinite(amount)||amount<cost)return false;
  await actor.update({'system.karma_npc.value':amount-cost});
  return true;
}
function chosenPowers(record,quota,actor,fx){
  const [list,collegeText='',skillsText='',...extra]=String(record?.subject??'').split('|').map(value=>value.trim());
  const powers=list.split(',').map(value=>Number(value.trim()));
  const college=fold(collegeText),skills=skillsText.split(',').map(fold).filter(Boolean);
  if(extra.length||!fx&&powers.length!==quota||new Set(powers).size!==powers.length||powers.some(value=>!Number.isInteger(value)||value<1||value>goldenPowers.length))
    throw Error(fx?'Selecione números distintos da lista de poderes.':'Informe '+quota+' números distintos da lista dos poderes.');
  if(!fx&&(powers.includes(1)!==Boolean(college)||college&&!colleges.includes(college)))
    throw Error('Membro de Colégio requer um colégio arcano adicional válido.');
  const number=fx?.skills??3;
  if(powers.includes(11)?skills.length!==number||new Set(skills).size!==number||
    skills.some(name=>!actor.items.some(item=>item.type==='Habilidade'&&fold(item.name)===name)):skills.length)
    throw Error('Habilidades Fenomenais requer '+number+' habilidades diferentes que já existam na ficha.');
  return {powers,college,skills,reserveDefense:false};
}
export function goldenSkillTotal(item,total){
  const choice=goldenSelection(item.actor);
  return item.type==='Habilidade'&&choice?.powers.includes(11)&&choice.skills.includes(fold(item.name))?(settings(item.actor,'powers').total??58):total;
}
export async function configureGoldenPowers(actor,record,quota,fx){
  const next=chosenPowers(record,quota,actor,fx);
  await actor.setFlag(MODULE_ID,selection,next);
  return next.powers.map(index=>goldenPowers[index-1]).join(', ');
}
function placement(scene,point,model,count){
  const {grid}=scene,proto=model.prototypeToken,width=Number(proto.width)||1,height=Number(proto.height)||1,placements=[];
  for(let radius=0;radius<=4&&placements.length<count;radius++){
    for(let y=-radius;y<=radius&&placements.length<count;y++){
      for(let x=-radius;x<=radius&&placements.length<count;x++){
        if(Math.max(Math.abs(x),Math.abs(y))!==radius)continue;
        const origin={x:point.x+x*grid.size*width,y:point.y+y*grid.size*height};
        try{summonPosition(scene,origin,width,height);}catch{continue;}
        placements.push(origin);
      }
    }
  }
  if(placements.length!==count)throw Error('Escolha uma posição com espaço suficiente para os elementais.');
  return placements;
}
function formInput(name,fx){
  if(!fx||!name||name.includes('.'))return name;
  return game.actors.get(name)?.uuid??(/^[a-zA-Z0-9]{16}$/.test(name)?'Compendium.'+game.system.id+'.criaturas-t3er.Actor.'+name:name);
}
async function summonGoldenElementals({item,source,scene,sender,record,message,request,c}){
  if(!c.goldFx)checkGoldenPower(item,{goldenPower:9});
  const [name,rawCount,...extra]=String(record?.subject??'').split('|').map(value=>value.trim());
  const fx=c.goldFx,model=await chooseForm(formInput(name,fx),sender),label=fold(model.name);
  const grade=label.match(/^elemental (?:da agua|do ar|do fogo|da terra).*\b(forte|medio)\b/u)?.[1];
  const category=fx?fold(extra[0]||grade||'medio'):grade;
  const count=Number(rawCount),max=category==='forte'?(fx?.strong??5):(fx?.limit??10);
  if(fx&&(extra.length>1||!['forte','medio'].includes(category)||!Number.isSafeInteger(count)||count<1||count>81))
    throw Error('Indique a ficha, a quantidade de 1 a 81 e, se desejar, forte ou médio.');
  if(!fx&&(!grade||extra.length||!Number.isSafeInteger(count)||count<1||count>max))
    throw Error('Escolha um elemental forte ou médio e indique a quantidade desejada.');
  const actor=item.actor,day=Math.floor((calendarNow(game)??game.time.worldTime)/86400);
  const previous=actor.getFlag(MODULE_ID,elementKey),used=previous?.day===day?previous.count:0;
  const taken=previous?.day===day?(previous.byGrade?.[category]??(previous.grade===category?used:0)):0;
  if(fx?.limited&&taken+count>max)throw Error('A cota diária configurada no FX acabou.');
  if(!fx&&used&&(previous.grade!==grade||used+count>max))throw Error('A cota diária para elementais excedeu o limite ou já usa outra categoria.');
  const combat=game.combats.find(row=>row.started&&row.scene?.id===scene.id);
  const points=placement(scene,request.origin,model,count),created=[];
  try{
    for(const [index,origin] of points.entries()){
      const {actor:summon}=await beginSummon(item,{...c,duration:1,unit:'rounds',permanentSummon:true,summonEndsOnDeath:fx?.death!==false},
        {sourceId:source.id,sceneId:scene.id,origin},message,sender,
        {generatedForm:model,generatedKind:'golden-dragon-elemental',entryId:String(index)});
      created.push(summon);
      await summon.setFlag(MODULE_ID,elementKey,{source:actor.uuid,combat:fx?.combat===false?null:combat?.id??null});
    }
    await actor.setFlag(MODULE_ID,elementKey,fx?{day,grade:category,count:used+count,
      byGrade:{medio:0,forte:0,...(previous?.day===day?previous.byGrade:{}),[category]:taken+count}}:{day,grade,count:used+count});
  }catch(error){
    for(const summon of created)await dismissSummon(summon,'evocação interrompida',message.whisper);
    throw error;
  }
  return count+' criaturas invocadas.'+(fx?.limited===false?'':' Saldo diário: '+(max-taken-count)+'.');
}
export function registerGoldenElementals(enqueue,isGM){
  Hooks.on('deleteCombat',combat=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const actor of game.actors){
        if(summonState(actor)&&actor.getFlag(MODULE_ID,elementKey)?.combat===combat.id)
          await dismissSummon(actor,'fim do combate');
      }
    });
  });
}
export async function useGoldenControl({item,c,source,scene,sender,record,message,request}){
  if(!sender.isGM)throw Error('A mestragem configura os poderes do Dragão Imperial Dourado.');
  const state=goldenSelection(item.actor),action=c.goldenControl;
  let note;
  if(action==='defense'){
    if(!c.goldFx)checkGoldenPower(item,{goldenPower:8});
    await item.actor.setFlag(MODULE_ID,selection,{powers:[],skills:[],...state,manualWard:!!c.goldFx,reserveDefense:!state?.reserveDefense});
    note=state?.reserveDefense?'Defesa Mágica automática desativada.':'Defesa Mágica ativa: gasta '+(c.goldFx?.karma??20)+' de Karma ao falhar na RM, se houver saldo.';
  }else if(action==='elemental'){
    note=await summonGoldenElementals({item,c,source,scene,sender,record,message,request});
  }else if(action==='shape'){
    if(!c.goldFx)checkGoldenPower(item,{goldenPower:12});
    const use=powerUse(item,c.goldFx?c:{powerLimit:'day',powerUses:20,powerKey:'golden-dragon-shape'},scene);
    const model=await chooseForm(formInput(record?.subject,c.goldFx),sender),prior=source.getFlag(MODULE_ID,formKey)??{
      texture:foundry.utils.deepClone(source._source.texture),width:source.width,height:source.height
    };
    if(model.uuid===item.actor.uuid)throw Error('Escolha a ficha de outra criatura.');
    const token=model.prototypeToken;
    await source.update({[root+formKey]:prior,texture:foundry.utils.deepClone(token._source.texture),width:token.width,height:token.height});
    await use?.();
    note='Forma assumida: '+model.name+'.';
  }else if(action==='revert'){
    const prior=source.getFlag(MODULE_ID,formKey);
    if(!prior)throw Error('O dragão já está na forma original.');
    await source.update({...prior,[root+'-='+formKey]:null});
    note='Forma original restaurada.';
  }else throw Error('Comando de poder desconhecido.');
  await message.update({[status]:'done',content:'<p>'+esc(note)+'</p>'});
}
