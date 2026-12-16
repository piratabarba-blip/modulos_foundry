import {MODULE_ID,edgeDistance} from './core.mjs';
import {calendarNow} from './timers.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const stateFlag='arcaneClone', ownerFlag='arcaneClones';
const day=86400;
const clock=()=>calendarNow(game)??game.time.worldTime;
const field=(actor,pool)=>pool+(actor.type==='NPC'?'_npc':'');
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const state=actor=>actor?.getFlag(MODULE_ID,stateFlag);
const lives=actor=>actor?.getFlag(MODULE_ID,ownerFlag)??[];
const fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const dead=actor=>!actor||actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead')||actor.system[field(actor,'ef')]?.value<=-16;
const esc=text=>foundry.utils.escapeHTML(String(text));
const savedPath='flags.'+MODULE_ID+'.'+ownerFlag;

function gap(scene,a,b,limit){
  if(limit===1&&a?.parent===scene&&b?.parent===scene)return edgeDistance(scene,a,b,{elevation:true});
  if(!a?.object||!b?.object||a.parent!==scene||b.parent!==scene)return Infinity;
  const ratio=scene.grid.distance/scene.grid.size;
  return Math.hypot((a.object.center.x-b.object.center.x)*ratio,(a.object.center.y-b.object.center.y)*ratio,a.elevation-b.elevation);
}

function spellPicks(owner,item,spec,role){
  if(['replica','persona'].includes(role.kind))return new Map(role.magic?owner.items.filter(doc=>doc.type==='Magia'&&doc.id!==item.id&&doc.system.nivel>0)
    .map(doc=>[doc.id,doc.system.nivel]):[]);
  const picks=String(spec??'').split('|').map(fold).filter(word=>word&&word!=='nenhuma');
  if(picks.length>role.slots||new Set(picks).size!==picks.length)throw Error('Escolha até '+role.slots+' magias distintas.');
  const fallback=fold(role.defaultSpell);
  if(!picks.length&&fallback&&owner.items.some(doc=>doc.type==='Magia'&&(fold(doc.name)===fallback||fold(doc.id)===fallback)&&doc.system.nivel>0))picks.push(fallback);
  const learned=new Map();
  for(const name of picks){
    const options=owner.items.filter(doc=>doc.type==='Magia'&&doc.id!==item.id&&doc.system.nivel>0&&[doc.name,doc.id,doc.uuid].map(fold).includes(name));
    if(options.length!==1)throw Error('Confira o nome e o nível de '+name+' na ficha do evocador.');
    if(learned.has(options[0].id))throw Error('A mesma magia foi indicada duas vezes.');
    learned.set(options[0].id,Math.min(options[0].system.nivel,role.spellCap));
  }
  return learned;
}

function actorData(owner,sender,item,role,stats,picks,index,mutation){
  const data=owner.toObject(), ef=field(owner,'ef'),eh=field(owner,'eh'),karma=field(owner,'karma');
  for(const key of ['_id','_stats','folder','sort'])delete data[key];
  data.name=owner.name+' · '+item.name+' '+index;
  data.ownership={default:0,[sender.id]:CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER};
  for(const user of game.users)if(!user.isGM&&owner.testUserPermission(user,'OWNER'))data.ownership[user.id]=CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
  data.system[ef]={...data.system[ef],value:stats.ef,max:stats.ef};
  data.system[eh]={...data.system[eh],value:stats.ehCurrent??stats.eh,max:stats.eh,deficitFis:0};
  data.system[karma]={...data.system[karma],value:stats.karmaCurrent??role.karma??0,max:stats.karmaMax??role.karma??0};
  data.items=data.items.filter(doc=>doc.type==='Magia'?picks.has(doc._id):doc.system.tipo!=='MAG');
  for(const doc of data.items)if(picks.has(doc._id))doc.system.nivel=picks.get(doc._id);
  if(mutation)data.items.push(mutation);
  data.effects=[];
  data.flags={...data.flags,[MODULE_ID]:{[stateFlag]:{owner:owner.uuid,id:stats.id,kind:role.kind,shared:role.shared!==false}}};
  return data;
}

function positions(scene,source,count){
  const step=scene.grid.size,dx=step*source.width,dy=step*source.height;
  const cells=[];
  for(let r=1;r<=count&&cells.length<count;r++){
    const offsets=[[r,0],[-r,0],[0,r],[0,-r]];
    for(let i=-r;i<=r;i++){
      if(i!==0)offsets.push([i,r],[i,-r]);
      if(i!==0&&Math.abs(i)!==r)offsets.push([r,i],[-r,i]);
    }
    for(const [a,b] of offsets){
      const x=source.x+a*dx,y=source.y+b*dy;
      if(scene.dimensions.rect.contains(x,y)&&scene.dimensions.rect.contains(x+dx-1,y+dy-1))cells.push({x,y});
    }
  }
  if(cells.length<count)throw Error('Deixe espaço ao lado do evocador para criar as cópias.');
  return cells.slice(0,count);
}

