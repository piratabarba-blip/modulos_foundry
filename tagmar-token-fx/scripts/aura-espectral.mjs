import {fxEnabled} from './fx-enabled.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {center} from './resistance-areas.mjs';
import {facingAngle} from './cast-rules.mjs';
import {visualArea} from './area-animation.mjs';
import {animationConfiguration,playAnimation} from './jb2a.mjs';

const key='spectralExposure',status='flags.'+MODULE_ID+'.castRequest.status';
const path='flags.'+MODULE_ID+'.spellTimer';
const weaponFlag='spectralWeapon';
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const fold=label=>String(label??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));
const time=clock=>clock==='world'?game.time.worldTime:calendarNow(game);
const live=effect=>!effect.disabled&&!effect.isSuppressed&&!timer(effect)?.expired;
const shielded=actor=>actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||actor.statuses.has('unconscious')||actor.statuses.has('sleep');
const ghosts=new Map([
  ['<esqueleto possui doefeitos especiais>',{fingerprint:'1540:dcae2bfbb2e605d3',kind:'skeleton',radius:4,force:7,penalty:3,burst:9,key:'ef_npc'}],
  ['<fogo-fatuo efeitos especiais>',{fingerprint:'1317:72b2750ceaf600eb',kind:'wisp',radius:2,force:4,penalty:1,burst:6,key:'eh_npc'}]
]);
const mind=new Set(['amizade','alucinacao','amedrontar','cancao do medo','cegueira','cegar','covardia','distracao','dominio mental','empatia','esquecimento','insanidade','invasao mental','medo','modificar espirito','ordens','possessao','privacao sensorial','sono','sugestao','terror']);

export function spectralProfile(actor){
  if(actor?.type!=='NPC')return null;
  for(const item of actor.items){
    const power=ghosts.get(fold(item.name));
    if(power&&item.type==='Magia'&&spellFingerprint(item.system.efeito?.trim()||item.system.descricao)===power.fingerprint)
    {
      const custom=fxEnabled()&&item.getFlag(MODULE_ID,'curseEdits')?.find(r=>r.variant==='check')?.values?.auraSettings;
      const resourceKey=custom?.resource??power.key;
      const skeleton=power.kind==='skeleton';
      return {...power,item,key:resourceKey,
        physicalImmune:true,mindImmune:skeleton,glow:true,roll:true,linger:3,flash:true,viewer:true,
        burstSave:skeleton?'rm':'rf',burstForce:power.force,blindRounds:4,gas:skeleton,gasRadius:9,
        gasRoll:true,gasForce:7,gasLoss:1,gasLinger:3,...custom,resource:actor.system[resourceKey]?.value};
    }
  }
  return null;
}
export const spectralOrdinaryImmunity=actor=>!!spectralProfile(actor)?.physicalImmune;
export function spectralSensoryImmunity(actor,item,c){
  const profile=spectralProfile(actor);
  return profile?.mindImmune&&
    (c.mental||c.memoryEffect||c.sensoryEffect||c.asleep||c.blindness||mind.has(fold(item.name)));
}

