import {fxEnabled} from './fx-enabled.mjs';
import {blessedAttack} from './campo-abencoado.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const timer=e=>e?.getFlag(MODULE_ID,'spellTimer');
const esc=s=>foundry.utils.escapeHTML(String(s));
const now=t=>t.clock==='world'?game.time.worldTime:calendarNow(game);
const active=e=>{
  const t=timer(e);
  return t&&!e.disabled&&!e.isSuppressed&&!t.expired&&now(t)!=null&&now(t)<t.endsAt;
};
// Index only tokens that anchor a dome. Rebuild on first use and on canvas reload.
const anchors=new WeakMap();
function roots(scene){
  if(!scene)return [];
  let ids=anchors.get(scene);
  if(!ids){
    ids=new Set(scene.tokens.filter(token=>token.actor?.effects.some(e=>timer(e)?.manaField?.token===token.uuid)).map(t=>t.id));
    anchors.set(scene,ids);
  }
  return Array.from(ids,id=>scene.tokens.get(id)).filter(Boolean).flatMap(source=>(source.actor?.effects??[]).filter(e=>{
    const field=timer(e)?.manaField;
    return field?.token===source.uuid&&active(e);
  }).map(effect=>({source,effect,field:timer(effect).manaField})));
}

function inside({source,field},token){
  if(!token||token.parent?.id!==source.parent.id)return false;
  const {size,distance}=source.parent.grid;
  if(!(size>0&&distance>0))return false;
  // During an animation the displayed position may still reflect the previous frame.
  const a=source._source??source,b=token._source??token;
  const axis=(k,w)=>(a[k]-b[k]+(a[w]-b[w])*size/2)*distance/size;
  return Math.hypot(axis('x','width'),axis('y','height'),field.sphere?(a.elevation??0)-(b.elevation??0):0)<=field.radius+0.001;
}

export function manaDomeAdjustment(token){
  const doc=token?.document??token;
  if(!doc?.actor||!doc.parent?.tokens||!fxEnabled())return 0;
  let up=0,down=0;
  for(const root of roots(doc.parent)){
    if(!inside(root,doc))continue;
    if(root.source.id===doc.id)up=Math.max(up,root.field.raise);
    else down=Math.max(down,root.field.lower);
  }
  return up-down;
}

function member(actor,id,role,token){
  return actor.effects.find(e=>{
    const flag=timer(e)?.manaMember;
    return flag?.id===id&&flag.role===role&&flag.token===token;
  });
}

async function cleanup(actor,id,token,role){
  if(!actor)return;
  const ids=actor.effects.filter(e=>{
    const m=timer(e)?.manaMember;
    return m?.id===id&&(!token||token===m.token)&&(!role||role===m.role);
  }).map(e=>e.id);
  if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
}

async function retire(field){
  for(const uuid of new Set(Object.values(field.actors).filter(Boolean)))await cleanup(await fromUuid(uuid),field.id);
}

function roundKey(scene,t){
  const combat=game.combats.find(c=>c.started&&c.scene?.id===scene.id);
  return combat?'c:'+combat.id+':'+combat.round:'t:'+Math.floor((now(t)-t.manaField.started)/15);
}

async function reconcile(root,applyMarker){
  const {effect,source}=root,scene=source.parent,t=timer(effect),f=structuredClone(t.manaField);
  const item=await fromUuid(t.source);
  if(!item){await effect.delete();return}
  if(!active(effect))return;
  const turn=roundKey(scene,t),before=JSON.stringify(f);
  for(const [id,uuid] of Object.entries(f.actors)){
    if(!uuid)continue;
    const token=scene.tokens.get(id);
    if(token?.actor?.uuid!==uuid){
      await cleanup(await fromUuid(uuid),f.id,id);
      f.actors[id]=null;f.tests[id]=null;
      continue;
    }
    const actor=token.actor,within=inside(root,token),test=f.tests[id];
    const grant=async(role,props)=>applyMarker(actor,item,{
      reviewedLevel:f.level,markerKey:'redoma-'+f.id+'-'+id+'-'+role,
      manaMember:{id:f.id,role,token:id},...props
    },token.object??{document:token},f.id,f.whisper,{clock:t.clock,endsAt:t.endsAt});
    const bonus=member(actor,f.id,'rm',id);
    if(!within||!f.benefits.includes(id)||!f.bonus){
      if(bonus)await bonus.delete();
    }else if(!active(bonus)){
      await grant('rm',{effectName:'Redoma Intangível · RM +'+f.bonus,manaRM:f.bonus});
    }
    if(!test||!test.bound){
      const bound=member(actor,f.id,'bound',id);
      if(bound)await bound.delete();
    }
    if(!within||!test||test.bound||test.turn===turn)continue;
    const proxy=new Proxy(actor,{get(doc,key){
      if(key==='system')return {...doc.system,rm:(Number(doc.system.rm)||0)+f.penalty};
      const value=Reflect.get(doc,key,doc);
      return typeof value==='function'&&key!=='_rollResistencia'?value.bind(doc):value;
    }});
    const result=await actor._rollResistencia.call(proxy,f.fa,'Magía',{whisper:f.whisper});
    if(typeof result?.success!=='boolean')throw Error('Confira a RM de '+token.name+'.');
    test.turn=turn;
    test.success=result.success;
    if(!result.success&&f[test.kind]){
      await grant('bound',{effectName:'Redoma Intangível · Imóvel',blocksMovement:true});
      test.bound=true;
    }
    const outcome=result.success?'passou na RM.':test.bound?'falhou na RM e fica imóvel até o fim da redoma.':'falhou na RM. A mesa decide a consequência.';
    await ChatMessage.create({whisper:f.whisper,content:'<p>Redoma Intangível · '+esc(token.name)+' '+outcome+'</p>'});
  }
  if(JSON.stringify(f)!==before&&active(effect))await effect.setFlag(MODULE_ID,'spellTimer.manaField',f);
}

