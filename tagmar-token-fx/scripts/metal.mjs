import {MODULE_ID,edgeDistance} from './core.mjs';
import {isAsh} from './toque-magma.mjs';
import {grantTemporaryAbsorption} from './armor-repair.mjs';

const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const arms=item=>item.type==='Combate'&&Boolean(item.system.tipo)&&item.system.tipo!=='MAG'&&!isAsh(item);

function options(token,config){
  const actor=token.actor;
  if(!actor)return [];
  const id=token.id,rows=[];
  if(config.ef||config.golemDamage)rows.push({key:id+':golem',label:token.name+' · criatura'});
  for(const item of actor.items){
    if(config.weapon&&arms(item)||(config.abs||config.defense)&&item.type==='Defesa')
      rows.push({key:id+':'+item.id,label:token.name+' · '+item.name});
  }
  return rows;
}

export function metalFields(item,rule,escape){
  if(!rule.metalStrength)return '';
  const sources=[...canvas.tokens.controlled].filter(t=>t.actor?.uuid===item.actor.uuid);
  const candidates=new Map([...sources,...game.user.targets].map(t=>[t.id,t]));
  const rows=[...candidates.values()].flatMap(token=>options(token,rule.metalStrength));
  return '<label>Equipamentos ou criaturas (até '+rule.metalStrength.limit+')'+
    '<select multiple data-metal-targets size="5">'+rows.map(row=>'<option value="'+escape(row.key)+'">'+escape(row.label)+'</option>').join('')+
    '</select></label>';
}

export function readMetalTargets(row){
  return [...(row.querySelector('[data-metal-targets]')?.selectedOptions??[])].map(option=>option.value);
}

function validateTargets(scene,source,choice,config,sender){
  if(!Array.isArray(choice)||!choice.length||choice.length>config.limit||new Set(choice).size!==choice.length)
    throw Error('Escolha até '+config.limit+' equipamentos ou criaturas distintos.');
  const range=config.range===undefined?1:config.range,seen=new Set();
  return choice.map(value=>{
    const [id,key,extra]=typeof value==='string'?value.split(':'):[];
    const token=scene.tokens.get(id),actor=token?.actor;
    if(extra!==undefined||!actor||!source||token.hidden&&!sender.isGM&&token.id!==source.id||
       range!=null&&edgeDistance(scene,source,token)>range+0.001)
      throw Error('Cada alvo deve estar na cena e dentro do alcance configurado.');
    const kind=key==='golem'?'golem':actor.items.get(key)?.type==='Defesa'?'defense':'weapon';
    if(kind==='golem'&&!config.ef&&!config.golemDamage||kind==='defense'&&!config.abs&&!config.defense)
      throw Error('Selecione um alvo com bônus neste nível.');
    const item=kind==='golem'?null:actor.items.get(key),identity=actor.uuid+':'+key;
    if(seen.has(identity)||actor.effects.some(effect=>!effect.disabled&&!timer(effect)?.expired&&timer(effect)?.metalKey===key))
      throw Error('Cada equipamento ou criatura pode receber um Fortalecimento Metálico por vez.');
    if(kind==='weapon'&&(!item||!arms(item)||!config.weapon))throw Error('Arma inválida para este nível.');
    seen.add(identity);
    return {actor,token,item,kind,key};
  });
}

