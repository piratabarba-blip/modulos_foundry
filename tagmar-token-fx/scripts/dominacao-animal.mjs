import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const escape=value=>foundry.utils.escapeHTML(String(value));

function active(effect){
  const state=timer(effect);
  if(effect.disabled||state?.expired||!state?.animalDomination)return false;
  const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  return now===null||now<state.endsAt;
}

export function verifyDominationTargets(targets,profile,sender){
  if(targets.length<1||targets.length>profile.count)
    throw Error('Marque de 1 a '+profile.count+' animais elegíveis.');
  for(const {actor} of targets){
    const {categoryCode:category}=actor.flags?.tagmarSync??{};
    const stage=Number(actor.system.estagio);
    if(actor.type!=='NPC'||!Number.isSafeInteger(stage)||stage<0||stage>profile.stage||
      actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||actor.system.ef_npc?.value<0)
      throw Error(actor.name+' precisa ser uma criatura viva de Estágio até '+profile.stage+'.');
    if(!category&&sender.isGM)continue;
    if(!profile.categories.includes(category))
      throw Error(actor.name+' não pertence a uma categoria permitida para este efeito.');
  }
}

export function dominationSkillNote(item){
  if(item.type!=='Habilidade'||item.name.normalize('NFC').toLocaleLowerCase('pt-BR')!=='lidar com animais')return '';
  const advised=[...game.user.targets].filter(token=>token.actor?.effects.some(effect=>
    active(effect)&&timer(effect).animalDomination.owner===item.actor?.uuid));
  if(!advised.length)return '';
  return '<p><strong>Dominação Animal</strong> · reduza a dificuldade em um nível para '+advised.map(t=>escape(t.name)).join(', ')+'.</p>';
}

function allActors(){
  const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const scene of game.scenes)for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
  return [...actors.values()];
}

export async function breakDomination(actor,whisper=[]){
  const casts=new Set(actor?.effects.filter(active).map(effect=>timer(effect).animalDomination.castId)??[]);
  if(!casts.size)return;
  for(const member of allActors()){
    const ids=member.effects.filter(effect=>active(effect)&&casts.has(timer(effect).animalDomination.castId)).map(effect=>effect.id);
    if(ids.length)await member.deleteEmbeddedDocuments('ActiveEffect',ids);
  }
  await ChatMessage.create({whisper,content:'<p>O ataque rompeu Dominação Animal. A mesa decide se Nil impõe um castigo.</p>'});
}

export function registerDomination(enqueue,primary){
  const currentGM=()=>primary()?.id===game.user.id;
  Hooks.on('tagmar_attackResolved',(item,{sceneId,targetId},user)=>{
    if(user?.id!==game.user.id||!item.isOwner||item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return;
    const token=game.scenes.get(sceneId)?.tokens.get(targetId);
    if(!token?.actor?.effects.some(active))return;
    if(currentGM()){
      const recipients=token.hidden?game.users.filter(u=>u.isGM).map(u=>u.id):[];
      void enqueue(()=>breakDomination(token.actor,recipients));
    }else if(primary()){
      void ChatMessage.create({whisper:[primary().id],content:'<p>Verificando ataque contra animal dominado.</p>',
        flags:{[MODULE_ID]:{animalDominationAttack:{sceneId,targetId,itemUuid:item.uuid}}}});
    }
  });
  Hooks.on('createChatMessage',message=>{
    const entry=message.getFlag(MODULE_ID,'animalDominationAttack');
    if(!entry||!currentGM())return;
    void enqueue(async()=>{
      const token=game.scenes.get(entry.sceneId)?.tokens.get(entry.targetId);
      const item=await fromUuid(entry.itemUuid);
      const user=message.author??message.user;
      if(!user||item?.type!=='Combate'||item.actor?.uuid===token?.actor?.uuid||
        !item.actor?.testUserPermission(user,'OWNER')||
        item.flags?.tagmarSync?.healTarget||item.flags?.tagmarSync?.healingMode)return;
      if(!game.scenes.get(entry.sceneId)?.tokens.some(source=>source.actor?.uuid===item.actor.uuid))return;
      const recipients=token?.hidden?game.users.filter(u=>u.isGM).map(u=>u.id):[];
      await breakDomination(token?.actor,recipients);
    });
  });
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const root=html instanceof HTMLElement?html:html?.[0];
    for(const button of root?.querySelectorAll('[data-break-animal-domination]')??[]){
      if(!currentGM()){button.remove();continue;}
      button.addEventListener('click',()=>{
        button.disabled=true;
        void enqueue(async()=>{
          const request=message.getFlag(MODULE_ID,'castRequest');
          const token=await fromUuid(button.dataset.breakAnimalDomination);
          if(request?.status!=='done'||!token?.actor?.effects.some(effect=>
            active(effect)&&timer(effect).animalDomination.castId===message.id))return;
          await breakDomination(token.actor,message.whisper);
        });
      });
    }
  });
}
