import {spellResistance} from './spell-resistance.mjs';
import {validLivingTarget} from './attack-aftermath.mjs';
import {spellWard} from './protecao.mjs';
import {syncTemporaryEH} from './temporary-eh.mjs';
import {MODULE_ID} from './core.mjs';
import {fieldDamage,fieldCombat,fieldExposureStamp,pulseElementalAura} from './persistent-fields.mjs';
import {insideArea,acceptsTarget,secondsFor} from './cast-rules.mjs';
import {calendarNow} from './timers.mjs';
import {primaryGM} from './recurring-resistance.mjs';
const docs=c=>Array.from(c?.contents??c??[]);
export const isRecurringArea=c=>c.repeatRM&&c.resolution==='rm'&&!c.transform&&['circle','cone','ray'].includes(c.shape);
const timer=e=>e.getFlag(MODULE_ID,'spellTimer');
const areaList=scene=>scene.getFlag(MODULE_ID,'resistanceAreas')??[];
const nowForArea=area=>area.clock==='world'?game.time.worldTime:calendarNow(game);
export function center(token){
  // No V14, x/y preparados e object.center acompanham a animação do movimento.
  // _source já contém o destino confirmado quando updateToken é disparado.
  const position=token._source??token;
  if(Number.isFinite(position.x)&&Number.isFinite(position.y)){
    const data={x:position.x,y:position.y,width:position.width??token.width,
      height:position.height??token.height,shape:position.shape??token.shape};
    if(typeof token.getCenterPoint==='function')return token.getCenterPoint(data);
    return {x:data.x+data.width*token.parent.grid.size/2,y:data.y+data.height*token.parent.grid.size/2};
  }
  return token.object?.center;
}

export async function saveResistanceArea(scene,item,c,request,message,targets){
  const calendar=calendarNow(game);
  const clock=c.reviewedLevel&&calendar===null?'world':'tagmar';
  const now=nowForArea({clock});
  const areas=areaList(scene).filter(a=>a.itemUuid!==item.uuid&&(nowForArea(a)===null||a.endsAt>nowForArea(a)));
  const replaced=new Set(areaList(scene).filter(a=>a.itemUuid===item.uuid).map(a=>a.id));
  for(const token of docs(scene.tokens))for(const e of docs(token.actor?.effects)){
    if(replaced.has(timer(e)?.recurringRM?.areaId))await e.update({disabled:true,changes:[]});
  }
  areas.push({id:message.id,itemUuid:item.uuid,name:item.name,img:item.img,config:structuredClone(c),
    sourceId:request.sourceId,sourceDisposition:scene.tokens.get(request.sourceId)?.disposition,
    origin:request.origin,direction:request.direction,clock,endsAt:now+secondsFor(c),
    whisper:[...message.whisper],inside:targets.map(t=>t.id)});
  await scene.setFlag(MODULE_ID,'resistanceAreas',areas);
}

