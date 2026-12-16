import {fxEnabled} from './fx-enabled.mjs';
import {naturalMagicAttack} from './formas-revisadas.mjs';
import {MODULE_ID} from './core.mjs';
import {cancelsMundaneDamageRestriction} from './armas-encantadas-effects.mjs';
import {wildFrenzyMagic} from './selvageria.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';

const mudName='<regeneração (paraelemental da lama)>';
const mudFingerprint='123:2c4e2c9285b88cee';

export function isMudRegeneration(item){
  return item?.type==='Magia'&&item.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR')===mudName&&
    spellFingerprint(item.system.efeito?.trim()||item.system.descricao)===mudFingerprint;
}

export function isMagmaRegeneration(item){
  return item?.type==='Magia'&&item.getFlag(MODULE_ID,'customSpellRule')!==true&&
    item.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR')==='<regeneração (paraelemental do magma)>'&&
    spellFingerprint(item.system.efeito?.trim()||item.system.descricao)==='204:5f9ea7463f1a76ca';
}

const settings=power=>fxEnabled()?power?.getFlag(MODULE_ID,'dimensionSettings')?.[1]:undefined;
const powerOn=(actor,match)=>actor?.items?.find(i=>match(i)&&(actor.type==='NPC'||typeof settings(i)?.regenAuto==='boolean'));
const limited=(amount,fx)=>Math.min(amount,fx?.regenMax>0?fx.regenMax:amount);
export const magmaWait=power=>settings(power)?.regenWait??15;
export function magmaPower(actor){
  return powerOn(actor,isMagmaRegeneration);
}

export function linkedMagmaPower(item){
  if(!['Magia','Combate'].includes(item.type))return null;
  const name=item.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR');
  const variant=['bola de fogo','bola de fogo (5xd)','bola de fogo 5'].includes(name)?'fireball':
    ['meteoros','meteoros 6','rocha flamejante'].includes(name)?'rock':null;
  if(!variant)return null;
  const power=magmaPower(item.actor);
  return power?{power,variant}:null;
}

export function hasMudRegeneration(actor){
  const power=powerOn(actor,isMudRegeneration);
  return !!power&&settings(power)?.regenAuto!==false;
}

export function isOrdinaryWeapon(item,augments){
  if(naturalMagicAttack(item))return false;
  const s=item.system;
  return item.type==='Combate'&&!wildFrenzyMagic(item)&&!cancelsMundaneDamageRestriction(item)&&s.tipo&&s.tipo!=='MAG'&&Number(s.bonus_magico??0)===0&&
    !s.magico&&!item.flags?.tagmarSync?.magical&&(!item.getFlag(MODULE_ID,'conjuredWeapon')||item.getFlag(MODULE_ID,'conjuredWeapon').mundane)&&
    !item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode&&augments.every(({rule})=>rule.mundane===true);
}

export function mudWound(actor,item,augments,damage){
  if(!isOrdinaryWeapon(item,augments))return 0;
  const fx=settings(magmaPower(actor)??powerOn(actor,isMudRegeneration));
  if(fx?.regenAuto===false)return 0;
  const eh=Number(actor.system[actor.type==='NPC'?'eh_npc':'eh']?.value);
  if(!Number.isFinite(eh)||eh>0)return 0;
  const absorption=Math.max(0,Number(actor.system.absorcao?.value)||0);
  return limited(Math.max(0,damage-absorption),fx);
}

export async function queueMagmaWound({actor,power,amount,token,message,applyMarker}){
  if(!power||!Number.isSafeInteger(amount)||amount<1||amount>10000)
    throw Error('Informe quanto a arma não mágica causou na EF.');
  const delay=magmaWait(power);
  amount=limited(amount,settings(power));
  await applyMarker(actor,power,{effectName:'Regeneração do Magma',reviewedLevel:1,duration:delay,unit:'seconds',
    markerKey:'magma-wound-'+message.id,nonmagicalPower:true,affliction:{interval:delay,magmaRecovery:amount},
    effectNote:amount+' EF serão recuperadas após '+delay+' s se o paraelemental sobreviver.'},token,message.id,message.whisper);
}

export async function restoreMudWound(actor,amount){
  const field=actor.type==='NPC'?'ef_npc':'ef',ef=actor.system[field],power=powerOn(actor,isMudRegeneration);
  if(!power||!Number.isFinite(ef?.value)||!Number.isFinite(ef?.max))
    throw Error('Confira a ficha do Paraelemental da Lama.');
  if(!Number.isSafeInteger(amount)||amount<1||amount>10000)throw Error('Informe quanto do ferimento foi causado pela arma não mágica.');
  const restored=Math.min(limited(amount,settings(power)),Math.max(0,ef.max-ef.value));
  if(restored)await actor.update({['system.'+field+'.value']:ef.value+restored});
  return restored;
}
