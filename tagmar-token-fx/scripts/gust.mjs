export function gustOutcome(token, limits) {
  if(limits.mode==='throw')return {distance:limits.far,rounds:limits.long,carried:true,impact:limits.impact};
  if(limits.mode==='fall')return {distance:limits.near,rounds:limits.short,carried:false};
  const value = String(token.actor.system.peso ?? '').trim().replace(/\s*kg$/i, '').replace(',', '.');
  const weight = Number(value);
  if (!Number.isFinite(weight) || weight <= 0) return {description: 'Confira o peso na ficha antes de aplicar a rajada'};
  if (weight > limits.knockdown) return {description: 'Peso acima de ' + limits.knockdown + ' kg. A rajada não derruba'};
  if (weight <= limits.carry) return {distance: limits.far??15, rounds: limits.long??2, carried: true,impact:limits.impact??7};
  return {distance: limits.near??3, rounds: limits.short??1, carried: false};
}

export async function resolveGust(token, outcome, direction, scene) {
  const radians = direction * Math.PI / 180;
  const distance = outcome.distance * scene.grid.size / scene.grid.distance;
  const dx = distance * Math.cos(radians);
  const dy = distance * Math.sin(radians);
  const origin = token.document.getMovementOrigin(token.document._source);
  const destination = {x: origin.x + dx, y: origin.y + dy, elevation: origin.elevation};
  const bounds = scene.dimensions.sceneRect;
  const x = Math.round(token.document.x + dx);
  const y = Math.round(token.document.y + dy);
  const label = outcome.carried ? 'Arremesso de '+outcome.distance+' m' : 'Queda com recuo de '+outcome.distance+' m';
  if (token.checkCollision(destination, {origin, type: 'move', mode: 'any'})) {
    return label + (outcome.carried
      ? '. Há obstáculo na trajetória. A mesa posiciona o alvo e resolve o impacto como queda de '+(outcome.impact??7)+' m'
      : '. Há obstáculo na trajetória. A mesa posiciona o alvo no recuo');
  }
  if (x < bounds.x || y < bounds.y || x + token.w > bounds.right || y + token.h > bounds.bottom)
    return label + '. O destino sai do mapa. A mesa posiciona o alvo';
  await token.document.update({x, y}, {animate: false});
  return label + (outcome.carried ? '' : ' sem dano');
}

export async function confirmGustTargets(tokens, limits) {
  const escape = value => foundry.utils.escapeHTML(String(value));
  const entries = tokens.map(token => {
    const outcome = gustOutcome(token, limits);
    const weight = token.actor.system.peso;
    const reason = outcome.rounds ? (limits.mode&&limits.mode!=='weight'?'':weight+' kg · ')+(outcome.carried?'Arremesso':'Queda')+' · '+outcome.distance+' m' : outcome.description;
    return '<label><input type="checkbox" name="gustTarget" value="'+escape(token.id)+'" '+
      (outcome.rounds ? 'checked' : 'disabled')+'> '+escape(token.name)+' · '+escape(reason)+'</label>';
  });
  return foundry.applications.api.DialogV2.wait({
    window:{title:'Aeroataque · alvos na faixa'},
    content:'<p>Mantenha marcados os alvos contra os quais o ataque físico atingiu '+escape(limits.hit??50)+'% ou mais. Desmarque quem conseguiu se segurar (Força '+escape(limits.hold)+').</p>'+
      (entries.length ? '<fieldset>'+entries.join('')+'</fieldset>' : '<p>Nenhuma criatura na faixa.</p>'),
    buttons:[{action:'gust',label:'Aplicar rajada',callback:(_event,button)=>{
      const ids=new Set([...button.form.querySelectorAll('input[name="gustTarget"]:checked:not(:disabled)')].map(input=>input.value));
      return tokens.filter(token=>ids.has(token.id));
    }},{action:'cancel',label:'Cancelar',callback:()=>null}],rejectClose:false,close:()=>null
  }).then(result => Array.isArray(result) ? result : null);
}
