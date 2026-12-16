import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {center} from './resistance-areas.mjs';
import {validLivingTarget} from './attack-aftermath.mjs';
import {spellWard} from './protecao.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const live=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const clock=state=>state.clock==='world'?game.time.worldTime:calendarNow(game);
const root='flags.'+MODULE_ID+'.spellTimer';
const status='flags.'+MODULE_ID+'.castRequest.status';
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const animal=actor=>actor.flags?.tagmarSync?.categoryCode==='AN'||/animal|fera/u.test(fold(actor.system.categoria));
const hasSmell=(actor,editable)=>!!actor&&(editable||validLivingTarget(actor))&&!actor.statuses.has('anosmia')&&!actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead');

function reach(source,target,meters){
  const a=center(source),b=center(target),scale=source?.parent?.grid?.size/source?.parent?.grid?.distance;
  return a&&b&&scale>0&&Math.hypot(a.x-b.x,a.y-b.y)<=meters*scale+0.001;
}
export function odorFor(item){
  return item.actor?.effects.find(effect=>{
    const state=timer(effect);
    return state?.odorField&&state.source===item.uuid&&live(effect)&&clock(state)<state.endsAt;
  });
}
export function odorSurprise(actor){return !!actor?.effects?.some(effect=>live(effect)&&timer(effect)?.odorTrance&&timer(effect).odorSurprise!==false);}

function sceneActors(scene){
  return [...new Map((scene?.tokens??[]).map(token=>[token.actor?.uuid,token.actor])).values()].filter(Boolean);
}
async function clearOdor(field){
  const scene=game.scenes.get(field.sceneId);
  for(const actor of sceneActors(scene)){
    const ids=actor.effects.filter(effect=>timer(effect)?.odorTrance===field.id).map(effect=>effect.id);
    if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
  }
}

async function refreshOdor(effect,applyMarker){
  const state=timer(effect),field=state.odorField,scene=game.scenes.get(field.sceneId);
  const source=scene?.tokens.get(field.sourceId);
  if(!live(effect)||!field.active||clock(state)>=state.endsAt||!source){await clearOdor(field);return;}
  const item=await fromUuid(state.source);
  if(!item){await clearOdor(field);return;}
  for(const {id,meters} of field.targets){
    const token=scene.tokens.get(id),target=token?.actor;
    if(!target)continue;
    const existing=target.effects.find(mark=>timer(mark)?.odorTrance===field.id&&live(mark));
    const valid=hasSmell(target,field.editable)&&(meters===null||reach(source,token,meters));
    if(!valid){if(existing)await existing.delete();continue;}
    if(existing)continue;
    await applyMarker(target,item,{
      effectName:item.name+' '+field.level+' · transe',reviewedLevel:field.level,markerKey:'odor:'+field.id,
      odorTrance:field.id,odorTranceToken:token.id,odorSurprise:field.surprise,effectNote:field.surprise===false?'O alvo se dirige à origem do cheiro.':'O alvo se dirige à origem do cheiro e sofre surpresa parcial se for atacado.'
    },token.object??token,field.id,field.whisper,{clock:state.clock,endsAt:state.endsAt});
  }
}

