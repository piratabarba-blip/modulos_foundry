import {fxEnabled} from './fx-enabled.mjs';
import {envoyCategoryFor,envoyDeities,envoyModels,envoyTypes,sheetDeity} from './apelo.mjs';
import {manaDomeAdjustment} from './mana-dome.mjs';
import {soundBoost} from './percepcao.mjs';
import {phaseEdition} from './phase-editor.mjs';
import {spellStartLevel,variableSpellLevels} from './spell-start-level.mjs';
import {grantItem,grantsDefinition} from './ability-grants.mjs';
import {objectRule,objectItem} from './object-editor.mjs';
import {enchantmentItem,enchantmentRule} from './enchantment-editor.mjs';
import {healingDefaults,healingItem,healingRule} from './healing-editor.mjs';
import {defenseItem,defenseRule} from './defense-editor.mjs';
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
import {celestialSelection} from './transferencia-celeste.mjs';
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
import {illusionChoices,availableIllusions,illusionComponents} from './illusion-effects.mjs';
import {potionBatch} from './potions.mjs';
import {enchantmentOptions} from './enchantment-actions.mjs';
import {powerTouch} from './centro-de-poder.mjs';
import {mutualLenders} from './dueto-mistico.mjs';
import {mutualEligible,mutualKarmaCost,fxKarmaCost,fxKarmaLimits,previewCenterDebit} from './karma-sphere.mjs';
import {reviewedSpells,reviewedVariant} from './reviewed-spell-data.mjs';
import {catalogueSpellData} from './catalogue-spell-data.mjs';
import {telekinesisFields,telekinesisChoices} from './telecinese.mjs';
import {reserveForEditor,demonSpellDefinition} from './reserva-demoniaca.mjs';
import {spellFingerprint,spellRuleName,reducedCostEntry} from './catalogue-spell-text.mjs';

// Cópias dos compêndios com o mesmo texto de regra e cabeçalho reordenado.
// Cópias publicadas com o mesmo texto e os mesmos campos em outra ordem.
const matchingPackTexts = {
  "encolhimento|2733:812e8b3920d3dae8": "2733:d164e767d27a6506",
  "negação mística|1276:1e801efa174645a9": "1276:9ad231f39ea89c3f",
  "bloqueio místico|1470:12cbee3ed2d8bfbb": "1470:a2c422d9352c14a3",
  "recuperação física|648:e124bfd4ae99b23c": "648:49ec819e5b7a94e",
  "ressurreição|1902:35b90740111ea672": "1902:62dd12d832939780",
  "regeneração|922:e985d9e5492af84a": "922:6cddd722b660c102",
  "curas físicas|563:a6fc03806c70c3eb": "563:cbd4fe6c920120c7",
  "energia primordial|1907:2a3e43ade6163714": "1907:6532e4cf23940158",
  "esfera karmática|1839:2ac6b7992b1338a2": "1839:ef37b9e7c2a7745a",
  "forma espectral|1216:b32bcc66bf112ccd": "1216:53c962f043eabb05",
  "aprimoramento|1452:7404fd8e7abd3c83": "1452:84e610c978cfaff1",
  "medo|948:32c53b9460c0f5e7": "948:a47d0e514be9a11b",
  "controle|2560:a20b9d5a738bfb36": "2560:3745c7e47d291052",
  "putrefação|1556:1c5c66f009266c2d": "1556:b0dc3f5fb61d0441",
  "visão noturna|1339:f4013dfe93c28b18": "1339:3fa6ca218391f980",
  "transmutação|3780:74975e60ae723811": "3780:5e7da78a13a7b455",
  "domínio|2206:a67bab8b19782fdf": "2206:e639942fa66fc16f",
  "prisão|2131:bcfd230bf8b8a8d2": "2131:c46b547c70120246",
  "aeromanipulação|2584:77586b13c9860901": "2584:c4a661a73b229505",
  "domínio natural|1892:e23570f67ec4fd18": "1892:58ece4ab8fd96db2",
  "fitogênese|1968:bbabab78325b63b6": "1968:7540560ee5702e7e",
  "maldições|1639:3efd70e75400904c": "1639:fa124dcf2028c080",
  "análise|3055:86d17201261d63b": "3055:e8eecd7ff7da3f9f",
  "pseudoconsciência|2398:34a61ea8f5869bed": "2398:f8e8b1b3536ac01d",
  "<desalmadoefeitos especiais>|1603:27d5e1c3fbb4200f": "1603:27d5e1c3fbb4200f",
  "imagem|1653:adb90264fa9013dc": "1653:f5c3635606734e78",
  "<dragão imperial dourado>|1442:1e9e0e534c54ed84": "1442:1e9e0e534c54ed84",
  "obstinação|2465:fa7512e4d6fcd39b": "2465:bf6046ad33f6963f",
  "previsibilidade|2985:fcff69d26f8e7123": "2985:f759857521fa30eb",
  "ordens|1706:3501407ea56170d7": "1706:837883bd5eafc263",
  "modificar espírito|3289:132b8aa1bfd853ef": "3289:ab224e371a8de317",
  "canção do controle|1395:854e36459d4c482d": "1395:ea3f9ed538886601",
  "canção do sono|2298:28cf60ed2546e39a": "2298:fd23ffc8af7952ba",
  "ventriloquismo|1039:44e8cbd6e15fe9d9": "1039:5a3110bce6a1f91",
  "canção do tormento|2006:9d582a44434498dd": "2006:d94515ff7295cdb9",
  "silêncio|1196:176c37a495e21c86": "1196:8a58497608cccc32",
  "distração|1557:7836cc2d95091547": "1557:8b0cf3efb957f4c3",
  "memorização|2648:70e3425a6e50df8e": "2648:12f2d0c1728ff246",
  "pesadelo|865:aaeda982ad45cdd0": "865:2249e153455518ba",
  "expulsão|1063:860ee21bb496fe74": "1063:72c68e730724dde0",
  "redenção dos oprimidos|1878:35cd321d19ac35ed": "1878:650a33f72b5b1335",
  "dragão púrpura efeitos especiais|498:d994efaed6fbdec7": "498:d994efaed6fbdec7",
  "lâmina de luz|1135:ba28a74b66a78c16": "1135:127eda7c81da8d22",
  "sósia|3433:eb64c9b22d385841": "3433:6c6d972e3c16ac57",
  "prisão vegetal|1154:81fb4df83f1bf6c1": "1154:b1e8b16c0c404b39",
  "fúria insana|977:78c64052af8b186e": "977:aed3c44cb3b3553a",
  "ponte etérea|1641:ff314ffce30a4104": "1641:1b721087a2717dac",
  "cataclisma|1562:e6c375316576831": "1562:bb40df1685073ae5",
  "alucinação|2538:9369946bd982f37d": "2538:8f7d0177f2b73c75",
  "motivação|1385:4feeef3e041dd42c": "1385:37781eb6ac801da8",
  "canção da discórdia|878:dd52d0306bfd8928": "878:ae179e4b5141b0ac",
  "raio sagrado|915:d523bb925501c991": "915:7057f31b62ba0f29",
  "aura emocional|3031:b0145dc41fa52fc1": "3031:9ab3e27fbff69889",
  "onda psíquica|2147:7086d04fe1410adc": "2147:2126a5d513ab9480",
  "sugestão|1712:1d3c50dd44c41b32": "1712:19cbd39046baa22a",
  "segredo de artífice|705:b0b6b639aeae8acb": "705:a5c613abf623f8d1",
  "identificação|2691:52cab6a0d45e437": "2691:3282c7962f92a6f3",
  "passagem vital|885:8acd5d5a3e933a47": "885:6141d0c8a2c5e153",
  "domínio mental|2647:4e3aaef8e0b0251": "2647:e71992a1aebbb20b",
  "vínculo|857:9c9db676e98dd71d": "857:253dd95e389b6593",
  "lenda viva|3636:6bcc0be4242820ea": "3636:f1eebafc5618f052",
  "frutos|532:68cae83466fc519e": "532:764c722478d7f96a",
  "armadilha|2896:8d73af7e0f850dba": "2896:a226eb05a4ada3d8",
  "desfazer|719:4ba102e0a9c229ef": "719:403c7c0e2583aff5",
  "perspicácia|1597:1b0375e6949cba3a": "1597:dfcbb5509a67e9d8",
  "tempestade vitoriosa|1376:e462affb574f63d": "1376:1d0f9f1ebbebefff",
  "transformação metálica|1361:b1f30d577dcb5c7": "1361:dc082a13ac076153",
  "criptograma místico|3020:72a919b3dfd9ca78": "3020:fe745dd2a57d5112",
  "necropotência|4832:c02ee5a1e6577486": "4832:8764c1f2b36aac62",
  "visão térmica|2071:af6fc98d1d5107a": "2071:d562f833efe3f15a",
  "criação sonora|1247:164ac9afef600bc": "1247:6d8f7f454840474c",
  "boato|2295:914cebfcb34bacf": "2295:d5852ab608737f9",
  "ilusão completa|1604:709890d67a3c21a8": "1604:74d781802d506338",
  "apontar sufocante|1534:54d330fa03fd2a61": "1534:f47934c15d0765",
  "covardia|708:87599473f2c517d1": "708:dd4d2da9be40729d",
  "força sagrada|904:bbce2690a99c2599": "904:de17a41857342d2b",
  "marca da morte|1359:5b8045289997e0a": "1359:a91a10a5d2d70fe",
  "ícone sagrado|3037:201537880313edb3": "3037:f0f54c3fa701c18f",
  "projeção sensorial|1728:cfe1447f7fcc1d5a": "1728:46903bfbfbfe6ac6",
  "carinho de lena|931:c87e60eef4d3a075": "931:b3f6a389e11a71d5",
  "movimento selvagem|1559:6a1175f59c1c5dce": "1559:87dcf2297a1580f2",
  "irradiar dardos|985:6144ed3ec2033717": "985:12d7180f1f80c58b",
  "leitura labial|1781:3d8b736778c21540": "1781:a6d3e17f339d280",
  "véu de maira|904:52b7f25e9d963941": "904:e45a90f9880ac941",
  "marca arcana|2850:9a61a5ef16bce3e1": "2850:93d59c9e82aeb87f",
  "sangue fervente|886:b4f1b9032c70ab8c": "886:6ef260fac057132a",
  "conjurar objetos|1856:135ebc615f8ac07f": "1856:aa127c85c29affa7",
  "hibernar|765:63b21cd955032282": "765:ecef8c8b20838092",
  "campo abençoado|1971:34e5bd7527d1eaff": "1971:b97459469b12ba23",
  "forma de pedra|2099:cf690082c7ae9abf": "2099:d867506f8aabc237",
  "inferno|1657:8eb3edefdb7fdc68": "1657:e18b4bc9e66b4f58",
  "domínio demoníaco|1676:abf2e8314480eaaf": "1676:58f507e131098bad"
};
const equivalentCatalogueText = {
  "1801:23ae91d1d4499b3c": "672:2efa26df2d54a3ca", // Contatos no Guia para Principiantes (M065)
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
import {editorDamageDefinition,isEditorSpell} from './editor-damage-rule.mjs';
import {applyDamageEdits,laboratoryDamageItem,damageDefaults} from './damage-catalogue-editor.mjs';
function spellDefinition(item){return reserveForEditor(item,configuredDefinition(item));}
function configuredDefinition(item){
  const base=baseSpellDefinition(item);
  if(grantItem(item))return grantsDefinition(item,base);
  if(objectItem(item))return objectRule(item,base);
  if(enchantmentItem(item))return enchantmentRule(base,item.getFlag(MODULE_ID,'enchantmentLevels'));
  if(fxEnabled()&&healingItem(item,base))return healingRule(healingDefaults(item,base),item.getFlag(MODULE_ID,'healingEdits'));
  if(defenseItem(item))return defenseRule(item,base);
  return laboratoryDamageItem(item)?applyDamageEdits(base,item.getFlag(MODULE_ID,'damageCatalogueEdits')):base;
}
export function baseSpellDefinition(item){
  const base=originalSpellDefinition(item);
  return base&&laboratoryDamageItem(item)?damageDefaults(spellRuleName(item.name),base):base;
}
function originalSpellDefinition(item){
  if(fxEnabled()&&item.type==='Magia'&&item.getFlag(MODULE_ID,'spellFamily')==='healing'){
    const template=item.getFlag(MODULE_ID,'healingTemplate');
    if(template?.levels)return template;
  }
  if(isEditorSpell(item))return editorDamageDefinition(item);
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
  if(fxEnabled()){
    if(name==='secreção'&&fingerprint==='1589:1d46b5ce96bec63f')return candidates['1310:70a34abfd582cc7f'];
    if(name==='terremoto'&&fingerprint==='2130:3f35910876afe6d9')return candidates['2128:621e3c01b17c2b9d'];
    if(name==='destreza animal'&&fingerprint==='2266:7985f0d63824799a')return candidates['2268:e618657655ea14dc'];
    if(name==='arte da guerra'&&fingerprint==='1877:a491929a04026478')return candidates['1854:4791c2b9cf4a1c93'];
    if(name==='aprimorar habilidades'&&fingerprint==='1864:6de338ef132adc33')return candidates['1864:3da9f5d132edecdc'];
    if(name==='malabarismo'&&fingerprint==='808:6f435ac5fbd665c3')return candidates['808:f870ba8a021a8de7'];
    if(name==='arapuca'&&fingerprint==='1442:4fe51d87585f1cc5')return candidates['1378:9ae2dfd877e2107e'];
    if(name==='habilidade animal'&&fingerprint==='1213:6250ef2861dfa554')return candidates['1205:b6b08b7984737957'];
    if(name==='tatuagem animal'&&fingerprint==='2341:8a90646b9efd4a69')return candidates['1895:8576908bcf05a73e'];
    if(name==='primor'&&fingerprint==='3147:c93e0fe0112fa559')return candidates['3133:e3006904c277f9d0'];
    if(name==='cobertura'&&fingerprint==='2173:e349a7f1a6ce191a')return candidates['2163:90e948879fde6a91'];
    if(name==='milagre análogo'&&fingerprint==='1048:11cdf90577229642')return candidates['813:2f03505212e98113'];
    if(name==='auxílio incerto'&&fingerprint==='5395:a3d69dae7087f75c')return candidates['5422:d77d9de4b98263f4'];
    if(name==='lágrimas de nil'&&fingerprint==='2238:445690f759718dbc')return candidates['2100:7a1bea97db6df79'];
    if(name==='retenção mágica'&&fingerprint==='2228:249160694993f23c')return candidates['2228:12791c1c1a1196c4'];
    if(name==='desintegração'&&fingerprint==='2912:1b4100a297f3f9ca')return candidates['2900:8641608994bd294e'];
    if(name==='sacrifício'&&fingerprint==='5145:fd09bbd2fd7d869e')return candidates['5152:7e5b18f3a3fe3c99'];
    if(name==='receptáculo de elementos'&&fingerprint==='2898:78c8602d62d0d7b3')return candidates['2361:4d515c8d36fd702e'];
    if(name==='ritual de sangue'&&fingerprint==='6319:29c57692cefa8bfe')return candidates['6327:e92f1e493930780d'];
    if(name==='soneto da morte'&&fingerprint==='1436:ac675fe9302c9f13')return candidates['1224:a1dec9228f4537c3'];
    if(name==='emboscada'&&fingerprint==='3885:8b1e31d0890121d3')return candidates['2758:195d45f738bdba49'];
    if(name==='esvaecimento'&&fingerprint==='1623:debcf7a07b157167')return candidates['1531:4a9e537946da5d65'];
    if(name==='sutra físico'&&fingerprint==='1508:b16b2db0cb527a31')return candidates['1320:1c9c1c2c15f2a852'];
    if(name==='encarnação'&&fingerprint==='2565:6e5e20195be830fc')return candidates['1996:4d2dfd4977772d7d'];
    if(name==='lágrima de dragão'&&fingerprint==='1498:812ac448d1ce2914')return candidates['1480:450281af7757abbc'];
    if(name==='esfera dourada'&&fingerprint==='2909:c2b0a0780f8ae057')return candidates['2577:f873771906fb0611'];
    if(name==='infatigável'&&fingerprint==='2536:3594de10daaac8ae')return candidates['2466:34ec83c9ee8c3e66'];
    if(name==='assimilação'&&fingerprint==='3575:cc890c317f96dad7')return candidates['3885:c3d1b72e6924e1f8'];
    if(name==='honra'&&fingerprint==='1422:19996966f149dfef')return candidates['1358:3a93c9860e797978'];
    if(name==='ossos de aço'&&fingerprint==='1435:e18bf1fe3f96d877')return candidates['1164:63d8461754a6857a'];
    if(name==='zoofagia'&&fingerprint==='1991:1451103dc169ed26')return candidates['1692:e740549ed37d313a'];
    if(name==='aeroataque'&&fingerprint==='2856:a7178c9f18823e21')return candidates['2856:8dcdff4c38d84955'];
    if(name==='arqueirismo'&&fingerprint==='3613:38cd4b92a2a1b0e6')return candidates['3598:158eff3b9ee465dd'];
    if(name==='bote'&&fingerprint==='2803:5c55180f5cb03cdd')return candidates['3064:3402f67e3dcc3fb4'];
    if(name==='vigor'&&fingerprint==='737:f411eacf6b07c840')return candidates['738:49557698d00548f2'];
    if(name==='coordenação'&&fingerprint==='1264:f93f68f3dc545a7b')return candidates['1264:39a58bd4ea77d0ed'];
    if(name==='aprimoramento'&&fingerprint==='1510:d8e437009d393502')return candidates['1452:84e610c978cfaff1'];
    if(name==='inverno'&&fingerprint==='1801:a5c8226a4fa30f2a')return candidates['1701:d56f35500dbfb3fd'];
    if(name==='chuva etérea'&&fingerprint==='899:aad40be70face2e6')return candidates['850:68410b18bf7f6203'];
    if(name==='geomanipulação'&&fingerprint==='2234:de10a6ca94ceda34')return candidates['2234:1c8b54da5a1cbf48'];
    if(name==='hidromanipulação'&&fingerprint==='1549:99c6540bad529993')return candidates['1549:47f0cdac1100f9cb'];
    if(name==='argila'&&fingerprint==='1629:e1f9e2217314fc1a')return candidates['1597:ea95886b3b7b8484'];
    if(name==='parede de cristal'&&fingerprint==='1335:cd531d0bce394a52')return candidates['1203:f0f8d12c8ead1ed9'];
    if(name==='terra em lama'&&fingerprint==='1614:57f9c3058cfa22b7')return candidates['1472:f8c7aaa672548885'];
    if(name==='bloqueio'&&fingerprint==='1795:943fdaf8ecba122f')return candidates['1795:61969d43bb7c1467'];
    if(name==='desertificação'&&fingerprint==='1255:82dcd626111ea550')return candidates['1255:644ecf39fcf193aa'];
    if(name==='domínio climático'&&fingerprint==='1476:7d46613fc6da058a')return candidates['1435:26a4601f268ca534'];
    if(name==='raízes profundas'&&fingerprint==='1364:3b9f45f1c367856c')return candidates['1300:fce8af214e18a4dd'];
    if(name==='alma de pedra (mon)'&&fingerprint==='1306:42fc4cc07a745c9a')return catalogueSpellData['alma de pedra']['1306:78181f594f1fc084'];
    if(name==='fito manipulação (vet)'&&fingerprint==='2392:8e5aca8b4148982f')return catalogueSpellData['fito-manipulação']['1991:61ad8c44bff118c3'];
    if(name==='caçada marcada'&&fingerprint==='2864:77be91abd320d1dd')return candidates['2325:61b19480047dd5ab'];
    if(name==='libertação'&&fingerprint==='1641:9e70d98a0b61b704')return {...candidates['1801:f0b47987f01ac098'],guardianLegacy:true};
    if(name==='espaço da fantasia'&&fingerprint==='1861:7ec80c65d8dbd920')return candidates['1656:79dd3a77e5c37b3f'];
    if(name==='assombração'&&fingerprint==='1833:4552bb81f2cda60f')return candidates['1834:5af79175a71028c5'];
    if(name==='harmonia com a natureza'&&fingerprint==='1918:80b3307c74694183')return candidates['1558:475435133ba5cef5'];
    if(name==='unidade natural'&&fingerprint==='1633:79a4b05eb6fe0978')return candidates['1633:11f3d2d94dae5a00'];
    if(name==='submissão à natureza'&&fingerprint==='2820:a94527820dfc619d')return candidates['2271:6c8f50a958763130'];
    if(name==='comunhão natural'&&fingerprint==='1259:f98ebd7a5f8bd966')return candidates['1259:1b7393af697f673a'];
    if(name==='familiaridade natural'&&fingerprint==='1658:20e6e6f7a613f076')return candidates['1511:c9f4d2d7703f4687'];
    if(name==='convivência'&&fingerprint==='2284:720f19fc64abd326')return candidates['2292:ccfd849de1029dea'];
    if(name==='força mútua'&&fingerprint==='2185:5a2f408ecfdfc65e')return candidates['2208:e27839e24e1dd85'];
    if(name==='laço mortal'&&fingerprint==='1292:9f4ceb1fc3c8b860')return candidates['1300:7269ca5eb1b0da9'];
    if(name==='mutualidade'&&fingerprint==='1377:c89ad8003df8fe46')return candidates['1377:6d133f487199bd80'];
    if(name==='conversão energética'&&fingerprint==='2562:df25d34a5b48b2b0')return candidates['2562:3c23c83ff936d7b6'];
    if(name==='muda de karma'&&fingerprint==='1830:86e0961f01a4097c')return candidates['1617:f044997a2fec6e26'];
    if(name==='esfera karmática'&&['1988:3b4744824ad06408','2148:857e60f28e71587e'].includes(fingerprint))return candidates['1839:ef37b9e7c2a7745a'];
    if(name==='lagrima de ganis'&&fingerprint==='1596:1d826e3e82463f')return candidates['1578:c136f1c393c4880c'];
    if(name==='troca absoluta'&&fingerprint==='2024:b0a94f2710b153e3')return candidates['1921:8462a400eee3b2c5'];
    if(name==='penhor sagrado'&&fingerprint==='1084:7a0c69fe8a19fe46')return candidates['896:55961eac55f07b39'];
    if(name==='oferenda'&&fingerprint==='1735:7001ed02220e02e')return candidates['1623:a7b52f969c938b7b'];
    if(name==='abrigo'&&fingerprint==='3921:34bc6b93e4d4485d')return candidates['3953:9cdc84166ef0c5fe'];
    if(name==='ambiente natural'&&fingerprint==='1230:3f1d4163cb61652b')return candidates['1126:1559733fcea689d'];
    if(name==='santuário natural'&&fingerprint==='3587:a693f10e094b3d98')return candidates['3581:2ddba819d6525c76'];
    if(name==='biosfera'&&fingerprint==='1729:f97b32eb184a58e9')return candidates['1464:3d9c56ca7d5a09c8'];
    if(name==='solo divino'&&fingerprint==='1769:a0ad617302bea578')return candidates['1769:f9b0ca47d8e79830'];
    if(name==='aura mágica'&&fingerprint==='2049:a31fb457d232883f')return candidates['2041:a45bf4432ccb3f13'];
    if(name==='hidrotolerância'&&fingerprint==='2231:8b2185688fae4ae5')return candidates['2231:e9fd07c10821172d'];
    if(name==='unidade com o mar'&&fingerprint==='1546:6c5587aabf5c3a15')return candidates['1546:a12951e02007d20d'];
    if(name==='respiração arcana'&&['561:b973e1dee071c522','761:672ab089b4390212'].includes(fingerprint))return candidates['561:e8460670cd5cd4'];
    if(name==='telecinese'&&fingerprint==='1650:aa7fdeb3215aad0')return candidates['1638:935dd93b03ab2b44'];
    if(name==='magnetismo'&&fingerprint==='2473:e723b2c963b58fb4')return candidates['2125:9e8ffc802752be24'];
    if(name==='plano místico'&&fingerprint==='3507:a6b625b095965d24')return candidates['3507:c7087e8d148f1df6'];
    if(name==='projeção'&&fingerprint==='2101:5d757bfa08198cd3')return candidates['2101:9628ac7ad1bc5d03'];
    if(name==='interdição dimensional'&&fingerprint==='1860:c4e6ed0a00ab38')return candidates['1860:df58e8f6f0bf9f76'];
    if(name==='transporte dimensional'&&fingerprint==='1270:eb53f99a08b2dd93')return candidates['1260:6160239cd9304019'];
    if(name==='asas divinas'&&fingerprint==='2382:4a555d1c7e99e57')return candidates['2371:5345b691c486cb3d'];
    if(name==='vôo'&&fingerprint==='2512:fc28e746cee269c1')return candidates['2295:d234d642d5a1c772'];
  }
  if(name==='ausência'&&fingerprint==='1796:74598bc68607c02a')return candidates['1796:f4bed9b42bf322fa'];
  if(name==='invisibilidade'&&fingerprint==='1085:f9c0f32bfbb62e1c')
    return {targetMode:'touch-choice',resolution:'none',levels:Object.fromEntries([1,2,4,6,8,10].map(n=>[n,{
      duration:1800,unit:'seconds',manualOnly:n===1,invisible:n!==1,maxTargets:n===10?3:n===8?2:1
    }]))};
  const phase=phaseEdition(name,fingerprint,candidates);
  if(phase)return phase;
  const edition=creatureEditions[name+'|'+fingerprint];
  // Bruma Nociva tem uma única entrada catalogada; tolera revisão editorial do texto
  // para que a evocação continue automatizada nas fichas atuais e antigas.
  const uniqueBrumaEdition=name==='bruma nociva'&&Object.keys(candidates??{}).length===1
    ?Object.values(candidates)[0]:undefined;
  const result=candidates?.[fingerprint] ?? candidates?.[matchingPackTexts[name+"|"+fingerprint]] ?? candidates?.[equivalentCatalogueText[fingerprint]]
    ?? (edition && catalogueSpellData[edition[0]]?.[edition[1]]) ?? uniqueBrumaEdition ?? reducedCostEntry(item.name,candidates);
  const sync=item.actor?.flags?.tagmarSync;
  const envoy=sync?.categoryCode==='CDV'&&/^enviado(?:\s|$)/iu.test(sync.normalizedName??item.actor?.name??'');
  return result?.celestialGift&&envoy?{...result,freeActivation:true,freeChoosesLevel:true}:result??null;
}

export function reviewedTiers(item,includeDisabled=false,offeringBonus=0) {
  const def=spellDefinition(item);
  if(!def||(!includeDisabled&&item.getFlag(MODULE_ID,'customSpellRule')===true))return null;
  const first=spellStartLevel(item,def.levels);
  const imprint=item.getFlag(MODULE_ID,'animatedSpell');
  if(imprint)return imprint.level>=first&&(def.variableEffectLevel||def.levels[imprint.level])?[imprint.level]:[];
  const borrowed=ancestralLevels(item)??copiedLevels(item);
  if(borrowed)return Object.keys(def.levels).map(Number).filter(level=>level>=first&&borrowed.includes(level));
  const known=(Number(item.system.nivel)||0)+(Number.isSafeInteger(offeringBonus)&&offeringBonus>0?offeringBonus:0);
  if(def.variableEffectLevel)return variableSpellLevels(first,known);
  const limit=def.freeChoosesLevel?Math.min(Number(item.actor?.system.estagio)||0,Math.max(1,known)):known;
  return Object.keys(def.levels).map(Number).filter(level=>level>=first&&(def.innatePower||level<=limit));
}

export function unavailableSpellMessage(item) {
  const known = Number(item.system.nivel) || 0;
  const definition = spellDefinition(item);
  const levels = Object.keys(definition?.levels ?? {}).map(Number).filter(Number.isFinite);
  const start = spellStartLevel(item,definition?.levels);
  const first = definition?.variableEffectLevel ? start : Math.min(...levels.filter(level=>level>=start));
  if (Number.isFinite(first) && known < first)
    return item.name + ' está no nível ' + known + ' nesta ficha. O primeiro efeito exige nível ' + first + '.';
  return 'Nenhum efeito de ' + item.name + ' disponível nesta ficha para o nível selecionado.';
}

export const isInnatePower=item=>spellDefinition(item)?.innatePower===true;
export const isFreeActivation=item=>spellDefinition(item)?.freeActivation===true;
export const canChooseFreeSpellTier=item=>spellDefinition(item)?.freeChoosesLevel===true;

function skillRuleFor(item, level, rule, force) {
  if(rule.illusion?.puppet)return rule.illusion.puppet.stealth?{name:'Ações Furtivas',value:rule.illusion.puppet.stealth,optional:'É a projeção que está tentando passar despercebida?'}:false;
  if(rule.practiceFx)return rule.skillDifficulty;
  if(rule.useKey==='natural-fx-tree')return rule.skillDifficulty??false;
  if(rule.useKey==='forma-fx-instinct')return rule.skillDifficulty;
  if(rule.sightFx&&(rule.skillDifficulty||rule.sightFx.trailAge!=null))return rule.skillDifficulty;
  const rank = Math.ceil(level / 2);
  if(rule.tormentControl&&rule.torment){
    rule.opposedSkill={all:true,column:true,value:rule.torment.opposed,attack:rule.torment.attack};
    rule.combatModifier=rule.torment.combat;
    return {all:true,column:true,value:rule.torment.skill};
  }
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
      if(rule.socialControl)return null;
      rule.resourceMode='bonuses'; rule.bonuses=[{attribute:'SKILL_NAME',name:'Persuasão',value:({1:-2,3:-2,5:-4,7:-6,8:-8,9:-10})[level]}];
      return null;
    case 'arapuca': return {names:level===1?['Manusear Armadilhas']:['Trabalhos Manuais','Manusear Armadilhas'],column:true,
      values:{'trabalhos manuais':({3:2,5:4,7:5,9:6,10:7})[level],'manusear armadilhas':({1:2,3:3,5:5,7:6,9:8,10:10})[level]},optional:'Você está construindo ou montando a armadilha desta magia?'};
    case 'vigília': return {all:true,vigil:level,column:true,optional:'O personagem está dormindo e usa Vigília para este teste?'};
    case 'movimento ardiloso': {
      const difficulty=rule.observerDifficulty??(level>=7?2:1);
      if(difficulty)rule.opposedSkill={observers:true,value:-difficulty};
      return null;
    }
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
    case 'bruma nociva': return {all:true,column:true,value:-(rule.fogPenalty??(level===1?1:1+level/2)),optional:'Este teste depende de visão ou audição?'};
    case 'conhecimento linguístico': return {names:['Língua','Línguas','Escrita','Códigos'],value:Math.min(5,level===1?1:1+level/2),optional:'Você está usando o bônus da magia na língua escolhida?'};
    case 'correntes de gleipnir':
      if (!rule.gleipnir?.bind && level >= 3) {
        rule.resourceMode='bonuses';
        rule.bonuses=['Acrobacias','Aplicar Esforço','Corrida','Escalar Superfícies'].map(name=>({attribute:'SKILL_NAME',name,value:force+(rule.gleipnir?.skillAdjustment??0)}));
      }
      return null;
    default: return null;
  }
}

