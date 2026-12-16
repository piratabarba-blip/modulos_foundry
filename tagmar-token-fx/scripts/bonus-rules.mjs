export const BONUS_CHOICES=[
  ['EH','EH temporária'],['EF','EF temporária'],
  ...['INT','AUR','CAR','FOR','FIS','AGI','PER'].map(k=>[k,k]),
  ['ABS','Absorção máxima'],['DEF','Defesa'],['KMA','Karma máximo'],['VB','Velocidade base'],
  ['INIT','Iniciativa'],['RFIS','Resistência física'],['RMAG','Resistência à magia'],
  ['COMBAT','Combate (colunas)'],['SKILL','Todas as habilidades (colunas)'],
  ['GROUP:profissional','Grupo · Profissional'],['GROUP:manobra','Grupo · Manobra'],
  ['GROUP:conhecimento','Grupo · Conhecimento'],['GROUP:subterfugio','Grupo · Subterfúgio'],
  ['GROUP:influencia','Grupo · Influência'],['GROUP:geral','Grupo · Geral'],
  ['SKILL_NAME','Habilidade específica'], ['SKILL_TRAIN','Conceder habilidade · nível 1']
];
export function bonusEntries(config){
  if(!['bonuses','temporaryEH'].includes(config.resourceMode))return [];
  let rows=Array.isArray(config.bonuses)?config.bonuses:[];
  if(config.resourceMode==='temporaryEH'&&!rows.length)rows=[{attribute:'EH',value:config.temporaryEH}];
  return rows.slice(0,24).filter(r=>BONUS_CHOICES.some(([k])=>k===r?.attribute)&&Number.isFinite(Number(r.value)))
    .map(r=>{
      const value=Math.max(['EH','EF'].includes(r.attribute)?0:-1000000,Math.min(1000000,Number(r.value)));
      if(['SKILL_NAME','SKILL_TRAIN'].includes(r.attribute))return {attribute:r.attribute,name:String(r.name??'').trim().slice(0,150),value:r.attribute==='SKILL_TRAIN'?1:Math.trunc(value)};
      return {attribute:r.attribute,value:r.attribute.startsWith('GROUP:')?Math.trunc(value):value};
    }).filter(r=>!['SKILL_NAME','SKILL_TRAIN'].includes(r.attribute)||r.name);
}
export const bonusTotal=(config,attribute)=>bonusEntries(config).filter(r=>r.attribute===attribute).reduce((n,r)=>n+r.value,0);
export const hasBonuses=config=>bonusEntries(config).some(r=>r.value!==0);
export const nativeBonuses=config=>bonusEntries(config).filter(r=>!['EH','EF','INIT','COMBAT','SKILL','SKILL_NAME','SKILL_TRAIN'].includes(r.attribute)&&!r.attribute.startsWith('GROUP:')&&r.value!==0);
export const bonusLabel=key=>BONUS_CHOICES.find(([k])=>k===key)?.[1]??key;
