import {MODULE_ID} from './core.mjs';

function eligible(item){
  return item.type==='Combate'&&/^C[LMP]/i.test(item.system.tipo??'')&&
    Number(item.system.bonus_magico)===0&&!item.getFlag(MODULE_ID,'conjuredWeapon');
}

export function bladeEnchantmentField(item,rule,escape){
  if(!rule.bladeEnchantment)return '';
  const options=item.actor.items.filter(eligible).map(weapon=>
    '<option value="'+escape(weapon.id)+'">'+escape(weapon.name)+'</option>'
  );
  return '<label>Arma de corte<select data-enchant-blade required><option value="">Escolha uma arma</option>'+options.join('')+'</select></label>';
}

export function validateEnchantedBlade(actor,id){
  const item=typeof id==='string'?actor.items.get(id):null;
  if(!item||!eligible(item))throw Error('Escolha uma arma de corte sem encantamento na ficha do evocador.');
  return item;
}

export async function confirmOrdinaryBladeTarget(token){
  if(!['DE','MV'].includes(token.actor.flags?.tagmarSync?.categoryCode))return;
  const target=foundry.utils.escapeHTML(token.name);
  const permitted=await foundry.applications.api.DialogV2.confirm({window:{title:'Confirmar ataque com a arma'},
    content:'<p>Uma arma de corte comum pode atingir '+target+'? A Lâmina de Sévides não muda essa regra.</p>',rejectClose:false});
  if(permitted!==true)throw Error('O ataque não foi aplicado ao alvo.');
}
