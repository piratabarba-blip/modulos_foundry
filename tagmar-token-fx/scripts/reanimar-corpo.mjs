import {MODULE_ID} from './core.mjs';
import {sacrificeBodyUnavailable} from './sacrificio-vital.mjs';
import {reducedByCruine} from './milagres-decisao.mjs';
import {changeTokenActor} from './token-actor-lifecycle.mjs';
import {transformationState} from './transformation.mjs';

const flag='reanimatedCorpse';
const used='reanimationSpent';
const status='flags.'+MODULE_ID+'.castRequest.status';
const esc=value=>foundry.utils.escapeHTML(String(value));
const fields=actor=>actor?.type==='NPC'?{ef:'ef_npc',eh:'eh_npc'}:{ef:'ef',eh:'eh'};
const defeated=()=>CONFIG.specialStatusEffects?.DEFEATED??'dead';
const retained={Combate:'combat',Habilidade:'skills',Magia:'spells',Tecnica_Combate:'techniques'};
const ends=actor=>actor?.statuses?.has(defeated())||actor?.system?.[fields(actor).ef]?.value<=-16;

function prepareBody(target,owner,fx){
  const body=target.actor,data=body.toObject(),{ef,eh}=fields(body);
  if(!['NPC','Personagem'].includes(body.type)||!Number.isFinite(body.system[ef]?.max)||body.system[ef].max<=0||
    !Number.isFinite(body.system[eh]?.max)||body.system[eh].max<0)throw Error('Confira a EF e a EH máximas na ficha do corpo.');
  for(const key of ['_id','_stats','folder','sort','ownership'])delete data[key];
  data.name=target.name+' (Reanimado)';
  data.ownership={default:0,[owner.id]:CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER};
  data.system[ef]={...data.system[ef],value:body.system[ef].max};
  const heroism=Math.floor(body.system[eh].max*(fx?.heroism??50)/100);
  data.system[eh]={...data.system[eh],value:heroism,max:heroism};
  data.flags??={};
  delete data.flags[MODULE_ID];
  data.effects=(data.effects??[]).filter(effect=>!effect.flags?.[MODULE_ID]?.spellTimer&&
    !(effect.statuses??[]).some(name=>[defeated(),'unconscious','sleep'].includes(name)));
  data.items=(data.items??[]).map(item=>{
    if(Object.hasOwn(retained,item.type)&&Number.isFinite(Number(item.system?.nivel)))
      item.system.nivel=Math.trunc(Number(item.system.nivel)*(fx?.[retained[item.type]]??50)/100);
    if(item.flags?.[MODULE_ID])delete item.flags[MODULE_ID].activeJb2a;
    return item;
  });
  return data;
}

export async function reanimateCorpse({item,c,scene,target,sender,record,message,karma,pay}){
  const body=target?.actor,owner=item.actor;
  if(!karma)throw Error('Informe o Karma do ritual.');
  if(!body||!ends(body)||target.hidden&&!sender.isGM||body.uuid===owner.uuid)
    throw Error('Marque o corpo falecido de outra criatura.');
  const fx=c.reviveFx;
  if(!fx&&sacrificeBodyUnavailable(body))throw Error('O corpo foi levado por Selimom.');
  if(!fx&&reducedByCruine(body))throw Error('As cinzas do veredicto de Cruine não podem ser reanimadas.');
  if(transformationState(target))throw Error('Encerre a transformação antes de preparar o corpo.');
  if(body.getFlag(MODULE_ID,flag)||target.getFlag(MODULE_ID,used)||target.actorLink&&body.getFlag(MODULE_ID,used))
    throw Error('Este corpo já foi usado em uma reanimação.');
  const raw=record?.subject?.trim().replace(',','.'),hours=Number(raw);
  if(!fx&&(!/^\d+(?:\.\d+)?$/u.test(raw)||!Number.isFinite(hours)||hours>c.reanimateHours))
    throw Error('O corpo precisa ter morrido há no máximo '+c.reanimateHours+' horas.');
  const active=game.actors.filter(actor=>{
    const entry=actor.getFlag(MODULE_ID,flag);
    return entry?.caster===owner.uuid&&!entry.ended&&!ends(actor);
  });
  const cap=fx?.cap??3;
  if(cap&&active.length>=cap)throw Error('Limite de reanimados atingido: '+cap+'.');
  const gold=owner.system.dinheiro?.mo,price=fx?(fx.charge?fx.gold:0):c.reviewedLevel;
  if(price&&(!Number.isFinite(gold)||gold<price))throw Error('O ritual exige '+price+' moeda(s) de ouro.');
  const data=prepareBody(target,sender,fx);
  for(const user of game.users)if(!user.isGM&&owner.testUserPermission(user,'OWNER'))data.ownership[user.id]=CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
  const old={actorId:target.actorId,actorLink:target.actorLink,name:target.name,
    delta:target.delta?.toObject()??{},flags:foundry.utils.deepClone(target.flags??{})};
  const nextFlags=foundry.utils.deepClone(old.flags);
  (nextFlags[MODULE_ID]??={})[used]=true;
  const info={caster:owner.uuid,sceneId:scene.id,tokenId:target.id,original:body.uuid,ended:false};
  data.flags[MODULE_ID]={[flag]:info};
  await message.update({[status]:'running'});
  const revived=await Actor.create(data,{renderSheet:false});
  try{
    if(target.actorLink)await body.setFlag(MODULE_ID,used,true);
    await changeTokenActor(target,()=>target.update({
      actorId:revived.id,actorLink:true,name:data.name,delta:{},flags:nextFlags
    },{recursive:false,diff:false}));
    if(target.actorId!==revived.id)throw Error('O corpo não recebeu a ficha reanimada.');
    await pay(owner,karma,price?{'system.dinheiro.mo':gold-price}:{});
  }catch(error){
    if(target.actorId===revived.id){
      await changeTokenActor(target,()=>target.update(old,{recursive:false,diff:false}));
    }
    if(old.actorLink)await body.unsetFlag(MODULE_ID,used);
    if(target.actorId!==revived.id)await revived.delete();
    throw error;
  }
  await message.update({[status]:'done',content:'<p>'+esc(revived.name)+
    (fx?' voltou à cena. Mantém '+fx.heroism+'% da EH, '+fx.combat+'% de combate, '+fx.skills+'% das habilidades, '+fx.techniques+'% das técnicas e '+fx.spells+'% das magias.</p>':
    ' obedece ao evocador, sem as lembranças de antes da morte. EH e níveis de armas, habilidades, técnicas e magias foram reduzidos à metade.</p>')});
}

export function registerReanimated(enqueue,activeGM){
  const check=actor=>{
    if(!activeGM()||!ends(actor))return;
    const state=actor.getFlag(MODULE_ID,flag);
    if(!state||state.ended)return;
    void enqueue(async()=>{
      const current=actor.getFlag(MODULE_ID,flag);
      if(!current||current.ended||!ends(actor))return;
      await actor.setFlag(MODULE_ID,flag,{...current,ended:true});
    });
  };
  Hooks.on('updateActor',check);
  Hooks.on('createActiveEffect',effect=>check(effect.parent));
}