async function report(message,text){
  await message.update({[status]:'done',content:'<p>'+esc(text)+'</p>'});
}

async function renewClone({owner,item,c,rule,source,target,scene,record,message,pay,karma,applyMarker}){
  const original=lives(owner).find(row=>row.actorId===target?.actor?.id&&row.kind==='double'&&row.ends>clock());
  const coins=rule.charge?rule.coins:0,balance=Number(owner.system.dinheiro?.mo)||0;
  if(!original||rule.limitPlacement&&gap(scene,source,target,rule.placement)>rule.placement+0.001||balance<coins)
    throw Error('Confira o Sósia marcado, o alcance e o ouro do ritual.');
  const ends=Math.min(rule.years?original.birth+rule.years*361*day:Infinity,original.ends+rule.seconds);
  if(ends<=original.ends)throw Error('O Sósia já atingiu seu prazo máximo.');
  const hp=field(owner,'ef'), ef=owner.system[hp].value, paidEF=physicalCost(rule,ef);
  if(ef-paidEF<1)throw Error('EF insuficiente para renovar o Sósia.');
  const mark=await restMarker(owner,item,c,rule,source,message,applyMarker);
  try{
    await pay(owner,karma,{...(coins?{'system.dinheiro.mo':balance-coins}:{}),['system.'+hp+'.value']:ef-paidEF,
      [savedPath]:lives(owner).map(row=>row.id===original.id?{...row,ends}:row)});
  }catch(error){if(mark)await mark.delete();throw error}
  return report(message,'Prazo do Sósia renovado.');
}

function physicalCost(rule,ef){
  const pct=ef*rule.percent/100;
  return rule.fixed+(rule.kind==='double'?Math.floor(pct):Math.ceil(pct));
}
async function restMarker(owner,item,c,rule,source,message,applyMarker){
  if(!rule.rest)return;
  await applyMarker(owner,item,{reviewedLevel:c.reviewedLevel,duration:rule.rest,unit:'days',markerKey:message.id,
    effectName:'Sósia · Repouso necessário',effectNote:'Repouso de '+rule.rest+' dia(s) após o ritual.'},
    source.object,message.id,message.whisper);
  return owner.effects.find(effect=>timer(effect)?.markerKey===message.id);
}

