import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const prefix='flags.'+MODULE_ID+'.spellTimer';
const rangedGroups=new Set(['CLD','PmA','PpA','PpB']);
const physicalSpells=new Set(['dardos de gelo','bola de fogo']);
const nonphysicalSpells=new Set(['amizade','medo','covardia','contatos mentais']);
const ownedChanges=new Set(['system.tagmarFxCombatAdjustment','system.d_ativa.valor']);
const switching=new Set();

function waterState(effect){
  if(!effect||effect.disabled||effect.isSuppressed)return null;
  const timer=effect.getFlag(MODULE_ID,'spellTimer');
  if(!timer?.hydrotolerance||timer.expired)return null;
  const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
  if(timer.hydrotolerance.edited&&timer.condition&&timer.endsAt==null)return timer.hydrotolerance;
  return Number.isFinite(now)&&now<timer.endsAt?timer.hydrotolerance:null;
}

export async function toggleSubmersion(effect){
  const old=waterState(effect);
  if(!old||!effect.parent.isOwner||switching.has(effect.uuid))return;
  switching.add(effect.uuid);
  try{
    const next={...old,submerged:!old.submerged};
    const changes=effect.changes.filter(change=>!ownedChanges.has(change.key));
    if(next.submerged&&(next.penalty||next.noAgility)){
      const agility=Number(effect.parent.system.atributos?.AGI)||0;
      if(next.penalty)changes.push({key:'system.tagmarFxCombatAdjustment',mode:2,value:String(-next.penalty),priority:20});
      if(agility&&next.noAgility!==false)changes.push({key:'system.d_ativa.valor',mode:2,value:String(-agility),priority:20});
    }
    await effect.update({[prefix+'.hydrotolerance']:next,changes});
  }finally{switching.delete(effect.uuid);}
}

function submersion(actor){
  return Array.from(actor?.effects??[]).map(waterState).filter(state=>state?.submerged).sort((a,b)=>b.level-a.level)[0];
}

// A regra não define um campo universal de manifestação para todas as magias.
function manifestation(item){
  const key=String(item.name??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');
  if(physicalSpells.has(key))return true;
  if(nonphysicalSpells.has(key))return false;
  return null;
}

export function checkSubmergedUse(item,{declared,authoritative=false}={}){
  const state=submersion(item.actor);
  if(!state||state.edited||state.level===10)return false;
  const group=item.system.tipo??'';
  const magic=item.type==='Magia'||item.type==='Combate'&&['','MAG'].includes(group);
  if(item.type==='Combate'&&rangedGroups.has(group)&&state.level>=6)
    throw Error('Hidrotolerância '+state.level+' impede armas de longo alcance enquanto submerso.');
  if(!magic||state.level<6)return false;
  if(state.level===6)throw Error('Hidrotolerância 6 impede evocar magias ou milagres enquanto submerso.');
  const physical=manifestation(item);
  if(physical===true||declared===true)throw Error('Hidrotolerância 8 impede magias com manifestação física enquanto submerso.');
  if(physical===false)return false;
  if(authoritative&&declared!==false)throw Error('Confirme se a magia tem manifestação física.');
  return true;
}

export async function chooseAquaticManifestation(){
  return foundry.applications.api.DialogV2.wait({
    window:{title:'Hidrotolerância'},
    content:'<p>A magia tem manifestação física na água?</p>',
    buttons:[
      {action:'physical',label:'Tem manifestação',callback:()=>true},
      {action:'nonphysical',label:'Sem manifestação',callback:()=>false},
      {action:'cancel',label:'Cancelar',callback:()=>null}
    ],
    rejectClose:false
  });
}
