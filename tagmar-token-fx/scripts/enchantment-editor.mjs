import {fxEnabled} from './fx-enabled.mjs';
import {attackElements,attackFields,readAttack} from './enchantment-attack-editor.mjs';
import {MODULE_ID} from './core.mjs';
import {BONUS_CHOICES} from './bonus-rules.mjs';

const units={rounds:'Rodadas',seconds:'Segundos',minutes:'Minutos',hours:'Horas',days:'Dias'};
const named=key=>['SKILL_NAME','SKILL_TRAIN'].includes(key);
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const options=(pairs,selected)=>pairs.map(([key,label])=>`<option value="${esc(key)}" ${key===selected?'selected':''}>${esc(label)}</option>`).join('');
const stored=item=>item.getFlag(MODULE_ID,'enchantmentLevels');
export const enchantmentItem=item=>item.type==='Magia'&&fxEnabled()&&
  (item.getFlag(MODULE_ID,'spellFamily')==='enchantment'||(!item.getFlag(MODULE_ID,'spellFamily')&&/^(?:servo voador|toque pir[ée]tico|p[óo] venenoso 1xd|f[úu]ria grupal|p[óo]len son[íi]fero [23]|apontar sufocante|carne em vermes|for[çc]ar disputa|besta interior|onda ps[íi]quica|doen[çc]as|necropot[êe]ncia|paralisia|draconificar|poder ancestral|batismo|bravura|ancestralidade|d[úu]vida|desatinar|impot[êe]ncia|tens[ãa]o|tempestade vitoriosa|biogermina[çc][ãa]o|degenera[çc][ãa]o f[íi]sica|rompimento de harmonia|hero[íi]smo|marcas de batalha|grito de guerra|f[úu]ria insana|controle sangu[íi]neo|plumas ao ar|ato falho|dist[úu]rbio fisiol[óo]gico|c[âa]ntico da vit[óo]ria|ossos de ferro|bra[çc]os de chumbo|for[çc]a da montanha|elasticidade|movimento selvagem|can[çc][ãa]o do alento|brado de batalha|can[çc][ãa]o do [âa]nimo|sagrada ceia|bruma protetora|velocidade|v[ée]u de maira|ajuda de parom|for[çc]a do urso|for[çc]a sagrada|adrenalina|aprimoramento corporal|agilidade felina|imbuir elemento|acerto zem|ataque impetuoso|golpes devastadores|carga mamute|chuva de flechas|l[âa]mina de s[ée]vides|toque de magma)(?: \(cr\))?$/iu.test(item.name)));

