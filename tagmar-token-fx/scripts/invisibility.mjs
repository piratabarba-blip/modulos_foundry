// A condição pertence ao ActiveEffect da magia. O Foundry combina condições de
// efeitos independentes e retira somente esta fonte ao desativá-la ou apagá-la.
// Nunca alterar hidden, alpha, permissões ou a condição manual do personagem.

// No Foundry v14 o pré-cadastro sem ID fica entre os dependentes do ator.
// Bar Brawl pode materializar esse rascunho sem malha ao descontar Karma.
// Desvincule apenas o rascunho local após a criação do token correspondente.
export function registerVeilPreviews(){
  if(!game.modules.get('barbrawl')?.active)return;
  const pending=new WeakSet();
  Hooks.on('preCreateToken',doc=>{
    if(!doc.id&&doc.parent&&doc.actorLink)pending.add(doc);
  });
  Hooks.on('createToken',(doc,options,userId)=>{
    if(userId!==game.user.id||!doc.id||!doc.actorLink||!doc.parent)return;
    const actor=doc.baseActor;
    if(!actor?._unregisterDependentToken||!actor.getDependentTokens)return;
    for(const other of actor.getDependentTokens({scenes:doc.parent,linked:true})){
      if(!pending.has(other)||other.id||other.x!==doc.x||other.y!==doc.y||
         other.parent!==doc.parent||other.rendered&&(!other.object?.isPreview||other.object?.mesh||other.object?.parent))continue;
      pending.delete(other);
      actor._unregisterDependentToken(other);
      break;
    }
  });
}

export const invisibleStatus = () => globalThis.CONFIG?.specialStatusEffects?.INVISIBLE ?? 'invisible';

export function spellStatuses(config, active = true) {
  return config.invisible === true && active ? [invisibleStatus()] : [];
}

export function invisibilityChange(effect, active) {
  if (effect.getFlag('tagmar-token-fx', 'spellTimer')?.invisible !== true) return {};
  const status = invisibleStatus();
  const statuses = new Set(effect.statuses ?? []);
  if (active) statuses.add(status);
  else statuses.delete(status);
  return {statuses: [...statuses]};
}
