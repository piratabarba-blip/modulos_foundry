import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID,edgeDistance} from './core.mjs';
import {calendarNow} from './timers.mjs';

const requestStatus='flags.'+MODULE_ID+'.castRequest.status';
const spellTimer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const norm=value=>String(value??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const esc=value=>foundry.utils.escapeHTML(String(value??''));
const living=actor=>['NPC','Personagem'].includes(actor?.type)&&actor.getFlag(MODULE_ID,'hasOwnAura')!==false;
const metals={ouro:'mo',prata:'mp',cobre:'mc',platina:'mpl'};
const moneyItem=/^(?:(?:moeda|moedas) de )?(ouro|prata|cobre|platina)$/i;
const point=(token)=>({x:token.object.center.x,y:token.object.center.y});
const distance=(scene,a,b)=>Math.hypot(a.x-b.x,a.y-b.y)*scene.grid.distance/scene.grid.size;
const active=effect=>{
  const state=spellTimer(effect);
  if(!state||state.expired||state.nonmagicalPower||effect.disabled||effect.isSuppressed)return null;
  const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  return Number.isFinite(state.endsAt)&&Number.isFinite(now)&&now>=state.endsAt?null:state;
};

async function powers(item){
  const intrinsic=item.getFlag(MODULE_ID,'magicPowers')??[];
  const magicBonus=Number(item.system.bonus_magico)||0;
  const evident=Boolean(item.system.magico||item.flags?.tagmarSync?.magical||magicBonus>0||
    item.getFlag(MODULE_ID,'conjuredWeapon')||item.getFlag(MODULE_ID,'magicFocus'));
  const attached=Array.from(item.actor?.effects??[]).flatMap(effect=>{
    const state=active(effect);
    if(!state||state.weaponEnchantment?.id!==item.id)return [];
    return [{label:effect.name,level:state.effectLevel,instructions:state.note,source:state.source}];
  });
  return [...intrinsic.filter(power=>typeof power?.label==='string').map(power=>({...power})),
    ...(evident?[{label:item.name,level:magicBonus>0?magicBonus:null,instructions:magicBonus>0?
      'Bônus mágico permanente de +'+magicBonus+'.':'Confira as propriedades e a ativação com a mestragem.'}]:[]),...attached]
    .sort((a,b)=>(a.level??1001)-(b.level??1001)||a.label.localeCompare(b.label,'pt-BR'));
}

function withinScope(scene,source,token,range){
  if(range==='vision')return inVision(source,token);
  if(range===1)return edgeDistance(scene,source,token)<=1.001;
  return distance(scene,point(source),point(token))<=range;
}
function members(scene,source,sender,request,range){
  const eligible=scene.tokens.filter(token=>token.object&&token.actor&&(sender.isGM||!token.hidden));
  const chosen=new Set(request.detectionMarked??[]);
  return eligible.filter(token=>token.id===source.id||chosen.has(token.id)&&withinScope(scene,source,token,range));
}

function namedSubject(scene,source,sender,request,query,range,onlyItem=false){
  if(!query)throw Error('Informe o alvo da detecção.');
  const found=[];
  const eligible=members(scene,source,sender,request,range);
  if(!onlyItem)for(const token of scene.tokens){
    if(token.object&&token.actor&&(sender.isGM||!token.hidden)&&withinScope(scene,source,token,range)&&
      (norm(token.name)===norm(query)||token.uuid===query))found.push({token});
  }
  for(const token of eligible)for(const item of token.actor.items){
    if(['Pertence','Combate','Defesa'].includes(item.type)&&(norm(item.name)===norm(query)||item.uuid===query))
      found.push({token,item});
  }
  if(found.length!==1)throw Error('Informe um único alvo no alcance. Marque o portador de um item de outra ficha.');
  return found[0];
}

async function touchesAura(token,source,karma,message){
  if(token.id===source.id||!living(token.actor))return true;
  if(typeof token.actor._rollResistencia!=='function')return false;
  const answer=await spellResistance(token.actor,karma.force,'Magía',{whisper:message.whisper,card:message,token:token});
  return answer?.success===false;
}

async function tokenPowers(token){
  const detected=Array.from(token.actor.effects).flatMap(effect=>{
    const state=active(effect);
    if(!state)return [];
    return [{label:effect.name,level:state.effectLevel,nature:state.magicNature,source:state.source,origin:'encanto atuando no alvo'}];
  });
  for(const item of token.actor.items.filter(row=>['Pertence','Combate','Defesa'].includes(row.type))){
    for(const power of await powers(item))detected.push({...power,label:item.name+' · '+power.label,origin:'objeto portado'});
  }
  return detected.sort((a,b)=>(b.level??0)-(a.level??0)||a.label.localeCompare(b.label,'pt-BR'));
}

async function auraDetail(detail,list){
  if(detail==='minimum'){
    const level=list[0].level;
    return Number.isInteger(level)?'Para investigar o poder, considere o primeiro nível de revelação que cubra '+level+'.':
      'Presença identificada. A mestragem indica o efeito adequado para investigar.';
  }
  if(detail==='presence')return 'Aura mágica detectada.';
  return (await Promise.all((detail==='source'?list:list.slice(0,1)).map(async power=>{
    const origin=power.source?await fromUuid(power.source):null;
    const nature=power.nature??origin?.getFlag(MODULE_ID,'magicNature');
    const school=power.school??origin?.actor?.system.especializacao;
    const displaySchool=typeof school==='string'&&school.trim()?school:'origem a confirmar com a mestragem';
    return detail==='nature'?[nature||'natureza a confirmar com a mestragem',power.origin].filter(Boolean).map(esc).join(' · '):
      [Number.isInteger(power.level)?'Nível '+power.level:'Nível a confirmar',displaySchool].map(esc).join(' · ');
  }))).join(' / ');
}

function inVision(source,token){
  if(source.id===token.id)return true;
  const location=point(token);
  return !source.object.checkCollision(location,{origin:point(source),type:'sight',mode:'any'});
}

async function detectAuras({item,c,source,scene,sender,request,record,message,karma,pay,applyMarker}){
  const profile=c.detection;
  const chosen=record?.subject?namedSubject(scene,source,sender,request,record.subject,profile.scope):null;
  const candidates=chosen?[chosen]:scene.tokens.filter(token=>token.object&&token.actor&&
    withinScope(scene,source,token,profile.scope))
    .map(token=>({token}));
  await message.update({[requestStatus]:'running'});
  await pay(item.actor,karma);
  const found=[];
  for(const {token,item:target} of candidates){
    const available=target?await powers(target):await tokenPowers(token);
    if(!available.length||profile.checkAura!==false&&!await touchesAura(token,source,karma,message))continue;
    found.push('<p>'+esc(target?.name??(token.hidden?'Aura oculta no mapa':token.name))+' · '+await auraDetail(profile.detail,available)+'</p>');
  }
  await applyMarker(item.actor,item,{...c,effectName:'Detecção de Magia',markerKey:message.id,
    effectNote:'A leitura foi enviada no chat.'},source.object,message.id,message.whisper);
  return found.join('')||'<p>Nenhuma aura mágica detectada entre os alvos registrados.</p>';
}

async function revealPowers({item,c,source,scene,sender,request,record,message,karma,pay}){
  const {item:target,token}=namedSubject(scene,source,sender,request,record?.subject,c.detection.scope??2,true);
  const {cap,max}=c.detection;
  const list=(await powers(target)).filter(power=>Number.isInteger(power.level)?power.level<=cap:c.detection.allLevels??(cap===1000)).slice(0,max);
  await message.update({[requestStatus]:'running'});
  await pay(item.actor,karma);
  if(c.detection.checkAura!==false&&!await touchesAura(token,source,karma,message))return '<p>A RM do portador impediu a leitura.</p>';
  return list.map(power=>'<p><strong>'+esc(power.label)+'</strong>'+(
    Number.isInteger(power.level)?' · nível '+power.level:'')+' · '+esc(power.instructions||'Confira a forma de uso com a mestragem.')+'</p>').join('')||
    '<p>Nenhum poder registrado pode ser revelado neste nível.</p>';
}

function wealthFields(scene){
  const possible=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const token of scene.tokens)if(token.actor)possible.set(token.actor.uuid,token.actor);
  return [...possible.values()].flatMap(actor=>Array.from(actor.effects).flatMap(effect=>{
    const field=active(effect)?.hiddenWealth;
    return field?.sceneId===scene.id?[{effect,field}]:[];
  }));
}