const tierNumbers={
  vbOverride:'VB durante o efeito',
  servantEF:'EF inicial do servo',
  servantDefense:'Defesa inicial do servo',
  servantSpeed:'VB inicial do servo',
  dustRadius:'Raio do pó (m)',
  dustAcute:'Duração da fase aguda (segundos)',
  dustInterval:'Intervalo entre testes de RF (segundos)',
  dustForce:'FA do teste de RF',
  dustCramp:'Duração das cãibras (segundos)',
  dustVision:'Penalidade visual posterior (aplicada pela mesa)',
  pollenRadius:'Raio do pólen (m)',
  fixedForce:'FA do teste de RF',
  temporaryEH:'EH temporária concedida',
  pointLoss:'EF perdida por falha na RF',
  challengeColumn:'Colunas contra o oponente desafiado',
  challengeRecovery:'EH recuperada ao chegar a zero (0 desativa)',
  infectionAfter:'Penalidade após o término, até recuperar a EF (0 desativa)',
  wormDamage:'EF perdida a cada intervalo',
  wormInterval:'Intervalo da perda de EF (segundos)',
  distance:'Comprimento do cone (m)',
  angle:'Abertura do cone (graus)',
  blockNextRounds:'Próximas rodadas com bloqueio de magia',
  recoverySeconds:'Duração da recuperação (segundos, zero desativa)',
  recoveryValue:'Ajuste do atributo durante a recuperação',
  disease:'Grau da doença (0 desativa)',
  necroDamage:'Bônus de dano',
  combatModifier:'Ajuste de coluna em combate',
  skillModifier:'Ajuste de coluna em habilidades',
  maxWeight:'Peso máximo por alvo (kg)',
  maxTargets:'Quantidade máxima de alvos',
  activeDefense:'Ajuste na defesa ativa',
  directDamage:'Dano direto na EF ao aplicar',
  harmonyPulse:'EH e Karma perdidos por rodada',
  harmonyPenalty:'Penalidade no dano causado',
  moraleBonus:'Ajuste no Moral',
  influenceModifier:'Ajuste nas habilidades do atributo',
  initiativeModifier:'Ajuste na iniciativa',
  defenseAdjustment:'Ajuste na defesa ativa e passiva',
  tensionLoss:'EH perdida ao terminar',
  healEH:'EH recuperada ao aplicar',
  baptismCooldown:'Intervalo para receber outro Batismo (segundos, zero desativa)',
  leadPenalty:'Penalidade na coluna de ataque',
  combatLimitRounds:'Duração máxima em combate (rodadas, zero desativa)',
  elasticTouch:'Alcance adicional das magias de toque (m)',
  runBonus:'Bônus de VB ao correr',
  alentoCost:'EH gasta pelo bardo',
  uses:'Usos de Amizade 1'
};
const signedTierNumbers=new Set(['recoveryValue','combatModifier','skillModifier','activeDefense','moraleBonus','influenceModifier','initiativeModifier','defenseAdjustment']);
const skillAttributes=['CAR','AGI','FOR','FIS','INT','AUR','PER'];
function tierFields(row){
  return Object.entries(tierNumbers).filter(([key])=>row[key]!==undefined).map(([key,label])=>
    `<label>${label}<input type="number" required min="${signedTierNumbers.has(key)?-100:key==='runBonus'?-1000000:['maxTargets','servantEF','dustInterval'].includes(key)?1:0}" ${signedTierNumbers.has(key)?'max="100"':''} step="1" data-tier-number="${key}" value="${esc(row[key])}"></label>`).join('');
}
export function enchantmentRule(base,rows){
  if(!Array.isArray(rows)||!rows.length)return base;
  const levels={};
  for(const {level,bonuses,duration,unit,attack,magmaDamage,variants,incomingAttackPenalty,fatigue,techniques,clawAttack,secondStrike,...extra} of rows){
    const original=base?.levels?.[level]??(extra.pollenRadius!==undefined||base?.useKey==='furia-grupal'?base?.levels?.[1]:null)??{};
    levels[level]={...original,...(bonuses?.length||(original.resourceMode??base?.resourceMode)==='bonuses'?{resourceMode:'bonuses',bonuses}:{}),duration,unit,instant:false};
    if(attack!==undefined&&(attack||original.attackAugment||base?.attackAugment))levels[level].attackAugment=attack??{disabled:true};
    const entry=levels[level];
    if((original.recordSubject??base?.recordSubject)==='Elemento escolhido'){
      if(attack?.element||attack===null)entry.recordSubject=null;
      else if(attack)entry.recordChoices=Object.values(attackElements);
    }
    if(attack?.perRound){entry.amountLabel='Rodadas de concentração';entry.amountMin=1;}
    else if(attack!==undefined&&(original.amountLabel??base?.amountLabel)==='Rodadas de concentração')entry.amountLabel=null;
    for(const key of ['vbOverride','servantEF','servantDefense','servantSpeed','pointLoss','challengeColumn','challengeCritical','angle','distance','blockNextRounds','disease','elasticTouch','alentoCost','uses','combatModifier','skillModifier','activeDefense','baptismCooldown','moraleBonus','initiativeModifier','defenseAdjustment','overhealEH','parasiteTrial','degenerationOnset','dayEnd','maxWeight','maxTargets','blocksMovement','blocksWeaponAttacks'])if(extra[key]!==undefined)entry[key]=extra[key];
    if(original.manualOnly&&original.instant){
      entry.manualOnly=!bonuses?.length;
      entry.instant=entry.manualOnly;
    }
    if(extra.dustRadius!==undefined){
      entry.distance=extra.dustRadius;
      entry.affliction={...original.affliction,poisonDust:true,interval:extra.dustInterval,acuteSeconds:extra.dustAcute,force:extra.dustForce,cramp:extra.dustCramp,vision:extra.dustVision};
    }
    if(extra.pollenRadius!==undefined){entry.distance=extra.pollenRadius;entry.fixedForce=extra.fixedForce;}
    if(extra.temporaryEH!==undefined){
      entry.resourceMode='bonuses';
      entry.bonuses=[...(bonuses??[]),{attribute:'EH',value:extra.temporaryEH}];
      entry.temporaryEH=extra.temporaryEH;
    }
    if(extra.challengeRecovery!==undefined){
      entry.challengeRefill=extra.challengeRecovery>0;
      entry.challengeRecovery=extra.challengeRecovery;
    }
    if(extra.endCondition!==undefined)entry.condition=extra.endCondition||null;
    if(extra.infectionAfter!==undefined)entry.affliction=extra.infectionAfter?{after:extra.infectionAfter}:null;
    if(extra.wormInterval!==undefined)entry.affliction=extra.wormDamage&&extra.wormInterval?{amount:extra.wormDamage,interval:extra.wormInterval,worsens:extra.wormWorsens}:null;
    if(extra.recoverySeconds!==undefined)entry.attributeRecovery=extra.recoverySeconds&&extra.recoveryValue?{seconds:extra.recoverySeconds,bonuses:[{attribute:extra.recoveryAttribute??'FIS',value:extra.recoveryValue}]}:null;
    if(extra.disease!==undefined)entry.markerKey='disease-'+extra.disease;
    if(extra.necroDamage!==undefined)entry.necropotency={...original.necropotency,bonus:extra.necroDamage,immune:Boolean(extra.necroImmune)};
    if(extra.healEH!==undefined)entry.healing={...original.healing,EH:extra.healEH};
    if(extra.tensionLoss!==undefined)entry.tension={...original.tension,loss:extra.tensionLoss,senses:Boolean(extra.tensionSenses)};
    if(extra.influenceModifier!==undefined)entry.influenceSkill={...original.influenceSkill,value:extra.influenceModifier,attribute:extra.influenceAttribute??original.influenceSkill?.attribute??'CAR'};
    if(extra.directDamage!==undefined){entry.damage=extra.directDamage;entry.directEF=extra.directDamage>0;}
    if(extra.harmonyPulse!==undefined||extra.harmonyPenalty!==undefined)entry.harmony={...original.harmony,pulse:extra.harmonyPulse??original.harmony?.pulse??0,damagePenalty:extra.harmonyPenalty??original.harmony?.damagePenalty??0};
    if(extra.modeRules&&original.variants){
      entry.variants={...original.variants};
      for(const [key,mode] of Object.entries(extra.modeRules)){
        if(Object.hasOwn(original.variants,key))entry.variants[key]={...original.variants[key],...mode};
      }
    }
    if(extra.combatLimitRounds!==undefined)entry.combatLimitRounds=extra.combatLimitRounds;
    if(extra.leadPenalty!==undefined)entry.leadAttack={penalty:extra.leadPenalty,unarmedOnly:Boolean(extra.leadUnarmedOnly)};
    if(extra.runBonus!==undefined){
      const walk=(bonuses??[]).reduce((sum,b)=>sum+(b.attribute==='VB'?b.value:0),0);
      entry.wildMovement={mode:'walk',walk,run:extra.runBonus};
    }
    if(incomingAttackPenalty!==undefined)entry.incomingAttackPenalty=incomingAttackPenalty;
    if(secondStrike!==undefined)entry.secondStrike=secondStrike;
    if(clawAttack!==undefined)entry.clawAttack=clawAttack;
    if(fatigue!==undefined)entry.fatigue=fatigue;
    if(techniques!==undefined)entry.techniques=techniques;
    if(variants && original.variants){
      entry.variants={...original.variants};
      for(const [key,mode] of Object.entries(variants)){
        if(Object.hasOwn(original.variants,key))entry.variants[key]={...original.variants[key],variantLabel:mode.variantLabel,...(original.variants[key].instant?{}:{resourceMode:'bonuses',bonuses:mode.bonuses,...(mode.duration!==undefined?{duration:mode.duration,unit:mode.unit}:{}),...(mode.braveryWard!==undefined?{braveryWard:mode.braveryWard}:{})})};
      }
    }
    if(magmaDamage!==undefined)levels[level].magmaEnchantDamage=magmaDamage;
  }
  return {targetMode:'self',resolution:'none',...base,levels};
}

