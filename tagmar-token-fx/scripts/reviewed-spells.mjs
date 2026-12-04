import {soulGemChoices} from './encarnacao-corpos.mjs';
import {edgeDistance} from './core.mjs';
import {martyrFields} from './martirio.mjs';
import {preparationSeconds,preparationLabel} from './ritual-time.mjs';
import {sensoryFields,readSensory,validateSensory} from './alteracao-sensorial.mjs';
import {mimicryFields} from './forma-e-mimetismo.mjs';
import {metalShapeFields} from './forma-metalica.mjs';
import {metalFields,readMetalTargets} from './metal.mjs';
import {magmaFields,readMagmaWeapon,validateMagmaWeapon} from './toque-magma.mjs';
import {elasticTouchRange} from './efeitos-corpo.mjs';
import {MODULE_ID,markedActorTokens} from './core.mjs';
import {armorRepairFields,readArmorRepairFields} from './armor-repair.mjs';
import {demonicContainerField} from './prisao-demoniaca.mjs';
import {readTrueAssimilation,trueAssimilationFields} from './assimilacao-verdadeira.mjs';
import {copiedLevels} from './magia-copiada.mjs';
import {ancestralCatalogue,ancestralFields,ancestralLevels,readAncestralFields} from './ancestral-treino.mjs';
import {spiritCatalogue,spiritFields,readSpiritFields} from './espirito-treino.mjs';
import {assimilatedFields,readAssimilatedFields} from './assimilated.mjs';
import {providentialFields,readProvidentialFields} from './providential.mjs';
import {dreamRecipientField} from './dreams.mjs';
import {extraTargetFields,readExtraTargets} from './mental.mjs';
import {nativeDimensionalChoice} from './transport.mjs';
import {illusionChoices,availableIllusions} from './illusion-effects.mjs';
import {potionBatch} from './potions.mjs';
import {enchantmentOptions} from './enchantment-actions.mjs';
import {fxKarmaCost,fxKarmaLimits} from './karma-sphere.mjs';
import {reviewedSpells,reviewedVariant} from './reviewed-spell-data.mjs';
import {catalogueSpellData} from './catalogue-spell-data.mjs';
import {telekinesisFields,telekinesisChoices} from './telecinese.mjs';
import {demonSpellDefinition} from './reserva-demoniaca.mjs';
import {spellFingerprint,spellRuleName,reducedCostEntry} from './catalogue-spell-text.mjs';

// Cópias dos compêndios com o mesmo texto de regra e cabeçalho reordenado.
const equivalentCatalogueText = {
  "1880:cb22818f80df9cc9": "1880:1f1bb91436f25cf7",
  "3680:5aae73d20f334c3e": "3680:da595dce91ac2948",
  "945:cac7af23196b8310": "945:9b37803c5fbb04e8",
  "808:6f435ac5fbd665c3": "808:f870ba8a021a8de7",
  "1968:8a387f6ae687aa1": "1968:c53c9577c36879",
  "2822:d73a8e06deff1ad5": "2822:d0c981fe8a501853",
  "3881:265ac5e0275ded7": "3881:56129c15baf273a9",
  "1263:52c1fdccb125139a": "1263:68c87346dd63814a",
  "1549:99c6540bad529993": "1549:47f0cdac1100f9cb",
  "2024:a33596e7e23cd389": "2024:48e1566bef3b9941",
  "952:3f9674c1e61a1ba2": "952:a0f364e04f7e2db6",
  "2272:4840fa82ff7520aa": "2272:e0035962020d4c88",
  "1382:2cf5dbfbdefff0a5": "1382:64caa6cb4aa9ab35",
  "1195:752965e3bcf9f0eb": "1195:cb059fbd362f3b23",
  "1569:776fc1f434444a12": "1569:25a15da849cc425e",
  "1604:3662a0211cc97250": "1604:6108b8947b4fbbae",
  "3064:3d77952ea38c77bb": "3064:dda60dd00889f687",
  "2579:9aa8fa22f5c9a7ce": "2579:a9876c4305750a3e",
  "1321:f32a71c2c57d1ace": "1321:8367730665132878",
  "2119:d3bd10d18b85a7de": "2119:62a0991e854008b6",
  "1104:50d553e6b7f94eed": "1104:d124264917fc40d",
  "2201:25fc47316f08a092": "2201:7190a02f0e13aea",
  "2088:cc7eff6abbd6f288": "2088:8b100b127fa1df4",
  "2029:8906a4af49f4b5ed": "2029:8d6a5856929a0a35",
  "1074:2bb7e0e587e34598": "1074:ee5b355bfd9abb28",
  "2802:99f172d33a872716": "2802:9384808796aa5be4",
  "2239:784b15cb91cd55a7": "2239:6a954de7a250a67f",
  "914:3a93e10b39549ecc": "914:a238c7878c207740",
  "1698:7d518ba404136e5d": "1698:5f1ab55e7295e445",
  "1824:96d8a3c9a228b67d": "1824:b043e1eacf20867f",
  "3484:6668be32db66d738": "3485:6cde7df3b0bcf074",
  "861:1b86eac07d1231ee": "861:247321f0e26419aa",
  "1127:14465e1171a3d7d3": "1127:2644f150ce4de1d7",
  "2402:a4efcd03d4d74289": "2402:ef9fd83b8d88b09d",
  "2130:3f35910876afe6d9": "2128:621e3c01b17c2b9d"
};

// Versões do bestiário conferidas por nome e texto completo.
const creatureEditions = {
  "transformação coletiva|3022:25151b1d6ef0b146": [
    "transformação coletiva",
    "3022:6fd89ee7a9fd79c0"
  ],
  "elemental da terra|2139:adcfdc9537221606": [
    "elemental da terra",
    "2140:409700e9ebce83b2"
  ],
  "elemental da agua|2197:d9521b10509d4eb4": [
    "elemental da água",
    "2197:4e750f525bb09bc"
  ],
  "elemental do ar|2029:8906a4af49f4b5ed": [
    "elemental do ar",
    "2029:8d6a5856929a0a35"
  ],
  "elemental do fogo|2201:25fc47316f08a092": [
    "elemental do fogo",
    "2201:7190a02f0e13aea"
  ],
  "mutação|1604:3662a0211cc97250": [
    "mutação",
    "1604:6108b8947b4fbbae"
  ],
  "mutação (cr)|1604:3662a0211cc97250": [
    "mutação",
    "1604:6108b8947b4fbbae"
  ],
  "transformação animal (nil)|1468:625758f7e7d285d1": [
    "transformação animal",
    "1468:db1cd08e99f0f39d"
  ],
  "poção da metamorfose|3223:6aa62f77dd88dde1": [
    "poção da metamorfose",
    "2571:49053dd099e054d4"
  ]
};

import {historicalRule} from './historical-rules.mjs';
function spellDefinition(item){
  if(item.type!=='Magia')return null;
  const legacy=historicalRule(item);
  if(legacy)return legacy;
  const demon=demonSpellDefinition(item);
  if(demon)return demon;
  const name=spellRuleName(item.name);
  const description = String(item.system.efeito ?? '').normalize('NFC').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/\s+/g,' ');
  const variant = reviewedVariant(name,description);
  if (variant) return variant;
  for(const [title,entry] of reviewedSpells)if(title.toLocaleLowerCase('pt-BR')===name)return entry;
  const candidates=catalogueSpellData[name];
  if(item.getFlag(MODULE_ID,'cast')?.enabled===true)return null;
  const fingerprint=spellFingerprint(item.system.efeito?.trim()||item.system.descricao);
  const edition=creatureEditions[name+'|'+fingerprint];
  // Bruma Nociva tem uma única entrada catalogada; tolera revisão editorial do texto
  // para que a evocação continue automatizada nas fichas atuais e antigas.
  const uniqueBrumaEdition=name==='bruma nociva'&&Object.keys(candidates??{}).length===1
    ?Object.values(candidates)[0]:undefined;
  const result=candidates?.[fingerprint] ?? candidates?.[equivalentCatalogueText[fingerprint]]
    ?? (edition && catalogueSpellData[edition[0]]?.[edition[1]]) ?? uniqueBrumaEdition ?? reducedCostEntry(item.name,candidates);
  const sync=item.actor?.flags?.tagmarSync;
  const envoy=sync?.categoryCode==='CDV'&&/^enviado(?:\s|$)/iu.test(sync.normalizedName??item.actor?.name??'');
  return result?.celestialGift&&envoy?{...result,freeActivation:true,freeChoosesLevel:true}:result??null;
}

