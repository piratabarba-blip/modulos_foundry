import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {protectedByBravery} from './pavor.mjs';

const display=value=>foundry.utils.escapeHTML(String(value));
const key=value=>String(value??'').trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const usable=token=>token?.object&&['Personagem','NPC'].includes(token.actor?.type);
const distance=(scene,a,b)=>Math.hypot(a.object.center.x-b.object.center.x,a.object.center.y-b.object.center.y)*scene.grid.distance/scene.grid.size;

export async function resolveStygianAura({item,c,record,scene,source,targetIds,message,sender,applyMarker}){
  const {fearTurns=10,tormentRange=20,tormentLoss=20,tormentModifier=-5,tormentTurns=20,tranceTurns=5}=c.stygianAura??{};
  const victimName=key(record?.subject);
  const result=scene.tokens.filter(token=>token.id!==source.id&&usable(token)&&(sender.isGM||!token.hidden)&&key(token.name)===victimName);
  if(result.length!==1)throw Error('Informe o nome exato e único do alvo do Tormento.');
  const torment=result[0],actor=torment.actor;
  if(tormentRange>0&&distance(scene,source,torment)>tormentRange+0.00001)throw Error('O alvo do Tormento deve estar a até '+tormentRange+' m.');
  const fear=targetIds.map(id=>scene.tokens.get(id));
  if(fear.length>(c.maxTargets??4)||fear.some(token=>!usable(token)||token.id===source.id||distance(scene,source,token)>(c.range??15)+0.00001))
    throw Error('Confira os alvos e o alcance do Medo.');
  if(new Set(fear.map(token=>token.actor.uuid)).size!==fear.length)throw Error('Marque somente um token por ficha.');
  if([...fear,torment].some(token=>typeof token.actor._rollResistencia!=='function'))throw Error('Confira a RM dos alvos.');
  const status='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[status]:'running'});
  const rmForce=Math.max(1,c.powerLevel+Number(item.actor.system.atributos?.AUR||0));
  const rolled=[],whisper=message.whisper;
  const resist=target=>spellResistance(target.actor,rmForce,'Magía',{whisper,token:target});
  for(const target of fear){
    const ward=protectedByBravery(target.actor,{type:'Magia',name:'Medo'},8);
    const save=ward?null:await resist(target);
    if(save?.success===false)await applyMarker(target.actor,item,{
      reviewedLevel:8,markerKey:'aura-estigia-medo',effectName:'Aura de maldade e morte · Medo',
      effectNote:'Foge apavorado durante '+fearTurns+' rodadas.',duration:fearTurns,unit:'rounds',conditionStatus:'fear'
    },target.object,message.id,whisper);
    rolled.push(display(target.name)+' · Medo: '+(ward?'imune':save?.success===false?'fuga por '+fearTurns+' rodadas':save?.success?'passou na RM':'confira a RM'));
  }
  const save=await resist(torment);
  if(save?.success===false){
    const attr=actor.type==='NPC'?'eh_npc':'eh',before=Math.max(0,actor.system[attr].value);
    const after=Math.max(0,before-tormentLoss);
    if(after!==before)await actor.update({['system.'+attr+'.value']:after});
    await applyMarker(actor,item,{reviewedLevel:8,markerKey:'aura-estigia-tormento',
      effectName:'Aura de maldade e morte · Tormento',duration:tormentTurns,unit:'rounds',
      combatModifier:tormentModifier,skillModifier:tormentModifier,effectNote:tormentModifier+' colunas por '+tormentTurns+' rodadas.'
    },torment.object,message.id,whisper);
    if(tranceTurns&&after===0&&before>0)await applyMarker(actor,item,{reviewedLevel:8,markerKey:'aura-estigia-transe',
      effectName:'Aura de maldade e morte · Transe',duration:tranceTurns,unit:'rounds',
      wakeByDamage:true,blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,
      effectNote:'Só pode chorar, lamentar ou amaldiçoar a imagem. O transe cessa se for atacado.'
    },torment.object,message.id,whisper);
    rolled.push(display(torment.name)+' · Tormento: −'+(before-after)+' EH e '+tormentModifier+' colunas');
  }else rolled.push(display(torment.name)+' · Tormento: '+(save?.success?'passou na RM':'confira a RM'));
  await message.update({[status]:'done',content:'<h3>Resumo da magia</h3>'+rolled.map(line=>'<p>'+line+'</p>').join('')});
}

