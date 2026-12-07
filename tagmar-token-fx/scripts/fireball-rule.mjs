import {spellFingerprint} from './catalogue-spell-text.mjs';
import {copiedLevels} from './magia-copiada.mjs';
import {MODULE_ID} from './core.mjs';
import {fxKarmaCost,fxKarmaLimits} from './karma-sphere.mjs';

const LEVELS = new Map([[1,[1,12]],[2,[2,16]],[3,[4,20]],[5,[6,28]],[7,[10,32]],[9,[10,36]]]);
export const MAX_FX_LEVEL=100;
export const fireballElements = {fire:'Fogo',cold:'Frio',lightning:'Eletricidade',acid:'Ácido',water:'Água',earth:'Terra',air:'Ar'};
export function fireballSettings(item) {
  const saved=item.getFlag(MODULE_ID,'fireballSettings')??{};
  const numeric=(value,fallback,min,max,integer=false)=>
    Number.isFinite(value)&&value>=min&&value<=max&&(!integer||Number.isInteger(value))?value:fallback;
  const levels={};
  for(let level=1;level<=MAX_FX_LEVEL;level++){
    const [radius,damage]=LEVELS.get(level)??[];
    const custom=saved.levels?.[level];
    if(custom===null)continue;
    const row={radius:numeric(custom?.radius,radius,0.1,10000),damage:numeric(custom?.damage,damage,0,1000000,true)};
    if(row.radius!==undefined&&row.damage!==undefined)levels[level]=row;
  }
  return {family:saved.family==='damage'?'damage':'',range:numeric(saved.range,50,0,10000),limitRange:saved.limitRange!==false,
    element:Object.hasOwn(fireballElements,saved.element)?saved.element:'fire',levels};
}
export function fireballTiers(item,includeDisabled=false) {
  if(!includeDisabled&&item.getFlag(MODULE_ID,'customSpellRule')===true)return null;
  const name=String(item.name).trim().toLowerCase();
  if(item.type==='Combate'){
    const match=/^bola de fogo\s+(\d+)$/.exec(name);
    const tier=Number(match?.[1]);
    if(!LEVELS.has(tier)||!['','MAG'].includes(item.system.tipo))return null;
    return [tier];
  }
  if(item.type!=='Magia')return null;
  if(name!=='bola de fogo'&&!(name==='bola de fogo (cr )'&&spellFingerprint(item.system.efeito?.trim()||item.system.descricao)==='917:ceabba5722732f37'))return null;
  const copies=copiedLevels(item);
  return Object.keys(fireballSettings(item).levels).map(Number).filter(level=>copies?copies.includes(level):level<=Number(item.system.nivel));
}

export function fireballRule(item,tier) {
  const options=fireballTiers(item);
  if(options===null)return null;
  if(!options.length)return {unlearned:true};
  const level=tier===undefined?options.at(-1):Number(tier);
  if(!options.includes(level))throw Error('Este nível de Bola de Fogo não está disponível na ficha.');
  const settings=fireballSettings(item);
  const {radius:distance,damage}=settings.levels[level];
  return {enabled:true,useType:'area',shape:'circle',resolution:'attack',distance,damage,includeCaster:true,
    targetFilter:'all',fireballLevel:level,range:settings.range,limitRange:settings.limitRange,damageElement:settings.element};
}

export async function chooseFireballTier(item) {
  const options=fireballTiers(item);
  if(options===null)return undefined;
  if(!options.length)throw Error('Nenhum nível de efeito cadastrado está disponível nesta ficha.');
  if(item.type!=='Magia')return {level:options[0]};
  const karma=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
  const choices=options.map(level=>{
    const {radius,damage}=fireballSettings(item).levels[level];
    return '<option value="'+level+'" '+(level===options.at(-1)?'selected':'')+'>'+
      'Nível '+level+' · raio '+radius+' m · dano máximo '+damage+'</option>';
  }).join('');
  return foundry.applications.api.DialogV2.wait({
    window:{title:'Efeito de Bola de Fogo'},
    content:'<label>Nível do efeito<select name="fireballLevel">'+choices+'</select></label>'+
      '<div class="form-group"><label for="tagmar-fireball-karma">Karma a gastar</label><div class="form-fields"><input id="tagmar-fireball-karma" name="karmaSpent" type="number" step="1" required><output data-cast-fa aria-live="polite"></output></div></div>',
    buttons:[
      {action:'cast',label:'Posicionar explosão',default:true,callback:async(_event,button)=>{
        const level=Number(button.form.elements.fireballLevel.value),karmaSpent=button.form.elements.karmaSpent.valueAsNumber;
        const paymentMode=button.form.querySelector('[data-spell-payment]')?.value;
        if(paymentMode)await karma.rememberPayment(item.actor,paymentMode);
        fxKarmaCost(karma,item,level,karmaSpent);
        return {level,karmaSpent,paymentMode};
      }},
      {action:'cancel',label:'Cancelar',callback:()=>null}
    ],
    render:(_event,dialog)=>{
      const root=dialog.element,select=root.querySelector('[name="fireballLevel"]'),input=root.querySelector('[name="karmaSpent"]');
      const output=root.querySelector('[data-cast-fa]'),button=root.querySelector('[data-action="cast"]');
      karma?.castPaymentControl && input && karma.castPaymentControl(item,input,input.closest('.form-group'));
      const refresh=reset=>{
        const level=Number(select.value),{max,stage,available}=fxKarmaLimits(karma,item);
        input.min=String(level);input.max=String(max);
        input.title=`Limite: ${max} · Estágio: ${stage} · Karma disponível: ${available}`;
        if(reset)input.value=String(level);
        const spent=input.valueAsNumber;
        const valid=Number.isInteger(spent)&&spent>=level&&spent<=max;
        input.setAttribute('aria-invalid',String(!valid));
        output.textContent=valid?'FA '+karma.spellAttackForce(item,spent):'Karma inválido';
        button.disabled=!valid;
      };
      select.addEventListener('change',()=>refresh(true));
      input.addEventListener('input',()=>refresh(false));
      refresh(true);
    },
    rejectClose:false
  });
}
