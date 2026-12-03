import {MODULE_ID} from './core.mjs';

const controls=actor=>actor.effects.filter(effect=>{
  const state=effect.getFlag(MODULE_ID,'spellTimer');
  return !effect.disabled&&!state?.expired&&state?.controlKind==='undead';
});

export function necrocontrolFields(rule,targets,escape){
  if(!rule.necrocontrol)return '';
  return `<fieldset><legend>Origem dos mortos-vivos</legend>${targets.map(token=>
    `<label><input type="checkbox" data-necro-created="${escape(token.id)}"> Criado pelo evocador · ${escape(token.name)}</label>`).join('')}</fieldset>`;
}

export function checkNecrocontrol(item,config,targets,ids,created){
  const {capacity,stage}=config.necrocontrol;
  if(!targets.length||targets.length!==ids.length||targets.length>capacity)
    throw Error(`Marque de um a ${capacity} mortos-vivos com fichas distintas.`);
  if(!Array.isArray(created)||new Set(created).size!==created.length||created.some(id=>!ids.includes(id)))
    throw Error('Confira a origem dos mortos-vivos marcados.');
  for(const token of targets){
    const {actor}=token;
    const category=actor.flags?.tagmarSync?.categoryCode;
    const current=Number(actor.system.estagio);
    if(actor.type!=='NPC'||category&&category!=='MV'||!Number.isInteger(current)||current<0||current>stage)
      throw Error(`Necrocontrole exige mortos-vivos de Estágio até ${stage}. Confira ${token.name}.`);
    if(controls(actor).length)throw Error(`${token.name} já está sob controle.`);
    if(!created.includes(token.id)&&!Number.isFinite(Number(actor.system.rm)))throw Error(`Confira a RM de ${token.name}.`);
  }
  const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const scene of game.scenes)for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
  const active=[...actors.values()].filter(actor=>controls(actor).some(effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer');
    return state.necrocontrol===true&&state.controller===item.actor.uuid;
  })).length;
  if(active+targets.length>capacity)throw Error(`Este efeito permite até ${capacity} mortos-vivos sob Necrocontrole.`);
  return new Set(created);
}
