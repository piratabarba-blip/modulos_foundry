import {MODULE_ID} from './core.mjs';
import {attackResult} from './cast-rules.mjs';
import {moraleDefense} from './ataque-direcionado.mjs';
import {center} from './resistance-areas.mjs';
import {silenceContains} from './silencio-effects.mjs';
import {spectralOrdinaryImmunity} from './aura-espectral.mjs';

const rank={verde:0,branco:1,amarelo:2,laranja:3,vermelho:4,azul:5,roxo:6,cinza:7};
const difficulty=['','Rotineiro','Fácil','Médio','Difícil','Muito Difícil','Absurdo'];
const excluded=new Set(['MV','DE','DI','EL','DR']);
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const status='flags.'+MODULE_ID+'.castRequest.status';
const immunity='resistedIntimidatingRoar';
const escaped=value=>foundry.utils.escapeHTML(String(value));

function candidate(token,sender,source,scene,c){
  const actor=token.actor;
  const category=actor?.flags?.tagmarSync?.categoryCode;
  const kind=fold(actor?.getFlag(MODULE_ID,'creatureKind')??actor?.system.categoria??actor?.system.tipo_criatura);
  if(!actor||actor.uuid===source.actor.uuid||actor.statuses.has(CONFIG.specialStatusEffects?.DEFEATED??'dead'))return false;
  if(token.hidden&&!sender.isGM)return false;
  if(!c.intimidatingRoar.editable&&(excluded.has(category)||spectralOrdinaryImmunity(actor)||
      /drag|demon|elemental|divin|mort[oa].viv|sem mente|construct/u.test(kind)))return false;
  if(!c.intimidatingRoar.editable&&actor.getFlag(MODULE_ID,immunity)||actor.statuses.has('deaf')||actor.statuses.has('deafened')||silenceContains(scene,token))return false;
  if(c.intimidatingRoar.animalOnly&&category!=='AN'&&!/animal|fera/u.test(kind))return false;
  const a=center(source),b=center(token),scale=scene.grid.size/scene.grid.distance;
  return a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<=c.intimidatingRoar.radius*scale;
}

export async function resolveIntimidatingRoar({item,c,request,source,scene,sender,message,karma,pay,applyMarker}){
  const rule=c.intimidatingRoar;
  const amount=rule.choose===false?rule.difficulty:request.amount??3;
  if(!Number.isInteger(amount)||!difficulty[amount])throw Error('Selecione uma dificuldade válida de Moral.');
  if(silenceContains(scene,source))throw Error('O Rugido Intimidador precisa ser ouvido.');
  const unchecked=new Set((request.record?.subject??'').split(',').map(fold).filter(Boolean));
  const seen=new Set();
  const targets=scene.tokens.filter(token=>{
    if(!candidate(token,sender,source,scene,c)||seen.has(token.actor.uuid)||unchecked.has(fold(token.name)))return false;
    seen.add(token.actor.uuid);
    return rule.test===false||Number.isInteger(moraleDefense(token.actor));
  });
  await message.update({[status]:'running'});
  if(karma)await pay(item.actor,karma);
  for(const token of targets){
    const actor=token.actor;
    const whisper=token.hidden?game.users.filter(user=>user.isGM).map(user=>user.id):[...message.whisper];
    if(rule.test!==false){
      const roll=await new Roll('1d20').evaluate();
      const result=attackResult(game.tagmar.tabela_resol,moraleDefense(actor),roll.total,0);
      const passed=rank[result.color]>=amount;
      await roll.toMessage({speaker:ChatMessage.getSpeaker({actor,token}),whisper,
        flavor:escaped(item.name+' · Moral '+difficulty[amount]+' · '+(passed?'Resistiu':rule.avoid?'Evita a região':'Em fuga'))});
      if(passed){
        if(!rule.editable&&Number(actor.system.atributos?.INT)>0)await actor.setFlag(MODULE_ID,immunity,true);
        continue;
      }
    }
    await applyMarker(actor,item,{
      effectName:item.name+' '+c.reviewedLevel+' · '+(rule.avoid?'evita a região':'em fuga'),reviewedLevel:c.reviewedLevel,
      markerKey:'rugido-intimidador',
      ...(rule.editable?{duration:c.duration,unit:c.unit,effectCondition:c.effectCondition,
        blocksWeaponAttacks:rule.blockAttack,blocksSpells:rule.blockMagic,blocksTraining:rule.blockTraining}
        :{effectCondition:'Até a mestragem encerrar o efeito',...(rule.avoid?{}:{blocksWeaponAttacks:true,blocksSpells:true,blocksTraining:true})}),
      ...(rule.frightened===false?{}:{conditionStatus:rule.editable&&!CONFIG.statusEffects.some(s=>s.id==='frightened')?'fear':'frightened'}),
      effectNote:rule.avoid?'Evita a região do rugido e o contato direto com o rastreador.':'Foge afastando-se da origem do rugido. A mestragem conduz a fuga.'
    },token.object??token,message.id,whisper);
  }
  await message.update({[status]:'done',content:'<p><strong>'+escaped(item.name)+' '+c.reviewedLevel+
    '</strong> · '+escaped(rule.animal)+' · '+rule.radius+' m · Karma gasto '+(karma?.spent??0)+'.</p>'});
}