function storedMoney(actor,metal){
  const money=Number(actor.system.dinheiro?.[metals[metal]])||0;
  const alternative=Number(actor.getFlag(MODULE_ID,'currency')?.[metal])||0;
  const loose=actor.items.reduce((sum,item)=>{
    if(item.type!=='Pertence'||norm(item.name).match(moneyItem)?.[1]!==metal)return sum;
    const quantity=Number(item.system.quantidade?.value??item.system.quantidade??1);
    return sum+(Number.isFinite(quantity)&&quantity>0?quantity:0);
  },0);
  return Math.max(0,money)+Math.max(0,alternative)+loose;
}

function bearing(scene,origin,destination){
  const direction=['leste','sudeste','sul','sudoeste','oeste','noroeste','norte','nordeste'];
  const index=(Math.round(Math.atan2(destination.y-origin.y,destination.x-origin.x)*4/Math.PI)+8)%8;
  const range=distance(scene,origin,destination);
  return range<1?'junto ao evocador':'aproximadamente '+Math.max(5,Math.round(range/5)*5)+' m a '+direction[index];
}

async function detectWealth({item,c,source,scene,record,message,karma,pay}){
  const metal=norm(record?.subject);
  if(!Object.hasOwn(metals,metal))throw Error('Escolha o metal da moeda que está na mão.');
  await message.update({[requestStatus]:'running'});
  await pay(item.actor,karma);
  const range=c.detection.scope??100,origin=point(source);
  const fields=wealthFields(scene).filter(({field})=>distance(scene,origin,field)<=range+(field.radius??100));
  for(const {effect,field} of fields){
    if(field.report===false)continue;
    const attempts=[...field.attempts??[],{at:game.time.worldTime}];
    await effect.update({['flags.'+MODULE_ID+'.spellTimer.hiddenWealth.attempts']:attempts});
  }
  const found=[],seen=new Set();
  for(const token of scene.tokens){
    if(!token.object||!token.actor||seen.has(token.actor.uuid))continue;
    const location=point(token),amount=storedMoney(token.actor,metal);
    if(distance(scene,origin,location)>range||!amount||
       fields.some(({field})=>distance(scene,field,location)<=(field.radius??100)))continue;
    seen.add(token.actor.uuid);
    const skin=token.getFlag(MODULE_ID,'currencyTouchesSkin')??token.actor.getFlag(MODULE_ID,'currencyTouchesSkin');
    if(c.detection.checkAura!==false&&Array.isArray(skin)&&skin.map(norm).includes(metal)&&!await touchesAura(token,source,karma,message))continue;
    found.push({location,amount});
  }
  const detail=c.detection.detail;
  if(!found.length)return '<p>Presença de '+esc(metal)+' não detectada nos registros ao alcance.</p>';
  if(detail==='presence')return '<p>Presença de '+esc(metal)+' detectada em até '+range+' m.</p>';
  if(detail==='total')return '<p>Total detectado: '+found.reduce((sum,row)=>sum+row.amount,0)+' moeda(s) de '+esc(metal)+'.</p>';
  return found.map(({location})=>'<p>'+esc(metal)+' · '+(detail==='bearing'?bearing(scene,origin,location):
    'posição no mapa ('+Math.round(location.x)+', '+Math.round(location.y)+')')+'.</p>').join('');
}

