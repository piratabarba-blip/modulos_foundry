import {MODULE_ID} from './core.mjs';
const flag='selectedCreaturePowers';
const status='flags.'+MODULE_ID+'.castRequest.status';
const key=value=>String(value??'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const esc=value=>foundry.utils.escapeHTML(String(value));

export async function configureCreaturePowers(item,rule,record,sender,message){
  if(!sender.isGM)throw Error('A mestragem escolhe os poderes da criatura.');
  const [first,second,extra]=record.subject.split('|').map(value=>value.trim());
  const hasAge=rule.roster==='apparition';
  const age=hasAge?Number(first):null;
  if(hasAge&&(!/^\d+$/u.test(first)||!Number.isSafeInteger(age)||age<0||!second||extra))
    throw Error('Informe a idade em anos, seguida por | e a lista de poderes.');
  if(!hasAge&&second!==undefined)throw Error('Escolha só um poder para a Guardiã.');
  const selected=(hasAge?second:first).split(',').map(key);
  const entries=Object.fromEntries(rule.choices.map(label=>[key(label),label]));
  const limit=hasAge?Math.min(2+2*Math.floor(age/50),rule.choices.length):1;
  if(selected.length!==limit||new Set(selected).size!==limit||selected.some(value=>!Object.hasOwn(entries,value)))
    throw Error('Escolha '+limit+' poder(es) distintos da lista indicada, separados por vírgula.');
  await item.actor.setFlag(MODULE_ID,flag+'.'+rule.roster,{age,selected});
  await message.update({[status]:'done',content:'<p>Poderes da ficha: '+esc(selected.map(value=>entries[value]).join(', '))+'.</p>'});
}

export function assertCreaturePower(item,rule){
  const entry=item.actor.getFlag(MODULE_ID,flag)?.[rule.roster];
  if(!entry?.selected?.includes(key(rule.name)))throw Error('Este poder não está entre os escolhidos pela mestragem para esta criatura.');
}
