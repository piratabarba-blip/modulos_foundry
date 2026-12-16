import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {syncTemporaryEH} from './temporary-eh.mjs';

export function animalArmor(config,actor,caster){
  const {absorption,defense,category,value}=config.animalArmor;
  const full=actor.uuid===caster.uuid;
  const armor=actor.items.some(item=>item.type==='Defesa'&&(actor.type==='NPC'||item.system.equipado)&&
    (Number(item.system.absorcao)>0||item.system.defesa_base?.tipo));
  const bonuses=[];
  if(config.animalArmor.edited){
    const a=full?config.animalArmor:config.animalArmor.other;
    if(armor&&a.defense)bonuses.push({attribute:'DEF',value:a.defense});
    const natural=!armor&&a.category!=='none'?{category:a.category,value:a.value}:null;
    const description=armor?'Defesa +'+a.defense:natural?'Defesa natural '+a.category+a.value:'Defesa natural a critério da mesa';
    return {...config,bonuses,naturalArmorDefense:natural,
      protectionPool:a.absorption?{kind:'typed-armor',filter:config.animalArmor.filter,max:a.absorption}:null,
      effectNote:(full?'Totem principal':'Totem secundário')+' · '+description+' · absorção '+a.absorption+'. '+config.effectNote};
  }
  const protectionPool={kind:'typed-armor',filter:'physicalArmor',max:full?absorption:absorption/2};
  if(armor&&defense)bonuses.push({attribute:'DEF',value:full?defense:defense/2});
  return {...config,bonuses,protectionPool,
    naturalArmorDefense:!armor&&full?{category,value}:null,
    effectNote:config.effectNote+(full?' Totem principal.':armor?' Totem secundário: recebe metade dos bônus.':
      ' Totem secundário: metade da absorção. A mesa resolve a categoria da defesa natural.')};
}

export function elasticTouchRange(item,range){
  if(range!==1)return range;
  const description=String(item.system.efeito??'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ');
  if(!/^\s*Alcance\s*:\s*(?:Pessoal\s+ou\s+)?Toque\b/i.test(description))return range;
  return range+Array.from(item.actor?.effects??[]).reduce((max,effect)=>{
    const timer=effect.getFlag(MODULE_ID,'spellTimer');
    if(!timer?.elasticTouch||effect.disabled||effect.isSuppressed||timer.expired)return max;
    const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
    return Number.isFinite(now)&&now<timer.endsAt?Math.max(max,timer.elasticTouch):max;
  },0);
}

const switching=new Set();
export async function toggleWildMovement(effect){
  const timer=effect?.getFlag(MODULE_ID,'spellTimer');
  if(!timer?.wildMovement||effect.disabled||timer.expired||!effect.parent?.isOwner||switching.has(effect.uuid))return;
  const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
  if(!Number.isFinite(now)||now>=timer.endsAt)return;
  switching.add(effect.uuid);
  try{
    const mode=timer.wildMovement.mode==='walk'?'run':'walk';
    const value=mode==='run'?(timer.wildMovement.run??timer.wildMovement.walk*2):timer.wildMovement.walk;
    const prefix='flags.'+MODULE_ID+'.spellTimer';
    const bonuses=timer.bonuses.filter(entry=>entry.attribute!=='VB');
    await effect.update({[prefix+'.wildMovement.mode']:mode,[prefix+'.bonuses']:[...bonuses,{attribute:'VB',value}]});
    await syncTemporaryEH(effect.parent);
  }finally{switching.delete(effect.uuid);}
}
