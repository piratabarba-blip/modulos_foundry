
export function assemblyFields(rule,targets,escape){
  if(!rule.assembly)return '';
  return '<fieldset><legend>Participantes que tentam resistir</legend>'+targets.map(token=>
    '<label><input type="checkbox" data-assembly-resist="'+escape(token.id)+'"> '+escape(token.name)+'</label>'
  ).join('')+'</fieldset>';
}

export function assemblyTargets(c,caster,targets,resisting){
  if(!Array.isArray(resisting??[])||resisting?.some(id=>!targets.some(token=>token.id===id)))
    throw Error('Marque a resistência apenas para os participantes da Convocação.');
  if(targets.some(token=>!token.actor))throw Error('Marque participantes com ficha.');
  if(!targets.length)throw Error('Marque os participantes para Convocação.');
  if(!c.assembly.limit)return targets;
  if(c.assembly.prioritize===false)return targets.slice(0,c.assembly.limit);
  const hasEH=token=>Number((token.actor.type==='NPC'?token.actor.system.eh_npc:token.actor.system.eh)?.max)>0;
  return [...targets].sort((a,b)=>Number(hasEH(a))-Number(hasEH(b))).slice(0,c.assembly.limit);
}
