import {spellResistance} from './spell-resistance.mjs';
import {MODULE_ID} from './core.mjs';
import {activeWeaponEnchantments,attachWeaponEnchantment,justiceCarriers,resolveWeaponIds} from './armas-encantadas-effects.mjs';

const escape=value=>foundry.utils.escapeHTML(String(value));

export function justiceEnchantment(weapon){
  return activeWeaponEnchantments(weapon).filter(entry=>entry.kind==='justice')
    .sort((a,b)=>b.force-a.force)[0];
}

export function assertJusticeWeaponHeld(weapon){
  if(weapon.type==='Combate'&&weapon.getFlag(MODULE_ID,'justiceDropped'))
    throw Error(weapon.name+' foi largada. Use Recuperar arma na mensagem do desarme quando puder pegá-la.');
}

export function declareJusticeAttack(){
  return foundry.applications.api.DialogV2.wait({
    window:{title:'Maldição da Justiça'},
    content:'<p>O alvo está desarmado, rendido ou é benigno? O ataque é de surpresa?</p>',
    buttons:[
      {action:'allow',label:'Nenhuma dessas condições',default:true,callback:()=>false},
      {action:'restricted',label:'Uma condição se aplica',callback:()=>true},
      {action:'cancel',label:'Cancelar',callback:()=>null}
    ],
    rejectClose:false
  });
}

export async function resolveJusticeCast({item,c,request,source,scene,scale,message,karmaCost,pay,applyMarker}){
  if(!karmaCost)throw Error('Confirme o Karma da Maldição da Justiça.');
  const nearby=justiceCarriers(source.object,(request.weaponTokens??[]).map(id=>scene.tokens.get(id)?.object),scale);
  const weapons=resolveWeaponIds(nearby,item.actor,request.weaponEnchantments,c.justiceWeapon.weapons??1);
  const status='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[status]:'running'});
  try{
    await pay(item.actor,karmaCost);
    await attachWeaponEnchantment(weapons,item,{force:karmaCost.force},'justice',c,message,applyMarker);
    await message.update({[status]:'done',content:'<p>Maldição da Justiça · '+weapons.map(weapon=>escape(weapon.name)).join(', ')+'.</p>'});
    return weapons[0];
  }catch(error){await message.update({[status]:'interrupted'});throw error;}
}

export async function enforceJusticeAttack(weapon,restricted,message){
  const rule=justiceEnchantment(weapon);
  if(!rule)return false;
  if(typeof restricted!=='boolean')throw Error('Declare as condições do ataque com a arma amaldiçoada.');
  if(!restricted)return false;
  const status='flags.'+MODULE_ID+'.castRequest.status';
  await message.update({[status]:'running'});
  try{
    const result=await spellResistance(weapon.actor,rule.force,'Magía',{whisper:message.whisper,card:message,token:weapon});
    if(typeof result?.success!=='boolean')throw Error('A RM da Maldição da Justiça não retornou resultado.');
    if(!result.success)await weapon.setFlag(MODULE_ID,'justiceDropped',message.id);
    const recovery=result.success?'': '<button type="button" data-justice-recovery="'+escape(weapon.uuid)+'">Recuperar arma</button>';
    await message.update({[status]:'done',content:'<p><strong>Maldição da Justiça · '+escape(weapon.name)+
      '</strong></p><p>Ataque impedido. '+(result.success?'Passou na RM.':'Falhou na RM e largou a arma.')+'</p>'+recovery});
    return true;
  }catch(error){await message.update({[status]:'interrupted'});throw error;}
}

export function registerJusticeRecovery(){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    const button=html.querySelector('[data-justice-recovery]');
    if(!button)return;
    button.addEventListener('click',async ()=>{
      const weapon=await fromUuid(button.dataset.justiceRecovery);
      if(!weapon?.isOwner||weapon.getFlag(MODULE_ID,'justiceDropped')!==message.id)return;
      const approved=await foundry.applications.api.DialogV2.confirm({
        window:{title:'Recuperar arma'},
        content:'<p>Confirme que o personagem já pôde pegar a arma na cena.</p>',rejectClose:false
      });
      if(approved&&weapon.getFlag(MODULE_ID,'justiceDropped')===message.id)
        await weapon.unsetFlag(MODULE_ID,'justiceDropped');
    });
  });
}