const sameScene=(effect,scene)=>live(effect)&&timer(effect)?.spectralExposure?.sceneId===scene.id;
const marked=(actor,scene,kind)=>actor.effects.find(e=>sameScene(e,scene)&&timer(e).spectralExposure.kind===kind);
function nearby(origin,point,meters,scale){
  return origin&&point&&Math.hypot(origin.x-point.x,origin.y-point.y)<=meters*scale+0.001;
}
function viewer(token,origin){
  if(token.actor.statuses.has('blind'))return false;
  const current=center(token),face=facingAngle(current,origin);
  if(face===null)return true;
  return Math.abs((face-Number(token.rotation||0)+540)%360-180)<=90;
}
const whisper=token=>token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):[];
async function save(target,force,type){
  const result=await spellResistance(target.actor,force,type,{whisper:whisper(target),token:target});
  if(typeof result?.success!=='boolean')throw Error('Confira a resistência de '+target.name+'.');
  return result.success;
}
function read(scene){
  const saved=foundry.utils.deepClone(scene.getFlag(MODULE_ID,key)??{});
  return Object.fromEntries(['sources','checks','clouds'].map(field=>[
    field,Array.isArray(saved[field])?Object.fromEntries(saved[field]):saved[field]??{}
  ]));
}
async function write(scene,data){
  const saved=Object.fromEntries(Object.entries(data).map(([field,entries])=>[field,Object.entries(entries)]));
  if(JSON.stringify(scene.getFlag(MODULE_ID,key))!==JSON.stringify(saved))await scene.setFlag(MODULE_ID,key,saved);
}
const snapshot=profile=>({uuid:profile.item.uuid,img:profile.item.img,name:profile.item.name});
async function showBurst(scene,profile,token,origin){
  if(scene.id!==canvas?.scene?.id||!token.object||!globalThis.Sequence)return;
  const base=animationConfiguration(profile.item);
  const manual=profile.item.getFlag(MODULE_ID,'jb2aFx');
  if(manual?.enabled===false)return;
  try{
    const area=visualArea({shape:'circle',distance:profile.burst,width:1,angle:360},{origin,direction:0},scene);
    await playAnimation(profile.item,{...base,enabled:true,mode:'area',timeMode:'animation',file:'jb2a.explosion.02.blue'},
      {game,canvas,area,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:token.object});
  }catch(error){console.warn('Visual do clarão espectral indisponível.',error);}
}

async function scatter(scene,id,profile,token,targets,origin,scale,data,applyMarker){
  if(profile.gas)data.clouds[id]={...snapshot(profile),x:origin.x,y:origin.y,radius:profile.gasRadius,roll:profile.gasRoll,
    force:profile.gasForce,loss:profile.gasLoss,linger:profile.gasLinger};
  if(!profile.flash)return;
  void showBurst(scene,profile,token,origin);
  for(const {token:target,point} of targets.values()){
    if(target.actor.uuid===token.actor.uuid||!nearby(origin,point,profile.burst,scale)||profile.viewer&&!viewer(target,origin))continue;
    if(profile.burstSave!=='none'&&await save(target,profile.burstForce,profile.burstSave==='rm'?'Magía':'Física'))continue;
    await applyMarker(target.actor,profile.item,{
      effectName:(profile.kind==='skeleton'?'Esqueleto Possuído':'Fogo-Fátuo')+' · clarão',
      reviewedLevel:1,conditionStatus:'blind',duration:profile.blindRounds,unit:'rounds',markerKey:'clarão:'+id,
      effectNote:'Cegueira por '+profile.blindRounds+' rodada(s).'
    },target.object??{document:target},id,whisper(target));
  }
}

async function linger(effect,clock,kind){
  const now=time(clock);
  if(!Number.isFinite(now))return;
  const rounds=timer(effect).spectralExposure.linger??3;
  if(!rounds)return effect.delete();
  const updates={
    [path+'.spectralExposure.inside']:false,[path+'.endsAt']:now+rounds*15,
    [path+'.condition']:rounds+' rodada(s) após sair '+(kind==='glow'?'da aura':'do gás')
  };
  if(kind==='gas')updates[path+'.affliction.remaining']=rounds;
  await effect.update(updates);
}
async function extend(effect,kind){
  const updates={[path+'.spectralExposure.inside']:true,[path+'.endsAt']:null,[path+'.condition']:kind==='glow'?'Enquanto estiver na aura':'Enquanto estiver no gás'};
  if(kind==='gas')updates[path+'.affliction.-=remaining']=null;
  await effect.update(updates);
}