function effectRow({attribute='AGI',value=1,name=''}={}){
  return `<div data-adjustment><label>Valor na ficha<select data-attribute>${options(BONUS_CHOICES,attribute)}</select></label>
    <label data-name-label ${named(attribute)?'':'hidden'}>Nome da habilidade<input data-name maxlength="150" value="${esc(name)}"></label>
    <label>Ajuste<input data-value type="number" required min="-1000000" max="1000000" value="${esc(value)}"></label>
    <button type="button" data-remove-adjustment>Remover efeito</button></div>`;
}
function modeFields(modes){
  return Object.entries(modes).map(([key,m])=>`<fieldset data-rule-mode="${esc(key)}"><legend>${esc(m.variantLabel)}</legend>
    <label>Colunas de combate<input data-mode-combat required type="number" min="-100" max="100" value="${esc(m.combatModifier)}"></label>
    <label>Colunas de habilidade<input data-mode-skill required type="number" min="-100" max="100" value="${esc(m.skillModifier)}"></label>
    <label>Duração<input data-mode-duration required type="number" min="1" value="${esc(m.duration)}"></label>
    <label>Unidade<select data-mode-unit>${options(Object.entries(units),m.unit)}</select></label>
    ${m.asleep===undefined?'':[['asleep','Adormecer'],['blocksSpells','Bloquear magias'],['blocksWeaponAttacks','Bloquear ataques com arma']].map(([flag,label])=>`<label><input type="checkbox" data-mode-flag="${flag}" ${m[flag]?'checked':''}> ${label}</label>`).join('')}
    <label>Condição de término (se preenchida, substitui o prazo)<input data-mode-condition maxlength="200" value="${esc(m.condition)}"></label>
    </fieldset>`).join('');
}
const adjustments=bonuses=>`<div data-effects>${bonuses.map(effectRow).join('')}</div>
    <button type="button" data-add-adjustment>Adicionar efeito</button>`;
