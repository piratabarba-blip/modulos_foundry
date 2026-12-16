import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID,edgeDistance} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {isOrdinaryWeapon} from './regeneracao.mjs';

const status='flags.'+MODULE_ID+'.castRequest.status';
const esc=value=>foundry.utils.escapeHTML(String(value));
const key=value=>String(value??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const distance=(scene,a,b)=>Math.hypot(a.object.center.x-b.object.center.x,a.object.center.y-b.object.center.y)*scene.grid.distance/scene.grid.size;
const detectable=(token,sender)=>token?.object&&token.actor&&(sender.isGM||!token.hidden);

function state(actor){
  return Array.from(actor?.effects??[]).flatMap(effect=>{
    const timer=effect.getFlag(MODULE_ID,'spellTimer');
    if(!timer?.phaseOutState||effect.disabled||effect.isSuppressed||timer.expired)return [];
    const now=timer.clock==='world'?game.time.worldTime:calendarNow(game);
    return Number.isFinite(now)&&now<timer.endsAt?[timer.phaseOutState]:[];
  });
}

export function phaseItemAccess(item,actor=item.actor){
  const phase=state(item.actor).find(entry=>entry.kind==='item'&&entry.itemUuid===item.uuid);
  if(!phase)return true;
  const immaterial=actor?.effects?.some(effect=>{
    const timer=effect.getFlag(MODULE_ID,'spellTimer');
    const now=timer?.clock==='world'?game.time.worldTime:calendarNow(game);
    return !effect.disabled&&!timer?.expired&&Number.isFinite(now)&&timer?.endsAt>now&&timer?.immaterialForm?.weaponIn==='ordinary';
  })||state(actor).some(entry=>entry.kind==='construct');
  const gloves=actor?.items?.some(item=>item.type==='Pertence'&&/\bluvas? m[áa]gicas?\b/i.test(item.name));
  if(phase.edited)return Boolean(!phase.access||immaterial||phase.owner&&actor?.uuid===phase.caster||phase.gloves&&gloves);
  return Boolean(immaterial||(phase.restricted?actor?.uuid===phase.caster:gloves));
}

export function assertPhaseItemUse(item){
  if(!phaseItemAccess(item))throw Error('Esvaecimento impede manipular este item na forma material.');
  if(item.type==='Combate'&&state(item.actor).some(entry=>entry.kind==='construct'&&entry.outgoing!==false))
    throw Error('A criatura esvaecida não consegue causar dano enquanto intangível.');
}

function harms(item,c){
  return item.type==='Combate'&&!item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode||
    c.resolution==='attack'&&!c.healing||c.damage>0||c.ehLoss>0||c.directEF>0||c.selfDamage>0;
}
export function phaseDamageBlocked(item,target,c,augments=[]){
  if(!harms(item,c))return false;
  const phases=state(target);
  return phases.some(entry=>entry.kind==='construct'&&entry.incoming!==false||entry.kind==='prop'&&entry.protect!==false&&(item.type!=='Combate'||isOrdinaryWeapon(item,augments)));
}
export function phasePreventDamage(item,c){
  if(harms(item,c)&&state(item.actor).some(entry=>entry.kind==='construct'&&entry.outgoing!==false)&&!c.healing)
    throw Error('A criatura esvaecida não consegue causar dano enquanto intangível.');
}

function weightOf(doc){
  const raw=String(doc.system?.peso??'').trim().replace(',','.');
  const value=/^(\d+(?:\.\d+)?)\s*(kg|g)?$/i.exec(raw);
  return value?Number(value[1])/(key(value[2])==='g'?1000:1):NaN;
}

function selectSubject(profile,query,scene,source,sender,request){
  if(profile.edited){
    const marked=[...new Set(request.phaseCarriers??[])].map(id=>scene.tokens.get(id)).filter(t=>detectable(t,sender));
    const near=t=>profile.reach===null||edgeDistance(scene,source,t)<=profile.reach+0.00001;
    if(profile.kind!=='item'){
      if(marked.length!==1)throw Error('Marque um alvo no mapa.');
      if(!near(marked[0]))throw Error('Confira o alcance do efeito.');
      const token=marked[0];
      return {token,actor:token.actor,object:token.actor};
    }
    const carriers=[...new Map([source,...marked.filter(near)].map(t=>[t.actor.uuid,t])).values()];
    const found=carriers.flatMap(token=>token.actor.items.filter(i=>['Pertence','Combate','Defesa'].includes(i.type)&&
      (i.id===query||i.uuid===query||key(i.name)===key(query))).map(object=>({object,actor:token.actor,token})));
    if(found.length!==1)throw Error('Indique um único item e confira o alcance do portador marcado.');
    return found[0];
  }
  if(profile.kind==='item'){
    const carriers=(request.phaseCarriers??[]).map(id=>scene.tokens.get(id)).filter(token=>
      detectable(token,sender)&&distance(scene,source,token)<=2.00001);
    const actors=[...new Map([source,...carriers].map(token=>[token.actor.uuid,token.actor])).values()];
    const candidates=actors.flatMap(actor=>actor.items.filter(item=>['Pertence','Combate','Defesa'].includes(item.type)&&
      (item.uuid===query||key(item.name)===key(query))));
    if(candidates.length!==1)throw Error('Indique um único item na ficha do evocador ou de um portador ao toque.');
    return {actor:candidates[0].actor,object:candidates[0]};
  }
  const tokens=scene.tokens.filter(token=>detectable(token,sender)&&token.actor.type==='NPC'&&
    token.id!==source.id&&key(token.name)===key(query)&&distance(scene,source,token)<=2.00001);
  if(tokens.length!==1)throw Error('Indique um único token de objeto ou criatura artificial ao toque.');
  return {actor:tokens[0].actor,object:tokens[0].actor,token:tokens[0]};
}

export async function applyPhaseOut({item,c,source,scene,sender,record,message,request,karma,pay,applyMarker}){
  if(!karma)throw Error('Informe o Karma de Esvaecimento.');
  const profile=c.phaseOut,level=c.reviewedLevel;
  const {actor,object,token}=selectSubject(profile,record?.subject,scene,source,sender,request);
  const weight=weightOf(object);
  if(!profile.edited&&!(weight>0&&weight<=profile.kg))throw Error('Confira o peso registrado do alvo. Máximo neste nível: '+profile.kg+' kg.');
  const phase={...(profile.edited?profile:{}),kind:profile.kind,caster:item.actor.uuid,itemUuid:profile.kind==='item'?object.uuid:null,restricted:level>=9&&profile.kind!=='construct'};
  if(state(actor).some(entry=>entry.kind===phase.kind&&entry.itemUuid===phase.itemUuid))throw Error('O alvo já está sob Esvaecimento.');
  await message.update({[status]:'running'});
  try{
    await pay(item.actor,karma);
    if(profile.edited?profile.test:profile.kind==='construct'||profile.kind==='prop'&&Number(actor.system.rm)>0){
      const save=await spellResistance(actor,profile.force||karma.force,'Magía',{whisper:message.whisper,card:message});
      if(save?.success!==false){
        await message.update({[status]:'done',content:'<p>'+esc(object.name)+' · '+(save?.success?'passou na RM.':'Confira a RM na mesa.')+'</p>'});
        return;
      }
    }
    await applyMarker(actor,item,{...c,markerKey:'esvaecimento-'+(phase.itemUuid??token.id),
      phaseOutState:phase,effectName:'Esvaecimento '+level+' · '+object.name,
      effectNote:profile.edited?c.effectNote:profile.kind==='construct'?'Sem causar ou sofrer dano. A criatura não sofre os efeitos da gravidade.':
        'Só armas mágicas danificam o objeto. Não pode ser transportado dentro de recipientes. '+
          (phase.restricted?'Só o alquimista evocador pode interagir sem assumir forma intangível.':'Interação exige forma intangível ou luvas mágicas.')
    },token?.object,message.id,message.whisper,{castKarma:karma.spent});
    await message.update({[status]:'done',content:'<p>'+esc(object.name)+' está intangível. A duração foi registrada em Efeitos.</p>'});
  }catch(error){
    await message.update({[status]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
  }
}

