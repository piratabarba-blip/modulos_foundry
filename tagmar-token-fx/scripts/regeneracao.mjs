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

export function magmaPower(actor){
  return actor?.type==='NPC'?actor.items.find(isMagmaRegeneration):undefined;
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
  return actor?.type==='NPC'&&actor.items.some(isMudRegeneration);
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
  const eh=Number(actor.system.eh_npc?.value);
  if(!Number.isFinite(eh)||eh>0)return 0;
  const absorption=Math.max(0,Number(actor.system.absorcao?.value)||0);
  return Math.max(0,damage-absorption);
}

export async function queueMagmaWound({actor,power,amount,token,message,applyMarker}){
  if(!power||!Number.isSafeInteger(amount)||amount<1||amount>10000)
    throw Error('Informe quanto a arma não mágica causou na EF.');
  await applyMarker(actor,power,{effectName:'Regeneração do Magma',reviewedLevel:1,duration:1,unit:'rounds',
    markerKey:'magma-wound-'+message.id,nonmagicalPower:true,affliction:{interval:15,magmaRecovery:amount},
    effectNote:amount+' EF serão recuperadas após uma rodada se o paraelemental sobreviver.'},token,message.id,message.whisper);
}

export async function restoreMudWound(actor,amount){
  const ef=actor.system.ef_npc;
  if(!hasMudRegeneration(actor)||!Number.isFinite(ef?.value)||!Number.isFinite(ef?.max))
    throw Error('Confira a ficha do Paraelemental da Lama.');
  if(!Number.isSafeInteger(amount)||amount<1||amount>10000)throw Error('Informe quanto do ferimento foi causado pela arma não mágica.');
  const restored=Math.min(amount,Math.max(0,ef.max-ef.value));
  if(restored)await actor.update({'system.ef_npc.value':ef.value+restored});
  return restored;
}
