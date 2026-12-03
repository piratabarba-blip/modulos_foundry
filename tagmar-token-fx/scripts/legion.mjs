export function legionFields(config,targets,escape){
  if(!config?.chain)return '';
  return `<fieldset><legend>Alvos iniciais e reservas</legend><p>Marque até ${config.initial} alvos iniciais. Os demais entram na ordem desta lista, um por acerto elegível.</p>${targets.map(token=>
    `<label><input type="checkbox" data-legion-initial="${escape(token.id)}"> Inicial · ${escape(token.name)}</label>`).join('')}</fieldset>`;
}

export function initialLegionTargets(config,targets,initial){
  if(!config.chain){
    if(targets.length<1||targets.length>config.initial)throw Error(`Marque de um a ${config.initial} alvos distintos.`);
    return targets;
  }
  if(!Array.isArray(initial)||!initial.length||initial.length>config.initial||new Set(initial).size!==initial.length||initial.some(id=>!targets.includes(id)))
    throw Error(`Escolha de um a ${config.initial} alvos iniciais entre os marcados.`);
  return initial;
}

export function qualifiesForLegionChain({percent,bodyBefore,bodyAfter,heroBefore,heroAfter}){
  return bodyAfter<bodyBefore||percent>=100&&heroAfter<heroBefore;
}
