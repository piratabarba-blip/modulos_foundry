import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const lab=()=>fxEnabled();
const timer=e=>e?.getFlag?.(MODULE_ID,'spellTimer');
const esc=s=>foundry.utils.escapeHTML(String(s));
const doc=t=>t?.document??t;
function at(actor,scene){
  if(!lab()||!scene||!actor?.effects)return;
  const effect=actor.effects.find(e=>{
    if(e.disabled)return false;
    const t=timer(e);
    if(!t?.powerCenter||t.expired||t.scenePoint?.sceneId!==scene.id)return false;
    if(!Number.isFinite(t.endsAt))return true;
    const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
    return now!=null&&now<t.endsAt;
  });
  return effect?{effect,point:timer(effect).scenePoint,profile:timer(effect).powerCenter}:undefined;
}
function inside(scene,link,token){
  if(!link||!token||token.parent?.id!==scene.id||link.profile.excluded.includes(token.id))return false;
  const {size,distance}=scene.grid,t=token._source??token;
  return size>0&&distance>0&&Math.hypot(t.x+size*t.width/2-link.point.x,t.y+size*t.height/2-link.point.y)*distance/size<=link.profile.radius+0.001;
}
function ownerToken(scene,actor){
  if(actor.token)return actor.token;
  const tokens=scene.tokens.filter(t=>t.actor?.uuid===actor.uuid);
  return tokens.length===1?tokens[0]:tokens.find(t=>t.object?.controlled);
}
export function powerTouch(scene,source,target){
  const token=doc(source),link=at(token?.actor,scene);
  return !!link?.profile.touch&&inside(scene,link,token)&&inside(scene,link,doc(target));
}
export function powerDiscount(item){
  if(!lab()||item?.type!=='Magia'||!item.actor)return 0;
  const scene=globalThis.canvas?.scene,link=at(item.actor,scene);
  if(!link?.profile.discount||!inside(scene,link,ownerToken(scene,item.actor)))return 0;
  const pair=item.actor.getFlag(MODULE_ID,'intensifyPair');
  // The first part of Intensificar may already have consumed some or all of this discount.
  const used=pair?.item===item.uuid&&pair.action==='spell'?pair.centerUsed??0:0;
  return Math.max(0,link.profile.discount-used);
}
export function centerCard(config){
  const button=(mode,label)=>'<button type="button" data-center-action="'+mode+'">'+label+'</button>';
  return '<div data-center-options><p>O mestre pode ajustar a área pelos tokens marcados.</p>'+
    button('exclude','Tratar como fora')+button('include','Voltar a usar o raio')+
    (config.presence?button('mark','Indicar presenças')+button('unmark','Retirar indicação')+
    button('check','Consultar presenças'):'')+'</div>';
}
function detected(link,token){
  const a=token.actor,p=link.profile;
  if(!a||a.uuid===link.effect.parent.uuid||!p.presence||!inside(token.parent,link,token))return false;
  const aura=Number(a.system?.atributos?.AUR??a.system?.atributos_npc?.AUR??a.system?.aura_npc?.value);
  return p.marked.includes(token.id)||Number.isFinite(aura)&&aura>=p.aura;
}
function send(link,text,gmOnly=false){
  const whisper=gmOnly?game.users.filter(u=>u.isGM).map(u=>u.id):link.profile.whisper;
  if(!whisper?.length)return;
  return ChatMessage.create({whisper,content:'<p><strong>Centro de Poder</strong> · '+esc(text)+'</p>'});
}
async function sense(scene,link){
  if(!link.profile.presence)return;
  const current=scene.tokens.filter(t=>detected(link,t)).map(t=>t.id).sort();
  const p=link.profile;
  if(current.join()===p.detected.join())return;
  await link.effect.update({['flags.'+MODULE_ID+'.spellTimer.powerCenter.detected']:current});
  if(current.some(id=>!p.detected.includes(id)))
    await send(link,'Presença percebida na área. Percepção para contar: '+p.count+'. Para localizar: '+p.locate+'.');
}
function centers(scene){
  if(!lab()||!scene)return [];
  const result=new Map();
  for(const t of scene.tokens){
    if(!t.actor||result.has(t.actor.uuid))continue;
    const link=at(t.actor,scene);
    if(link&&inside(scene,link,t))result.set(t.actor.uuid,link);
  }
  return [...result.values()];
}
export async function informCenters(message,item){
  if(!lab()||item?.type!=='Magia')return;
  const req=message.getFlag(MODULE_ID,'castRequest');
  if(req?.kind&&req.kind!=='cast'||req?.status!=='done')return;
  const scene=game.scenes.get(req.sceneId),source=scene?.tokens.get(req.sourceId);
  if(!source||source.actor?.uuid!==item.actor?.uuid)return;
  for(const link of centers(scene)){
    const p=link.profile;
    if(p.id===message.id){await sense(scene,link);continue}
    if(!p.sense||item.actor.uuid===link.effect.parent.uuid||!inside(scene,link,source))continue;
    const asleep=['sleep','asleep','unconscious'].some(k=>link.effect.parent.statuses.has(k));
    if(asleep)await send(link,'Evocação na área. Confira se o místico pode despertar. Percepção: '+p.wake+'.',true);
    else await send(link,'Uma magia foi evocada na área.');
  }
}
export function registerCenters(enqueue,isGM){
  const refresh=token=>{
    if(!lab()||!isGM())return;
    const scene=token.parent;
    if(!scene?.tokens)return;
    void enqueue(async()=>{for(const link of centers(scene))await sense(scene,link)});
  };
  Hooks.on('createToken',refresh);
  Hooks.on('deleteToken',refresh);
  Hooks.on('updateToken',(t,c)=>{if('x' in c||'y' in c)refresh(t)});
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    if(!lab())return;
    for(const box of html.querySelectorAll('[data-center-options]')){
      if(!game.user.isGM){box.remove();continue}
      for(const b of box.querySelectorAll('[data-center-action]'))b.addEventListener('click',async()=>{
        const req=message.getFlag(MODULE_ID,'castRequest'),scene=canvas.scene;
        const item=req?.itemUuid?await fromUuid(req.itemUuid):null,link=at(item?.actor,scene);
        if(!link||link.profile.id!==message.id)return ui.notifications.warn('Confira a cena e o vínculo ativo.');
        const mode=b.dataset.centerAction,p=link.profile;
        if(mode==='check'){
          const hits=scene.tokens.filter(t=>detected(link,t));
          // Only the GM receives exact counts and locations and decides what the test reveals.
          await send(link,'Somente mestre. Conferir Percepção para contar ('+p.count+') e localizar ('+p.locate+'). '+
            hits.length+' presença(s). '+hits.map(t=>t.name+' ('+t.x+', '+t.y+')').join(', '),true);
          return;
        }
        const targets=[...game.user.targets].filter(t=>t.document.parent.id===scene.id&&t.actor);
        if(!targets.length)return ui.notifications.warn('Marque os tokens para ajustar o centro.');
        const prop=['include','exclude'].includes(mode)?'excluded':'marked',ids=new Set(p[prop]);
        for(const t of targets){
          if(['mark','exclude'].includes(mode))ids.add(t.id);else ids.delete(t.id);
        }
        await link.effect.update({['flags.'+MODULE_ID+'.spellTimer.powerCenter.'+prop]:Array.from(ids)});
        const next=at(item.actor,scene);
        if(next?.profile.id===message.id&&inside(scene,next,ownerToken(scene,item.actor)))await sense(scene,next);
        ui.notifications.info('Centro de Poder atualizado.');
      });
    }
  });
}

