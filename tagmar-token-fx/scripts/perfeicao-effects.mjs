import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {grantTemporaryAbsorption} from './armor-repair.mjs';
import {enchantEligible} from './armas-encantadas-effects.mjs';

const key='perfectedItem';
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const norm=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const status='flags.'+MODULE_ID+'.castRequest.status';
const week=7*86400;
const escape=value=>foundry.utils.escapeHTML(String(value));
const time=state=>state.clock==='world'?game.time.worldTime:calendarNow(game);

function active(item){
  const state=item.getFlag(MODULE_ID,key);
  if(!state||!item.actor||state.exclusive&&state.creator!==item.actor.uuid)return null;
  const now=time(state);
  return Number.isFinite(now)&&now>=state.readyAt&&now<state.endsAt?state:null;
}
export function perfectionAugment(item){
  const state=active(item);
  return state&&!state.armor?{effect:null,rule:{column:state.bonus}}:null;
}
export function canUsePerfectedItem(item){
  const state=item.getFlag(MODULE_ID,key);
  return !state?.exclusive||!item.actor||state.creator===item.actor.uuid||time(state)<state.readyAt||time(state)>=state.endsAt;
}

function selectEquipment(actor,name){
  const options=actor.items.filter(item=>norm(item.name)===norm(name)&&(enchantEligible(item)||item.type==='Defesa'));
  if(options.length!==1)throw Error('Informe o nome exato e único de uma arma ou equipamento de defesa na sua ficha.');
  if(options[0].getFlag(MODULE_ID,key))throw Error('Esse item já foi alvo de Perfeição.');
  return options[0];
}

export async function resolvePerfection({item,c,record,message,karma,pay}){
  const actor=item.actor,gear=selectEquipment(actor,record?.subject),rule=c.perfection;
  const god=actor.system.deus?.value??actor.system.deus?.nome??actor.system.deus;
  if(typeof god==='string'&&god.trim()&&norm(god)!=='parom')throw Error('Perfeição é um milagre de Parom.');
  if(!karma)throw Error('Informe o Karma da evocação.');
  const armor=gear.type==='Defesa',base=Math.max(0,Number(gear.system.bonus_magico)||0);
  const absBonus=Math.max(0,Number(gear.flags?.tagmarSync?.magicalAbsorption)||0);
  const cal=calendarNow(game),now=cal??game.time.worldTime;
  const state={level:c.reviewedLevel,creator:actor.uuid,readyAt:now+45,endsAt:now+45+week,spell:item.uuid,img:item.img,
    clock:cal===null?'world':'tagmar',armor,exclusive:rule.exclusive,activation:message.id,
    bonus:armor||rule.exclusive?rule.bonus:Math.max(0,Math.min(rule.bonus,8-base)),
    absorption:rule.exclusive?rule.absorption:Math.max(0,Math.min(rule.absorption,20-absBonus))};
  await message.update({[status]:'running'});
  await pay(actor,karma);
  await gear.setFlag(MODULE_ID,key,state);
  await message.update({[status]:'done',content:'<p><strong>'+escape(gear.name)+'</strong> será aperfeiçoado depois de três rodadas e receberá os bônus por uma semana.</p>'});
}

function worldActors(){
  const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const scene of game.scenes)for(const token of scene.tokens)if(!token.actorLink&&token.actor)actors.set(token.actor.uuid,token.actor);
  return actors.values();
}
async function reconcileArmor(actor,applyMarker){
  const enchanted=actor.items.filter(item=>item.type==='Defesa'&&active(item));
  const keep=new Set(enchanted.map(item=>item.id));
  for(const effect of actor.effects){
    const id=timer(effect)?.perfectionArmor;
    if(id&&!keep.has(id))await effect.delete();
  }
  for(const gear of enchanted){
    const state=active(gear);
    if(!state||actor.effects.some(effect=>timer(effect)?.perfectionArmor===gear.id))continue;
    const spell=await fromUuid(state.spell)??{uuid:state.spell,name:'Perfeição',img:state.img};
    const bonuses=[{attribute:'DEF',value:state.bonus},{attribute:'ABS',value:state.absorption}];
    const token=actor.getActiveTokens()[0];
    await applyMarker(actor,spell,{
      effectName:'Perfeição '+state.level+' · '+gear.name,reviewedLevel:state.level,markerKey:'perfeição:'+gear.uuid,
      resourceMode:'bonuses',bonuses,metalDefenseItem:gear.id,perfectionArmor:gear.id,
      effectNote:'Os bônus valem enquanto o equipamento estiver equipado.'
    },token,state.activation,[],{clock:state.clock,endsAt:state.endsAt});
    const effect=actor.effects.find(effect=>timer(effect)?.perfectionArmor===gear.id);
    if(effect&&state.absorption)await grantTemporaryAbsorption(actor,gear,effect,state.absorption);
  }
}

export function registerPerfection(enqueue,primary,applyMarker){
  const isPrimary=()=>primary()?.id===game.user.id;
  const update=()=>{
    if(!isPrimary())return;
    void enqueue(async()=>{
      for(const actor of worldActors()){
        if(actor.items.some(item=>item.type==='Defesa'&&item.getFlag(MODULE_ID,key))||actor.effects.some(effect=>timer(effect)?.perfectionArmor))
          await reconcileArmor(actor,applyMarker);
      }
    });
  };
  Hooks.on('updateWorldTime',update);
  Hooks.on('canvasReady',update);
  const moved=item=>{if(item.getFlag(MODULE_ID,key))update();};
  Hooks.on('createItem',moved);
  Hooks.on('deleteItem',moved);
}
