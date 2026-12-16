import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {calendarNow} from './timers.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';
import {createConjuredWeapons,pruneConjuredWeapons} from './conjured-weapon.mjs';

const key='metalLimbs';
const track='flags.'+MODULE_ID+'.spellTimer';
const status='flags.'+MODULE_ID+'.castRequest.status';
const timer=effect=>effect?.getFlag(MODULE_ID,'spellTimer');
const clock=state=>state.clock==='world'?game.time.worldTime:calendarNow(game);
const esc=value=>foundry.utils.escapeHTML(String(value));
const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const partsForFull=new Set(['Cabeça','Tronco','Membros']);
const catalog={
  Faca:'c125526d46fe2cdb',Punhal:'199a51f49021ae3c','Gládio':'7dc3d1389dba7bbc','Lança Leve':'a1a0f40d9bc5f0b0',
  'Martelo de Guerra':'fcdd335ed6d693fa','Lança de Guarda':'88ae1204ae1fe5ee','Machado de Guerra':'cc476d94ad594317',
  'Maça de Armas':'2a551f43d2454119','Marreta de Guerra':'b8d43a6beb2a0d3f',Espada:'a6e2f645f543f0c5',
  Cimitarra:'00f2ecb9145a6078','Maça':'6981d0d58411cf40'
};

export const isMetalLimbSpell=item=>item?.type==='Magia'&&normalize(item.name)==='membros metalicos'&&
  spellFingerprint(item.system.efeito?.trim()||item.system.descricao)==='2273:3ead5e1323431365';

function marks(actor){
  return actor?.effects.filter(effect=>{
    const state=timer(effect);
    return state?.[key]&&!effect.disabled&&!effect.isSuppressed&&!state.expired&&clock(state)<state.endsAt;
  })??[];
}

export function metalClimbBonus(item){
  if(item?.type!=='Habilidade'||!['escalar','escalar superficies'].includes(normalize(item.name))&&
      item.getFlag(MODULE_ID,'requiresAnchoring')!==true)return 0;
  const mark=marks(item.actor).find(effect=>timer(effect)[key].climb);
  return mark?(timer(mark)[key].climbAdjustment??3):0;
}

async function weaponAttack(name,actor){
  const book=game.packs.get(game.system.id+'.criando-fichas-t3er');
  const weapon=await book?.getDocument(catalog[name]);
  if(weapon?.type!=='Combate'||weapon.name!==name)throw Error('A arma de referência da ficha não está disponível no compêndio.');
  const {tipo,bonus,bonus_dano,def_l,def_m,def_p,forca_min,dano_base}=weapon.system;
  const damage=[100,75,50,25].map(value=>dano_base?.['d'+value]);
  if(damage.some(value=>!Number.isFinite(value)))throw Error('Confira a tabela-base de '+name+'.');
  const equivalent=actor.type==='NPC'?actor.items.find(item=>item.type==='Combate'&&item.system.tipo===tipo&&normalize(item.name)===normalize(name)):null;
  const weaponProfile={tipo,bonus,def_l,def_m,def_p,forca_min,npcRank:Number(equivalent?.system.nivel)||0};
  return {label:name,range:2,allowUntrained:true,mundane:true,weaponProfile,damage,bonusDamage:bonus_dano||'FOR'};
}

async function refreshFullArmor(actor,item,c,token,message,applyMarker){
  const armor=marks(actor).filter(effect=>partsForFull.has(timer(effect)[key].part));
  const full=actor.effects.find(effect=>timer(effect)?.useKey==='membros-metalicos-corpo');
  if(armor.length!==3){if(full)await full.delete();return;}
  const left=Math.min(...armor.map(effect=>timer(effect).endsAt-clock(timer(effect))));
  if(!(left>0))return;
  await applyMarker(actor,item,{...c,effectName:'Membros Metálicos · corpo inteiro',markerKey:'metal-body',
    useKey:'membros-metalicos-corpo',duration:left,unit:'seconds',resourceMode:'bonuses',
    bonuses:[{attribute:'AGI',value:c.metalLimbs?.metalAgility??-3}],blocksSpells:false},token,message.id,message.whisper);
}

