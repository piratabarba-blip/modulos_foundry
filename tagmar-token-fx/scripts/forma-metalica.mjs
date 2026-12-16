import {MODULE_ID} from './core.mjs';

const escape=value=>foundry.utils.escapeHTML(String(value));
const timer=effect=>effect.getFlag(MODULE_ID,'spellTimer');

function weaponEligible(item){
  return item.type==='Combate'&&Boolean(item.system.tipo)&&item.system.tipo!=='MAG';
}

export function metalShapeFields(rule){
  if(!rule.metalShape)return '';
  const options=[...game.user.targets].flatMap(token=>token.actor?.items
    .filter(weaponEligible).map(item=>'<option value="'+escape(item.uuid)+'">'+
      escape(token.name+' · '+item.name)+'</option>')??[]).join('');
  return '<label data-metal-shape-fields hidden>Arma que perdeu a forma, se houver'+
    '<select data-metal-shape-weapon><option value="">Registrar apenas a mudança</option>'+options+'</select></label>';
}

export function checkMisshapenWeapon(item,worldTime,calendar){
  if(!weaponEligible(item))return;
  const effect=item.actor.effects.find(effect=>{
    const data=timer(effect);
    const now=data?.clock==='world'?worldTime:calendar;
    return !effect.disabled&&!effect.isSuppressed&&!data?.expired&&data?.misshapenWeapon===item.id&&
      Number.isFinite(now)&&now<data.endsAt;
  });
  if(effect)throw Error(item.name+' está deformada por Transformação Metálica.');
}

export function prepareMetalShape(c,request,record){
  if(c.metalShape.edited){
    c.effectNote=[c.effectNote,record?.subject].filter(Boolean).join(' ');
    c.markerKey=request.metalShapeWeapon??record?.subject??c.metalShape.kind;
    return;
  }
  if(!Number.isSafeInteger(request.amount)||request.amount<1||request.amount>c.metalShape.centimeters)
    throw Error('A maior dimensão deve ser de até '+c.metalShape.centimeters+' cm neste nível.');
  if(c.metalShape.kind==='loose'&&request.metalShapeWeapon)
    throw Error('Use a modalidade Portador para aplicar à arma da ficha.');
  c.effectNote+=' '+record.subject+' · maior dimensão: '+request.amount+' cm.';
  c.markerKey=request.metalShapeWeapon??record.subject;
}

export function selectMisshapenWeapon(c,request,target){
  const uuid=request.metalShapeWeapon;
  if(!uuid)return;
  const weapon=target?.actor?.items.find(item=>item.uuid===uuid&&weaponEligible(item));
  if(!weapon)throw Error('Escolha uma arma do portador marcado para aplicar a deformação.');
  if(c.metalShape.edited)c.effectNote+=' · '+weapon.name;
  if(!c.metalShape.edited||c.metalShape.disableGear)c.misshapenWeapon=weapon.id;
}