export async function invokeManaDome({item,c,source,scene,request,message,karma,pay,applyMarker}){
  if(!karma)throw Error('Informe o Karma da redoma.');
  const p=c.manaDome,id=message.id;
  const selected=Array.isArray(request.terrainKnown)?request.terrainKnown:[];
  const recipients=scene.tokens.filter(token=>token.actor&&(token.id===source.id?p.self:p.marked&&selected.includes(token.id)));
  const field={...p,id,token:source.uuid,level:c.reviewedLevel,fa:Math.max(1,karma.force+p.force),
    benefits:recipients.map(t=>t.id),actors:Object.fromEntries(recipients.map(t=>[t.id,t.actor.uuid])),
    tests:{},whisper:Array.from(message.whisper),started:calendarNow(game)??game.time.worldTime};
  const old=roots(scene).filter(r=>r.source.id===source.id&&timer(r.effect).source===item.uuid);
  await message.update({[status]:'running'});
  let effect;
  try{
    await applyMarker(item.actor,item,{...c,markerKey:'redoma-'+id,manaField:field,
      effectName:'Redoma Intangível · '+p.radius+' m'},source.object,id,message.whisper);
    effect=item.actor.effects.find(e=>timer(e)?.manaField?.id===id);
    if(!effect)throw Error('Não foi possível registrar a redoma.');
    anchors.get(scene)?.add(source.id);
    await reconcile({effect,source,field},applyMarker);
    await pay(item.actor,karma);
  }catch(error){
    if(effect)await effect.delete();
    await retire(field);
    throw error;
  }
  for(const prior of old){await prior.effect.delete();await retire(prior.field)}
  const button=(k,label)=>'<button type="button" data-mana-action="'+k+'">'+label+'</button>';
  const controls=(p.marked&&p.bonus?button('benefit','Alternar bônus de RM'):'')+
    (p.checks?button('animated','Testar animados')+button('summoned','Testar invocados')+button('release','Encerrar testes e liberar'):'');
  await message.update({[status]:'done',content:'<p><strong>Redoma Intangível · '+p.radius+' m</strong></p><p>FA do evocador +'+p.raise+
    ' · FA dos demais −'+p.lower+' · RM +'+p.bonus+'</p><p>'+esc(c.effectNote??'')+'</p>'+
    (controls?'<div data-mana-controls>Marque os tokens no mapa. '+controls+'</div>':'')});
}

export async function manageManaDome({item,request,sender,message,applyMarker}){
  const scene=game.scenes.get(request.sceneId),root=roots(scene).find(r=>r.field.id===request.original);
  if(!sender?.isGM||!root||!item||timer(root.effect).source!==item.uuid)throw Error('A mestragem precisa de uma redoma ativa nesta cena.');
  const f=structuredClone(root.field),mode=request.mode;
  if(!(mode==='benefit'?f.marked&&f.bonus:f.checks&&['animated','summoned','release'].includes(mode)))throw Error('Essa ação está desligada no FX.');
  const selected=scene.tokens.filter(t=>t.actor&&Array.isArray(request.targets)&&request.targets.includes(t.id));
  if(!selected.length)throw Error('Marque os tokens no mapa.');
  for(const t of selected){
    f.actors[t.id]=t.actor.uuid;
    if(mode==='benefit')f.benefits=f.benefits.includes(t.id)?f.benefits.filter(id=>id!==t.id):[...f.benefits,t.id];
    else if(mode==='release')f.tests[t.id]=null;
    else if(!f.tests[t.id])f.tests[t.id]={kind:mode};
  }
  await root.effect.setFlag(MODULE_ID,'spellTimer.manaField',f);
  await reconcile(root,applyMarker);
  await message.update({[status]:'done',content:'<p>Redoma Intangível · '+selected.length+' token(s) atualizado(s).</p>'});
}