export async function createArcaneClones({item,c,source,scene,target,record,message,sender,karma,pay,applyMarker,amount}){
  const owner=item.actor, rule=c.arcaneClone;
  if(!karma||state(owner)||dead(owner))throw Error('Somente o evocador original pode criar cópias.');
  if(rule.action==='renew')return renewClone({owner,item,c,rule,source,target,scene,record,message,pay,karma,applyMarker});
  const double=rule.kind==='double',persona=rule.kind==='persona',count=double||persona?1:amount??rule.count;
  if(!Number.isInteger(count)||count<1||count>rule.count)throw Error('Confira a quantidade de cópias neste nível.');
  if(double&&rule.maximum&&lives(owner).filter(row=>row.kind==='double'&&row.ends>clock()).length>=rule.maximum)
    throw Error('Limite de Sósias atingido. Confira o FX.');
  const hp=field(owner,'ef'),hero=field(owner,'eh'),ef=owner.system[hp].value;
  const cost=physicalCost(rule,ef)*count;
  if(!Number.isFinite(ef)||!Number.isSafeInteger(cost)||cost<0||ef-cost<1)throw Error('EF insuficiente para criar as cópias.');
  const coins=Number(owner.system.dinheiro?.mo)||0,price=double&&rule.charge?rule.coins:0;
  if(coins<price)throw Error('Ouro insuficiente para o ritual de Sósia.');
  const picks=spellPicks(owner,item,record?.subject,rule), cells=positions(scene,source,count);
  let mutation;
  if(double&&rule.defaultSpell?.trim()&&!picks.size){
    const key=fold(rule.defaultSpell);
    for(const pack of game.packs.filter(p=>p.visible&&p.documentName==='Item'&&p.collection.startsWith(game.system.id+'.'))){
      const entry=(await pack.getIndex()).find(row=>row.type==='Magia'&&(fold(row.name)===key||fold(row._id)===key));
      if(!entry)continue;
      mutation=(await pack.getDocument(entry._id)).toObject();
      for(const key of ['_id','folder','_stats','ownership','sort'])delete mutation[key];
      mutation.system.nivel=rule.spellCap;
      break;
    }
    if(!mutation)throw Error('Confira a magia padrão do Sósia no FX ou deixe o campo vazio.');
  }
  const started=clock(), ends=started+rule.seconds, created=[],tokens=[],links=[];
  if(rule.limitPlacement&&cells.some(pos=>(rule.placement===1?
    edgeDistance(scene,source,{...pos,width:source.width,height:source.height}):
    Math.hypot(pos.x-source.x,pos.y-source.y)*scene.grid.distance/scene.grid.size)>rule.placement+0.001))
    throw Error('Confira o espaço e o alcance de criação no FX.');
  const karmaPool=owner.system[field(owner,'karma')];
  const stats={ef:rule.body||Math.max(1,cost/count),eh:double||persona?owner.system[hero].max:rule.eh,
    ...(persona||(!double&&rule.magic&&!rule.shared)?{...(persona?{ehCurrent:owner.system[hero].value}:{}),karmaCurrent:Math.max(0,karmaPool.value-karma.spent),
      karmaMax:karmaPool.max}:{})};
  await message.update({[status]:'running'});
  let fatigue;
  try{
    for(const [index,position] of cells.entries()){
      const id=message.id+'-'+(index+1);
      const actor=await Actor.create(actorData(owner,sender,item,rule,{...stats,id},picks,index+1,mutation),{renderSheet:false});
      created.push(actor);
      const [token]=await scene.createEmbeddedDocuments('Token',[{...source.toObject(),...position,_id:undefined,
        delta:{},effects:[],actorId:actor.id,actorLink:true,name:actor.name}]);
      tokens.push(token);
      links.push({id,kind:rule.kind,sourceId:source.id,sceneId:scene.id,actorId:actor.id,tokenId:token.id,
        birth:started,ends,range:rule.range,mental:rule.mental===true,itemUuid:item.uuid,whisper:message.whisper,
        shock:rule.shock??0,backlash:rule.backlash??0,collapse:rule.collapse??1,
        ...(persona&&rule.lock?{donatedEF:cost}:{})});
    }
    if(double)fatigue=await restMarker(owner,item,c,rule,source,message,applyMarker);
    await pay(owner,karma,{[savedPath]:[...lives(owner),...links],['system.'+hp+'.value']:ef-cost,
      ...(price?{'system.dinheiro.mo':coins-price}:{})});
  }catch(error){
    if(tokens.length)await scene.deleteEmbeddedDocuments('Token',tokens.map(doc=>doc.id));
    if(created.length)await Actor.deleteDocuments(created.map(doc=>doc.id));
    if(fatigue)await fatigue.delete();
    throw error;
  }
  if(persona&&rule.replace!==false){
    for(const prior of lives(owner).filter(link=>link.kind==='persona'&&!links.some(row=>row.id===link.id))){
      const from=game.scenes.get(prior.sceneId);
      await cleanup(owner,prior,from,from?.tokens.get(prior.sourceId),from?.tokens.get(prior.tokenId),applyMarker);
    }
  }
  await report(message,count+' cópia(s) criada(s), cada uma com '+stats.ef+' EF e '+stats.eh+' EH. Custo físico: '+cost+' EF.');
}

export function replicaKarmaOwner(actor){
  const life=state(actor);
  if(life?.kind!=='replica'||life.shared===false)return null;
  const parent=fromUuidSync(life.owner), link=lives(parent).find(row=>row.id===life.id);
  if(!parent||!link||link.ends<=clock()||link.actorId!==actor.id)throw Error('A réplica já se desfez.');
  return parent;
}

function actorsWithCopies(){
  return new Map([...game.actors,...game.scenes.contents.flatMap(scene=>scene.tokens.filter(token=>!token.actorLink).map(token=>token.actor))]
    .filter(actor=>actor&&lives(actor).length).map(actor=>[actor.uuid,actor]));
}

