const religion=actor=>String(actor?.system.deus?.value??actor?.system.deus??'').trim().toLocaleLowerCase('pt-BR');

export function assemblyFields(rule,targets,escape){
  if(!rule.assembly)return '';
  return '<fieldset><legend>Fiéis que tentam resistir</legend>'+targets.map(token=>
    '<label><input type="checkbox" data-assembly-resist="'+escape(token.id)+'"> '+escape(token.name)+'</label>'
  ).join('')+'</fieldset>';
}

export function assemblyTargets(c,caster,targets,resisting){
  const faith=religion(caster);
  if(!faith)throw Error('Informe a divindade do evocador na ficha.');
  if(!Array.isArray(resisting??[])||resisting?.some(id=>!targets.some(token=>token.id===id)))
    throw Error('Marque a resistência apenas para os participantes da Convocação.');
  for(const token of targets){
    if(!['Personagem','NPC'].includes(token.actor.type))throw Error('Marque apenas personagens ou PNJs para Convocação.');
    const allegiance=religion(token.actor);
    if(allegiance&&allegiance!==faith)throw Error(token.name+' segue outra divindade.');
  }
  if(!targets.length)throw Error('Marque os fiéis elegíveis para Convocação.');
  if(!c.assembly.limit)return targets;
  const hasEH=token=>Number((token.actor.type==='NPC'?token.actor.system.eh_npc:token.actor.system.eh)?.max)>0;
  return [...targets].sort((a,b)=>Number(hasEH(a))-Number(hasEH(b))).slice(0,c.assembly.limit);
}
