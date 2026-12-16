export const attackElements={fire:'Fogo',cold:'Gelo/frio',lightning:'Eletricidade',water:'Água',earth:'Terra',air:'Ar',acid:'Ácido',heat:'Calor'};
const numbers={column:'Ajuste de coluna',damage:'Ajuste de dano',perRound:'Colunas por rodada de concentração'};
const switches={magicalWeapon:'Conta como arma mágica',once:'Somente no próximo ataque',roundOnly:'Somente nesta rodada',bowOnly:'Somente arcos',charge:'Somente carga com presas',addAura:'Somar Aura ao dano',overflow:'Dano excedente atinge EF'};
const colors=['Amarelo','Laranja','Vermelho','Azul ou roxo'];
function numberField(key,label,value){
  return `<label>${label}<input type="number" data-attack-number="${key}" min="-1000000" max="1000000" value="${Number.isFinite(value)?value:''}"></label>`;
}
export function attackFields(rule={},actor){
  const list='attacks-'+foundry.utils.randomID();
  const esc=foundry.utils.escapeHTML;
  const names=[...new Set(Array.from(actor?.items??[]).filter(i=>i.type==='Combate'&&i.system.tipo&&i.system.tipo!=='MAG').map(i=>i.name))];
  return `<fieldset data-attack-adjustment><legend>Modificar um ataque</legend>
    <label>Ataque da ficha<input data-attack-name list="${list}" maxlength="200" placeholder="Qualquer ataque de arma" value="${esc(rule.attackName??'')}"></label>
    <datalist id="${list}">${names.map(name=>`<option value="${esc(name)}"></option>`).join('')}</datalist>
    <label>Elemento do ataque<select data-attack-element><option value="">Manter o elemento da arma ou da magia</option>
    ${Object.entries(attackElements).map(([k,v])=>`<option value="${k}" ${rule.element===k?'selected':''}>${v}</option>`).join('')}</select></label>
    ${numberField('column',numbers.column,rule.column)}${numberField('damage',numbers.damage,rule.damage)}
    <details><summary>Outros ajustes do ataque</summary>${numberField('perRound',numbers.perRound,rule.perRound)}
    ${Object.entries(switches).map(([k,v])=>`<label><input type="checkbox" data-attack-switch="${k}" ${rule[k]?'checked':''}> ${v}</label>`).join('')}
    <details><summary>Dano extra por cor</summary>${colors.map((v,i)=>numberField('color'+i,v,rule.byColor?.[i])).join('')}</details></details>
    <button type="button" data-remove-attack>Remover ajuste de ataque</button></fieldset>`;
}
export function readAttack(block){
  const element=block.querySelector('[data-attack-element]').value;
  const rule=element?{element}:{};
  const name=block.querySelector('[data-attack-name]').value.trim();
  if(name)rule.attackName=name;
  for(const input of block.querySelectorAll('[data-attack-switch]'))if(input.checked)rule[input.dataset.attackSwitch]=true;
  const byColor=[0,0,0,0];
  for(const input of block.querySelectorAll('[data-attack-number]')){
    if(input.value==='')continue;
    const key=input.dataset.attackNumber,value=input.valueAsNumber;
    if(!Number.isSafeInteger(value))throw Error('Use um número inteiro no ajuste de ataque.');
    if(key.startsWith('color'))byColor[Number(key.slice(5))]=value;
    else rule[key]=value;
  }
  if(byColor.some(Boolean))rule.byColor=byColor;
  return rule;
}
