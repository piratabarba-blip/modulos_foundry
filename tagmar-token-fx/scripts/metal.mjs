import {MODULE_ID} from './core.mjs';
import {center} from './resistance-areas.mjs';
import {isAsh} from './toque-magma.mjs';
import {grantTemporaryAbsorption} from './armor-repair.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const arms=item=>item.type==='Combate'&&Boolean(item.system.tipo)&&item.system.tipo!=='MAG'&&!isAsh(item);

function options(token,config){
  const actor=token.actor;
  if(!actor)return [];
  const id=token.id,rows=[];
  if(actor.type==='NPC')rows.push({key:id+':golem',label:token.name+' · golem de metal'});
  for(const item of actor.items){
    if(config.weapon&&arms(item)||item.type==='Defesa')
      rows.push({key:id+':'+item.id,label:token.name+' · '+item.name});
  }
  return rows;
}

export function metalFields(item,rule,escape){
  if(!rule.metalStrength)return '';
  const sources=[...canvas.tokens.controlled].filter(t=>t.actor?.uuid===item.actor.uuid);
  const candidates=new Map([...sources,...game.user.targets].map(t=>[t.id,t]));
  const rows=[...candidates.values()].flatMap(token=>options(token,rule.metalStrength));
  return '<label>Equipamentos ou golens de metal (até '+rule.metalStrength.limit+')'+
    '<select multiple data-metal-targets size="5">'+rows.map(row=>'<option value="'+escape(row.key)+'">'+escape(row.label)+'</option>').join('')+
    '</select></label>';
}

export function readMetalTargets(row){
  return [...(row.querySelector('[data-metal-targets]')?.selectedOptions??[])].map(option=>option.value);
}

function validateTargets(scene,source,choice,config,sender){
  if(!Array.isArray(choice)||!choice.length||choice.length>config.limit||new Set(choice).size!==choice.length)
    throw Error('Escolha até '+config.limit+' equipamentos ou golens distintos.');
  const scale=scene.grid.size/scene.grid.distance,origin=center(source),seen=new Set();
  return choice.map(value=>{
    const [id,key,extra]=typeof value==='string'?value.split(':'):[];
    const token=scene.tokens.get(id),actor=token?.actor,point=token&&center(token);
    if(extra!==undefined||!actor||!point||!origin||token.hidden&&!sender.isGM&&token.id!==source.id||
       Math.hypot(point.x-origin.x,point.y-origin.y)>scale+0.001)
      throw Error('Cada alvo deve estar ao alcance do toque na mesma cena.');
    const kind=key==='golem'&&actor.type==='NPC'?'golem':actor.items.get(key)?.type==='Defesa'?'defense':'weapon';
    const item=kind==='golem'?null:actor.items.get(key),identity=actor.uuid+':'+key;
    if(seen.has(identity)||actor.effects.some(effect=>!effect.disabled&&!timer(effect)?.expired&&timer(effect)?.metalKey===key))
      throw Error('Cada equipamento ou golem pode receber um Fortalecimento Metálico por vez.');
    if(kind==='weapon'&&(!item||!arms(item)||!config.weapon))throw Error('Arma inválida para este nível.');
    seen.add(identity);
    return {actor,token,item,kind,key};
  });
}

export async function resolveMetalStrength({item,c,scene,source,choices,message,karma,sender,applyMarker,pay}){
  if(!karma)throw Error('Confirme o Karma de Fortalecimento Metálico.');
  const config=c.metalStrength,targets=validateTargets(scene,source,choices,config,sender);
  const status='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[status]:'running'});
  try{
    await pay(item.actor,karma);
    for(const {actor,token,item:equipment,kind,key} of targets){
      const armor=kind==='defense',golem=kind==='golem';
      const bonus=armor?[{attribute:'ABS',value:config.abs},...(config.defense?[{attribute:'DEF',value:config.defense}]:[])]:
        golem?[{attribute:'EF',value:config.ef}]:[];
      const damage=golem?config.golemDamage:kind==='weapon'?config.weapon:0;
      const name=equipment?.name??token.name;
      await applyMarker(actor,item,{...c,effectName:item.name+' '+c.reviewedLevel+' · '+name,
        useKey:'fortalecimento-metalico:'+key,metalKey:key,
        resourceMode:'bonuses',bonuses:bonus,temporaryEF:golem?config.ef:0,strictTemporaryEF:golem,
        ...(armor?{metalDefenseItem:key}:{}),
        ...(damage?{attackAugment:{damage,...(equipment?{weaponId:equipment.id}:{})}}:{})
      },token.object,message.id,message.whisper,{castKarma:karma.spent});
      if(armor){
        const effect=actor.effects.find(e=>!e.disabled&&timer(e)?.metalKey===key);
        await grantTemporaryAbsorption(actor,equipment,effect,config.abs);
      }
    }
    await message.update({[status]:'done',content:'<p>Fortalecimento Metálico · '+targets.length+' alvo(s) por vinte rodadas.</p>'});
    return [...new Map(targets.map(({token})=>[token.id,token.object])).values()].filter(Boolean);
  }catch(error){
    await message.update({[status]:'interrupted',content:'<p>Confira o Karma e os alvos já fortalecidos antes de repetir.</p>'});
    throw error;
  }
}