async function cleanup(owner,link,scene,source,target,applyMarker){
  const clone=game.actors.get(link.actorId),item=await fromUuid(link.itemUuid),hp=field(owner,'ef');
  const injury=link.kind==='double'&&link.mental&&link.ends>clock()&&dead(clone)&&item&&source?.object&&!dead(owner);
  if(target?.actorId===link.actorId)await target.delete();
  if(state(clone)?.id===link.id)await clone.delete();
  await owner.update({[savedPath]:lives(owner).filter(row=>row.id!==link.id),
    ...(injury?{['system.'+hp+'.value']:Math.ceil(owner.system[hp].value*(100-(link.backlash??50))/100)}:{})});
  if(injury&&link.shock!==0)await applyMarker(owner,item,{reviewedLevel:1,duration:link.shock??1,unit:'rounds',markerKey:link.id,
    effectName:'Sósia · Choque do elo mental',conditionStatus:'stunned',blocksSpells:true,blocksTraining:true,blocksWeaponAttacks:true},
    source.object,link.id,link.whisper);
}

export function registerArcaneClones(enqueue,isGM,applyMarker){
  const sweep=()=>{
    if(!isGM())return;
    void enqueue(async()=>{
      for(const owner of actorsWithCopies().values())for(const link of lives(owner)){
        const scene=game.scenes.get(link.sceneId), source=scene?.tokens.get(link.sourceId), target=scene?.tokens.get(link.tokenId);
        const clone=game.actors.get(link.actorId), distance=gap(scene,source,target,link.range);
        if(link.ends<=clock()||!clone||!target||dead(clone)||link.kind==='replica'&&
          (link.range!=null&&distance>link.range+0.001||clone.system[field(clone,'ef')]?.value<(link.collapse??1))){
          await cleanup(owner,link,scene,source,target,applyMarker);
          continue;
        }
        if(link.kind==='replica')continue;
        if(link.kind==='persona'&&dead(owner)&&!link.free&&target.object){
          const spell=await fromUuid(link.itemUuid);
          if(spell&&link.shock!==0)await applyMarker(clone,spell,{reviewedLevel:1,duration:link.shock??1,unit:'rounds',markerKey:link.id+'-shock',
            effectName:'Personificação · Atordoamento',conditionStatus:'stunned',blocksSpells:true,blocksTraining:true,blocksWeaponAttacks:true},
            target.object,link.id,link.whisper);
          await owner.update({[savedPath]:lives(owner).map(row=>row.id===link.id?{...row,free:true}:row)});
        }
        const existing=clone.effects.find(effect=>timer(effect)?.markerKey===link.id+'-out');
        if(link.free||link.range==null||link.kind==='persona'&&dead(owner)||distance<=link.range+0.001){
          if(existing)await existing.delete();
        }else if(target.object&&!existing){
          const item=await fromUuid(link.itemUuid);
          if(item)await applyMarker(clone,item,{reviewedLevel:1,markerKey:link.id+'-out',
            effectName:(link.kind==='persona'?'Personificação':'Sósia')+' · Inerte',effectCondition:'Enquanto estiver fora do alcance do evocador',
            blocksSpells:true,blocksTraining:true,blocksWeaponAttacks:true,blocksMovement:true},
            target.object,link.id,link.whisper);
        }
      }
    });
  };
  Hooks.on('updateWorldTime',sweep);
  Hooks.on('canvasReady',sweep);
  Hooks.on('updateToken',sweep);
  Hooks.on('deleteToken',sweep);
  Hooks.on('createActiveEffect',effect=>{if(effect.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))sweep();});
  Hooks.on('preUpdateActor',(actor,changes)=>{
    for(const pool of ['ef','karma']){
      const key='system.'+field(actor,pool)+'.value',next=changes[key]??foundry.utils.getProperty(changes,key);
      const hp=actor.system[field(actor,pool)];
      if(!Number.isFinite(next)||!Number.isFinite(hp?.max)||next<=hp.value)continue;
      let reserved=pool==='ef'?lives(actor).reduce((sum,row)=>sum+(row.kind==='persona'&&row.ends>clock()?row.donatedEF??0:0),0):0;
      for(const effect of actor.effects){
        const t=timer(effect),hold=t?.creationHold;
        if(!hold?.[pool]||effect.disabled||effect.isSuppressed||t.expired)continue;
        const now=t.clock==='world'?game.time.worldTime:calendarNow(game);
        if(Number.isFinite(now)&&Number.isFinite(t.endsAt)&&now>=t.endsAt)continue;
        reserved+=hold[pool];
      }
      if(!reserved)continue;
      const value=Math.max(hp.value,Math.min(next,hp.max-reserved));
      if(Object.hasOwn(changes,key))changes[key]=value;else foundry.utils.setProperty(changes,key,value);
    }
  });
  Hooks.on('updateActor',(actor,changes)=>{
    if((state(actor)||lives(actor).some(row=>row.kind==='persona'))&&(changes.system?.[field(actor,'ef')]||Object.hasOwn(changes,'system.'+field(actor,'ef')+'.value')))sweep();
  });
}