export async function resolveOdor({item,c,request,source,scene,sender,message,karma,pay,applyMarker}){
  if(!karma)throw Error('Informe o Karma da evocação.');
  if(odorFor(item))throw Error('Use o controle de odor para desligar ou encerrar o encanto ativo.');
  const rule=c.odor,rows=request.odorTargets;
  if(!Array.isArray(rows)||new Set(rows).size!==rows.length)throw Error('Selecione alvos distintos.');
  const targets=rows.map(id=>scene.tokens.get(id));
  if(targets.some(t=>!t?.actor||!hasSmell(t.actor,rule.editable)||t.actor.uuid===item.actor.uuid||t.hidden&&!sender.isGM)||
     new Set(targets.map(t=>t.actor.uuid)).size!==targets.length)throw Error('Confira os alvos que podem perceber o cheiro.');
  const animals=targets.filter(t=>animal(t.actor)),people=targets.filter(t=>!animal(t.actor));
  if(rule.editable?rule.limit&&targets.length>rule.limit:animals.length>rule.animals||people.length&&!rule.people)throw Error('Os alvos excedem o limite do efeito escolhido.');
  const middle=fold(request.record?.subject);
  if(!rule.editable&&rule.mixed&&middle&&middle!=='nenhum'&&!animals.some(t=>fold(t.name)===middle))throw Error('O animal médio informado precisa estar entre os alvos.');
  const plan=targets.map(token=>({token,meters:rule.editable?rule.meters!==null&&rule.mixedRange&&animal(token.actor)?rule.animalRange:rule.meters:animal(token.actor)?1000:100}));
  if(plan.some(({token,meters})=>meters!==null&&!reach(source,token,meters)))throw Error('Há alvos fora do alcance do cheiro.');
  await message.update({[status]:'running'});
  await pay(item.actor,karma);
  const passing=[];
  for(const {token,meters} of plan){
    if(spellWard(token.actor,item,c))continue;
    const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):[...message.whisper];
    const result=rule.test===false?{success:false}:await spellResistance(token.actor,karma.force,'Magía',{whisper,token:token});
    if(typeof result?.success!=='boolean')throw Error('Confira o resultado da RM.');
    if(!result.success)passing.push({id:token.id,meters});
  }
  const field={id:message.id,sceneId:scene.id,sourceId:source.id,level:c.reviewedLevel,active:true,
    ...(rule.editable?{editable:true,surprise:rule.surprise}:{}),targets:passing,whisper:[...message.whisper],charisma:rule.charisma??0};
  const created=await applyMarker(item.actor,item,{...c,odorField:field,markerKey:'odor:'+item.uuid,
    ...(field.charisma?{influenceSkill:{attribute:'CAR',value:field.charisma}}:{}),
    effectNote:c.effectNote+' Use a própria magia para desligar, reativar ou encerrar o odor.'},source.object,message.id,message.whisper);
  if(created){const effect=odorFor(item);if(effect)await refreshOdor(effect,applyMarker);}
  await message.update({[status]:'done',content:'<p><strong>Odor Irresistível '+c.reviewedLevel+'</strong> · '+passing.length+' alvo(s) em transe.</p>'});
}

export async function chooseOdorControl(effect){
  const on=timer(effect).odorField.active;
  return foundry.applications.api.DialogV2.wait({window:{title:'Odor Irresistível'},rejectClose:false,
    content:'<p>O relógio do efeito continua correndo mesmo com o odor desligado.</p>',buttons:[
      {action:'toggle',label:on?'Desligar o odor':'Reativar o odor',callback:()=>on?'pause':'resume'},
      {action:'stop',label:'Encerrar o encanto',callback:()=>'stop'},
      {action:'cancel',label:'Cancelar',callback:()=>null}
    ]});
}

export async function controlOdor(item,action,message,applyMarker){
  const effect=odorFor(item);
  if(!effect||!['pause','resume','stop'].includes(action))throw Error('A ficha está sem Odor Irresistível ativo.');
  const field=timer(effect).odorField;
  await message.update({[status]:'running'});
  if(action==='stop'){await clearOdor(field);await effect.delete();}
  else{
    const enabled=action==='resume';
    await effect.update({[root+'.odorField.active']:enabled,
      ...(field.charisma?(enabled?{[root+'.influenceSkill']:{attribute:'CAR',value:field.charisma}}:{[root+'.-=influenceSkill']:null}):{})});
    await refreshOdor(effect,applyMarker);
  }
  await message.update({[status]:'done',content:'<p>Odor Irresistível '+(action==='stop'?'encerrado.':action==='resume'?'reativado.':'desligado.')+'</p>'});
}

export function registerOdor(enqueue,primary,applyMarker){
  const activeGM=()=>primary()?.id===game.user.id;
  const clean=effect=>{
    const field=timer(effect)?.odorField;
    if(field&&activeGM())void enqueue(()=>clearOdor(field));
  };
  Hooks.on('deleteActiveEffect',clean);
  Hooks.on('updateActiveEffect',effect=>{if(effect.disabled)clean(effect);});
  Hooks.on('deleteToken',token=>{
    if(!activeGM()||!token.actor)return;
    const affected=token.actor.effects.filter(effect=>{
      const state=timer(effect);
      return state?.odorField?.sourceId===token.id||state?.odorTranceToken===token.id;
    });
    if(affected.length)void enqueue(()=>token.actor.deleteEmbeddedDocuments('ActiveEffect',affected.map(effect=>effect.id)));
  });
  Hooks.on('updateToken',(token,change)=>{
    if(!activeGM()||!Object.hasOwn(change,'x')&&!Object.hasOwn(change,'y'))return;
    for(const actor of sceneActors(token.parent))for(const effect of actor.effects){
      const field=timer(effect)?.odorField;
      if(field?.sceneId===token.parent.id&&(field.sourceId===token.id||field.targets.some(row=>row.id===token.id)))
        void enqueue(()=>refreshOdor(effect,applyMarker));
    }
  });
}