async function exposure({scene,target,kind,profile,item,checkId,checks,previous,applyMarker}){
  const effect=marked(target.actor,scene,kind),old=timer(effect),scoped=old?.spectralExposure;
  const signature=[profile.kind,profile.force,profile.penalty,profile.roll,profile.linger,profile.loss].join(':');
  const unchanged=!scoped?.signature||scoped.signature===signature;
  if(effect&&scoped.profile===profile.kind&&unchanged){
    if(!scoped.inside)await extend(effect,kind);
    checks[checkId]=false;
    return;
  }
  const resisted=profile.roll!==false&&(unchanged&&Object.hasOwn(previous,checkId)?previous[checkId]:await save(target,profile.force,kind==='gas'?'Física':'Magía'));
  checks[checkId]=resisted;
  if(effect)await effect.delete();
  if(resisted)return;
  const glow=kind==='glow',penalty=glow?-profile.penalty:0;
  await applyMarker(target.actor,item,{
    effectName:glow?(profile.kind==='skeleton'?'Esqueleto Possuído':'Fogo-Fátuo')+' · confusão':'Esqueleto Possuído · gás venenoso',
    markerKey:'exposição:'+scene.id+':'+kind,reviewedLevel:1,combatModifier:penalty,skillModifier:penalty,
    effectCondition:glow?'Enquanto estiver na aura':'Enquanto estiver no gás',
    spectralExposure:{kind,sceneId:scene.id,inside:true,profile:profile.kind,signature,linger:profile.linger},
    ...(glow?{}:{affliction:{amount:profile.loss,interval:15}}),
    effectNote:(glow?'Penalidade em testes físicos e mentais.':'Perde '+profile.loss+' EF por rodada.')+
      (profile.linger?' Persiste por '+profile.linger+' rodada(s) ao sair.':' Termina ao sair.')
  },target.object??{document:target},checkId,whisper(target));
}

export async function reconcileSpectral(scene,applyMarker){
  const data=read(scene),previous=data.checks,checks={};
  const sources=new Map(),targets=new Map(),scale=scene.grid.size/scene.grid.distance;
  if(!(scale>0))return;
  for(const token of scene.tokens){
    if(!token.actor)continue;
    const point=center(token);
    if(!point)continue;
    const profile=spectralProfile(token.actor);
    if(profile)sources.set(token.id,{token,point,profile});
    if(!shielded(token.actor)&&!targets.has(token.actor.uuid))targets.set(token.actor.uuid,{token,point});
  }
  if(!sources.size&&!Object.keys(data.clouds).length&&!Object.keys(previous).length)return;
  for(const [id,{token,point,profile}] of sources){
    if(!(Number.isFinite(profile.resource)&&profile.resource<=0))continue;
    if(data.sources[id]||!Number.isFinite(token.actor.system[profile.key]?.max)||token.actor.system[profile.key].max<=0)continue;
    data.sources[id]=true;
    await write(scene,data);
    if(profile.kind==='wisp'&&!token.actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))
      await token.actor.toggleStatusEffect(CONFIG.specialStatusEffects?.DEFEATED??'dead',{active:true});
    await scatter(scene,id,profile,token,targets,point,scale,data,applyMarker);
  }
  const activeSources=[...sources.values()].filter(({profile,token})=>profile.glow&&profile.resource>0&&!shielded(token.actor));
  for(const target of scene.tokens){
    const actor=target.actor,point=center(target);
    if(!actor||!point)continue;
    const isPrimary=targets.get(actor.uuid)?.token===target;
    if(!isPrimary&&targets.has(actor.uuid))continue;
    const own=spectralProfile(actor);
    const around=isPrimary&&!own?activeSources.filter(({token,point:position,profile})=>token.actor.uuid!==actor.uuid&&nearby(position,point,profile.radius,scale)):[];
    const glow=around.sort((a,b)=>b.profile.penalty-a.profile.penalty||a.token.id.localeCompare(b.token.id))[0];
    if(glow)await exposure({scene,target,kind:'glow',profile:glow.profile,item:glow.profile.item,
      checkId:target.id+':'+glow.profile.kind,checks,previous,applyMarker});
    else{
      const existing=marked(actor,scene,'glow');
      if(existing&&timer(existing).spectralExposure.inside)await linger(existing,timer(existing).clock,'glow');
    }
    const cloud=isPrimary&&!own&&Object.values(data.clouds).find(entry=>nearby(entry,point,entry.radius??9,scale));
    if(cloud)await exposure({scene,target,kind:'gas',profile:{kind:'skeleton',force:cloud.force??7,roll:cloud.roll??true,loss:cloud.loss??1,linger:cloud.linger??3},item:cloud,
      checkId:target.id+':gas',checks,previous,applyMarker});
    else{
      const existing=marked(actor,scene,'gas');
      if(existing&&timer(existing).spectralExposure.inside)await linger(existing,timer(existing).clock,'gas');
    }
  }
  data.checks=checks;
  await write(scene,data);
}