// A fila do mestre serializa deslocamentos, entrada inicial e avanço de turno.
// O teste usa o centro do token e a geometria salva, mesmo sem a cena aberta.
export async function reconcileResistanceAreas(scene,applyMarker){
  if(primaryGM()?.id!==game.user.id)return;
  const original=areaList(scene);if(!original.length)return;
  const areas=structuredClone(original);
  for(const area of areas){
    const now=nowForArea(area);
    if(now===null)continue;
    const c=area.config,source={id:area.sourceId,disposition:area.sourceDisposition};
    const scale=scene.grid.size/scene.grid.distance;
    const sourceDoc=c.followDarkField?scene.tokens.get(area.sourceId):null;
    const origin=c.followDarkField?(sourceDoc?center(sourceDoc):null):area.origin;
    if(c.followDarkField&&(!origin||!sourceDoc.actor?.effects.some(e=>!e.disabled&&timer(e)?.darkFieldOrigin===area.id)))area.endsAt=now;
    const eligible=origin?docs(scene.tokens).filter(t=>t.actor&&(c.includeCaster||t.id!==source.id)&&
      (!c.followDarkField||['Personagem','NPC'].includes(t.actor.type)&&(c.auraElemental||!c.livingOnly||validLivingTarget(t.actor)))&&
      acceptsTarget(source,t,c.targetFilter)&&insideArea(center(t),origin,area.direction,c,scale)):[];
    const ids=now<area.endsAt?eligible.map(t=>t.id):[];
    for(const id of area.inside.filter(id=>!ids.includes(id))){
      const actor=scene.tokens.get(id)?.actor??docs(game.actors).find(a=>docs(a.effects).some(e=>timer(e)?.recurringRM?.areaId===area.id&&timer(e)?.recurringRM?.tokenId===id));
      const replacement=eligible.find(t=>ids.includes(t.id)&&t.actor.uuid===actor?.uuid);
      for(const e of docs(actor?.effects).filter(e=>timer(e)?.recurringRM?.areaId===area.id)){
        if(replacement){await e.update({[`flags.${MODULE_ID}.spellTimer.recurringRM.tokenId`]:replacement.id});continue;}
        if(c.followDarkField&&now<area.endsAt){
          await e.update({[`flags.${MODULE_ID}.spellTimer.recurringRM.outside`]:true});continue;
        }
        if(c.persistAfterExit&&now<area.endsAt){
          await e.update({[`flags.${MODULE_ID}.spellTimer.recurringRM.leftArea`]:true});continue;
        }
        await e.update({disabled:true,changes:[],[`flags.${MODULE_ID}.spellTimer.recurringRM.outside`]:true});
        await syncTemporaryEH(actor);
      }
    }
    const worldExposure=c.followDarkField&&!fieldCombat(scene);
    const entrants=eligible.filter(t=>ids.includes(t.id)&&(worldExposure||!area.inside.includes(t.id)));
    // Persistir antes do dado: erro/interrupção não repete dano silenciosamente.
    const changed=ids.length!==area.inside.length||ids.some(id=>!area.inside.includes(id));
    area.inside=ids;
    if(changed)await scene.setFlag(MODULE_ID,'resistanceAreas',areas);
    const seen=new Set();
    for(const token of entrants){
      if(seen.has(token.actor.uuid))continue;seen.add(token.actor.uuid);
      const actor=token.actor;
      if(spellWard(actor,{type:'Magia',name:area.name},c))continue;
      if(c.followDarkField){
        const existing=actor.effects.find(e=>!e.disabled&&timer(e)?.recurringRM?.areaId===area.id);
        const rule=existing&&timer(existing).recurringRM;
        if(rule?.exposure===fieldExposureStamp(scene,c.darkFieldStart)){
          if(rule.outside)await existing.update({[`flags.${MODULE_ID}.spellTimer.recurringRM.outside`]:false,[`flags.${MODULE_ID}.spellTimer.recurringRM.tokenId`]:token.id});
          continue;
        }
        if(existing)await existing.update({disabled:true,changes:[]});
      }
      if(c.persistAfterExit){
        const existing=docs(actor.effects).filter(e=>timer(e)?.recurringRM?.areaId===area.id);
        if(existing.length){
          for(const e of existing)await e.update({[`flags.${MODULE_ID}.spellTimer.recurringRM.leftArea`]:false,[`flags.${MODULE_ID}.spellTimer.recurringRM.tokenId`]:token.id});
          continue;
        }
      }
      if(docs(actor.effects).some(e=>!e.disabled&&timer(e)?.recurringRM?.areaId===area.id&&!timer(e)?.recurringRM?.outside))continue;
      try{
        const whisper=token.hidden?game.users.filter(u=>u.isGM).map(u=>u.id):area.whisper;
        const result=c.areaNoRM?{success:false}:await spellResistance(actor,c.fa,'Magía',{whisper});
        if(typeof result?.success!=='boolean')throw Error('A RM não retornou resultado.');
        const item={uuid:area.itemUuid,name:area.name,img:area.img};
        const aura=c.auraElemental?await pulseElementalAura(area,scene,token,origin,center(token)):null;
        if(!aura&&!result.success&&c.damage>0&&c.followDarkField)await fieldDamage(actor,c.damage,'direct-ef');
        else if(!aura&&!result.success&&c.damage>0&&c.periodicDamageMode)await fieldDamage(actor,c.damage,c.periodicDamageMode);
        else if(!aura&&!result.success&&c.damage>0)await actor._aplicarDano({valor:c.damage,isCura:false,curaTipo:null,isCritico:false},token.object??{document:token,center:center(token)});
        const recipientConfig=c.auraElemental?{...c,protectionPool:null}:c;
        if(!result.success||!c.entryOnlyRM)await applyMarker(actor,item,recipientConfig,{id:token.id,document:token},area.id,whisper,{areaId:area.id,endsAt:area.endsAt,clock:area.clock??"tagmar",success:result.success});
        const esc=foundry.utils.escapeHTML;
        await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor,token}),whisper,
          content:`<p><strong>${esc(area.name)}</strong> — ${esc(token.name??actor.name)} entrou na área: ${aura?'dano elemental '+aura.damage+(aura.absorbed?' ('+aura.absorbed+' absorvido).':'.'):c.areaNoRM?(c.wonderZone?'ilusão aplicada sem RM.':'entrou no campo de drenagem.'):result.success?'passou na RM.':c.entryOnlyRM?'falhou na RM; efeito registrado na ficha.':`falhou na RM; dano ${c.damage}, penalidades temporárias aplicadas.`}</p>`});
      }catch(error){console.error('Tagmar FX | entrada na área',error);ui.notifications.error(`Confira manualmente a entrada de ${actor.name}: ${error.message}`);}
    }
  }
  const remaining=areas.filter(a=>nowForArea(a)===null||a.endsAt>nowForArea(a));
  if(remaining.length!==areas.length)await scene.setFlag(MODULE_ID,'resistanceAreas',remaining);
}

export function registerResistanceAreas(enqueue,applyMarker){
  const reconcile=scene=>{if(scene&&primaryGM()?.id===game.user.id)enqueue(()=>reconcileResistanceAreas(scene,applyMarker));};
  Hooks.on('updateToken',(token,change)=>{
    if(['x','y','width','height','disposition'].some(k=>Object.hasOwn(change,k)))reconcile(token.parent);
  });
  Hooks.on('createToken',token=>reconcile(token.parent));
  Hooks.on('deleteToken',token=>reconcile(token.parent));
  for(const hook of ['deleteActiveEffect','updateActiveEffect'])Hooks.on(hook,effect=>{
    const id=timer(effect)?.darkFieldOrigin;
    if(id)for(const scene of game.scenes)if(areaList(scene).some(area=>area.id===id))reconcile(scene);
  });
  Hooks.on('combatTurnChange',(combat)=>reconcile(combat.scene??game.scenes.get(combat.sceneId)));
  const all=()=>{for(const scene of game.scenes)if(areaList(scene).length)reconcile(scene);};
  Hooks.on('canvasReady',all);Hooks.on('updateWorldTime',all);
  Hooks.on('updateSetting',s=>{if(s.key?.startsWith('tagmar-calendario.'))all();});
}