export function reviewedRule(item,tier,variant,offeringBonus=0) {
  const options=reviewedTiers(item,false,offeringBonus);
  if(options===null)return null;
  if(!options.length)return {unlearned:true};
  const level=tier??options.at(-1);
  if(!options.includes(level))throw Error(`Este nível de ${item.name} não está disponível na ficha.`);
  const {levels,...spell}=spellDefinition(item);
  const entry=spell.aidByLevel?(levels[level]??Object.values(levels)[0]):levels[spell.variableEffectLevel?1:level];
  let variants=entry.variants;
  if(variants?.plant?.magicalPlanting?.delay===0&&!variants.grow){
    variants={...variants,grow:{variantLabel:'Dar o comando para florescer',freeActivation:true,instant:true,
      magicalPlanting:{operation:'grow'},recordSubject:'Código do plantio informado no chat'}};
  }
  if(variant!==undefined&&(!variants||!Object.hasOwn(variants,variant)))throw Error('Modalidade inválida para este nível.');
  const selected=variants?.[variant??Object.keys(variants)[0]];
  const rule={...spell,...entry,...selected};
  if(variants!==entry.variants)rule.variants=variants;
  if(rule.armament?.attacks?.some(a=>a.hit100!=null)){
    const attacks=rule.armament.attacks.map(a=>({...a,damage:[a.hit100,a.hit75,a.hit50,a.hit25],
      bonusDamage:a.bonusDamage==='none'?'':a.bonusDamage,range:a.unlimitedRange?null:a.range}));
    rule.armament={...rule.armament,attacks};
    rule.note=attacks.map(a=>(a.label||'Ataque')+' · '+a.damage.join('/')+' · '+(a.range==null?'alcance livre':a.range+' m')).join('. ');
  }
  if(rule.zeroEH&&rule.unlimitedRange!=null){
    if(rule.unlimitedRange)delete rule.range;
    rule.note='Perda de '+rule.ehLoss+' EH'+(rule.ehLossDemon!=null?' ou '+rule.ehLossDemon+' para demônios':'')+'. Ao esgotar a EH: '+rule.zeroEH.label+'.';
  }
  if(rule.mental?.kind==='reminiscence'&&rule.mental.askTrauma!=null){
    rule.mental={...rule.mental,ask:rule.mental.askTrauma&&rule.mental.traumaTurns?'trauma':undefined};
    rule.note='O evocador gasta '+rule.mental.costEH+' EH. Quem falhar perde até '+rule.ehLoss+' EH e recebe −'+rule.combatPenalty+' no combate e −'+rule.skillPenalty+' nas habilidades.';
  }
  if(rule.annihilation&&laboratoryDamageItem(item)){
    if(rule.unlimitedRange)delete rule.range;
    rule.extraNote=rule.annihilation==='wave'?'Tremor com '+rule.damage+' de dano. A mesa decide a queda.':'Dano máximo de '+rule.damage+'.';
    rule.note=rule.extraNote;
  }
  if(rule.manaBlade&&laboratoryDamageItem(item)){
    const v=rule.manaBlade;
    rule.note=v.kind==='create'?'Criar '+v.weapons+' item(ns) com dano máximo '+v.damage+'.':'Encantar até '+v.weapons+' item(ns) com '+(v.column!=null?v.column+' na coluna':v.damage+' no dano')+'.';
  }
  if(rule.weatherField?.editedWeather&&laboratoryDamageItem(item)){
    const w=rule.weatherField={...rule.weatherField};
    if(rule.amountMax!=null){
      rule.distance=rule.amountMax;
      w.maxRadius=rule.amountMax;
      w.minRadius=rule.amountMin;
    }
    rule.note=w.note='Área de '+rule.distance+' m. '+(w.damage!=null?'Dano: '+w.damage+'. ':'')+(w.penalty!=null?'Penalidade: '+w.penalty+'. ':'')+(w.targets?'Até '+w.targets+' alvos.':'');
    if(w.summer){
      if(rule.calmHeat)Object.assign(w,{penalty:0,heatEH:0,heatEF:0});
      w.loss=w.heatEH;w.ranged=0;w.fire=w.cold=w.water=w.points=0;
      rule.note=w.note='Raio '+rule.distance+' m. Penalidade '+w.penalty+(w.rollRF?' (RF reduz à metade)':'')+
        '. Perda de '+w.heatEH+' EH e '+w.heatEF+' EF '+(w.heatPulse?'por rodada.':'uma vez.')+
        ' Fogo +'+w.fireGain+'%.'+(w.heatSkin?' Fogo recebido −'+w.fireShield+'%, gelo +'+w.coldExtra+'%.'+
        (w.naturalFire?' Imune a fogo natural.':'')+' Incandescência após '+w.lavaDelay+' rodadas.'+
        (w.igniteTime?' Incendiar em mesa: '+w.igniteCost+' Karma e '+w.igniteTime+' rodadas.':''):' Água −'+w.waterLoss+'%.');
    }
    delete rule.extraNote;
  }
  if(rule.repeatRM&&(rule.periodicDamageMode||rule.followDarkField&&!rule.auraElemental)&&laboratoryDamageItem(item)){
    rule.note='Raio de '+rule.distance+' m. Dano por rodada: '+rule.damage+'. '+(rule.areaNoRM?'Sem RM.':rule.entryOnlyRM?'RM na entrada.':'RM a cada rodada.')+(rule.fogPenalty!=null?' Penalidade sensorial: −'+rule.fogPenalty+'.':'');
  }
  if(rule.raySettings)rule.note='Distribua '+rule.fairyRays+' raios. Até '+rule.raySettings.rayLimit+' cores por alvo e uma RM por ficha.';
  if(rule.pyromancy?.pyroTime){rule.duration=rule.pyromancy.pyroTime;rule.unit='rounds'}
  if(rule.drainValues&&rule.manaDrain){
    rule.manaDrain={...rule.manaDrain,...rule.drainValues,cap:rule.drainValues.drainCap};
    rule.duration=rule.drainValues.rounds;rule.unit='rounds';
  }
  if(rule.hellValues){
    const fx=rule.hellValues;
    rule.infernalManipulation={...fx};
    if(rule.infernalAction!=='evoke'){
      rule.range=fx.range;rule.maxTargets=rule.infernalAction==='wall'?Math.max(1,Math.floor(fx.quota/fx.wallCost)):fx.quota;
      if(rule.infernalAction==='attack')rule.damage=fx.damage;
    }
  }
  if(rule.crystalTime){
    rule.duration=rule.crystalTime;rule.unit='rounds';
    rule.extraNote=rule.crystalVolume+' ml por '+rule.duration+' rodadas.'+(rule.crystalPulse?
      ' Dano inicial '+rule.damage+', depois '+rule.crystalPulse+' EF por falha na RF. Sucesso encerra.'+
      (rule.crystalThreshold?' Necrose após '+rule.crystalThreshold+' falha(s).':''):'');
    rule.note=rule.extraNote;
  }
  if(rule.naturalTrap?.trapStatus)rule.naturalTrap={...rule.naturalTrap,status:rule.naturalTrap.trapStatus};
  if(rule.hunterProfile?.readyTurns){
    const h=rule.hunterProfile;
    if(h.unlimitedRange)rule.hunterProfile={...h,range:null};
    rule.duration=rule.hunterMode==='ready'?h.readyTurns:h.hours;
    if(rule.hunterMode==='ready')rule.extraNote='Prepara o próximo golpe por '+h.readyTurns+' rodadas.';
    else rule.extraNote='A vítima faz nova RM.'+(h.dailyLimit?' Uma reativação bem-sucedida por dia.':'');
  }
  if(rule.metalValues){
    const f=rule.metalValues;
    rule.metalLimbs={...rule.metalLimbs,...f};
    rule.duration=f.rounds;rule.unit='rounds';
    if(f.unlimitedRange)delete rule.range;else rule.range=f.range;
  }
  if(rule.breathValues&&rule.potion){
    const f=rule.breathValues;
    rule.amountMin=rule.amountMax=f.bottles;
    const note=f.damage+' de dano máximo contra até '+f.maxTargets+' alvo(s)'+(f.unlimitedRange?'.':' a até '+f.range+' m.');
    rule.extraNote=note;
    rule.potion={...rule.potion,quantity:f.bottles,price:f.componentPrice,effect:{...rule.potion.effect,...f,note}};
  }
  if(rule.flameTime){
    rule.scenePointRange=rule.flameTime.flameReach;
    rule.campfire={...rule.campfire,...rule.flameTime};
  }
  if(rule.claw){
    const f=rule.claw;
    const attack={claw:f,range:f.unlimitedRange?null:f.range,damage:[f.hit100,f.hit75,f.hit50,f.hit25],bonusDamage:f.bonusDamage==='none'?'':f.bonusDamage};
    rule.armament={attacks:[attack,...(f.shootClaw?[{...attack,label:'Disparo',projectile:true,range:f.unlimitedRange?null:f.shootDistance}]:[])]};
    rule.note='Garras '+attack.damage.join('/')+'. Destreza manual: +'+f.clawDifficulty+' níveis de dificuldade, a critério da mesa.'+
      (f.retractClaw?' Retráteis.':'')+(f.shootClaw?' Após disparo, regeneração em '+f.regrowTurns+' rodada(s).':'');
  }
  if(rule.airControl){
    const f=rule.airControl;
    rule.note='Vento até '+f.windReach+' m. Carga '+f.windLift+' kg, contenção '+f.windHold+' kg. '+
      (f.stopArrows?'Desvia projéteis comuns. ':'')+(f.windLoss?'Penalidade de ataque '+f.windLoss+'. ':'')+
      (f.windObjects?f.windObjects+' objeto(s) de até '+f.windWeight+' kg, dano '+f.windDamage+'.':'');
    if(f.windObjects)rule.armament={attacks:Array.from({length:f.windObjects},(_,i)=>({label:'Objeto '+(i+1),projectile:true,
      element:'impact',range:f.freeWind?null:f.windReach,damage:[4,3,2,1].map(k=>Math.ceil(f.windDamage*k/4))}))};
  }
  if(rule.climateFx){
    const f=rule.climateFx;
    rule.note=f.climateSteps+' passo(s) do clima em '+f.climateKm+' km. A mesa define a condição e marca os candidatos. '+
      'Um alvo aleatório '+(f.freeWind?'sem limite de alcance':'até '+f.climateReach+' m')+' por fenômeno. Intervalo de '+f.climateDelay+' rodada(s).';
  }
  if(rule.solar){
    const f=rule.solar;
    rule.resourceMode='bonuses';
    rule.bonuses=['INT','AUR','CAR','FOR','FIS','AGI','PER','DEF','EH'].map(attribute=>({attribute,
      value:attribute==='DEF'?f.solarDef:attribute==='EH'?f.solarEH:f.solarAttr}));
    if(rule.noRadiance)rule.solar={...f,solarRadiance:0};
    rule.note='Atributos +'+f.solarAttr+', Defesa +'+f.solarDef+', técnicas +'+f.solarTech+', EH +'+f.solarEH+
      '. Dano +'+[f.solar100,f.solar75,f.solar50,f.solar25].join('/')+'. Mesa: RM +'+f.solarRM+' contra origem não divina.'+
      (f.solarBanish?' Banimento até estágio '+f.solarBanish+'.':'')+(rule.solar.solarRadiance?' Marque quem recebe '+f.solarRadiance+' de dano'+(f.solarPulse?' por rodada.':'.'):'');
  }
  if(rule.venomAura){
    const f=rule.venomAura;
    rule.note='Ao sofrer ataque mágico, revide '+(f.venomSave?'com RM':'automático')+'. Veneno '+f.venomRank+
      ', penalidade '+f.venomLoss+' em combate e habilidades, '+f.resistLoss+' em RF e RM. '+
      (f.venomEF?f.venomEF+' de dano na EF. ':'')+(f.venomStun?'Paralisia por '+f.venomStun+' rodada(s). ':'')+
      (f.venomTurns?'Veneno por '+f.venomTurns+' rodada(s).':'Veneno até a mesa encerrar.');
  }
  if(rule.sanctify){
    const f=rule.sanctify;
    rule.preparationTime=rule.preparation*15;rule.curseTiming=true;
    if(rule.recordGroup){
      if(rule.ritualLimit)rule.recordLimit=rule.ritualLimit;else delete rule.recordGroup;
    }
    if(f.kind==='arma'){
      rule.recordSubject='Nome da arma na ficha | propósito';
      rule.note='Arma sagrada +'+f.sacredColumn+'.';
    }
    if(f.kind==='protecao'){
      rule.armorPoints=f.sacredArmor;rule.resourceMode='bonuses';rule.bonuses=[{attribute:'DEF',value:f.sacredDefense}];
      rule.note='Absorção '+f.sacredArmor+', Defesa +'+f.sacredDefense+'.';
    }
    if(f.kind==='solo')rule.note='Raio de '+f.radius+' m. A mesa indica quem entra. Fuga por '+f.fleeDays+' dia(s).';
    if(f.kind==='focus')rule.note='Fócus +'+f.sacredFocus+'.';
    if(f.kind==='milagre'){
      rule.uses=f.miracleUses;rule.usesKeepEffect=true;
      rule.note='Milagre até nível '+f.miracleCap+'. A mesa escolhe quando ativar.';
    }
    if(f.kind.startsWith('agua'))rule.note=rule.uses+' frasco(s). Dano '+f.waterEF+' na EF ou '+f.waterEH+' na EH. RM −'+f.waterRM+'.';
    rule.extraNote=rule.note;
  }
  if(rule.wallValues&&rule.spellWall)rule.spellWall={...rule.spellWall,...rule.wallValues,length:rule.distance};
  if(rule.metalKg!=null||rule.wallValues?.crossDamage!=null){
    rule.preparationTime=15*rule.preparation;rule.curseTiming=true;
    rule.note=rule.metalKg!=null?rule.note+' · '+rule.metalKg+' kg de platina. Ao final, permanece a arma de referência.':
      'Escapar com penalidade de '+rule.wallValues.escapePenalty+'. Após falhar, permanecer ou atravessar e sofrer '+rule.wallValues.crossDamage+' de dano.';
  }
  if(rule.soundField?.noiseRadius&&rule.soundField.kind==='noise')rule.recordSubject='Raio do ruído em metros, de 0,5 a '+rule.soundField.noiseRadius;
  if(rule.reciprocitySettings){
    const f=rule.reciprocitySettings;
    rule.note='Venenos até '+f.venomLimit+', doenças até '+f.diseaseLimit+' (0 para nenhum). Dano transmitido: '+([f.echoHero?'EH':'',f.echoBody?'EF':''].filter(Boolean).join(' e ')||'nenhum')+'.';
  }
  if(rule.deathPronouncement?.penaltyTurns){
    const f=rule.deathPronouncement;
    rule.note='Perda de '+f.eh+'% da EH e '+f.ef+'% da EF. Penalidade de −'+f.penalty+' por '+f.penaltyTurns+' rodada(s).';
  }
  if(rule.moveColumn!=null)rule.note='Perda de '+rule.affliction.amount+' EF a cada '+rule.affliction.interval+' s. Movimento na mesa: '+rule.moveColumn+' colunas. Escapar: '+rule.escapeCrush+' EF por esmagamento ou '+rule.escapeCut+' por corte ou perfuração. Abertura por '+rule.closeMin+' a '+rule.closeMax+' rodadas.';
  if(rule.referenceKg!=null)rule.note=(rule.manualOnly?'Desidratar o objeto na mesa.':'Dano de '+rule.damage+' na EF. ')+' Peso de referência: '+rule.referenceKg+' kg.';
  if(rule.cruineJudgement?.lossPercent!=null){
    rule.cruineJudgement={...rule.cruineJudgement,loss:rule.cruineJudgement.lossPercent/100};
    rule.note=rule.cruineJudgement.ashes?'Veredicto de morte e redução a cinzas.':'Perda de '+rule.cruineJudgement.lossPercent+'% de RM, EH, EF e atributos básicos.';
  }
  if(rule.stygianDrain?.ef!=null)rule.note='Transferir até '+rule.stygianDrain.ef+' EF e '+rule.stygianDrain.eh+' EH.';
  if(rule.senseMode){
    if(rule.rollMagic!=null)rule.resolution=rule.rollMagic?'rm':'none';
    if(!rule.limitRange)delete rule.range;
    if(rule.unlimitedTargets)delete rule.maxTargets;
    if(['plantBond','beastBond','training','favor','link','shadowLink','demonLink'].includes(rule.senseMode)&&rule.useTimer)delete rule.condition;
    if(rule.senseMode==='audience'){
      const m=rule.assimilated;
      rule.note=(rule.minTargets?'Plateia de pelo menos '+rule.minTargets+' pessoa(s). ':'')+
        (m.influence?'Influência com a plateia +'+m.influence+'. ':'')+
        'Escolhas: '+(m.profissional+m.conhecimento+m.tecnica+m.any)+'.';
    }
    if(rule.senseMode==='lock'){
      if(rule.resolution!=='rm')rule.repeatRM=false;
      rule.note=(rule.blocksSpells?'Impede novas evocações. ':'')+
        (rule.repeatRM?'Nova RM a cada '+rule.repeatEveryRounds+' rodada(s). ':'')+rule.reminder;
    }
    if(rule.memoryEdit){
      rule.recordSubject='Alteração de memória';rule.recordOptional=true;
      rule.note='Fatos a reordenar: '+rule.memoryEdit.events+'. Lembranças a alterar: '+rule.memoryEdit.memories+
        '. A mesa pode encerrar o efeito ao desmentir a lembrança.';
    }
    if(rule.senseMode==='rejection'){
      rule.requireTargets=true;
      rule.note=rule.influenceSkill.group+' ('+rule.influenceSkill.value+'). '+rule.reminder;
    }
    if(rule.senseMode==='choke'){
      if(!rule.breathCheck)delete rule.physicalRounds;
      rule.note='Penalidade de '+rule.combatPenalty+' no combate e '+rule.skillPenalty+' nas habilidades.'+
        (rule.breathCheck?' Teste de RF a cada rodada.':'');
    }
    if(rule.senseMode==='spirits'){
      const f=rule.weatherField;
      rule.note='Raio móvel de '+rule.distance+' m. Penalidade de '+f.penalty+' coluna(s). '+
        (f.capacity?'Até '+f.capacity+' confinamento(s)'+(f.roll?' com RM. ':'. '):'Sem confinamento. ')+
        'O mestre pode marcar outros adversários na área.';
    }
    if(rule.senseMode==='assembly'){
      const a=rule.assembly;
      rule.unlimitedTargets=true;
      if(!a.limited)delete a.limit;
      if(rule.instant){delete rule.duration;delete rule.unit}
      rule.note=rule.invitation+'. '+(a.limit?'Até '+a.limit+' participante(s). '+(a.prioritize?'Prioridade a quem não tem EH. ':''):'')+
        'A mesa escolhe os participantes e decide como chegam.';
    }
    if(rule.mechanism){
      rule.recordOptional=true;rule.scenePoint=true;
      if(rule.limitRange)rule.scenePointRange=rule.range;else delete rule.scenePointRange;
      rule.note='Força equivalente a '+rule.mechanism.strength+'. '+(rule.mechanism.focus?'Requer concentração. ':'')+
        'A mesa decide a operação e resolve disputas pelo mecanismo.';
    }
    if(rule.timeVault){
      const {radius,capacity,limit}=rule.timeVault;
      rule.recordOptional=true;
      rule.note='Distorção de '+radius+' m ao redor do evocador. Até '+capacity+' encanto(s) de nível até '+limit+
        '. A mesa resolve FA contra FD e registra as capturas no chat. Libere a vaga após usar ou transferir o encanto.';
    }
    if(rule.rope){
      const r=rule.rope;
      rule.recordOptional=true;
      if(!rule.rollMagic)rule.sharedResistance=false;
      rule.amountLabel='Comprimento do laço (m)';rule.amountMin=r.min;rule.amountMax=r.max;
      rule.note='Carga até '+r.weight+' kg. Um golpe de '+r.ef+' de dano rompe o laço. Encerre o efeito na ficha ao romper.'+
        (r.constrain?(rule.rollMagic&&!rule.sharedResistance?' Cada criatura que falhar fica ligada à própria posição inicial.':' Uma criatura fica ligada à posição inicial. Duas ficam ligadas entre si.'):'');
    }
    if(rule.jewel){
      const j=rule.jewel;
      if(rule.useTimer)delete rule.condition;
      if(rule.gemPhase==='prepare'){
        rule.note='Preparação da gema. Custo de referência: '+j.gold+' M.O.';
      }else if(rule.gemPhase==='capture'){
        if(!j.requireGem){delete rule.gemPhase;rule.recordOptional=true}
        if(!j.limited)delete rule.recordLimit;
        rule.note=j.requireGem?'A tentativa consome a preparação, mesmo com sucesso na RM.':'A mesa controla a preparação da gema.';
      }else{
        rule.soulCapture=j.inventory?{editable:true,capacity:j.capacity}:false;
        rule.recordOptional=!j.inventory;
        rule.note='Ritual: '+j.materials+' moedas de ouro, de prata e de cobre.'+
          (j.inventory?' Informe a gema do inventário. Capacidade de '+j.capacity+' usos.':' A mesa controla a gema.');
      }
    }
    if(rule.senseMode==='chain')rule.note='O alvo mantém a consciência e a EH. A mesa decide quais ações exigem movimento.';
    if(rule.senseMode==='persuade'){
      rule.influenceSkill.name=rule.influenceSkill.name.trim();
      rule.note='Diálogo até '+rule.talkRange+' m. '+rule.influenceSkill.name+' ('+rule.influenceSkill.value+').';
    }
    if(rule.senseMode==='departure'){
      const b=rule.banishment={...rule.banishment,range:rule.range,limitRange:rule.limitRange};
      if(b.kind==='turn'&&!b.destroyEnabled)b.destroy=null;
      rule.note=b.kind==='expel'?'Marque os alvos. Estágio de referência até '+b.stage+'.':
        'Marque os alvos escolhidos pela mesa ou deixe sem marcação para a busca automática.';
    }
    if(rule.senseMode==='deathGaze'){
      rule.predatorSight={...rule.predatorSight,range:rule.range??null};
      rule.note='Abra a magia outra vez para registrar quem encarou o evocador. '+rule.predatorSight.reminder;
    }
    if(rule.senseMode==='community'){
      rule.recordOptional=true;
      rule.note=(rule.limitRange?'Raio de '+rule.range+' m. ':'')+'Combate '+rule.combatModifier+
        ', habilidades '+rule.skillModifier+', Moral '+rule.morale+'. A mesa acompanha a permanência no povoado.';
      if(rule.targetMode==='self'){
        rule.combatModifier=rule.skillModifier=0;delete rule.range;
        rule.highestTierOnly=false;
      }else rule.useKey='redencao-povoado';
    }
    if(rule.senseMode==='predator'){
      rule.predatorSight={...rule.predatorSight,range:rule.range??null};
      rule.note='Abra a magia novamente para observar uma presa ou registrar quem contemplou a face do evocador.';
    }
    if(rule.senseMode==='odor'){
      rule.odor={...rule.odor,test:rule.rollMagic,meters:rule.range??null,limit:rule.maxTargets??null};
      rule.resolution='none';
      rule.note='Marque os alvos do odor.'+(rule.odor.charisma?' Habilidades de Carisma +'+rule.odor.charisma+'.':'');
    }
    if(rule.senseMode==='intimidation'){
      const r=rule.intimidatingRoar;
      if(!r.choose||!r.test)delete rule.amountLabel;
      if(rule.useTimer)delete rule.condition;
      rule.note=r.animal+' · '+r.radius+' m. '+(r.avoid?'Evitar a região.':'Afastar-se do rugido.');
    }
    if(rule.senseMode==='posture'){
      const p=rule.posture;
      rule.note=[p.penalty?'−'+p.penalty+' colunas contra o evocador.':'',p.block?'Ataques diretos contra o evocador bloqueados.':'',
        p.morale?'Moral contra '+(p.useStage?'o estágio do evocador':'FA '+p.force)+'.':''].filter(Boolean).join(' ');
    }
    if(['vigorRoar','suppressRoar'].includes(rule.senseMode)){
      if(rule.roarSuppression?.enabled===false)delete rule.roarSuppression;
      const vigor=rule.roarFrenzy,block=rule.roarSuppression;
      rule.note=['Inimigos no raio de '+rule.distance+' m. Penalidades de '+rule.combatPenalty+' em combate e '+rule.skillPenalty+' nas habilidades.',
        vigor?'Marque os aliados que receberão '+vigor.eh+' EH temporária.':'',
        block?'Bloqueio de '+(block.all?'todas as magias':'magias não instantâneas')+' por '+block.rounds+' rodada(s).':''].filter(Boolean).join(' ');
    }
    if(rule.serviceRules){
      rule.hauntingService={...rule.serviceRules,mode:'assign',duration:rule.duration,unit:rule.unit};
      rule.note=rule.serviceRules.test?'Teste de RM contra FA '+rule.serviceRules.force+'.':'Servidão sem teste de RM.';
    }
    if(rule.demonSettings){
      const {service,limited,limit,pair}=rule.demonSettings;
      const choose=pair&&rule.rollMagic;
      rule.demonControl={...rule.demonControl,mode:service?'service':'servitude',paid:!rule.rollMagic,
        limit:limited?limit:undefined,pair:choose?'choose':undefined};
      rule.resolution='none'; // A RM é individual e ocorre na resolução do vínculo.
      rule.minTargets=choose?2:1;
      if(choose)rule.maxTargets=2;
    }
    if(['morpher','symbiote'].includes(rule.senseMode)){
      if(rule.powerAlias){
        if(!rule.useFixedForce)delete rule.fixedForce;
        if(!rule.tetherEnabled)delete rule.tetherRange;
        if(!rule.rollMagic)rule.repeatRM=false;
        if(rule.powerLimit==='none')delete rule.powerLimit;
        rule.note=rule.powerAlias+' · nível '+rule.powerLevel+(rule.rollMagic?' com RM.':' sem RM.');
      }
      if(rule.morphFx)rule.note='Preparação de '+rule.morphFx.wait+' s. A mesa conduz a aparência e as lembranças.';
      if(rule.symbiosisAction){
        const {join,weekly,armor,leave}=variants;
        rule.fusion={...join.fusion,...weekly.fusion,...armor.fusion,...leave.fusion};
        rule.note=rule.symbiosisAction==='weekly'?(rule.fusion.roll?'RM contra FA '+rule.fusion.force+'.':'Alternar controle sem RM.'):'A mesa conduz as decisões do vínculo.';
      }
    }
    if(rule.senseMode==='waterFey'){
      if(!rule.useFixedForce)delete rule.fixedForce;
      if(rule.powerLimit==='none')delete rule.powerLimit;
      if(rule.useTimer)delete rule.condition;
      if(rule.waterSpirit==='breath')delete rule.waterSpirit;
      if(rule.animalGroup){
        rule.animalGroup={...rule.animalGroup,permanent:!rule.useTimer};
        if(!rule.rollMagic)rule.dailyResistance=false;
        rule.note='A mesa escolhe as criaturas e interpreta a sugestão.';
      }
      if(rule.hydrotolerance)rule.hydrotolerance={...rule.hydrotolerance,level:rule.powerLevel};
      if(rule.moveCasterDistance)rule.moveCasterDistance=rule.range??Number.MAX_SAFE_INTEGER;
      if(rule.invisible){
        if(!rule.breakAction)rule.useKey='ninfa-invisibilidade-livre';
        rule.note=rule.breakAction?'Ataque, técnica ou evocação encerra o efeito.':'Pode agir sem perder a invisibilidade.';
      }
    }
    if(['glow','deceive'].includes(rule.senseMode)){
      if(!rule.useFixedForce)delete rule.fixedForce;
      if(rule.socialGlow)rule.socialGlow={...rule.socialGlow,range:rule.range,roll:rule.rollMagic,force:rule.fixedForce};
    }
    if(rule.senseMode==='goldDragon'){
      if(rule.powerLimit==='none')delete rule.powerLimit;
      if(!rule.useFixedForce)delete rule.fixedForce;
      if(rule.flee===false)delete rule.zeroEH;
      if(rule.ehLoss)rule.note='Perda de '+rule.ehLoss+' EH.'+(rule.zeroEH?' Fuga ao zerar.':'');
      if(rule.gust)rule.note='Arremesso até '+rule.gust.carry+' kg, queda até '+rule.gust.knockdown+' kg. Força para se segurar: '+rule.gust.hold+'.';
      if(rule.creatureRepertoire){
        const q=variants.quota.goldFx;
        rule.creatureRepertoire={...rule.creatureRepertoire,flexible:true,quota:{powers:q.count,extras:0,
          counts:Object.fromEntries([10,15,20,25,30].filter(n=>q['n'+n]).map(n=>[n,q['n'+n]]))}};
      }
      if(rule.goldenControl)rule.goldFx??={};
    }
    if(rule.senseMode==='dune'){
      if(rule.peaceArea){
        const shared=variants.movel;
        rule.powerLimit=shared.powerLimit==='none'?undefined:shared.powerLimit;
        rule.powerUses=shared.powerUses;
        rule.amountMax=rule.peaceArea.radius;
        rule.amountLabel='Raio em metros (até '+rule.amountMax+' m)';
        rule.note=rule.peaceArea.mobile?'A área acompanha o evocador.':'A área permanece no ponto inicial.';
      }
      if(rule.duneStorm==='summon')rule.note='A mesa decide o clima da região. Extensão de '+rule.sandFx.km+' km.';
      if(rule.duneStorm==='lightning'){
        if(!rule.needStorm)delete rule.duneStorm;
        if(!rule.useFixedForce)delete rule.fixedForce;
        rule.note='Dano máximo de '+rule.damage+' por alvo.'+(rule.needStorm?' Requer tempestade ativa.':'');
      }
    }
    if(rule.senseMode==='sightBond'){
      if(!rule.useFixedForce)delete rule.fixedForce;
      if(!rule.tetherEnabled){delete rule.tetherRange;rule.tetherKeepAcrossScenes=false}
      rule.note=[rule.sightShare?'Ao se concentrar, o evocador vê pelos olhos do alvo.':'',
        rule.hearingShare?'O evocador ouve o que o alvo ouve.':'',rule.reminder,
        rule.oneWayVoice?'O evocador pode falar ao alvo, sem resposta.':'',
        rule.tetherEnabled?'Vínculo até '+rule.tetherRange+' m.':'',
        rule.tetherKeepAcrossScenes?'A mesa confere a distância entre cenas.':''].filter(Boolean).join(' ');
    }
    if(rule.senseMode==='shade'){
      if(!rule.useFixedForce)delete rule.fixedForce;
      if(rule.applyStatus===false)delete rule.conditionStatus;
      if(rule.targetMode==='placed-area')rule.areaRangeOnly=true;
      if(rule.banishment)Object.assign(rule.banishment,{limitRange:rule.limitRange,range:rule.range});
      if(rule.releaseLeash!=null)rule.note=rule.releaseLeash?'A invocação mantém o prazo original, mas pode se afastar.':'O limite da invocação não será alterado.';
    }
    if(rule.puppetRite){
      const f=rule.puppetRite;
      if(f.limited===false)f.range=null;
      if(f.action==='create'){
        f.placement=rule.range;
        rule.scenePointRange=rule.range;delete rule.range;
        rule.note=f.body+' EF. '+(f.charge?'Custo descontado na ficha.':'Pagamento combinado em mesa.');
      }
      if(rule.requireTargets)rule.maxTargets=f.action==='animate'?f.capacity:1;
      if(f.action==='animate')rule.note='Até '+f.capacity+' marionete(s). '+f.delay+' rodada(s) de conexão por marionete. Atividade por '+f.rounds+' rodada(s).';
    }
    if(rule.arcaneClone){
      const f=rule.arcaneClone;
      f.seconds=rule.duration*({seconds:1,minutes:60,hours:3600,rounds:15,days:86400,weeks:604800})[rule.unit];
      if(f.kind==='replica'){rule.amountMin=1;rule.amountMax=f.count}
      if(f.action==='renew'){
        f.limitPlacement=rule.limitRange;f.placement=rule.range;
        rule.requireTargets=true;rule.minTargets=1;rule.maxTargets=1;
      }else if(!f.limited)f.range=null;
      if(f.kind==='double'&&!f.slots)delete rule.recordSubject;
      rule.note=['Custo por cópia:',f.fixed?f.fixed+' EF.':'',f.percent?f.percent+'% da EF atual.':'',
        !f.fixed&&!f.percent?'Sem perda de EF.':'',f.coins?f.coins+' MO'+(f.charge?' na ficha.':' (referência).'):'',
        f.action!=='renew'&&f.range?'Vínculo de '+f.range+' m.':''].filter(Boolean).join(' ');
    }
    if(rule.chronogenesis){
      const f=rule.chronogenesis;
      f.kind=rule.useTimer?'temporary':'permanent';
      f.life=f.percent>0;
      rule.lastingCreation=!rule.useTimer;
      rule.note=[f.cost?f.cost+' MO'+(f.charge?' na ficha.':' (referência).'):'',
        f.life?'Sacrifício de '+f.percent+'% da EF atual.':'',
        f.single?(f.replace?'Substitui a evocação anterior.':'Uma evocação ativa por vez.'):''].filter(Boolean).join(' ');
    }
    if(rule.senseMode==='eyes'){
      const v=rule.sightFx;
      if(v.communication){
        const skills=v.eloquenceSkills.split(',').map(x=>x.trim()).filter(Boolean);
        const note=[v.eloquence?'+'+v.eloquenceBonus+(v.eloquenceLevel?' nível(is)':' coluna(s)')+' em '+skills.join(', ')+'.':'',
          v.telepathy?'Telepatia '+(v.speechRange?'a até '+v.speechRange+' m':'sem limite de distância')+'.':'',
          v.telepathy&&v.contactRM?'RM do interlocutor pela aba Efeitos.':'',v.speechLanguages,v.speechInstructions].filter(Boolean).join(' ');
        rule.note=note;
        rule.potion={...rule.potion,effect:{...rule.potion.effect,note,
          speechBonus:v.eloquence?(v.eloquenceLevel?'level':'column'):null,skills,speechValue:v.eloquenceBonus,
          communication:true,contactRM:v.telepathy&&v.contactRM,speechRange:v.speechRange}};
      }else if(v.recognition!=null){
        rule.note='Atenção ao reconhecimento: '+v.recognition+'. '+v.veilNote;
      }else if(v.fogRadius!=null){
        rule.scenePoint=true;
        if(rule.limitRange)rule.scenePointRange=rule.range;else delete rule.scenePointRange;
        delete rule.range;
        rule.note=['Brumas de '+v.fogRadius+' m de raio. Visão curta: '+v.clearSight+' m.',
          'Furtividade: +'+v.stealthSteps+' nível(is) para notar. Misticismo: '+v.mysticism+'.',
          v.fogDetect?(v.fogAll?'Localiza em toda a bruma.':'Localiza até '+v.fogReach+' m do evocador dentro da bruma.'):''].join(' ');
      }else if(v.vigil){
        rule.skillDifficulty={all:true,column:true,vigil:level,night:v,optional:'Usar Vigília neste teste durante o sono?'};
        rule.note=[v.nightMove,'Sem treinamento nos sentidos: '+v.noTraining+'.',
          v.minorSkills?'Outras habilidades na coluna '+v.minorColumn+' até '+v.minorTask+'.':'',
          'Ao concluir: '+[v.restBody?'EF':'',v.restHero?'EH':'',v.restKarma+'% do Karma'].filter(Boolean).join(', ')+'.',
          v.wakeEarly?'O mestre pode despertar o alvo pela aba Efeitos, sem recuperar Karma.':''].filter(Boolean).join(' ');
      }else if(v.veil){
        rule.note=['Invisibilidade óptica.',rule.endOnMovement?'Mover revela.':'',v.veilMove,
          [v.breakStrike?'atacar':'',v.breakSpell?'evocar':'',v.breakTechnique?'usar técnica':''].filter(Boolean).map(x=>'Revela ao '+x+'.').join(' '),
          v.breakGroup?'Uma ação que revela um participante revela o grupo.':'',
          v.groupLimit?'Grupo a menos de '+v.groupLimit+' m do evocador.':'',
          v.veilPenalty?'Se estiver só e furtivo, Usar os Sentidos sofre −'+v.veilPenalty+' nível(is).':'',
          v.veilSense?'Sensitividade: '+v.veilSense+'.':''].filter(Boolean).join(' ');
      }else if(v.objectSide!=null){
        rule.note=[v.veilNote,'Até '+v.objectSide+' cm de lado.'].join(' ');
      }else if(v.moveFigure!=null){
        rule.scenePoint=true;
        if(rule.limitRange)rule.scenePointRange=rule.range;else delete rule.scenePointRange;
        rule.illusion={moving:v.moveFigure,focusMove:v.focusMove,breakTouch:v.breakTouch,
          ...(rule.limitRange&&v.fadeFar?{range:rule.range}:{})};
        const senses=[v.imageSmell?'odor':'',v.imageTaste?'sabor':''].filter(Boolean);
        rule.note=[v.edgeSize?'Cubo de até '+v.edgeSize+' m de lado.':'',v.goldCost?v.goldCost+' MO.':'',
          v.imageSight?'Imagem de até '+v.volumeImage+' m³.':'',v.imageSound?'Som: '+v.soundPower+'.':'',
          senses.length?senses.join(' e ')+': '+v.intensity+', raio de '+v.smellRadius+' m.':'',
          v.moveFigure?'Imagem móvel.':'Imagem imóvel.',v.breakTouch?'Toque dissipa sem Pseudomatéria.':''].filter(Boolean).join(' ');
        delete rule.range;
      }else if(v.autonomy!=null){
        rule.illusionAddon={mind:{range:v.limitMind?v.autonomy:null,reactions:v.reactions}};
        rule.note=v.reactions;
      }else if(v.bodyEF!=null){
        rule.illusionAddon={matter:{ef:v.bodyEF,eh:v.bodyEH,defense:v.bodyDefense,damage:v.bodyMax,attack:v.bodyAttack,staticDefense:v.staticDefense,note:v.bodyNote}};
        rule.note=v.bodyNote;
      }else if(v.sumLimit!=null){
        rule.scenePoint=true;delete rule.scenePointRange;
        rule.illusionLimit=v.checkSum?v.sumLimit:Number.MAX_SAFE_INTEGER;
        if(!v.inheritRange&&rule.limitRange)rule.scenePointRange=rule.range;
        delete rule.range;
        rule.note=[v.checkSum?'Soma máxima: '+v.sumLimit+'.':'Sem limite de soma.',
          v.inheritTime?'Maior prazo dos componentes.':'Prazo personalizado.',
          v.contactRM?'O mestre testa a RM pela aba Efeitos.':''].filter(Boolean).join(' ');
      }else if(v.faceColor!=null){
        rule.note=[rule.variantLabel+'. Percepção: '+v.perception+'. Escutar: '+v.listen+'.',
          v.faceColor?'Pode alterar cores da pele e dos cabelos.':'Preserva as cores.',v.text].join(' ');
      }else if(v.copies!=null){
        rule.uses=v.copies;
        rule.note=[v.copies+' réplica(s) a até '+v.copyRange+' m.',v.soundCopy?'Com som.':'Sem som.',v.text].join(' ');
      }else if(v.detectRank!=null){
        if(rule.useTimer)delete rule.condition;
        else{delete rule.duration;delete rule.unit}
        rule.note=[v.text,'Usar os Sentidos: '+v.detectRank+'.',
          rule.endOnMovement?'Mover encerra o efeito.':'Movimento: '+v.pace+(v.relativePace?'% da VB.':' m por rodada.'),
          'A mesa verifica ataques, evocação e excesso de velocidade.'].join(' ');
      }else if(v.storyWords!=null){
        rule.legend={...rule.legend,knownRM:v.knownRM,newRM:v.newRM,allowNew:v.allowNew,breakRM:v.breakRM,touchLegend:v.touchLegend,witnessNote:v.text};
        rule.recordTriggerWords=v.storyWords;rule.recordTriggerChars=Math.max(200,v.storyWords*16);
        rule.recordTriggerLabel='Lenda e local (até '+v.storyWords+' palavras)';
        rule.note=[v.village,v.objectSize,v.goldCost?v.goldCost+' MO.':'','Destruir o objeto impede novas exposições e mantém os prazos já iniciados.'].filter(Boolean).join(' ');
        rule.legend.info=rule.note;
      }else if(v.contactRM!=null){
        rule.note=[v.revisit!=null?'A mesa interpreta a representação. Intervalo sugerido: '+v.revisit+' dia(s).':
          v.pages+' página(s). Em segundos de leitura: sincronizar '+v.syncAt+', nome '+v.nameAt+', pensamentos '+v.thoughtAt+', memórias recentes '+v.recentAt+', últimos dias '+v.daysAt+', intenções '+v.goalAt+'.',
          v.contactRM?'O mestre pode testar a RM pela aba Efeitos.':'',v.text].filter(Boolean).join(' ');
      }else if(v.grantedRolls!=null){
        const s=rule.skillDifficulty;
        if(!s.value)delete rule.skillDifficulty;
        else if(v.grantedRolls){
          rule.skillDifficulty={...s,limited:true};
          if(s.name==='Percepção')rule.skillDifficulty.names=['Percepção','Usar os Sentidos','Usar Sentidos'];
          rule.uses=v.grantedRolls;
          if(rule.instant){rule.instant=false;rule.condition='Até utilizar o ajuste na obra ou pessoa observada';}
        }else delete rule.skillDifficulty;
        const details=v.pageTime==null?[v.socialClass?'Classe social.':'',v.originInfo?'Origem.':'',v.profession?'Profissão.':'',v.detectFake?'Identifica simulações.':'']:
          [v.pageTime?v.pageTime+' s por página.':'Obra inteira ao toque.',v.findCode?'Identifica códigos.':'',v.magicScript?'Compreende escritura mágica.':'',
          v.memorize?'Memoriza. INT média para recordar.':'',v.fillMissing?'Completa até '+v.fillMissing+'%'+(v.finishSpell?', inclusive magias.':'.'):''];
        rule.note=[v.text,...details,s.value?s.name+': ajuste de '+s.value+' grau(s).':''].filter(Boolean).join(' ');
      }else if(v.questions!=null){
        rule.uses=v.questions;
        const senses=[v.hearDead?'audição':'',v.smellDead?'olfato':'',v.seeDead?'visão':'',v.touchDead?'tato':''].filter(Boolean);
        rule.note=[v.questions+' pergunta(s). Até '+v.corpseRange+' m. Morte há até '+v.deathLimit+'.',v.silver+' MP.',
          senses.length&&v.lastSeconds?'Últimos '+v.lastSeconds+' s: '+senses.join(', ')+(v.earlySense?' desde o início.':' após a primeira resposta.'):''].filter(Boolean).join(' ');
      }else if(v.clueWords!=null){
        rule.note=v.text+' Até '+v.clueWords+' palavras a cada '+v.clueDays+' dia(s).';
      }else if(v.warnRadius!=null){
        rule.uses=v.counterUses;
        rule.note=['Alerta a '+v.warnRadius+' m.',v.surprise==='none'?'':'Imune à surpresa '+(v.surprise==='full'?'completa.':'parcial.'),
          'Bônus de '+v.counterBonus+' em '+v.techniques+'. Ative o bônus em Efeitos e registre o uso após o teste.'].filter(Boolean).join(' ');
      }else if(v.sleepSeconds!=null){
        rule.condition='Aguardar '+v.sleepSeconds+' s de sono e o despertar';
        rule.note=rule.condition+'. Benefício por '+v.awakeSeconds+' s'+(v.untilSleep?' ou até dormir novamente.':'.');
      }else if(v.question!=null){
        rule.recordWords=v.question;rule.recordChars=Math.max(500,v.question*16);
        rule.note=[v.text,'Pergunta de até '+v.question+' palavra(s).',v.reply?'Resposta de até '+v.reply+' palavra(s).':'',
          v.goldCost?v.goldCost+' MO.':''].filter(Boolean).join(' ');
      }else if(v.planes!=null){
        rule.note=[v.planes,v.silver?v.silver+' MP.':'',v.truthful?'Percebem mentiras e más intenções.':'',v.text].filter(Boolean).join(' ');
      }else if(v.voiceRange!=null){
        rule.note='Voz a até '+v.voiceRange+' m. '+(v.moveVoice?'A origem pode mudar. ':'')+v.text;
      }else if(v.send!=null){
        rule.note=[v.send?'Transmite pensamentos.':'',v.receive?'Recebe pensamentos.':'',v.suggest?'Pode implantar uma sugestão.':'',v.text].filter(Boolean).join(' ');
      }else if(v.melody!=null){
        rule.recordWords=v.melody;
        rule.note='Mensagem privada de até '+v.melody+' palavra(s). '+(v.musicRM?'Cada ouvinte pode resistir ou aceitar.':'Entrega sem RM.');
      }else if(v.conversation!=null){
        rule.duration=v.secondsDream;rule.unit='seconds';
        rule.dream={kind:v.conversation,max:v.listeners,seconds:v.secondsDream};
        rule.note='Entrega no próximo sono. Até '+v.listeners+' pessoa(s), por '+v.secondsDream+' s.';
      }else if(v.bondAlarm!=null){
        rule.note=[v.bondAlarm?'Percebem sofrimento e perigo.':'',v.compass?'Distância e direção aproximadas.':'',
          v.sharedDream?'Sonho em comum uma vez por semana.':'',
          v.viewMin?'Observação: '+v.viewMin+' min/dia '+(v.splitMin?'em blocos de pelo menos '+v.splitMin+' min.':'em uso único.'):'',
          v.projectMin?'Meditar '+v.meditate+' min. Projeção: '+v.projectMin+' min/dia compartilhados. Ataque desfaz a projeção, RM contra FA '+v.projectFA+' ou dano na EH.':'',
          v.silver?v.silver+' MP.':'',v.goldCost?v.goldCost+' MO.':'',v.text].filter(Boolean).join(' ');
      }else if(v.guesses!=null){
        rule.uses=v.guesses;
        rule.skillDifficulty={...rule.skillDifficulty,impossibleFrom:v.threshold};
        rule.note=[v.north?'Sabe onde fica o norte.':'',v.location?'Localização aproximada com mapa.':'',v.text,
          rule.skillDifficulty.name+': ajuste de '+rule.skillDifficulty.value+' grau(s).',
          v.guesses?v.guesses+' palpite(s) disponíveis.':''].filter(Boolean).join(' ');
      }else if(v.trailAge!=null||v.falseTrail!=null){
        const s=rule.skillDifficulty;
        if(!s.value)delete rule.skillDifficulty;
        else if(['Manusear Armadilha','Manusear Armadilhas'].includes(s.name))
          rule.skillDifficulty={...s,names:['Manusear Armadilha','Manusear Armadilhas']};
        const rank=['','Rotineiro','Fácil','Médio','Difícil','Muito difícil','Absurdo','Impossível'][v.danger];
        rule.note=[v.text,v.trailAge!=null?'Trilha até '+v.meters+' m, com até '+v.trailAge+' h. Seguir Trilhas: '+rank+'.':
          'Trilha falsa: +'+v.falseTrail+' grau(s) de dificuldade. Verdadeira: +'+v.realTrail+'.',
          v.living?'Inclui perigos vivos.':'',v.energy?'Segue a aura.':'',s.value?s.name+': ajuste de '+s.value+' grau(s).':''].filter(Boolean).join(' ');
      }else if(v.concentrate!=null)rule.note='Até '+v.meters+' m. Concentração: '+v.concentrate+' rodada(s). Deslocamento para nova tentativa: '+v.retryMeters+' m. '+v.text;
      else if(v.touches!=null)rule.note=[v.touches+' toque(s).',v.images?v.images+' imagem(ns).':'',v.clip?'Cena de até '+v.clip+' s.':'',v.text].filter(Boolean).join(' ');
      else if(v.testimonies!=null){
        if(v.words){
          rule.recordTriggerWords=v.words;rule.recordTriggerChars=Math.max(200,v.words*16);
          rule.recordTriggerLabel='Lenda a implantar (até '+v.words+' palavras)';
        }
        rule.note=[v.testimonies?v.testimonies+' relato(s).':'',v.facts?v.facts+' fato(s).':'',
          v.goldCost?v.goldCost+' MO.':'',v.text].filter(Boolean).join(' ');
      }else if(v.drawMin!=null){
        rule.amountMin=v.drawMin;rule.amountMax=v.drawMax;
        rule.note=v.text+' De '+v.drawMin+' a '+v.drawMax+' minuto(s).';
      }else if(v.offering!=null){
        if(v.capture!=null)rule.recordingSeconds=v.capture;
        rule.note=[v.offering?v.offering+' MO.':'',v.capture?'Captação de até '+v.capture+' s em '+v.meters+' m.':'',v.text].filter(Boolean).join(' ');
      }else if(v.script!=null)rule.note=v.script+'. '+v.text;
      else if(v.scroll!=null){
        rule.uses=v.readings;
        rule.note='Inscrição até nível '+v.scroll+'. '+v.readings+' leitura(s). '+v.text;
      }else if(v.memories!=null||v.languages!=null||v.writing!=null){
        const s=rule.skillDifficulty={...rule.skillDifficulty};
        if(v.secondary){
          s.names=[...new Set([s.name,v.secondary,v.third,s.name==='Línguas'?'Língua':s.name==='Usar os Sentidos'?'Usar Sentidos':null].filter(Boolean))];
        }
        if(v.threshold!=null)s.impossibleFrom=v.threshold;
        if(v.writing!=null)rule.uses=v.writing;
        rule.note=[v.memories?v.memories+' imagem(ns) de '+v.side+' cm de lado ou sons de '+v.length+' s.':'',
          v.languages?(v.allLanguages?'Qualquer língua.':v.languages+' língua(s).')+(v.primary?' Primária.':' Secundária.')+' Velocidade ×'+v.fast+'.':'',
          (s.names??[s.name]).join(' / ')+': ajuste de '+s.value+' grau(s).',v.text].filter(Boolean).join(' ');
      }else if(v.speakers!=null){
        rule.perception={kind:'eyes',range:v.meters};
        rule.note=v.speakers+' pessoa(s) a até '+v.meters+' m. '+v.text;
      }else if(v.cipher!=null){
        rule.note=['Mensagem oculta de nível até '+v.cipher+'.',v.hint?'Pistas de autoria.':'',v.stamp?'Data e autoria conhecida.':'',
          v.author?'Identifica o autor.':'',v.change?'Pode alterar e ocultar novamente.':'',v.text].filter(Boolean).join(' ');
      }else if(v.sheets!=null)rule.note=v.sheets+' folha(s), '+v.width+' × '+v.height+' cm. Tinta: '+v.ink+' MP. '+v.text;
      else if(v.wealth||v.conceal){
        rule.detection={...rule.detection,scope:v.meters,checkAura:v.checkAura,detail:v.wealth,report:v.report};
        rule.note='Raio de '+v.meters+' m.';
      }else if(v.scan){
        const d=rule.detection;
        rule.detection={...d,scope:v.vision?'vision':v.scope,checkAura:v.checkAura,
          ...(d.kind==='reveal'?{max:v.allPowers?Infinity:v.properties,cap:v.allLevels?Infinity:v.cap,allLevels:v.allLevels}:{detail:v.detail})};
        rule.note=d.kind==='aura'?'Detectar auras.':'Revelar poderes.';
      }else if(v.silver!=null){
        rule.note='Até '+v.properties+' propriedade(s) de nível até '+v.cap+'. Materiais: '+v.silver+' MP. '+v.text;
      }else if(v.structures!=null){
        rule.note=[v.text,v.structures?'Composição e funcionamento de estruturas.':'',v.activation?'Propriedades e ativação mágica.':'',
          v.large?'Inclui estruturas de grande porte.':'',v.manufacture?'Método de fabricação.':''].filter(Boolean).join(' ');
      }else if(v.threshold!=null){
        const s=rule.skillDifficulty={...rule.skillDifficulty,impossibleFrom:v.threshold};
        if(v.alternate)s.names=[s.name,v.alternate];
        rule.note=[(s.names??[s.name]).join(' ou ')+': ajuste de '+s.value+' grau(s).',v.extent,v.text,
          v.warning?'Percebe problemas.':'',v.exact?'Identifica os problemas.':'',v.intentions?'Percebe intenções na negociação.':'',
          v.ward?'Proteção mental na negociação.':'',v.essence?'Identifica essências.':'',v.safeTouch?'Toque protegido.':'',
          v.cancel?'A mesa cancela danos e ilusões no objeto tocado.':''].filter(Boolean).join(' ');
      }else if(v.charges!=null){
        rule.uses=v.charges;
        rule.note=[v.text,v.meters?'Raio de '+v.meters+' m.':'Ajuste de '+rule.skillDifficulty.value+' coluna(s).',
          v.secretRM?'Mestre: teste em segredo a RM dos animais místicos antes de identificar ou localizar.':''].filter(Boolean).join(' ');
      }else if(v.difficulty!=null){
        rule.perception={kind:'eyes',range:v.vision?null:v.meters};
        rule.note=[v.vision?'Campo de visão.':'Raio de '+v.meters+' m.',v.any?'Qualquer dificuldade.':'Dificuldade até '+v.difficulty+'.',
          v.ancestral?'Inclui ilusões ancestrais.':'',v.text].filter(Boolean).join(' ');
      }else if(v.quantity!=null){
        rule.perception={kind:'eyes',range:v.meters};
        rule.note=[v.text,'Raio de '+v.meters+' m.',v.quantity?'Quantidades e dimensões.':'',v.locate?'Localização exata.':'',
          v.identify?'Tipos e resistência dos túneis.':''].filter(Boolean).join(' ');
      }else if(v.years!=null){
        rule.uses=v.revelations;
        rule.note='Até '+v.years+' ano(s) no futuro. '+(v.dialogue?'Permite diálogo com a divindade. ':'')+v.text;
      }
      else if(v.horizon!=null)rule.note=['Até '+v.horizon+' dia(s).',v.luck?'Inclui sorte.':'',v.objects?'Objetos.':'',
        v.creatures?'Criaturas.':'',v.others?'Futuro de terceiros.':'',v.text].filter(Boolean).join(' ');
      else if(v.observe!=null)rule.note='Observação sugerida: '+v.observe+' rodada(s). '+v.text;
      else if(v.audience!=null)rule.note=v.audience+'. '+(v.details?'Com detalhes. ':'')+v.text;
      else if(v.perFailure!=null)rule.note=rule.insightTests+' teste(s) de RM. +'+v.perFailure+' coluna(s) por falha. '+v.text;
      else if(v.swap!=null||v.gap!=null){
        const s=rule.skillDifficulty;
        if(['Usar os Sentidos','Usar Sentidos'].includes(s.name))
          rule.skillDifficulty={...s,names:['Usar os Sentidos','Usar Sentidos']};
        rule.note=[v.swap!=null?'Troca a cada '+v.swap+' rodada(s).':
          v.senses+' sentido(s) em '+v.meters+' m. Entre plantas: '+v.gap+' m. Deslocamento ×'+v.speed+' VB.',
          s.name+': ajuste de '+s.value+' grau(s) no corpo.'+(s.otherwise!=null?' Na projeção: '+s.otherwise+'.':''),
          v.breakOnEF?'Perder EF em ataque encerra o transe.':'',v.fullHit?'Acerto de 100% ou mais na EH encerra o transe.':'',v.text].filter(Boolean).join(' ');
      }else if(v.choices!=null){
        rule.scenePoint=true;
        if(rule.limitRange)rule.scenePointRange=rule.range;
        delete rule.range;
        rule.note=v.senses+' sentido(s). '+v.choices+'. '+v.text;
      }else if(v.size!=null){
        rule.note=['Movimento em '+v.meters+' m.',v.size?'Tamanho.':'',v.count?'Quantidade.':'',v.distance?'Distância.':'',v.velocity?'Velocidade.':'',v.text].filter(Boolean).join(' ');
      }else if(v.closePenalty!=null){
        rule.note=(v.attackBonus?'Ataque contra o adversário: +'+v.attackBonus+'. ':'')+'Penalidade de '+v.closePenalty+' coluna(s) corpo a corpo e '+v.farPenalty+' à distância. '+v.text;
      }else if(v.speed!=null){
        rule.note=[v.meters+' m. Deslocamento ×'+v.speed+' VB.',v.smell?'Olfato.':'',v.audio?'Audição.':'',
          v.touch?'Tato. Arrasta até '+v.kg+' kg.':'',v.breakOnHurt?'Perder EF ou EH em ataque encerra o transe.':'',v.text].filter(Boolean).join(' ');
      }else if(v.gold!=null)rule.note=[v.player?'Jogador escolhe presente ou futuro.':'Mestre escolhe presente ou futuro.',
        v.audio?'Imagem e som.':'Só imagem.',v.gold+' MO.',v.text].join(' ');
      else if(v.traits||v.weather!=null){
        if(v.uses!=null){
          rule.uses=v.unlimited?undefined:v.uses;
          rule.skillDifficulty={...rule.skillDifficulty,limited:!v.unlimited};
        }
        if(['Usar os Sentidos','Usar Sentidos'].includes(rule.skillDifficulty.name))
          rule.skillDifficulty={...rule.skillDifficulty,names:['Usar os Sentidos','Usar Sentidos']};
        rule.note=[v.traits?'Até '+v.traits+' característica(s) a '+v.meters+' m. Rastro: '+v.age+' dia(s).':'',
          v.rain?'Pressente chuva.':'',v.approach?'Percebe aproximação.':'',v.weather?'Previsão de '+v.weather+' dia(s).':'',
          v.emotion?'Sente emoções.':'',v.lie?'Percebe mentiras.':'',v.danger?'Pressente perigo.':'',v.surprise,v.text,
          rule.skillDifficulty.name+': reduz a dificuldade em '+rule.skillDifficulty.value+' grau(s).',
          rule.uses?'Usos: '+rule.uses+'.':'',v.impossible?'A mesa trata Impossível como Muito Difícil, sem acumular o redutor.':''].filter(Boolean).join(' ');
      }else if(rule.battleVision){
        rule.maxTargets=v.allies;
        rule.battleVision={...rule.battleVision,follow:v.follow};
        rule.uses=v.guards;rule.usesKeepEffect=true;
        rule.note=['Iniciativa: '+rule.battleVision.initiative+'. Até '+v.allies+' aliado(s) além do evocador.',v.text,
          v.guards?'Registre até '+v.guards+' uso(s) para ignorar efeitos especiais de crítico. Dano e morte por crítico cinza continuam valendo.':'',
          v.follow?'Ao entrar em combate, dura até o fim dele.':''].filter(Boolean).join(' ');
      }else if(v.passive)rule.note=(v.apply?'Visão em luz fraca. ':'Visão do token mantida. ')+v.text;
      else if(v.auras||v.heat||v.metal){
        const details=v.auras?['Percebe as auras.',v.depth?'Atravessa até '+v.depth+' cm de material sem aura nem Karma.':'',
          v.hostile?'Pode distinguir hostilidade.':'',v.ethos?'Pode distinguir índole.':'',v.compare?'Compare a força com a RM sem rolar.':'']:
          v.heat?['Visão térmica até '+v.meters+' m.',v.text]:
          ['Metais comuns até '+v.meters+' m.',v.copper?'Inclui cobre.':'',v.silver?'Inclui prata.':'',v.noble?'Inclui outros metais nobres.':'',
            v.wood?'Atravessa madeira.':'',v.stone?'Atravessa armaduras e pedra.':'',v.text];
        rule.note=details.filter(Boolean).join(' ');
        rule.perception={kind:'eyes',range:v.meters??null};
      }else if(v.eyes)rule.note=v.eyes+' olho(s) extra(s). '+rule.influenceSkill.name+': '+rule.influenceSkill.value+
        '. Alcance: '+v.meters+' m. A mesa multiplica por '+v.glare+' a duração da luminosidade excessiva.';
      else if(v.mirror)rule.note=['Uma entrada e até '+v.outputs+' saída(s).',v.meters?'Distância máxima: '+v.meters+' m.':'Sem limite de distância.',
        v.audio?'Com som.':'Sem som.',v.voice?'Permite comunicação.':'',v.text].filter(Boolean).join(' ');
      else if(v.hours!=null||v.days!=null)rule.note=[v.hours!=null?'Até '+v.hours+' hora(s) atrás.':'Até '+v.days+' dia(s) atrás.',
        v.minutes?'Cena de '+v.minutes+' minuto(s) '+(v.audio?'com som.':'sem som.'):'',
        v.price?'Materiais: '+v.price+' MP.':'',v.meters?'Vestígio a até '+v.meters+' m.':'',v.text].filter(Boolean).join(' ');
      else rule.note=[v.normal?'Visão normal ×'+v.normal+'.':'',v.dim?'Luz fraca ×'+v.dim+'.':'',
        v.black?'Sem luz ×'+v.black+'.':'',v.apply?(v.dark?'Visão na escuridão total.':'Visão na luz fraca.'):'',
        v.magic?'A mesa interpreta a escuridão mágica '+(v.full?'total.':'parcial.'):'',
        v.hidden?'A mesa indica as presenças invisíveis.':'',rule.defenseAdjustment?'Defesa: '+rule.defenseAdjustment+'.':'',
        rule.skillDifficulty?rule.skillDifficulty.name+': reduz a dificuldade em '+rule.skillDifficulty.value+' grau(s).':''].filter(Boolean).join(' ');
    }
    if(rule.senseMode==='music'){
      if(rule.perception){
        const p=rule.perception,extra=p.amplify?soundBoost(item.actor):0;
        rule.perception={...p,range:p.range+extra};
        rule.note='Raio de escuta: '+rule.perception.range+' m'+(extra?' (inclui +'+extra+' m do Amplificador)':'')+'. '+
          (p.kind==='chord'?'O mestre pode consultar as presenças e os indícios de magia na ficha.':'A mesa verifica conversas, isolamento acústico e interferências.');
      }
      if(rule.bardDuet){
        const f=rule.bardDuet;
        rule.note='Marque o aliado. Aumenta em até '+f.levels+' nível(is) entre os efeitos disponíveis, sem mudar a modalidade. '+
          'Dano mágico máximo +'+f.damage+'. Ao parar, remova o Dueto. Custo final: '+f.fatigue+' EH. Descanso sugerido: '+f.rest+' rodada(s).';
      }
      if(rule.mysticDuet){
        const f=rule.mysticDuet;
        rule.note=['Marque o parceiro ou os dois participantes com consentimento. Materiais: '+f.silver+' MP.',
          f.limited?'Vínculo até '+f.radius+' m.':'Sem limite de distância na cena.',
          f.share?'Karma do parceiro e bônus na FA: gasto ÷ '+f.divisor+', arredondado para cima.':'',
          f.split?'Divide o custo em EF.':'',f.aura?'Soma a Aura do parceiro na RM.':''].filter(Boolean).join(' ');
      }
      if(rule.syncFx)rule.note='A canção continua na fonte pelo prazo restante. '+
        (rule.syncFx.matchLevel?'Use o nível original. ':'')+(rule.syncFx.matchKarma?'Repita o gasto original de Karma.':'');
      if(rule.amplifier)rule.note='Alcance +'+rule.amplifier.meters+' m com o instrumento. '+
        (rule.amplifier.automatic?'Bônus automático em escutas que o aceitem e em campos sonoros. ':'')+'A mesa aplica o bônus nas demais apresentações.';
      if(rule.soundCreation)rule.note='Substitui o instrumento. Alcance: '+rule.soundCreation.meters+' m. '+
        (rule.soundCreation.standalone?'Se evocada sozinha, inibe sons de magias de Karma menor. ':'')+rule.soundCreation.reminder;
      if(rule.bardEncore){
        const f=rule.bardEncore;
        rule.note='Repete uma magia até o nível '+f.limit+' dentro de '+f.rounds+' rodada(s). Usos: '+f.uses+'. '+
          (f.skip?'Dispensa RM para quem ainda estiver sob o efeito original.':'Mantém o teste da magia original.');
      }
    }
    if(rule.metalStrength){
      const f=rule.metalStrength;
      rule.metalStrength={...f,range:rule.range??null};
      delete rule.range;
      rule.note='Escolha até '+f.limit+' alvo(s). '+[f.abs?'Absorção +'+f.abs:'',f.defense?'Defesa +'+f.defense:'',
        f.weapon?'Dano do equipamento +'+f.weapon:'',f.ef?'EF da criatura +'+f.ef:'',f.golemDamage?'Dano da criatura +'+f.golemDamage:''].filter(Boolean).join(' · ');
    }
    if(rule.benchFx){
      const f=rule.benchFx;
      if(f.kind==='master'){
        if(rule.useTimer)delete rule.condition;
        else{delete rule.duration;delete rule.unit}
        rule.note='Reduz a dificuldade em '+f.shift+' grau(s) em '+rule.uses+' teste(s) de '+f.skill+'. Indique outra habilidade se necessário.';
      }else if(f.kind==='cold'||f.kind==='haste'){
        rule.recordTrigger=f.allowRM;
        rule.note=f.kind==='cold'?'Volume de referência: '+f.volume:
          'Cada rodada equivale a '+f.speed+' rodada(s) de trabalho. Incenso: '+f.gold+' MO'+(f.charge?' na ficha.':' (referência).');
      }else{
        rule.amountMax=f.limitVolume?f.volumeMax:Number.MAX_SAFE_INTEGER;
        rule.amountLabel='Volume em cm³ ('+(f.limitVolume?'máximo ':'referência ')+f.volumeMax+')';
        rule.note=f.kind==='refinar'?'A matéria permanece refinada.':
          'Evoque Artifício durante o prazo para trabalhar '+f.speed+'× mais rápido. Cada rito gasta seu próprio Karma.'+
          (f.kind==='reparar'?' A mesa registra a durabilidade restaurada.':'');
      }
    }
    if(rule.craftwork&&rule.senseMode==='callCreature'){
      const f=rule.craftwork;
      rule.note=[f.skill+'. Tempo dividido por '+f.divisor+'.',f.minimum?'Resultado mínimo: '+['','branco','amarelo','laranja','vermelho','azul','azul escuro','cinza'][f.minimum]+'.':'',
        f.shift?'Avança '+f.shift+' grau(s) exceto em falha.':'',f.required?'Dificuldade: '+f.required+'.':'',
        f.masterpiece?'Sem falha, resulta em obra-prima.':''].filter(Boolean).join(' ');
    }
    if(rule.magicalPlanting){
      const f=rule.magicalPlanting;
      if(f.max)rule.amountMax=f.max;
      if(f.operation==='prepare')rule.note=f.silver+' MP por semente.'+(f.charge?' Desconto na ficha.':' Pagamento combinado na mesa.');
      if(f.operation==='plant'){
        rule.scenePointRange=rule.range;delete rule.range;
        rule.note=f.delay?'Floresce após '+f.delay+' rodada(s).':'Floresce ao comando vocal.';
      }
    }
    if(rule.gardenFx||rule.fertility){
      if(rule.useTimer)delete rule.condition;
      else{delete rule.unit;delete rule.duration}
    }
    if(rule.fertility){
      const f=rule.fertility;
      if(!f.population)Object.assign(rule,{targetMode:'targets',shape:'targets',maxTargets:1,requireTargets:true});
      else{Object.assign(rule,{targetMode:'self',shape:'self',requireTargets:false});delete rule.maxTargets}
      rule.note=f.scope+'. '+(f.roll?'RM individual.':'Sem teste.');
    }
    if(rule.gardenFx){
      const f=rule.gardenFx;
      rule.scenePointRange=rule.range;delete rule.range;
      if(f.size!=null)rule.note='Porte '+f.size+'. Conservação de até '+f.fresh+' vezes a normal.'+(f.revive?' Restaura a árvore morta.':'');
      if(f.hectares)rule.note=f.hectares+' ha. '+f.benefit+'. '+f.purpose;
      if(f.radius){
        rule.gardenPrice=Math.ceil(f.radius/f.step)*f.gold;
        rule.note='Raio de '+f.radius+' m. '+f.plants+'.'+(rule.gardenPrice?' '+rule.gardenPrice+' MO'+(f.charge?' na ficha.':' (referência).'):'');
      }
    }
    if(rule.matrixFx){
      const f=rule.matrixFx;
      rule.recordTrigger=f.allowRM;
      if(!f.replace)delete rule.useKey;
      rule.note=[f.weight+' kg.',f.properties?f.properties+' propriedade(s).':'Todas as propriedades.',
        f.fixed?f.fixed+' EF.':'',f.percent?f.percent+'% da EF atual.':'',
        f.collapse?'Ao usar, a cópia se desfaz com até '+f.collapse+' em 1d'+f.die+'.':'',
        'A mesa define o uso e indica se a matriz foi destruída.'].filter(Boolean).join(' ');
    }
    if(rule.provisionFx){
      const f=rule.provisionFx;
      rule.note='Alimento para '+f.people+(f.people===1?' pessoa. ':' pessoas. ')+(f.lock?'O Karma gasto na ficha fica reservado até o término. ':'')+'A mesa decide a distribuição.';
    }
    if(rule.borrowedTools){
      const f=rule.borrowedTools;
      if(rule.useTimer)delete rule.condition;
      else{delete rule.unit;delete rule.duration}
      rule.note=[f.volume,f.weeks?'Objeto danificado pode custar '+f.weeks+' semana(s) de bênçãos por peça, a critério da mesa.':''].filter(Boolean).join(' ');
    }
    if(rule.instrumentFx){
      const f=rule.instrumentFx;
      Object.assign(rule,{recordGroup:'instrumento',recordLimit:f.slots||Number.MAX_SAFE_INTEGER,replaceOldestRecord:f.replace});
      rule.note=f.gold+' MO por marca. Referência: '+f.weight+' kg. '+(f.charge?'Ouro descontado na ficha. ':'')+'Diga a frase encantada. A mesa decide o trajeto.';
    }
    if(rule.objectCreation){
      if(rule.scenePoint){rule.scenePointRange=rule.range;delete rule.range}
      if(!rule.useFixedForce)delete rule.fixedForce;
      rule.note='Peso de referência: '+rule.objectCreation.weight+' kg. A mesa descreve o objeto e o posiciona até o fim do efeito.';
    }
    if(rule.dreamFriend){
      const f=rule.dreamFriend;
      if(f.kind==='create')rule.note='Modelo sugerido: '+f.form+'. Materiais: '+f.gold+' MO. '+(f.charge?'Desconto na ficha.':'Pagamento combinado em mesa.');
      if(f.kind==='brief'||f.kind==='long'){
        if(f.limited)rule.scenePointRange=f.distance;
        rule.note=[f.limited?'Posicione a até '+f.distance+' m.':'',f.leashed?'Vínculo de '+f.leash+' m.':'',
          f.sleep?'Volta se o evocador dormir.':'',f.empty?'Volta ao perder a EH.':'',f.timed?'':'Sem prazo fixo.'].filter(Boolean).join(' ');
      }
    }
    if(rule.guideFx){
      const g=rule.guideFx;
      if(g.gold!=null)rule.note='Ritual de '+g.gold+' MO. '+(g.charge?'Desconto na ficha.':'A mesa acerta o pagamento.');
      if(g.uses!=null)rule.note=g.uses?g.uses+' uso(s) por dia.':'Sem limite diário.';
      if(g.rounds!=null)rule.note=g.rounds?g.rounds+' rodada(s) por dia.':'Sem limite diário.';
    }
    if(rule.familiar){
      const f=rule.familiar;
      rule.note=f.ef+' EF, '+f.eh+' EH, até '+f.slots+' magia(s). '+(f.leashed?'Vínculo de '+f.leash+' m. ':'')+'As magias usam o Karma do evocador.';
      if(f.model)rule.recordSubject='Ficha de aparência (em branco usa a ficha definida no FX)';
      if(f.spells||!f.slots)rule.recordTrigger=false;
    }
    if(rule.deformedUndead&&rule.deformedUndead.action!=='abandon'){
      const f=rule.deformedUndead;
      f.kind=f.byBody?'per-corpse':'aggregate';
      f.distance=rule.limitRange?rule.range:null;
      rule.note=(f.byBody?'Até ':'')+f.bodies+' corpos. '+(f.byBody?'Por corpo':'Por criação')+': EF +'+f.ef+', EH +'+f.eh+', colunas +'+f.column+'. Dano +'+f.damage+' por ataque. Duração da Criação.';
    }
    if(rule.imprintFx){
      const f=rule.imprintFx;
      rule.requireTargets=true;rule.maxTargets=1;
      if(f.permanent)rule.condition='Até remover a magia gravada';
      if(f.spell.trim())delete rule.recordSubject;
      rule.note='Efeito '+f.level+' · referência até '+f.rank+' · '+f.gold+' MO. O mana da área paga cada uso. Intervalo: '+(f.byLevel?f.level:f.cooldown)+' rodada(s).';
    }
    if(rule.ultimateTree){
      const f=rule.ultimateTree;
      rule.maxTargets=1;
      if(f.edited){
        rule.note='Animação permanente. Marque '+(f.area?'as fichas a animar e aponte a área.':'a ficha a animar.')+' Custo: '+f.gold+' MO.';
        Object.assign(rule,f.area?{areaMarked:true,areaRangeOnly:true,shape:'circle',distance:f.radius,targetMode:'placed-area'}:
          {shape:'targets',targetMode:'targets'});
      }
    }
    if(rule.armorFx){
      const f=rule.armorFx;
      rule.summonedBeast={...f,kind:'armor',model:f.useModel?f.model.trim():'',leash:0};
      rule.shape='point';
      if(!f.useModel&&!f.ef){
        rule.amountLabel='EF do elmo';rule.amountMin=1;rule.amountMax=1000000;
      }
      rule.note='Custo de referência: '+f.gold+' MO.'+(f.repair?' Recupera '+f.repair+' EF por hora.':'')+
        (!f.useModel&&!f.first&&!f.second&&!f.third?' Defina os ataques no FX ou na ficha gerada.':'');
    }
    if(rule.riteFx){
      const f=rule.riteFx;
      rule.note=[f.count?'Até '+f.count+' corpos. Custo por corpo: '+f.silver+' MP.':'Custo: '+f.gold+' MO.',
        f.limited?'Imóvel além de '+f.control+' m.':'',
        f.manual?'A mesa coloca as fichas na cena.':'',
        f.fall?'Queda após '+f.fall+' rodada(s).':''].filter(Boolean).join(' ');
      if(!f.manual)rule.summonFx={forms:f.models};
    }
    if(rule.watchFx){
      const f=rule.watchFx;
      rule.guardianWeight=f.ef/100;
      rule.note=f.count+' corpo(s) etéreo(s) com '+f.ef+'% da EF e '+f.eh+'% da EH do evocador.';
    }
    if(rule.reviveFx){
      const f=rule.reviveFx;
      rule.maxTargets=1;
      rule.note='A mesa avalia a morte'+(rule.reanimateHours?' (até '+rule.reanimateHours+' h)':'')+'. '+f.gold+' MO'+(f.charge?' descontadas na ficha.':' a combinar em mesa.')+' Mantém '+f.heroism+'% da EH.';
    }
    if(rule.undoFx){
      rule.requireTargets=true;rule.maxTargets=1;
      rule.note=(rule.uncreationLimit?'Referência da mesa: criação até nível '+rule.uncreationLimit+'. ':'')+
        (rule.undoFx.roll?'A criatura pode resistir.':'Sem RM.')+' Só fichas de invocação vinculadas ao FX são removidas.';
    }
    if(rule.waterCreature?.cap!=null){
      const w=rule.waterCreature={...rule.waterCreature};
      w.damage=w.attack?[w.d100,w.d75,w.d50,w.d25]:null;
      w.model=w.useModel?w.model.trim():'';
      w.range=rule.limitRange?rule.range:0;
      rule.scenePointRange=rule.range;
      rule.note=['Doação de '+w.donation+' EF.',w.water?'Água necessária: '+w.water+'.':'',
        w.model?'Usar a ficha indicada.':'EF '+w.ef+' · Defesa '+w.category+w.defense+' · VB '+w.vb+'.',
        w.range&&w.follow?'O vínculo se rompe além de '+w.range+' m.':''].filter(Boolean).join(' ');
    }
    if(rule.summonedBeast?.limited!=null){
      const b=rule.summonedBeast={...rule.summonedBeast};
      b.leash=b.limited?b.leash:0;
      b.rm=b.hasRM?b.rm:null;
      b.columns=b.attack?[b.l,b.m,b.p]:null;
      b.model=b.useModel?b.model.trim():'';
      rule.note=[b.model?'Usar a ficha indicada.':'EF '+b.ef+' · EH '+b.eh+' · Defesa '+b.defense+b.defenseValue+' · VB '+b.vb+'.',
        b.leash?'Inanimada além de '+b.leash+' m.':'',b.ward?'Imune a ataques mentais e ilusórios.':''].filter(Boolean).join(' ');
    }
    if(rule.ganisAid&&rule.ganisFixed!=null){
      if(rule.ganisFixed){
        delete rule.preparedSummon;delete rule.animalGroup;rule.targetMode='self';
      }else{
        delete rule.summonFx;rule.summonRange=rule.range;
      }
    }
    if(rule.summonFx){
      const fx=rule.summonFx;
      if(rule.useTimer!=null){
        rule.permanentSummon=!rule.useTimer;
        if(rule.useTimer){delete rule.condition;rule.lastingCreation=false}
      }
      delete rule.summonBlueprint;delete rule.summonBlueprints;
      rule.summonRange=rule.range;
      const category=envoyCategoryFor(rule);
      const forms=envoyModels[category]??fx.forms;
      rule.summons=forms.split(/[\n,;]+/).map(s=>s.trim()).filter(Boolean).map(id=>{
        if(category!==undefined)return {formUuid:'Compendium.'+game.system.id+'.criaturas-t3er.Actor.'+id,quantity:1,blueprint:id};
        const uuid=id.includes('.')?id:game.actors?.has(id)?'Actor.'+id:'Compendium.'+game.system.id+'.criaturas-t3er.Actor.'+id;
        const standard='Compendium.'+game.system.id+'.criaturas-t3er.Actor.';
        return {formUuid:uuid,quantity:1,...(uuid.startsWith(standard)?{blueprint:uuid.slice(standard.length)}:{})};
      });
      rule.note=[rule.note,fx.gold?fx.gold+' MO.':'',fx.silver?fx.silver+' MP.':'',fx.leashed?'Distância máxima de '+fx.leash+' m.':''].filter(Boolean).join(' ');
    }
    if(rule.senseMode==='ghostDragon'){
      if(selected===variants.controlOther){
        rule.powerLimit=variants.controlOwn.powerLimit;rule.powerUses=variants.controlOwn.powerUses;
      }
      if(rule.powerLimit==='none')delete rule.powerLimit;
      if(!rule.useFixedForce&&!rule.fixedBreath)delete rule.fixedForce;
      if(rule.ghostDragonAction==='through')rule.scenePointRange=rule.range;
      if(rule.nightmares)rule.nightmares=rule.denyEH||rule.denyKarma;
      if(rule.controlKind&&!rule.useTimer){delete rule.unit;delete rule.duration}
      if(rule.fixedBreath){
        if(rule.heroOnly)rule.periodicDamageMode='eh-only';else delete rule.periodicDamageMode;
      }
      if(rule.telekinesis){
        rule.resolution='none';rule.telekinesis.roll=rule.rollMagic;
      }
      if(rule.decayFx){
        if(!rule.decayFx.stun)delete rule.afterHit;
        else rule.afterHit={kind:'decay',rounds:rule.decayFx.rounds,secondaryTest:rule.decayFx.roll?'rm':'none'};
      }
    }
    if(rule.senseMode==='chimera'){
      if(selected===variants.quietMobile){
        rule.powerLimit=variants.quietPoint.powerLimit;rule.powerUses=variants.quietPoint.powerUses;
      }
      if(rule.powerLimit==='none')delete rule.powerLimit;
      if(!rule.useFixedForce&&!rule.fixedBreath)delete rule.fixedForce;
      if(rule.paralyze===false)delete rule.conditionStatus;
      if(rule.flee===false)delete rule.zeroEH;
      if(rule.fixedBreath)rule.note='Dano de 25% a 100%: '+[25,50,75,100].map(p=>rule.fixedBreath[p]).join(' / ')+'.';
      if(rule.illusion){
        if(rule.limitRange)rule.scenePointRange=rule.illusion.range;
        else {delete rule.scenePointRange;delete rule.illusion.range}
      }
      if(rule.transport)rule.transport.distance=rule.range??Number.MAX_SAFE_INTEGER;
      if(selected===variants.carselia){
        if(rule.limitRange)rule.tetherRange=rule.range;
        if(rule.useTimer)delete rule.condition;
        else {delete rule.duration;delete rule.unit}
      }
    }
    if(rule.senseMode==='revenant'){
      if(selected===variants.legendsTouch){
        rule.powerLimit=variants.legendsReport.powerLimit;rule.powerUses=variants.legendsReport.powerUses;
      }
      if(rule.powerLimit==='none')delete rule.powerLimit;
      if(!rule.useFixedForce)delete rule.fixedForce;
      if(rule.fearFx===false)delete rule.conditionStatus;
      if(rule.nightmares)rule.nightmares=rule.denyEH||rule.denyKarma;
      if(rule.useTimer)delete rule.condition;
      if(rule.useTimer===false){delete rule.duration;delete rule.unit}
      if(rule.protectionPool)rule.note='Absorve até '+rule.protectionPool.max+' pontos de dano.';
      if(rule.revenant)rule.note='Características permanentes aplicadas pela ficha.';
    }
    if(rule.senseMode==='hound'){
      const h=rule.houndFx;
      if(!rule.combatBeast){
        if(!rule.useFixedForce)delete rule.fixedForce;
        if(!h.fear)delete rule.conditionStatus;
        rule.note='Marque quem ouviu o uivo. Nível '+rule.powerLevel+'. '+(rule.rollMagic?'Quem falhar na RM tenta fugir.':'Fuga sem RM.');
      }else{
        if(h)rule.houndFx={...h,timed:!!rule.useTimer};
        if(rule.combatBeast==='charge')rule.note='Comece com a patada e prossiga com a mordida. A mesa arbitra o peso.';
        if(rule.combatBeast==='grip')rule.note='A mesa escolhe quem fica preso. Escapar permite sair.';
        if(rule.combatBeast==='heads')rule.note='Use para restaurar as cabeças nocauteadas. A mesa resolve a consequência física dos críticos.';
      }
    }
    if(rule.senseMode==='nilrom'){
      const f=rule.nilFx;
      rule.note=rule.nilromMode==='rage'?'Fúria de +'+f.column+' coluna(s).'+(f.auto?' Ativa ao atingir '+f.threshold+'% da EF.':''):
        rule.nilromMode==='grip'?(f.test?'RF contra FA '+f.force+'. ':'Sem RF. ')+'A vítima pode usar Escapar ou Força.':
        'Encerra o efeito indicado.';
    }
    if(rule.senseMode==='pazuzu'){
      if(rule.venomFx){
        const v=rule.venomFx;
        rule.venomFx={...v,duration:rule.duration,unit:rule.unit};
        rule.note=(v.test?'RF contra FA '+v.first+'. ':'Sem RF inicial. ')+v.shock+' rodada(s) de choque. '+
          (v.repeat?'Nova RF contra FA '+v.second+'. ':'')+'Perda de '+v.loss+' EH por até '+v.rounds+' rodada(s).';
      }else rule.note=rule.gripFx?'A mesa decide quem pode ser erguido. Redução de voo de '+rule.gripFx.penalty+' por '+rule.gripFx.step+' kg.':
        'Soltar na elevação atual. A mesa resolve a queda.';
    }
    if(rule.senseMode==='fiend'||rule.senseMode==='frost'){
      const fx=rule.beastFx;
      if(rule.fixedBreath){
        rule.note='Dano de 25% a 100%: '+[25,50,75,100].map(p=>rule.fixedBreath[p]).join(' / ')+'.'+
          (rule.powerInterval?' Recarga de '+rule.powerInterval+' s.':' Sem recarga.');
      }else if(rule.iceLizard==='break')rule.note='Romper o gelo custa '+fx.shock+' EF ao alvo.';
      else{
        rule.note=fx.rm?'RM contra FA '+fx.force+'. ':'Sem RM. ';
        if(rule.demonFear){
          if(!fx.area){rule.shape='targets';rule.targetMode='targets';rule.requireTargets=true}
          rule.note+=fx.area?'Ao redor do evocador.':'A mesa marca quem participa da fuga.';
          if(!rule.useTimer)rule.condition='Enquanto durar a fuga';
        }else{
          if(!rule.useTimer)rule.condition='Até quebrarem o gelo';
          if(fx.rm)rule.note+='Quem resiste perde '+fx.loss+' EF. ';
          if(fx.special)rule.note+=fx.marked?'Efeito especial nos marcados dentro do cone.':'Efeito especial na Fera Escarlate.';
        }
        rule.beastFx={...fx,timed:rule.useTimer,range:rule.range??null};
      }
    }
    if(rule.senseMode==='wrath'){
      const w=rule.wrathFx;
      rule.resolution='none';
      if(rule.divineWrath==='cancel'){rule.maxTargets=1;rule.targetMode='self-or-one';rule.requireTargets=false}
      rule.note=rule.divineWrath==='cancel'?'Marque a vítima para encerrar os testes.':
        rule.divineWrath==='ritual'?'Raio de '+w.radius+' m. A mesa decide quem será afetado.'+(level===3?' Marque os alvos do terror.':''):
        (w.rm?'RM inicial. ':'Sem RM inicial. ')+({
          1:'Ataques '+w.combat+', habilidades '+w.skill+', resistências '+w.resistance+'.',
          3:(w.fear?'Medo. ':'')+'Persuasão do evocador '+w.persuasion+'.',
          5:'Praga de animais.'+(w.rf?' RF por '+(w.perTurn?'turno.':'ação.'):''),
          7:'Deslocamento '+w.movement+'%.'+(w.rf?' RF por '+(w.perTurn?'turno.':'ação.'):''),
          9:'Nova RM por '+w.rounds+' rodada(s).'+(w.lethal?' Falha fatal.':'')+(w.limb?' Perda de membro se resistir a todas.':'')
        })[level];
      rule.wrathFx={...w,...(rule.duration?{duration:rule.duration,unit:rule.unit}:{}),...(rule.maxTargets?{limit:rule.maxTargets}:{}),note:rule.note};
    }
    if(rule.senseMode==='killFrenzy'){
      const k=rule.killFrenzy;
      rule.note='Cada ativação concede '+k.eh+' EH, +'+k.columns+' coluna(s) e +'+k.damage+' de dano por '+k.rounds+
        ' rodada(s) e recupera '+k.ef+' EF. Prazo após o primeiro bônus: '+k.duration+' rodada(s).';
    }
    if(rule.senseMode==='wildFrenzy'){
      const w=rule.wildFrenzy;
      w.level=level;w.range=rule.limitRange?rule.range:null;
      rule.note='+'+w.bonus+' coluna(s), +'+w.damage+' de dano.'+(w.battle?' Benefícios em combate.':'')+
        (w.fatigue?' Cansaço até o descanso.':'');
    }
    if(rule.senseMode==='chrono'){
      rule.chronospecter={action:rule.chronospecter,...rule.chrono};
      rule.note=rule.variantLabel;
    }
    if(rule.senseMode==='soulless'){
      if(rule.memories&&!rule.memories.spells)delete rule.recordSubject;
      rule.soulless={action:rule.soulless,...(rule.memories??rule.reflection)};
      rule.note=rule.memories?'A mesa indica a vítima e as memórias. Destruir o Desalmado antes do prazo liberta a alma.':'A mesa conduz a reação ao espelho.';
    }
    if(rule.senseMode==='ghost'){
      if(rule.powerLimit==='none')delete rule.powerLimit;
      if(rule.possession){
        rule.possession.unlimited=!rule.powerLimit;
        if(!rule.useFixedForce)delete rule.fixedForce;
        rule.note='Possessão '+rule.powerLevel+(rule.possession.test?' com RM.':' sem RM.');
      }else if(rule.illusion){
        const i=rule.illusion;
        if(rule.limitRange)rule.scenePointRange=i.range;else {delete rule.scenePointRange;delete i.range}
        if(!rule.solid)delete i.matter;
        else {i.matter.maxEF=i.matter.ef;i.matter.maxEH=i.matter.eh}
        if(!rule.independent)delete i.mind;
        rule.note=['Ilusões '+rule.powerLevel,i.matter?'Pseudomatéria '+i.matterLevel:'',i.mind?'Pseudoconsciência '+i.mindLevel:''].filter(Boolean).join(' · ');
      }
    }
    if(rule.senseMode==='spectralAura'){
      const a=rule.auraSettings;
      rule.note=a?[
        a.physicalImmune?'Imune a ataques comuns.':'',a.mindImmune?'Imune a magias de mente e sentidos.':'',
        a.glow?'Aura de '+a.radius+' m, '+(a.roll?'RM contra FA '+a.force:'sem teste')+', −'+a.penalty+' nos testes e '+a.linger+' rodada(s) ao sair.':'Aura de confusão desligada.',
        a.flash?'Clarão de '+a.burst+' m, cegueira por '+a.blindRounds+' rodada(s).':'',
        a.gas?'Gás em '+a.gasRadius+' m, perda de '+a.gasLoss+' EF por rodada.':''
      ].filter(Boolean).join(' '):'Dispersar a nuvem desta criatura.';
    }
    if(rule.senseMode==='specters'){
      if(rule.powerLimit==='none')delete rule.powerLimit;
      if(!rule.useFixedForce)delete rule.fixedForce;
      if(!rule.rollMagic)delete rule.spectralTerror;
      if(rule.summonSpecters){
        const s=rule.summonSpecters;
        rule.note='Quantidade convocada: '+(s.roll?s.dice+'d'+s.faces+' + '+s.extra:s.count)+'.';
      }else{
        const t=rule.spectralTerror;
        rule.note='Fuga. '+(!rule.rollMagic?'Sem teste.':t?'RM contra FA '+t.vulnerable+' sem EH máxima e '+t.heroic+' com EH máxima.':'Medo '+rule.powerLevel+' com RM.');
      }
    }
    if(rule.senseMode==='fatalGaze'&&rule.creatureGaze){
      const g=rule.creatureGaze;
      if(!g.once)delete rule.recordSubject;
      rule.recordOptional=true;
      rule.note=(g.roll?'RM contra FA '+g.force+'. ':'Sem RM. ')+(g.random?'1d'+g.die:g.days)+
        ' dia(s) em catatonia.'+(g.rest?' Recuperação por '+g.rest+' dia(s).':'');
    }
    if(rule.senseMode==='plantBond'){
      const service=rule.linkSettings.service;
      rule.animalGroup={...rule.animalGroup,bond:service?'dominio-natural-servico':'dominio-natural-servidao'};
      rule.note=(service?'Serviço. ':'Servidão. ')+'A mesa decide o término antecipado.';
    }
    if(rule.senseMode==='beastBond'){
      const g=rule.animalGroup;
      rule.note=g.permanent?'Vínculo até a morte de um dos participantes.':
        g.wounds==='any'?'A primeira perda de EF rompe a ligação.':
        g.wounds==='half'?'Nova RM quando a EF cai para '+g.threshold+'% ou menos.':'A mesa decide quando romper a ligação.';
    }
    if(rule.senseMode==='love'){
      const mode=rule.loveMode??'first';
      rule.mental={kind:'love',mode,...(mode==='interest'?{ask:'interest'}:{})};
      if(rule.loveMode){rule.minTargets=mode==='pair'?2:1;if(mode==='pair')rule.maxTargets=2}
      rule.note=mode==='pair'?'Marque duas pessoas para o vínculo recíproco.':mode==='interest'?'Indique uma pessoa para cada alvo.':'A mesa identifica a primeira pessoa encontrada.';
    }
    if(rule.linkSettings){
      if(!rule.linkSettings.limited)rule.animalGroup={...rule.animalGroup,cap:undefined};
      if(rule.linkSettings.gold)rule.note=(rule.note??'')+' Custo de referência: '+rule.linkSettings.gold+' M.O.';
    }
    if(['link','shadowLink'].includes(rule.senseMode)&&!rule.rollMagic)rule.dailyResistance=false;
    if(rule.animalDomination?.editable){
      rule.animalDomination={...rule.animalDomination,count:rule.maxTargets??Infinity};
      const a=rule.animalDomination;
      rule.note=[rule.variantLabel,rule.maxTargets?'Até '+rule.maxTargets+' alvo(s).':'Sem limite de alvos.',
        a.steps?'Lidar com Animais fica '+a.steps+' grau(s) mais fácil.':'',
        a.breakOnAttack?(a.together?'Um ataque libera o grupo.':'Um ataque libera o alvo atingido.'):''].filter(Boolean).join(' ');
    }
    if(rule.commandLink){
      const link=rule.commandLink;
      if(rule.useTimer)delete rule.condition;
      if(rule.necrocontrol){
        rule.necrocontrol={...rule.necrocontrol,...link,editable:true,test:rule.rollMagic};
        rule.resolution='none';
      }
      rule.note=[link.copper?'Materiais de referência em cobre: '+link.copper+'.':'',link.note].filter(Boolean).join(' ');
    }
    if(rule.karmaInterference?.editable){
      const k=rule.karmaInterference;
      rule.note=k.kind==='shackle'?'Custo adicional de '+k.extra+' Karma.'+(k.tether?' Vínculo de '+k.radius+' m.':''):
        'Custo adicional de '+k.perLevel+' Karma por nível.'+(k.steals?' Recupera 1 a cada '+k.every+' pontos gastos.':'')+(k.check?' Teste por rodada de evocação.':'');
    }
    if(rule.mission){
      const m=rule.mission;
      rule.resourceMode='bonuses';
      rule.bonuses=[['EH',m.eh],['COMBAT',m.column],['RFIS',m.rf],['RMAG',m.rm]].map(([attribute,value])=>({attribute,value}));
      rule.braveryWard=m.fear?100:0;
      rule.note=m.note;
    }
    if(rule.rage){
      const r=rule.rage;
      rule.bloodFury={...r,level,minimumEF:-r.limit,bonus:r.column,knockdown:r.knock?{other:r.other,blunt:r.blunt}:null};
      rule.note='Custo de '+r.cost+' EF. Ataque '+r.column+', dano '+r.damage+'. '+r.note;
    }
    if(rule.furor&&rule.senseMode==='linkedRage'){
      rule.furor={...rule.furor,inheritTime:rule.inheritTime};
      rule.note='Combina com Fúria de Sangue '+rule.furor.furyLevel+'. Usa o Karma e o custo de EF da Fúria escolhida.';
    }
    if(rule.furyTouch)rule.note=rule.furyTouch.note;
    if(rule.senseMode==='oath')rule.note='A mesa conduz o juramento e a reação do alvo ao término.';
    if(rule.senseMode==='nightmare'){
      rule.nightmares=rule.denyEH||rule.denyKarma;
      rule.note=rule.nightmares?'Recuperação bloqueada durante o sono: '+[rule.denyEH?'EH':'',rule.denyKarma?'Karma':''].filter(Boolean).join(' e ')+'.':'Pesadelos sem perda de recuperação.';
    }
    if(rule.blindness){
      const b=rule.blindness;
      if(b.blind)rule.conditionStatus='blind';else delete rule.conditionStatus;
      rule.note=b.kind==='object'?'Bônus do objeto vinculado contra o alvo: +'+b.bonus+' colunas.':
        'Penalidade de '+b.penalty+' coluna(s) de ataque'+(b.kind==='person'?' contra a pessoa indicada':'')+(b.training?', reduzida por Luta às Cegas':'')+'.';
    }
    if(rule.silenceArea){
      const a=rule.silenceArea;
      a.roll=rule.rollMagic===true;
      if(!a.silent)a.instantOnly=false;
      rule.note='Raio de '+a.radius+' m.'+(a.instantOnly?' Somente evocações instantâneas.':'');
    }
  }
  if(rule.serenityControl){
    if(rule.serenity.mode==='ward'){
      rule.targetFilter=rule.alliesOnly?'allies':'all';
      rule.serenity.senses=['hearing','vision','smell','touch','taste'].filter(k=>rule.serenity[k]);
    }else if(rule.serenity.firstOnly)rule.condition='Até o primeiro ataque';
    else delete rule.condition;
  }
  if(rule.illusionPrison){
    if(rule.useTimer)delete rule.condition;
    if(!rule.limitRange)delete rule.range;
    if(rule.resolution!=='rm')rule.resistanceBonus=0;
  }
  if(rule.peaceZone&&rule.peaceArea?.ritual){
    rule.amountMax=rule.peaceArea.radius;
    rule.amountLabel='Raio em metros (até '+rule.amountMax+' m, '+rule.peaceArea.price+' MO por metro)';
  }
  if(rule.behaviorControl){
    if(rule.limitRange===false)delete rule.range;
    if(rule.range!==1)rule.touchFromEdge=false;
    if(rule.unlimitedTargets)delete rule.maxTargets;
    if(rule.confidence){
      const {skill,degrees}=rule.confidence;
      rule.extraNote=skill+': '+(degrees>0?'+':'')+degrees+' grau(s) para a pessoa citada contra os ouvintes. '+(rule.extraNote??'');
    }
    if(rule.resolution!=='rm')rule.repeatRM=false;
  }
  if(rule.emotionalAura){
    rule.extraNote='Raio de '+rule.distance+' m. Materiais do ritual: '+rule.emotionalAura.price+' MO (acerto em mesa).'+
      (rule.emotionalAura.test?' RM contra FA '+rule.emotionalAura.force+' a cada rodada até a primeira falha ou saída da área.':'');
  }
  if(rule.spiritRules&&rule.mindControl){
    rule.spiritRules={edited:true,breakOnAttack:rule.breakOnAttack!==false};
    if(rule.spiritMagnitude!=null)rule.spiritShift=Math.sign(rule.spiritShift)*rule.spiritMagnitude;
  }
  if(rule.mindContact){
    if(rule.useTimer)delete rule.condition;
    if(rule.memoryLink&&rule.range!==1)rule.touchFromEdge=false;
  }
  if((rule.tormentControl||rule.mindContact||rule.musicCommand||rule.mindOptions||rule.sleepControl||rule.socialControl)&&rule.limitRange===false)delete rule.range;
  if(rule.socialControl){
    if(rule.useTimer)delete rule.condition;
    if(rule.rollSkill){
      rule.resourceMode='bonuses';
      rule.bonuses=[{attribute:'SKILL_NAME',name:rule.rollSkill.trim(),value:rule.socialModifier}];
    }
  }
  if(rule.dustControl){
    if(rule.dustMode==='targets'){
      rule.shape=rule.targetMode='targets';
      rule.requireTargets=true;
      rule.powerAnchor=false;
      delete rule.distance;
      if(!rule.limitRange)delete rule.range;
    }else{
      delete rule.range;
      delete rule.maxTargets;
    }
    if(rule.powerLimit==='none')delete rule.powerLimit;
    if(rule.useFixedForce===false)delete rule.fixedForce;
    if(rule.dustParalysis===false)delete rule.conditionStatus;
  }
  if(rule.sleepControl&&rule.song){
    rule.duration=rule.amountMin;
    rule.amountLabel='Rodadas de canção ('+rule.amountMin+' a '+rule.amountMax+')';
    if(rule.unlimitedTargets)delete rule.maxTargets;
  }
  if(rule.musicCommand){
    if(rule.limitStages===false)delete rule.stageBudget;
    if(rule.askResistance===false)rule.resolution='none';
    if(rule.spiritSteps!=null)rule.extraNote='Avance '+rule.spiritSteps+' passo(s) em direção à agressividade.';
  }
  const stoneWeight=selected?.stoneWeight??selected?.objectSpec?.weight;
  const stoneNote=stoneWeight!=null&&spellRuleName(item.name)==='petrificação'
    ?[selected.note,'Peso de referência: '+stoneWeight+' kg.'].filter(Boolean).join(' '):null;
  if(rule.celestialGuard||envoyCategoryFor(rule)!==undefined){
    rule.recordSubject='Divindade dos Enviados';
    rule.recordOptional=true;
    if(rule.summonFx)rule.note='Enviado '+envoyTypes[envoyCategoryFor(rule)]+'. '+(rule.note??'');
  }
  if(rule.regeneration?.restoreInjury)rule.recordSubject||='Lesão, cicatriz ou membro a regenerar';
  if (['Área natural examinada', 'Ambiente fechado assombrado'].includes(rule.recordSubject)) rule.recordOptional = true;
  if(rule.sphereSpeedFactor)rule.damage=rule.sphereSpeedFactor*Math.max(0,Number(item.actor?.type==='NPC'?item.actor.system.v_base:item.actor?.system.vb)||0);
  const known=Number(item.system.nivel);
  const aura=Number(item.actor?.system.atributos?.AUR)||0;
  const extra=Math.max(0,Number(item.system.total?.valorKarma)||0);
  const stage=Math.max(known,Number(item.actor?.system.estagio)||0);
  const skillDifficulty = skillRuleFor(item,level,rule,known+aura+extra) ?? rule.skillDifficulty;
  return {...rule,skillDifficulty,range:elasticTouchRange(item,rule.range),enabled:true,useType:rule.summonFx||rule.preparedSummon||rule.summonBlueprint||rule.summonBlueprints?'summon':rule.resolution==='rm'?'resistance':'effect',
    shape:rule.shape??(rule.targetMode==='self'?'self':'targets'),fa:rule.fixedForce??(rule.innatePower?Math.max(rule.powerLevel??1,known)+aura+extra:Math.min(stage,known+extra)+aura),reviewedLevel:level,
    effectName:rule.healing&&!rule.persistHealingMarker||rule.instant?'':rule.innatePower?(selected?.variantLabel??item.name):item.name+' '+level,effectNote:[stoneNote??(rule.pointSummary||rule.senseMode||rule.mindContact||rule.spiritRules?.edited?rule.note:entry.note),rule.serenityControl?rule.variantLabel:rule.confidence?rule.extraNote:selected?.extraNote??entry.extraNote??(rule.musicCommand||rule.emotionalAura?rule.extraNote:null),spell.note,item.getFlag(MODULE_ID,'creatureSpellTitle')].filter(Boolean).join(' '),effectCondition:rule.condition??null};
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
  if(rule.familiar){
    const spells=String(trigger??'').trim();
    if(name.length>260||spells.length>1800)throw Error('Confira a ficha e a lista de magias do familiar.');
    return {subject:name,trigger:spells};
  }
  if(rule.matrixFx||rule.matterFx||rule.benchFx?.allowRM!=null){
    const value=(rule.matrixFx??rule.benchFx??rule.matterFx).allowRM?String(trigger??'').trim():'';
    if(name.length>100)throw Error('Use até 100 caracteres para o objeto.');
    if(value&&(!/^-?\d{1,3}$/.test(value)||Number(value)<-2))throw Error('Informe RM de −2 a 999 ou deixe em branco.');
    return {subject:name||(rule.benchFx?.kind==='haste'?'Tarefa':'Objeto'),trigger:value};
  }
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
  if(!askKarma&&options.length===1&&reviewedRule(item,options[0]).transport?.kind!=="group"&&!reviewedRule(item,options[0]).illusionAddon&&!reviewedRule(item,options[0]).illusionLimit&&!liveAttackTargets(reviewedRule(item,options[0]))&&!reviewedRule(item,options[0]).amountLabel&&!reviewedRule(item,options[0]).sensoryLimit&&!reviewedRule(item,options[0]).confirm&&!reviewedRule(item,options[0]).manualOnly&&!reviewedRule(item,options[0]).variants&&!reviewedRule(item,options[0]).trueAssimilation&&!reviewedRule(item,options[0]).recordSubject&&!reviewedRule(item,options[0]).justiceWeapon&&!reviewedRule(item,options[0]).bloodCurse&&!canDeclareDarkMagic(item,reviewedRule(item,options[0])))
    return {level:options[0],karmaSpent:selectedKarma};
  const karma=askKarma?await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs'):null;
  const choices=options.map(level=>`<option value="${level}" ${level===options.at(-1)?'selected':''}>Nível ${level}${selectedLevel===undefined?' · '+escape(durationLabel(reviewedRule(item,level))):''}</option>`).join('');
  const retainable=[];
  if(reviewedRule(item,options[0]).holdSpell){
    const native=karma??await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
    for(const candidate of item.actor.items){
      if(candidate.type!=='Magia'||candidate.id===item.id||spellRuleName(candidate.name)==='retenção mágica')continue;
      try{
        const tiers=native.availableSpellEffects(candidate);
        if(tiers.length)retainable.push({id:candidate.id,name:candidate.name,tiers});
      }catch{ /* Uma ficha sem níveis válidos não fornece um efeito para reter. */ }
    }
    retainable.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  }
  const deities=options.some(level=>{
    const r=reviewedRule(item,level);
    return r.celestialGuard||envoyCategoryFor(r)!==undefined;
  })?await envoyDeities():[];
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
    const shapeForm=Boolean(subjectRule&&[rule,...Object.values(rule.variants??{})].some(entry=>entry.body||entry.potion?.effect?.kind==='shape-potion'&&entry.potion.effect.edited));
    const textArea=subjectRule?.recordChars>500;
    const subjectFields=subjectRule?.recordFields?.map(field=>{
      if(field.type==='hold'||field.type==='holdTier'){
        const items=field.type==='hold'?retainable.map(spell=>{
          const tiers=spell.tiers.filter(t=>!rule.holdSpell.cap||t<=rule.holdSpell.cap);
          return tiers.length?'<option value="'+escape(spell.id)+'" data-held-levels="'+escape(tiers.join(','))+'">'+escape(spell.name)+' · '+tiers.join(', ')+'</option>':'';
        }).join(''):'';
        return '<label>'+escape(field.label)+'<select data-record-field="'+field.key+'"><option value="">Escolha</option>'+items+'</select></label>';
      }
      const hidden=field.gmOnly&&!game.user.isGM?' hidden':'';
      const optional=field.optional?' (opcional)':'';
      const control=field.type==='select'
        ? '<select data-record-field="'+escape(field.key)+'"'+(field.required?' required':'')+'><option value="">Escolha</option>'+field.choices.map(value=>'<option value="'+escape(value)+'">'+escape(value)+'</option>').join('')+'</select>'
        : '<input type="text" maxlength="'+(field.maxLength??160)+'" data-record-field="'+escape(field.key)+'">';
      return '<label data-record-field-row="'+escape(field.key)+'"'+hidden+'>'+escape(field.label)+optional+control+(field.help?'<small>'+escape(field.help)+'</small>':'')+'</label>';
    }).join('');
    const deityList='envoys-'+escape(item.id)+'-'+level;
    const subjectSelect=rule.celestialGuard||envoyCategoryFor(rule)!==undefined?
      '<input type="text" maxlength="100" data-record-subject list="'+deityList+'" placeholder="'+escape(sheetDeity(item.actor)?'Usar '+sheetDeity(item.actor)+' da ficha':'Usar Enviado padrão')+'">'+
      '<datalist id="'+deityList+'">'+deities.map(name=>'<option value="'+escape(name)+'"></option>').join('')+'</datalist>':
      subjectRule?.recordChoices?'<select data-record-subject><option value="">Escolha</option>'+
      subjectRule.recordChoices.map(value=>'<option value="'+escape(value)+'">'+escape(value)+'</option>').join('')+'</select>':null;
    const subject=rule.soulRite?.mode==='gem'&&rule.soulRite.edited
      ? '<div data-record-subject-row><label>Alma · nome, ID ou UUID<input type="text" data-record-subject maxlength="100" list="gems-'+escape(item.id)+'-'+level+'"></label>'+
        '<datalist id="gems-'+escape(item.id)+'-'+level+'">'+souls.map(soul=>'<option value="'+escape(soul.value)+'">'+escape(soul.label)+'</option>').join('')+
        '<option value="Renovar">Prolongar a incorporação atual</option></datalist><small>Marque o corpo receptor. Informe uma ficha, escolha uma gema ou escreva Renovar.</small></div>'
      :rule.soulRite?.mode==='gem'
      ? '<div><p>Marque o corpo receptor no mapa. O ritual custa '+(15*level)+' M.P.</p><label>Alma e gema<select data-record-subject><option value="">Escolha</option>'+
        souls.map(soul=>'<option value="'+escape(soul.value)+'">'+escape(soul.label)+'</option>').join('')+
        '<option value="Renovar">Renovar incorporação do corpo marcado</option></select></label>'+
        (souls.length?'':'<p>Nenhuma alma disponível nas gemas do inventário. Use Cárcere de Almas para aprisionar uma alma antes de incorporar.</p>')+'</div>'
      :rule.martyrdom?martyrFields(item.actor,game.user.isGM,rule.martyrdom.fx):rule.pyromancy
      ? '<label>Origem da chama<select data-pyro-origin>'+
        '<option value="existente">Manipular fogo existente</option>'+
        (rule.pyromancy.create?'<option value="criar">Criar fogo</option>':'')+'</select></label>'+
        '<label>Combustível no local<select data-pyro-fuel-choice><option value="">Escolha</option>'+
        '<option value="com combustível">Com combustível</option><option value="sem combustível">Sem combustível</option></select></label>'
      : subjectRule?.celestialTransfer?.edited?'<div data-celestial><label>Doador<select data-donor></select></label><label>Efeito ativo<select data-donation></select></label><input type="hidden" data-record-subject><small></small></div>'
      : subjectRule?subjectFields?'<fieldset class="tagmar-record-fields" data-record-subject-row><legend>'+escape(subjectRule.recordSubject)+'</legend>'+subjectFields+'</fieldset>':'<div data-record-subject-row><label>'+escape(subjectRule.recordSubject)+(rule.recordOptional?' (opcional)':'')+(subjectSelect??(textArea?'<textarea rows="4" maxlength="'+subjectRule.recordChars+'" data-record-subject></textarea>':'<input type="text" maxlength="'+(subjectRule.recordChars??(rule.recordWords?500:100))+'" data-record-subject>'))+'</label>'+(shapeForm?'<label>Selecionar criatura preparada (opcional)<select data-prepared-form><option value="">Escolha uma criatura preparada</option>'+preparedForms.map(entry=>'<option value="'+escape(entry.uuid)+'">'+escape(entry.name)+'</option>').join('')+'</select></label><small>'+(subjectRule.body?.edited||subjectRule.potion?.effect?.edited?'Ou informe o nome, ID ou UUID de uma ficha acessível. A mesa decide a forma.':'Ou informe o nome ou UUID manualmente acima. O nível da magia ainda valida a forma.')+'</small>':'')+'</div>':'';
    const triggerRule=[rule,...Object.values(rule.variants??{})].find(entry=>entry.recordTrigger);
    const trigger=triggerRule?.boostChoices?'<label data-record-trigger-row>Bônus da evocação<select data-record-trigger>'+triggerRule.boostChoices.map(x=>'<option>'+escape(x)+'</option>').join('')+'</select></label>':triggerRule?'<label data-record-trigger-row>'+escape(triggerRule.recordTriggerLabel??'Condição de disparo (até 15 palavras)')+'<input type="text" maxlength="'+(triggerRule.recordTriggerChars??200)+'" data-record-trigger></label>':'';
    const sacrifice=rule.sacrificeLimits?Object.entries(rule.sacrificeLimits).map(([key,max])=>'<label>'+key.toUpperCase()+' a sacrificar<input type="number" min="1" max="'+max+'" step="1" value="1" data-sacrifice-'+key+'></label>').join(''):'';
    const activeEffect=effectOperation?'<label>Encanto ativo<select data-active-enchantment><option value="">Escolha</option>'+
      effectChoices.map(({value,label})=>'<option value="'+escape(value)+'">'+escape(label)+'</option>').join('')+'</select></label>':'';
    const trans=rule.transport;
    const dimension=trans?.kind==="group"?(trans.combineLevels??[5,7]).filter(tier=>nativeDimensionalChoice(item,tier,reviewedTiers)) : [];
    const combined=dimension.length?'<label>Combinar com Transporte Dimensional<select data-transport-combine><option value="">Sem combinação</option>'+dimension.map(tier=>'<option value="'+tier+'">Nível '+tier+' (+'+tier+' Karma)</option>').join('')+'</select></label>':'';
    const illusion=rule.illusionLimit?Object.entries(illusionChoices(item.actor,reviewedTiers,rule.sightFx)).filter(([,data])=>data.levels.length).map(([key,data])=>'<label>'+escape(data.name)+'<select data-illusion-part="'+key+'"><option value="">Sem componente</option>'+data.levels.map(tier=>'<option value="'+tier+'">Nível '+tier+'</option>').join('')+'</select></label>').join(''):'';
    const illusionTarget=rule.illusionAddon?'<label>Ilusão ativa<select data-illusion-target><option value="">Escolha a ilusão</option>'+availableIllusions(item,rule.illusionAddon.mind?"mind":"matter").map(effect=>'<option value="'+escape(effect.id)+'">'+escape(effect.name)+'</option>').join('')+'</select></label>':'';
    const potion=rule.potion?Object.entries(rule.potion.components??{}).map(([label,tiers])=>'<label>'+escape(label)+'<select data-potion-component="'+escape(label)+'"><option value="">Sem efeito</option>'+Object.entries(tiers).map(([tier,data])=>'<option value="'+tier+'">'+escape(data.note)+' · nível '+tier+'</option>').join('')+'</select></label>').join('')+'<output data-potion-cost></output>':'';
    const deathAge=rule.deathRite?'<label>Tempo desde a morte ('+(rule.deathRite.kind==='martyr'?'dias':'segundos')+')<input type="number" min="0" step="1" required data-death-age'+(rule.deathRite.fx?' value="0"':'')+'></label>':'';
    const climate=rule.climateProtection?'<label>Temperatura ambiente (°C)<input type="number" min="-273.15" step="any" placeholder="Se conhecida" data-climate-temperature></label>':'';
    const wound=rule.variants&&Object.values(rule.variants).some(mode=>mode.magmaRegeneration)
      ?'<label>EF perdida no ferimento<input type="number" min="1" max="10000" step="1" data-magma-wound></label>':'';
    const amountRule=rule.amountLabel?rule:Object.values(rule.variants??{}).find(mode=>mode.amountLabel);
    const amount=amountRule?'<label data-amount-row><span>'+escape(amountRule.amountLabel)+'</span><input type="number" min="'+(amountRule.amountMin??1)+'" value="'+((rule.hydraVenom||rule.hydraArmor)?hydraHeadCount(item.actor,amountRule.amountDefault??5):(amountRule.powerCenter?amountRule.amountMax:amountRule.amountMin??''))+'" max="'+(amountRule.amountMax??1000000)+'" step="1" data-spell-amount></label>':'';
    const demon=rule.demonControl?.pair?'<label>Alvo que fica sem RM<select data-demon-exempt><option value="">Escolha</option>'+
      markedActorTokens().map(token=>'<option value="'+escape(token.id)+'">'+escape(token.name)+'</option>').join('')+'</select></label>':'';
    const armor=armorRepairFields(item,rule);
    const assimilated=(rule.demonicPrison?demonicContainerField(item):'')+(rule.trueAssimilation?trueAssimilationFields(item,rule.trueAssimilation):'')+assimilatedFields(rule,item)+spiritFields(rule,item,library)+ancestralFields(rule,item,ancestors);
    const gifts=rule.beastGift?.earlier.length?'<fieldset><legend>Somar efeitos anteriores</legend>'+
      rule.beastGift.earlier.map(g=>'<label><input type="checkbox" data-beast-tier="'+g.level+'"> Nível '+g.level+' · '+escape(g.text)+'</label>').join('')+'</fieldset>':'';
    const providential=providentialFields(rule,item);
    const dreams=rule.dream?.max?dreamRecipientField(item):'';
    const mental=extraTargetFields(rule,markedActorTokens());
    const confirmation=naturalPairConfirmation(item,level,rule.confirm??Object.values(rule.variants??{}).find(mode=>mode.confirm)?.confirm);
    const check=confirmation?'<label data-confirm-label><input type="checkbox" data-tier-confirm> '+escape(confirmation)+'</label>':'';
    const attention=rule.attention?.length?'<section class="tagmar-cast-attention"><h4>O que observar</h4>'+rule.attention.map(step=>'<p><strong>'+escape(step.title)+':</strong> '+escape(step.text)+'</p>').join('')+'</section>':'';
    return `<div data-tier="${level}" ${index===options.length-1?'':'hidden'}><p data-tier-note>${escape(rule.effectNote)}</p>${mode}${gifts}<p data-preparation hidden></p>${check}${attention}<p data-live-attack-targets aria-live="polite" hidden></p>${rule.mysticShield?`<label>Raio do escudo (metros, até ${rule.shieldLimit??level} m)<input data-shield-radius type="number" step="any" min="0" max="${rule.shieldLimit??level}" value="${rule.shieldLimit??level}" required></label>`:''}${rule.telekinesis?.edited||Object.values(rule.variants??{}).some(v=>v.telekinesis?.edited)?'<div data-force-targets>'+telekinesisFields(rule,markedActorTokens(),escape)+'</div>':telekinesisFields(rule,markedActorTokens(),escape)}${split}${beams}${rays}${rootChoiceFields(rule)}${legionFields(rule.legion,markedActorTokens(),escape)}${completion}${variants}${activeEffect}${anchor}${illusion}${rule.illusionLimit?'<small data-illusion-total aria-live="polite"></small>':''}${illusionTarget}${combined}${demon}${necrocontrolFields(rule,markedActorTokens(),escape)}${mental}${dreams}${providential}${assimilated}${subject}${honorRelicField(rule,markedActorTokens())}${bladeEnchantmentField(item,rule,escape)}${weaponEnchantmentField(item,rule,markedActorTokens(),source)}${manaTemplatesField(rule,manaCatalogue)}${canDeclareDarkMagic(item,rule)?'<label><input type="checkbox" data-dark-magic> Esta é uma magia de trevas</label>':''}${ganisWeaponField(item,rule,escape)}${meleeSpellWeaponField(item,rule,escape)}${armor}${deathAge}${climate}${metalFields(item,rule,escape)}${metalShapeFields(rule)}${mimicryFields(rule)}${magmaFields(item,rule,escape)}${sensoryFields(rule.sensoryLimit)}${wound}${amount}${potion}${trigger}${sacrifice}</div>`;
  }).join('');
  const selectName=spellDefinition(item)===reviewedSpells.get('Amizade')?'friendshipLevel':'reviewedLevel';
  const animated=!!item.getFlag(MODULE_ID,'animatedSpell');
  const lenders=askKarma?mutualLenders(item.actor,source,1):[];
  const mutualField=lenders.length?'<label data-mutual-row hidden>Mutualidade<select data-mutual><option value="">Pagamento próprio</option>'+
    lenders.map(p=>'<option value="'+escape(p.id)+'">Karma de '+escape(p.name)+'</option>').join('')+'</select></label>':'';
  const karmaFields=askKarma?'<div class="form-group"><label for="tagmar-fx-karma-spent">'+(animated?'Mana da área · sem gastar Karma':'Karma a gastar')+'</label><div class="form-fields"><input id="tagmar-fx-karma-spent" name="karmaSpent" type="number" step="1" required><output data-cast-fa aria-live="polite"></output></div></div>':'';
  let targetListener,weaponMoveListener;
  return foundry.applications.api.DialogV2.wait({
    modal:false,
    close:()=>{ if (targetListener != null) Hooks.off('targetToken', targetListener); if(weaponMoveListener!=null)Hooks.off('updateToken',weaponMoveListener); },
    window:{title:'Efeito de '+item.name},
    content:(innate&&!canChooseFreeSpellTier(item)?'<label hidden><select name="':'<label>Nível do efeito<select name="')+selectName+'">'+choices+'</select></label>'+karmaFields+mutualField+explanations,
    buttons:[
      {action:'cast',label:innate?'Usar poder':'Evocar',default:true,callback:async(_event,button)=>{
        const level=Number(button.form.elements[selectName].value);

        const row=button.form.querySelector('[data-tier="'+level+'"]');
        const variant=row.querySelector('[data-cast-variant]')?.value||undefined;
        const rule=reviewedRule(item,level,variant);
        const karmaSpent=innate||rule.freeActivation?undefined:effectOperation==="break"?level:askKarma?button.form.elements.karmaSpent.valueAsNumber:selectedKarma;
        const manual=rule.manualOnly||row.querySelector('[data-manual-object]')?.checked||false;
        const mutualId=button.form.querySelector('[data-mutual]')?.value||undefined;
        const paymentMode=mutualId?'karma':button.form.querySelector('[data-spell-payment]')?.value;
        if(paymentMode&&!mutualId)await karma.rememberPayment(item.actor,paymentMode);
        if(mutualId)mutualKarmaCost(karma,item,level,karmaSpent,rule,source,mutualId);
        else if(karma&&!rule.freeActivation)(manual?karma.spellCastCost(item,level,karmaSpent):fxKarmaCost(karma,item,level,karmaSpent,!!rule.sphere));
        const deathAge=row.querySelector('[data-death-age]')?.valueAsNumber;
        if(rule.deathRite&&(!Number.isSafeInteger(deathAge)||deathAge<0))throw Error('Informe o tempo desde a morte.');
        const climate=row.querySelector('[data-climate-temperature]');
        const temperature=climate?.value?checkClimateTemperature(climate.valueAsNumber):undefined;
        const amount=row.querySelector(rule.mysticShield?'[data-shield-radius]':rule.magmaRegeneration?'[data-magma-wound]':'[data-spell-amount]')?.valueAsNumber;
        if(rule.mysticShield&&!(amount>0&&amount<=(rule.shieldLimit??level)))throw Error('Escolha um raio maior que zero, até '+(rule.shieldLimit??level)+' m.');
        if(rule.amountLabel&&(!Number.isSafeInteger(amount)||amount<(rule.amountMin??1)||amount>(rule.amountMax??1000000)))throw Error('Confira a quantidade informada.');
        if(!manual&&rule.demonicPrison&&rule.confirm&&!row.querySelector('[data-tier-confirm]')?.checked)
          throw Error('Confirme as condições da magia antes de evocar.');
        const potionComponents=rule.potion?potionSelection(row):undefined;
        if(rule.potion)potionBatch(rule.potion,level,amount,potionComponents);
        const extraProjectile=row.querySelector('[data-extra-projectile]')?.value;
        const completion=row.querySelector('[data-healing-completion]')?.value;
        const sacrifice=rule.sacrificeLimits?{ef:row.querySelector('[data-sacrifice-ef]').valueAsNumber,eh:row.querySelector('[data-sacrifice-eh]').valueAsNumber}:undefined;
        if(rule.variants&&!variant)throw Error('Escolha a modalidade.');
        if(rule.lycanthropy&&!rule.lycanthropy.edited&&!row.querySelector('[data-record-field="stress"]')?.value)throw Error('Escolha o estado inicial da Licantropia Lupina.');
        const subject=rule.holdSpell?JSON.stringify(['object','spell','tier'].map(key=>row.querySelector('[data-record-field="'+key+'"]').value.trim())):rule.martyrdom ? [row.querySelector('[data-record-subject]').value,...(game.user.isGM?[row.querySelector('[data-martyr-allies]').value,row.querySelector('[data-martyr-enemies]').value]:[])].join('|').replace(/\|+$/,'') :rule.pyromancy
          ? [row.querySelector('[data-pyro-origin]').value,row.querySelector('[data-pyro-fuel-choice]').value].join(' | ')
          :rule.lycanthropy?['stress','situation','affection'].map(key=>row.querySelector('[data-record-field="'+key+'"]')?.value.trim()??'').join('|').replace(/\|+$/,'')
          : row.querySelector('[data-prepared-form]')?.value||row.querySelector('[data-record-subject]')?.value;
        const record=reviewedRecord(rule,subject,row.querySelector('[data-record-trigger]')?.value);
        const fairyRays=rule.fairyRays?readFairyRays(row):undefined;
        if(fairyRays)groupFairyRays(rule.fairyRays,fairyRays,new Map(markedActorTokens().map(token=>[token.id,token.actor?.uuid])),rule.raySettings?.rayLimit);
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
        return {level,karmaSpent,paymentMode,mutualId,manual,sensory,magmaWeapon,metalTargets:readMetalTargets(row),copyChoices:[...row.querySelectorAll('[data-mimicry] option:checked')].map(option=>option.value),metalShapeWeapon:rule.metalShape?.kind==='carried'?row.querySelector('[data-metal-shape-weapon]')?.value:undefined,telekinesisTargets:rule.telekinesis?telekinesisChoices(row):undefined,amount,deathAge,temperature,potionComponents,fairyRays,legionInitial,necroCreated,rootChoices,honorWeapon,enchantedBlade,weaponEnchantments,manaTemplates,darkMagic,ganisWeapon,meleeWeapon,armorRepair:rule.restoreArmor?readArmorRepairFields(row):undefined,
          demonicContainer:row.querySelector('[data-demonic-container]')?.value,preparedContainer:rule.demonicPrison?row.querySelector('[data-tier-confirm]')?.checked:undefined,trueCopy:rule.trueAssimilation?readTrueAssimilation(row):undefined,assimilated:rule.ancestralTraining?readAncestralFields(row):rule.spiritTraining?readSpiritFields(row):rule.assimilated?readAssimilatedFields(row):undefined,providential:rule.providential?readProvidentialFields(row):undefined,dreamRecipients:rule.dream?.max?[...row.querySelector("[data-dream-recipients]").selectedOptions].map(option=>option.value):undefined,mentalTargets:rule.mental?.ask?readExtraTargets(row):undefined,demonExempt:row.querySelector("[data-demon-exempt]")?.value||undefined,
          beastTiers:rule.beastGift?[...row.querySelectorAll('[data-beast-tier]:checked')].map(el=>Number(el.dataset.beastTier)):undefined,
          dimTier:Number(row.querySelector("[data-transport-combine]")?.value)||undefined,illusionTarget:row.querySelector("[data-illusion-target]")?.value,
          illusionParts:rule.illusionLimit?Object.fromEntries([...row.querySelectorAll("[data-illusion-part]")].filter(input=>input.value).map(input=>[input.dataset.illusionPart,Number(input.value)])):undefined,powerAnchorId:row.querySelector("[data-power-anchor]")?.value,activeEnchantment:row.querySelector("[data-active-enchantment]")?.value,extraProjectile,variant,record,sacrifice,healingCompletion:completion?Number(completion):undefined,beamTargets:[...row.querySelectorAll('[data-beam-target]')].map(input=>input.value)};
      }},
      {action:'cancel',label:'Cancelar',callback:()=>null}
    ],
    render:(_event,dialog)=>{
      const root=dialog.element,select=root.querySelector('select');
      const cast=root.querySelector('[data-action="cast"]');
      const input=root.querySelector('[name="karmaSpent"]'),output=root.querySelector('[data-cast-fa]');
      !animated && karma?.castPaymentControl && input && karma.castPaymentControl(item,input,input.closest('.form-group'));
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
          const limits=manual&&!animated?karma.spellKarmaLimits(item):fxKarmaLimits(karma,item,!!reviewedRule(item,level).sphere);
          const partner=root.querySelector('[data-mutual]');
          if(partner){
            const validLinks=!manual&&mutualEligible(item,active)?mutualLenders(item.actor,source,level):[];
            for(const o of partner.options)if(o.value)o.disabled=!validLinks.some(p=>p.id===o.value);
            partner.closest('label').hidden=!validLinks.length;
            const chosen=validLinks.find(p=>p.id===partner.value);
            if(!chosen)partner.value='';
            const payment=root.querySelector('[data-spell-payment]')?.closest('label');
            if(payment&&!payment.contains(input))payment.hidden=!!chosen;
            const preview=root.querySelector('[data-payment-preview]');
            if(preview)preview.hidden=!!chosen;
            if(chosen){
              limits.available=chosen.available;
              limits.max=Math.min(limits.available,Number(item.system.nivel),item.actor.type==='NPC'?Infinity:limits.stage);
            }
          }
          input.min=String(level);input.max=String(limits.max);
          input.title=`Limite: ${limits.max} · Estágio: ${limits.stage} · Karma disponível: ${limits.available}`;
          input.readOnly=animated||reviewedRule(item,level).hunterFixedKarma===true;
          if(reset||input.readOnly)input.value=String(level);
          const spent=input.valueAsNumber;
          valid=input.disabled||Number.isInteger(spent)&&spent>=level&&spent<=limits.max;
          input.setAttribute('aria-invalid',String(!valid));
          const centerDebit=previewCenterDebit(root,item,spent,!input.disabled&&!manual&&!active.manualOnly&&!animated&&active.terrainZone?.kind!=='inviolable');
          if(active.terrainZone?.kind==='inviolable'){
            const radius=row.querySelector('[data-spell-amount]')?.valueAsNumber;
            const zone=active.terrainZone,start=zone.initial??5;
            const rounds=Math.ceil((radius-start)/(zone.step??10));
            const total=spent+rounds*(zone.cost??level);
            valid&&=Number.isSafeInteger(radius)&&radius>=start&&radius<=zone.maxRadius&&total<=limits.available;
            output.textContent=valid?'Karma total '+total+' · expansão em '+rounds+' rodada(s)':'Confira o raio e o Karma total.';
            input.setAttribute('aria-invalid',String(!valid));
          }else output.textContent=!valid?'Karma inválido':active.annihilation==='wave'?'Dano em área':active.annihilation?'Coluna do ataque físico':active.spiritDrain?'Limite da coluna: '+(Number(item.system.nivel)+Number(item.actor.system.atributos?.AUR??0)):'FA '+Math.max(1,(manual?karma.spellAttackForce(item,spent):modulatedFA(item,karma.spellAttackForce(item,spent)))+(active.resistanceBonus??0)+manaDomeAdjustment(source))+(centerDebit||(!manual&&fieldModifiers(item).cost?' · débito '+modulatedPayment(item,spent):''));
        }
        const completion=row.querySelector('[data-healing-completion]');
        const radius=row.querySelector('[data-shield-radius]');
        if(radius)valid&&=radius.valueAsNumber>0&&radius.valueAsNumber<=Number(radius.max);
        const variant=row.querySelector('[data-cast-variant]');
        const trigger=row.querySelector('[data-record-trigger-row]');
        const held=row.querySelector('[data-record-field="spell"]');
        if(held&&row.querySelector('[data-held-levels]')){
          const tier=row.querySelector('[data-record-field="tier"]');
          if(tier&&held.dataset.previous!==held.value){
            held.dataset.previous=held.value;
            const levels=(held.selectedOptions[0]?.dataset.heldLevels||'').split(',').filter(Boolean);
            tier.replaceChildren(...levels.map(n=>new Option('Nível '+n,n)));
          }
        }
        const subject=row.querySelector('[data-record-subject-row]');
        if(subject){
          const selected=reviewedRule(item,Number(select.value),variant?.value||undefined);
          subject.hidden=!selected.recordSubject;
          const form=selected.potion?.effect;
          if(form?.kind==='shape-potion'&&form.edited){
            const input=subject.querySelector('[data-record-subject]');
            if(input)input.placeholder=form.modelRef?'Padrão: '+form.modelRef:'Informe uma ficha ou selecione abaixo';
          }
        }
        if(trigger)trigger.hidden=!reviewedRule(item,Number(select.value),variant?.value||undefined).recordTrigger;
        const potionCost=row.querySelector("[data-potion-cost]");
        if(potionCost){
          const level=Number(select.value),recipe=reviewedRule(item,level,row.querySelector('[data-cast-variant]')?.value||undefined).potion;
          try{const batch=potionBatch(recipe,level,row.querySelector("[data-spell-amount]").valueAsNumber,potionSelection(row));potionCost.textContent="Componentes: "+batch.cost+" "+batch.currency;}
          catch(error){valid=false;potionCost.textContent=error.message;}
        }
        const mode=reviewedRule(item,Number(select.value),variant?.value||undefined);
        const forceFields=row.querySelector('[data-force-targets]');
        if(variant&&forceFields&&forceFields.dataset.variant!==variant.value){
          forceFields.dataset.variant=variant.value;
          forceFields.innerHTML=telekinesisFields(mode,markedActorTokens(),foundry.utils.escapeHTML);
        }
        if(row.querySelector('[data-celestial]'))valid=celestialSelection(row,mode.celestialTransfer,source,markedActorTokens())&&valid;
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
        if(mode.lycanthropy&&!mode.lycanthropy.edited)valid&&=Boolean(row.querySelector('[data-record-field="stress"]')?.value);
        if(mode.martyrdom||mode.soulRite?.mode==='gem')valid&&=Boolean(row.querySelector('[data-record-subject]').value);
        if((mode.preparedSummon||mode.regeneration?.restoreInjury)&&mode.recordSubject&&!mode.recordOptional)valid&&=Boolean(row.querySelector('[data-record-subject]')?.value.trim());
        if(mode.pyromancy)valid&&=Boolean(row.querySelector('[data-pyro-fuel-choice]').value);
        const amountRow=row.querySelector('[data-amount-row]');
        if(amountRow){
          amountRow.hidden=!mode.amountLabel;
          if(mode.amountLabel){
            amountRow.querySelector('span').textContent=mode.amountLabel;
            const input=amountRow.querySelector('input');
            input.min=String(mode.amountMin??1);
            input.max=String(mode.amountMax??1000000);
            if(mode.rope&&!input.validity.valid)input.value=input.min;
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
        const status=row.querySelector('[data-illusion-total]');
        if(status){
          const selected=Object.fromEntries(illusionParts.filter(x=>x.value).map(x=>[x.dataset.illusionPart,+x.value]));
          const sum=Object.values(selected).reduce((a,b)=>a+b,0);
          status.textContent='Soma dos níveis: '+sum+(mode.sightFx?.checkSum===false?'':' / '+mode.illusionLimit);
          try{illusionComponents(item.actor,mode.illusionLimit,selected,reviewedTiers,reviewedRule,mode.sightFx)}
          catch(error){valid=false;status.textContent+=' · '+error.message}
        }
        const rayError=row.querySelector('[data-ray-error]');
        if(rayError){
          const rays=readFairyRays(row);
          rayError.textContent='';
          if(rays.some(ray=>!ray.target||!ray.color))valid=false;
          else try{groupFairyRays(mode.fairyRays,rays,new Map(markedActorTokens().map(token=>[token.id,token.actor?.uuid])),mode.raySettings?.rayLimit);}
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
        if(mode.holdSpell)valid&&=['object','spell','tier'].every(k=>row.querySelector('[data-record-field="'+k+'"]').value.trim());
        if(mode.honorBond)valid&&=Boolean(row.querySelector('[data-honor-relic]')?.value);
        if(mode.telekinesis?.edited){
          const count=row.querySelectorAll('[data-telekinesis-target]').length;
          valid&&=count>0&&(mode.unlimitedTargets||count<=mode.maxTargets);
          if(!count||!mode.unlimitedTargets&&count>mode.maxTargets)row.querySelector('[data-tier-note]').textContent=mode.unlimitedTargets?'Marque um ou mais alvos na cena.':'Marque de 1 a '+mode.maxTargets+' alvo(s) na cena.';
        }
        if(mode.telekinesis&&mode.telekinesis.limit!==false)valid&&=[...row.querySelectorAll("[data-telekinesis-weight]")].every(field=>field.valueAsNumber>0);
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
        for(const box of root.querySelectorAll('[data-force-targets]')){
          const prev=telekinesisChoices(box);
          const tier=box.closest('[data-tier]'),rule=reviewedRule(item,Number(tier.dataset.tier),tier.querySelector('[data-cast-variant]')?.value||undefined);
          box.innerHTML=telekinesisFields(rule,markedActorTokens(),foundry.utils.escapeHTML);
          for(const field of box.querySelectorAll('[data-telekinesis-target]')){
            const saved=prev.find(x=>x.id===field.dataset.telekinesisTarget);
            if(!saved)continue;
            const weight=field.querySelector('[data-telekinesis-weight]'),aura=field.querySelector('[data-telekinesis-no-aura]');
            if(weight)weight.value=Number.isFinite(saved.weight)?saved.weight:'';
            if(aura)aura.checked=saved.noAura;
          }
        }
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
      if (source && (justice||root.querySelector('[data-celestial],[data-force-targets]')||options.some(level => {const rule=reviewedRule(item,level);return liveAttackTargets(rule)||rule.soulRite?.mode==='gem';}))) {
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
  if(rule.range==null||powerTouch(scene,source,target))return;
  const scale=scene.grid.size/scene.grid.distance;
  if(!Number.isFinite(scale)||scale<=0||!source.center||!target.center)throw Error('Confira a escala da cena para usar a magia.');
  let dx=Math.abs(source.center.x-target.center.x),dy=Math.abs(source.center.y-target.center.y);
  const touch=rule.touchFromEdge===true;
  if(rule.range===1||rule.range===1.5){
    if(edgeDistance(scene,source.document,target.document)>rule.range+0.00001)
      throw Error('Deixe até '+rule.range.toLocaleString('pt-BR')+' m entre as bordas dos tokens.');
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
    .filter(row=>rule.range==null||row.distance<=rule.range*scale+0.001);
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
      const minimum=rule.donorRange??20;
      if(Math.hypot(target.center.x-source.center.x,target.center.y-source.center.y)<minimum*scale-0.001)
        throw Error("Os doadores precisam estar a pelo menos "+minimum+" metros do evocador.");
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
    const selected=targets.filter(token=>rule.includeCaster||rule.livingOnly||token?.id!==source.id);
    if(!selected.length && !rule.gust?.selectInRay)throw Error('Marque alvos elegíveis antes de apontar a área.');
    for(const token of selected)validateReviewedTarget(rule.areaRangeOnly?{...rule,range:null}:rule,source,token,scene);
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
  const selected=targets.filter(token=>rule.allowMarkedCaster||token?.id!==source.id);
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