function basicSpectralWeapon(item){
  return item.type==='Combate'&&!['','MAG'].includes(item.system.tipo)&&!item.flags?.tagmarSync?.healTarget;
}
export async function resolveSpectralWeapon({item,c,record,message}){
  const copy=item.actor.items.find(weapon=>weapon.getFlag(MODULE_ID,weaponFlag));
  if(c.spectralWeapon==='drop'){
    if(!copy)throw Error('A arma espectral já foi desfeita.');
    await message.update({[status]:'running'});
    await copy.delete();
    await message.update({[status]:'done',content:'<p>A arma espectral desapareceu.</p>'});
    return;
  }
  if(copy)throw Error('Desfaça a arma espectral atual antes de conjurar outra.');
  const name=fold(record?.subject);
  const fx=typeof c.spectralWeapon==='object'?c.spectralWeapon:null;
  const valid=item.actor.items.filter(weapon=>fx?weapon.type==='Combate'&&
    (weapon.uuid===record?.subject||weapon.id===record?.subject||fold(weapon.name)===name):basicSpectralWeapon(weapon)&&fold(weapon.name)===name);
  if(fx&&valid.length!==1)throw Error('Informe o nome, ID ou UUID de um único ataque da ficha.');
  if(valid.length!==1)throw Error('Informe o nome exato da arma que esta assombração mais usava em vida, conforme a ficha.');
  const raw=valid[0].toObject();
  delete raw._id;delete raw._stats;
  raw.name+=' '+(fx?.suffix??'espectral');raw.system.equipado=true;
  raw.flags={...raw.flags,tagmarSync:{...raw.flags?.tagmarSync,magical:fx?.magic??true},
    [MODULE_ID]:{[weaponFlag]:item.actor.uuid,...(fx?{spectralDismiss:fx.dismiss}:{})}};
  await message.update({[status]:'running'});
  await item.actor.createEmbeddedDocuments('Item',[raw]);
  await message.update({[status]:'done',content:'<p>'+esc(raw.name)+(fx?.dismiss===false?' · use Desfazer.':' · desaparece ao sair da mão.')+'</p>'});
}

export async function disperseSpectralCloud(source,scene,message,applyMarker){
  const data=read(scene);
  if(!data.clouds[source.id])throw Error('Nenhuma nuvem deste Esqueleto Possuído na cena.');
  const rounds=data.clouds[source.id].linger??3;
  delete data.clouds[source.id];
  await write(scene,data);
  await reconcileSpectral(scene,applyMarker);
  await message.update({[status]:'done',content:'<p>Nuvem dispersa. Exposição residual de '+rounds+' rodada(s).</p>'});
}

export function registerSpectral(enqueue,primary,applyMarker){
  const activeGM=()=>primary()?.id===game.user.id;
  const queued=new Set();
  const refresh=scene=>{
    if(!scene||!activeGM()||queued.has(scene.id))return;
    if(!scene.getFlag(MODULE_ID,key)&&!scene.tokens.some(token=>spectralProfile(token.actor)))return;
    queued.add(scene.id);
    void enqueue(async()=>{
      queued.delete(scene.id);
      const target=game.scenes.get(scene.id);
      if(target)await reconcileSpectral(target,applyMarker);
    });
  };
  const all=()=>{for(const scene of game.scenes)refresh(scene);};
  Hooks.on('canvasReady',all);Hooks.on('updateWorldTime',all);
  Hooks.on('createToken',token=>refresh(token.parent));Hooks.on('deleteToken',token=>refresh(token.parent));
  Hooks.on('updateToken',(token,changes)=>{
    if(['x','y','elevation','rotation','hidden'].some(name=>Object.hasOwn(changes,name)))refresh(token.parent);
  });
  Hooks.on('updateActor',(actor,change)=>{
    const flat=foundry.utils.flattenObject(change);
    if(Object.hasOwn(flat,'system.ef_npc.value')||Object.hasOwn(flat,'system.eh_npc.value'))all();
  });
  const drop=item=>{
    const owner=item.getFlag(MODULE_ID,weaponFlag);
    if(owner&&item.actor&&activeGM()&&(owner!==item.actor.uuid||item.system.equipado===false&&item.getFlag(MODULE_ID,'spectralDismiss')!==false))
      void enqueue(()=>item.actor.items.has(item.id)?item.delete():null);
  };
  Hooks.on('createItem',drop);Hooks.on('updateItem',drop);
}
