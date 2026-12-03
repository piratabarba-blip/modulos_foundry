import {copiedLevels} from './magia-copiada.mjs';
import {MODULE_ID} from './core.mjs';
import {demonSpell} from './reserva-demoniaca.mjs';
import {spellFingerprint} from './catalogue-spell-text.mjs';

const ink = {1:{
  id:'ink-map',label:'Posicionar nuvem de tinta',target:'map',
  radius:1,seconds:60,weakAfter:30,cooldown:225,negative:true,strength:'strong',count:1,innate:true,
  note:'Em combate aquático. Escuridão total por duas rodadas e parcial por mais duas. Aguarde 15 rodadas para usar de novo.'
}};

const dark = {
  1:[1,150,false], 3:[3,450,false], 4:[1,150,true],
  5:[10,600,false], 6:[3,450,true], 7:[50,3600,false],
  8:[10,600,true], 9:[300,36000,false], 10:[30,3600,true]
};
const standard = {
  1:[5,150,0], 2:[2.5,150,0], 4:[5,600,30],
  6:[10,3600,60], 8:[10,86400,150], 10:[15,2592000,300]
};
const shadow = {
  1:[1,4,600,1,75,0,2], 2:[1,8,1800,3,150,0,3],
  4:[2,12,3600,1,225,30,4], 6:[2,16,7200,3,300,60,5],
  8:[3,20,14400,10,375,150,6], 10:[3,30,28800,30,450,300,7]
};

function definition(item, includeDisabled) {
  if (item.type !== 'Magia' || (!includeDisabled && item.getFlag(MODULE_ID,'customSpellRule') === true)) return null;
  const name = String(item.name).trim().normalize('NFC').toLocaleLowerCase('pt-BR');
  const description = String(item.system.efeito ?? '').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/\s+/g,' ').normalize('NFC');
  if(name==='jato de tinta'&&spellFingerprint(item.system.efeito?.trim()||item.system.descricao)==='729:e5a994c7f83ca5bd')return ink;
  if(demonSpell(item)?.key==='escuridão')return dark;
  if (name === 'escuridão' && /30\s*metros/i.test(description) && /escuridão parcial/i.test(description)) return dark;
  if (name !== 'manipulação de luz') return null;
  if (/focos? de luz tênue/i.test(description) && /luz forte/i.test(description)) return shadow;
  if (/noite sem estrelas/i.test(description) && /diâmetro/i.test(description)) return standard;
  return null;
}

export const isInnateField = item => definition(item,false)===ink;

export function fieldTiers(item, includeDisabled = false) {
  const rules = definition(item,includeDisabled);
  const demon=rules===dark?demonSpell(item):null;
  if(demon)return [demon.level];
  const copies=copiedLevels(item);
  return rules ? Object.keys(rules).map(Number).filter(level => copies?copies.includes(level):rules===ink||level<=Number(item.system.nivel)) : null;
}

export function fieldChoices(item, level) {
  const rules = definition(item,false), entry = rules?.[level];
  if (!entry) return [];
  const location = (effect, target, label) => ({effect,target,label,id:effect+'-'+target});
  const pairs = (effect,label) => [location(effect,'map',label+' no mapa'),location(effect,'token',label+' em um token')];

  if (rules === ink) return [entry];
  if (rules === dark) {
    const [radius,seconds,total] = entry;
    const demon=demonSpell(item);
    return pairs('dark','Escuridão').map(choice => ({
      ...choice,radius,seconds,range:30,negative:true,...(demon?{demonBudget:demon}:{}),strength:total?'strong':'weak',
      resistance:choice.target==='token',count:1,
      note:total?'Escuridão total. Consulte a regra para efeitos da visão.':'Escuridão parcial. Consulte a regra para efeitos da visão.'
    }));
  }
  if (rules === standard) {
    const [radius,seconds,blind] = entry;
    const choices = level===2 ? pairs('dark','Escuridão') : pairs('light','Luz');
    if (blind) choices.push(location('light','eyes','Luz nos olhos de uma criatura'));
    return choices.map(choice => ({
      ...choice,radius,seconds,range:20,fixedRadius:true,negative:level===2,strength:level<=2?'weak':'strong',count:1,
      resistance:choice.target==='eyes',blind:choice.target==='eyes'?blind:0,
      resistantLight:choice.target==='eyes',
      note:level===10?'Luz do dia. Consulte a regra para a reação de certos mortos-vivos.':''
    }));
  }

  const [count,focusRadius,focusSeconds,radius,seconds,blind,penalty] = entry;
  return [...pairs('focus','Luz tênue'),...pairs('strong','Luz forte'),...pairs('dark','Escuridão')].map(choice => {
    const focus = choice.effect==='focus', negative = choice.effect==='dark';
    return {
      ...choice,range:30,radius:focus?focusRadius:radius,seconds:focus?focusSeconds:seconds,negative,
      strength:focus||(negative&&level<4)?'weak':'strong',resistance:choice.target==='token',
      count:focus&&choice.target==='map'?count:1,
      note:focus?'Foco de luz tênue.':negative?'Consulte a regra para efeitos da visão.':
        'Luz forte. Confira a penalidade situacional de '+penalty+' colunas'+(blind?' após a cegueira por '+(blind/15)+' rodadas, com perda da próxima ação.':'.')+(level===10?' Consulte a regra para a reação de certos mortos-vivos.':'')
    };
  });
}