// Native and FX attacks both consult this method, including ranged strikes.
function registerDivineAura(){
  if(!fxEnabled())return;
  const proto=CONFIG.Item.documentClass.prototype,base=proto.incomingAttackPenalties;
  if(!base||base.divineAura)return;
  const penalties=function(target,...args){
    const entries=base.call(this,target,...args);
    if(!this.actor||!['Magia','Tecnica_Combate','Combate'].includes(this.type))return entries;
    let penalty=0;
    for(const e of target?.effects??[]){
      const p=timer(e)?.divineAura;
      if(!p||!active(e)||!(this.type==='Magia'?p.magic:p.physical))continue;
      if(p.all||p.attackers?.includes(this.actor.uuid))penalty=Math.max(penalty,p.penalty);
    }
    const bonus=blessedAttack(this,target,args[0]);
    if(!penalty&&!bonus)return entries;
    const combined=[...entries];
    if(penalty)combined.push({name:'Aura Divina',value:-penalty,degree:false,divineAura:true});
    if(bonus)combined.push({name:'Campo abençoado',value:bonus,degree:false,blessedField:true});
    return combined;
  };
  penalties.divineAura=true;
  proto.incomingAttackPenalties=penalties;
}

export function registerManaDomes(enqueue,isGM,applyMarker){
  if(game.ready)registerDivineAura();else Hooks.once('ready',registerDivineAura);
  const pending=new Set(),run=()=>fxEnabled()&&isGM();
  const sync=scene=>{
    if(!run()||!scene||pending.has(scene.id)||!roots(scene).length)return;
    pending.add(scene.id);
    void enqueue(async()=>{
      pending.delete(scene.id);
      for(const root of roots(scene))await reconcile(root,applyMarker);
    });
  };
  Hooks.on('updateWorldTime',()=>{if(run())for(const scene of game.scenes)sync(scene)});
  Hooks.on('updateCombat',(combat,changes)=>{if('round' in changes)sync(combat.scene)});
  Hooks.on('updateToken',(t,changes)=>{if(['x','y','elevation','actorId'].some(k=>k in changes))sync(t.parent)});
  Hooks.on('canvasReady',()=>{anchors.delete(canvas.scene);sync(canvas.scene)});
  Hooks.on('createActiveEffect',e=>{
    const field=timer(e)?.manaField;
    if(!field)return;
    const token=fromUuidSync(field.token);
    if(token)anchors.get(token.parent)?.add(token.id);
  });
  Hooks.on('deleteToken',t=>{
    if(!run())return;
    anchors.get(t.parent)?.delete(t.id);
    for(const e of t.actor?.effects??[]){
      const f=timer(e)?.manaField;
      if(f?.token===t.uuid)void enqueue(async()=>{await retire(f);if(e.parent?.effects.has(e.id))await e.delete()});
    }
    sync(t.parent);
  });
  const end=(e,removed=false)=>{
    const f=timer(e)?.manaField;
    if(!f||!run())return;
    if(removed||!active(e)){
      if(removed){
        const token=fromUuidSync(f.token);
        if(token&&!token.actor?.effects.some(other=>other.id!==e.id&&timer(other)?.manaField?.token===f.token))
          anchors.get(token.parent)?.delete(token.id);
      }
      void enqueue(()=>retire(f));
    }
    else sync(fromUuidSync(f.token)?.parent);
  };
  Hooks.on('deleteActiveEffect',e=>end(e,true));
  Hooks.on('updateActiveEffect',(e,d)=>{if('disabled' in d||timer(e)?.expired)end(e)});
  Hooks.on('renderChatMessageHTML',(m,html)=>{
    for(const box of html.querySelectorAll('[data-mana-controls]')){
      if(!game.user.isGM){box.remove();continue}
      for(const button of box.querySelectorAll('[data-mana-action]'))button.addEventListener('click',async()=>{
        const prev=m.getFlag(MODULE_ID,'castRequest'),targets=[...game.user.targets].map(t=>t.id);
        if(!targets.length||canvas.scene?.id!==prev?.sceneId)return ui.notifications.warn('Marque os tokens na cena da redoma.');
        await ChatMessage.create({whisper:[game.user.id],content:'<p>Redoma Intangível</p>',flags:{[MODULE_ID]:{castRequest:{
          kind:'mana-dome-action',status:'pending',sceneId:prev.sceneId,itemUuid:prev.itemUuid,original:m.id,
          mode:button.dataset.manaAction,targets
        }}}});
      });
    }
  });
}