function levelBlock({level,duration=1,unit='rounds',bonuses=[],attack,magmaDamage,variants,incomingAttackPenalty,fatigue,techniques,clawAttack,secondStrike,...extra},actor){
  return `<fieldset data-enchant-level="${esc(level)}"><legend>Nível ${esc(level)}</legend>
    <label ${extra.modeRules?'hidden':''}>Duração<input data-duration type="number" required min="1" value="${esc(duration)}"></label>
    <label ${extra.modeRules?'hidden':''}>Unidade<select data-unit>${options(Object.entries(units),unit)}</select></label>
    ${variants?Object.entries(variants).map(([key,v])=>`<fieldset data-mode="${esc(key)}"><legend>${esc(key)}</legend><label>Nome da modalidade<input required data-mode-label value="${esc(v.variantLabel)}"></label>${v.instant?'':`${v.duration===undefined?'':`<label>Duração da modalidade<input data-variant-duration type="number" min="1" required value="${esc(v.duration)}"></label><label>Unidade<select data-variant-unit>${options(Object.entries(units),v.unit)}</select></label>`}${v.braveryWard===undefined?'':`<label>Nível de pavor que a proteção impede<input data-ward type="number" required min="0" value="${esc(v.braveryWard)}"></label>`}${adjustments(v.bonuses??[])}`}</fieldset>`).join(''):adjustments(bonuses)}
    ${extra.modeRules?modeFields(extra.modeRules):''}
    ${tierFields(extra)}
    ${extra.endCondition===undefined?'':`<label>Condição de término (em branco para usar o prazo)<input data-end-condition maxlength="200" value="${esc(extra.endCondition)}"></label>`}
    ${extra.challengeColumn===undefined?'':`<label><input data-challenge-critical type="checkbox" ${extra.challengeCritical?'checked':''}> Converter o primeiro crítico do desafiado</label>`}
    ${extra.wormInterval===undefined?'':`<label><input data-worm-worsens type="checkbox" ${extra.wormWorsens?'checked':''}> Agravar as penalidades a cada intervalo</label>`}
    ${extra.recoverySeconds===undefined?'':`<label>Atributo durante a recuperação<select data-recovery-attribute>${options(skillAttributes.map(k=>[k,k]),extra.recoveryAttribute??'FIS')}</select></label>`}
    ${extra.necroDamage===undefined?'':`<label><input data-necro-immune type="checkbox" ${extra.necroImmune?'checked':''}> Proteger contra controle mental e maldições</label>`}
    ${extra.influenceModifier===undefined?'':`<label>Atributo das habilidades<select data-influence-attribute>${options(skillAttributes.map(k=>[k,k]),extra.influenceAttribute??'CAR')}</select></label>`}
    ${extra.tensionLoss===undefined?'':`<label><input data-tension-senses type="checkbox" ${extra.tensionSenses?'checked':''}> Facilitar Usar os Sentidos em um grau</label>`}
    ${extra.healEH===undefined?'':`<label><input data-overheal-eh type="checkbox" ${extra.overhealEH?'checked':''}> Conceder a EH excedente como temporária</label>`}
    ${extra.parasiteTrial===undefined?'':`<label><input data-parasite-trial type="checkbox" ${extra.parasiteTrial?'checked':''}> Testar RF para a consequência no terceiro dia</label>`}
    ${extra.degenerationOnset===undefined?'':`<label><input data-onset type="checkbox" ${extra.degenerationOnset?'checked':''}> Impedir ações na primeira rodada</label>`}
    ${extra.dayEnd===undefined?'':`<label><input data-day-end type="checkbox" ${extra.dayEnd?'checked':''}> Encerrar também no fim do dia</label>` }
    ${extra.blocksMovement===undefined?'':`<label><input data-block-movement type="checkbox" ${extra.blocksMovement?'checked':''}> Impedir deslocamento</label>`}
    ${extra.blocksWeaponAttacks===undefined?'':`<label><input data-block-weapon type="checkbox" ${extra.blocksWeaponAttacks?'checked':''}> Impedir ataques com arma durante o efeito</label>`}
    ${extra.leadPenalty===undefined?'':`<label><input data-lead-unarmed type="checkbox" ${extra.leadUnarmedOnly?'checked':''}> Penalizar somente ataques desarmados</label>`}
    ${incomingAttackPenalty===undefined?'':`<label>Penalidade nas colunas de quem atacar o evocador<input data-incoming required type="number" min="0" step="1" value="${esc(incomingAttackPenalty)}"></label>`}
    ${secondStrike?`<fieldset><legend>Segundo golpe</legend>
      <label><input data-second-enabled type="checkbox" ${secondStrike.enabled?'checked':''}> Usar a mesma arma mais uma vez</label>
      <label>Ajuste de coluna<input data-second-column type="number" step="1" required value="${Number(secondStrike.column)}"></label>
      <label>Ajuste de níveis do resultado<input data-second-degree type="number" step="1" required value="${Number(secondStrike.degree)}"></label></fieldset>`:''}
    ${clawAttack?`<fieldset><legend>Ataque de garras</legend><label>Nome do ataque na ficha<input data-claw-name maxlength="200" required value="${esc(clawAttack.name)}"></label><label>Dano base a 100%<input data-claw-damage type="number" required min="0" step="1" value="${esc(clawAttack.damage)}"></label></fieldset>`:''}
    ${fatigue?`<fieldset><legend>Após o efeito · Manobra</legend><label>Ajuste (0 desativa)<input data-fatigue type="number" max="0" required value="${esc(fatigue.value)}"></label><label>Duração em minutos<input data-fatigue-min type="number" min="1" required value="${esc(fatigue.minutes)}"></label></fieldset>`:''}
    ${techniques?`<fieldset data-techniques><legend>Técnicas durante o efeito</legend>${['Desviar','Defletir Ataque'].map(t=>`<label><input type="checkbox" data-technique="${t}" ${techniques.names.includes(t)?'checked':''}>${t}</label>`).join('')}<label>Total da técnica<select data-tech-total>${options([['fa','FA da evocação'],['fixed','Valor fixo']],techniques.mode)}</select></label><label>Valor fixo<input type="number" data-tech-value min="1" required value="${esc(techniques.value)}"></label></fieldset>`:''}
    <div data-attack-slot>${attack?attackFields(attack,actor):''}</div>
    <button type="button" data-add-attack ${attack?'hidden':''}>Modificar um ataque</button>
    ${magmaDamage===undefined?'':`<label>Dano adicional de magma<input type="number" min="1" required data-magma-damage value="${Number(magmaDamage)}"></label>`}
    <button type="button" data-remove-level>Remover nível</button></fieldset>`;
}
export function enchantmentPanel(item,base){
  const dragon=/^draconificar(?: \(cr\))?$/iu.test(item.name);
  const wave=/^onda ps[íi]quica(?: \(cr\))?$/iu.test(item.name);
  const editableColumns=/^(?:onda ps[íi]quica|paralisia|doen[çc]as)(?: \(cr\))?$/iu.test(item.name);
  const pollen=/^p[óo]len son[íi]fero [23](?: \(cr\))?$/iu.test(item.name);
  const modal=pollen||/^(ancestralidade|d[úu]vida|desatinar)(?: \(cr\))?$/iu.test(item.name);
  const defaults=Object.entries(base?.levels??{1:{}}).map(([key,row])=>({
    level:Number(key),duration:row.duration??base?.duration??1,unit:row.unit??base?.unit??'rounds',
    modeRules:modal&&row.variants?Object.fromEntries(Object.entries(row.variants).map(([k,m])=>[k,{
      ...(pollen?{asleep:Boolean(m.asleep),blocksSpells:Boolean(m.blocksSpells),blocksWeaponAttacks:Boolean(m.blocksWeaponAttacks)}:{}),
      variantLabel:m.variantLabel,combatModifier:m.combatModifier??row.combatModifier??0,skillModifier:m.skillModifier??row.skillModifier??0,
      duration:m.duration??row.duration??1,unit:m.unit??row.unit??'rounds',condition:m.condition??row.condition??null
    }])):undefined,
    combatModifier:modal?undefined:row.combatModifier??base?.combatModifier??(editableColumns?0:undefined),skillModifier:modal?undefined:row.skillModifier??base?.skillModifier??(editableColumns?0:undefined),
    pollenRadius:pollen?row.distance??base?.distance:undefined,fixedForce:pollen?row.fixedForce??base?.fixedForce:undefined,
    temporaryEH:row.resourceMode==='temporaryEH'?row.temporaryEH:undefined,
    vbOverride:row.vbOverride,servantEF:row.flyingServant==='create'?10:undefined,servantDefense:row.flyingServant==='create'?7:undefined,servantSpeed:row.flyingServant==='create'?30:undefined,
    ...(row.affliction?.poisonDust?{dustRadius:row.distance??base.distance,dustAcute:450,dustInterval:row.affliction.interval,dustForce:3,dustCramp:15,dustVision:4}:{}),
    pointLoss:base?.physicalRounds==='point'?row.pointLoss??1:undefined,
    challengeColumn:row.challengeColumn,challengeRecovery:base?.challenge?(row.challengeRecovery??(row.challengeRefill?20:0)):undefined,challengeCritical:row.challengeCritical,
    endCondition:row.condition??(base?.challenge?base.condition:undefined),
    infectionAfter:base?.useKey==='carne-em-vermes'&&!row.affliction?.interval?row.affliction?.after??0:undefined,
    wormInterval:row.affliction?.worsens?row.affliction.interval:undefined,wormDamage:row.affliction?.worsens?row.affliction.amount:undefined,wormWorsens:row.affliction?.worsens,
    distance:wave?row.distance:undefined,angle:wave?row.angle??base.angle:undefined,blockNextRounds:wave?row.blockNextRounds??0:undefined,
    recoverySeconds:row.attributeRecovery?.seconds,recoveryValue:row.attributeRecovery?.bonuses?.[0]?.value,recoveryAttribute:row.attributeRecovery?.bonuses?.[0]?.attribute,
    disease:row.disease,necroDamage:row.necropotency?.bonus,necroImmune:row.necropotency?.immune,
    moraleBonus:row.moraleBonus,influenceModifier:row.influenceSkill?.attribute?row.influenceSkill.value:undefined,influenceAttribute:row.influenceSkill?.attribute,
    initiativeModifier:row.initiativeModifier,defenseAdjustment:row.defenseAdjustment,tensionLoss:row.tension?.loss,tensionSenses:row.tension?.senses,
    healEH:row.healing?.EH,overhealEH:row.overhealEH,
    baptismCooldown:row.baptismCooldown,parasiteTrial:row.parasiteTrial,degenerationOnset:row.degenerationOnset??(Object.values(base?.levels??{}).some(r=>r.degenerationOnset)?false:undefined),
    directDamage:row.directEF?row.damage:undefined,harmonyPulse:row.harmony?.pulse,harmonyPenalty:row.harmony?.damagePenalty,
    activeDefense:row.activeDefense,dayEnd:row.dayEnd??base?.dayEnd,
    maxWeight:row.maxWeight,maxTargets:row.maxTargets,
    blocksMovement:row.blocksMovement,
    blocksWeaponAttacks:row.blocksWeaponAttacks??base?.blocksWeaponAttacks??(Object.values(base?.levels??{}).some(r=>r.blocksWeaponAttacks!==undefined)?false:undefined),
    leadPenalty:row.leadAttack?.penalty,leadUnarmedOnly:row.leadAttack?.unarmedOnly,combatLimitRounds:row.combatLimitRounds??base?.combatLimitRounds,
    elasticTouch:row.elasticTouch,runBonus:row.wildMovement?.run??(row.wildMovement?row.wildMovement.walk*2:undefined),
    alentoCost:row.alentoCost,uses:row.alentoCost!==undefined?row.uses:undefined,
    secondStrike:row.secondStrike,clawAttack:row.clawAttack,fatigue:row.fatigue,techniques:row.techniques,
    incomingAttackPenalty:row.incomingAttackPenalty,variants:dragon&&row.variants?Object.fromEntries(Object.entries(row.variants).map(([k,v])=>[k,{...v,bonuses:v.bonuses??row.bonuses??[]}])):row.variants&&(/^(poder ancestral|batismo|bravura)(?: \(cr\))?$/iu.test(item.name)||Object.values(row.variants).every(v=>Array.isArray(v.bonuses)))?row.variants:undefined,
    bonuses:row.bonuses??base?.bonuses??[],attack:row.attackAugment??base?.attackAugment,magmaDamage:row.magmaEnchantDamage
  }));
  const rows=stored(item)?.map(row=>({...defaults.find(d=>d.level===row.level),...row}))??defaults;
  const html=`<details data-enchantment open><summary>Encantamento e alteração</summary>
    <div data-enchant-levels>${rows.map(row=>levelBlock(row,item.actor)).join('')}</div>
    <label>Novo nível (1–100)<input data-new-enchant-level type="number" min="1" max="100"></label>
    <button type="button" data-add-enchant-level>Adicionar nível</button></details>`;
  function bind(root){
    const panel=root.querySelector('[data-enchantment]');
    if(!panel)return;
    function refresh(row){
      const key=row.querySelector('[data-attribute]').value;
      row.querySelector('[data-name-label]').hidden=!named(key);
      row.querySelector('[data-name]').required=named(key);
      const input=row.querySelector('[data-value]');
      input.min=['EH','EF'].includes(key)?'0':'-1000000';
      input.readOnly=key==='SKILL_TRAIN';
      if(input.readOnly)input.value='1';
    }
    panel.querySelectorAll('[data-adjustment]').forEach(refresh);
    panel.addEventListener('change',e=>{if(e.target.matches('[data-attribute]'))refresh(e.target.closest('[data-adjustment]'));});
    panel.addEventListener('click',e=>{
      const level=e.target.closest('[data-enchant-level]');
      if(e.target.closest('[data-add-attack]')){
        level.querySelector('[data-attack-slot]').innerHTML=attackFields({},item.actor);
        level.querySelector('[data-add-attack]').hidden=true;
      }
      if(e.target.closest('[data-remove-attack]')){
        level.querySelector('[data-attack-slot]').replaceChildren();
        level.querySelector('[data-add-attack]').hidden=false;
      }
      if(e.target.closest('[data-remove-level]'))level.remove();
      if(e.target.closest('[data-remove-adjustment]'))e.target.closest('[data-adjustment]').remove();
      if(e.target.closest('[data-add-adjustment]')){
        const effects=(e.target.closest('[data-mode]')??level).querySelector('[data-effects]');
        if(effects.children.length>=24)return ui.notifications.warn('Limite de 24 efeitos por nível.');
        effects.insertAdjacentHTML('beforeend',effectRow());refresh(effects.lastElementChild);
      }
      if(e.target.closest('[data-add-enchant-level]')){
        const input=panel.querySelector('[data-new-enchant-level]'),n=input.valueAsNumber;
        if(!Number.isInteger(n)||n<1||n>100)return input.focus();
        const levels=panel.querySelector('[data-enchant-levels]');
        if([...levels.children].some(el=>Number(el.dataset.enchantLevel)===n))return ui.notifications.warn('Este nível já existe.');
        const after=[...levels.children].find(el=>Number(el.dataset.enchantLevel)>n);
        if(pollen||base?.useKey==='furia-grupal'){
          (after??levels).insertAdjacentHTML(after?'beforebegin':'beforeend',levelBlock({...defaults[0],level:n},item.actor));
          input.value='';
          return;
        }
        (after??levels).insertAdjacentHTML(after?'beforebegin':'beforeend',levelBlock({level:n,bonuses:defaults.some(d=>d.runBonus!==undefined)?[{attribute:'VB',value:0}]:[{}],...Object.fromEntries(Object.keys(tierNumbers).filter(k=>defaults.some(d=>d[k]!==undefined)).map(k=>[k,0])),...Object.fromEntries(['degenerationOnset','parasiteTrial'].filter(k=>defaults.some(d=>d[k]!==undefined)).map(k=>[k,false])),...(defaults.some(d=>d.blocksWeaponAttacks!==undefined)?{blocksWeaponAttacks:false}:{}),...(defaults.some(d=>d.secondStrike)?{secondStrike:{enabled:true,column:0,degree:0}}:{}),...(defaults.some(d=>d.clawAttack)?{clawAttack:{name:'Garras',damage:0}}:{})},item.actor));
        input.value='';
      }
    });
  }
  function collect(form){
    const levels=[...form.querySelectorAll('[data-enchant-level]')].map(el=>{
      const level=Number(el.dataset.enchantLevel),duration=el.querySelector('[data-duration]').valueAsNumber,unit=el.querySelector('[data-unit]').value;
      const readBonuses=group=>[...group.querySelectorAll('[data-adjustment]')].map(row=>{
        const attribute=row.querySelector('[data-attribute]').value,value=row.querySelector('[data-value]').valueAsNumber;
        const name=row.querySelector('[data-name]').value.trim();
        if(named(attribute)&&!name)throw Error('Informe o nome da habilidade.');
        return named(attribute)?{attribute,value,name}:{attribute,value};
      });
      const block=el.querySelector('[data-attack-adjustment]');
      const magma=el.querySelector('[data-magma-damage]');
      const modes=[...el.querySelectorAll('[data-mode]')];
      const variants=Object.fromEntries(modes.map(m=>[m.dataset.mode,{variantLabel:m.querySelector('[data-mode-label]').value.trim(),bonuses:readBonuses(m),
        ...(m.querySelector('[data-variant-duration]')?{duration:m.querySelector('[data-variant-duration]').valueAsNumber,unit:m.querySelector('[data-variant-unit]').value}:{}),
        ...(m.querySelector('[data-ward]')?{braveryWard:m.querySelector('[data-ward]').valueAsNumber}:{}),
        ...(!m.querySelector('[data-effects]')?{instant:true}:{})}]));
      for(const mode of Object.values(variants)){
        if(mode.duration!==undefined&&(!Number.isSafeInteger(mode.duration)||mode.duration<1))throw Error('Confira a duração da modalidade.');
        if(mode.braveryWard!==undefined&&(!Number.isSafeInteger(mode.braveryWard)||mode.braveryWard<0))throw Error('Confira o nível de pavor.');
      }
      const penalty=el.querySelector('[data-incoming]');
      const fatigueField=el.querySelector('[data-fatigue]'),tech=el.querySelector('[data-techniques]');
      const extras={};
      for(const field of el.querySelectorAll('[data-rule-mode]')){
        const number=key=>{
          const input=field.querySelector('[data-mode-'+key+']');
          if(!input.validity.valid||!Number.isSafeInteger(input.valueAsNumber))throw Error('Confira os valores da modalidade.');
          return input.valueAsNumber;
        };
        (extras.modeRules??={})[field.dataset.ruleMode]={variantLabel:field.querySelector('legend').textContent,combatModifier:number('combat'),skillModifier:number('skill'),
          ...Object.fromEntries([...field.querySelectorAll('[data-mode-flag]')].map(input=>[input.dataset.modeFlag,input.checked])),
          duration:number('duration'),unit:field.querySelector('[data-mode-unit]').value,condition:field.querySelector('[data-mode-condition]').value.trim()||null};
      }
      for(const field of el.querySelectorAll('[data-tier-number]')){
        if(!field.validity.valid||!Number.isSafeInteger(field.valueAsNumber))throw Error('Confira '+tierNumbers[field.dataset.tierNumber]+'.');
        extras[field.dataset.tierNumber]=field.valueAsNumber;
      }
      const condition=el.querySelector('[data-end-condition]');
      if(condition)extras.endCondition=condition.value.trim();
      for(const [key,selector] of [['challengeCritical','[data-challenge-critical]'],['wormWorsens','[data-worm-worsens]']]){
        const field=el.querySelector(selector);
        if(field)extras[key]=field.checked;
      }
      const recovery=el.querySelector('[data-recovery-attribute]');
      if(recovery)extras.recoveryAttribute=recovery.value;
      const skillAttribute=el.querySelector('[data-influence-attribute]');
      if(skillAttribute)extras.influenceAttribute=skillAttribute.value;
      for(const [key,selector] of [['necroImmune','[data-necro-immune]'],['tensionSenses','[data-tension-senses]'],['overhealEH','[data-overheal-eh]'],['parasiteTrial','[data-parasite-trial]'],['degenerationOnset','[data-onset]']]){
        const field=el.querySelector(selector);
        if(field)extras[key]=field.checked;
      }
      const dayEnd=el.querySelector('[data-day-end]');
      if(dayEnd)extras.dayEnd=dayEnd.checked;
      const movement=el.querySelector('[data-block-movement]');
      if(movement)extras.blocksMovement=movement.checked;
      const blockWeapon=el.querySelector('[data-block-weapon]');
      if(blockWeapon)extras.blocksWeaponAttacks=blockWeapon.checked;
      const leadScope=el.querySelector('[data-lead-unarmed]');
      if(leadScope)extras.leadUnarmedOnly=leadScope.checked;
      const second=el.querySelector('[data-second-enabled]');
      if(second){
        const column=el.querySelector('[data-second-column]').valueAsNumber;
        const degree=el.querySelector('[data-second-degree]').valueAsNumber;
        if(!Number.isSafeInteger(column)||!Number.isSafeInteger(degree))throw Error('Informe ajustes inteiros para o segundo golpe.');
        extras.secondStrike={enabled:second.checked,column,degree};
      }
      const claws=el.querySelector('[data-claw-damage]');
      if(claws){
        const name=el.querySelector('[data-claw-name]').value.trim(),damage=claws.valueAsNumber;
        if(!name||!Number.isSafeInteger(damage)||damage<0)throw Error('Confira o ataque e o dano base das garras.');
        extras.clawAttack={name,damage};
      }
      if(fatigueField)extras.fatigue={value:fatigueField.valueAsNumber,minutes:el.querySelector('[data-fatigue-min]').valueAsNumber};
      if(tech)extras.techniques={names:[...tech.querySelectorAll('[data-technique]:checked')].map(c=>c.dataset.technique),mode:tech.querySelector('[data-tech-total]').value,value:tech.querySelector('[data-tech-value]').valueAsNumber};
      return {...extras,level,duration,unit,bonuses:modes.length?[]:readBonuses(el),...(modes.length?{variants}:{}),...(penalty?{incomingAttackPenalty:penalty.valueAsNumber}:{}),attack:block?readAttack(block):null,...(magma?{magmaDamage:magma.valueAsNumber}:{})};
    });
    if(!levels.length)throw Error('Cadastre pelo menos um nível.');
    return {[`flags.${MODULE_ID}.enchantmentLevels`]:levels};
  }
  return {family:'enchantment',html,bind,collect};
}