async function concealWealth({item,c,source,scene,message,karma,pay,applyMarker}){
  await message.update({[requestStatus]:'running'});
  await pay(item.actor,karma);
  const radius=c.detection.scope??100;
  await applyMarker(item.actor,item,{...c,effectName:'Ocultar Riquezas',markerKey:message.id,
    hiddenWealth:{sceneId:scene.id,...point(source),attempts:[],speaker:message.speaker,radius,report:c.detection.report!==false},
    effectNote:'Protege as riquezas em um raio de '+radius+' m. O centro fica no local da evocação.'
  },source.object,message.id,message.whisper);
  return '<p>Riquezas ocultas em um raio de '+radius+' m. Consulte a duração na ficha.</p>';
}

export async function resolveDetection(options){
  if(!options.karma)throw Error('Informe o Karma da evocação.');
  const {kind}=options.c.detection;
  const resolver={aura:detectAuras,reveal:revealPowers,wealth:detectWealth,'hide-wealth':concealWealth}[kind];
  const content=await resolver(options);
  await options.message.update({[requestStatus]:'done',content});
}

export function registerDetections(enqueue,activeGM){
  Hooks.on('updateActiveEffect',(effect)=>{
    const state=spellTimer(effect),field=state?.hiddenWealth;
    if(!activeGM()||!state?.expired||!field||field.report===false||field.reported)return;
    void enqueue(async()=>{
      if(spellTimer(effect)?.hiddenWealth?.reported)return;
      await effect.update({['flags.'+MODULE_ID+'.spellTimer.hiddenWealth.reported']:true});
      const userIds=game.users.filter(user=>user.isGM||effect.parent.testUserPermission(user,'OWNER')).map(user=>user.id);
      await ChatMessage.create({speaker:field.speaker,whisper:userIds,
        content:'<p>Fim de Ocultar Riquezas. As marcas registraram '+field.attempts.length+' tentativa(s) de detecção.</p>'});
    });
  });
}