export function reviewedTiers(item,includeDisabled=false) {
  const def=spellDefinition(item);
  if(!def||(!includeDisabled&&item.getFlag(MODULE_ID,'customSpellRule')===true))return null;
  const borrowed=ancestralLevels(item)??copiedLevels(item);
  if(borrowed)return Object.keys(def.levels).map(Number).filter(level=>borrowed.includes(level));
  const known=Number(item.system.nivel)||0;
  if(def.variableEffectLevel)return Array.from({length:Math.max(0,Math.min(1000,Math.floor(known)))},(_,index)=>index+1);
  const limit=def.freeChoosesLevel?Math.min(Number(item.actor?.system.estagio)||0,Math.max(1,known)):known;
  return Object.keys(def.levels).map(Number).filter(level=>def.innatePower||level<=limit);
}

export function unavailableSpellMessage(item) {
  const known = Number(item.system.nivel) || 0;
  const definition = spellDefinition(item);
  const levels = Object.keys(definition?.levels ?? {}).map(Number).filter(Number.isFinite);
  const first = definition?.variableEffectLevel ? 1 : Math.min(...levels);
  if (Number.isFinite(first) && known < first)
    return item.name + ' está no nível ' + known + ' nesta ficha. O primeiro efeito exige nível ' + first + '.';
  return 'Nenhum efeito de ' + item.name + ' disponível nesta ficha para o nível selecionado.';
}

export const isInnatePower=item=>spellDefinition(item)?.innatePower===true;
export const isFreeActivation=item=>spellDefinition(item)?.freeActivation===true;
export const canChooseFreeSpellTier=item=>spellDefinition(item)?.freeChoosesLevel===true;

function skillRuleFor(item, level, rule, force) {
  const rank = Math.ceil(level / 2);
  switch (spellRuleName(item.name)) {
    case 'escrita': return {name:'Escrita', impossibleFrom:level===9?5:8, value:rank, limited:true, optional:'O teste usa a língua escolhida na evocação?'};
    case 'conhecimento': return {all:true, column:true, value:level, limited:true, optional:'Este teste serve para obter informação?'};
    case 'captação da verdade': return {name:'Persuasão', column:[1,3,7].includes(level), value:({1:-2,3:-4,5:-1,7:-6,9:-2})[level], optional:'O alvo está tentando sustentar uma mentira?'};
    case 'sorte': return level === 10 ? {all:true, value:1} : null;
    case 'títere sinistro': return level === 9 ? {name:'Ações Furtivas',value:1,optional:'É a projeção que está tentando passar despercebida?'} : null;
    case 'rastreamento': return level >= 7 ? {name:'Ações Furtivas',value:level === 9 ? 2 : 1,optional:'Você segue a trilha e já pressentiu os inimigos à espreita?'} : null;
    case 'olhos da cobiça': return {names:['Negociação','Persuasão'],impossibleFrom:level===9?6:8,value:rank};
    case 'memorização': return {names:['Usar os Sentidos','Percepção'],value:2,optional:'O teste de percepção é sobre a imagem ou o som memorizado?'};
    case 'sentido natural': return {name:'Usar os Sentidos',value:-1,optional:'Você está percebendo os arredores do seu corpo físico?',otherwise:level >= 7 ? (level === 9 ? 2 : 1) : 0};
    case 'aprimorar habilidades': return {trained:true,impossibleFrom:level===9?6:8,singleImpossible:level===9,names:['Acrobacias','Ações Furtivas','Aplicar Esforço','Carpintaria','Corrida','Escalar Superfícies','Escapar','Lidar com Animais','Manusear Armadilhas','Medicina','Montar Animais','Natação','Navegação','Seguir Trilhas','Sobrevivência','Trabalhos Manuais','Usar os Sentidos','Usar Sentidos','Venefício'],value:level === 1 ? 1 : 2,limited:true,optional:'Esta é uma das habilidades que você escolheu para o encanto e deseja gastar um uso?'};
    case 'unidade natural': return level===1 ? {name:'Ações Furtivas',value:1,optional:'Você usa a camuflagem perto de árvores?'} : null;
    case 'escárnio':
      rule.resourceMode='bonuses'; rule.bonuses=[{attribute:'SKILL_NAME',name:'Persuasão',value:({1:-2,3:-2,5:-4,7:-6,8:-8,9:-10})[level]}];
      return null;
    case 'arapuca': return {names:level===1?['Manusear Armadilhas']:['Trabalhos Manuais','Manusear Armadilhas'],column:true,
      values:{'trabalhos manuais':({3:2,5:4,7:5,9:6,10:7})[level],'manusear armadilhas':({1:2,3:3,5:5,7:6,9:8,10:10})[level]},optional:'Você está construindo ou montando a armadilha desta magia?'};
    case 'vigília': return {all:true,vigil:level,column:true,optional:'O personagem está dormindo e usa Vigília para este teste?'};
    case 'movimento ardiloso': rule.opposedSkill={observers:true,value:level>=7?-2:-1}; return null;
    case 'animalidade': return {all:true,groups:['manobra','subterfugio','geral'],column:true,value:level < 5 ? 2 : level < 9 ? 4 : 6,
      animalLevel:level, optional:'Este uso físico da habilidade aproveita a adaptação ao ambiente natural?'};
    case 'atormentar':
      rule.opposedSkill = {all:true,column:true,value:rank};
      return {all:true,column:true,value:-2*rank,optional:'O feiticeiro está presente nesta ação?'};
    case 'empatia':
      rule.opposedSkill = {empathy:true,value:level < 5 ? 1 : 2};
      return null;
    case 'draconificar': return {attribute:'PER',all:true,value:1};
    case 'mestre artífice': return {all:true,value:({1:1,5:2,9:3})[level],limited:true,optional:'Este teste é para montar ou desmontar um objeto?'};
    case 'bruma nociva': return {all:true,column:true,value:-(level===1?1:1+level/2),optional:'Este teste depende de visão ou audição?'};
    case 'conhecimento linguístico': return {names:['Língua','Línguas','Escrita','Códigos'],value:Math.min(5,level===1?1:1+level/2),optional:'Você está usando o bônus da magia na língua escolhida?'};
    case 'correntes de gleipnir':
      if (level >= 3) {
        rule.resourceMode='bonuses';
        rule.bonuses=['Acrobacias','Aplicar Esforço','Corrida','Escalar Superfícies'].map(name=>({attribute:'SKILL_NAME',name,value:force}));
      }
      return null;
    default: return null;
  }
}

export function reviewedRule(item,tier,variant) {
  const options=reviewedTiers(item);
  if(options===null)return null;
  if(!options.length)return {unlearned:true};
  const level=tier??options.at(-1);
  if(!options.includes(level))throw Error(`Este nível de ${item.name} não está disponível na ficha.`);
  const {levels,...spell}=spellDefinition(item);
  const entry=levels[spell.variableEffectLevel?1:level],variants=entry.variants;
  if(variant!==undefined&&(!variants||!Object.hasOwn(variants,variant)))throw Error('Modalidade inválida para este nível.');
  const selected=variants?.[variant??Object.keys(variants)[0]];
  const rule={...spell,...entry,...selected};
  if(rule.celestialGuard && item.actor?.system.deus?.trim())delete rule.recordSubject;
  if (['Área natural examinada', 'Ambiente fechado assombrado'].includes(rule.recordSubject)) rule.recordOptional = true;
  if(rule.sphereSpeedFactor)rule.damage=rule.sphereSpeedFactor*Math.max(0,Number(item.actor?.type==='NPC'?item.actor.system.v_base:item.actor?.system.vb)||0);
  const known=Number(item.system.nivel);
  const aura=Number(item.actor?.system.atributos?.AUR)||0;
  const extra=Math.max(0,Number(item.system.total?.valorKarma)||0);
  const stage=Math.max(known,Number(item.actor?.system.estagio)||0);
  const skillDifficulty = skillRuleFor(item,level,rule,known+aura+extra) ?? rule.skillDifficulty;
  return {...rule,skillDifficulty,range:elasticTouchRange(item,rule.range),enabled:true,useType:rule.preparedSummon||rule.summonBlueprint||rule.summonBlueprints?'summon':rule.resolution==='rm'?'resistance':'effect',
    shape:rule.shape??(rule.targetMode==='self'?'self':'targets'),fa:rule.fixedForce??(rule.innatePower?Math.max(rule.powerLevel??1,known)+aura+extra:Math.min(stage,known+extra)+aura),reviewedLevel:level,
    effectName:rule.healing&&!rule.persistHealingMarker||rule.instant?'':rule.innatePower?(selected?.variantLabel??item.name):item.name+' '+level,effectNote:[entry.note,selected?.extraNote??entry.extraNote,spell.note,item.getFlag(MODULE_ID,'creatureSpellTitle')].filter(Boolean).join(' '),effectCondition:rule.condition??null};
}