export async function resolveMetalLimbs({item,c,scene,source,ids,sender,record,message,karma,pay,applyMarker}){
  const rule=c.metalLimbs,actor=item.actor,level=c.reviewedLevel;
  if(rule.kind==='stop'){
    const effects=marks(actor);
    if(!effects.length)throw Error('A ficha não tem nenhum Membro Metálico ativo.');
    await message.update({[status]:'running'});
    for(const effect of effects){
      const state=timer(effect),seconds=Math.min(15*(rule.releaseTurns??1),state.endsAt-clock(state));
      if(seconds>0)await effect.update({[track+'.endsAt']:clock(state)+seconds,
        'duration.startTime':game.time.worldTime,'duration.seconds':seconds});
    }
    await refreshFullArmor(actor,item,c,source.object,message,applyMarker);
    await message.update({[status]:'done',content:'<p>A transformação será encerrada em até '+(rule.releaseTurns??1)+' rodada(s).</p>'});
    return;
  }
  if(marks(actor).some(effect=>timer(effect).blocksSpells))throw Error('Encerre primeiro os membros superiores transformados.');
  const token=scene.tokens.get(ids[0]),target=token?.actor;
  if(!target||!['NPC','Personagem'].includes(target.type))throw Error('Escolha uma ficha para receber a transformação.');
  if(!karma)throw Error('Informe o Karma da evocação.');
  const subject=record.subject,options=rule.options??[];
  if(!options.includes(subject))throw Error('A forma escolhida não pertence a este nível.');
  const [part,form]=subject.split(' · '),armor=level===10;
  const current=marks(target);
  if(armor&&current.some(effect=>timer(effect)[key].part===part))throw Error(part+' já está metalizado.');
  const block=rule.releaseTurns==null&&/^(?:Dedos|Mãos?|Braços?|Membros)/u.test(part);
  const data={...c,blocksSpells:block,temporaryEF:armor?(rule.metalEF??50):0,strictTemporaryEF:armor,
    ...(armor?{resourceMode:'bonuses',bonuses:[{attribute:'EF',value:rule.metalEF??50}]}:{}),
    effectName:'Membros Metálicos · '+part,markerKey:message.id,useKey:armor?'metal-limb-'+normalize(part):'metal-limb-shape',
    effectNote:armor?'+'+(rule.metalEF??50)+' EF pelo membro ou região metalizada.':'Articulação limitada. As formas de arma são mundanas.'};
  const attack=form&&form!=='Objeto de precisão'?await weaponAttack(form,target):null;
  if(attack&&rule.metalReach!=null){
    attack.range=rule.metalReach;
    attack.damage=attack.damage.map((base,i)=>Math.max(0,base+rule['metal'+[100,75,50,25][i]]));
  }
  if(rule.resist&&target.uuid!==actor.uuid&&typeof target._rollResistencia!=='function')
    throw Error('Confira a RM da ficha tocada.');
  await message.update({[status]:'running'});
  if(rule.resist&&target.uuid!==actor.uuid){
    const outcome=await spellResistance(target,karma.force,'Magía',{whisper:message.whisper,card:message});
    if(typeof outcome?.success!=='boolean')throw Error('O sistema não retornou a RM.');
    if(outcome.success){
      await pay(actor,karma);
      await message.update({[status]:'done',content:'<p>'+esc(token.name)+' passou na RM.</p>'});
      return;
    }
  }
  const payment=()=>pay(actor,karma);
  if(attack)await createConjuredWeapons(target,item,{...data,armament:{attacks:[attack]}},null,message.id,message.whisper,applyMarker,payment,karma.force);
  else{
    await applyMarker(target,item,data,token.object,message.id,message.whisper);
    try{await payment();}
    catch(error){
      const marker=target.effects.find(effect=>timer(effect)?.markerKey===message.id);
      if(marker)await marker.delete();
      throw error;
    }
  }
  const marker=target.effects.find(effect=>timer(effect)?.markerKey===message.id&&effect.origin===item.uuid);
  if(!marker)throw Error('A transformação foi aplicada sem o marcador esperado.');
  await marker.update({[track+'.'+key]:{part,level,climbAdjustment:rule.climbAdjustment??3,climb:level===1&&part==='Dedos'}});
  if(!armor){
    const others=current.filter(effect=>effect.id!==marker.id&&timer(effect)[key].level!==10&&target.effects.has(effect.id));
    if(others.length){await target.deleteEmbeddedDocuments('ActiveEffect',others.map(effect=>effect.id));await pruneConjuredWeapons(target);}
  }
  await refreshFullArmor(target,item,c,token.object,message,applyMarker);
  await message.update({[status]:'done',content:'<p>'+esc(token.name)+' · '+esc(subject)+' por '+c.duration+' rodadas.</p>'});
}
