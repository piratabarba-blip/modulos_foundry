import {fxEnabled} from './fx-enabled.mjs';
const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();

export function isStygianTouch(item){
  const sync=item.actor?.flags?.tagmarSync;
  return item.type==='Combate'&&normalize(item.name)==='toque'&&sync?.categoryCode==='MV'&&
    /^mv:cavaleiro estigeo\b/.test(normalize(sync.syncKey));
}

const energyPath=(actor,key)=>key+(actor.type==='NPC'?'_npc':'');

export async function drainStygianEnergy(caster,target,spec={}){
  if(caster.uuid===target.uuid)throw Error('Marque a vítima do toque.');
  const draw={},gain={},previous={};
  const losses=[];
  for(const [type,amount] of [['ef',spec.ef??2],['eh',spec.eh??1]]){
    const sourceKey=energyPath(caster,type),targetKey=energyPath(target,type);
    const source=caster.system[sourceKey],victim=target.system[targetKey];
    if(![source?.value,source?.max,victim?.value].every(Number.isFinite))throw Error('Confira a EF e a EH nas duas fichas.');
    const drained=type==='ef'?amount:Math.min(amount,Math.max(0,victim.value));
    previous['system.'+targetKey+'.value']=victim.value;
    draw['system.'+targetKey+'.value']=victim.value-drained;
    gain['system.'+sourceKey+'.value']=Math.max(source.value,Math.min(source.max,source.value+drained));
    losses.push(drained+' '+type.toUpperCase());
  }
  await target.update(draw);
  try{await caster.update(gain);}
  catch(error){await target.update(previous);throw error;}
  return 'Dreno vital de '+losses.join(' e ')+'.';
}

export function validateStygianTarget(source,targets,scene){
  const scale=scene.grid.size/scene.grid.distance;
  const [target]=targets;
  if(targets.length!==1||target.actor.uuid===source.actor.uuid||!Number.isFinite(scale)||scale<=0||
    Math.hypot(source.center.x-target.center.x,source.center.y-target.center.y)>2*scale+0.001)
    throw Error('Marque um alvo ao alcance do toque.');
}

export function stygianFever(){
  return {reviewedLevel:7,effectName:'Toque Pirético · Febre',markerKey:'disease-7',disease:7,duration:7,unit:'days',
    combatModifier:-7,skillModifier:-7,effectNote:'Febre por 7 dias. Ajuste de −7 em combates, habilidades e feitiços. A mesa aplica o ajuste nas rolagens de feitiços.'};
}

export async function resolveStygianHit(item,token,message,applyMarker,reviewedRule){
  const target=token.actor;
  const result=await target._rollResistencia(7+(Number(item.actor.system.atributos?.AUR)||0),'Magía',{whisper:message.whisper});
  if(typeof result?.success!=='boolean')throw Error('Confira a RM do alvo antes de aplicar a febre.');
  const power=item.actor.items.find(i=>i.type==='Magia'&&normalize(i.name)==='dreno de energia vital');
  const spec=power?.getFlag('tagmar-token-fx','damageCatalogueEdits')&&fxEnabled()?reviewedRule?.(power,1)?.stygianDrain:undefined;
  const drained=await drainStygianEnergy(item.actor,target,spec);
  if(!result.success){
    const fever=item.actor.items.find(i=>i.type==='Magia'&&normalize(i.name)==='toque piretico');
    const edited=fever?.getFlag('tagmar-token-fx','enchantmentLevels');
    const rule=fxEnabled()&&edited?.some(t=>t.level===7)
      ?reviewedRule?.(fever,7):null;
    await applyMarker(target,fever??item,rule??stygianFever(),token,message.id,message.whisper);
  }
  return drained+(result.success?' A RM evitou a febre.':' Febre registrada por sete dias.');
}