import {fieldModifiers,modulatedPayment,modulatedFA} from './modulacao-mistica.mjs';
import {naturalPairConfirmation} from './ritos-combinados.mjs';
import {hydraHeadCount} from './veneno-hidra.mjs';
import {checkClimateTemperature,climateExposure} from './protecao-climatica.mjs';
import {meleeSpellWeaponField} from './annihilation.mjs';
import {ganisWeaponField} from './ganis-weapon.mjs';
import {manaWeaponCatalogue,manaTemplatesField,manaTemplateSelection} from './mana-weapon.mjs';
import {weaponEnchantmentField,readWeaponEnchantment} from './armas-encantadas-effects.mjs';
import {canDeclareDarkMagic} from './obscurecer-effects.mjs';
import {bladeEnchantmentField} from './blade-enchantment.mjs';
import {honorRelicField} from './honor-place.mjs';
import {rootChoiceFields} from './mystic-roots.mjs';
import {necrocontrolFields} from './undead-control.mjs';
import {legionFields,initialLegionTargets} from './legion.mjs';
import {fairyRayFields,readFairyRays,groupFairyRays} from './fairy-rays.mjs';

const units={seconds:['segundo','segundos'],rounds:['rodada','rodadas'],minutes:['minuto','minutos'],hours:['hora','horas'],days:['dia','dias']};
const durationLabel=rule=>{
  if(rule.variants)return 'escolha a modalidade';
  if(rule.healing)return 'cura imediata';
  if(rule.instant)return 'efeito imediato';
  if(rule.condition)return rule.condition;
  if(rule.durationFromAmount)return 'informe a duração';
  if(!Number.isFinite(rule.duration)||!units[rule.unit])return 'duração conforme o efeito';
  const [amount,unit]=rule.unit!=='seconds'?[rule.duration,rule.unit]:
    [[86400,'days'],[3600,'hours'],[60,'minutes'],[1,'seconds']]
      .filter(([size])=>rule.duration%size===0).map(([size,key])=>[rule.duration/size,key])[0];
  return amount+' '+units[unit][amount===1?0:1];
};
const escape=value=>foundry.utils.escapeHTML(String(value));
export function reviewedRecord(rule,subject,trigger) {
  if(!rule.recordSubject)return null;
  const name=typeof subject==='string'?subject.trim():'';
  if(rule.recordOptional&&!name)return null;
  const maxLength=rule.recordChars??(rule.recordWords?500:100);
  if(!name||name.length>maxLength)throw Error('Preencha '+rule.recordSubject+' em até '+maxLength+' caracteres.');
  if(rule.recordWords&&name.split(/\s+/u).length>rule.recordWords)throw Error(rule.recordSubject+' deve ter até '+rule.recordWords+' palavras.');
  if(!rule.recordTrigger)return {subject:name};
  const condition=typeof trigger==='string'?trigger.trim():'';
  const words=rule.recordTriggerWords??15;
  if(!condition||condition.length>(rule.recordTriggerChars??200)||condition.split(/\s+/).length>words)
    throw Error(rule.recordTriggerLabel??'Informe uma condição de disparo de até 15 palavras.');
  return {subject:name,trigger:condition};
}
const potionSelection=row=>Object.fromEntries([...row.querySelectorAll("[data-potion-component]")].filter(select=>select.value).map(select=>[select.dataset.potionComponent,Number(select.value)]));

function liveAttackTargets(rule) {
  return rule.targetMode === 'targets' && rule.resolution === 'attack' && !rule.projectiles && !rule.beamCount && !rule.fairyRays;
}