export async function resolveVitalKit({item,c,record,token,message,karma,pay,applyMarker}){
  const actor=token?.actor,profile=c.vitalKit,owner=item.actor;
  const text=String(record?.subject??'').trim(),fold=value=>value.normalize('NFC').toLocaleLowerCase('pt-BR');
  if(!actor||!karma||!text)throw Error('Marque a ficha do doador e indique o equipamento.');
  const matches=profile.manual?[]:actor.items.filter(row=>(profile.weapon?row.type==='Combate':row.type==='Defesa')&&
    (row.id===text||row.uuid===text||fold(row.name)===fold(text)));
  if(!profile.manual&&matches.length!==1)throw Error('Indique um equipamento pelo ID ou pelo nome exato na ficha marcada.');
  const gear=matches[0],armor=gear&&!profile.weapon,ef=actor.type==='NPC'?'ef_npc':'ef';
  const value=actor.system[ef]?.value,coins=Number(owner.system.dinheiro?.mo);
  if(profile.gold&&!(coins>=profile.gold))throw Error('Confira o ouro do evocador para o rito.');
  if(profile.ef&&!Number.isFinite(value))throw Error('Confira a EF do doador.');
  if(armor&&!Number.isFinite(actor.system.absorcao?.value))throw Error('Confira a absorção da ficha.');
  const name=gear?.name??text,mark='vital-kit:'+(gear?.id??'mesa:'+fold(text));
  const previous=actor.effects.filter(e=>timer(e)?.markerKey===mark);
  const bonuses=armor?[{attribute:'DEF',value:profile.defense},{attribute:'ABS',value:profile.abs}].filter(b=>b.value):[];
  const status='flags.'+MODULE_ID+'.castRequest.status',efPath='system.'+ef+'.value';
  const updates=profile.gold?{'system.dinheiro.mo':coins-profile.gold}:{},separate=profile.ef&&actor.uuid!==owner.uuid;
  if(profile.ef&&!separate)updates[efPath]=value-profile.ef;
  await message.update({[status]:'running'});
  let effect,charged=false;
  try{
    await applyMarker(actor,item,{...c,effectName:item.name+' '+c.reviewedLevel+' · '+name,
      useKey:'vital-kit:'+message.id,markerKey:mark,effectNote:profile.extra+'. '+(c.effectNote??''),
      resourceMode:'bonuses',bonuses,...(armor?{metalDefenseItem:gear.id}:{}),
      ...(gear&&profile.weapon?{attackAugment:{weaponId:gear.id,column:profile.column,damage:profile.damage}}:{})
    },token.object,message.id,message.whisper,{castKarma:karma.spent});
    effect=actor.effects.find(e=>timer(e)?.useKey==='vital-kit:'+message.id);
    if(!effect)throw Error('O encanto não foi registrado na ficha.');
    if(armor)await grantTemporaryAbsorption(actor,gear,effect,profile.abs);
    if(separate){await actor.update({[efPath]:value-profile.ef});charged=true;}
    await pay(owner,karma,updates);
  }catch(err){
    if(effect&&actor.effects.has(effect.id))await effect.delete();
    if(charged&&actor.system[ef].value===value-profile.ef)await actor.update({[efPath]:value});
    throw err;
  }
  if(previous.length)await actor.deleteEmbeddedDocuments('ActiveEffect',previous.map(e=>e.id));
  await message.update({[status]:'done',content:'<p>'+foundry.utils.escapeHTML(item.name+' · '+name+' · '+profile.extra+'. '+(c.effectNote??''))+'</p>'});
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
      const bonus=armor?[{attribute:'ABS',value:config.abs},{attribute:'DEF',value:config.defense}].filter(b=>b.value):
        golem&&config.ef?[{attribute:'EF',value:config.ef}]:[];
      const damage=golem?config.golemDamage:kind==='weapon'?config.weapon:0;
      const name=equipment?.name??token.name;
      await applyMarker(actor,item,{...c,effectName:item.name+' '+c.reviewedLevel+' · '+name,
        useKey:'fortalecimento-metalico:'+key,metalKey:key,
        resourceMode:'bonuses',bonuses:bonus,temporaryEF:golem?config.ef:0,strictTemporaryEF:golem,
        ...(armor?{metalDefenseItem:key}:{}),
        ...(damage?{attackAugment:{damage,...(equipment?{weaponId:equipment.id}:{})}}:{})
      },token.object,message.id,message.whisper,{castKarma:karma.spent});
      if(armor&&config.abs){
        const effect=actor.effects.find(e=>!e.disabled&&timer(e)?.metalKey===key);
        await grantTemporaryAbsorption(actor,equipment,effect,config.abs);
      }
    }
    await message.update({[status]:'done',content:'<p>Fortalecimento Metálico · '+targets.length+' alvo(s) por '+c.duration+' '+({seconds:'s',rounds:'rodada(s)',minutes:'min',hours:'h',days:'dia(s)',weeks:'semana(s)'})[c.unit]+'.</p>'});
    return [...new Map(targets.map(({token})=>[token.id,token.object])).values()].filter(Boolean);
  }catch(error){
    await message.update({[status]:'interrupted',content:'<p>Confira o Karma e os alvos já fortalecidos antes de repetir.</p>'});
    throw error;
  }
}
