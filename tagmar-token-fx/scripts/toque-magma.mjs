import {MODULE_ID} from './core.mjs';

const prefix='flags.'+MODULE_ID;
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');
const isWeapon=weapon=>weapon?.type==='Combate'&&Boolean(weapon.system?.tipo)&&weapon.system.tipo!=='MAG';
export const isAsh=weapon=>isWeapon(weapon)&&Boolean(weapon.getFlag?.(MODULE_ID,'magmaAsh'));
const magical=weapon=>Number(weapon.system.bonus_magico??0)!==0||Boolean(weapon.getFlag(MODULE_ID,'conjuredWeapon'));

export function magmaFields(item,rule,escape){
  if(!rule.magmaEnchantDamage)return '';
  const weapons=item.actor.items.filter(weapon=>isWeapon(weapon)&&!isAsh(weapon));
  return '<label>Arma empunhada<select data-magma-weapon required><option value="">Escolha uma arma</option>'+
    weapons.map(weapon=>'<option value="'+escape(weapon.id)+'" data-magical="'+magical(weapon)+'">'+escape(weapon.name)+'</option>').join('')+
    '</select></label><label><input type="checkbox" data-magma-magic> A arma é mágica</label>'+
    '<label data-magma-rm-label hidden>RM da arma <input type="number" step="1" min="-2" max="999" data-magma-rm></label>';
}

export function readMagmaWeapon(row){
  const field=row.querySelector('[data-magma-weapon]');
  if(!field)return undefined;
  const magic=row.querySelector('[data-magma-magic]'),forceMagic=field.selectedOptions[0]?.dataset.magical==='true';
  magic.disabled=forceMagic;
  if(forceMagic)magic.checked=true;
  const resist=row.querySelector('[data-magma-rm]');
  resist.closest('label').hidden=!magic.checked;
  if(!magic.checked)resist.value='';
  return {id:field.value,magic:magic.checked,rm:magic.checked?resist.valueAsNumber:null};
}

export function validateMagmaWeapon(actor,choice){
  const weapon=typeof choice?.id==='string'?actor.items.get(choice.id):null;
  if(!isWeapon(weapon)||isAsh(weapon))throw Error('Escolha uma arma empunhada e utilizável.');
  if(typeof choice.magic!=='boolean'||magical(weapon)&&!choice.magic||
    (choice.magic&&(!Number.isSafeInteger(choice.rm)||choice.rm< -2||choice.rm>999)))
    throw Error('Informe a Resistência à Magia da arma mágica.');
  if(actor.effects.some(effect=>!effect.disabled&&!timer(effect)?.expired&&timer(effect)?.magmaWeapon?.id===weapon.id))
    throw Error('Esta arma já está sob Toque de Magma.');
  return weapon;
}

export async function weaponResists(weapon,rm,force,whisper){
  const actor=weapon.actor,roll=await new Roll('1d20').evaluate();
  const diff=rm-force;
  const fallback=diff===0?11:diff>0?Math.max(1,11-[1,2,3,5,7,9,11,13,15,Infinity].findIndex(bound=>diff<=bound)-1):
    diff===-1?11:diff===-2?12:diff===-3?13:Math.min(20,12+Math.floor(Math.abs(diff)/2));
  const threshold=game.tagmar.table_resFisMag?.find(row=>row[0]===rm)?.[force]??fallback;
  const success=roll.total>1&&(roll.total===20||roll.total>=threshold);
  const escape=value=>foundry.utils.escapeHTML(String(value));
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),whisper,
    flavor:'<p>'+escape(weapon.name)+' · RM '+rm+' · FA '+force+' · '+(success?'resistiu à magia':'falhou na RM')+'</p>'});
  return success;
}

export async function resolveMagmaEnchantment({item,c,choice,token,message,karma,applyMarker,pay}){
  if(!karma)throw Error('Confirme o Karma da evocação.');
  const actor=item.actor,weapon=validateMagmaWeapon(actor,choice);
  const key=actor.type==='NPC'?'ef_npc':'ef',ef=actor.system[key]?.value;
  if(!Number.isFinite(ef)||ef<karma.spent)throw Error('A EF da ficha deve cobrir o mesmo valor gasto em Karma.');
  const flag=prefix+'.castRequest.status';
  await message.update({[flag]:'running'});
  try{
    await pay(actor,karma,{['system.'+key+'.value']:ef-karma.spent});
    const resisted=choice.magic&&await weaponResists(weapon,choice.rm,karma.force,message.whisper);
    if(!resisted)await applyMarker(actor,item,{...c,
      effectName:item.name+' '+c.reviewedLevel+' · '+weapon.name,
      effectNote:'+'+c.magmaEnchantDamage+' no dano de acertos com esta arma. Após dez rodadas, ela vira cinzas.',
      useKey:'toque-magma:'+weapon.id,attackAugment:{...c.attackAugment,weaponId:weapon.id,damage:c.magmaEnchantDamage+(c.attackAugment?.damage??0)},
      magmaWeapon:{id:weapon.id,name:weapon.name,whisper:[...message.whisper]}
    },token,message.id,message.whisper,{castKarma:karma.spent});
    await message.update({[flag]:'done',content:'<p>Toque de Magma · '+(resisted?'A arma resistiu.':'Bônus registrado em Efeitos.')+
      ' Karma −'+karma.spent+' · EF −'+karma.spent+'.</p>'});
    return !resisted;
  }catch(error){
    await message.update({[flag]:'interrupted',content:'<p>Confira as reservas e o estado da arma antes de repetir a evocação.</p>'});
    throw error;
  }
}

export async function reduceWeaponToAsh(actor,effect,state){
  const weapon=actor.items.get(state.magmaWeapon.id);
  if(!isWeapon(weapon)||isAsh(weapon))return;
  await weapon.setFlag(MODULE_ID,'magmaAsh',true);
  const safe=foundry.utils.escapeHTML(weapon.name);
  await effect.update({name:'Toque de Magma · '+weapon.name+' reduzida a cinzas'});
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),whisper:state.magmaWeapon.whisper,
    content:'<p>'+safe+' esfriou e virou cinzas. A ficha conserva o registro da arma.</p>'});
}