export async function chooseReviewedTier(item,selectedLevel,selectedKarma,preferredVariant,source,allowedModes) {
  const available=allowedModes?[...allowedModes.keys()]:reviewedTiers(item);
  const options=selectedLevel===undefined?available:available.filter(level=>level===selectedLevel);
  if(!options.length)throw Error(unavailableSpellMessage(item));
  const effectOperation=reviewedRule(item,options[0]).enchantment;
  const innate=isInnatePower(item)||isFreeActivation(item);
  const askKarma=!innate&&selectedKarma===undefined&&effectOperation!=="break";
  const effectChoices=effectOperation?enchantmentOptions(item,effectOperation):[];
  if(effectOperation&&!effectChoices.length)throw Error("Marque um alvo com encanto elegível na aba Efeitos.");
  if(!askKarma&&options.length===1&&!liveAttackTargets(reviewedRule(item,options[0]))&&!reviewedRule(item,options[0]).sensoryLimit&&!reviewedRule(item,options[0]).confirm&&!reviewedRule(item,options[0]).manualOnly&&!reviewedRule(item,options[0]).variants&&!reviewedRule(item,options[0]).trueAssimilation&&!reviewedRule(item,options[0]).recordSubject&&!reviewedRule(item,options[0]).justiceWeapon&&!reviewedRule(item,options[0]).bloodCurse&&!canDeclareDarkMagic(item,reviewedRule(item,options[0])))
    return {level:options[0],karmaSpent:selectedKarma};
  const karma=askKarma?await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs'):null;
  const choices=options.map(level=>`<option value="${level}" ${level===options.at(-1)?'selected':''}>Nível ${level}${selectedLevel===undefined?' · '+escape(durationLabel(reviewedRule(item,level))):''}</option>`).join('');
  const library=options.some(level=>reviewedRule(item,level).spiritTraining)?await spiritCatalogue():[];
  const ancestors=options.some(level=>reviewedRule(item,level).ancestralTraining)?await ancestralCatalogue():[];
  const manaCatalogue=options.some(level=>Object.values(reviewedRule(item,level).variants??{}).some(mode=>mode.manaBlade?.kind==='create'))?await manaWeaponCatalogue(item.actor):[];
  const souls=options.some(level=>reviewedRule(item,level).soulRite?.mode==='gem')?soulGemChoices(item.actor):[];
  const preparedForms=[...(item.actor?.getFlag(MODULE_ID,'preparedSummons')??[])]
    .filter(entry=>typeof entry?.uuid==='string'&&entry.uuid&&typeof entry?.name==='string')
    .sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  const explanations=options.map((level,index)=>{
    const rule=reviewedRule(item,level);
    const mode=rule.allowManualObject?'<label><input type="checkbox" data-manual-object> '+escape(rule.manualLabel??'Usar em objeto (resolver na mesa)')+'</label>':'';
    const targets=rule.projectiles?markedActorTokens():[];
    const split=targets.length===2?'<label>Alvo de dois dardos<select data-extra-projectile><option value="">Escolha</option>'+
      targets.map(token=>'<option value="'+escape(token.id)+'">'+escape(token.name)+'</option>').join('')+'</select></label>':'';
    const beamTargets=rule.beamCount?markedActorTokens().filter(token=>token.actor?.uuid!==item.actor?.uuid):[];
    const beams=rule.beamCount?Array.from({length:rule.beamCount},(_,i)=>'<label>Alvo do feixe '+(i+1)+
      '<select data-beam-target>'+ (beamTargets.length===1?'':'<option value="">Escolha</option>')+
      beamTargets.map(token=>'<option value="'+escape(token.id)+'">'+escape(token.name)+'</option>').join('')+'</select></label>').join(''):'';
    const rays=fairyRayFields(rule.fairyRays,markedActorTokens().filter(token=>token.actor?.uuid!==item.actor?.uuid),escape);
    const completion=rule.chooseHealingCompletion?'<label>Tempo de música<select data-healing-completion><option value="">Escolha</option><option value="1">Completou seis horas</option><option value="0.5">Interrompida a partir de três horas</option><option value="0">Interrompida antes de três horas</option></select></label>':'';
    const variants=rule.variants?'<label>Modalidade<select data-cast-variant><option value="">Escolha</option>'+
      Object.entries(rule.variants).filter(([key])=>!allowedModes||allowedModes.get(level).includes(key)).map(([key,value])=>'<option value="'+escape(key)+'">'+escape(value.variantLabel+' · '+durationLabel({...reviewedRule(item,level,key),variants:undefined}))+'</option>').join('')+'</select></label>':'';
    const anchors=rule.powerAnchor?markedActorTokens():[];
    const anchor=anchors.length?'<label>Árvore da dríade<select data-power-anchor><option value="">Mesmo ponto ou fora do mapa</option>'+
      anchors.map(token=>'<option value="'+escape(token.id)+'">'+escape(token.name)+'</option>').join('')+'</select></label>':'';
    const subjectRule=[rule,...Object.values(rule.variants??{})].find(entry=>entry.recordSubject);
    const shapeForm=Boolean(subjectRule&&[rule,...Object.values(rule.variants??{})].some(entry=>entry.body));
    const textArea=subjectRule?.recordChars>500;
    const subjectFields=subjectRule?.recordFields?.map(field=>{
      const hidden=field.gmOnly&&!game.user.isGM?' hidden':'';
      const optional=field.optional?' (opcional)':'';
      const control=field.type==='select'
        ? '<select data-record-field="'+escape(field.key)+'"'+(field.required?' required':'')+'><option value="">Escolha</option>'+field.choices.map(value=>'<option value="'+escape(value)+'">'+escape(value)+'</option>').join('')+'</select>'
        : '<input type="text" maxlength="'+(field.maxLength??160)+'" data-record-field="'+escape(field.key)+'">';
      return '<label data-record-field-row="'+escape(field.key)+'"'+hidden+'>'+escape(field.label)+optional+control+(field.help?'<small>'+escape(field.help)+'</small>':'')+'</label>';
    }).join('');
    const subjectSelect=subjectRule?.recordChoices?'<select data-record-subject><option value="">Escolha</option>'+
      subjectRule.recordChoices.map(value=>'<option value="'+escape(value)+'">'+escape(value)+'</option>').join('')+'</select>':null;
    const subject=rule.soulRite?.mode==='gem'
      ? '<div><p>Marque o corpo receptor no mapa. O ritual custa '+(15*level)+' M.P.</p><label>Alma e gema<select data-record-subject><option value="">Escolha</option>'+
        souls.map(soul=>'<option value="'+escape(soul.value)+'">'+escape(soul.label)+'</option>').join('')+
        '<option value="Renovar">Renovar incorporação do corpo marcado</option></select></label>'+
        (souls.length?'':'<p>Nenhuma alma disponível nas gemas do inventário. Use Cárcere de Almas para aprisionar uma alma antes de incorporar.</p>')+'</div>'
      :rule.martyrdom?martyrFields(item.actor,game.user.isGM):rule.pyromancy
      ? '<label>Origem da chama<select data-pyro-origin>'+
        '<option value="existente">Manipular fogo existente</option>'+
        (rule.pyromancy.create?'<option value="criar">Criar fogo</option>':'')+'</select></label>'+
        '<label>Combustível no local<select data-pyro-fuel-choice><option value="">Escolha</option>'+
        '<option value="com combustível">Com combustível</option><option value="sem combustível">Sem combustível</option></select></label>'
      : subjectRule?subjectFields?'<fieldset class="tagmar-record-fields" data-record-subject-row><legend>'+escape(subjectRule.recordSubject)+'</legend>'+subjectFields+'</fieldset>':'<div data-record-subject-row><label>'+escape(subjectRule.recordSubject)+(rule.recordOptional?' (opcional)':'')+(subjectSelect??(textArea?'<textarea rows="4" maxlength="'+subjectRule.recordChars+'" data-record-subject></textarea>':'<input type="text" maxlength="'+(subjectRule.recordChars??(rule.recordWords?500:100))+'" data-record-subject>'))+'</label>'+(shapeForm?'<label>Selecionar criatura preparada (opcional)<select data-prepared-form><option value="">Escolha uma criatura preparada</option>'+preparedForms.map(entry=>'<option value="'+escape(entry.uuid)+'">'+escape(entry.name)+'</option>').join('')+'</select></label><small>Ou informe o nome ou UUID manualmente acima. O nível da magia ainda valida a forma.</small>':'')+'</div>':'';
    const triggerRule=[rule,...Object.values(rule.variants??{})].find(entry=>entry.recordTrigger);
    const trigger=triggerRule?'<label data-record-trigger-row>'+escape(triggerRule.recordTriggerLabel??'Condição de disparo (até 15 palavras)')+'<input type="text" maxlength="'+(triggerRule.recordTriggerChars??200)+'" data-record-trigger></label>':'';
    const sacrifice=rule.sacrificeLimits?Object.entries(rule.sacrificeLimits).map(([key,max])=>'<label>'+key.toUpperCase()+' a sacrificar<input type="number" min="1" max="'+max+'" step="1" value="1" data-sacrifice-'+key+'></label>').join(''):'';
    const activeEffect=effectOperation?'<label>Encanto ativo<select data-active-enchantment><option value="">Escolha</option>'+
      effectChoices.map(({value,label})=>'<option value="'+escape(value)+'">'+escape(label)+'</option>').join('')+'</select></label>':'';
    const trans=rule.transport;
    const dimension=trans?.kind==="group"?[5,7].filter(tier=>nativeDimensionalChoice(item,tier,reviewedTiers)) : [];
    const combined=dimension.length?'<label>Combinar com Transporte Dimensional<select data-transport-combine><option value="">Sem combinação</option>'+dimension.map(tier=>'<option value="'+tier+'">Nível '+tier+' (+'+tier+' Karma)</option>').join('')+'</select></label>':'';
    const illusion=rule.illusionLimit?Object.entries(illusionChoices(item.actor,reviewedTiers)).filter(([,data])=>data.levels.length).map(([key,data])=>'<label>'+escape(data.name)+'<select data-illusion-part="'+key+'"><option value="">Sem componente</option>'+data.levels.map(tier=>'<option value="'+tier+'">Nível '+tier+'</option>').join('')+'</select></label>').join(''):'';
    const illusionTarget=rule.illusionAddon?'<label>Ilusão ativa<select data-illusion-target><option value="">Escolha a ilusão</option>'+availableIllusions(item,rule.illusionAddon.mind?"mind":"matter").map(effect=>'<option value="'+escape(effect.id)+'">'+escape(effect.name)+'</option>').join('')+'</select></label>':'';
    const potion=rule.potion?Object.entries(rule.potion.components??{}).map(([label,tiers])=>'<label>'+escape(label)+'<select data-potion-component="'+escape(label)+'"><option value="">Sem efeito</option>'+Object.entries(tiers).map(([tier,data])=>'<option value="'+tier+'">'+escape(data.note)+' · nível '+tier+'</option>').join('')+'</select></label>').join('')+'<output data-potion-cost></output>':'';
    const deathAge=rule.deathRite?'<label>Tempo desde a morte ('+(rule.deathRite.kind==='martyr'?'dias':'segundos')+')<input type="number" min="0" step="1" required data-death-age></label>':'';
    const climate=rule.climateProtection?'<label>Temperatura ambiente (°C)<input type="number" min="-273.15" step="any" placeholder="Se conhecida" data-climate-temperature></label>':'';
    const wound=rule.variants&&Object.values(rule.variants).some(mode=>mode.magmaRegeneration)
      ?'<label>EF perdida no ferimento<input type="number" min="1" max="10000" step="1" data-magma-wound></label>':'';
    const amountRule=rule.amountLabel?rule:Object.values(rule.variants??{}).find(mode=>mode.amountLabel);
    const amount=amountRule?'<label data-amount-row><span>'+escape(amountRule.amountLabel)+'</span><input type="number" min="'+(amountRule.amountMin??1)+'" value="'+((rule.hydraVenom||rule.hydraArmor)?hydraHeadCount(item.actor):(amountRule.amountMin??''))+'" max="'+(amountRule.amountMax??1000000)+'" step="1" data-spell-amount></label>':'';
    const demon=rule.demonControl?.pair==='same'?'<label>Demônio que fica sem RM<select data-demon-exempt><option value="">Escolha</option>'+
      markedActorTokens().map(token=>'<option value="'+escape(token.id)+'">'+escape(token.name)+'</option>').join('')+'</select></label>':'';
    const armor=armorRepairFields(item,rule);
    const assimilated=(rule.demonicPrison?demonicContainerField(item):'')+(rule.trueAssimilation?trueAssimilationFields(item):'')+assimilatedFields(rule,item)+spiritFields(rule,item,library)+ancestralFields(rule,item,ancestors);
    const providential=providentialFields(rule,item);
    const dreams=rule.dream?.max?dreamRecipientField(item):'';
    const mental=extraTargetFields(rule,markedActorTokens());
    const confirmation=naturalPairConfirmation(item,level,rule.confirm??Object.values(rule.variants??{}).find(mode=>mode.confirm)?.confirm);
    const check=confirmation?'<label data-confirm-label><input type="checkbox" data-tier-confirm> '+escape(confirmation)+'</label>':'';
    const attention=rule.attention?.length?'<section class="tagmar-cast-attention"><h4>O que observar</h4>'+rule.attention.map(step=>'<p><strong>'+escape(step.title)+':</strong> '+escape(step.text)+'</p>').join('')+'</section>':'';
    return `<div data-tier="${level}" ${index===options.length-1?'':'hidden'}><p data-tier-note>${escape(rule.effectNote)}</p>${mode}<p data-preparation hidden></p>${check}${attention}<p data-live-attack-targets aria-live="polite" hidden></p>${rule.mysticShield?`<label>Raio do escudo (metros, até ${level} m)<input data-shield-radius type="number" step="any" min="0" max="${level}" value="${level}" required></label>`:''}${telekinesisFields(rule,markedActorTokens(),escape)}${split}${beams}${rays}${rootChoiceFields(rule)}${legionFields(rule.legion,markedActorTokens(),escape)}${completion}${variants}${activeEffect}${anchor}${illusion}${illusionTarget}${combined}${demon}${necrocontrolFields(rule,markedActorTokens(),escape)}${mental}${dreams}${providential}${assimilated}${subject}${honorRelicField(rule,markedActorTokens())}${bladeEnchantmentField(item,rule,escape)}${weaponEnchantmentField(item,rule,markedActorTokens(),source)}${manaTemplatesField(rule,manaCatalogue)}${canDeclareDarkMagic(item,rule)?'<label><input type="checkbox" data-dark-magic> Esta é uma magia de trevas</label>':''}${ganisWeaponField(item,rule,escape)}${meleeSpellWeaponField(item,rule,escape)}${armor}${deathAge}${climate}${metalFields(item,rule,escape)}${metalShapeFields(rule)}${mimicryFields(rule)}${magmaFields(item,rule,escape)}${sensoryFields(rule.sensoryLimit)}${wound}${amount}${potion}${trigger}${sacrifice}</div>`;
  }).join('');
  const selectName=spellDefinition(item)===reviewedSpells.get('Amizade')?'friendshipLevel':'reviewedLevel';
  const karmaFields=askKarma?'<div class="form-group"><label for="tagmar-fx-karma-spent">Karma a gastar</label><div class="form-fields"><input id="tagmar-fx-karma-spent" name="karmaSpent" type="number" step="1" required><output data-cast-fa aria-live="polite"></output></div></div>':'';
  let targetListener,weaponMoveListener;
  return foundry.applications.api.DialogV2.wait({
    modal:false,
    close:()=>{ if (targetListener != null) Hooks.off('targetToken', targetListener); if(weaponMoveListener!=null)Hooks.off('updateToken',weaponMoveListener); },
    window:{title:'Efeito de '+item.name},
    content:(innate&&!canChooseFreeSpellTier(item)?'<label hidden><select name="':'<label>Nível do efeito<select name="')+selectName+'">'+choices+'</select></label>'+karmaFields+explanations,
    buttons:[
      {action:'cast',label:innate?'Usar poder':'Evocar',default:true,callback:async(_event,button)=>{
        const level=Number(button.form.elements[selectName].value);

        const row=button.form.querySelector('[data-tier="'+level+'"]');
        const variant=row.querySelector('[data-cast-variant]')?.value||undefined;
        const rule=reviewedRule(item,level,variant);
        const karmaSpent=innate||rule.freeActivation?undefined:effectOperation==="break"?level:askKarma?button.form.elements.karmaSpent.valueAsNumber:selectedKarma;
        const manual=rule.manualOnly||row.querySelector('[data-manual-object]')?.checked||false;
        const paymentMode=button.form.querySelector('[data-spell-payment]')?.value;
        if(paymentMode)await karma.rememberPayment(item.actor,paymentMode);
        if(karma&&!rule.freeActivation)(manual?karma.spellCastCost(item,level,karmaSpent):fxKarmaCost(karma,item,level,karmaSpent,!!rule.sphere));
        const deathAge=row.querySelector('[data-death-age]')?.valueAsNumber;
        if(rule.deathRite&&(!Number.isSafeInteger(deathAge)||deathAge<0))throw Error('Informe o tempo desde a morte.');
        const climate=row.querySelector('[data-climate-temperature]');
        const temperature=climate?.value?checkClimateTemperature(climate.valueAsNumber):undefined;
        const amount=row.querySelector(rule.mysticShield?'[data-shield-radius]':rule.magmaRegeneration?'[data-magma-wound]':'[data-spell-amount]')?.valueAsNumber;
        if(rule.mysticShield&&!(amount>0&&amount<=level))throw Error('Escolha um raio maior que zero, até '+level+' m.');
        if(rule.amountLabel&&(!Number.isSafeInteger(amount)||amount<(rule.amountMin??1)||amount>(rule.amountMax??1000000)))throw Error('Confira a quantidade informada.');
        if(!manual&&rule.demonicPrison&&rule.confirm&&!row.querySelector('[data-tier-confirm]')?.checked)
          throw Error('Confirme as condições da magia antes de evocar.');
        const potionComponents=rule.potion?potionSelection(row):undefined;
        if(rule.potion)potionBatch(rule.potion,level,amount,potionComponents);
        const extraProjectile=row.querySelector('[data-extra-projectile]')?.value;
        const completion=row.querySelector('[data-healing-completion]')?.value;
        const sacrifice=rule.sacrificeLimits?{ef:row.querySelector('[data-sacrifice-ef]').valueAsNumber,eh:row.querySelector('[data-sacrifice-eh]').valueAsNumber}:undefined;
        if(rule.variants&&!variant)throw Error('Escolha a modalidade.');
        if(rule.lycanthropy&&!row.querySelector('[data-record-field="stress"]')?.value)throw Error('Escolha o estado inicial da Licantropia Lupina.');
        const subject=rule.martyrdom ? [row.querySelector('[data-record-subject]').value,...(game.user.isGM?[row.querySelector('[data-martyr-allies]').value,row.querySelector('[data-martyr-enemies]').value]:[])].join('|').replace(/\|+$/,'') :rule.pyromancy
          ? [row.querySelector('[data-pyro-origin]').value,row.querySelector('[data-pyro-fuel-choice]').value].join(' | ')
          :rule.lycanthropy?['stress','situation','affection'].map(key=>row.querySelector('[data-record-field="'+key+'"]')?.value.trim()??'').join('|').replace(/\|+$/,'')
          : row.querySelector('[data-prepared-form]')?.value||row.querySelector('[data-record-subject]')?.value;
        const record=reviewedRecord(rule,subject,row.querySelector('[data-record-trigger]')?.value);
        const fairyRays=rule.fairyRays?readFairyRays(row):undefined;
        if(fairyRays)groupFairyRays(rule.fairyRays,fairyRays,new Map(markedActorTokens().map(token=>[token.id,token.actor?.uuid])));
        const legionInitial=rule.legion?.chain?initialLegionTargets(rule.legion,markedActorTokens().map(token=>token.id),
          [...row.querySelectorAll('[data-legion-initial]:checked')].map(input=>input.dataset.legionInitial)):undefined;
        const necroCreated=rule.necrocontrol?[...row.querySelectorAll('[data-necro-created]:checked')].map(input=>input.dataset.necroCreated):undefined;
        const rootChoices=rule.mysticRoots?{rootTargetEF:row.querySelector('[data-root-ef]').checked,
          rootTargetLarge:row.querySelector('[data-root-large]').checked}:undefined;
        const honorWeapon=row.querySelector('[data-honor-relic]')?.value;
        const meleeWeapon=row.querySelector('[data-melee-spell-weapon]')?.value;
        const ganisWeapon=row.querySelector('[data-ganis-weapon]')?.value;
        const weaponEnchantments=readWeaponEnchantment(row);
        const manaTemplates=manaTemplateSelection(row,rule.manaBlade);
        const darkMagic=row.querySelector('[data-dark-magic]')?.checked===true;
        const enchantedBlade=row.querySelector('[data-enchant-blade]')?.value;
        const sensory=rule.sensoryLimit?validateSensory(readSensory(row,rule.sensoryLimit),rule.sensoryLimit):undefined;
        const magmaWeapon=readMagmaWeapon(row);
        if(rule.magmaEnchantDamage)validateMagmaWeapon(item.actor,magmaWeapon);
        return {level,karmaSpent,paymentMode,manual,sensory,magmaWeapon,metalTargets:readMetalTargets(row),copyChoices:[...row.querySelectorAll('[data-mimicry] option:checked')].map(option=>option.value),metalShapeWeapon:rule.metalShape?.kind==='carried'?row.querySelector('[data-metal-shape-weapon]')?.value:undefined,telekinesisTargets:rule.telekinesis?telekinesisChoices(row):undefined,amount,deathAge,temperature,potionComponents,fairyRays,legionInitial,necroCreated,rootChoices,honorWeapon,enchantedBlade,weaponEnchantments,manaTemplates,darkMagic,ganisWeapon,meleeWeapon,armorRepair:rule.restoreArmor?readArmorRepairFields(row):undefined,
          demonicContainer:row.querySelector('[data-demonic-container]')?.value,preparedContainer:rule.demonicPrison?row.querySelector('[data-tier-confirm]')?.checked:undefined,trueCopy:rule.trueAssimilation?readTrueAssimilation(row):undefined,assimilated:rule.ancestralTraining?readAncestralFields(row):rule.spiritTraining?readSpiritFields(row):rule.assimilated?readAssimilatedFields(row):undefined,providential:rule.providential?readProvidentialFields(row):undefined,dreamRecipients:rule.dream?.max?[...row.querySelector("[data-dream-recipients]").selectedOptions].map(option=>option.value):undefined,mentalTargets:rule.mental?.ask?readExtraTargets(row):undefined,demonExempt:row.querySelector("[data-demon-exempt]")?.value||undefined,
          dimTier:Number(row.querySelector("[data-transport-combine]")?.value)||undefined,illusionTarget:row.querySelector("[data-illusion-target]")?.value,
          illusionParts:rule.illusionLimit?Object.fromEntries([...row.querySelectorAll("[data-illusion-part]")].filter(input=>input.value).map(input=>[input.dataset.illusionPart,Number(input.value)])):undefined,powerAnchorId:row.querySelector("[data-power-anchor]")?.value,activeEnchantment:row.querySelector("[data-active-enchantment]")?.value,extraProjectile,variant,record,sacrifice,healingCompletion:completion?Number(completion):undefined,beamTargets:[...row.querySelectorAll('[data-beam-target]')].map(input=>input.value)};
      }},
      {action:'cancel',label:'Cancelar',callback:()=>null}
    ],
    render:(_event,dialog)=>{
      const root=dialog.element,select=root.querySelector('select');
      const cast=root.querySelector('[data-action="cast"]');
      const input=root.querySelector('[name="karmaSpent"]'),output=root.querySelector('[data-cast-fa]');
      karma?.castPaymentControl && input && karma.castPaymentControl(item,input,input.closest('.form-group'));
      const refresh=reset=>{
        for(const row of root.querySelectorAll('[data-tier]')){
          row.hidden=row.dataset.tier!==select.value;
          if(row.hidden)for(const check of row.querySelectorAll('input[type=checkbox]'))check.checked=false;
        }
        const row=root.querySelector('[data-tier]:not([hidden])');
        const selected=row.querySelector('[data-tier-confirm]');
        const manual=row.querySelector('[data-manual-object]')?.checked;
        const split=row.querySelector('[data-extra-projectile]');
        let valid=true;
        if(input){
          const level=Number(select.value),active=reviewedRule(item,level,row.querySelector('[data-cast-variant]')?.value||undefined);
          input.disabled=active.freeActivation===true;
          input.closest('.form-group').hidden=input.disabled;
          const limits=manual?karma.spellKarmaLimits(item):fxKarmaLimits(karma,item,!!reviewedRule(item,level).sphere);
          input.min=String(level);input.max=String(limits.max);
          input.title=`Limite: ${limits.max} · Estágio: ${limits.stage} · Karma disponível: ${limits.available}`;
          input.readOnly=reviewedRule(item,level).hunterFixedKarma===true;
          if(reset||input.readOnly)input.value=String(level);
          const spent=input.valueAsNumber;
          valid=input.disabled||Number.isInteger(spent)&&spent>=level&&spent<=limits.max;
          input.setAttribute('aria-invalid',String(!valid));
          if(active.terrainZone?.kind==='inviolable'){
            const radius=row.querySelector('[data-spell-amount]')?.valueAsNumber;
            const rounds=Math.ceil((radius-5)/10);
            const total=spent+rounds*level;
            valid&&=Number.isSafeInteger(radius)&&radius>=5&&radius<=active.terrainZone.maxRadius&&total<=limits.available;
            output.textContent=valid?'Karma total '+total+' · expansão em '+rounds+' rodada(s)':'Confira o raio e o Karma total.';
            input.setAttribute('aria-invalid',String(!valid));
          }else output.textContent=!valid?'Karma inválido':active.annihilation==='wave'?'Dano em área':active.annihilation?'Coluna do ataque físico':active.spiritDrain?'Limite da coluna: '+(Number(item.system.nivel)+Number(item.actor.system.atributos?.AUR??0)):'FA '+((manual?karma.spellAttackForce(item,spent):modulatedFA(item,karma.spellAttackForce(item,spent)))+(active.resistanceBonus??0))+(!manual&&fieldModifiers(item).cost?' · débito '+modulatedPayment(item,spent):'');
        }
        const completion=row.querySelector('[data-healing-completion]');
        const radius=row.querySelector('[data-shield-radius]');
        if(radius)valid&&=radius.valueAsNumber>0&&radius.valueAsNumber<=Number(select.value);
        const variant=row.querySelector('[data-cast-variant]');
        const trigger=row.querySelector('[data-record-trigger-row]');
        const subject=row.querySelector('[data-record-subject-row]');
        if(subject)subject.hidden=!reviewedRule(item,Number(select.value),variant?.value||undefined).recordSubject;
        if(trigger)trigger.hidden=!reviewedRule(item,Number(select.value),variant?.value||undefined).recordTrigger;
        const potionCost=row.querySelector("[data-potion-cost]");
        if(potionCost){
          const level=Number(select.value),recipe=reviewedRule(item,level,row.querySelector('[data-cast-variant]')?.value||undefined).potion;
          try{const batch=potionBatch(recipe,level,row.querySelector("[data-spell-amount]").valueAsNumber,potionSelection(row));potionCost.textContent="Componentes: "+batch.cost+" "+batch.currency;}
          catch(error){valid=false;potionCost.textContent=error.message;}
        }
        const mode=reviewedRule(item,Number(select.value),variant?.value||undefined);
        const timing = row.querySelector('[data-preparation]');
        const seconds = preparationSeconds(item,Number(select.value),mode);
        timing.hidden = Boolean(variant && !variant.value) || !(seconds || mode.antiSubject);
        timing.textContent = seconds ? 'Tempo de evocação: '+preparationLabel(seconds)+' no calendário.' : 'Evocação instantânea.';
        const targetHint = row.querySelector('[data-live-attack-targets]');
        targetHint.hidden = !source || (!liveAttackTargets(mode) && mode.soulRite?.mode!=='gem') || manual;
        if (!targetHint.hidden) {
          const marked = markedActorTokens();
          let instruction = '';
          try { reviewedTargets(mode, source, marked, canvas.scene); }
          catch (error) { valid = false; instruction = error.message + ' '; }
          const limit = mode.maxTargets ? ' de ' + mode.maxTargets : '';
          targetHint.textContent = instruction + 'Alvos no mapa (' + marked.length + limit + ')'
            + (marked.length ? ' · ' + marked.map(token => token.name).join(', ') : '');
        }
        if(mode.lycanthropy)valid&&=Boolean(row.querySelector('[data-record-field="stress"]')?.value);
        if(mode.martyrdom||mode.soulRite?.mode==='gem')valid&&=Boolean(row.querySelector('[data-record-subject]').value);
        if(mode.preparedSummon&&mode.recordSubject&&!mode.recordOptional)valid&&=Boolean(row.querySelector('[data-record-subject]')?.value.trim());
        if(mode.pyromancy)valid&&=Boolean(row.querySelector('[data-pyro-fuel-choice]').value);
        const amountRow=row.querySelector('[data-amount-row]');
        if(amountRow){
          amountRow.hidden=!mode.amountLabel;
          if(mode.amountLabel){
            amountRow.querySelector('span').textContent=mode.amountLabel;
            const input=amountRow.querySelector('input');
            input.min=String(mode.amountMin??1);
            input.max=String(mode.amountMax??1000000);
          }
        }
        const shapeFields=row.querySelector('[data-metal-shape-fields]');
        if(shapeFields)shapeFields.hidden=mode.metalShape?.kind!=='carried';
        const deathAge=row.querySelector('[data-death-age]');
        if(deathAge)valid&&=deathAge.validity.valid&&Number.isSafeInteger(deathAge.valueAsNumber);
        const temperature=row.querySelector('[data-climate-temperature]');
        if(temperature){
          valid&&=temperature.validity.valid;
          const outside=temperature.value&&temperature.validity.valid&&climateExposure(mode.climateProtection,temperature.valueAsNumber).collapsing;
          row.querySelector('[data-tier-note]').textContent=mode.effectNote+(outside?' Fora da faixa. A proteção colapsa em cinco rodadas.':'');
        }
        const wound=row.querySelector('[data-magma-wound]');
        if(wound){
          wound.closest('label').hidden=!mode.magmaRegeneration;
          if(mode.magmaRegeneration)valid&&=wound.validity.valid&&Number.isSafeInteger(wound.valueAsNumber);
          row.querySelector('[data-tier-note]').textContent=mode.effectNote;
        }
        if(mode.bravery||mode.telekinesis||mode.affliction?.recovery||mode.annihilation||mode.ganisWeapon||mode.demonControl||mode.pacification||mode.battleVision||mode.recordSubject)row.querySelector('[data-tier-note]').textContent=mode.effectNote;
        if(selected){
          const label=selected.closest('[data-confirm-label]');
          label.hidden=Boolean(manual||!mode.confirm||(liveAttackTargets(mode)&&/^Marque /i.test(mode.confirm)));
          if(label.lastChild?.nodeType===Node.TEXT_NODE)label.lastChild.textContent=(mode.demonicPrison?' ':' Lembrete da mesa (opcional) · ')+(naturalPairConfirmation(item,Number(select.value),mode.confirm)??'');
        }
        const armorFields=row.querySelector('[data-armor-repair-fields]');
        if(armorFields)armorFields.hidden=!mode.restoreArmor;
        const armorReady=!mode.restoreArmor||readArmorRepairFields(row).length>0;
        const memories=readAssimilatedFields(row);
        const choice=row.querySelector('[data-ancestral-entry]');
        const validMemories=(!choice||Boolean(choice.value))&&memories.every(Boolean)&&new Set(memories).size===memories.length;
        const trainingChoices=readProvidentialFields(row);
        const trainingRows=[...row.querySelectorAll('[data-providential-details-row]')];
        trainingRows.forEach((field,i)=>field.hidden=!trainingChoices[i].value.startsWith('4:'));
        const validTraining=trainingChoices.every(choice=>choice.value&&(!choice.value.startsWith('4:')||choice.details));
        const dreams=row.querySelector("[data-dream-recipients]");
        const demonExempt=row.querySelector('[data-demon-exempt]');
        const activeIllusion=row.querySelector("[data-illusion-target]");
        const illusionParts=[...row.querySelectorAll("[data-illusion-part]")];
        const rayError=row.querySelector('[data-ray-error]');
        if(rayError){
          const rays=readFairyRays(row);
          rayError.textContent='';
          if(rays.some(ray=>!ray.target||!ray.color))valid=false;
          else try{groupFairyRays(mode.fairyRays,rays,new Map(markedActorTokens().map(token=>[token.id,token.actor?.uuid])));}
          catch(error){valid=false;rayError.textContent=error.message;}
        }
        if(mode.legion?.chain){
          const initial=row.querySelectorAll('[data-legion-initial]:checked').length;
          valid&&=initial>0&&initial<=mode.legion.initial;
        }
        const meleeWeapon=row.querySelector('[data-melee-spell-weapon]');
        if(meleeWeapon){
          const required=mode.annihilation==='armed'||Boolean(mode.spiritDrain);
          meleeWeapon.closest('label').hidden=!required;
          if(required&&!manual)valid&&=Boolean(meleeWeapon.value);
        }
        if(mode.ganisWeapon)valid&&=Boolean(row.querySelector('[data-ganis-weapon]')?.value);
        const weaponFields=row.querySelector('[data-weapon-enchantment]');
        if(weaponFields){
          const enchantment=(mode.imbueSpirit?{weapons:100}:null)??mode.justiceWeapon??mode.deathPronouncement??mode.bloodCurse??(mode.manaBlade?.kind==='enchant'?mode.manaBlade:null);
          weaponFields.hidden=!enchantment;
          if(enchantment){
            const selectedWeapons=readWeaponEnchantment(row).length;
            valid&&=selectedWeapons>0&&selectedWeapons<=enchantment.weapons;
          }
        }
        const templateFields=row.querySelector('[data-mana-templates]');
        if(templateFields){
          const count=mode.manaBlade?.kind==='create'?mode.manaBlade.weapons:0;
          templateFields.hidden=!count;
          [...templateFields.querySelectorAll('[data-mana-template]')].forEach((field,index)=>field.closest('label').hidden=index>=count);
          if(count)valid&&=manaTemplateSelection(row,mode.manaBlade).every(Boolean);
        }
        if(mode.bladeEnchantment)valid&&=Boolean(row.querySelector('[data-enchant-blade]')?.value);
        if(mode.honorBond)valid&&=Boolean(row.querySelector('[data-honor-relic]')?.value);
        if(mode.telekinesis)valid&&=[...row.querySelectorAll("[data-telekinesis-weight]")].every(field=>field.valueAsNumber>0);
        if(mode.sensoryLimit)try{validateSensory(readSensory(row,mode.sensoryLimit),mode.sensoryLimit);}catch{valid=false;}
        if(mode.magmaEnchantDamage)try{validateMagmaWeapon(item.actor,readMagmaWeapon(row));}catch{valid=false;}
        if(mode.mimicry)valid&&=Boolean(row.querySelector('[data-mimicry]')?.selectedOptions.length);
        if(mode.metalStrength){const picks=readMetalTargets(row);valid&&=picks.length>0&&picks.length<=mode.metalStrength.limit;}
        const vessel=row.querySelector('[data-demonic-container]');
        cast.disabled=!valid||Boolean(vessel&&!vessel.value)||!armorReady||!validMemories||!validTraining||Boolean(dreams&&(!dreams.selectedOptions.length||dreams.selectedOptions.length>mode.dream.max))||Boolean(demonExempt&&!demonExempt.value)||Boolean(activeIllusion&&!activeIllusion.value)||Boolean(illusionParts.length&&!illusionParts.some(input=>input.value))||Boolean(effectOperation&&!row.querySelector("[data-active-enchantment]")?.value)||Boolean(variant&&!variant.value)||Boolean(completion&&!completion.value)||[...row.querySelectorAll('[data-beam-target]')].some(input=>!input.value)||Boolean(split&&!split.value)||Boolean(!manual&&mode.demonicPrison&&mode.confirm&&selected&&!selected.checked);
      };
      root.addEventListener('change',event=>refresh(event.target===select));
      root.addEventListener('input',event=>{if(event.target.matches('[data-record-subject],[data-record-field]'))refresh(false);});
      input?.addEventListener('input',()=>refresh(false));
      root.addEventListener('input',event=>{if(event.target.matches('[data-shield-radius],[data-magma-rm],[data-telekinesis-weight],[data-spell-amount],[data-magma-wound],[data-providential-details],[data-death-age],[data-climate-temperature]'))refresh(false);});
      const variant=root.querySelector('[data-cast-variant]');
      if(variant&&preferredVariant&&[...variant.options].some(option=>option.value===preferredVariant))variant.value=preferredVariant;
      const justice=options.some(level=>reviewedRule(item,level).justiceWeapon);
      const updateTargets=()=>{
        if(justice)for(const row of root.querySelectorAll('[data-tier]')){
          const rule=reviewedRule(item,Number(row.dataset.tier));
          const field=row.querySelector('[data-weapon-enchantment]');
          if(!rule.justiceWeapon||!field)continue;
          const checked=new Set(readWeaponEnchantment(row));
          field.outerHTML=weaponEnchantmentField(item,rule,markedActorTokens(),source);
          for(const input of row.querySelectorAll('[data-weapon-enchantment] input'))input.checked=checked.has(input.value);
        }
        refresh(false);
      };
      if(justice)weaponMoveListener=Hooks.on('updateToken',doc=>{
        if(doc.id===source?.id||markedActorTokens().some(token=>token.id===doc.id))updateTargets();
      });
      if (source && (justice||options.some(level => {const rule=reviewedRule(item,level);return liveAttackTargets(rule)||rule.soulRite?.mode==='gem';}))) {
        if (targetListener != null) Hooks.off('targetToken', targetListener);
        targetListener = Hooks.on('targetToken', user => { if (user.id === game.user.id) updateTargets(); });
      }
      refresh(true);
    },
    rejectClose:false
  });
}

