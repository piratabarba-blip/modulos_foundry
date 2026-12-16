import {fxEnabled} from './fx-enabled.mjs';
import {damageTypes} from './elemental-protection.mjs';
import {bonusEntries,bonusTotal,hasBonuses} from './bonus-rules.mjs';
import {fireballRule} from './fireball-rule.mjs';
import {infernalCharge} from './esfera-infernal.mjs';
import {reviewedRule} from './reviewed-spells.mjs';
// Configuração por magia: não tenta interpretar regras a partir da descrição.
export const SPELL_UNITS = {seconds:1, minutes:60, hours:3600, days:86400, weeks:604800, rounds:15};
const number = (v,d,min,max) => Number.isFinite(Number(v)) ? Math.max(min,Math.min(max,Number(v))) : d;
export const adjustmentFor=(c,kind)=>number((number(c[`${kind}Modifier`]??-number(c[`${kind}Penalty`]??0,0,0,100),0,-100,100)||0)+bonusTotal(c,kind==='combat'?'COMBAT':'SKILL'),0,-100,100)||0;
export const hasAdjustments=c=>Boolean(adjustmentFor(c,'combat')||adjustmentFor(c,'skill'));
export const MAX_SUMMONS=20;
export function summonEntries(config) {
  const entries=Array.isArray(config.summons)?config.summons:
    config.formUuid?[{formUuid:config.formUuid,formName:config.formName,quantity:1}]:[];
  return entries.map(e=>({formUuid:typeof e?.formUuid==='string'?e.formUuid.trim().slice(0,512):'',
    blueprint:typeof e?.blueprint==='string'?e.blueprint:undefined,formName:typeof e?.formName==='string'?e.formName.slice(0,200):'',quantity:Number(e?.quantity??1)}));
}
export function expandedSummons(config) {
  const entries=summonEntries(config),total=entries.reduce((n,e)=>n+e.quantity,0);
  const limit=config.riteFx?.kind==='dead'?Math.min(100,config.riteFx.count):MAX_SUMMONS;
  if(!entries.length||entries.some(e=>!e.formUuid||!Number.isInteger(e.quantity)||e.quantity<1)||!Number.isFinite(total)||total>limit)
    throw Error(`Escolha as criaturas e quantidades inteiras, de 1 a ${limit} criaturas por uso.`);
  return entries.flatMap(e=>Array.from({length:e.quantity},()=>({...e,quantity:1})));
}
// Ao abrir itens antigos, preserva o prazo que já governava o efeito.
// Depois de salvar, cast.duration/unit são a única fonte do prazo de jogo.
export function sharedDuration(item) {
  const c=item.getFlag('tagmar-token-fx','cast')??{};
  const a=item.getFlag('tagmar-token-fx','jb2aFx')??{};
  const valid=(value,unit)=>Number.isFinite(Number(value))&&Number(value)>0&&Object.hasOwn(SPELL_UNITS,unit);
  const castValid=valid(c.duration,c.unit);
  const timedCast=c.enabled===true&&(c.useType==='summon'||(c.shape!=='point'&&Boolean(c.effectName||c.repeatRM||c.transform||c.invisible||hasAdjustments(c)||hasBonuses(c))));
  if(castValid&&(c.durationShared===true||timedCast))return {duration:Number(c.duration),unit:c.unit};
  if(a.timeMode==='calendar'&&valid(a.gameDuration,a.gameUnit))return {duration:Number(a.gameDuration),unit:a.gameUnit};
  return castValid?{duration:Number(c.duration),unit:c.unit}:null;
}
export function castConfiguration(item,effectLevel,variant,offeringBonus=0) {
  const rule=fireballRule(item,effectLevel)??reviewedRule(item,effectLevel,variant,offeringBonus);
  const saved=item.getFlag('tagmar-token-fx','cast')??{};
  const s=rule&&!rule.unlearned?rule:saved;
  const quota=item.getFlag('tagmar-token-fx','creatureSpellQuota');
  const armorPoints=Math.min(1000000,Math.max(0,Math.trunc(Number(s.armorPoints)||0)));
  const armorFilter=Object.hasOwn(damageTypes,s.armorFilter)?s.armorFilter:'all';
  const duration=rule&&!rule.unlearned?rule:sharedDuration(item);
  const blueprints=rule?.summonBlueprints??(s.summonBlueprint?[s.summonBlueprint]:null);
  const summons=blueprints?blueprints.map(blueprint=>({
    formUuid:"Compendium."+game.system.id+".criaturas-t3er.Actor."+blueprint,quantity:1,blueprint
  })):rule?.summonFx?summonEntries(rule):summonEntries(s).map(({blueprint,...entry})=>entry);
  return {useType:['summon','point','self','targets','melee','ranged','direct','resistance','effect','technique','area','custom','transformation'].includes(s.useType)?s.useType:'',
    preparedSummon:s.useType==='summon'&&s.preparedSummon===true,preparedCount:Math.trunc(number(s.preparedCount??1,1,1,MAX_SUMMONS)),
    summon:s.useType==='summon',envoyCategory:rule?.apelo?({1:0,3:1,4:0,5:2,6:1,7:3,9:2})[rule.reviewedLevel]:undefined,ganisAid:rule?.ganisAid===true,summonBlueprint:s.summonBlueprint,summonRange:s.summonRange,
    summonedBeast:s.summonedBeast,chronogenesis:s.chronogenesis,summonLong:s.summonLong===true,lastingCreation:s.lastingCreation===true,restoreConstruct:s.restoreConstruct,
    summonIndependent:s.summonIndependent===true,summonHostile:rule?.summonHostile===true,summonEndsOnDeath:s.summonEndsOnDeath===true,permanentSummon:s.permanentSummon===true,
    summons,editedSummon:!!rule?.summonFx||rule?.ganisFixed===false,leashMeters:rule?.summonFx?.leashed?rule.summonFx.leash:undefined,
    releaseLeash:rule?.releaseLeash,areaRangeOnly:rule?.areaRangeOnly,summonDelay:Math.trunc(number(s.summonDelay??0,0,0,10000)),
    hostileRoar:rule?.hostileRoar,roarFrenzy:rule?.roarFrenzy,roarSuppression:rule?.roarSuppression,waterCreature:rule?.waterCreature,hydrotolerance:rule?.hydrotolerance,elasticTouch:rule?.elasticTouch,animalArmor:rule?.animalArmor,wildMovement:rule?.wildMovement,leadAttack:rule?.leadAttack,physicalRounds:rule?.physicalRounds,alentoCost:rule?.alentoCost,endWhenAsleep:rule?.endWhenAsleep,useActionLabel:rule?.useActionLabel,blessing:rule?.blessing,casterEHSacrifice:rule?.casterEHSacrifice,targetEFSacrifice:rule?.targetEFSacrifice,spellWard:rule?.spellWard,bravery:rule?.bravery,braveryWard:rule?.braveryWard,telekinesis:rule?.telekinesis,demonManual:rule?.demonManual,magmaRegeneration:rule?.magmaRegeneration,magmaExplosion:rule?.magmaExplosion,mudRegeneration:rule?.mudRegeneration,deathRite:rule?.deathRite,spiritDrain:rule?.spiritDrain,climateProtection:rule?.climateProtection,annihilation:rule?.annihilation,stygianDrain:rule?.stygianDrain,ganisWeapon:rule?.ganisWeapon,uncreationLimit:rule?.uncreationLimit,undoFx:rule?.undoFx,reviveFx:rule?.reviveFx,bladeEnchantment:rule?.bladeEnchantment,armament:rule?.armament,assembly:rule?.assembly,honorOath:rule?.honorOath,honorBond:rule?.honorBond,battleBlessing:rule?.battleBlessing,challenge:rule?.challenge,challengeColumn:rule?.challengeColumn,
    challengeRefill:rule?.challengeRefill,challengeCritical:rule?.challengeCritical,durationFromAmount:rule?.durationFromAmount===true,recordingSeconds:rule?.recordingSeconds,flyingServant:rule?.flyingServant,vbOverride:rule?.vbOverride,mysticRoots:rule?.mysticRoots,necrocontrol:rule?.necrocontrol,commandLink:rule?.commandLink,extendRitual:rule?.extendRitual===true,legion:rule?.legion,fairyRays:rule?.fairyRays,raySettings:rule?.raySettings,gust:rule?.gust,afterHit:s.afterHit,affliction:s.affliction,moraleBonus:s.moraleBonus,columnFromKnown:s.columnFromKnown===true,
    transport:s.transport,
    illusionPrison:rule?.illusionPrison,peaceArea:rule?.peaceArea,dunePeace:rule?.dunePeace,duneStorm:rule?.duneStorm,sandFx:rule?.sandFx,pacification:rule?.pacification,banishment:rule?.banishment,demonControl:rule?.demonControl,
    illusion:s.illusion,illusionAddon:s.illusionAddon,illusionLimit:s.illusionLimit,
    ...(rule?.stealthSpeed?{stealthSpeed:rule.stealthSpeed,opposedSkill:rule.opposedSkill}:{}),
    hunterMode:s.hunterMode,hunterProfile:s.hunterProfile,rush:s.rush,posture:s.posture,immaterialForm:s.immaterialForm,phaseOut:s.phaseOut,maxWeight:s.maxWeight,attackAugment:s.attackAugment,frighteningGaze:s.frighteningGaze,
    requiresWound:s.requiresWound===true,livingOnly:s.livingOnly===true,
    damageDegree:s.damageDegree,karmaDamage:s.karmaDamage===true,sharedResistance:s.sharedResistance===true,
    sacrificeLimits:s.sacrificeLimits,karmaPerTarget:s.karmaPerTarget===true,unlimitedTargets:s.unlimitedTargets===true,
    heroicPercent:s.heroicPercent,strictTemporaryEH:rule?.strictTemporaryEH===true,ferventBlood:s.ferventBlood===true,dayEnd:s.dayEnd===true,
    fixedHealingScale:s.fixedHealingScale,baptismCooldown:s.baptismCooldown,
    ...(rule?.fogPenalty!=null?{skillDifficulty:rule.skillDifficulty}:{}),
    ...(rule?.tormentControl?{skillDifficulty:rule.skillDifficulty,opposedSkill:rule.opposedSkill}:{}),
    ...(rule?.behaviorControl==='frenzy'?{blocksSkills:!!rule.blocksSkills}:{}),
    influenceSkill:s.influenceSkill,blocksTraining:s.blocksTraining===true,
    wildFrenzy:rule?.wildFrenzy,furor:rule?.furor,bloodFury:rule?.bloodFury,wildBlessing:rule?.wildBlessing,animalDomination:rule?.animalDomination,animalTraining:rule?.animalTraining,animalGroup:s.animalGroup,dailyResistanceKey:s.dailyResistanceKey??"desatinar",
    innatePower:s.innatePower===true,powerAnchor:s.powerAnchor===true,nonmagicalPower:s.nonmagicalPower===true,
    powerInterval:s.powerInterval,powerAlias:s.powerAlias,stygianAura:s.stygianAura,spectralTerror:s.spectralTerror,summonSpecters:s.summonSpecters,fixedBreath:s.fixedBreath,
    preparationTime:s.preparationTime,shakras:s.shakras,powerLimit:quota?.period??s.powerLimit,powerUses:quota?.uses??s.powerUses,powerKey:quota?'edition-'+item.id:s.powerKey,powerLevel:s.powerLevel,conditionStatus:s.conditionStatus,
    enchantment:s.enchantment,concurrentEnchant:s.concurrentEnchant===true,makePermanent:s.makePermanent===true,
    breakLevel:s.breakLevel,enchantFactor:s.enchantFactor,enchantExtraRounds:s.enchantExtraRounds,
    mission:s.mission,furyTouch:s.furyTouch,onePledge:s.onePledge===true,dailyResistance:s.dailyResistance===true,enmity:s.enmity===true,terror:s.terror===true,terrorLoss:s.terrorLoss,
    insightTests:rule?.insightTests,predatorSight:rule?.predatorSight,trueAssimilation:rule?.trueAssimilation,spellAssimilation:rule?.spellAssimilation,ancestralTraining:rule?.ancestralTraining,spiritTraining:rule?.spiritTraining,assimilated:rule?.assimilated,providential:rule?.providential,dream:rule?.dream,mental:rule?.mental,legend:rule?.legend,militaryBrief:rule?.militaryBrief,battleVision:rule?.battleVision,divination:s.divination===true,prophecyOnce:s.prophecyOnce===true,
    recordGroup:s.recordGroup,recordLimit:s.recordLimit,recordLimitByKnown:s.recordLimitByKnown,
    replaceOldestRecord:s.replaceOldestRecord===true,usesExhaustedLabel:s.usesExhaustedLabel,
    emotionalAura:s.emotionalAura,scenePoint:s.scenePoint===true||Number.isFinite(s.scenePointRange),scenePointRange:s.scenePointRange,
    combatLimitRounds:s.combatLimitRounds,damageTraits:s.damageTraits??[],damageElement:s.damageElement||(s.fireballLevel?"fire":null),
    pointConflictRange:s.pointConflictRange,useRechargeSeconds:s.useRechargeSeconds,longDuration:Boolean(rule&&s.longDuration),usesKeepEffect:s.usesKeepEffect===true,
    stageBudget:s.stageBudget,weakestFirst:s.weakestFirst===true,tetherRange:s.tetherRange,controlKind:s.controlKind,
    sharedAttackRoll:s.sharedAttackRoll===true,objectDamage:s.objectDamage===true,areaMarked:s.areaMarked===true,
    lineThroughTargets:s.lineThroughTargets===true,selfDamage:s.selfDamage,casterDuration:s.casterDuration,
    servantEF:s.servantEF,servantDefense:s.servantDefense,servantSpeed:s.servantSpeed,pointLoss:s.pointLoss,challengeRecovery:s.challengeRecovery,attributeRecovery:s.attributeRecovery,
    impactWeight:s.impactWeight,impactDistance:s.impactDistance,highestTierOnly:s.highestTierOnly===true,blockNextRounds:s.blockNextRounds,
    resistanceBonus:s.resistanceBonus??0,recordTargets:s.recordTargets===true,gemPhase:s.gemPhase,karmaFromUse:s.karmaFromUse,
    sphere:s.sphere,lifeDrain:s.lifeDrain,fisDrain:s.fisDrain,movementHarm:s.movementHarm,drainOrder:s.drainOrder,drainHours:s.drainHours,drainDestination:s.drainDestination,vitalFactor:s.vitalFactor,vitalResource:s.vitalResource,vitalHarm:s.vitalHarm===true,
    hibernation:s.hibernation,song:s.song===true,nightmares:s.nightmares===true,denyEH:s.denyEH!==false,denyKarma:s.denyKarma!==false,perceptionModifier:s.perceptionModifier??0,wakeByDamage:s.wakeByDamage===true,extendLife:s.extendLife===true,
    perception:rule?.perception,metalStrength:rule?.metalStrength,magmaEnchantDamage:rule?.magmaEnchantDamage,solar:rule?.solar,airControl:rule?.airControl,climateFx:rule?.climateFx,venomAura:rule?.venomAura,crystalPulse:rule?.crystalPulse,crystalThreshold:rule?.crystalThreshold,crystalDays:rule?.crystalDays,sensoryLimit:rule?.sensoryLimit,sensory:rule?.sensory,memoryEffect:rule?.memoryEffect,memoryStun:rule?.memoryStun,blocksNonphysicalSkills:rule?.blocksNonphysicalSkills,
    creatureGaze:s.creatureGaze,creatureRelease:s.creatureRelease,morph:s.morph,mimicry:s.mimicry,karmaSeedBed:s.karmaSeedBed,karmaInterference:s.karmaInterference,craftwork:s.craftwork,socialGlow:s.socialGlow,metalShape:s.metalShape,justiceWeapon:s.justiceWeapon,deathPronouncement:s.deathPronouncement,curseGroup:s.curseGroup,
    hydraVenom:s.hydraVenom,hydraArmor:s.hydraArmor,blindness:s.blindness,tension:s.tension,initiativeModifier:(Number(s.initiativeModifier)||0)+bonusTotal(s,'INIT'),activeDefense:s.activeDefense,defenseAdjustment:s.defenseAdjustment,
    harmony:rule?.harmony,degenerationOnset:rule?.degenerationOnset,weatherField:rule?.weatherField,auraElemental:rule?.auraElemental,followDarkField:rule?.followDarkField===true,dome:rule?.dome,amuletMax:rule?.amuletMax,donation:rule?.donation,amountMin:rule?.amountMin,amountMax:rule?.amountMax,karmaStep:rule?.karmaStep,markProfile:rule?.markProfile,casterEffect:s.casterEffect===true,markRange:s.markRange,markBearing:s.markBearing===true,
    mysticPrison:rule?.mysticPrison,tetherKeepAcrossScenes:rule?.tetherKeepAcrossScenes===true,restoreArmor:rule?.restoreArmor,purifySoul:rule?.purifySoul,purityWard:rule?.purityWard,revivalFloor:rule?.revivalFloor,freeActivation:rule?.freeActivation===true,healingMissing:rule?.healingMissing===true,
    dailyCastKey:rule?.dailyCastKey,dailyAuraLimit:s.dailyAuraLimit===true,skipRMUnstaged:s.skipRMUnstaged===true,
    dimensional:s.dimensional===true,wardRadius:s.wardRadius,wardOptions:s.wardOptions,returnAnchor:s.returnAnchor,pointRangePerKnown:s.pointRangePerKnown,successCooldownDays:s.successCooldownDays,
    endOnMovement:s.endOnMovement===true,parasiteTrial:s.parasiteTrial===true,
    periodicDamageMode:s.periodicDamageMode,areaNoRM:s.areaNoRM===true,primordialStun:s.primordialStun,primordialBlind:s.primordialBlind,
    demonicPrison:s.demonicPrison,prisonShell:s.prisonShell,spellWall:s.spellWall,terrainZone:s.terrainZone,naturalTrap:s.naturalTrap,
    donorLimit:s.donorLimit,donorRange:s.donorRange,donorBonus:s.donorBonus,powerCenter:rule?.powerCenter,blessedField:rule?.blessedField,divineAura:rule?.divineAura,manaDome:rule?.manaDome,paint:rule?.paint,strictTemporaryEF:rule?.paint?.vital===true,negation:s.negation,antiMark:s.antiMark,antiRadius:s.antiRadius,antiSpacing:s.antiSpacing,antiLevel:s.antiLevel,antiBreak:s.antiBreak,antiSubject:s.antiSubject===true,targetSpread:s.targetSpread,
    moveCasterDistance:s.moveCasterDistance,shadowHop:s.shadowHop,flightSpeed:s.flightSpeed,wingFx:s.wingFx,
    fireballLevel:s.fireballLevel, limitRange:s.limitRange!==false, reviewedLevel:s.reviewedLevel, range:s.range, touchFromEdge:s.touchFromEdge===true,
    targetMode:s.targetMode, maxTargets:s.maxTargets, minTargets:s.minTargets, requireTargets:s.requireTargets===true, asleep:s.asleep===true,
    extraReserves:s.extraReserves,markerKey:s.markerKey,armorPoints,armorFilter,protectionPool:s.protectionPool??(armorPoints?{kind:'typed-armor',filter:armorFilter,max:armorPoints}:undefined),uses:s.uses,useKey:s.useKey,disease:s.disease,cureDisease:s.cureDisease,stabilizeEF:s.stabilizeEF,healingCooldown:s.healingCooldown,casterHealingCooldown:s.casterHealingCooldown,chooseHealingCompletion:s.chooseHealingCompletion===true,
    overhealEH:rule?.overhealEH===true,effectNote:s.effectNote, effectCondition:s.effectCondition, healing:s.healing, healByRoll:s.healByRoll===true, healingNote:s.healingNote, ehLoss:s.ehLoss, ehLossDemon:s.ehLossDemon, spellAttack:s.spellAttack===true, beamCount:s.beamCount, criticalKind:s.criticalKind, addAuraToDamage:s.addAuraToDamage===true, baseDamageEFPercent:s.baseDamageEFPercent, splashRadius:s.splashRadius, coneBaseRadius:s.coneBaseRadius, directEF:s.directEF===true, secondaryRF:s.secondaryRF, editorVolley:rule?.editorVolley,projectiles:s.projectiles===true, zeroEH:s.zeroEH,
    enabled:s.enabled===true, rotate:s.rotate===true, offset:number(s.offset??0,0,-360,360),
    invisible:s.invisible===true&&s.useType!=='summon'&&s.shape!=='point',
    transform:s.transform===true,formUuid:typeof s.formUuid==='string'?s.formUuid.trim().slice(0,512):'',
    formName:typeof s.formName==='string'?s.formName.slice(0,200):'',
    shape:s.useType==='summon'?'point':['point','circle','cone','ray','self','targets'].includes(s.shape)?s.shape:'circle',
    pointSize:number(s.pointSize??2,2,0.1,10000),pointRotation:number(s.pointRotation??0,0,-360,360),
    allowMarkedCaster:s.allowMarkedCaster===true,
    targetFilter:['all','excludeAllies','excludeCompanions','allies'].includes(s.targetFilter)?s.targetFilter:'all',
    distance:number(s.infernalSphere?.kind==='throw'?infernalCharge(item.actor):s.distance??6,6,0.1,10000), width:number(s.width??2,2,0.1,10000), angle:number(s.angle??90,90,1,360),
    resourceMode:['temporaryEH','bonuses'].includes(s.resourceMode)?'bonuses':'damage',
    bonuses:bonusEntries(s),
    silenceArea:s.silenceArea,ghostAura:s.ghostAura,spectralWeapon:s.spectralWeapon,iceLizard:s.iceLizard,body:s.body,bodyResists:s.bodyResists,reflection:s.reflection,spiritRules:s.spiritRules,spiritShift:s.spiritShift,ambush:s.ambush,soundField:s.soundField,intimidatingRoar:s.intimidatingRoar,seduction:s.seduction,memoryLink:s.memoryLink,odor:s.odor,badLuck:s.badLuck,perfectionism:s.perfectionism,vitalKit:s.vitalKit,perfection:s.perfection,warBlessing:s.warBlessing,warPaint:s.warPaint,dreamFriend:s.dreamFriend,flyingCloud:s.flyingCloud,creatureRoster:s.creatureRoster,reanimateHours:s.reanimateHours,ultimateTree:s.ultimateTree,fertility:s.fertility,cruineJudgement:s.cruineJudgement,infernalSphere:s.infernalSphere,metalLimbs:s.metalLimbs,ominousArt:s.ominousArt,shadowBeast:s.shadowBeast,waterSpirit:s.waterSpirit,waterFx:rule?.waterFx,manaDrain:s.manaDrain,detection:s.detection,heroicBlood:s.heroicBlood,lastBattle:s.lastBattle,imbueSpirit:s.imbueSpirit,creatureRepertoire:s.creatureRepertoire,nilromMode:s.nilromMode,nilFx:rule?.nilFx,pazuzuMode:s.pazuzuMode,gripFx:rule?.gripFx,venomFx:rule?.venomFx,elementalReceptacle:s.elementalReceptacle,magicalPlanting:s.magicalPlanting,hauntingService:s.hauntingService,grantFx:rule?.grantFx,analogousMiracle:s.analogousMiracle===true,ascendFx:s.ascendFx,retryFx:s.retryFx,ascension:s.ascension===true,bardEncore:s.bardEncore,reproduceSpell:s.reproduceSpell,musicSync:s.musicSync===true,celestialTransfer:s.celestialTransfer,reciprocity:s.reciprocity,reciprocitySettings:s.reciprocitySettings,mortalBond:s.mortalBond,grief:s.grief,guardianWeight:s.guardianWeight,imprintFx:s.imprintFx,watchFx:s.watchFx,riteFx:s.riteFx,sanctuary:s.sanctuary,mindOptions:s.mindOptions,mindInvasion:s.mindInvasion,realStory:s.realStory,rewind:s.rewind,bloodRitual:s.bloodRitual,vitalSacrifice:s.vitalSacrifice,vitalCreature:s.vitalCreature,chronospecter:s.chronospecter,lightningPower:s.lightningPower,planindea:s.planindea,soulless:s.soulless,arcaneClone:s.arcaneClone,zoophagy:s.zoophagy,serenity:s.serenity,celestialGuard:s.celestialGuard,primordialSpheres:s.primordialSpheres,counterTotem:s.counterTotem,divineGround:s.divineGround,animalGrowth:s.animalGrowth,animalMimic:s.animalMimic,animalTattoo:s.animalTattoo,tattooTradition:s.tattooTradition,uncertainAid:s.uncertainAid,temporalTranspose:s.temporalTranspose,soulRite:s.soulRite,soulCapture:s.soulCapture,arcaneLure:s.arcaneLure,campfire:s.campfire,goldFx:rule?.goldFx,goldenPower:s.goldenPower,goldenControl:s.goldenControl,ghostDragonAction:s.ghostDragonAction,dragonFx:s.dragonFx,necroTerror:s.necroTerror===true,necroBreath:s.necroBreath===true,deformedUndead:s.deformedUndead,guideFx:s.guideFx,guideServant:s.guideServant,puppetRite:s.puppetRite,chimeraAcid:s.chimeraAcid,duneBeastLeap:s.duneBeastLeap,combatBeast:s.combatBeast,houndFx:rule?.houndFx,bruteTremor:s.bruteTremor,cerberusHowl:s.cerberusHowl,hawkBondAction:s.hawkBondAction,pactFx:s.pactFx,pactAction:s.pactAction,pactBenefit:s.pactBenefit,symbiosisAction:s.symbiosisAction,morphFx:rule?.morphFx,fusion:rule?.fusion,symbiosisRank:s.symbiosisRank,symbiosisExorcism:s.symbiosisExorcism,mysticPlaneAction:s.mysticPlaneAction,beastFx:rule?.beastFx,divineWrath:s.divineWrath,wrathFx:rule?.senseMode==='wrath'?rule.wrathFx:undefined,infernalAction:s.infernalAction,infernalManipulation:s.infernalManipulation,combatRite:s.combatRite,combatRiteAction:s.combatRiteAction,aegisConfig:s.aegisConfig,combatRiteRounds:s.combatRiteRounds,storageAction:s.storageAction,storageSpec:s.storageSpec,animalFusion:s.animalFusion,pyromancy:s.pyromancy,runes:s.runes,martyrdom:s.martyrdom,holyIcon:s.holyIcon,ancestralTotem:s.ancestralTotem,deathSonnet:s.deathSonnet,lycanthropy:s.lycanthropy,revisedShape:s.revisedShape,demonFear:s.demonFear,possession:s.possession,spectralPossession:s.spectralPossession===true,modulation:s.modulation,intensify:s.intensify,familiar:s.familiar,naturalPair:s.naturalPair,cambuOffer:s.cambuOffer,mysticDuet:s.mysticDuet,persistenceBonus:s.persistenceBonus,curePazuzuVenom:s.curePazuzuVenom===true,distortion:s.distortion,manaBlade:s.manaBlade,bloodCurse:s.bloodCurse,darkMagicAttack:s.darkMagicAttack,killFrenzy:s.killFrenzy,necropotency:s.necropotency,recoverableEH:s.recoverableEH===true,temporaryEH:bonusTotal(s,'EH'),temporaryEF:bonusTotal(s,'EF'),
    resolution:['temporaryEH','bonuses'].includes(s.resourceMode)&&s.resolution==='attack'?'none':['rm','rf','attack','none'].includes(s.resolution)?s.resolution:'rm',
    blocksMovement:s.blocksMovement===true,blocksSpells:s.blocksSpells===true,blocksWeaponAttacks:s.blocksWeaponAttacks===true,repeatEveryRounds:s.repeatEveryRounds,
    repeatOutsideCombat:rule?.repeatOutsideCombat===true,editedMental:rule?.behaviorControl==='intrusion',
    repeatRM:s.repeatRM===true&&(s.resolution??'rm')==='rm',
    entryOnlyRM:s.entryOnlyRM===true,
    repeatDamage:s.repeatDamage===true&&!['temporaryEH','bonuses'].includes(s.resourceMode),
    persistAfterExit:s.persistAfterExit===true,
    rmSuccess:s.rmSuccess==='turn'&&!s.transform?'turn':'end',
    catalogueAfter:s.fatigue?.value<0?{effectName:item.name+' · Fadiga',markerKey:'fadiga-'+item.id,unit:'seconds',duration:s.fatigue.minutes*60,resourceMode:'bonuses',bonuses:[{attribute:'GROUP:manobra',value:s.fatigue.value}]}:undefined,
    secondStrike:fxEnabled()?s.secondStrike:undefined,
    clawAttack:fxEnabled()?s.clawAttack:undefined,
    incomingAttackPenalty:s.incomingAttackPenalty,
    combatPenalty:number(s.combatPenalty??0,0,0,100),
    skillPenalty:number(s.skillPenalty??0,0,0,100),
    combatModifier:number(s.combatModifier??-number(s.combatPenalty??0,0,0,100),0,-100,100)||0,skillModifier:number(s.skillModifier??-number(s.skillPenalty??0,0,0,100),0,-100,100)||0,
    fa:Math.round(number(s.fa??1,1,1,1000)), column:Math.round(number(s.column??0,0,-7,1000)),
    defense:s.defense===true, damage:['temporaryEH','bonuses'].includes(s.resourceMode)?0:number(s.damage??0,0,0,1000000),
    resistedDamage:[0,50,100].includes(Number(s.resistedDamage))?Number(s.resistedDamage):0,
    effectName:String(s.effectName??'').trim().slice(0,100)||(armorPoints?(item.name||'Absorção temporária'):''),
    durationShared:s.durationShared===true, compendiumTimer:s.compendiumTimer===true,
    duration:number(duration?.duration??10,10,0.01,31536000), unit:duration?.unit??'rounds',
    includeCaster:s.includeCaster===true};
}
export function secondsFor(config) {return config.duration*SPELL_UNITS[config.unit];}
export function acceptsTarget(source,target,filter='all') {
  if(filter==='all')return true;
  const sourceDoc=source.document??source,targetDoc=target.document??target;
  const side=sourceDoc.disposition;
  if(![1,-1].includes(side))throw Error('Para filtrar aliados, configure o token do evocador como Amigável ou Hostil.');
  if(filter==='excludeCompanions'&&sourceDoc.id===targetDoc.id)return true;
  const allied=sourceDoc.id===targetDoc.id||targetDoc.disposition===side;
  return filter==='allies'?allied:!allied;
}
export function facingAngle(source,target,offset=0) {
  if(!source||!target||Math.hypot(target.x-source.x,target.y-source.y)<0.01)return null;
  // Foundry: rotação zero aponta para baixo.
  return ((Math.atan2(target.y-source.y,target.x-source.x)*180/Math.PI-90+offset)%360+360)%360;
}
export function insideArea(point,origin,direction,config,pixelsPerUnit) {
  const a=direction*Math.PI/180, dx=point.x-origin.x,dy=point.y-origin.y;
  const x=dx*Math.cos(a)+dy*Math.sin(a), y=-dx*Math.sin(a)+dy*Math.cos(a);
  const distance=config.distance*pixelsPerUnit;
  if(config.shape==='circle')return Math.hypot(x,y)<=distance+0.001;
  if(config.shape==='cone'&&config.coneBaseRadius){
    return x>=0&&x<=distance+0.001&&Math.abs(y)<=x*config.coneBaseRadius* pixelsPerUnit/distance+0.001;
  }
  if(config.shape==='ray')return x>=-0.001&&x<=distance+0.001&&Math.abs(y)<=config.width*pixelsPerUnit/2+0.001;
  if(config.shape==='cone')return Math.hypot(x,y)<=distance+0.001&&Math.abs(Math.atan2(y,x))*180/Math.PI<=config.angle/2+0.001;
  return false;
}
export function attackResult(table,total,die,damage,primeColor) {
  total=Math.max(-7,Math.trunc(total));
  let column=total, extra=0;
  if(total>20){column=total%20||20;extra=Math.trunc((total-column)/20)*50;}
  const color=primeColor??table.find(r=>r[0]===column)?.[die];
  const percents={verde:0,branco:0,amarelo:25,laranja:50,vermelho:75,azul:100,roxo:125,cinza:0};
  if(!Object.hasOwn(percents,color))throw Error('Resultado ausente na tabela de resolução do sistema.');
  const critical=color==='cinza'||color==='verde';
  const percent=critical?0:percents[color]+extra;
  return {column,color,critical,percent,damage:Math.ceil(damage*percent/100)};
}
