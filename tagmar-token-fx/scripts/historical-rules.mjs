import {spellFingerprint} from './catalogue-spell-text.mjs';

const data = {
  'Acido': ['719:73b9aa873519c76f', {
    innatePower:true, nonmagicalPower:true, fixedForce:5, resolution:'rf', targetMode:'targets', maxTargets:1,
    confirm:'Confirme que o Verme do Deserto já prendeu este alvo nas mandíbulas.',
    levels:{1:{damage:2,directEF:true,resistedDamage:50,duration:3,unit:'rounds',conditionStatus:'unconscious',
      note:'A vítima faz RF contra FA 5. O mestre resolve a mordida posterior para engolir a vítima.'}}
  }],
  'Detecções': ['1110:512ac0bb931c50e9', {
    resolution:'none',targetMode:'self',range:1000,
    levels:Object.fromEntries([[1,'Presença do mal no local.'],[2,'Demônios e direção geral.'],[3,'Mortos-vivos, direção e quantidade relativa.'],[5,'Outras emanações, rituais e objetos amaldiçoados.'],[8,'Quantidade e direção exata, inclusive de cultistas.']].map(([level,note])=>[level,{duration:3,unit:'rounds',preparationTime:30,note}]))
  }],
  'Fanatismo': ['536:454be56cfa90e08d', {
    resolution:'none',targetMode:'targets',range:100,maxTargets:100,
    levels:Object.fromEntries([[1,2],[3,5],[5,9],[7,12]].map(([level,moraleBonus])=>[level,{duration:12,unit:'hours',preparationTime:150,moraleBonus,note:'A bênção afeta quem luta pela causa do deus.'}]))
  }],
  'Esferas de Energia': ['544:f41f3d23db62d144', {
    resolution:'none',targetMode:'targets',range:50,maxTargets:1,
    levels:Object.fromEntries([1,4,7,10,13,16,20].map((level,i)=>[level,{instant:true,sphereSpeedFactor:i+1,note:'Cada esfera causa 1 de dano.'}]))
  }],
  'Shakras': ['484:212738560e63b1c2', {
    resolution:'none',targetMode:'self',levels:{1:{duration:7,unit:'days',preparationTime:172800,blocksSpells:true,shakras:true,note:'A iniciação deixa o evocador com 1 EF e impede magias por uma semana. A mesa acompanha os dois pontos liberados.'}}
  }],
  'Gênese de Artefatos': ['8581:97eb5f850b021f0c', {
    resolution:'none',targetMode:'self',recordSubject:'Objeto a encantar',levels:Object.fromEntries([4,4,6,6,7,7,4,9,9,9,11,6,11,11,8,14,14,15,20,20].map((w,i)=>[i+1,{preparationTime:w*604800,condition:'Até resolver o teste de confecção',note:'Ao fim do ritual, resolva o teste de Misticismo ou Religião e registre o resultado no objeto.'}]))
  }],
  'Enviado Tipo IV e V Efeitos Especiais': ['373:d61f02b60387b326', {
    innatePower:true, resolution:'none',targetMode:'targets',range:20,unlimitedTargets:true,powerLimit:'day',powerUses:2,powerKey:'rajada-divina-enviado',
    confirm:'Marque os demônios e mortos-vivos a até 20 m. A mesa determina o efeito da luz.',
    levels:{1:{instant:true,note:'Rajada divina. As imunidades, a proteção luminosa e a visão holística são características permanentes da ficha.'}}
  }]
};
export function historicalRule(item) {
  const entry=Object.hasOwn(data,item.name)?data[item.name]:null;
  if(!entry || entry[0]!==spellFingerprint(item.system.efeito?.trim()||item.system.descricao))return null;
  return entry[1];
}