export function intimidationKind(actor) {
  const category=actor?.flags?.tagmarSync?.categoryCode;
  if(category==='MV')return 'immune';
  const identity=String(actor?.flags?.tagmarSync?.syncKey??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  if(category==='DE'&&/^de:demonio(?: |$)/.test(identity))return 'demon';
  return 'standard';
}

function validateReviewedTarget(rule,source,target,scene) {
  if(!target?.actor||target.document.parent?.id!==scene.id)throw Error('Escolha alvos com ficha nesta cena.');
  if(rule.range==null)return;
  const scale=scene.grid.size/scene.grid.distance;
  if(!Number.isFinite(scale)||scale<=0||!source.center||!target.center)throw Error('Confira a escala da cena para usar a magia.');
  let dx=Math.abs(source.center.x-target.center.x),dy=Math.abs(source.center.y-target.center.y);
  const touch=rule.touchFromEdge===true;
  if(rule.range===1.5){
    if(edgeDistance(scene,source.document,target.document)>1.5+0.00001)throw Error("Deixe até 1,5 m entre as bordas dos tokens.");
    return;
  }
  if(touch){
    dx=Math.max(0,dx-(source.w+target.w)/2);
    dy=Math.max(0,dy-(source.h+target.h)/2);
  }
  const distance=Math.hypot(dx,dy);
  if(!Number.isFinite(distance))throw Error('Confira as dimensões dos tokens e a escala da cena.');
  if(distance>rule.range*scale+0.001)
    throw Error(touch?'Para tocar o alvo, deixe até '+rule.range+' m entre as bordas dos tokens.':'Cada alvo deve estar a até '+rule.range+' metros do evocador.');
}

function lowestStageOpponents(rule,source,targets,scene) {
  const side=source.document.disposition;
  if(![1,-1].includes(side))throw Error('Defina o evocador como Amigável ou Hostil para identificar os inimigos.');
  const scale=scene.grid.size/scene.grid.distance;
  if(!Number.isFinite(scale)||scale<=0||!source.center)throw Error('Confira a escala da cena para usar a magia.');
  const opponents=targets.filter(target=>target?.document.disposition===-side&&
    target?.document.parent?.id===scene.id&&['Personagem','NPC'].includes(target?.actor?.type)&&target.center);
  const ranked=opponents
    .map(target=>({target,distance:Math.hypot(source.center.x-target.center.x,source.center.y-target.center.y)}))
    .filter(row=>row.distance<=rule.range*scale+0.001);
  for(const {target} of ranked){
    if(!Number.isFinite(Number(target.actor.system.estagio)))throw Error('Confira o Estágio de '+target.name+'.');
  }
  ranked.sort((a,b)=>Number(a.target.actor.system.estagio)-Number(b.target.actor.system.estagio)||
    a.distance-b.distance||a.target.id.localeCompare(b.target.id));
  const picked=new Map();
  for(const {target} of ranked)if(!picked.has(target.actor.uuid))picked.set(target.actor.uuid,target.id);
  if(!picked.size)throw Error('Nenhum inimigo elegível dentro do alcance.');
  return [...picked.values()].slice(0,rule.maxTargets);
}

export function reviewedTargets(rule,source,targets,scene) {
  if(rule.preparedSummon)return [];
  if(rule.donorLimit){
    if(targets.length>rule.donorLimit)throw Error("Marque até "+rule.donorLimit+" doadores.");
    const scale=scene.grid.size/scene.grid.distance;
    for(const target of targets){
      validateReviewedTarget(rule,source,target,scene);
      if(Math.hypot(target.center.x-source.center.x,target.center.y-source.center.y)<20*scale-0.001)
        throw Error("Os doadores precisam estar a pelo menos 20 metros do evocador.");
    }
    if(new Set(targets.map(target=>target.actor.uuid)).size!==targets.length||targets.some(target=>target.actor.uuid===source.actor.uuid))
      throw Error("Marque doadores distintos do evocador.");
    return targets.map(target=>target.id);
  }
  if(rule.targetMode==='opposing-area-lowest')return lowestStageOpponents(rule,source,targets,scene);
  if(rule.targetMode==='intimidation-visible'){
    const side=source.document.disposition;
    if(![1,-1].includes(side))throw Error('Defina o evocador como Amigável ou Hostil para identificar os inimigos.');
    if(targets.some(target=>!target?.actor||target.document.parent?.id!==scene.id))throw Error('Escolha alvos com ficha nesta cena.');
    const eligible=targets.filter(target=>target.document.disposition===-side&&
      ['Personagem','NPC'].includes(target.actor.type)&&intimidationKind(target.actor)!=='immune');
    if(!eligible.length)throw Error('Marque os inimigos visíveis e elegíveis para Presença Intimidadora.');
    for(const target of eligible)validateReviewedTarget(rule,source,target,scene);
    return eligible.map(target=>target.id);
  }
  if(rule.dome)return targets.map(token=>token.id);
  if(rule.roarFrenzy){
    const allies=targets.filter(token=>token.id!==source.id&&token.document.disposition!==-source.document.disposition);
    for(const target of allies)validateReviewedTarget(rule,source,target,scene);
    return allies.map(token=>token.id);
  }
  if(rule.waterCreature||rule.metalShape?.kind==='loose')return [];
  if(rule.targetMode==='self')return [source.id];
  if(rule.targetMode==='self-or-one'){
    if(targets.length>1)throw Error('Marque um único alvo.');
    if(!targets.length||targets[0]?.id===source.id)return [source.id];
    validateReviewedTarget(rule,source,targets[0],scene);
    return [targets[0].id];
  }
  if(['oriented-area','placed-area','source-area'].includes(rule.targetMode)){
    if(!rule.areaMarked)return [];
    const selected=targets.filter(token=>rule.livingOnly||token?.id!==source.id);
    if(!selected.length && !rule.gust?.selectInRay)throw Error('Marque alvos elegíveis antes de apontar a área.');
    for(const token of selected)validateReviewedTarget(rule,source,token,scene);
    return selected.map(token=>token.id);
  }
  if(rule.targetMode==='touch-choice'){
    if(rule.requireTargets&&!targets.length)throw Error('Marque pelo menos um alvo para este efeito.');
    const selected=targets.length?targets:[source];
    if(selected.length<(rule.minTargets??0))throw Error('Marque ao menos '+rule.minTargets+' participantes.');
    if(selected.length>rule.maxTargets)throw Error('Marque até '+rule.maxTargets+' alvos para este efeito.');
    for(const target of selected)validateReviewedTarget(rule,source,target,scene);
    return selected.map(target=>target.id);
  }
  const selected=targets.filter(token=>token?.id!==source.id);
  const max=rule.maxTargets??(rule.unlimitedTargets?Infinity:100),combined=rule.targetMode==='self-and-targets';
  const min=rule.minTargets??(combined?0:1);
  if(selected.length<min||selected.length>max||(!combined&&selected.length!==targets.length)){
    if(combined&&min===0)throw Error('Marque até '+max+' alvos além do evocador.');
    const suffix=combined?' além do evocador.':'.';
    if(min===max)throw Error((max===1?'Marque um único alvo':'Marque '+max+' alvos')+suffix);
    throw Error('Marque de '+min+' a '+max+' alvos'+suffix);
  }
  for(const target of selected)validateReviewedTarget(rule,source,target,scene);
  if(rule.targetSpread){
    const scale=scene.grid.size/scene.grid.distance;
    for(const a of selected)for(const b of selected)if(Math.hypot(a.center.x-b.center.x,a.center.y-b.center.y)>rule.targetSpread*scale+0.001)
      throw Error("Os alvos devem estar a até "+rule.targetSpread+" metros uns dos outros.");
  }
  if(rule.stageBudget!==undefined){
    const distinct=[...new Map(selected.map(target=>[target.actor.uuid,target])).values()];
    const ranked=distinct.map(target=>{
      const stage=Number(target.actor.system.estagio);
      if(!Number.isInteger(stage)||stage<0)throw Error('Confira o Estágio de '+target.name+'.');
      return {target,stage};
    });
    if(rule.weakestFirst)ranked.sort((a,b)=>a.stage-b.stage||a.target.id.localeCompare(b.target.id));
    let remaining=rule.stageBudget;
    const eligible=[];
    for(const {target,stage} of ranked){
      if(stage>remaining){
        if(rule.weakestFirst)break;
        throw Error('Os alvos excedem o limite de '+rule.stageBudget+' estágios para este efeito.');
      }
      eligible.push(target.id);
      remaining-=stage;
    }
    if(!eligible.length)throw Error('Nenhum alvo marcado cabe no limite de '+rule.stageBudget+' estágios.');
    return eligible;
  }
  return (combined?[source,...selected]:selected).map(token=>token.id);
}
