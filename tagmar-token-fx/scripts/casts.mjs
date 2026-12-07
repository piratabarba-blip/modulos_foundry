import {edgeDistance} from './core.mjs';
import {preparationSeconds,preparationLabel} from './ritual-time.mjs';
import {spellResistance} from './spell-resistance.mjs';
import {checkSubmergedUse,chooseAquaticManifestation} from './combate-submerso.mjs';
import {animalArmor} from './efeitos-corpo.mjs';
import {hasBonuses,bonusEntries} from './bonus-rules.mjs';
import {syncTemporaryEH,temporaryResourceRemaining} from './temporary-eh.mjs';
import {MODULE_ID,destinationTokens,markedActorTokens} from './core.mjs';
import {castConfiguration,secondsFor,insideArea,facingAngle,attackResult,acceptsTarget,expandedSummons,hasAdjustments,adjustmentFor} from './cast-rules.mjs';
import {placeArea} from './area-preview.mjs';
import {calendarNow} from './timers.mjs';
import {fieldTiers,isInnateField} from './field-spell-rules.mjs';
import {queueFieldCast,resolveFieldCast,registerFields} from './field-spells.mjs';
import {animationConfiguration,playAnimation} from './jb2a.mjs';
import {playAttackVisual} from './combat-visuals.mjs';
import {itemAttackColumn,itemAttackResult} from './item-attack.mjs';
import {weaponAugments,attackColumnAddition,attackDamageAddition,spendAttackAugments,maxSpellWeight,checkAugmentRound} from './attack-augments.mjs';
import {sceneShields,shelterFor} from './escudo-mistico.mjs';
import {chooseFireballTier,fireballTiers} from './fireball-rule.mjs';
import {chooseReviewedTier,intimidationKind,reviewedRecord,reviewedRule,reviewedTiers,reviewedTargets,unavailableSpellMessage} from './reviewed-spells.mjs';
import {visualArea} from './area-animation.mjs';
import {attackToChat,renderCriticalDamage} from './attack-chat.mjs';
import {targetName} from './chat-targets.mjs';
import {prepareEnchantment,applyEnchantment} from './enchantment-actions.mjs';
import {powerAnchor,powerUse} from './innate-powers.mjs';
import {prepareNourishment,registerNourishment,youthCombat} from './poceiro.mjs';
import {registerShapePotions,shapePotionArmor,validateShapePotionBrew} from './pocoes-forma.mjs';
import {isPotionDose,potionBatch,preparePotion,registerPotions,requestPotionDose,resolvePotionDose} from './potions.mjs';
import {advancePotionSleep,registerPotionIncense} from './potion-conditions.mjs';
import {composeIllusion,prepareIllusionAddon,applyIllusionAddon,registerIllusionRanges} from './illusion-effects.mjs';
import {isInnatePower,isFreeActivation,canChooseFreeSpellTier} from './reviewed-spells.mjs';
import {validateAnimalGroup,animalBondState,animalTrainingTargets,registerAnimalBonds} from './animal-bonds.mjs';
import {verifyDominationTargets,breakDomination,registerDomination} from './dominacao-animal.mjs';
import {checkWildBlessing,applyWildBlessing,wildWardPenalty,wildExhaustion,registerWildBlessing} from './bencao-selvagem.mjs';
import {endSeductionForAttack,hasParalyzingSeduction,registerSeduction,resolveSeduction,verifySeductionAttack} from './seducao-effects.mjs';
import {chooseOdorControl,controlOdor,odorFor,odorSurprise,registerOdor,resolveOdor} from './odor-effects.mjs';
import {pressureAttack,pressureSpellColumn,registerPressureSkills,verifyPressureAttack} from './pressure-fields.mjs';
import {advanceBadLuck,resolveBadLuck} from './azar-effects.mjs';
import {registerPerfectionism,resolvePerfectionism} from './perfeccionismo-effects.mjs';
import {canUsePerfectedItem,registerPerfection,resolvePerfection} from './perfeicao-effects.mjs';
import {resolveImbuement,registerImbuements} from './imbuir-espirito.mjs';
import {lastBattleDamage,resolveLastBattle,registerLastBattle} from './ultima-batalha.mjs';
import {resolveHeroicBlood,registerBloodDonors} from './sangue-heroico.mjs';
import {resolveDetection,registerDetections} from './deteccoes.mjs';
import {absorbIncomingMana,registerManaDrain,resolveManaDrain} from './dreno-de-mana.mjs';
import {resolveWaterSpirit,registerWaterSpirits,endNymphInvisibility} from './ninfas-naiades.mjs';
import {resolveShadowBeast,registerShadowBeast} from './fera-das-sombras.mjs';
import {resolveOminousArt,registerOminousArt} from './obras-e-auras.mjs';
import {isMetalLimbSpell,resolveMetalLimbs} from './membros-metalicos.mjs';
import {canChargeInfernal,chargeInfernal,infernalCharge,infernalEffect,resolveInfernalSphere} from './esfera-infernal.mjs';
import {applyCruineVerdict,applyFertility} from './milagres-decisao.mjs';
import {animateFinalTrees,releaseBurnedTree} from './animacao-final.mjs';
import {reanimateCorpse,registerReanimated} from './reanimar-corpo.mjs';
import {assertCreaturePower,configureCreaturePowers} from './escolha-desmortos.mjs';
import {isRevenant,registerRevenants,rejectsRevenantHealing} from './vingadores.mjs';
import {resolveFlyingCloud,registerFlyingClouds} from './nuvem-voadora.mjs';
import {resolveDreamFriend,registerDreamFriends} from './amigo-imaginario.mjs';
import {resolveWarPaint,registerWarPaint} from './marca-de-guerra.mjs';
import {registerWarBlessings,resolveWarBlessing} from './dadivas-guerra-effects.mjs';
import {ensureRepertoire,resolveCreatureRepertoire} from './repertorios-criaturas.mjs';
import {resolveIntimidatingRoar} from './rugido-intimidador.mjs';
import {assertNoiseUse,chooseNoiseControl,endFascinationForAttack,fascinationForAttack,interruptNoise,noiseFor,registerNoise,resolveNoise} from './ruidos-effects.mjs';
import {boteForAttack,commitBoteUse,registerBote,resolveBoteHit,startBote} from './bote-effects.mjs';
import {endCalmedWhenAttacked,insanityHit,isInsanityAttack,reflectDirected,resolveSpirit} from './reflexo-espirito.mjs';
import {assertBodyUse,resolveBodyCast} from './corpo-e-formas.mjs';
import {resolveIceExecution,resolveLizardPower} from './poderes-criaturas.mjs';
import {disperseSpectralCloud,reconcileSpectral,registerSpectral,resolveSpectralWeapon,spectralOrdinaryImmunity,spectralSensoryImmunity} from './aura-espectral.mjs';
import {resolveSilence,verifySilenceEvocation,registerSilenceAreas} from './silencio-effects.mjs';
import {spendSpitShot,resistSpit,spitAfterHit} from './cuspir-projetil-effects.mjs';
import {ensureGripAllowsAction,markGripControlled} from './garra-dragao-effects.mjs';
import {castBeast,beastOutsideLeash,registerBeastMovement} from './feras-effects.mjs';
import {cronogenesisPayment,validateCronogenesis} from './cronogenesis-effects.mjs';
import {distortionsToReplace,replaceDistortion,distortionMarker,distortionAttributeChanges,registerDistortion} from './distorcao-effects.mjs';
import {manaWeaponAttacks,spectralArmorDuration} from './mana-weapon.mjs';
import {attachWeaponEnchantment,resolveWeaponIds,manaEnchantmentBonus,weaponEnchantmentsForHit,applyBloodCurseAfterHit} from './armas-encantadas-effects.mjs';
import {darkMagicAugment} from './obscurecer-effects.mjs';
import {matancaCast,matancaDamageBonus,matancaDefenseBlocked,matancaWeapon,recordMatancaHit,registerMatanca} from './matanca-effects.mjs';
import {necropotencyEffect,necropotencyAttackBonus} from './necropotency-effects.mjs';
import {wildFrenzyTargets,applyWildFrenzy,wildFrenzyBonus,wildFrenzyMagic,wildFrenzyEFMinimum,registerWildFrenzy} from './selvageria.mjs';
import {findFuryForFuror,furorOverflow} from './furor-vigoroso.mjs';
import {bloodFuryTiers,bloodFuryWeapon,bloodFuryAttackBonus,bloodFuryKnockdown,bloodFuryEFMinimum,prepareBloodFury,recordBloodFuryAttack,furyControls,registerBloodFury} from './furia-de-sangue.mjs';
import {installWall,prepareWall,registerSpellWalls} from './muralhas.mjs';
import {prepareInviolable,registerInviolableMovement} from './regiao-inviolavel.mjs';
import {registerShadowPrisons} from './prisao-sombras.mjs';
import {prepareTerrainZone,registerPersistentTerrain} from './terreno-persistente.mjs';
import {prepareTrap,registerNaturalTraps} from './natural-traps.mjs';
import {eligibleInfluenceTarget,applyTerror,registerInfluenceRolls,influenceSkillForRoll,endLinkedEnmity} from './influence-effects.mjs';
import {resolveAfterHit,advanceAffliction,validLivingTarget} from './attack-aftermath.mjs';
import {assertRestorationDay,registerRestorationLocks,scaleHeroicReserve,secondsToDayEnd} from './restoration-locks.mjs';
import {pendingProphecy,divinationBrief} from './divinations.mjs';
import {fieldDamage,antimagicAt,checkAntimagicSpacing,drawCataclysmKarma} from './persistent-fields.mjs';
import {registerPlantEffects,parasiteTrial} from './plant-effects.mjs';
import {validateAssimilation} from './assimilated.mjs';
import {validateTraining,queueTraining,providentialTraining,providentialColor,providentialNotes,blocksProvidentialKarma,registerProvidential} from './providential.mjs';
import {dreamRecipients,queueDreams,assertSleeping,applyDreamCommand,registerDreams} from './dreams.mjs';
import {deliverMusic,validateMentalTargets,energyLoss,mentalMarker} from './mental.mjs';
import {createLegend,militaryBrief,registerLegends,applyBattleVision,registerBattleVisions} from './legends.mjs';
import {callDuneStorm,duneStormReady,markDuneLightning,registerDuneStorms} from './tempestade-de-areia.mjs';
import {preparePeaceArea,createPeaceArea,enforcePeace,preflightPeace,resolvePeacePreflight,registerPeaceAreas} from './peace-area.mjs';
import {preparePacification,applyPacification,registerPacification} from './pacification.mjs';
import {demonRank,prepareDemonControl,applyDemonControl,registerDemonService} from './demon-control.mjs';
import {prepareBanishment,resolveBanishment,resolveTurning,registerDepartures} from './banishment.mjs';
import {nativeDimensionalChoice,prepareTransport,applyTransport,registerPortals} from './transport.mjs';
import {checkDimensionalWards,checkProjectionCooldown,recordProjectionCooldown} from './dimensional-wards.mjs';
import {registerSleepRules,blocksSleepRecovery,perceptionCheckModifier,wakeFromDamage} from './sleep-rules.mjs';
import {fxKarmaCost,fxKarmaLimits,payFxKarma,sphereBalance,activeKarmaSphere} from './karma-sphere.mjs';
import {absorbBark,absorbElement,auraDamageAt,collapseElementalProtection} from './elemental-protection.mjs';
import {registerCombatSpellLimits,combatSpellLimit} from './combat-spell-limit.mjs';
import {repeatTimedMentalResistance,resistanceSchedule,registerRecurringResistance} from './recurring-resistance.mjs';
import {captureDemon,prepareDemonicPrison,registerDemonicPrison} from './prisao-demoniaca.mjs';
import {availablePrison,createPrison,exhaustedAttackDamage,prisonFatigue,prisonShell,registerPrisons,strikePrison} from './aprisionar.mjs';
import {registerMysticPrison} from './prison.mjs';
import {prepareArmorRepair,deliverArmorRepair,registerArmorRepair} from './armor-repair.mjs';
import {resolvePhysicalRounds,endPointConcentration,leadEffects,leadAttackPenalty,chooseLeadGesture,canLeadGesture} from './resistencia-fisica.mjs';
import {checkBlessingTargets,spellWard} from './protecao.mjs';
import {resolveStygianAura} from './aura-estigia.mjs';
import {fearEffects,protectedByBravery} from './pavor.mjs';
import {soulEffects,protectedSoul} from './purification.mjs';
import {activeConjuration,createConjuredWeapons,pruneConjuredWeapons,refreshConjuredDamage,validateConjuredTarget} from './conjured-weapon.mjs';
import {registerUncreation,resolveUncreation,validateUncreation} from './uncreation.mjs';
import {drainStygianEnergy,isStygianTouch,resolveStygianHit,validateStygianTarget} from './stygian-touch.mjs';
import {prepareTelekinesis,resolveTelekinesis,endTelekinesis} from './telecinese.mjs';
import {chooseDemonSpell,demonSpell,isDemonReserve} from './reserva-demoniaca.mjs';
import {hasMudRegeneration,isMagmaRegeneration,isMudRegeneration,isOrdinaryWeapon,linkedMagmaPower,magmaPower,mudWound,queueMagmaWound,restoreMudWound} from './regeneracao.mjs';
import {applyDeathRite,registerDeathRites,validateDeathRite,prepareDivineReturnPayment} from './ressurreicao.mjs';
import {configureClimateCast} from './protecao-climatica.mjs';
import {annihilationAttack,assertMeleeReach,selectMeleeSpellWeapon} from './annihilation.mjs';
import {weaponMeleeReach} from './ganis-weapon.mjs';
import {ganisAttacks} from './ganis-weapon.mjs';
import {confirmOrdinaryBladeTarget,validateEnchantedBlade} from './blade-enchantment.mjs';
import {assemblyTargets} from './assembly.mjs';
import {registerOathEvents,validateOathEvent} from './oath-event.mjs';
import {registerHonorRelics,validateHonorBond} from './honor-place.mjs';
import {battleInScene,challengeAvailable,challengeBonus,registerBattleGrants} from './battle-grants.mjs';
import {prepareFlyingServant,applyFlyingServant} from './flying-servant.mjs';
import {resolveMysticRoots} from './mystic-roots.mjs';
import {checkNecrocontrol} from './undead-control.mjs';
import {initialLegionTargets,qualifiesForLegionChain} from './legion.mjs';
import {groupFairyRays,resolveFairyRays} from './fairy-rays.mjs';
import {confirmGustTargets,gustOutcome,resolveGust} from './gust.mjs';
import {penaltyChanges} from './resistance-penalties.mjs';
import {invisibilityChange,spellStatuses} from './invisibility.mjs';
import {isRecurringArea,saveResistanceArea,registerResistanceAreas,center} from './resistance-areas.mjs';
import {advanceInsight,applyInsight,chooseTacticalAction,insightCombatant,registerPredatorVision,resolveTacticalAction,startPredator,tacticalAction,tacticalModifiers} from './observacao-tatica.mjs';
import {endGazeTurn,gazeAttack} from './olhar.mjs';
import {applyPhaseOut,assertPhaseItemUse,phaseDamageBlocked,phasePreventDamage} from './esvaecimento.mjs';
import {assertImmaterialAttack,immaterialAttack,immaterialCritical} from './forma-imaterial.mjs';
import {attackAgainst,prepareRush,moraleDefense,resistPosture} from './ataque-direcionado.mjs';
import {activateHunter,advanceHunterPain,healHunterScar,hunterActivation,hunterAttackBonus,hunterHit,hunterPrepared,preparedWeapon,renderHunterCritical,spendHunterShot} from './marca-cacador.mjs';
import {finishBalsam} from './remedios.mjs';
import {prepareTrueAssimilation,resolveTrueAssimilation} from './assimilacao-verdadeira.mjs';
import {prepaidCopy,assimilationLink,chooseAssimilatedCopies,copiedEffects,copiedLevels,registerCopiedSpells,resolveAssimilatedCopies,spendableCopy} from './magia-copiada.mjs';
import {ancestralLevels,ancestralPlan,applyAncestral,registerAncestralTraining} from './ancestral-treino.mjs';
import {applySpirit,registerSpiritTraining,spiritPlan} from './espirito-treino.mjs';
import {registerCanidVision} from './visao-canideos.mjs';
import {registerMysticChord} from './percepcao.mjs';
import {resolveMetalStrength} from './metal.mjs';
import {resolveMagmaEnchantment,reduceWeaponToAsh,isAsh} from './toque-magma.mjs';
import {checkCrystalDeadline} from './cristalizacao.mjs';
import {sensoryMarker,validateSensory,resolveSensoryNausea,sensoryPainDamage,registerSensoryEffects} from './alteracao-sensorial.mjs';
import {syncMemoryStun,registerMemoryEffects} from './memoria.mjs';
import {prepareBlindness} from './cegar-effects.mjs';
import {applySizeDamage,clearSizePotion,finishSizePotion,sizeDamageGrade} from './pocao-tamanho-effects.mjs';
import {finishPotionProjection} from './pocoes-sonhadores-effects.mjs';
import {activeDuet,prepareMysticDuet,registerMysticDuet,splitDuetCastLife} from './dueto-mistico.mjs';
import {prepareNaturalPair,openOffering,registerPairRituals,resolveRitualAction,completeNaturalPair} from './ritos-combinados.mjs';
import {evokeFamiliar,isSpiritFamiliar,proxyFamiliarSpell,registerFamiliar} from './familiar.mjs';
import {adjustIntensifiedSpell,finishIntensification,intensifiedPotion,modulatedLevel,openMysticModulation,prepareIntensify,registerModulation} from './modulacao-mistica.mjs';
import {assertNotStoredCreature,registerSpellStorage,resolveSpellStorage,validateStoredRouting} from './encantos-armazenados.mjs';
import {adjustCombatRiteResult,aegisGuarding,assertAegisUse,blockWithAegis,chooseCombatRiteAttack,combatRiteAfterHit,hasCombatRiteAttack,registerCombatRites,resolveCombatRite,ritualCriticalMetadata} from './ritos-de-combate.mjs';
import {infernalGuard,prepareInfernalAction,registerInfernalManipulation} from './manipulacao-infernal.mjs';
import {allowWrathAction,registerDivineWrath,resolveDivineWrath,validateWrathRevival} from './ira-divina.mjs';
import {registerMysticPlanes,resolveMysticPlane} from './plano-mistico.mjs';
import {assertSymbiosisUse,assertSymbiontDomination,checkSymbiosisControl,registerSymbiosis,trySymbiosisExorcism} from './simbionte-infernal.mjs';
import {validatePactResurrection,markPactResurrection,registerPacts,resolvePact} from './pactos.mjs';
import {ancestralHawkDamage,registerHawkBonds,resolveHawkBond} from './elo-ancestral.mjs';
import {battleBeast,bruteOrdinaryCritical,bruteReduce,bruteSpellWard,houndAttackColumn,houndEvocationPenalty,isHound,reactHoundHit,registerBattleBeasts,reserveBattleBeastAttack,resolveCombatBeast,tryHoundEscape} from './feras-de-combate.mjs';
import {chimeraAcid,duneBeastPower,endDuneGripFromHit,registerCarselia,resolveDuneLeap,rollDuneEscape} from './quimera-e-besta.mjs';
import {checkPuppetUse,puppetProxyContext,redirectPuppetTargets,registerPuppetRites,resolvePuppetRite} from './marionetes-misticas.mjs';
import {guideProxyContext,registerGuideServants,resolveGuideServant} from './criado-guia.mjs';
import {deformedPayment,prepareDeformedUndead,registerDeformedUndead} from './criaturas-disformes.mjs';
import {applyGhostDamage,clearNecroDragonDisease,ghostDragonAction,ghostEHOnly,registerGhostDragons,registerNecroDragonDisease,reserveNecroTerror,resolveNecroBreath} from './dragoes-efeitos.mjs';
import {cancelGoldenSpell,checkGoldenPower,dragonOrdinaryImmunity,dragonSpellWard,registerGoldenElementals,useGoldenControl} from './poderes-draconianos.mjs';
import {blockCampfireUse,campfireAction,invokeCampfire,registerCampfires,usePlainCampfirePowder} from './segredos-da-fogueira.mjs';
import {prepareArcaneLure,registerArcaneLures} from './emboscada-arcana.mjs';
import {assertIncarnatedUse,invokeSoulRite,registerSoulRites,storeSoulCapture} from './encarnacao-corpos.mjs';
import {prepareTypedTransposition,registerTransposition,transposeWitnessed} from './transposicao-temporal.mjs';
import {chooseAid,registerAid,resolveAid} from './auxilio-incerto.mjs';
import {invokeTattooTradition,registerTattooTradition,traditionItem,traditionWard} from './tradicao-tatuagem.mjs';
import {registerAnimalTattoos,releaseTattoo,startAnimalTattoo,tattooTimeStops,tattooTrainedItem} from './tatuagem-animal.mjs';
import {assertPossessionUse,possessBodies,registerPossessions} from './possessao-espiritual.mjs';
import {invokeNaturalFusion,naturalFusionAction,registerNaturalFusion,rollNaturalFusionSkill} from './fusao-natural.mjs';
import {endAnimalMimic,mimicAnimals,registerMimicAnimals} from './mimetismo-animal.mjs';
import {growBoundAnimal,registerAnimalGrowth} from './desenvolvimento-animal.mjs';
import {consecrateDivineGround,divineGroundDie,markDivineGround,registerDivineGrounds} from './solo-divino.mjs';
import {evokeCounterTotem,interruptWithTotem,prepareTotemAction,registerCounterTotem} from './totem-anulador.mjs';
import {evokePrimordialSpheres,registerSpheresActions,resolveSpheresAction} from './esferas-primordiais.mjs';
import {invokeCelestialGuard,registerCelestialGuard} from './protecao-celestial.mjs';
import {finishSerenityAttack,serenityKeepsFocus} from './serenidade.mjs';
import {registerZoophagy,resolveZoophagy,rollZoophagySkill} from './zoofagia.mjs';
import {createArcaneClones,registerArcaneClones} from './clones-arcanos.mjs';
import {registerSoulless,resolveSoulless} from './desalmado.mjs';
import {isPlanindea,planindeaImmunity,resolveDemonFear,resolvePlanindea} from './divino-infernal.mjs';
import {isLightningElemental,lightningBurstUse} from './lightning-elemental.mjs';
import {chronospecterBlocksHealing,chronospecterPower,handleChronospecterRemedy,isChronospecter,registerChronospecter} from './chronospecter.mjs';
import {astralConvert,astralCreature,astralGripPenalty,endCreatureVital,etherealAstral,openCreatureVital,registerCreatureVitals,vitalElementImmune} from './creatures-vitais.mjs';
import {allowedSacrificeSpellHealing,preserveSacrificeDebt,registerVitalSacrifice,resolveVitalSacrifice} from './sacrificio-vital.mjs';
import {resolveBloodRitual,registerBloodRitual} from './ritual-de-sangue.mjs';
import {applyRewind,registerRewindHistory} from './retroceder.mjs';
import {beginInvasion,beginRealStory,registerMindStories,resolveMindAction} from './mente-e-narrativa.mjs';
import {openNaturalSanctuary,registerNaturalSanctuary,resolveSanctuaryAction} from './santuario-natural.mjs';
import {evokeForestGuardian,registerForestGuardian} from './guardiao-espiritual.mjs';
import {registerGrief,resolveGrief} from './lagrimas-de-nil.mjs';
import {applyMortalBond,registerMortalBond,resolveMortalBondAction} from './laco-mortal.mjs';
import {applyReciprocity,registerReciprocity} from './reciprocidade.mjs';
import {transferCelestial} from './transferencia-celeste.mjs';
import {synchronizeMusic} from './sincronia-musical.mjs';
import {observeReproducibleCast,reproduceCast} from './reproduzir.mjs';
import {encoreSuppressesSave,prepareBardEncore,rememberBardCast,repeatedCastTag} from './bis-effects.mjs';
import {consumeAscendedPower,freeCopiedPower,prepareAscension} from './ascensao.mjs';
import {prepareAnalogousMiracle,resolvePersistence} from './milagre-analogo.mjs';
import {resolveHauntingService} from './servidao-effects.mjs';
import {registerMagicalPlanting,resolvePlanting} from './plantio-irmaos.mjs';
import {elementalReceptacleBonus,prepareElementalReceptacle} from './receptaculo-elemental.mjs';
import {clearPazuzuVenom,handlePazuzuGrip,registerPazuzu} from './pazuzu-effects.mjs';
import {nilromAfterHit,nilromFuryDefense,nilromGrip,nilromPower,nilromRage,registerNilrom,resolveNilromPower} from './nilrom-effects.mjs';
import {advanceCreatureState,creatureAfterHit,creatureAttackMode,creatureStateData,handleCreatureGaze,medusaGripColumn,releaseCreatureGrip,reserveSpines} from './criaturas-aftermath.mjs';
import {advanceMorph,borrowMimicry,registerBorrowing,startMorph} from './forma-e-mimetismo.mjs';
import {phoenixElementImmune,specterPhysicalImmune,terrorForce,summonSpecters} from './espectros-effects.mjs';
import {availableSeedBed,sowKarmaSeedBed} from './muda-de-karma.mjs';
import {assertKarmaReach,interferenceMarks,karmaInterference,karmaSurcharge,resistManaDisturbance} from './karma-interference.mjs';
import {interruptDivineCraft,prepareCraftwork,registerCraftwork} from './fabricacao-effects.mjs';
import {advanceEsplendor,endEsplendorForAttack,registerEsplendor,startEsplendor} from './esplendor-effects.mjs';
import {checkMisshapenWeapon,prepareMetalShape,selectMisshapenWeapon} from './forma-metalica.mjs';
import {assertJusticeWeaponHeld,declareJusticeAttack,enforceJusticeAttack,justiceEnchantment,registerJusticeRecovery,resolveJusticeCast} from './justica-effects.mjs';
import {prepareDeathPronouncement,deathPronouncementForHit,applyDeathPronouncement,resolveGroupCurse} from './maldicoes-effects.mjs';
import {resolveHydraVenom,setHydraHeads,hasHydraArmor,reduceHydraDamage} from './veneno-hidra.mjs';
import {poisonDustSchedule} from './po-venenoso-effects.mjs';
import {finishTension,removeTensionFatigue} from './tensao-effects.mjs';
import {applyDegenerationOnset,harmonyDamagePenalty} from './dor-sonora.mjs';
import {changeRevisedShape,checkShapeConcentration,invokeRevisedShape,registerRevisedShapes} from './formas-revisadas.mjs';
import {assertLycanthropicUse,invokeLycanthropy,lycanthropicSilver,lycanthropyStress,registerLycanthropy,rollLupineTracking,trackSilverWound,trackWoundBefore} from './licantropia-lupina.mjs';
import {invokeSonnet,registerDeathSonnet} from './soneto-da-morte.mjs';
import {controlTotem,invokeTotem,registerAncestralTotems,totemPreventsSurprise,totemSpellBonus} from './totem-ancestral.mjs';
import {holyIconAction,invokeHolyIcon,registerHolyIcons} from './icone-sagrado.mjs';
import {invokeMartyrdom,martyrDamageOn,registerMartyrdom} from './martirio.mjs';
import {controlRunes,invokeRunes,registerRunes} from './runas.mjs';
import {checkSpiritsEvocation,confineSpirits,registerSpiritFieldControls,spiritMagicPenalty} from './invocar-espiritos.mjs';
import {invokePyromancy,pyroAction,registerPyromancy} from './piromanipulacao.mjs';
import {destructiveFieldAction,destructiveRadius,registerDestructiveCards,registerWitchMalady,rollWeedSense} from './campos-devastadores.mjs';
import {resolveWeatherField,registerWeatherFields} from './weather-fields.mjs';
import {crossedDome,resolveDome,resolveDomeImpact,registerDomes} from './domo-protetor.mjs';
import {resolveAmulet,applyAmuletLoss} from './amulet.mjs';
import {validateArcaneLimit,makeTrackMark,arcaneTattooConfig} from './tracking-marks.mjs';
import {roarRecipient,roarPhaseBlocks,roarAttackPenalty,makeRoarBlock} from './roar-effects.mjs';
import {createWaterCreature} from './ser-de-agua.mjs';
import {resolveSummonForm,registerSummons,summonState} from './summoning.mjs';
import {apeloEnvoys,chooseEnvoy} from './apelo.mjs';
import {choosePreparedSummons,preparedEntries,ganisModes} from './prepared-summons.mjs';
import {scheduleSummons,processSummonJobs,registerSummonJobs,validateSummonPlacement} from './summon-jobs.mjs';
import {resolveForm,beginTransformation,registerTransformations,transformationState} from './transformation.mjs';
const esc=s=>foundry.utils.escapeHTML(String(s));
const primaryGM=()=>game.users.filter(u=>u.active&&u.isGM).sort((a,b)=>a.id.localeCompare(b.id))[0];
let choosing=false, processing=Promise.resolve();

function summaryResult(row) {
  if(!row.critical)return esc(row.description);
  const failure=/^Falha crítica:/i.test(row.description);
  const text=row.description.replace(/^(Falha crítica|Crítico):\s*/i,'');
  return `<strong class="tagmar-fx-critical ${failure?'is-failure':'is-success'}">${failure?'FALHA CRÍTICA':'CRÍTICO'}</strong> — ${esc(text)}`;
}

async function itemCard(item) {
  const description=item.type==='Magia'?item.system.efeito:item.system.descricao;
  const editor=foundry.applications?.ux?.TextEditor?.implementation;
  const text=typeof description==='string'?(editor?await editor.enrichHTML(description,{async:true,secrets:false,relativeTo:item}):esc(description)):'';
  return `<div class="tagmar-spell-card"><img src="${esc(item.img||'icons/svg/aura.svg')}" style="display:block;margin-left:auto;margin-right:auto;" alt=""><h2 class="mediaeval rola" style="text-align:center">${esc(item.name)}</h2><div class="mediaeval rola rola_desc">${text}</div></div>`;
}

function validateTechnique(item) {
  if(item.type==='Tecnica_Combate'&&Number(item.system.nivel)<=0&&item.flags?.tagmarSync?.environmentalTechnique!==true&&!providentialTraining(item).trained)
    throw Error(`É necessário possuir nível em ${item.name} para usar esta Técnica de Combate.`);
}

export async function turnToTarget(item,point,source,c=castConfiguration(item)) {
  const weapon=item.type==='Combate'&&!item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode;
  const attack=weapon||c.resolution==='attack'||c.spellAttack||c.fireballLevel||c.damage>0||Boolean(c.periodicDamageMode);
  if(!(item.getFlag(MODULE_ID,'cast')?.rotate ?? (c.rotate||attack)))return;
  if(!point&&![...game.user.targets].length)return;
  if(!source){try{[source]=destinationTokens(item,'self',canvas,game.user);}catch{return;}}
  const target=point??[...game.user.targets].find(t=>t.id!==source.id&&canvas.tokens.placeables.includes(t))?.center;
  if(!target)return;
  if(source.document.lockRotation){ui.notifications.warn('O token está com rotação bloqueada. Desative Bloquear rotação para ele virar.');return;}
  const rotation=facingAngle(source.center,target,c.offset);
  if(rotation!==null&&rotation!==source.document.rotation)await source.document.update({rotation});
}

function checkBlockedUse(item){
  checkPuppetUse(item);
  if(tattooTimeStops(item.actor))throw Error('O animal está em estase dentro da tatuagem.');
  assertPossessionUse(item);
  assertSymbiosisUse(item);
  assertNotStoredCreature(item);
  assertAegisUse(item,canvas?.scene);
  assertIncarnatedUse(item);
  blockCampfireUse(item);
  assertBodyUse(item,canvas?.scene);
  assertJusticeWeaponHeld(item);
  if(isAsh(item))throw Error(item.name+" virou cinzas após Toque de Magma.");
  if(!['Magia','Combate','Habilidade','Tecnica_Combate'].includes(item.type)||!item.actor)return;
  assertNoiseUse(item,canvas?.scene);
  const calendar=calendarNow(game);
  if(item.type==='Magia'||item.type==='Combate'&&item.system.tipo==='MAG')assertKarmaReach(item.actor,canvas.scene);
  if(nilromFuryDefense(item))throw Error('O Nilrom em Fúria não usa manobras defensivas.');
  if(nilromGrip(item.actor)){
    const config=castConfiguration(item);
    const offensiveSpell=item.type==='Magia'&&(config.resolution==='attack'||config.shape!=='self'&&config.rm||Boolean(config.damage));
    if(offensiveSpell)throw Error('O Nilrom está segurando sua arma e sua mão. Liberte-se antes de atacar.');
  }
  if(item.type==='Combate')checkMisshapenWeapon(item,game.time.worldTime,calendar);
  const active=item.actor.effects.find(effect=>{
    const timer=effect.getFlag(MODULE_ID,'spellTimer');
    if(!timer||effect.disabled||timer.expired)return false;
    const now=timer.clock==='world'?game.time.worldTime:calendar;
    if(Number.isFinite(timer.endsAt)&&now!==null&&now>=timer.endsAt)return false;
    if(timer.blockCombatRound&&(game.combat?.id!==timer.blockCombatRound.combatId||game.combat?.round<timer.blockCombatRound.round||game.combat?.round>(timer.blockCombatRound.lastRound??timer.blockCombatRound.round)))return false;
    if(timer.immaterialForm&&timer.blocksSpells&&item.type==='Combate'&&['','MAG'].includes(item.system.tipo))return true;
    return item.type==='Magia'?(timer.blocksSpells&&!(timer.metalLimbs&&isMetalLimbSpell(item)))||roarPhaseBlocks(item,timer.roarPhase):item.type==='Combate'?timer.blocksWeaponAttacks:timer.blocksTraining;
  });
  if(active)throw Error(active.name+' impede o uso de '+item.name+'.');
}

async function requestPrepaidChat(item,effectLevel){
  if(!primaryGM())throw Error('É necessário um mestre conectado para usar a reserva de Karma.');
  await ChatMessage.create({
    content:'<p>Magia assimilada: aguardando uso da reserva de Karma.</p>',
    whisper:[...new Set([...game.users.filter(user=>user.isGM).map(user=>user.id),game.user.id])],
    flags:{[MODULE_ID]:{castRequest:{kind:'prepaid-chat',itemUuid:item.uuid,effectLevel,status:'pending'}}}
  });
}

export async function handleItemUse(item,{effectLevel,karmaSpent,preferredVariant,paymentMode,preparedCreature}={}) {
  assertLycanthropicUse(item);
  if(await tryHoundEscape(item)||await rollDuneEscape(item))return true;
  if(await rollLupineTracking(item))return true;
  if(await proxyFamiliarSpell(item,{effectLevel,karmaSpent,preferredVariant}))return true;
  paymentMode??=item.actor?.getFlag(game.system.id,"spellPayment")??"manual";
  const guideProxy=guideProxyContext(item)??puppetProxyContext(item);
  if(await rollNaturalFusionSkill(item))return true;
  if(await rollZoophagySkill(item))return true;
  if(await rollWeedSense(item))return true;
  if(matancaDefenseBlocked(item)){
    ui.notifications.warn('Matança impede manobras defensivas. Curas continuam disponíveis.');
    return true;
  }
  if(!item.isOwner)return false;
  ensureRepertoire(item);
  assertPhaseItemUse(item);
  if(!canUsePerfectedItem(item))throw Error('Esta arma aperfeiçoada é de uso exclusivo do sacerdote.');
  const odor=item.type==='Magia'&&odorFor(item);
  if(odor){
    if(!primaryGM())throw Error('É necessário um mestre conectado para ajustar o odor.');
    const action=await chooseOdorControl(odor);
    if(action)await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:item.actor}),
      whisper:[...new Set([...game.users.filter(user=>user.isGM).map(user=>user.id),game.user.id])],content:'<p>Ajustando Odor Irresistível.</p>',
      flags:{[MODULE_ID]:{castRequest:{kind:'odor-control',action,itemUuid:item.uuid,status:'pending'}}}});
    return true;
  }
  if(item.type==='Magia'&&canvas?.scene?.getFlag(MODULE_ID,'soundFields')?.length){
    const [source]=destinationTokens(item,'self',canvas,game.user);
    const running=noiseFor(item,canvas.scene,source);
    if(running){
      if(!primaryGM())throw Error('É necessário um mestre conectado para ajustar o ruído.');
      const action=await chooseNoiseControl(running);
      if(action)await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:item.actor,token:source.document}),
        whisper:[...new Set([...game.users.filter(user=>user.isGM).map(user=>user.id),game.user.id])],
        content:'<p>Ajustando ruído.</p>',flags:{[MODULE_ID]:{castRequest:{kind:'sound-control',
          ...action,itemUuid:item.uuid,sourceId:source.id,sceneId:canvas.scene.id,status:'pending'}}}});
      return true;
    }
  }
  ensureGripAllowsAction(item,canvas?.scene);
  if(item.type==='Magia'&&canvas?.scene?.getFlag(MODULE_ID,'silenceAreas')?.length){
    const [source]=destinationTokens(item,'self',canvas,game.user);
    verifySilenceEvocation(item,canvas.scene,source);
  }
  if(item.actor&&beastOutsideLeash(item.actor,canvas?.tokens?.controlled?.find(token=>token.actor?.uuid===item.actor.uuid)))
    throw Error('A Fera está inanimada fora do alcance do evocador.');
  const copied=copiedLevels(item);
  const calling=ancestralLevels(item)??copied;
  const reserved=prepaidCopy(item);
  preferredVariant??=repeatedCastTag(item)?.variant;
  const action=item.type==='Magia'?tacticalAction(item,markedActorTokens()):null;
  if(action){
    if(choosing)throw Error('Termine ou cancele a evocação anterior.');
    if(!primaryGM())throw Error('É necessário um mestre conectado para usar a observação.');
    const [source]=destinationTokens(item,'self',canvas,game.user);
    if(!source?.actor)throw Error('Selecione o token do evocador.');
    const targets=markedActorTokens().map(token=>token.id);
    choosing=true;
    try{
      const selected=await chooseTacticalAction(action);
      if(selected)await ChatMessage.create({
        content:'<p>Observação: aguardando resolução.</p>',
        whisper:[...new Set([...game.users.filter(user=>user.isGM).map(user=>user.id),game.user.id])],
        flags:{[MODULE_ID]:{castRequest:{kind:'tactical-action',itemUuid:item.uuid,sceneId:canvas.scene.id,sourceId:source.id,
          targets,action:{kind:action.kind,effect:action.effect,...selected},status:'pending'}}}
      });
    }finally{choosing=false;}
    return true;
  }
  const link=item.actor&&assimilationLink(item);
  if(link){
    if(choosing)throw Error('Termine ou cancele a evocação anterior.');
    if(!primaryGM())throw Error('É necessário um mestre conectado para resolver a Assimilação.');
    choosing=true;
    try{
      const copies=await chooseAssimilatedCopies(item,link);
      if(copies)await ChatMessage.create({
        content:'<p>Assimilação: aguardando o registro das magias observadas.</p>',
        whisper:[...new Set([...game.users.filter(u=>u.isGM).map(u=>u.id),game.user.id])],
        flags:{[MODULE_ID]:{castRequest:{kind:'assimilation-copy',itemUuid:item.uuid,linkId:link.id,copies,observed:true,status:'pending'}}}
      });
    }finally{choosing=false;}
    return true;
  }
  if(calling){
    if(!calling.length)throw Error('A capacidade temporária já expirou ou foi usada.');
    effectLevel??=calling[0];
    if(reserved)karmaSpent??=effectLevel;
    if(!calling.includes(effectLevel))throw Error('Somente o efeito do rito convocado pode ser usado.');
  }
  if(isDemonReserve(item)){
    if(choosing)throw Error('Termine ou cancele a evocação anterior.');
    let picked;
    choosing=true;
    try{picked=await chooseDemonSpell(item);}finally{choosing=false;}
    if(picked)return handleItemUse(picked.item,{effectLevel:picked.level});
    return true;
  }
  const demoniac=demonSpell(item);
  if(demoniac){
    if(item.type==='Combate'){
      const spell=item.actor.items.find(entry=>entry.type==='Magia'&&demonSpell(entry)?.key===demoniac.key);
      if(!spell)throw Error('Adicione a magia correspondente da reserva à ficha.');
      return handleItemUse(spell,{effectLevel:demoniac.level});
    }
    effectLevel=demoniac.level;
    karmaSpent=undefined;
  }
  const magma=linkedMagmaPower(item);
  if(magma)return handleItemUse(magma.power,{effectLevel:1,preferredVariant:magma.variant});
  if(isPotionDose(item)){await requestPotionDose(item,primaryGM);return true;}
  activeConjuration(item);
  if(!await allowWrathAction(item))return true;
  if(!isInnateField(item)&&!isMudRegeneration(item)&&!isMagmaRegeneration(item))checkBlockedUse(item);
  if(!['Magia','Combate','Tecnica_Combate'].includes(item.type))return false;
  let hydroDeclared;
  if(!isInnateField(item)&&!isMudRegeneration(item)&&!isMagmaRegeneration(item)&&checkSubmergedUse(item)){
    hydroDeclared=await chooseAquaticManifestation();
    if(hydroDeclared==null)return true;
    checkSubmergedUse(item,{declared:hydroDeclared});
  }
  const field=fieldTiers(item);
  if(field){
    if(choosing){ui.notifications.warn('Termine ou cancele a área anterior.');return true;}
    if(!primaryGM())throw Error('É necessário um mestre conectado para resolver a magia automaticamente.');
    const [source]=destinationTokens(item,'self',canvas,game.user);
    if(!source?.actor)throw Error('Selecione o token do evocador.');
    choosing=true;
    try{await queueFieldCast(item,source,effectLevel,karmaSpent,hydroDeclared);}finally{choosing=false;}
    return true;
  }
  const tattooItem=traditionItem(tattooTrainedItem(item));
  if(tattooItem!==item){await tattooItem.rollTagmarItem();return true;}
  const tiers=fireballTiers(item);
  if(tiers&&!tiers.length)throw Error('Compre pelo menos o nível 1 de Bola de Fogo antes de evocar.');
  const reviewed=reviewedTiers(item);
  if(reviewed&&!reviewed.length)throw Error(unavailableSpellMessage(item));
  const available=tiers??reviewed;
  if(effectLevel!==undefined&&available&&!available.includes(effectLevel))throw Error('Este efeito não está disponível para este personagem.');
  let c=castConfiguration(item);
  const marked=markedActorTokens();
  if(item.type==="Combate"&&game.user.targets.size&&!marked.length)throw Error("Marque um alvo com ficha para atacar.");
  const distortionTargets=c.distortion?marked:null;
  const augments=weaponAugments(item);
  const reactiveMud=isOrdinaryWeapon(item,augments)&&marked.some(token=>hasMudRegeneration(token.actor)||magmaPower(token.actor)||specterPhysicalImmune(token.actor)||spectralOrdinaryImmunity(token.actor)||dragonOrdinaryImmunity(token.actor)||isRevenant(token.actor)||isSpiritFamiliar(token.actor)||isChronospecter(token.actor)||isLightningElemental(token.actor))||item.type==='Combate'&&marked.some(token=>isPlanindea(token.actor)||ghostEHOnly(token.actor)||duneBeastPower(token.actor)||battleBeast(token.actor)||item.system.tipo!=='MAG'&&astralCreature(token.actor));
  const selectedDomeTarget=marked.length===1?marked[0]:null;
  const domeSource=item.type==='Combate'&&selectedDomeTarget?destinationTokens(item,'self',canvas,game.user)[0]?.document:null;
  const domeAttack=!!(domeSource&&crossedDome(canvas.scene,domeSource,selectedDomeTarget.document));
  const gaze=gazeAttack(item,selectedDomeTarget?.actor);
  if(gaze.blocked)throw Error('O efeito de olhar impede esta ação contra o evocador.');
  const phase=assertImmaterialAttack(item,selectedDomeTarget?.actor,augments);
  const situational=attackAgainst(item,selectedDomeTarget?.actor,canvas.scene);
  if(situational.blocked)throw Error('A Postura Imponente impede uma ação ofensiva direta contra este Arauto.');
  const hunter=!!hunterPrepared(item)||hunterAttackBonus(item,selectedDomeTarget?.actor,canvas.scene)>0;
  const surprise=item.type==='Combate'&&!item.flags?.tagmarSync?.healTarget&&!totemPreventsSurprise(selectedDomeTarget?.actor)&&fascinationForAttack(canvas.scene,selectedDomeTarget);
  const enchantmentTarget=item.type==='Combate'&&!item.flags?.tagmarSync?.healTarget&&selectedDomeTarget?.actor;
  if(enchantmentTarget)verifySeductionAttack(item.actor,[selectedDomeTarget]);
  const ground=item.type==='Combate'&&!item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode?
    pressureAttack(item,enchantmentTarget,canvas.scene):null;
  if(ground?.blocked)throw Error('Bruma Ilusória exige Luta às Cegas para atacar.');
  const nilromCombat=item.type==='Combate'&&(nilromRage(item.actor)||Boolean(nilromPower(enchantmentTarget)));
  const augmented=hasCombatRiteAttack(item)||item.type==='Combate'&&aegisGuarding(selectedDomeTarget?.document,canvas.scene)||item.type==='Combate'&&(canChargeInfernal(item,c)||!!youthCombat(item.actor).damage)&&!item.flags?.tagmarSync?.healTarget&&item.system.tipo!=='MAG'||nilromCombat||ground?.acrobatics||ground?.bonus||surprise||hasParalyzingSeduction(enchantmentTarget)||odorSurprise(enchantmentTarget)||Boolean(creatureAttackMode(item))||Boolean(isInsanityAttack(item))||Boolean(justiceEnchantment(item))||Boolean(boteForAttack(item,selectedDomeTarget?.actor,canvas.scene))||(item.type==='Combate'&&(hasHydraArmor(selectedDomeTarget?.actor)||selectedDomeTarget&&sizeDamageGrade(item.actor)))||(item.type==='Combate'&&(wildFrenzyBonus(item)>0||necropotencyAttackBonus(item)>0||matancaWeapon(item)||(weaponEnchantmentsForHit(item).length>0||deathPronouncementForHit(item))||manaEnchantmentBonus(item,'column')>0||manaEnchantmentBonus(item,'damage')>0||lastBattleDamage(item.actor)>0||matancaDamageBonus(item,canvas.scene)>0||ancestralHawkDamage(item.actor)!==0))||bloodFuryWeapon(item)||hunter||lycanthropicSilver(enchantmentTarget,item)||!!situational.column||!!phase?.penalty||!!phase?.noCritical||(item.type==='Combate'&&Boolean(gaze.column||prisonShell(selectedDomeTarget?.actor)||prisonFatigue(item.actor)))||(item.type==='Combate'&&marked.length===1&&harmonyDamagePenalty(item.actor)>0)||domeAttack||Boolean(marked.length===1&&leadAttackPenalty(item))||reactiveMud||isStygianTouch(item)||augments.length>0||item.type==='Combate'&&marked.some(token=>challengeBonus(item.actor,token.actor)>0);
  if(augmented&&!c.enabled)Object.assign(c,{enabled:true,resolution:"attack",shape:"targets"});
  if(augmented&&c.resolution==="attack"&&c.shape==="targets"&&marked.length!==1&&creatureAttackMode(item)!=='spines')throw Error("Marque um alvo para usar os reforços do ataque.");
  const visual=animationConfiguration(item);
  if(!reviewed&&visual.enabled&&visual.mode==='area'&&(!c.enabled||!['point','circle','cone','ray'].includes(c.shape)))
    throw Error('Para usar o visual na área, ative a resolução do item e escolha círculo, cone ou linha no FX.');
  if(!c.enabled){
    if(guideProxy)throw Error('A canalização requer um efeito configurado no FX.');
    if(canvas.scene?.getFlag(MODULE_ID,'peaceAreas')?.length){
      const [token]=destinationTokens(item,'self',canvas,game.user);
      if(!await preflightPeace(item,token?.document,marked.map(target=>target.document)))return true;
    }
    await turnToTarget(item);
    if(item.type==='Combate'){await endEsplendorForAttack(item.actor);await interruptDivineCraft(item.actor);}
    if(calling){
      if(reserved){await requestPrepaidChat(item,effectLevel);return true;}
      const {spendKarmaForChat}=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
      await spendKarmaForChat(item,effectLevel,karmaSpent??effectLevel,async cost=>{
        const stored=spendableCopy(item);
        if(copied&&!copiedLevels(item)?.length)throw Error('A magia copiada já expirou ou foi usada.');
        const card=await item.magiaToChat(effectLevel,cost);
        if(stored)await stored.delete();
        return card;
      });
      Hooks.callAll('tagmar_itemRoll',item,game.user);
      return true;
    }
    if(item.type==='Magia'&&Number.isInteger(effectLevel)&&Number.isInteger(karmaSpent)&&(interferenceMarks(item.actor).length||availableSeedBed(item.actor)||activeDuet(item.actor))){
      await ChatMessage.create({content:'<p>Evocação com Karma ajustado: aguardando o mestre.</p>',
        whisper:[...new Set([...game.users.filter(user=>user.isGM).map(user=>user.id),game.user.id])],
        flags:{[MODULE_ID]:{castRequest:{kind:'karma-interference-chat',itemUuid:item.uuid,effectLevel,karmaSpent,paymentMode,status:'pending'}}}});
      return true;
    }
    return false;
  }
  validateTechnique(item);
  if(choosing){ui.notifications.warn('Termine ou cancele a área anterior.');return true;}
  if(!primaryGM())throw Error('É necessário um mestre conectado para resolver a magia automaticamente.');
  const [source]=destinationTokens(item,'self',canvas,game.user);
  if(!source?.actor)throw Error('Selecione o token do evocador.');
  if(!['self','point'].includes(c.shape))acceptsTarget(source,source,c.targetFilter);
  if(!reviewed&&c.shape!=='point'&&(c.effectName||c.repeatRM||c.transform||c.invisible||hasAdjustments(c)||hasBonuses(c))&&calendarNow(game)===null)throw Error('Ative o calendário para o efeito com duração.');
  if(c.shape==='point'&&!c.silenceArea&&!c.summon&&!c.summonedBeast&&!c.moveCasterDistance&&!c.scenePoint&&!visual.enabled)throw Error('Escolha e ative uma animação JB2A para posicionar no mapa.');
  if(c.shape==='point'&&!c.silenceArea&&!c.summonedBeast&&!c.scenePoint&&!c.moveCasterDistance&&visual.timeMode==='calendar'&&calendarNow(game)===null)throw Error('Ative o calendário para o efeito com duração.');
  if(c.shape!=='point'&&c.transform)await resolveForm(c.formUuid,game.user);
  let area=null, healRefused=false, braveryResists, telekinesisTargets, demonManual=false, extraProjectile,beamTargets,fairyRays,legionInitial,necroCreated,rootChoices,honorWeapon,enchantedBlade,ganisWeapon,meleeWeapon,healingCompletion,variant,record,sacrifice,amount,deathAge,temperature,activeEnchantment,powerAnchorId,potionComponents,illusionTarget,illusionParts,transitPoint,resisting,dimTier,demonExempt,mentalTargets,tensionWilling,dreamTargetUuids,trainingChoices,assimilatedChoices,armorRepair,sensory,magmaWeapon,metalTargets,weaponEnchantments,manaTemplates,darkMagic,metalShapeWeapon,copyChoices;
  const summons=[];
  let trueCopy,demonicContainer,preparedContainer;
  choosing=true;
  try {
    if(tiers){
      if(effectLevel===undefined){
        const choice=await chooseFireballTier(item);
        if(!choice||!Number.isInteger(choice.level))return true;
        ({level:effectLevel,karmaSpent}=choice);
      paymentMode=choice.paymentMode??paymentMode;
      }
      c=castConfiguration(item,effectLevel);
    }
    if(reviewed){
      let modes;
      if(c.ganisAid){
        const levels=effectLevel===undefined?reviewed:[effectLevel];
        modes=await ganisModes(item,levels,preparedCreature);
        if(!modes.size){
          const stages=[...new Set(levels.flatMap(level=>Object.values(reviewedRule(item,level).variants).map(({animalGroup:g})=>g.exactStage??(g.stageMin+" a "+g.stageMax))))];
          ui.notifications.warn('Nenhuma criatura disponível é compatível. Confira o tipo e o estágio exigidos por Ajuda de Ganis (estágios '+stages.join(', ')+').');
          return true;
        }
      }
      const choice=await chooseReviewedTier(item,effectLevel,karmaSpent,preferredVariant,source,modes);
      if(!choice || !Number.isInteger(choice.level))return true;
      ({level:effectLevel,karmaSpent}=choice);
      paymentMode=choice.paymentMode??paymentMode;
      healRefused=choice.healRefused===true;
      telekinesisTargets=choice.telekinesisTargets;
      braveryResists=choice.braveryResists;
      tensionWilling=choice.tensionWilling;
      extraProjectile=choice.extraProjectile;
      beamTargets=choice.beamTargets;
      fairyRays=choice.fairyRays;
      legionInitial=choice.legionInitial;
      necroCreated=choice.necroCreated;
      rootChoices=choice.rootChoices;
      honorWeapon=choice.honorWeapon;
      enchantedBlade=choice.enchantedBlade;
      ganisWeapon=choice.ganisWeapon;
      weaponEnchantments=choice.weaponEnchantments;
      metalShapeWeapon=choice.metalShapeWeapon;
      copyChoices=choice.copyChoices;
      manaTemplates=choice.manaTemplates;
      darkMagic=choice.darkMagic;
      temperature=choice.temperature;
      deathAge=choice.deathAge;
      meleeWeapon=choice.meleeWeapon;
      healingCompletion=choice.healingCompletion;
      variant=choice.variant;
      sensory=choice.sensory;
      magmaWeapon=choice.magmaWeapon;
      metalTargets=choice.metalTargets;
      record=choice.record;
      sacrifice=choice.sacrifice;
      amount=choice.amount;
      activeEnchantment=choice.activeEnchantment;
      powerAnchorId=choice.powerAnchorId;
      potionComponents=choice.potionComponents;
      illusionTarget=choice.illusionTarget;illusionParts=choice.illusionParts;
      trueCopy=choice.trueCopy;
      demonicContainer=choice.demonicContainer;
      preparedContainer=choice.preparedContainer;
      resisting=choice.resisting;dimTier=choice.dimTier;demonExempt=choice.demonExempt;mentalTargets=choice.mentalTargets;dreamTargetUuids=choice.dreamRecipients;trainingChoices=choice.providential;assimilatedChoices=choice.assimilated;armorRepair=choice.armorRepair;
      if(choice.manual&&demoniac)demonManual=true;
      else if(choice.manual){
        if(!await preflightPeace(item,source.document,[]))return true;
        if(reserved){await requestPrepaidChat(item,effectLevel);return true;}
        const {spendKarmaForChat}=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
        await spendKarmaForChat(item,effectLevel,karmaSpent,async cost=>{
          const stored=spendableCopy(item);
          if(copied&&!copiedLevels(item)?.length)throw Error('A magia copiada já expirou ou foi usada.');
          const card=await item.magiaToChat(effectLevel,cost);
          if(stored)await stored.delete();
          return card;
        });
        return true;
      }
      const adjusted=modulatedLevel(item,effectLevel,reviewed);
      c=adjustIntensifiedSpell(item,castConfiguration(item,adjusted,variant),effectLevel);
      if(demonManual)Object.assign(c,{shape:"self",targetMode:"self"});
    }
    if(c.infernalSphere?.kind==='throw'&&!infernalCharge(item.actor))throw Error('A esfera ainda não acumulou EF.');
    if(c.summon){
      if(calendarNow(game)===null)throw Error('Ative o calendário para a duração da invocação.');
      if(c.envoyCategory!==undefined){
        const envoy=await chooseEnvoy(item.actor,c.envoyCategory);
        if(envoy===null)return true;
        if(envoy)c.summons=[envoy];
      }
      if(c.preparedSummon){
        c.summons=await choosePreparedSummons(item.actor,c,preparedCreature);
        if(!c.summons)return true;
      }
      for(const entry of expandedSummons(c)){
        const form=await resolveSummonForm(entry.formUuid,game.user,entry.blueprint??c.summonBlueprint),proto=form.prototypeToken.toObject();
        summons.push({form,preview:{src:proto.texture?.src||form.img,width:Number(proto.width)||1,height:Number(proto.height)||1}});
      }
    }
    if(c.sanctuary||destructiveRadius(c.weatherField)||['inferno','acid'].includes(c.weatherField?.kind))c.distance=amount;
    const summonPoints=[];
    if(c.summon){
      const sceneId=canvas.scene.id;
      for(const [i,entry] of summons.entries()){
        const rangeHint=c.summonRange===undefined?'':' Alcance: '+c.summonRange+' m.';
        for(;;){
          area=await placeArea(c,{canvas,PIXI,document,Hooks,tokenPreview:entry.preview,
            notify:()=>ui.notifications.info(`Posicione ${entry.form.name} (${i+1}/${summons.length}).${rangeHint} Esc cancela todo o conjunto.`)});
          if(!area||area.sceneId!==sceneId||canvas.scene?.id!==sceneId||!canvas.scene.tokens.has(source.id))return true;
          try{
            validateSummonPlacement(canvas.scene,source.document,area.origin,entry.preview.width,entry.preview.height,c.summonRange);
          }catch(error){ui.notifications.warn(error.message+' Escolha outro ponto.');continue;}
          summonPoints.push({x:area.origin.x,y:area.origin.y});
          break;
        }
      }
    }else if(c.transport){
      const first=['portal','mist'].includes(c.transport.kind);
      if(first){
        const start=await placeArea({shape:c.transport.kind==='mist'?'circle':'point',distance:20,pointSize:2},{canvas,PIXI,document,Hooks,notify:()=>ui.notifications.info(c.transport.kind==='mist'?'Posicione o centro das brumas.':'Posicione a primeira entrada do portal.')});
        if(!start||start.sceneId!==canvas.scene?.id)return true;
        transitPoint={x:start.origin.x,y:start.origin.y};
      }
      area=await placeArea(c,{canvas,PIXI,document,Hooks,notify:()=>ui.notifications.info('Posicione o destino do transporte.')});
    }else if(c.targetMode==='source-area')area={sceneId:canvas.scene.id,origin:source.center,direction:0};
    else if(['point','circle','cone','ray'].includes(c.shape))area=await placeArea(c,{canvas,PIXI,document,Hooks,anchor:c.targetMode==='oriented-area'?source.center:null,notify:t=>ui.notifications.info(t)});
    else area={sceneId:canvas.scene.id,origin:source.center,direction:0};
    if(!area||canvas.scene.id!==area.sceneId)return true;
    checkPlacedAreaRange(c,source,area.origin,canvas.scene);
    const aim=['cone','ray'].includes(c.shape)?{x:area.origin.x+Math.cos(area.direction*Math.PI/180)*100,
      y:area.origin.y+Math.sin(area.direction*Math.PI/180)*100}:['circle','point'].includes(c.shape)?area.origin:null;
    let selected=distortionTargets??markedActorTokens();
    if(c.gust?.selectInRay){
      const scale=canvas.scene.grid.size/canvas.scene.grid.distance;
      const inRay=canvas.tokens.placeables.filter(t=>t.id!==source.id && t.actor && (game.user.isGM || t.isVisible)
        && insideArea(t.center,area.origin,area.direction,c,scale));
      selected=await confirmGustTargets(inRay,c.gust);
      if(selected===null || canvas.scene?.id!==area.sceneId)return true;
      const confirmed=new Set(selected);
      for(const token of [...game.user.targets])if(!confirmed.has(token))token.setTarget(false,{releaseOthers:false});
      for(const token of selected)if(!game.user.targets.has(token))token.setTarget(true,{releaseOthers:false});
    }
    const targets=(c.transport||c.banishment)?selected.map(token=>token.id):c.targetMode==='opposing-area-lowest'?[]:reviewed?reviewedTargets(c,source,selected,canvas.scene):c.shape==='point'?[]:c.shape==='self'?[source.id]:selected.map(t=>t.id);
    validateBeamTargets(c,beamTargets,targets);
    if(c.shape!=='self' && (c.shape!=='point'||c.resolution==='attack'))await turnToTarget(item,aim??selected.find(token=>token.id!==source.id)?.center,source,c);
    if(c.projectiles&&targets.length===2&&!targets.includes(extraProjectile))
      throw Error('Selecione qual alvo recebe dois dardos.');
    let justiceRestricted;
    if(justiceEnchantment(item)){
      justiceRestricted=await declareJusticeAttack();
      if(justiceRestricted==null)return true;
    }
    let leadGesture;
    if(item.type==='Magia'&&Number.isInteger(karmaSpent)&&leadEffects(item.actor).length){
      leadGesture=await chooseLeadGesture();
      if(leadGesture==null)return true;
    }
    await ChatMessage.create({user:game.user.id,speaker:ChatMessage.getSpeaker({actor:item.actor,token:source.document}),
      whisper:[...new Set([...game.users.filter(u=>u.isGM).map(u=>u.id),game.user.id])],
      content:`<p><strong>${esc(item.name)}</strong>: aguardando resolução automática.</p>`,
      flags:{[MODULE_ID]:{castRequest:{itemUuid:item.uuid,sourceId:source.id,sceneId:area.sceneId,
        ...(item.type==='Magia'?{spellCard:{name:item.name,img:item.img,level:effectLevel}}:{}),
        origin:{x:area.origin.x,y:area.origin.y},direction:area.direction,targets,...(c.terrainZone||c.wildFrenzy||c.deathSonnet||c.divineWrath==='ritual'||['inferno','nature-aid','ethereal-rain','nature-spirits'].includes(c.weatherField?.kind)?{terrainKnown:selected.map(token=>token.id)}:{}),...(c.odor?{odorTargets:selected.filter(token=>!token.document.hidden||game.user.isGM).map(token=>token.id)}:{}),...(c.soundField?{soundKnown:selected.filter(token=>!token.document.hidden||game.user.isGM).map(token=>token.id)}:{}),...(trueCopy?{trueCopy}:{}),...(demonicContainer?{demonicContainer,preparedContainer}:{}),...(c.beamCount?{beamTargets}:{}),...(c.fairyRays?{fairyRays}:{}),...(c.legion?.chain?{legionInitial}:{}),...(c.necrocontrol?{necroCreated}:{}),...(c.mysticRoots?rootChoices:{}),...(c.honorBond?{honorWeapon}:{}),...(c.bladeEnchantment?{enchantedBlade}:{}),...(justiceRestricted===undefined?{}:{justiceRestricted}),...(c.justiceWeapon||c.deathPronouncement||c.bloodCurse||c.imbueSpirit||c.manaBlade?.kind==='enchant'?{weaponEnchantments,weaponTokens:selected.map(token=>token.id)}:{}),...(c.manaBlade?.kind==='create'?{manaTemplates}:{}),...(darkMagic?{darkMagic}:{}),...(c.ganisWeapon?{ganisWeapon}:{}),...(c.annihilation==='armed'||c.spiritDrain?{meleeWeapon}:{}),...(variant?{variant}:{}),...(record?{record}:{}),...(sacrifice?{sacrifice}:{}),...((amount||c.mimicry)?{amount}:{}),...(temperature===undefined?{}:{temperature}),...(c.deathRite?{deathAge}:{}),...(activeEnchantment?{activeEnchantment}:{}),...(powerAnchorId?{powerAnchorId}:{}),...(potionComponents?{potionComponents}:{}),...(sensory?{sensory}:{}),...(magmaWeapon?{magmaWeapon}:{}),...(c.metalStrength?{metalTargets}:{}),...(metalShapeWeapon?{metalShapeWeapon}:{}),...(c.mimicry?{copyChoices}:{}),...(illusionTarget?{illusionTarget}:{}),...(illusionParts?{illusionParts}:{}),...(transitPoint?{transitPoint}:{}),...(resisting?{resisting}:{}),...(tensionWilling?{tensionWilling}:{}),...(dimTier?{dimTier}:{}),...(demonExempt?{demonExempt}:{}),...(mentalTargets?{mentalTargets}:{}),...(dreamTargetUuids?{dreamRecipients:dreamTargetUuids}:{}),...(trainingChoices?{providential:trainingChoices}:{}),...(assimilatedChoices?{assimilated:assimilatedChoices}:{}),...(armorRepair?{armorRepair}:{}),...(c.chooseHealingCompletion?{healingCompletion}:{}),...(extraProjectile?{extraProjectile}:{}),...(healRefused?{healRefused:true}:{}),...(braveryResists?{braveryResists:true}:{}),...(leadGesture===undefined?{}:{leadGesture}),...(hydroDeclared===undefined?{}:{hydroDeclared}),...(demonManual?{demonManual:true}:{}),...(c.phaseOut?{phaseCarriers:selected.map(token=>token.id)}:{}),...(c.detection?{detectionMarked:selected.map(token=>token.id)}:{}),...(c.manaDrain?{drainCarriers:selected.map(token=>token.id)}:{}),...(c.modulation?.selected?{modulationTargets:selected.map(token=>token.id)}:{}),...(c.fertility?{fertilityTargets:selected.filter(token=>!token.document.hidden||game.user.isGM).map(token=>token.id)}:{}),...(c.flyingCloud?.mode==='load'?{cloudTargets:selected.map(token=>token.id)}:{}),...(c.ominousArt?{artSelected:selected.map(token=>token.id)}:{}),...(c.telekinesis?{telekinesisTargets}:{}),...(c.fireballLevel?{fireballLevel:c.fireballLevel}:{}),...(c.reviewedLevel?{reviewedLevel:effectLevel??c.reviewedLevel}:{}),...(karmaSpent===undefined?{}:{karmaSpent,effectLevel,paymentMode}),...(c.summon?{summonPoints,summonForms:summons.map(e=>e.form.uuid)}:{}),status:'pending'}}}});
  }finally{choosing=false;}
  return true;
}

function spellLineTargets(source,primary,length,gridSize) {
  const dx=primary.center.x-source.center.x,dy=primary.center.y-source.center.y;
  const distance=Math.hypot(dx,dy);
  if(distance<0.001)throw Error('Escolha um alvo em posição distinta para definir a direção do raio.');
  const ux=dx/distance,uy=dy/distance;
  return canvas.tokens.placeables.filter(token=>{
    if(!token.actor||token.id===source.id||!['NPC','Personagem'].includes(token.actor.type))return false;
    if(token.id===primary.id)return true;
    if((token.center.x-source.center.x)*ux+(token.center.y-source.center.y)*uy<=0)return false;
    // Interseção do raio com o retângulo ocupado pelo token.
    let entry=0,exit=length;
    for(const [start,direction,midpoint,half] of [
      [source.center.x,ux,token.center.x,token.document.width*gridSize/2],
      [source.center.y,uy,token.center.y,token.document.height*gridSize/2]
    ]){
      if(Math.abs(direction)<0.000001){
        if(Math.abs(start-midpoint)>half)return false;
        continue;
      }
      const low=(midpoint-half-start)/direction,high=(midpoint+half-start)/direction;
      entry=Math.max(entry,Math.min(low,high));exit=Math.min(exit,Math.max(low,high));
      if(exit<entry)return false;
    }
    return exit>0;
  });
}

function energyEF(actor) {
  return Number(actor.system[actor.type==='NPC'?'ef_npc':'ef']?.value);
}

async function resolveShockImpact(actor,c,attack,previousEF,row,whisper) {
  const weight=Number(String(actor.system.peso??'').trim().replace(',','.').replace(/\s*kg$/i,''));
  if(!Number.isFinite(weight)||weight<=0){
    row.description+=' · confira o peso para a RM do empurrão';
    return;
  }
  if(weight>c.impactWeight)return;
  const resisted=await spellResistance(actor,c.fa,'Magía',{whisper});
  if(typeof resisted?.success!=='boolean')throw Error('A RM do empurrão não retornou resultado.');
  if(resisted.success)return;
  const fell=attack.result.percent>=100||energyEF(actor)<previousEF;
  row.description+=' · empurrão de '+c.impactDistance+' m'+(fell?' e queda':'');
}

async function applyShockSpellBlock(actor,item,c,token,message) {
  const combat=game.combat;
  const participating=combat?.started&&combat.combatants.some(row=>row.tokenId===token.id);
  const blockCombatRound=participating?{
    combatId:combat.id,round:combat.round+1,lastRound:combat.round+c.blockNextRounds
  }:null;
  await applyMarker(actor,item,{
    effectName:item.name+' · bloqueio de magia',effectNote:'Impede novas evocações nas próximas '+c.blockNextRounds+' rodada(s).',
    reviewedLevel:c.reviewedLevel,highestTierOnly:true,useKey:c.useKey+'-bloqueio',blocksSpells:true,blockCombatRound,
    duration:c.blockNextRounds+(participating?1:0),unit:'rounds'
  },token,message.id,message.whisper);
}

function energyKey(actor,resource) {
  return resource.toLowerCase()+(actor.type==='NPC'?'_npc':'');
}

function validateResourceAction(item,c,rule,request,targets,karmaCost) {
  if(!rule?.amountLabel)return null;
  const amount=request.amount;
  if(!Number.isSafeInteger(amount)||amount<(rule.amountMin??1)||amount>(rule.amountMax??1000000))throw Error('Confira a quantidade informada.');
  c.amount=amount;
  if(c.song||c.durationFromAmount){c.duration=amount;return {amount};}
  if(c.sphere){
    const path=karmaCost?.path,key=energyKey(item.actor,'karma');
    const before=item.actor.system[key]?.value,after=before-(karmaCost?.spent??0);
    if(!path||!Number.isFinite(after)||after<amount)throw Error('Karma pessoal insuficiente para o ritual e a transferência.');
    const old=item.actor.effects.find(e=>!e.disabled&&e.getFlag(MODULE_ID,'spellTimer')?.karmaSphere);
    const keepOldSphere=sphereBalance(old?.getFlag(MODULE_ID,'spellTimer'))>amount;
    c.effectNote+=' Transferência: '+amount+' de Karma.'+(keepOldSphere?' A esfera de maior saldo prevaleceu.':'');
    return {spending:{[path]:after-amount},keepOldSphere};
  }
  if(c.vitalResource){
    if(targets.length!==1||targets[0].actor.uuid===item.actor.uuid)throw Error('Marque outra ficha para receber a doação.');
    const key=energyKey(item.actor,c.vitalResource);
    const available=Number(item.actor.system[key]?.value);
    if(!Number.isFinite(available)||available<amount)throw Error('A energia doada excede o valor disponível.');
    return {amount,spending:{['system.'+key+'.value']:available-amount}};
  }
  c.effectNote+=' Resgate: '+amount+' moedas de ouro.';
  return {amount};
}

async function deliverVitality(actor,token,c,amount,row) {
  const effect=Math.floor(amount*c.vitalFactor);
  if(!effect)return;
  if(c.vitalHarm){
    await actor._aplicarDano({valor:effect,isCura:false,curaTipo:null,isCritico:false},token);
    row.damage=effect;row.damageApplied=true;
    row.description+=' · '+effect+' de dano pela doação';
    return;
  }
  const key=energyKey(actor,c.vitalResource),energy=actor.system[key];
  if(!Number.isFinite(energy?.value)||!Number.isFinite(energy?.max))throw Error('Confira a energia da ficha-alvo.');
  const restored=Math.max(0,Math.min(effect,energy.max-energy.value));
  if(restored)await actor.update({['system.'+key+'.value']:energy.value+restored});
  row.description+=' · '+restored+' '+c.vitalResource+' recuperada(s)';
}

async function transferLife(item,c,actor,source,row,message) {
  if(actor.uuid===item.actor.uuid)throw Error('O evocador não pode drenar a própria ficha.');
  const [eh,ef]=['EH','EF'].map(resource=>energyKey(actor,resource));
  const energy=[Number(actor.system[eh]?.value),Number(actor.system[ef]?.value)];
  if(!energy.every(Number.isFinite))throw Error('Confira a EH e a EF do alvo.');
  const hero=Math.max(0,Math.min(energy[0],c.lifeDrain));
  const body=Math.max(0,Math.min(energy[1],c.lifeDrain-hero));
  if(!hero&&!body)return;
  const changes={};
  if(hero)changes['system.'+eh+'.value']=energy[0]-hero;
  if(body)changes['system.'+ef+'.value']=energy[1]-body;
  await actor.update(changes);
  await applyMarker(item.actor,item,{
    effectName:item.name+' · energia drenada',effectNote:c.effectNote,reviewedLevel:c.reviewedLevel,markerKey:message.id,
    duration:12,unit:'hours',resourceMode:'bonuses',temporaryEH:hero,temporaryEF:body,
    bonuses:[{attribute:'EH',value:hero},{attribute:'EF',value:body}]
  },source,message.id,message.whisper);
  row.description+=' · drenou '+hero+' EH e '+body+' EF';
}

function dailyAuraRecord(actor) {
  const calendar=calendarNow(game),clock=calendar===null?'world':'tagmar';
  const time=calendar??game.time.worldTime,day=Math.floor(time/86400);
  const previous=actor.getFlag(MODULE_ID,'pressagioDaily');
  const used=previous?.clock===clock&&previous.day===day?previous.used:0;
  const limit=Math.max(0,Math.trunc(Number(actor.system.atributos?.AUR)||0));
  if(used>=limit)throw Error('O evocador atingiu o limite diário de '+limit+' usos de Presságio.');
  return {clock,day,used:used+1};
}

function findPreparedGem(actor,c) {
  const gem=actor.effects.find(effect=>!effect.disabled&&effect.getFlag(MODULE_ID,'spellTimer')?.preparedGem===c.gemName);
  if(c.gemPhase==='prepare'){
    if(gem)throw Error('Já existe uma gema preparada com essa identificação.');
    return null;
  }
  if(gem?.getFlag(MODULE_ID,'spellTimer')?.gemLevel!==c.reviewedLevel)
    throw Error('Prepare essa gema com o mesmo nível de efeito antes de tentar capturar.');
  return gem;
}

function checkTargetRecords(owner,c,targets) {
  const calendar=calendarNow(game);
  const isActive=effect=>{
    const timer=effect.getFlag(MODULE_ID,'spellTimer');
    const now=timer?.clock==='world'?game.time.worldTime:calendar;
    return !effect.disabled&&timer?.recordGroup===c.recordGroup&&!timer.expired&&
      (!Number.isFinite(timer.endsAt)||now===null||now<timer.endsAt);
  };
  if(targets.some(({actor})=>actor.effects.some(isActive)))throw Error('O alvo já está aprisionado por esta magia.');
  const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const scene of game.scenes)for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
  let total=0;
  for(const actor of actors.values())total+=actor.effects.filter(effect=>isActive(effect)&&effect.getFlag(MODULE_ID,'spellTimer').recordOwner===owner.uuid).length;
  if(total>=c.recordLimit)throw Error('O evocador atingiu o limite de '+c.recordLimit+' prisioneiros ativos.');
}

function checkUndeadControl(item,targets) {
  const target=targets[0]?.actor;
  const controls=actor=>actor.effects.filter(effect=>!effect.disabled&&effect.getFlag(MODULE_ID,'spellTimer')?.controlKind==='undead');
  if(!target)throw Error('Marque um morto-vivo para controlar.');
  if(controls(target).length)throw Error('Este morto-vivo já está sob Controle.');
  const maximum=5*Math.max(0,Math.trunc(Number(item.system.nivel)+Number(item.system.total?.valorKarma??0)+Number(item.actor.system.atributos?.AUR??0)));
  const actors=new Map(game.actors.map(actor=>[actor.uuid,actor]));
  for(const scene of game.scenes)for(const token of scene.tokens)if(token.actor)actors.set(token.actor.uuid,token.actor);
  let controlled=0;
  for(const actor of actors.values()){
    if(controls(actor).some(effect=>effect.getFlag(MODULE_ID,'spellTimer').controller===item.actor.uuid))controlled++;
  }
  if(controlled>=maximum)throw Error('O evocador alcançou o limite de '+maximum+' mortos-vivos sob Controle.');
}

function registerTethers(enqueue) {
  const reconcile=(scene,changedId=null,removedActor=null)=>{
    if(!scene||primaryGM()?.id!==game.user.id)return;
    enqueue(async()=>{
      const effects=new Map();
      for(const actor of [removedActor,...scene.tokens.map(token=>token.actor)].filter(Boolean)){
        for(const effect of actor.effects){
          const tether=effect.getFlag(MODULE_ID,'spellTimer')?.tether;
          if(effect.disabled||!tether||(!tether.keepAcrossScenes&&tether.sceneId!==scene.id))continue;
          if(changedId&&!tether.keepAcrossScenes&&tether.sourceId!==changedId&&tether.targetId!==changedId)continue;
          effects.set(effect.uuid,{effect,tether});
        }
      }
      const scale=scene.grid.size/scene.grid.distance;
      if(!Number.isFinite(scale)||scale<=0)return;
      for(const {effect,tether} of effects.values()){
        const source=scene.tokens.get(tether.sourceId)??(tether.keepAcrossScenes?scene.tokens.find(token=>token.actor?.uuid===tether.sourceActor):null);
        const target=scene.tokens.get(tether.targetId)??(tether.keepAcrossScenes?scene.tokens.find(token=>token.actor?.uuid===tether.targetActor):null);
        if(tether.keepAcrossScenes&&(!source||!target))continue;
        const origin=source&&center(source),destination=target&&center(target);
        if(!source||!target||(origin&&destination&&(tether.range===1.5?edgeDistance(scene,source,target)*scale:Math.hypot(origin.x-destination.x,origin.y-destination.y))>tether.range*scale+0.001))
          await effect.update({disabled:true,[`flags.${MODULE_ID}.spellTimer.endedByDistance`]:true});
      }
    });
  };
  Hooks.on('updateToken',(token,change)=>{
    if(['x','y','width','height'].some(key=>Object.hasOwn(change,key)))reconcile(token.parent,token.id);
  });
  Hooks.on('deleteToken',token=>reconcile(token.parent,token.id,token.actor));
  Hooks.on('canvasReady',canvas=>reconcile(canvas.scene));
}

function sutraConfig(actor,item,c){
  const {points,resistance}=c.sutraTransfer;
  const race=actor.items.find(i=>i.type==='Raca')?.system.mod_racial??actor.system.mod_racial??{};
  const active=actor.effects.find(e=>e.getFlag(MODULE_ID,'spellTimer')?.source===item.uuid&&e.getFlag(MODULE_ID,'spellTimer')?.markerKey===undefined);
  const old=actor.items.filter(i=>i.system.ativo&&active&&i.getFlag(MODULE_ID,'spellBonus')?.effectId===active.id);
  const attribute=k=>(Number(actor.system.valor_teste?.[k])/4||0)-old.filter(i=>i.system.atributo===k).reduce((s,i)=>s+Number(i.system.valor),0);
  const bonuses=[],losses=[];
  for(const [from,to] of [['INT','FIS'],['AUR','FOR']]){
    const loss=Math.min(points,Math.max(0,attribute(from)+2));
    const gain=Math.min(loss,Math.max(0,4+Number(race[to]||0)-attribute(to)));
    losses.push({attribute:from,value:-loss});
    bonuses.push({attribute:to,value:gain});
  }
  const currentRM=Number(actor.system.rm)||0;
  const rm=Math.min(resistance,Math.max(0,currentRM-old.filter(i=>i.system.atributo==='RMAG').reduce((s,i)=>s+Number(i.system.valor),0)+2));
  losses.push({attribute:'RMAG',value:-rm});
  return {...c,resourceMode:'bonuses',bonuses:[...bonuses,{attribute:'RFIS',value:rm},...losses],attributeRecovery:{seconds:172800,bonuses:losses}};
}

async function startAttributeRecovery(effect,state,endedAt){
  const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
  const until=endedAt+state.attributeRecovery.seconds;
  if(now===null||until<=now)return;
  const item=await fromUuid(state.source);
  if(!item)return;
  const name=item.name+' · recuperação';
  await applyMarker(effect.parent,item,{reviewedLevel:1,effectName:name,markerKey:'attributeRecovery',resourceMode:'bonuses',bonuses:state.attributeRecovery.bonuses,effectNote:'Recuperação dos atributos após o término da magia.'},null,null,[],{endsAt:until,clock:state.clock});
}

function weaponTraits(item){
  const traits=[];
  if(item.actor?.flags?.tagmarSync?.categoryCode==='DE')traits.push('infernalSource');
  if(item.type!=='Combate')return traits;
  const name=item.name.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  if(/^(espada|machado|adaga|punhal|martelo de guerra)\b/.test(name))traits.push('mineral');
  if(/^(bordao|cajado|porrete|flecha)\b/.test(name))traits.push('plant');
  return traits;
}
function weaponDamageType(item,augments=[]){
    const configured=item.getFlag(MODULE_ID,'cast')?.damageElement;
    if(configured)return configured;
    return item.type==='Combate'?(isOrdinaryWeapon(item,augments)?'ordinaryWeapon':'magicWeapon'):null;
  }

export async function applyMarker(actor,item,c,token,requestId,whisper,context={}) {
  if(c.sutraTransfer)c=sutraConfig(actor,item,c);
  if(!c.effectName&&!c.repeatRM&&!c.transform&&!c.invisible&&!hasAdjustments(c)&&!hasBonuses(c))return;
  if(c.protectionPool?.filter==='prevention')c={...c,protectionPool:{...c.protectionPool,max:c.protectionPool.max+(Number(item.actor?.system.atributos?.AUR)||0)}};
  if(!c.auraElemental&&await collapseElementalProtection(actor,c.protectionPool,{whisper}))return false;
  const tagmarTime=calendarNow(game);
  const clock=c.ritualExtension?.clock??context.clock;
  const useWorldTime=clock?clock==='world':Boolean(c.reviewedLevel&&tagmarTime===null);
  const now=useWorldTime?game.time.worldTime:tagmarTime;
  const fight=c.combatLimitRounds?combatSpellLimit(actor,c.combatLimitRounds,token?.id):null;
  let seconds=context.endsAt===undefined?secondsFor(c)+(c.ritualExtension?.seconds??0):context.endsAt-now;
  const ritualStart=ritualStartTimes.get(requestId);
  if(ritualStart&&context.endsAt===undefined&&!c.effectCondition&&ritualStart.clock===(useWorldTime?'world':'tagmar')){
    seconds-=Math.max(0,now-ritualStart.endsAt);
    if(seconds<=0)return false;
  }
  if(c.dayEnd)seconds=Math.min(seconds,secondsToDayEnd());
  if(fight)seconds=Math.min(seconds,c.combatLimitRounds*15);
  const maxDays=c.longDuration&&c.reviewedLevel?36100:365;
  if(!c.effectCondition&&(now===null||!Number.isFinite(seconds)||seconds<=0||seconds>maxDays*86400))throw Error('Duração inválida ou calendário indisponível.');
  const schedule=resistanceSchedule(c,token,requestId,whisper);
  if(schedule.recurringRM)Object.assign(schedule.recurringRM,{areaId:context.areaId??null,
    immune:context.success===true&&c.rmSuccess==='end',savedThisTurn:context.success===true,
    ...(c.repeatOutsideCombat?{timedStart:now,timedElapsed:0}:{} )});
  const statuses=spellStatuses(c,!context.success);
  const aliases=c.conditionStatus==='poisoned'?['poisoned','poison']:[c.conditionStatus];
  const condition=aliases.find(id=>CONFIG.statusEffects.some(status=>status.id===id));
  if(condition&&!context.success)statuses.push(condition);
  if(c.asleep&&!context.success&&CONFIG.statusEffects.some(status=>status.id==='sleep'))statuses.push('sleep');
  const data={name:c.effectName||item.name,img:item.img,origin:item.uuid,disabled:false,transfer:false,changes:penaltyChanges(c,!context.success),statuses,
    duration:c.effectCondition||c.tension||c.projectionWake||c.sizePotionPending||c.creatureState?{seconds:null,rounds:null,turns:null}:{startTime:game.time.worldTime,seconds},flags:{[MODULE_ID]:{spellTimer:{endsAt:c.effectCondition?null:now+seconds,clock:useWorldTime?'world':'tagmar',condition:c.effectCondition??null,note:c.effectNote??null,source:item.uuid,...(c.markerKey?{markerKey:c.markerKey}:{}),expired:false,
      ...(c.mysticPrison?{mysticPrison:{tokenUuid:token.document.uuid}}:{}),
      ...(c.hydrotolerance?{hydrotolerance:c.hydrotolerance}:{}),
      ...(c.elasticTouch?{elasticTouch:c.elasticTouch}:{}),
      ...(c.wildMovement?{wildMovement:c.wildMovement}:{}),
      ...(c.pointChannel?{pointChannel:c.pointChannel}:{}),
      ...(c.physicalRounds?{physicalRounds:{kind:c.physicalRounds,start:now,rounds:c.duration,
        processed:0,force:c.fa,level:c.reviewedLevel,harmony:c.harmony,
        ...(c.crystalPulse?{crystalPulse:c.crystalPulse,crystalFailures:0}:{}),leadAttack:c.leadAttack,castId:requestId,whisper:[...whisper],breath:0,note:c.effectNote}}:{}),
      ...(c.endWhenAsleep?{endWhenAsleep:true}:{}),
      ...(c.blindness?{blindness:c.blindness}:{}),
      ...(c.sizePotion?{sizePotion:c.sizePotion}:{}),
      ...(c.sizePotionPending?{sizePotionPending:c.sizePotionPending}:{}),
      ...(c.potionEmotion?{potionEmotion:true}:{}),
      ...(c.projectionWake?{projectionWake:true}:{}),
      ...(c.ambush?{ambush:c.ambush}:{}),
      ...(c.soundListener?{soundListener:c.soundListener}:{}),
      ...(c.fascination?{fascination:c.fascination}:{}),
      ...(c.seduction?{seduction:c.seduction}:{}),
      ...(c.odorField?{odorField:c.odorField}:{}),
      ...(c.pressureField?{pressureField:c.pressureField}:{}),
      ...(c.badLuck?{badLuck:c.badLuck}:{}),
      ...(c.badLuckPending?{badLuckPending:c.badLuckPending}:{}),
      ...(c.odorTrance?{odorTrance:c.odorTrance,odorTranceToken:c.odorTranceToken}:{}),
      ...(c.tension?{tension:{...c.tension,whisper:[...whisper]}}:{}),
      ...(c.tensionFatigue?{tensionFatigue:c.tensionFatigue}:{}),
      ...(c.useActionLabel?{useActionLabel:c.useActionLabel}:{}),
      ...(c.reflection?{reflection:c.reflection}:{}),
      ...(c.spectralExposure?{spectralExposure:c.spectralExposure}:{}),
      ...(c.spiritMood?{spiritMood:c.spiritMood}:{}),
      ...(c.spellWard?{spellWard:c.spellWard}:{}),
      ...(c.potionPhysicalPain?{potionPhysicalPain:true}:{}),
      ...(c.braveryWard?{braveryWard:c.braveryWard}:{}),
      ...(c.ghostDragonAura?{ghostDragonAura:c.ghostDragonAura}:{}),
      ...(c.ghostDragonPhase?{ghostDragonPhase:c.ghostDragonPhase}:{}),
      ...(c.spellVessel?{spellVessel:c.spellVessel}:{}),
      ...(c.combatRite?{combatRite:c.combatRite}:{}),
      ...(c.infernalManipulation?{infernalManipulation:c.infernalManipulation}:{}),
      ...(c.divineWrath?{divineWrath:c.divineWrath}:{}),
      ...(c.mysticPlane?{mysticPlane:c.mysticPlane}:{}),
      ...(c.pact?{pact:c.pact}:{}),
      ...(c.hawkBond?{hawkBond:c.hawkBond}:{}),
      ...(c.puppetAnimation?{puppetAnimation:c.puppetAnimation}:{}),
      ...(c.puppetSenses?{puppetSenses:c.puppetSenses}:{}),
      ...(c.guideTrance?{guideTrance:c.guideTrance}:{}),
      ...(c.campfireState?{campfireState:c.campfireState}:{}),
      ...(c.arcaneLureState?{arcaneLureState:c.arcaneLureState}:{}),
      ...(c.bodySoul?{bodySoul:c.bodySoul}:{}),
      ...(c.capturedCivilizedSoul?{capturedCivilizedSoul:c.capturedCivilizedSoul}:{}),
      ...(c.temporalTransposition?{temporalTransposition:c.temporalTransposition}:{}),
      ...(c.traditionTattooState?{traditionTattoo:c.traditionTattooState}:{}),
      ...(c.purityWard?{purityWard:c.purityWard}:{}),
      ...(c.disease?{disease:c.disease}:{}),
      ...(c.climateProtection?{climateProtection:c.climateProtection}:{}),
      ...(c.balsamRest?{balsamRest:c.balsamRest}:{}),
      ...(c.hunterReady?{hunterReady:c.hunterReady}:{}),
      ...(c.hunterScar?{hunterScar:c.hunterScar}:{}),
      ...(c.hunterPain?{hunterPain:{...c.hunterPain,start:now,done:0}}:{}),
      ...(c.rushState?{rush:c.rushState}:{}),
      ...(c.posture?{imposingPosture:{...c.posture,source:item.actor.uuid}}:{}),
      ...(c.phaseOutState?{phaseOutState:c.phaseOutState}:{}),
      ...(c.immaterialForm?{immaterialForm:c.immaterialForm}:{}),
      ...(c.frighteningGaze?{frighteningGaze:{...c.frighteningGaze,caster:item.actor.uuid,scene:context.source.parent.id,source:context.source.id,victim:token.id}}:{}),
      ...(c.attackAugment?{attackAugment:c.attackAugment}:{}),
      ...(c.attackAugment?.roundOnly&&game.combat?.started?{attackAugmentRound:{id:game.combat.id,round:game.combat.round}}:{}),
      ...(c.potionCombatId?{potionCombatId:c.potionCombatId}:{}),
      ...(c.potionTransition?{potionTransition:c.potionTransition}:{}),
      ...(c.potionCurse?{potionCurse:true}:{}),
      ...(c.nonmagicalPower?{nonmagicalPower:true}:{}),
      ...(Number.isInteger(c.reviewedLevel)?{effectLevel:c.reviewedLevel,originalUnit:c.unit??null,castWorldTime:game.time.worldTime}:{}),
      ...(Number.isInteger(context.castKarma)?{castKarma:context.castKarma}:{}),
      ...(c.affliction?{affliction:{...c.affliction,...poisonDustSchedule(c.affliction,now,whisper),nextAt:c.affliction.interval?now+c.affliction.interval:null}}:{}),
      ...(c.flightSpeed!==undefined?{flightSpeed:c.flightSpeed}:{}),
      ...(c.blocksSpells?{blocksSpells:true}:{}),
      ...(c.roarPhase?{roarPhase:c.roarPhase}:{}),
      ...(c.globalMovementBlock?{blocksMovement:{all:true}}:c.blocksMovement&&token?{blocksMovement:{tokenUuid:token.document.uuid}}:{}),
      ...(c.blocksTraining?{blocksTraining:true}:{}),
      ...(c.blocksPhysicalSkills?{blocksPhysicalSkills:true}:{}),
      ...(c.onlyInstantSpells?{onlyInstantSpells:true}:{}),
      ...(c.blocksNonphysicalSkills?{blocksNonphysicalSkills:true}:{}),
      ...(c.memoryEffect?{memoryEffect:true}:{}),
      ...(Number.isFinite(c.crystalDeadline)?{crystalDeadline:c.crystalDeadline,crystalWhisper:c.crystalWhisper}:{}),
      ...(c.perception&&token?{perception:{...c.perception,tokenId:token.id,started:now}}:{}),
      ...(c.metalKey?{metalKey:c.metalKey}:{}),
      ...(c.metalDefenseItem?{metalDefenseItem:c.metalDefenseItem}:{}),
      ...(c.elementalReceptacle?{elementalReceptacle:c.elementalReceptacle}:{}),
      ...(c.perfectionArmor?{perfectionArmor:c.perfectionArmor}:{}),
      ...(c.magmaWeapon?{magmaWeapon:c.magmaWeapon}:{}),
      ...(c.sensoryState?{sensoryState:c.sensoryState}:{}),
      ...(c.sensoryLink?{sensoryLink:c.sensoryLink}:{}),
      ...(c.memoryStunOf?{memoryStunOf:c.memoryStunOf}:{}),
      ...(c.mysticRootEF?{mysticRootEF:c.mysticRootEF}:{}),
      ...(c.influenceSkill?{influenceSkill:c.influenceSkill}:{}),
      ...(context.dailyResistance?{dailyResistance:context.dailyResistance}:{}),
      ...(context.telekinesis?{telekinesis:context.telekinesis}:{}),
      ...(context.animalBond?{animalBond:context.animalBond}:{}),
      ...(c.animalTraining?{animalTraining:c.animalTraining}:{}),
      ...(context.animalDomination?{animalDomination:context.animalDomination}:{}),
      ...(context.wildWard?{wildWard:context.wildWard}:{}),
      ...(context.wildBlessing?{wildBlessing:context.wildBlessing}:{}),
      ...(context.wildExhaustion?{wildExhaustion:context.wildExhaustion}:{}),
      ...(context.bloodFury?{bloodFury:context.bloodFury}:{}),
      ...(context.wildFrenzy?{wildFrenzy:context.wildFrenzy}:{}),
      ...(context.wildFatigue?{wildFatigue:context.wildFatigue}:{}),
      ...(context.enmityPartner?{enmityPartner:context.enmityPartner}:{}),
      ...(c.blockCombatRound?{blockCombatRound:c.blockCombatRound}:{}),
      ...(c.highestTierOnly?{reviewedTier:c.reviewedLevel}:{}),
      ...(c.blocksWeaponAttacks?{blocksWeaponAttacks:true}:{}),
      ...(c.uses?{remainingUses:c.uses,totalUses:c.uses,usesKeepEffect:c.usesKeepEffect}:{}),
      ...(c.insight?{insight:c.insight}:{}),
      ...(c.predator?{predator:c.predator}:{}),
      ...(c.assimilationLink?{assimilationLink:c.assimilationLink}:{}),
      ...(c.copiedSpell?{copiedSpell:c.copiedSpell}:{}),
      ...(c.ancestralTrainingState?{ancestralTrainingState:c.ancestralTrainingState}:{}),
      ...(c.spiritTrainingState?{spiritTrainingState:c.spiritTrainingState}:{}),
      ...(context.assimilated?{assimilated:context.assimilated}:{}),
      ...(context.providential?{providential:context.providential}:{}),
      ...(context.dream?{dream:context.dream}:{}),
      ...(context.legend?{legend:context.legend}:{}),
      ...(context.battleVision?{battleVision:context.battleVision}:{}),
      ...(context.scenePoint?{scenePoint:context.scenePoint}:{}),
      ...(c.illusion?{illusion:{...c.illusion,sourceTokenId:token.id}}:{}),
      ...(context.naturalTrap?{naturalTrap:context.naturalTrap}:{}),
      ...(context.terrainZone?{terrainZone:context.terrainZone}:{}),
      ...(c.spellWall?{spellWall:c.spellWall}:{}),
      ...(c.prisonShell?{prisonShell:c.prisonShell}:{}),
      ...(c.demonicPrison?.container?{demonicPrison:c.demonicPrison}:{}),
      ...(c.demonicRage?{demonicRage:c.demonicRage}:{}),
      ...(c.shadowSubject?{shadowSubject:c.shadowSubject}:{}),
      ...(c.prisonFatigue?{prisonFatigue:true}:{}),
      ...(c.mysticDuet?{mysticDuet:c.mysticDuet}:{}),
      ...(c.griefBattle?{griefBattle:c.griefBattle}:{}),
      ...(c.griefMourning?{griefMourning:c.griefMourning}:{}),
      ...(c.lycanthropyStamp?{lycanthropy:c.lycanthropyStamp}:{}),
      ...(c.deathSonnet?{deathSonnet:c.deathSonnet}:{}),
      ...(c.deathSonnetSense?{deathSonnetSense:c.deathSonnetSense}:{}),
      ...(c.ancestralTotem?{ancestralTotem:c.ancestralTotem}:{}),
      ...(c.totemOrigin?{totemOrigin:c.totemOrigin}:{}),
      ...(c.iconBattle?{iconBattle:c.iconBattle}:{}),
      ...(c.martyrdomState?{martyrdom:c.martyrdomState}:{}),
      ...(c.runeBook?{runeBook:c.runeBook}:{}),
      ...(c.spirits?{spirits:c.spirits}:{}),
      ...(c.pyromancyState?{pyromancy:c.pyromancyState}:{}),
      ...(c.witchMalady?{witchMalady:c.witchMalady}:{}),
      ...(c.weedsSense?{weedsSense:c.weedsSense}:{}),
      ...(c.naturalFusionState?{naturalFusion:c.naturalFusionState}:{}),
      ...(c.animalMimicState?{animalMimic:c.animalMimicState}:{}),
      ...(c.counterTotem?{counterTotem:c.counterTotem}:{}),
      ...(c.primordialSpheres?{primordialSpheres:c.primordialSpheres}:{}),
      ...(c.serenity?{serenity:c.serenity}:{}),
      ...(c.zoophagyGrant?{zoophagyGrant:c.zoophagyGrant}:{}),
      ...(c.bloodRitualStats?{bloodRitualStats:c.bloodRitualStats}:{}),
      ...(c.creatureVital?{creatureVital:c.creatureVital}:{}),
      ...(c.astralEthereal?{astralEthereal:true}:{}),
      ...(c.mortalBond?{mortalBond:c.mortalBond}:{}),
      ...(c.reciprocityOrigin?{reciprocityOrigin:c.reciprocityOrigin}:{}),
      ...(c.reciprocityTarget?{reciprocityTarget:c.reciprocityTarget,reciprocitySource:c.reciprocitySource}:{}),
      ...(c.venomRank?{venomRank:c.venomRank}:{}),
      ...(c.wardRadius?{wardRadius:c.wardRadius}:{}),
      ...(c.antiRadius||c.antiSubject?{antimagic:{radius:c.antiRadius??0,level:c.reviewedLevel}}:{}),
      ...(c.pointConflictRange?{pointConflictRange:c.pointConflictRange}:{}),
      ...(c.useRechargeSeconds?{useRechargeSeconds:c.useRechargeSeconds}:{}),
      ...(c.recordGroup?{recordGroup:c.recordGroup,recordOwner:item.actor.uuid}:{}),
      ...(c.gemPhase==="prepare"?{preparedGem:c.gemName,gemLevel:c.reviewedLevel}:{}),
      ...(c.karmaFromUse?{karmaFromUse:c.karmaFromUse}:{}),
      ...(c.endOnMovement?{endOnMovement:{sceneId:token.document.parent.id,tokenId:token.id}}:{}),
      ...(c.parasiteTrial?{parasiteTrialId:requestId}:{}),
      ...(c.trackMark?{trackMark:c.trackMark}:{}),
      ...(c.arcaneTattoo?{arcaneTattoo:c.arcaneTattoo}:{}),
      ...(c.amulet?{amulet:c.amulet}:{}),
      ...(c.domeState?{dome:c.domeState}:{}),
      ...(c.weatherOrigin?{weatherOrigin:c.weatherOrigin}:{}),
      ...(c.darkFieldOrigin?{darkFieldOrigin:c.darkFieldOrigin}:{}),
      ...(c.nightmares?{nightmares:true}:{}),
      ...(c.perceptionModifier?{perceptionModifier:c.perceptionModifier}:{}),
      ...(c.wakeByDamage?{wakeByDamage:true}:{}),
      ...(c.song&&c.duration>20?{song:{id:requestId,sourceId:context.source.id,sceneId:context.source.parent.id,targetId:token.id,minimumEnd:now+300}}:{}),
      ...(c.songChannel?{songChannel:c.songChannel}:{}),
      ...(c.sphere?{karmaSphere:{balance:c.amount,decay:c.sphere.decay,started:now}}:{}),
      ...(c.tetherRange?{tether:{range:c.tetherRange,sceneId:context.source.parent.id,sourceId:context.source.id,targetId:token.id,keepAcrossScenes:c.tetherKeepAcrossScenes,sourceActor:context.source.actor?.uuid,targetActor:actor.uuid}}:{}),
      ...(c.controlKind?{controlKind:c.controlKind,controller:item.actor.uuid}:{}),
      ...(c.necrocontrol?{necrocontrol:true}:{}),
      ...(c.ritualSubject?{ritualSubject:c.ritualSubject}:{}),
      ...(c.recordingSeconds?{recordingSeconds:c.recordingSeconds}:{}),
      ...(c.spiritImbuement?{spiritImbuement:c.spiritImbuement}:{}),
      ...(c.heroicBloodState?{heroicBloodState:c.heroicBloodState}:{}),
      ...(c.hiddenWealth?{hiddenWealth:c.hiddenWealth}:{}),
      ...(c.manaDrainState?{manaDrainState:c.manaDrainState}:{}),
      ...(c.ominousObject?{ominousObject:c.ominousObject}:{}),
      ...(c.ominousExposure?{ominousExposure:c.ominousExposure}:{}),
      ...(c.warPaintState?{warPaintState:c.warPaintState}:{}),
      ...(c.warCry?{warCry:c.warCry}:{}),
      ...(c.battleGrant?{battleGrant:c.battleGrant}:{}),
      ...(c.uncreationCombatId?{uncreationCombatId:c.uncreationCombatId}:{}),
      ...(c.armamentState?{conjuredWeapon:c.armamentState}:{}),
      ...(c.honorOathState?{honorOath:c.honorOathState}:{}),
      ...(c.boundHonorRelic?{honorBond:c.boundHonorRelic}:{}),
      ...(c.combatLimitRounds?{combatLimitRounds:c.combatLimitRounds,combatSpellLimit:fight}:{}),
      ...(c.usesExhaustedLabel?{usesExhaustedLabel:c.usesExhaustedLabel}:{}),
      ...(c.useKey?{useKey:c.useKey}:{}),
      ...(c.meal?{meal:c.meal}:{}),
      ...(c.protectionPool?{protectionPool:{...c.protectionPool,remaining:c.protectionPool.max}}:{}),
      ...(c.incomingAttackPenalty?{incomingAttackPenalty:c.incomingAttackPenalty}:{}),
      ...(c.opposedSkill?{opposedSkill:{...c.opposedSkill,sourceActor:item.actor.uuid}}:{}),
      ...(c.skillDifficulty?{skillDifficulty:c.skillDifficulty}:{}),
      ...(c.attributeRecovery?{attributeRecovery:c.attributeRecovery}:{}),
      ...(c.ritualRequest?{ritualRequest:c.ritualRequest}:{}),
      ...(c.catalogueAfter?{catalogueAfter:c.catalogueAfter}:{}),
      bonuses:bonusEntries(c),
      ...(c.distortion?{distortion:c.distortion}:{}),
      ...(c.iceExecution?{iceExecution:true}:{}),
      ...(c.creatureState?{creatureState:creatureStateData(c.creatureState,now)}:{}),
      ...(c.morph?{morph:c.morph}:{}),
      ...(c.skillCopies?{skillCopies:c.skillCopies}:{}),
      ...(c.karmaSeedBed?{karmaSeedBed:c.karmaSeedBed}:{}),
      ...(c.karmaInterference?{karmaInterference:karmaInterference(c.karmaInterference,{source:context.source,castId:requestId})}:{}),
      ...(c.craftwork?{craftwork:c.craftwork}:{}),
      ...(c.socialGlow?{socialGlow:c.socialGlow}:{}),
      ...(c.socialGlowLink?{socialGlowLink:c.socialGlowLink}:{}),
      ...(c.misshapenWeapon?{misshapenWeapon:c.misshapenWeapon}:{}),
      ...(c.weaponEnchantment?{weaponEnchantment:c.weaponEnchantment}:{}),
      ...(c.bloodCurseHit?{bloodCurseHit:c.bloodCurseHit}:{}),
      ...(c.darkMagicAttack?{darkMagicAttack:c.darkMagicAttack}:{}),
      ...(c.killFrenzy?{killFrenzy:c.killFrenzy}:{}),
      ...(c.killFrenzyGrant?{killFrenzyGrant:c.killFrenzyGrant}:{}),
      ...(c.necropotency?{necropotency:c.necropotency}:{}),
      temporaryEH:c.temporaryEH>0?{amount:c.temporaryEH,grantId:requestId,...(c.recoverableEH?{recoverable:true}:{}),...(c.strictTemporaryEH?{strict:true}:{})}:null,
      temporaryEF:c.temporaryEF>0?{amount:c.temporaryEF,grantId:requestId,...(c.strictTemporaryEF?{strict:true}:{}),...(c.recoverableEF?{recoverable:true}:{})}:null,
      endedByRM:false,visualId:null,recurringRM:null,invisible:c.invisible===true,adjustments:{combat:adjustmentFor(c,'combat'),skill:adjustmentFor(c,'skill')},transformationId:c.transform?transformationState(token.document)?.id:null,
      ...schedule}}}};
  if(['L','M','P'].includes(c.defenseCategory))for(const kind of ['d_passiva','d_ativa'])
    data.changes.push({key:'system.'+kind+'.categoria',mode:5,value:c.defenseCategory,priority:31});
  if(c.naturalArmorDefense){
    const {category,value}=c.naturalArmorDefense;
    const agility=Number(actor.system.atributos?.AGI)||0;
    for(const [kind,score] of [['d_passiva',value],['d_ativa',value+agility]]){
      data.changes.push({key:'system.'+kind+'.categoria',mode:5,value:category,priority:30});
      data.changes.push({key:'system.'+kind+'.valor',mode:5,value:String(score),priority:30});
    }
  }
  if(c.prisonShell){
    for(const defense of ['d_passiva','d_ativa']){
      data.changes.push({key:'system.'+defense+'.categoria',mode:5,value:'P',priority:60});
      data.changes.push({key:'system.'+defense+'.valor',mode:5,value:String(c.prisonShell.defense),priority:60});
    }
    data.changes.push({key:'system.peso',mode:2,value:String(c.prisonShell.weight),priority:20});
  }
  if(c.sizePotion?.shrinkEF)data.changes.push({
    key:'system.ef'+(actor.type==='NPC'?'_npc':'')+'.max',mode:2,value:String(-c.sizePotion.shrinkEF),priority:20
  });
  if(c.defenseAdjustment)for(const key of ['system.d_ativa.valor','system.d_passiva.valor'])
    data.changes.push({key,mode:2,value:String(c.defenseAdjustment),priority:20});
  if(c.vbOverride)for(const key of ['system.vb','system.v_base'])
    data.changes.push({key,mode:5,value:String(c.vbOverride),priority:30});
  if(context.bloodFury)data.changes.push({key:'system.vb',mode:2,value:'4',priority:20});
  if(c.distortion)data.changes.push(...distortionAttributeChanges(c));
  for(const {attribute,points} of c.bloodRitualStats??[])data.changes.push({key:'system.atributos.'+attribute,mode:2,value:String(points),priority:20});
  if(c.spiritPassive){
    if(['L','M','P'].includes(c.spiritPassive.category))data.changes.push({key:'system.d_ativa.categoria',mode:5,value:c.spiritPassive.category,priority:65});
    if(Number.isFinite(Number(c.spiritPassive.value)))data.changes.push({key:'system.d_ativa.valor',mode:5,value:String(c.spiritPassive.value),priority:65});
  }
  for(const [attribute,value] of Object.entries(c.spiritAttributes??{}))data.changes.push({key:'system.atributos.'+attribute,mode:5,value:String(value),priority:60});
  if(c.intPenalty)data.changes.push({key:'system.atributos.INT',mode:2,value:String(c.intPenalty),priority:20});
  if(c.initiativeModifier)data.changes.push({key:'system.iniciativa',type:'add',mode:2,value:String(c.initiativeModifier),priority:20});
  if(c.resistanceModifier)for(const key of ['system.rm','system.rf'])
    data.changes.push({key,type:'add',mode:2,value:String(c.resistanceModifier),priority:20});
  if(context.battleVision)data.changes.push({
    key:'system.iniciativa',type:'add',value:String(context.battleVision.initiative),priority:20
  });
  if(c.shieldRadius){
    data.flags[MODULE_ID].spellTimer.mysticDome={tokenUuid:token.document.uuid,radius:c.shieldRadius,enabled:item.getFlag(MODULE_ID,'interceptArea')!==false};
    const visual=animationConfiguration(item);
    if(visual.enabled&&visual.automatic){
      data.flags[MODULE_ID].spellTimer.shieldVisual={tokenUuid:token.document.uuid,radius:c.shieldRadius,
        config:{...visual,mode:'targets',timeMode:'calendar'}};
    }
  }
  if(context.endsAt)data.flags[MODULE_ID].spellTimer.endsAt=context.endsAt;
  const existing=actor.effects.find(e=>{const timer=e.getFlag(MODULE_ID,'spellTimer');return c.useKey?timer?.useKey===c.useKey:timer?.source===item.uuid&&timer.markerKey===c.markerKey;});
  if(existing&&c.highestTierOnly&&!existing.disabled){
    const current=existing.getFlag(MODULE_ID,"spellTimer");
    if(!current.expired&&current.endsAt>now&&current.reviewedTier>c.reviewedLevel)return false;
  }
  if(existing){
    // Renovar zera o histórico de turnos e a ligação ao visual anterior.
    data.flags={...existing.flags,[MODULE_ID]:{...existing.flags?.[MODULE_ID],...data.flags[MODULE_ID]}};
    await existing.update(data,{recursive:false});
  }else await actor.createEmbeddedDocuments('ActiveEffect',[data]);
  if(!context.indicatorOnly)await syncTemporaryEH(actor);
  return true;
}

export async function recordCompendiumDuration(item,c,level) {
  if(c.enabled||!c.compendiumTimer||!item.actor?.isOwner||secondsFor(c)>365*86400)return;
  const notice={effectName:`Duração · ${item.name}`,duration:c.duration,unit:c.unit};
  const delay=preparationSeconds(item,level,c);
  const active={...notice,reviewedLevel:level||1};
  const start=delay?{effectName:'Em preparação · '+item.name,effectNote:'A duração começa ao fim da evocação.',reviewedLevel:level||1,markerKey:'preparo-nativo',catalogueAfter:{...active,duration:secondsFor(c),unit:'seconds',nativeVisual:{scene:canvas.scene?.id,source:item.actor.getActiveTokens()?.[0]?.id,targets:[...game.user.targets].map(t=>t.id)}},duration:delay,unit:'seconds'}:active;
  await applyMarker(item.actor,item,start,null,null,[],{indicatorOnly:true});
}

async function consumeAmmoOnce(item) {
  if(item.type!=='Combate'||Number(item.system.municao)<=0)return;
  const spent=item.system.tipo===''?Math.max(0,Number(item.system.nivel)||0):1;
  const scope='tagmar-ammu-nation',pool=item.actor.getFlag(scope,'municoes');
  const selected=item.actor.getFlag(scope,item.name);
  if(game.modules.get(scope)?.active&&Array.isArray(pool)&&pool.some(p=>p.nome===selected)){
    const next=pool.map(p=>p.nome===selected?{...p,quant:Math.max(0,Number(p.quant)-spent)}:p);
    await item.actor.setFlag(scope,'municoes',next);
    const quantity=next.find(p=>p.nome===selected).quant;
    const updates=item.actor.items.filter(i=>i.type==='Combate'&&item.actor.getFlag(scope,i.name)===selected)
      .map(i=>({_id:i.id,'system.municao':quantity}));
    if(updates.length)await item.actor.updateEmbeddedDocuments('Item',updates);
  }else await item.update({'system.municao':Math.max(0,Number(item.system.municao)-spent)});
}

export async function expireMarkers() {
  if(primaryGM()?.id!==game.user.id)return;
  const tagmarTime=calendarNow(game);
  const actors=new Map(game.actors.map(a=>[a.uuid,a]));
  for(const scene of game.scenes)for(const token of scene.tokens)if(!token.actorLink&&token.actor)actors.set(token.actor.uuid,token.actor);
  for(const actor of actors.values()){
    if(tattooTimeStops(actor))continue;
    for(const effect of actor.effects){
      const state=effect.getFlag(MODULE_ID,"spellTimer");
      if(state?.physicalRounds&&!effect.disabled)try{await resolvePhysicalRounds(actor,effect,applyMarker);}
      catch(error){console.error('Tagmar FX | RF por rodada',error);ui.notifications.warn('Confira a RF de '+actor.name+': '+error.message);}
      if(Number.isFinite(state?.recurringRM?.timedStart))try {
        await repeatTimedMentalResistance(actor,effect,state.clock==="world"?game.time.worldTime:tagmarTime);
      }catch(error){console.error("Tagmar FX | RM por rodada",error);ui.notifications.warn("Confira a RM de "+actor.name+": "+error.message);}
      if(Number.isFinite(state?.crystalDeadline))await checkCrystalDeadline(actor,effect,state,state.clock==="world"?game.time.worldTime:tagmarTime);
      if(state?.iceExecution)await resolveIceExecution(actor,effect,state,state.clock==='world'?game.time.worldTime:tagmarTime);
      if(state?.creatureState)await advanceCreatureState(actor,effect,state,state.clock==='world'?game.time.worldTime:tagmarTime,applyMarker);
      if(state?.badLuckPending)await advanceBadLuck(effect,state,applyMarker);
      if(state?.morph)await advanceMorph(effect,state,state.clock==='world'?game.time.worldTime:tagmarTime);
      if(state?.socialGlow)await advanceEsplendor(effect,state,state.clock==='world'?game.time.worldTime:tagmarTime,applyMarker);
      if(state?.potionTransition)await advancePotionSleep(actor,effect,state,state.clock==="world"?game.time.worldTime:tagmarTime,applyMarker);
      if(state?.balsamRest)await finishBalsam(actor,effect,state,state.clock==='world'?game.time.worldTime:tagmarTime);
      if(state?.hunterPain)await advanceHunterPain(actor,effect,state,state.clock==='world'?game.time.worldTime:tagmarTime);
      if(state?.affliction)await advanceAffliction(actor,effect,state,state.clock==="world"?game.time.worldTime:tagmarTime,applyMarker);
    }
    const expired=actor.effects.filter(e=>{const f=e.getFlag(MODULE_ID,'spellTimer');const now=f?.clock==='world'?game.time.worldTime:tagmarTime;return f&&!f.expired&&Number.isFinite(f.endsAt)&&Number.isFinite(now)&&now>=f.endsAt;});
    for(const effect of expired){
      const state=effect.getFlag(MODULE_ID,"spellTimer");
      if(state.ritualRequest){
        const message=game.messages.get(state.ritualRequest);
        if(message?.getFlag(MODULE_ID,'castRequest')?.status==='preparing'){
          ritualStartTimes.set(message.id,state);
          try{await completeCastRequest(message,true);}
          catch(error){await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'interrupted',content:'<p>Evocação interrompida: '+esc(error.message)+'</p>'});}
          finally{ritualStartTimes.delete(message.id);}
        }
        await effect.delete();continue;
      }
      if(state.catalogueAfter){
        const item=await fromUuid(state.source),now=state.clock==='world'?game.time.worldTime:tagmarTime;
        const until=state.endsAt+state.catalogueAfter.duration;
        if(item&&until>now){
          await applyMarker(actor,item,state.catalogueAfter,null,null,[],{clock:state.clock,endsAt:until,indicatorOnly:true});
          if(state.catalogueAfter.nativeVisual)Hooks.callAll('tagmar_ritualVisual',item,state.catalogueAfter.nativeVisual);
        }
        await effect.delete();continue;
      }
      if(!effect.disabled&&state.attributeRecovery)await startAttributeRecovery(effect,state,state.endsAt);
      if(!effect.disabled&&state.magmaWeapon)await reduceWeaponToAsh(actor,effect,state);
      if(!effect.disabled&&!effect.isSuppressed&&state.sizePotionPending)await finishSizePotion(actor,effect,state,applyMarker);
      if(state.sizePotion)await clearSizePotion(effect,state);
      if(!effect.disabled&&!effect.isSuppressed&&state.projectionWake)await finishPotionProjection(actor,effect,state,applyMarker);
      if(!effect.disabled&&!effect.isSuppressed&&state.tension)try{await finishTension(actor,effect,state,applyMarker);}
      catch(error){console.error('Tagmar FX | Tensão',error);ui.notifications.warn(error.message);}
      await effect.update({disabled:true,...invisibilityChange(effect,false),[`flags.${MODULE_ID}.spellTimer.expired`]:true});
    }
    if(expired.length)await syncTemporaryEH(actor);
    await pruneConjuredWeapons(actor);
  }
}

function checkPlacedAreaRange(config,token,origin,scene) {
  if(config.fireballLevel&&config.limitRange===false)return;
  const center=token?.center;
  if(!config.fireballLevel&&config.targetMode!=='placed-area')return;
  const scale=scene.grid.size/scene.grid.distance;
  if(!center||!Number.isFinite(scale)||scale<=0)throw Error('Confira a escala da cena para posicionar a área.');
  const meters=config.range===1.5?edgeDistance(scene,token.document,origin,{point:true}):Math.hypot(center.x-origin.x,center.y-origin.y)/scale;
  if(meters>config.range+0.001/scale)
    throw Error('O centro da área deve estar a até '+config.range+' metros do evocador.');
}

function validateBeamTargets(config,beamTargets,targetIds) {
  if(!config.beamCount)return;
  if(!Array.isArray(beamTargets)||beamTargets.length!==config.beamCount||beamTargets.some(id=>!targetIds.includes(id)))
    throw Error('Escolha um alvo marcado para cada feixe.');
}

function healingCooldownRemaining(actor,key,calendar,worldTime){
  const recorded=actor.getFlag(MODULE_ID,key);
  if(!recorded)return 0;
  const hasCalendar=calendar!==null&&recorded.calendar!==null;
  return (hasCalendar?recorded.calendar-calendar:recorded.world-worldTime);
}

function fireballAnimation(item,animation) {
  if(item.getFlag(MODULE_ID,'jb2aFx')?.enabled===false)return animation;
  return {...animation,enabled:true,file:'jb2a.fireball.explosion.orange',mode:'area',timeMode:'animation'};
}

const ritualStartTimes=new Map();
async function completeCastRequest(message,resuming=false){
      await resolveRequest(message,resuming);
      if(message.getFlag(MODULE_ID,'castRequest')?.status==='preparing')return;
      await completeNaturalPair(message);
      if(message.getFlag(MODULE_ID,'castRequest')?.status==='done'){
        const itemUuid=message.getFlag(MODULE_ID,'castRequest').itemUuid;
        if(itemUuid)await finishIntensification(message,await fromUuid(itemUuid));
      }
      if(message.getFlag(MODULE_ID,'castRequest')?.status==='done'||!game.messages.has(message.id))await endNymphInvisibility(message);
      await consumeAscendedPower(message);
      await rememberBardCast(message);
      try{await observeReproducibleCast(message);}
      catch(error){console.warn('Tagmar FX | resíduo de magia',error);}

}

export async function resolveRequest(message,resuming=false) {
  if(primaryGM()?.id!==game.user.id)return;
  const request=message.getFlag(MODULE_ID,'castRequest');if(request?.status!==(resuming?'preparing':'pending'))return;
  const sender=game.users.get(message.author?.id??message.user?.id);
  let item=await fromUuid(request.itemUuid);
  if(request.kind==='campfire-figure-action'){
    await campfireAction({item,sender,request,message});
    return;
  }
  if(request.kind==='campfire-plain-powder'){
    await usePlainCampfirePowder({item,sender,request,message});
    return;
  }
  if(request.kind==='witnessed-transposition'){
    await transposeWitnessed({item,sender,request,message});
    return;
  }
  if(request.kind==='choose-uncertain-aid'){
    await chooseAid({item,sender,request,message,applyMarker});
    return;
  }
  if(request.kind==='release-tattoo-animal'){
    await releaseTattoo(item,sender,request,message);
    return;
  }
  if(request.kind==='revised-shape-action'){
    await changeRevisedShape(item,sender,request,message,applyMarker);
    return;
  }
  if(request.kind==='lycanthropy-stress'){
    await lycanthropyStress(item,sender,request,message);
    return;
  }
  if(request.kind==='totem-ancestral-control'){
    await controlTotem({item,sender,request,message});
    return;
  }
  if(request.kind==='holy-icon-action'){
    await holyIconAction({item,sender,request,message,applyMarker});
    return;
  }
  if(request.kind==='runic-control'){
    await controlRunes({item,sender,request,message});
    return;
  }
  if(request.kind==='spirit-confinement'){
    await confineSpirits({item,sender,request,message,applyMarker});
    return;
  }
  if(request.kind==='pyromancy-action'){
    await pyroAction({item,sender,request,message});
    return;
  }
  if(request.kind==='destructive-field-action'){
    await destructiveFieldAction({item,sender,request,message,applyMarker});
    return;
  }
  if(request.kind==='natural-fusion-action'){
    await naturalFusionAction(item,sender,request,message);
    return;
  }
  if(request.kind==='end-animal-mimic'){
    await endAnimalMimic(item,sender,request,message);
    return;
  }
  if(request.kind==='mark-divine-ground'){
    await markDivineGround(request,message,sender,applyMarker);
    return;
  }
  if(request.kind==='counter-totem-action'){
    await prepareTotemAction(item,sender,request,message);
    return;
  }
  if(request.kind==='primordial-spheres-action'){
    await resolveSpheresAction(item,sender,request,message);
    return;
  }
  if(request.kind==='creature-vital-end'){
    if(!sender)throw Error('Solicitação sem autor.');
    await endCreatureVital(message,sender,request);
    return;
  }
  if(request.kind==='mind-story-action'){
    if(!sender)throw Error('Solicitação sem autor.');
    await resolveMindAction(message,sender,request,applyMarker);
    return;
  }
  if(request.kind==='natural-sanctuary-action'){
    if(!sender)throw Error('Solicitação sem autor.');
    await resolveSanctuaryAction(message,sender,request);
    return;
  }
  if(request.kind==='natural-cancel'||request.kind==='cambu-answer'){
    if(!sender)throw Error('Solicitação sem autor.');
    await resolveRitualAction(message,sender,request);
    return;
  }
  if(request.kind==='mortal-message'||request.kind==='mortal-vision'){
    if(!sender)throw Error('Solicitação sem autor.');
    await resolveMortalBondAction(message,sender,request);
    return;
  }
  if(request.kind==="potionDose"){
    if(!sender)throw Error("Poção indisponível.");
    await resolvePotionDose(item,message,sender,applyMarker);
    return;
  }
  if(!sender||!item?.actor||!item.actor.testUserPermission(sender,'OWNER')||!['Magia','Combate','Tecnica_Combate'].includes(item.type))throw Error('Solicitação sem permissão sobre o evocador.');
  ensureRepertoire(item);
  assertPhaseItemUse(item);
  assertLycanthropicUse(item,request.targets);
  if(!canUsePerfectedItem(item))throw Error('Este item aperfeiçoado é de uso exclusivo do sacerdote.');
  if(request.kind==='odor-control'){
    await controlOdor(item,request.action,message,applyMarker);
    return;
  }
  if(request.kind==='sound-control'){
    const scene=game.scenes.get(request.sceneId),source=scene?.tokens.get(request.sourceId);
    const active=noiseFor(item,scene,source?.object);
    if(!active||source?.actor?.uuid!==item.actor.uuid||!['stop','adjust'].includes(request.noiseAction))
      throw Error('Confira o ruído ativo deste evocador.');
    await resolveNoise({item,c:{soundField:{kind:active.kind}},scene,source,request,record:request.record,message,applyMarker});
    return;
  }
  if(request.kind==='tactical-action'){
    const scene=game.scenes.get(request.sceneId),source=scene?.tokens.get(request.sourceId);
    if(!source?.object||source.actor?.uuid!==item.actor.uuid||scene.id!==canvas.scene?.id||!Array.isArray(request.targets))
      throw Error('Confira o token do evocador e a cena.');
    const config={targetMode:'targets',minTargets:1,maxTargets:Infinity,range:30};
    const ids=reviewedTargets(config,source.object,[...new Set(request.targets)].map(id=>canvas.tokens.get(id)),scene);
    if(ids.some(id=>!scene.tokens.get(id)?.actor))throw Error('Marque presas com ficha nesta cena.');
    const result=await resolveTacticalAction({item,source,scene,targets:ids.map(id=>scene.tokens.get(id)),request:request.action,message});
    await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>'+esc(result).replaceAll('\n','<br>')+'</p>'});
    return;
  }
  if(request.kind==='karma-interference-chat'){
    if(item.type!=='Magia'||(!interferenceMarks(item.actor).length&&!availableSeedBed(item.actor)&&!activeDuet(item.actor))||reviewedTiers(item)||fieldTiers(item)||fireballTiers(item)||castConfiguration(item).enabled)
      throw Error('Evocação nativa sob interferência indisponível.');
    checkBlockedUse(item);
    const native=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
    const cost=fxKarmaCost(native,item,request.effectLevel,request.karmaSpent);
    cost.paymentMode=request.paymentMode??cost.paymentMode;
    const status='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[status]:'running'});
    try{
      if(await resistManaDisturbance(item,message)){
        const surcharge=karmaSurcharge(item.actor,cost.effectLevel);
        await payFxKarma(item.actor,cost);
        await item.magiaToChat(request.effectLevel,{...cost,spent:cost.spent+surcharge});
        await message.update({[status]:'done',content:'<p>Evocação concluída · Karma extra: '+surcharge+(cost.seedDraw?' · Muda de Karma: '+cost.seedDraw:'')+'.</p>'});
      }else await message.update({[status]:'done',content:'<p>Roubar Energia interrompeu a evocação.</p>'});
    }catch(error){await message.update({[status]:'interrupted'});throw error;}
    return;
  }
  if(request.kind==='prepaid-chat'){
    const effect=prepaidCopy(item);
    if(!effect||!copiedLevels(item).includes(request.effectLevel))throw Error('A cópia expirou ou não tem usos disponíveis.');
    checkBlockedUse(item);
    const native=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
    const cost=fxKarmaCost(native,item,request.effectLevel,request.effectLevel);
    await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'running'});
    try{
      await payFxKarma(item.actor,cost);
      await item.magiaToChat(request.effectLevel,cost);
      await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>Usada uma evocação da reserva de Karma.</p>'});
    }catch(error){
      await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(request.kind==='assimilation-copy'){
    const link=assimilationLink(item);
    if(!link||link.id!==request.linkId)throw Error('O elo informado já foi encerrado.');
    if(request.observed!==true)throw Error('Confirme que as evocações aconteceram durante o elo.');
    const names=await resolveAssimilatedCopies(item,link,request.copies,message,applyMarker);
    await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>Magias assimiladas: '+names.map(esc).join(', ')+'.</p>'});
    return;
  }
  const copied=copiedLevels(item);
  if(copied&&(!copied.includes(request.effectLevel??request.reviewedLevel)||request.karmaSpent===undefined&&!freeCopiedPower(item)))
    throw Error('Este efeito copiado já expirou ou foi usado.');
  if(!isInnateField(item)&&!isMudRegeneration(item)&&!isMagmaRegeneration(item))checkBlockedUse(item);
  if(request.kind!=='peace-preflight'&&!isInnateField(item)&&!isMudRegeneration(item)&&!isMagmaRegeneration(item))
    checkSubmergedUse(item,{declared:request.hydroDeclared,authoritative:true});
  const conjuration=activeConjuration(item);
  if(request.kind==='peace-preflight'){
    const scene=game.scenes.get(request.sceneId);
    await resolvePeacePreflight(item,scene,scene?.tokens.get(request.sourceId),request,message);
    return;
  }
  if(request.kind==='field'){
    const scene=game.scenes.get(request.sceneId),source=scene?.tokens.get(request.sourceId);
    if(!source?.actor||source.actor.uuid!==item.actor.uuid)throw Error('Token do evocador não corresponde à ficha.');
    await resolveFieldCast(item,source,scene,request,message,applyMarker,async({target,rule})=>{
      if(rule.innate)return true;
      const blocked=await enforcePeace(scene,source,target?[target]:[],{spell:true,attack:rule.blind>0,whisper:message.whisper});
      return blocked.size===0;
    });
    return;
  }
  const tiers=fireballTiers(item);
  if(tiers&&!tiers.includes(request.fireballLevel))throw Error('Efeito de Bola de Fogo inválido.');
  const reviewed=reviewedTiers(item),level=request.reviewedLevel??request.friendshipLevel;
  if(reviewed&&(!reviewed.includes(level)||reviewedRule(item,level).manualOnly))throw Error('Efeito de magia inválido para resolução automática.');
  if(reviewed&&reviewedRule(item,level).variants&&!request.variant)throw Error('Escolha a modalidade da magia.');
  const adjusted=modulatedLevel(item,level,reviewed);
  const rule=reviewed?reviewedRule(item,adjusted,request.variant):null;
  const sensory=rule?.sensoryLimit?validateSensory(request.sensory,rule.sensoryLimit):null;
  const record=rule?reviewedRecord(rule,request.record?.subject,request.record?.trigger):null;
  validateStoredRouting(item,level??request.effectLevel,request.variant,record);
  const c=adjustIntensifiedSpell(item,castConfiguration(item,request.fireballLevel??adjusted,request.variant),level);
  if(rule?.recordSubject==='Elemento da lança'){const element=String(record?.subject??'').trim().toLocaleLowerCase('pt-BR');c.damageElement=({fogo:'fire',água:'water',agua:'water',terra:'earth',ar:'air',gelo:'cold',frio:'cold',raio:'lightning',eletricidade:'lightning',ácido:'acid',acido:'acid'})[element]??c.damageElement;}
  const delay=preparationSeconds(item,level??request.effectLevel,rule);
  if(!resuming&&delay&&!request.kind){
    const tagTime=calendarNow(game),clock=tagTime===null?'world':'tagmar';
    const end=(tagTime??game.time.worldTime)+delay;
    await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'preparing',content:'<p>'+esc(item.name)+' · Em preparação por '+preparationLabel(delay)+'. Acompanhe em Efeitos.</p>'});
    try{await applyMarker(item.actor,item,{effectName:'Em preparação · '+item.name,reviewedLevel:level||1,duration:delay,unit:'seconds',markerKey:'preparo-'+message.id,ritualRequest:message.id,effectNote:'A evocação termina ao fim desta contagem.'},null,null,[],{endsAt:end,clock,indicatorOnly:true});}
    catch(error){await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'interrupted',content:esc(error.message)});throw error;}
    return;
  }
  const encore=repeatedCastTag(item);
  if(encore&&encore.variant!==request.variant)throw Error('O Bis conserva a modalidade da primeira evocação.');
  if(request.demonManual){
    if(!rule?.allowManualObject||!demonSpell(item))throw Error('Modalidade manual inválida.');
    Object.assign(c,{demonManual:true,shape:'self',targetMode:'self'});
  }
  if(c.climateProtection)configureClimateCast(c,request.temperature);
  if(c.craftwork)prepareCraftwork(c,request.amount);
  const receptacle=elementalReceptacleBonus(item,c);
  if(receptacle&&c.damage>0)c.damage+=receptacle.damage;
  let augments=weaponAugments(item);
  const stygianAttack=isStygianTouch(item);
  const reactiveMud=isOrdinaryWeapon(item,augments)&&request.targets?.some(id=>{
    const actor=game.scenes.get(request.sceneId)?.tokens.get(id)?.actor;
    return hasMudRegeneration(actor)||magmaPower(actor)||specterPhysicalImmune(actor)||spectralOrdinaryImmunity(actor)||dragonOrdinaryImmunity(actor)||isRevenant(actor)||isSpiritFamiliar(actor)||isChronospecter(actor)||isLightningElemental(actor);
  })||item.type==='Combate'&&request.targets?.some(id=>{const target=game.scenes.get(request.sceneId)?.tokens.get(id)?.actor;return isPlanindea(target)||ghostEHOnly(target)||duneBeastPower(target)||battleBeast(target)||item.system.tipo!=='MAG'&&astralCreature(target);});
  const domeScene=item.type==='Combate'&&request.targets?.length===1?game.scenes.get(request.sceneId):null;
  const domeAttack=!!(domeScene&&crossedDome(domeScene,domeScene.tokens.get(request.sourceId),domeScene.tokens.get(request.targets[0])));
  const gaze=gazeAttack(item,domeScene?.tokens.get(request.targets?.[0])?.actor);
  if(gaze.blocked)throw Error('O Olhar assustador impede atacar este evocador.');
  const phase=assertImmaterialAttack(item,domeScene?.tokens.get(request.targets?.[0])?.actor,augments);
  const situational=attackAgainst(item,domeScene?.tokens.get(request.targets?.[0])?.actor,domeScene);
  if(situational.blocked)throw Error('A Postura Imponente impede uma ação ofensiva direta contra este Arauto.');
  const hunter=!!hunterPrepared(item)||hunterAttackBonus(item,domeScene?.tokens.get(request.targets?.[0])?.actor,domeScene)>0;
  const surprise=item.type==='Combate'&&!item.flags?.tagmarSync?.healTarget&&!totemPreventsSurprise(domeScene?.tokens.get(request.targets?.[0])?.actor)&&fascinationForAttack(domeScene,domeScene?.tokens.get(request.targets?.[0]));
  const enchantmentTarget=item.type==='Combate'&&!item.flags?.tagmarSync?.healTarget&&domeScene?.tokens.get(request.targets?.[0])?.actor;
  const ground=item.type==='Combate'&&!item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode?
    pressureAttack(item,enchantmentTarget,domeScene):null;
  const nilromCombat=item.type==='Combate'&&(nilromRage(item.actor)||Boolean(nilromPower(enchantmentTarget)));
  const augmented=hasCombatRiteAttack(item)||item.type==='Combate'&&aegisGuarding(domeScene?.tokens.get(request.targets?.[0]),domeScene)||item.type==='Combate'&&(canChargeInfernal(item,c)||!!youthCombat(item.actor).damage)&&!item.flags?.tagmarSync?.healTarget&&item.system.tipo!=='MAG'||nilromCombat||ground?.acrobatics||ground?.bonus||surprise||hasParalyzingSeduction(enchantmentTarget)||odorSurprise(enchantmentTarget)||Boolean(creatureAttackMode(item))||Boolean(isInsanityAttack(item))||Boolean(justiceEnchantment(item))||Boolean(boteForAttack(item,domeScene?.tokens.get(request.targets?.[0])?.actor,domeScene))||(item.type==='Combate'&&(hasHydraArmor(domeScene?.tokens.get(request.targets?.[0])?.actor)||request.targets?.length===1&&sizeDamageGrade(item.actor)))||(item.type==='Combate'&&(wildFrenzyBonus(item)>0||necropotencyAttackBonus(item)>0||matancaWeapon(item)||(weaponEnchantmentsForHit(item).length>0||deathPronouncementForHit(item))||manaEnchantmentBonus(item,'column')>0||manaEnchantmentBonus(item,'damage')>0||lastBattleDamage(item.actor)>0||matancaDamageBonus(item,game.scenes.get(request.sceneId))>0||ancestralHawkDamage(item.actor)!==0))||bloodFuryWeapon(item)||hunter||lycanthropicSilver(enchantmentTarget,item)||!!situational.column||!!phase?.penalty||!!phase?.noCritical||(item.type==='Combate'&&Boolean(gaze.column||prisonShell(domeScene?.tokens.get(request.targets?.[0])?.actor)||prisonFatigue(item.actor)))||(item.type==='Combate'&&request.targets?.length===1&&harmonyDamagePenalty(item.actor)>0)||domeAttack||Boolean(request.targets?.length===1&&leadAttackPenalty(item))||reactiveMud||stygianAttack||augments.length>0||item.type==='Combate'&&request.targets?.some(id=>challengeBonus(item.actor,game.scenes.get(request.sceneId)?.tokens.get(id)?.actor)>0);
  if(augmented&&!c.enabled)Object.assign(c,{enabled:true,resolution:"attack",shape:"targets"});
  if(augmented&&c.resolution==="attack"&&c.shape==="targets"&&request.targets?.length!==1&&creatureAttackMode(item)!=='spines')throw Error("Marque um alvo para usar os reforços do ataque.");
  if(c.attackAugment?.roundOnly&&c.blocksSpells&&game.combat?.started)c.blockCombatRound={combatId:game.combat.id,round:game.combat.round};
  if(c.attackAugment?.perRound){
    if(!Number.isSafeInteger(request.amount)||request.amount<1||request.amount>1000000)throw Error("Informe as rodadas de concentração.");
    c.attackAugment={...c.attackAugment,column:c.attackAugment.perRound*request.amount};
    c.effectNote+=" Bônus preparado: +"+c.attackAugment.column+" colunas.";
  }
  if(c.necropotency){
    if(necropotencyEffect(item.actor,{includeSuspended:true}))
      throw Error('Já existe uma Necropotência vinculada à ficha.');
    c.effectNote+=' Objetivo registrado: '+record.subject+'.';
  }
  if(c.extendRitual&&record){
    c.ritualSubject=record.subject;
    const old=item.actor.effects.find(effect=>{
      const state=effect.getFlag(MODULE_ID,'spellTimer');
      return !effect.disabled&&!state?.expired&&state?.useKey===c.useKey;
    })?.getFlag(MODULE_ID,'spellTimer');
    const now=old?.clock==='tagmar'?calendarNow(game):game.time.worldTime;
    if(Number.isFinite(old?.endsAt)&&Number.isFinite(now)&&old.endsAt>now){
      if(old.ritualSubject?.trim().normalize('NFC').toLocaleLowerCase('pt-BR')!==record.subject.trim().normalize('NFC').toLocaleLowerCase('pt-BR'))
        throw Error('Informe a gema já vinculada para renovar Imperecer.');
      c.ritualExtension={seconds:old.endsAt-now,clock:old.clock};
    }
  }
  if(record){
    if(rule.recordWords||c.curseGroup||item.name.normalize('NFC').toLocaleLowerCase('pt-BR')==='maldições')c.effectNote+=' '+(rule.recordSubject??'Missão')+': '+record.subject;
    else if(c.effectName)c.effectName+=' · '+record.subject;
    if(c.gemPhase)c.gemName=record.subject.normalize('NFC').toLocaleLowerCase('pt-BR');
    if(record.trigger)c.effectNote+=' Disparador: '+record.trigger;
    if(!c.useKey)c.markerKey=message.id;
  }if(!c.enabled)throw Error('A automação desta magia foi desativada.');
  checkGoldenPower(item,c);
  validateTechnique(item);
  const scene=game.scenes.get(request.sceneId),source=scene?.tokens.get(request.sourceId);
  if(!source?.actor||source.actor.uuid!==item.actor.uuid)throw Error('Token do evocador não corresponde à ficha.');
  if(beastOutsideLeash(item.actor,source))throw Error('A Fera está inanimada fora do alcance do evocador.');
  ensureGripAllowsAction(item,scene);
  verifySilenceEvocation(item,scene,source);
  if(!['self','point'].includes(c.shape))acceptsTarget(source,source,c.targetFilter);
  if(c.killFrenzy)c.killFrenzy={...c.killFrenzy,...matancaCast(item,scene)};
  const darkAugment=darkMagicAugment(item,c,request.darkMagic);
  if(darkAugment&&c.damage>0)c.damage+=darkAugment.damage;
  if(!['x','y'].every(k=>Number.isFinite(request.origin?.[k]))||!Number.isFinite(request.direction))throw Error('Posição de área inválida.');
  if(!reviewed&&c.shape!=='point'&&(c.effectName||c.repeatRM||c.transform||c.invisible||hasAdjustments(c)||hasBonuses(c))&&(calendarNow(game)===null||secondsFor(c)>365*86400))throw Error('Confira calendário e duração antes de usar a magia.');
  if(!canvas.ready||canvas.scene.id!==scene.id)throw Error('O mestre precisa visualizar a cena da magia para esta prévia.');
  const scale=scene.grid.size/scene.grid.distance;
  if(!Number.isFinite(scale)||scale<=0)throw Error('Escala da cena inválida.');
  if(c.illusionLimit){
    const composed=composeIllusion(item.actor,c.illusionLimit,request.illusionParts,reviewedTiers,reviewedRule,secondsFor);
    Object.assign(c,{duration:composed.duration,unit:"seconds",scenePointRange:composed.range,illusion:composed.illusion});
    c.effectNote+=" Componentes: "+composed.note+".";
  }
  const illusionAddon=c.illusionAddon?prepareIllusionAddon(item,c,scene,request.illusionTarget):null;
  checkPlacedAreaRange(c,source.object,request.origin,scene);
  if(['oriented-area','source-area'].includes(c.targetMode)){
    const center=source.object?.center;
    if(!center||Math.hypot(center.x-request.origin.x,center.y-request.origin.y)>0.01)
      throw Error('Aponte a área novamente a partir da posição atual do evocador.');
  }
  const autoOpponents=c.targetMode==='opposing-area-lowest';
  const candidates=autoOpponents?canvas.tokens.placeables:[...new Set(request.targets??[])].map(id=>canvas.tokens.get(id));
  if(!autoOpponents&&c.shape==='targets'&&candidates.some(token=>!token?.actor))throw Error('Um alvo ficou sem ficha. Marque novamente os alvos.');
  const targetIds=reviewed?reviewedTargets(c,source.object,candidates,scene):request.targets;
  if(item.type==='Tecnica_Combate'&&targetIds?.some(id=>tacticalModifiers(item,scene.tokens.get(id)?.actor).blocked))
    throw Error('O Olhar do Predador impede esta técnica contra o evocador.');
  if(await enforceJusticeAttack(item,request.justiceRestricted,message))return;
  if(c.metalShape){
    prepareMetalShape(c,request,record);
    if(c.metalShape.kind==='carried')selectMisshapenWeapon(c,request,scene.tokens.get(targetIds[0]));
  }
  if(creatureAttackMode(item)==='spines'){
    const close=targetIds?.length&&targetIds.every(id=>{
      const target=scene.tokens.get(id)?.object,origin=source.object.center;
      return target?.actor&&target.id!==source.id&&Math.hypot(target.center.x-origin.x,target.center.y-origin.y)<=2*scale+0.001;
    });
    if(!close)throw Error('Marque quem estiver a até dois metros na direção da investida de espinhos.');
    await reserveSpines(item,scene);
  }
  validateBeamTargets(c,request.beamTargets,targetIds);
  if(rule?.mysticShield){
    const radius=request.amount;
    if(!Number.isFinite(radius)||radius<=0||radius>rule.reviewedLevel)throw Error('Raio do Escudo Místico fora do limite deste nível.');
    c.shieldRadius=radius;
    c.effectNote+=' Raio escolhido: '+radius.toLocaleString('pt-BR')+' m.';
  }
  const baseAnimation=animationConfiguration(item);
  const animation=c.fireballLevel||c.magmaExplosion?fireballAnimation(item,baseAnimation):reviewed?{...baseAnimation,mode:c.gust?.selectInRay||c.targetMode==='placed-area'||c.targetMode==='source-area'&&c.powerKey?.endsWith('-dust')?'area':c.shape,
    ...(c.effectCondition||calendarNow(game)===null?{timeMode:'animation'}:{})}:baseAnimation;
  const targetedProjectile = baseAnimation.mode === 'projectile' && (c.projectiles || (c.spellAttack && c.resolution === 'attack' && c.targetMode === 'targets'));
  if(c.summon||c.dimensional)checkDimensionalWards(scene,source.object?.center,request);
  if(c.successCooldownDays)checkProjectionCooldown(item.actor);
  if(c.followDarkField)c.darkFieldStart=game.time.worldTime;
  if(c.auraElemental){
    if(!Number.isSafeInteger(request.amount)||request.amount<1||request.amount>rule.amountMax)throw Error('Raio da Aura Elemental fora do limite.');
    c.distance=request.amount;
  }
  let karmaCost;
  if(request.karmaSpent!==undefined&&!c.innatePower&&!c.freeActivation&&c.enchantment!=="break"){
    const karma=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
    if((level??c.fireballLevel??request.effectLevel)!==request.effectLevel)throw Error('Nível de efeito inconsistente.');
    karmaCost=fxKarmaCost(karma,item,request.effectLevel,request.karmaSpent,!!c.sphere);
    karmaCost.paymentMode=request.paymentMode??karmaCost.paymentMode;
    const terrainPenalty=pressureSpellColumn(item,scene)+astralGripPenalty(item.actor)+spiritMagicPenalty(item.actor,scene)+totemSpellBonus(item.actor);
    if(terrainPenalty)karmaCost.force=Math.max(1,karmaCost.force+terrainPenalty);
    if(rule?.fixedForce===undefined)c.fa=karmaCost.force;
  }
  if(c.karmaInterference?.kind==='theft'&&targetIds.some(id=>{
    const actor=scene.tokens.get(id)?.actor;
    return !actor?.items.some(item=>item.type==='Magia');
  }))throw Error('Roubar Energia só afeta místicos.');
  if(karmaCost&&!c.nonmagicalPower&&!await checkSpiritsEvocation(item,scene,message.whisper)){
    await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>Invocar Espíritos interrompeu a evocação.</p>'});
    return;
  }
  if(karmaCost&&!c.nonmagicalPower&&!await resistManaDisturbance(item,message)){
    await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>Roubar Energia interrompeu a evocação.</p>'});
    return;
  }
  if(item.type==='Magia'&&!c.nonmagicalPower)await enforcePeace(scene,source,[],{spell:true,whisper:message.whisper});
  if(item.type==='Magia'&&karmaCost&&leadEffects(item.actor).length){
    if(typeof request.leadGesture!=='boolean')throw Error('Confirme se a evocação exige gestos sob Braços de Chumbo.');
    if(request.leadGesture&&!await canLeadGesture(item.actor,message.whisper)){
      const flag='flags.'+MODULE_ID+'.castRequest.status';
      await message.update({[flag]:'running'});
      try{
        await payFxKarma(item.actor,karmaCost);
        await message.update({[flag]:'done',content:'<p>Braços de Chumbo impediu a evocação após a falha na RF. Karma gasto: '+karmaCost.spent+'.</p>'});
      }catch(error){await message.update({[flag]:'interrupted'});throw error;}
      return;
    }
  }
  if(c.blindness)c.blindness=prepareBlindness(c.blindness,record,scene,sender);
  if(c.hunterMode){
    if(!karmaCost||karmaCost.spent!==c.reviewedLevel)throw Error('Gaste exatamente o Karma do nível escolhido para Marca do Caçador.');
    const target=canvas.tokens.get(targetIds[0]);
    const weapon=c.hunterMode==='ready'?preparedWeapon(item.actor,record?.subject??''):null;
    const mark=weapon?null:hunterActivation(item,source,target,c.reviewedLevel,c.hunterProfile);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      let result;
      if(weapon){
        await applyMarker(item.actor,item,{...c,effectName:'Marca do Caçador · '+weapon.name,
          useKey:'hunter-ready',hunterReady:{...c.hunterProfile,level:c.reviewedLevel,weaponId:weapon.id,force:karmaCost.force,spell:item.uuid}},
          source.object,message.id,message.whisper);
        result='Arma preparada por 10 rodadas.';
      }else result=await activateHunter({item,target,mark,profile:c.hunterProfile,force:karmaCost.force,level:c.reviewedLevel,message,applyMarker});
      await message.update({[flag]:'done',content:'<p>'+esc(result)+' Karma gasto: '+karmaCost.spent+'.</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira a ficha antes de repetir.</p>'});
      throw error;
    }
    return;
  }
  if(c.magmaRegeneration){
    const sourceActor=item.actor, pool=sourceActor.system.ef_npc;
    if(!magmaPower(sourceActor)||!Number.isSafeInteger(request.amount)||request.amount<1||request.amount>10000||
      !Number.isFinite(pool?.value)||!Number.isFinite(pool?.max)||pool.value<=-16||pool.value>=pool.max)
      throw Error('Informe a perda de EF de uma criatura viva ferida por arma não mágica.');
    await queueMagmaWound({actor:sourceActor,power:item,amount:Math.min(request.amount,pool.max-pool.value),token:source.object,message,applyMarker});
    await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>Regeneração do Magma agendada para daqui a uma rodada.</p>'});
    return;
  }
  if(c.mudRegeneration){
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    const restored=await restoreMudWound(item.actor,request.amount);
    await message.update({[flag]:'done',content:'<p>Regeneração da lama · '+restored+' EF recuperada(s).</p>'});
    return;
  }
  if(c.bloodFury||c.furor){
    if(!karmaCost)throw Error('Confirme o Karma do rito.');
    const fury=c.furor?findFuryForFuror(item.actor,c.furor.furyLevel):item;
    const furyConfig=c.furor?castConfiguration(fury,c.furor.furyLevel):c;
    const tier=bloodFuryTiers[furyConfig.bloodFury];
    let reserve=0, furor=null;
    if(c.furor){
      if(karmaCost.prepaid||karmaCost.sphereDraw)throw Error('A evocação combinada exige Karma pessoal para os dois ritos.');
      const native=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
      reserve=native.spellCastCost(fury,c.furor.furyLevel,c.furor.furyLevel).spent;
      const learned=Number(item.system.nivel),aura=Number(item.actor.system.atributos?.AUR)||0;
      furor={level:c.furor.level,force:Math.max(0,karmaCost.force),defensePenalty:Math.max(0,learned+aura)};
    }
    const prepared=prepareBloodFury(fury,scene);
    if(!tier)throw Error('Nível de fúria desconhecido.');
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    const card=await itemCard(item);
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost,prepared.changes,reserve);
      await applyMarker(item.actor,fury,{...furyConfig,markerKey:message.id,
        effectName:furor?furyConfig.effectName+' · Furor Vigoroso '+furor.level:furyConfig.effectName,
        effectNote:furyConfig.effectNote+' +4 VB.'+(furor?' '+c.effectNote:'')},
        source.object,message.id,message.whisper,{bloodFury:{...tier,...prepared.tracking,...(furor?{furor}:{})}});
      if(furor){
        const fears=await fearEffects(item.actor,Number.MAX_SAFE_INTEGER);
        if(fears.length)await item.actor.deleteEmbeddedDocuments('ActiveEffect',fears);
      }
      if(animation.enabled&&animation.automatic&&source.object){
        try{
          await playAnimation(item,{...animation,mode:'self',timeMode:'animation'},
            {game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:source.object});
        }catch(error){console.warn(MODULE_ID,'Animação dos ritos de sangue',error);}
      }
      await message.update({[flag]:'done',content:'<section class="tagmar-fx-summary">'+card+
        '<p>Sacrifício de 2 EF. Duração: 40 rodadas.'+(furor?' Karma dos dois ritos: '+(karmaCost.spent+reserve)+'.':'')+'</p>'+furyControls()+'</section>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.wildBlessing){
    if(!karmaCost)throw Error('Confirme o Karma de Bênção Selvagem.');
    const tokens=targetIds.map(id=>canvas.tokens.get(id));
    checkWildBlessing(item.actor,tokens);
    const whisper=tokens.some(token=>token.document.hidden)?game.users.filter(user=>user.isGM).map(user=>user.id):message.whisper;
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    const card=await itemCard(item);
    await message.update({[flag]:'running',whisper});
    try{
      await payFxKarma(item.actor,karmaCost);
      const outcome=await applyWildBlessing(item,c,tokens,scene,message,applyMarker);
      await message.update({[flag]:'done',content:'<section class="tagmar-fx-summary">'+card+outcome+'</section>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.animalDomination){
    if(!karmaCost)throw Error('Confirme o Karma de Dominação Animal.');
    const tokens=targetIds.map(id=>canvas.tokens.get(id));
    if(new Set(tokens.map(token=>token.actor.uuid)).size!==tokens.length||tokens.some(token=>token.actor.uuid===item.actor.uuid))
      throw Error('Marque fichas de animais distintas do evocador.');
    verifyDominationTargets(tokens,c.animalDomination,sender);
    const whisper=tokens.some(token=>token.document.hidden)?game.users.filter(user=>user.isGM).map(user=>user.id):message.whisper;
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    const card=await itemCard(item), affected=[], rows=[];
    await message.update({[flag]:'running',whisper});
    try{
      await payFxKarma(item.actor,karmaCost);
      for(const token of tokens){
        const result=await spellResistance(token.actor,karmaCost.force,'Magía',{whisper,token:token});
        if(typeof result?.success!=='boolean')throw Error('A RM precisa retornar o resultado.');
        let outcome='Passou na RM.';
        if(!result.success){
          const posture=c.animalDomination.action==='acalmar'?'Acalmado':'Espantado';
          await applyMarker(token.actor,item,{...c,markerKey:message.id,effectName:item.name+' · '+posture},
            token,message.id,whisper,{animalDomination:{castId:message.id,owner:item.actor.uuid,action:c.animalDomination.action}});
          affected.push(token);
          outcome='Falhou na RM. '+posture+'. <button type="button" data-break-animal-domination="'+esc(token.document.uuid)+'">Registrar ataque</button>';
        }
        rows.push('<p><strong>'+esc(token.name)+'</strong> · '+outcome+'</p>');
      }
      if(animation.enabled&&affected.some(token=>!token.document.hidden)){
        try{
          await playAnimation(item,{...animation,mode:'targets',timeMode:'animation'},
            {game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:source.object,
              targets:affected.filter(token=>!token.document.hidden)});
        }catch(error){console.warn(MODULE_ID,'Visual de Dominação Animal',error);}
      }
      await message.update({[flag]:'done',content:'<section class="tagmar-fx-summary">'+card+rows.join('')+'</section>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.animalTraining){
    if(!karmaCost)throw Error('Confirme o Karma de Aprimoramento Animal.');
    const companions=animalTrainingTargets(item.actor);
    if(!companions.length)throw Error('O evocador não possui companheiros ativos por Elo Animal ou Convocação Animal.');
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    const card=await itemCard(item);
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      for(const actor of companions){
        await applyMarker(actor,item,{...c,markerKey:message.id},null,message.id,message.whisper,{indicatorOnly:true});
      }
      const affected=new Set(companions.map(actor=>actor.uuid));
      const visible=canvas.tokens.placeables.filter(token=>!token.document.hidden&&affected.has(token.actor?.uuid));
      if(animation.enabled&&visible.length){
        try{
          await playAnimation(item,{...animation,mode:'targets',timeMode:'animation'},
            {game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:source.object,targets:visible});
        }catch(error){console.warn(MODULE_ID,'Visual de Aprimoramento Animal',error);}
      }
      await message.update({[flag]:'done',content:'<section class="tagmar-fx-summary">'+card+
        '<p>+ '+c.animalTraining+' em Habilidades e Técnicas de Combate aprendidas · '+companions.length+
        ' companheiro(s) · 15 rodadas.</p></section>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.deathRite){
    if(!karmaCost)throw Error('Confirme o Karma do ritual.');
    const target=canvas.tokens.get(targetIds[0]);
    const plan=validateDeathRite(target?.actor,c.deathRite,request.deathAge,level);
    validateWrathRevival(target.actor,c.deathRite.kind,item.actor);
    const pactSoul=await validatePactResurrection(target.actor,c.deathRite.kind,item);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      const extra=plan.lastBattle?.karma??0;
      const payment=extra?prepareDivineReturnPayment(karmaCost,extra):karmaCost;
      await payFxKarma(item.actor,payment);
      const outcome=await applyDeathRite({item,target,rite:c.deathRite,plan,level,message,applyMarker});
      await markPactResurrection(target.actor,pactSoul);
      await message.update({[flag]:'done',content:'<p>'+esc(item.name)+' · '+esc(target.name)+'. '+esc(outcome)+' Karma gasto: '+payment.spent+'.</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>Ritual interrompido: '+esc(error.message)+' Confira o Karma e a ficha antes de repetir.</p>'});
      throw error;
    }
    return;
  }
  if(c.stygianDrain){
    const target=canvas.tokens.get(targetIds[0]);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      const outcome=await drainStygianEnergy(item.actor,target.actor);
      await message.update({[flag]:'done',content:'<p>'+esc(item.name)+' · '+esc(target.name)+'. '+esc(outcome)+'</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>Dreno interrompido: '+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.uncreationLimit){
    if(!karmaCost)throw Error('Confirme o Karma de Desfazer.');
    const target=canvas.tokens.get(targetIds[0]);
    const base=await validateUncreation(target,c.uncreationLimit);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      const outcome=await resolveUncreation({token:target,base,item,level,force:karmaCost.force,message,scene,applyMarker});
      await message.update({[flag]:'done',content:'<p>'+esc(target.name)+' '+esc(outcome)+' Karma gasto: '+karmaCost.spent+'.</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>Desfazer foi interrompida: '+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.metalStrength){
    const targets=await resolveMetalStrength({item,c,scene,source,choices:request.metalTargets,message,karma:karmaCost,sender,applyMarker,pay:payFxKarma});
    if(targets.length&&animation.enabled)try{
      await playAnimation(item,{...animation,mode:"targets",timeMode:"instant"},{game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:source.object,targets});
    }catch(error){ui.notifications.warn("Fortalecimento aplicado; visual indisponível: "+error.message);}
    return;
  }
  if(c.magmaEnchantDamage){
    const applied=await resolveMagmaEnchantment({item,c,choice:request.magmaWeapon,token:source.object,message,karma:karmaCost,applyMarker,pay:payFxKarma});
    if(applied&&animation.enabled)try{
      await playAnimation(item,{...animation,timeMode:"instant"},{game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:source.object,targets:[source.object]});
    }catch(error){ui.notifications.warn("Toque de Magma resolvido; visual indisponível: "+error.message);}
    return;
  }
  if(c.bloodCurse||c.manaBlade?.kind==='enchant'){
    if(!karmaCost)throw Error('Confirme o Karma de '+item.name+'.');
    const profile=c.bloodCurse??c.manaBlade;
    const EF=energyKey(item.actor,'EF'),current=item.actor.system[EF].value;
    if(c.bloodCurse&&(!Number.isFinite(current)||current<1))throw Error('O ritual exige 1 EF disponível.');
    const eligible=(request.weaponTokens??[]).map(id=>canvas.tokens.get(id)).filter(token=>
      token?.actor&&Math.hypot(token.center.x-source.object.center.x,token.center.y-source.object.center.y)<=2*scale);
    const weapons=resolveWeaponIds(eligible,item.actor,request.weaponEnchantments,profile.weapons);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    await payFxKarma(item.actor,karmaCost);
    if(c.bloodCurse)await item.actor.update({['system.'+EF+'.value']:current-1});
    await attachWeaponEnchantment(weapons,item,profile,c.bloodCurse?'blood':'mana',c,message,applyMarker);
    if(animation.enabled&&animation.automatic)try{
      await playAnimation(item,{...animation,timeMode:'instant'},{game,canvas,sequencer:globalThis.Sequencer,
        SequenceClass:globalThis.Sequence,sourceToken:source.object});
    }catch(error){console.warn('Visual de '+item.name+' indisponível',error);}
    await message.update({[flag]:'done',content:'<p>'+esc(item.name)+' · '+weapons.map(weapon=>esc(weapon.name)).join(', ')+
      (c.bloodCurse?'. 1 EF sacrificada.':'.')+' Karma gasto: '+karmaCost.spent+'.</p>'});
    return;
  }
  if(c.bladeEnchantment){
    if(!karmaCost)throw Error('Confirme o Karma da Lâmina de Sévides.');
    const weapon=validateEnchantedBlade(item.actor,request.enchantedBlade);
    c.attackAugment={...c.attackAugment,weaponId:weapon.id,ordinaryBlade:true};
    c.useKey='lamina-de-sevides:'+weapon.id;
    c.effectName+=' · '+weapon.name;
  }
  const annihilationWeapon=c.annihilation?annihilationAttack(item.actor,c.annihilation,request.meleeWeapon??request.annihilationWeapon,source.object,canvas.tokens.get(targetIds[0]),scale):null;
  const drainWeapon=c.spiritDrain?selectMeleeSpellWeapon(item.actor,request.meleeWeapon):null;
  if(drainWeapon){
    checkBlockedUse(drainWeapon);
    assertMeleeReach(source.object,canvas.tokens.get(targetIds[0]),scale,weaponMeleeReach(drainWeapon));
  }
  if(c.ganisWeapon)c.armament={...c.armament,attacks:ganisAttacks(item.actor,request.ganisWeapon,c.armament.attacks[0])};
  if(c.manaBlade?.kind==='create'){
    const attacks=await manaWeaponAttacks(item,c.manaBlade,request.manaTemplates);
    const linkedDuration=await spectralArmorDuration(item,c.reviewedLevel);
    if(linkedDuration){c.duration=linkedDuration;c.unit='seconds';}
    c.armament={attacks,consumeOnHit:false};
  }
  if(c.armament?.spit){
    const force=karmaCost?.force??c.fa;
    c.armament={...c.armament,attacks:c.armament.attacks.map(attack=>({...attack,spit:{...attack.spit,force}}))};
  }
  if(c.armament){
    if(!karmaCost&&!c.freeActivation)throw Error('Confirme o Karma da arma conjurada.');
    const target=c.targetMode==='self'?null:canvas.tokens.get(targetIds[0]);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await createConjuredWeapons(item.actor,item,c,target,message.id,message.whisper,applyMarker,async()=>{if(karmaCost)await payFxKarma(item.actor,karmaCost);},karmaCost?.force??c.fa);
      if((c.manaBlade||c.armament.grip)&&animation.enabled&&animation.automatic)try{
        await playAnimation(item,{...animation,timeMode:'instant'},{game,canvas,sequencer:globalThis.Sequencer,
          SequenceClass:globalThis.Sequence,sourceToken:source.object});
      }catch(error){console.warn('Visual de '+item.name+' indisponível',error);}
      await message.update({[flag]:'done',content:'<p>'+esc(item.name)+' · arma disponível em Combate. Karma gasto: '+(karmaCost?.spent??0)+'.</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>Conjuração interrompida: '+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.battleBlessing||c.challenge){
    const combat=battleInScene(scene);
    c.battleGrant={kind:c.challenge?'challenge':'blessing',sceneId:scene.id,combatId:combat?.id??null};
    if(c.challenge){
      if(!karmaCost)throw Error('Confirme o Karma de Forçar Disputa.');
      const target=scene.tokens.get(targetIds[0]);
      if(!target?.actor||!['Personagem','NPC'].includes(target.actor.type))throw Error('Marque um oponente inteligente.');
      challengeAvailable(item.actor,scene,combat);
      if(request.variant==='resiste'&&!Number.isFinite(Number(target.actor.system.rm)))throw Error('Confira a RM do oponente.');
      const flag='flags.'+MODULE_ID+'.castRequest.status';
      await message.update({[flag]:'running'});
      try{
        await payFxKarma(item.actor,karmaCost);
        if(combat)await item.actor.setFlag(MODULE_ID,'challengeBattle',combat.id);
        const answer=await spellResistance(target.actor,karmaCost.force,'Magía',{whisper:message.whisper,card:message,token:target});
        if(typeof answer?.success!=='boolean')throw Error('O sistema não retornou o resultado da RM.');
        const firstCritical=c.challengeCritical?'O primeiro crítico do desafiado torna-se um ataque normal de 100% na EF. A mesa converte o resultado e registra o uso.':'';
        await applyMarker(item.actor,item,{...c,markerKey:message.id,battleGrant:{...c.battleGrant,opponent:target.actor.uuid,column:c.challengeColumn,refill:c.challengeRefill},
          uses:c.challengeCritical?1:undefined,usesKeepEffect:c.challengeCritical,usesExhaustedLabel:'Primeiro crítico já convertido',
          effectNote:c.effectNote+' Oponente: '+target.name+'. '+firstCritical},source.object,message.id,message.whisper);
        if(!answer.success)await applyMarker(target.actor,item,{...c,markerKey:message.id,battleGrant:{...c.battleGrant,kind:'challenged'},
          effectName:item.name+' · desafiado',effectNote:'Combata '+item.actor.name+' até a decisão da disputa. A mesa conduz a rendição.',bonuses:[],resourceMode:'damage'},target.object,message.id,message.whisper);
        if(animation.enabled)try{
          await playAnimation(item,{...animation,mode:'self',timeMode:'animation'},{game,canvas,sequencer:globalThis.Sequencer,
            SequenceClass:globalThis.Sequence,sourceToken:source.object,user:{isGM:true}});
        }catch(error){console.error('Tagmar FX | visual de Forçar Disputa',error);}
        await message.update({[flag]:'done',content:'<p>'+esc(target.name)+': '+(answer.success?'passou na RM, pode recusar.':'desafio aceito ou RM falhou.')+
          ' Bônus do evocador registrados em Efeitos. Karma gasto: '+karmaCost.spent+'.</p>'});
      }catch(error){
        await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira a ficha e o Karma antes de repetir.</p>'});
        throw error;
      }
      return;
    }
  }
  if(c.honorOath){
    if(!karmaCost)throw Error('Confirme o Karma de Honra.');
    const window=validateOathEvent(item.actor,level,request.amount,game);
    c.honorOathState={force:karmaCost.force};
    if(window.manualBoundary)c.effectNote+=' Confira o fim deste período no calendário da mesa.';
  }
  if(c.honorBond){
    c.boundHonorRelic=validateHonorBond(scene.tokens.get(targetIds[0])?.actor,request.honorWeapon,level);
  }
  if(c.flyingServant){
    if(!karmaCost)throw Error('Confirme o Karma de Servo Voador.');
    const plan=prepareFlyingServant({item,config:c,source,scene,request,record,targetIds});
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      const description=await applyFlyingServant(plan,{item,config:c,source,scene,message,sender,applyMarker});
      await message.update({[flag]:'done',content:'<p>'+esc(description)+' Karma gasto: '+karmaCost.spent+'.</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira a ficha e o Karma antes de repetir.</p>'});
      throw error;
    }
    return;
  }
  if(c.insightTests||c.predatorSight){
    if(!karmaCost)throw Error('Confirme o Karma da magia.');
    const target=scene.tokens.get(targetIds[0]),combat=c.insightTests?insightCombatant(scene,target):null;
    if(c.insightTests&&target.actor?.uuid===item.actor.uuid)throw Error('Selecione outro combatente.');
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      if(c.insightTests)await applyInsight({item,c:{...c,fa:karmaCost.force},source,target,scene,message,combat,applyMarker});
      else await startPredator({item,c:{...c,fa:karmaCost.force},source,scene,message,applyMarker});
      await message.update({[flag]:'done',content:c.insightTests?'<p>Perspicácia iniciou a análise. Os testes de RM começam no próximo turno do oponente.</p>':
        '<p>Olhar do Predador ativo. Abra a magia novamente para observar uma presa ou registrar quem contemplou sua face.</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.trueAssimilation){
    if(!karmaCost)throw Error('Confirme o Karma da evocação.');
    const native=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
    const plan=await prepareTrueAssimilation(item,c,request.trueCopy,source,targetIds.map(id=>scene.tokens.get(id)),scene,native);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      const result=await resolveTrueAssimilation(item,c,plan,karmaCost,source,message,applyMarker,payFxKarma);
      await message.update({[flag]:'done',content:'<p>'+esc(result)+'</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.spellAssimilation){
    const target=scene.tokens.get(targetIds[0]);
    if(!karmaCost||targetIds.length!==1||!target?.actor||target.actor.uuid===item.actor.uuid||
      !['Personagem','NPC'].includes(target.actor.type)||!Number.isFinite(Number(target.actor.system.rm)))
      throw Error('Marque outra criatura com RM para abrir o elo de Assimilação.');
    if(assimilationLink(item)||copiedEffects(item.actor).length>=3)
      throw Error('Já existe um elo ativo ou três magias estão assimiladas.');
    const blocked=await enforcePeace(scene,source,[target],{spell:true,attack:true,whisper:message.whisper});
    if(blocked.has(target.id))throw Error('A área de paz protege o alvo.');
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      const outcome=await spellResistance(target.actor,c.fa,'Magía',{whisper:message.whisper,card:message,token:target});
      if(typeof outcome?.success!=='boolean')throw Error('Atualize o sistema para retornar o resultado da RM.');
      if(!outcome.success)await applyMarker(item.actor,item,{
        effectName:'Assimilação · elo com '+target.name,effectNote:c.effectNote,markerKey:'assimilation-link',
        reviewedLevel:c.reviewedLevel,duration:7,unit:'rounds',combatLimitRounds:7,
        assimilationLink:{target:target.uuid,source:source.uuid,level:c.reviewedLevel,rule:c.spellAssimilation}
      },source.object,message.id,message.whisper);
      await message.update({[flag]:'done',content:'<p>'+esc(target.name)+(outcome.success?': passou na RM.':': falhou na RM. Elo aberto por sete rodadas.')+'</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.ancestralTraining){
    if(!karmaCost)throw Error('Confirme o Karma da convocação.');
    const {spellEffectLevels}=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
    const plan=await ancestralPlan(item,c,request.assimilated,spellEffectLevels);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      await applyAncestral(item,c,plan,source.object,message,applyMarker);
      await message.update({[flag]:'done',content:'<p>Capacidade convocada: '+esc(plan.chosen.name)+'.</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira a ficha antes de repetir.</p>'});
      throw error;
    }
    return;
  }
  if(c.spiritTraining){
    if(!karmaCost)throw Error('Confirme o Karma da incorporação.');
    const plan=await spiritPlan(item,c,request.assimilated,record);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      await applySpirit(item,c,plan,source.object,message,applyMarker);
      await message.update({[flag]:'done',content:'<p>Compartilhar Carne: capacidades disponíveis por 5 minutos.</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira a ficha antes de repetir.</p>'});
      throw error;
    }
    return;
  }
  if(c.assimilated){
    if(!karmaCost)throw Error('Confirme o Karma da magia.');
    const memory=validateAssimilation(item.actor,c.reviewedLevel,targetIds.map(id=>scene.tokens.get(id)),request.assimilated);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      const detail=memory.selections.length?memory.selections.map(choice=>choice.name).join(', '):'Influência com integrantes da plateia';
      await applyMarker(item.actor,item,{...c,markerKey:'memoria-assimilada',effectNote:c.effectNote+' Instruções: '+detail+'.'},
        source.object,message.id,message.whisper,{assimilated:memory});
      await message.update({[flag]:'done',content:'<p><strong>'+esc(item.name)+'</strong> · '+esc(detail)+'. Karma gasto: '+karmaCost.spent+'.</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira o Karma antes de repetir.</p>'});
      throw error;
    }
    return;
  }
  if(c.providential){
    if(!karmaCost)throw Error('Confirme o Karma da magia.');
    const target=scene.tokens.get(targetIds[0]);
    if(!target?.actor||!['Personagem','NPC'].includes(target.actor.type))throw Error('Marque a pessoa tocada.');
    const choices=validateTraining(target.actor,c.reviewedLevel,request.providential);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      await queueTraining(target.actor,item,c,target,message,choices,applyMarker);
      await message.update({[flag]:'done',content:'<p><strong>'+esc(item.name)+'</strong> · '+esc(target.name)+' aguarda duas horas de sono. Karma gasto: '+karmaCost.spent+'.</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira o Karma antes de repetir.</p>'});
      throw error;
    }
    return;
  }
  if(c.dream){
    if(!karmaCost)throw Error('Confirme o Karma da magia.');
    const command=c.dream.kind==='command';
    const tokens=command?targetIds.map(id=>scene.tokens.get(id)):[];
    if(command){
      if(new Set(tokens.map(token=>token.actor.uuid)).size!==tokens.length||
        tokens.some(token=>!['NPC','Personagem'].includes(token.actor.type)))throw Error('Marque fichas distintas.');
      assertSleeping(tokens);
    }
    const recipients=command?[]:await dreamRecipients(request.dreamRecipients,item.actor,sender,c.dream.max);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      const result=command?
        await applyDreamCommand(item,c,tokens,source,message,record,karmaCost.force,applyMarker):
        await queueDreams(item,c,recipients,message,applyMarker);
      await message.update({[flag]:'done',content:'<p><strong>'+esc(item.name)+'</strong> · Karma gasto: '+karmaCost.spent+'.</p>'+result});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira as fichas e o Karma antes de repetir.</p>'});
      throw error;
    }
    return;
  }
  if(c.mental?.kind==='music'){
    if(!karmaCost)throw Error('Confirme o Karma da magia.');
    const tokens=targetIds.map(id=>scene.tokens.get(id));
    if(new Set(tokens.map(token=>token.actor.uuid)).size!==tokens.length||
      tokens.some(token=>!['NPC','Personagem'].includes(token.actor.type)))throw Error('Marque fichas de destinatários distintos.');
    const consent=validateMentalTargets(c.mental.ask,tokens,request.mentalTargets);
    const reached=tokens.filter(token=>!spellWard(token.actor,item,c));
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      const result=await deliverMusic(reached,consent,karmaCost.force,message,record.subject);
      await message.update({[flag]:'done',content:'<p>'+esc(item.name)+' · Karma gasto: '+karmaCost.spent+'.</p>'+result+(reached.length<tokens.length?'<p>A Proteção Mental bloqueou a mensagem de '+(tokens.length-reached.length)+' destinatário(s).</p>':'')});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira a entrega e o Karma antes de repetir.</p>'});
      throw error;
    }
    return;
  }
  if(c.legend||c.militaryBrief||c.battleVision){
    if(!karmaCost)throw Error('Confirme o Karma da magia.');
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    const targets=[...new Map(targetIds.map(id=>scene.tokens.get(id)).filter(token=>token?.actor)
      .map(token=>[token.actor.uuid,token])).values()];
    if(targets.some(token=>!['NPC','Personagem'].includes(token.actor.type)))throw Error('Marque personagens ou PNJs em cena.');
    if(c.militaryBrief&&!targets.length)throw Error('Marque os indivíduos observados.');
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      let content;
      if(c.legend)content=await createLegend(item,c,source,message,record,karmaCost.force,applyMarker);
      else if(c.battleVision){
        const recipients=[...new Map([source,...targets].map(token=>[token.actor.uuid,token])).values()];
        content='<p>'+esc(item.name)+'</p>'+await applyBattleVision(item,c,scene,recipients,message,applyMarker);
      }else{
        content='<p><strong>'+esc(item.name)+'</strong> · '+esc(record.subject)+'</p>'+militaryBrief(targets,c.reviewedLevel);
        if(c.effectCondition)await applyMarker(item.actor,item,{...c,effectNote:c.effectNote+' Fonte: '+record.subject},source.object,message.id,message.whisper);
      }
      await message.update({[flag]:'done',content:content+'<p>Karma gasto: '+karmaCost.spent+'.</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira os efeitos e o Karma antes de repetir.</p>'});
      throw error;
    }
    return;
  }
  if(c.duneStorm==='summon'){
    await callDuneStorm({source,scene,record,item,c,message,applyMarker});
    return;
  }
  const duskLightning=c.duneStorm==='lightning'?duneStormReady(scene,source):null;
  if(c.peaceArea){
    if(!karmaCost&&!c.dunePeace)throw Error('Confirme o Karma da magia.');
    const innatePeace=c.dunePeace?powerUse(item,c,scene):null;
    const plan=preparePeaceArea(c,scene,source,request.amount,karmaCost?.force??c.fa);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      if(karmaCost)await payFxKarma(item.actor,karmaCost);
      const result=await createPeaceArea(item,c,scene,source,plan,message,applyMarker);
      if(innatePeace)await innatePeace();
      await message.update({[flag]:'done',content:'<p><strong>'+esc(item.name)+'</strong> · '+esc(result)+
        (karmaCost?' Karma gasto: '+karmaCost.spent+'.':'')+'</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira o Karma antes de evocar novamente.</p>'});
      throw error;
    }
    return;
  }
  const batch=rule?.potion?intensifiedPotion(item,potionBatch(rule.potion,c.reviewedLevel,request.amount,request.potionComponents),level):null;
  if(batch&&!karmaCost)throw Error("Confirme o Karma para preparar a poção.");
  const enchantment=c.enchantment?await prepareEnchantment(item,c,scene,targetIds,request.activeEnchantment,
    await import("/systems/"+game.system.id+"/modules/spellEffectLevels.mjs")):null;
  if(enchantment?.cost&&c.enchantment==="break")karmaCost=enchantment.cost;
  if(c.antiRadius)checkAntimagicSpacing(scene,source.object.center);
  if(c.resolution==='attack'){
    if(!c.healing){
      verifySeductionAttack(item.actor,targetIds.map(id=>scene.tokens.get(id)));
      await verifyPressureAttack(item,scene);
    }
    await endEsplendorForAttack(item.actor);
  }
  if(!c.craftwork)await interruptDivineCraft(item.actor);
  if(c.karmaSeedBed){
    await sowKarmaSeedBed({item,c,request,source,scene,targetIds,message,karmaCost,applyMarker,pay:payFxKarma});
    return;
  }
  if(c.socialGlow){
    await startEsplendor({item,c,source,scene,targetIds,message,karmaCost,pay:payFxKarma,applyMarker});
    if(animation.enabled&&animation.automatic)try{
      await playAnimation(item,{...animation,mode:'self',timeMode:'instant'},{game,canvas,sequencer:globalThis.Sequencer,
        SequenceClass:globalThis.Sequence,sourceToken:source.object,targets:[source.object]});
    }catch(error){console.warn('Visual de Esplendor indisponível',error);}
    return;
  }
  if(c.justiceWeapon){
    const weapon=await resolveJusticeCast({item,c,request,source,scene,scale,message,karmaCost,pay:payFxKarma,applyMarker});
    if(animation.enabled&&animation.automatic)try{
      const recipient=weapon.actor.getActiveTokens().find(token=>token.document.parent?.id===scene.id)??source.object;
      await playAnimation(item,{...animation,mode:'targets',timeMode:'instant'},{game,canvas,sequencer:globalThis.Sequencer,
        SequenceClass:globalThis.Sequence,sourceToken:source.object,targets:[recipient]});
    }catch(error){console.warn('Visual de '+item.name+' indisponível',error);}
    return;
  }
  if(c.deathPronouncement){
    await prepareDeathPronouncement({item,c,target:scene.tokens.get(targetIds[0]),request,message,karmaCost,applyMarker,pay:payFxKarma});
    return;
  }
  if(c.curseGroup){
    await resolveGroupCurse({item,c,scene,targetIds,record,message,karmaCost,applyMarker,pay:payFxKarma});
    return;
  }
  if(c.hydraArmor){await setHydraHeads(item,request.amount,message);return;}
  if(c.hydraVenom){
    await resolveHydraVenom({item,target:scene.tokens.get(targetIds[0])?.object,heads:request.amount,message,applyMarker});
    return;
  }
  if(c.creatureRoster){
    if(c.creatureRoster.choices){await configureCreaturePowers(item,c.creatureRoster,record,sender,message);return;}
    assertCreaturePower(item,c.creatureRoster);
    if(c.creatureRoster.level)c.reviewedLevel=c.creatureRoster.level;
  }
  const consumePower=c.lightningPower==='burst'?lightningBurstUse(item.actor):powerUse(item,c,scene);
  const anchor=powerAnchor(c,scene,request.powerAnchorId,sender);
  const effectTier=c.powerLevel??request.effectLevel??request.fireballLevel??level;
  if(await interruptWithTotem({item,source,scene,level:effectTier,message,c,karma:karmaCost,pay:payFxKarma}))return;
  if(!c.nonmagicalPower&&Number.isInteger(effectTier)&&antimagicAt(scene,source.object,source.actor,item.name,effectTier)){
    await message.update({[`flags.${MODULE_ID}.castRequest.status`]:"running"});
    if(karmaCost)await payFxKarma(item.actor,karmaCost);
    if(consumePower)await consumePower();
    await message.update({[`flags.${MODULE_ID}.castRequest.status`]:"done",content:`<p>${esc(item.name)} · efeito anulado pela Anulação Mística.</p>`});
    return;
  }
  if(c.spectralWeapon){await resolveSpectralWeapon({item,c,record,message});return;}
  if(c.ghostAura){
    if(c.ghostAura==='disperse'){
      if(!sender.isGM)throw Error('Somente a mestragem decide quando o gás se dispersa.');
      await disperseSpectralCloud(source,scene,message,applyMarker);
    }else{
      await reconcileSpectral(scene,applyMarker);
      await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>'+esc(c.effectNote)+'</p>'});
    }
    return;
  }
  if(c.iceLizard){
    await resolveLizardPower({item,c,scene,source,request,target:scene.tokens.get(targetIds[0]),sender,message,applyMarker});
    return;
  }
  if(c.hauntingService){
    await resolveHauntingService({item,c,target:scene.tokens.get(targetIds[0]),record,message,sender,applyMarker});
    return;
  }
  if(c.pazuzuMode){await handlePazuzuGrip({item,c,source,target:scene.tokens.get(targetIds[0]),message,applyMarker});return;}
  if(c.nilromMode){await resolveNilromPower({item,c,source,message,applyMarker});return;}
  if(c.creatureGaze){await handleCreatureGaze({item,c,source,scene,targetIds,record,message,applyMarker});return;}
  if(c.creatureRelease){await releaseCreatureGrip(item,scene.tokens.get(targetIds[0]),message);return;}
  if(c.morph){await startMorph({item,c,source,target:scene.tokens.get(targetIds[0]),message,applyMarker});return;}
  if(c.mimicry){
    await borrowMimicry({item,c,request,source,target:scene.tokens.get(targetIds[0]),message,karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.summonSpecters){
    await summonSpecters({item,c,scene,source,request,message,sender,consume:consumePower});
    return;
  }
  if(c.wildFrenzy){
    if(!karmaCost)throw Error('Confirme o Karma de Selvageria.');
    const manual=sender.isGM&&Array.isArray(request.terrainKnown)?request.terrainKnown:[];
    const targets=wildFrenzyTargets(scene,source,manual);
    const whisper=targets.some(token=>token.hidden)?game.users.filter(user=>user.isGM).map(user=>user.id):message.whisper;
    const flag='flags.'+MODULE_ID+'.castRequest.status',card=await itemCard(item);
    await message.update({[flag]:'running',whisper});
    try{
      await payFxKarma(item.actor,karmaCost);
      const outcome=await applyWildFrenzy(item,c,scene,targets,message,applyMarker);
      if(animation.enabled&&animation.automatic&&source.object){
        try{
          await playAnimation(item,{...animation,mode:'self',timeMode:'animation'},
            {game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:source.object});
        }catch(error){console.warn(MODULE_ID,'Animação de Selvageria',error);}
      }
      await message.update({[flag]:'done',content:'<section class="tagmar-fx-summary">'+card+outcome+'</section>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.bravery){
    if(!karmaCost)throw Error('Confirme o Karma de Bravura.');
    const target=scene.tokens.get(targetIds[0]);
    const flag='flags.'+MODULE_ID+'.castRequest.status',card=await itemCard(item);
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      const combat=game.combat;
      if(combat?.started&&combat.combatants.some(row=>row.tokenId===source.id))
        await applyMarker(item.actor,item,{reviewedLevel:level,duration:1,unit:'rounds',effectName:'Bravura · evocação nesta rodada',
          markerKey:'bravura-rodada',blocksSpells:true,blockCombatRound:{combatId:combat.id,round:combat.round}},
          source.object,message.id,message.whisper);
      let result;
      result=await spellResistance(target.actor,karmaCost.force,'Magía',{whisper:message.whisper,card:message,token:target});
      let outcome,affected=false;
      if(result?.success!==false)
        outcome=result?.success===true?'passou na RM.':'RM sem resultado. A mesa resolve o efeito.';
      else if(c.bravery==='break'){
        const ids=await fearEffects(target.actor,level);
        if(ids.length)await target.actor.deleteEmbeddedDocuments('ActiveEffect',ids);
        affected=ids.length>0;
        outcome=ids.length?ids.length+' efeito(s) de pavor removido(s).':'nenhum efeito de pavor elegível.';
      }else{
        affected=await applyMarker(target.actor,item,c,target.object,message.id,message.whisper);
        outcome=affected?'proteção e EH registradas em Efeitos.':'proteção mais forte já está ativa.';
      }
      await message.update({[flag]:'done',content:card+'<h3 class="mediaeval rola">Resumo da magia</h3><p>Karma gasto: '+karmaCost.spent+' · FA: '+karmaCost.force+
        '</p><p><strong>'+esc(target.name)+'</strong>: '+esc(outcome)+'</p>'});
      if(affected&&animation.enabled)try{
        await playAnimation(item,{...animation,timeMode:'animation',mode:target.id===source.id?'self':'targets'},
          {game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:source.object,
            user:{isGM:true,targets:new Set([target.object])}});
      }catch(error){ui.notifications.warn('Magia resolvida; visual não aplicado: '+error.message);}
    }catch(error){
      await message.update({[flag]:'interrupted'});
      throw error;
    }
    return;
  }
  if(c.telekinesis){
    if(!karmaCost&&!consumePower&&c.lightningPower!=='magnet')throw Error('Confirme o Karma ou a reserva diária de Telecinese.');
    const plan=prepareTelekinesis(c,scene,source,targetIds,request.telekinesisTargets,sender);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    const card=await itemCard(item);
    await message.update({[flag]:'running'});
    try{
      if(karmaCost)await payFxKarma(item.actor,karmaCost);
      if(consumePower)await consumePower();
      const force=karmaCost?.force??c.fa;
      const {rows,affected}=await resolveTelekinesis(plan,{item,config:c,source,message,force,applyMarker});
      const cost=karmaCost?'Karma gasto: '+karmaCost.spent+' · FA: '+force:c.lightningPower==='magnet'?'Magnetismo · poder inato.':'Um uso da reserva diária registrado.';
      await message.update({[flag]:'done',content:card+'<h3 class="mediaeval rola">Resumo da magia</h3><p>'+cost+'</p>'+rows.map(row=>'<p>'+esc(row)+'</p>').join('')});
      if(animation.enabled&&affected.length)try{
        await playAnimation(item,{...animation,timeMode:'animation'},{game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,
          sourceToken:source.object,user:{isGM:true,targets:new Set(affected)}});
      }catch(error){ui.notifications.warn('Magia resolvida; visual não aplicado: '+error.message);}
    }catch(error){
      await message.update({[flag]:'interrupted'});
      throw error;
    }
    return;
  }
  if(c.demonManual){
    if(!consumePower)throw Error('A reserva diária deste demônio não está disponível.');
    const card=await itemCard(item),flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    await consumePower();
    await message.update({[flag]:'done',content:card+'<p>Um uso da reserva diária registrado. '+esc(c.effectNote??'Resolva o efeito pela regra na mesa.')+'</p>'});
    return;
  }
  if(c.pacification){
    if(!karmaCost)throw Error('Confirme o Karma da magia.');
    const plan=preparePacification(c,scene,targetIds,source,request.amount);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      const results=await applyPacification(plan,item,c,karmaCost.force,message,record,request.amount,applyMarker);
      await message.update({[flag]:'done',content:'<p><strong>'+esc(item.name)+'</strong> · Karma gasto: '+karmaCost.spent+'.</p>'+results});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira os efeitos e o Karma antes de tentar novamente.</p>'});
      throw error;
    }
    return;
  }
  if(c.demonControl){
    if(!karmaCost)throw Error('Confirme o Karma da magia.');
    const plan=prepareDemonControl(scene,targetIds,source,c.demonControl,request.demonExempt);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      const rows=await applyDemonControl(plan,item,c,karmaCost.force,message,record.subject,applyMarker);
      await message.update({[flag]:'done',content:'<p><strong>'+esc(item.name)+'</strong> · Karma gasto: '+karmaCost.spent+'.</p>'+rows});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira os efeitos e o Karma antes de tentar novamente.</p>'});
      throw error;
    }
    return;
  }
  if(c.banishment){
    if(!karmaCost)throw Error('Confirme o Karma da magia.');
    const targets=prepareBanishment(scene,source,c.banishment,request.targets,sender);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      const fa=c.banishment.kind==='return'?c.reviewedLevel:karmaCost.force;
      const results=c.banishment.kind==='turn'?await resolveTurning(targets,fa,message,{item,config:c,applyMarker}):await resolveBanishment(targets,fa,message);
      await message.update({[flag]:'done',content:'<p><strong>'+esc(item.name)+'</strong> · Karma gasto: '+karmaCost.spent+'.</p>'+results});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+' Confira os tokens e o Karma antes de tentar novamente.</p>'});
      throw error;
    }
    return;
  }
  if(c.transport){
    if(!karmaCost&&!c.powerLimit)throw Error('Confirme o Karma do transporte.');
    if(request.dimTier!==undefined){
      const companion=c.transport.kind==='group'&&nativeDimensionalChoice(item,request.dimTier,reviewedTiers);
      if(!companion)throw Error('O evocador não conhece esse nível de Transporte Dimensional.');
      const native=await import('/systems/'+game.system.id+'/modules/spellEffectLevels.mjs');
      const limits=fxKarmaLimits(native,item),spent=karmaCost.spent+request.dimTier;
      if(request.dimTier>limits.stage||spent>limits.available+limits.sphere)throw Error('Karma insuficiente para combinar as duas magias.');
      karmaCost={...limits,spent,force:karmaCost.force,sphereDraw:Math.max(0,spent-limits.available)};
      c.transport={...c.transport,distance:c.transport.distance+reviewedRule(companion,request.dimTier).transport.distance};
    }
    const plan=prepareTransport(scene,source,c,request,sender);
    const flag=`flags.${MODULE_ID}.castRequest.status`;
    await message.update({[flag]:'running'});
    try{
      if(karmaCost)await payFxKarma(item.actor,karmaCost);
      const note=await applyTransport(scene,plan,karmaCost?.force??c.fa,message.whisper);
      if(consumePower)await consumePower();
      await message.update({[flag]:'done',content:`<p>${esc(item.name)} · ${esc(note)} Karma gasto: ${karmaCost?.spent??0}.</p>`});
    }catch(error){
      await message.update({[flag]:'interrupted',content:`<p>${esc(error.message)} Confira posições e Karma antes de tentar novamente.</p>`});
      throw error;
    }
    return;
  }
  if(illusionAddon){
    await message.update({[`flags.${MODULE_ID}.castRequest.status`]:"running"});
    if(karmaCost)await payFxKarma(item.actor,karmaCost);
    const name=await applyIllusionAddon(illusionAddon);
    if(consumePower)await consumePower();
    await message.update({[`flags.${MODULE_ID}.castRequest.status`]:"done",content:`<p>${esc(item.name)} integrada a ${esc(name)}.</p>`});
    return;
  }
  if(batch){
    const componentPayment={...await validateShapePotionBrew(item,batch,record,sender,karmaCost),...await prepareNourishment(item,batch,record,sender)};
    await message.update({[`flags.${MODULE_ID}.castRequest.status`]:"running"});
    try{
      const dose=await preparePotion(item,batch,c.reviewedLevel,karmaCost,()=>payFxKarma(item.actor,karmaCost,componentPayment),record);
      await message.update({[`flags.${MODULE_ID}.castRequest.status`]:"done",content:`<p>${esc(dose.name)} · ${batch.quantity} dose(s) em Pertences. Componentes: ${batch.cost} ${esc(batch.currency)}.</p>`});
    }catch(error){
      await message.update({[`flags.${MODULE_ID}.castRequest.status`]:"interrupted",content:`<p>Preparação interrompida: ${esc(error.message)}</p>`});
      throw error;
    }
    return;
  }
  if(c.restoreArmor){
    const target=scene.tokens.get(targetIds[0]);
    if(!target?.actor||!karmaCost)throw Error('Confirme o alvo tocado e o Karma da Restauração.');
    const actor=target.actor,choices=request.armorRepair;
    const initial=prepareArmorRepair(actor,c.restoreArmor,choices);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    let effect;
    try{
      await payFxKarma(item.actor,karmaCost);
      if(initial.blocked){
        await message.update({[flag]:'done',content:'<p>'+esc(initial.blocked)+' já recebeu Restauração. Confirme o reparo convencional antes de um novo efeito. Karma gasto: '+karmaCost.spent+'.</p>'});
        return;
      }
      if(!c.restoreArmor.permanent){
        await applyMarker(actor,item,{...c,markerKey:message.id,effectNote:'A parcela temporária de Absorção que restar termina após 20 rodadas.'},
          target.object,message.id,message.whisper);
        effect=actor.effects.find(entry=>entry.getFlag(MODULE_ID,'spellTimer')?.markerKey===message.id);
        if(!effect)throw Error('A duração da Absorção não foi registrada.');
      }
      const plan=prepareArmorRepair(actor,c.restoreArmor,choices);
      if(plan.blocked)throw Error('O estado do equipamento mudou durante a evocação.');
      await deliverArmorRepair(actor,plan,effect);
      const details=plan.items.map(item=>item.name).join(', ');
      await message.update({[flag]:'done',content:'<p>Absorção restaurada: '+plan.delivered+' · '+esc(details)+'.</p>'});
    }catch(error){
      if(effect&&!actor.getFlag(MODULE_ID,'armorRestoration')?.grants?.some(grant=>grant.effectId===effect.id))await effect.delete();
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.purifySoul){
    const target=scene.tokens.get(targetIds[0]);
    if(!target?.actor||!karmaCost)throw Error('Confirme um alvo tocado e o Karma da Purificação.');
    const inspect=c.purifySoul==='inspect';
    const effects=await soulEffects(target.actor,inspect?undefined:c.reviewedLevel);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      if(!inspect)for(const effect of effects)await applyEnchantment({effect},()=>{});
      if(c.purityWard)await applyMarker(target.actor,item,c,target.object,message.id,message.whisper);
      const names=effects.map(effect=>effect.name).join(', ');
      const summary=(inspect?'Encantos registrados: ':'Encantos desfeitos: ')+(names||'nenhum')+'.';
      const ward=c.purityWard?' Imunidade por sete dias aos efeitos compatíveis até o nível 9.':'';
      await message.update({[flag]:'done',content:'<p>'+esc(summary+ward)+'</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(enchantment){
    await message.update({[`flags.${MODULE_ID}.castRequest.status`]:"running"});
    const payment=c.enchantment==="break"?enchantment.cost:karmaCost;
    const name=await applyEnchantment({...enchantment,cost:payment},cost=>payFxKarma(item.actor,cost));
    const result=c.enchantment==="break"?"Encanto desfeito":"Duração atualizada";
    await message.update({[`flags.${MODULE_ID}.castRequest.status`]:"done",content:`<p>${result}: <strong>${esc(name)}</strong>. Karma gasto: ${payment?.spent??0}.</p>`});
    return;
  }
  if(c.storageAction){
    await resolveSpellStorage({item,c,scene,source,targetIds,record,request,sender,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.combatRite){
    await resolveCombatRite({item,c,scene,source,record,targetIds,sender,message,karma:karmaCost,pay:payFxKarma,applyMarker,attackToChat});
    if (c.combatRite === 'archery' && ['aim','evoke'].includes(c.combatRiteAction) && animation.enabled && animation.automatic && source.object) {
      try {
        await playAnimation(item,{...animation,mode:'self',timeMode:'animation'},
          {game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:source.object});
      } catch (error) { console.warn(MODULE_ID,'Animação de Arqueirismo',error); }
    }
    return;
  }
  if(c.infernalAction&&!await prepareInfernalAction({item,c,scene,source,record,targetIds,sender,message,karma:karmaCost,pay:payFxKarma,applyMarker,attackToChat}))return;
  if(c.divineWrath){
    await resolveDivineWrath({item,c,scene,source,request,targetIds,record,sender,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.mysticPlaneAction){
    await resolveMysticPlane({item,c,scene,source,targetIds,record,sender,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.symbiosisRank)assertSymbiontDomination(item.actor,c.symbiosisRank);
  if(c.symbiosisAction){
    await checkSymbiosisControl({item,c,source,targetIds,scene,record,message,sender,applyMarker});
    return;
  }
  if(c.pactAction){
    await resolvePact({item,c,source,record,sender,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.hawkBondAction){
    await resolveHawkBond({item,c,scene,source,targetIds,record,message,applyMarker,sender});
    return;
  }
  if(c.combatBeast){
    await resolveCombatBeast({item,c,source,scene,targetIds,request,record,message,applyMarker,sender});
    return;
  }
  if(c.cerberusHowl&&c.cerberusHowl!==(Number(item.actor.system.estagio)>=7?8:2))
    throw Error('Selecione o Uivo Aterrador da idade do Cérberus.');
  if(c.duneBeastLeap){
    await resolveDuneLeap({item,c,source,scene,request,message});
    return;
  }
  if(c.puppetRite){
    await resolvePuppetRite({item,c,scene,source,targetIds,sender,record,message,karma:karmaCost,pay:payFxKarma,applyMarker,request});
    return;
  }
  if(c.guideServant){
    await resolveGuideServant({item,c,scene,source,targetIds,sender,record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.deformedUndead){
    await prepareDeformedUndead({item,c,scene,source,targetIds,record,message,karma:karmaCost,pay:payFxKarma,sender});
    return;
  }
  if(c.ghostDragonAction){
    await ghostDragonAction({item,c,source,scene,targetIds,sender,request,message,applyMarker});
    return;
  }
  if(c.goldenControl){
    await useGoldenControl({item,c,source,scene,sender,record,message,request});
    return;
  }
  if(c.campfire){
    await invokeCampfire({item,c,source,scene,request,record,message,karma:karmaCost,pay:payFxKarma,applyMarker,sender});
    return;
  }
  if(c.arcaneLure){
    await prepareArcaneLure({item,c,source,scene,request,targetIds,record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.soulRite){
    await invokeSoulRite({item,c,source,scene,record,message,sender,karma:karmaCost,pay:payFxKarma,applyMarker,target:scene.tokens.get(targetIds[0])});
    return;
  }
  if(c.temporalTranspose){
    await prepareTypedTransposition({item,c,source,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.uncertainAid){
    await resolveAid({item,c,source,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    if(baseAnimation.enabled&&baseAnimation.automatic&&canvas.scene?.id===scene.id)try{
      await playAnimation(item,baseAnimation,{game,canvas,sequencer:globalThis.Sequencer,
        SequenceClass:globalThis.Sequence,sourceToken:source.object,targets:[source.object]});
    }catch(error){console.warn('Visual de Auxílio Incerto indisponível',error);}
    return;
  }
  if(c.tattooTradition){
    await invokeTattooTradition({item,c,source,target:scene.tokens.get(targetIds[0]),record,message,karma:karmaCost,pay:payFxKarma});
    return;
  }
  if(c.animalTattoo){
    await startAnimalTattoo({item,c,source,scene,targetIds,record,message,karma:karmaCost,pay:payFxKarma});
    return;
  }
  if(c.revisedShape){
    await invokeRevisedShape({item,c,source,scene,targetIds,record,message,karma:karmaCost,pay:payFxKarma,applyMarker,sender});
    return;
  }
  if(c.lycanthropy){
    await invokeLycanthropy({item,c,source,scene,record,message,karma:karmaCost,pay:payFxKarma,applyMarker,sender});
    return;
  }
  if(c.deathSonnet){
    await invokeSonnet({item,c,source,scene,record,message,request,karma:karmaCost,pay:payFxKarma,applyMarker,sender});
    return;
  }
  if(c.ancestralTotem){
    await invokeTotem({item,c,source,scene,request,record,message,karma:karmaCost,pay:payFxKarma,applyMarker,sender});
    return;
  }
  if(c.holyIcon){
    await invokeHolyIcon({item,c,source,scene,record,message,karma:karmaCost,pay:payFxKarma,applyMarker,sender});
    return;
  }
  if(c.martyrdom){
    await invokeMartyrdom({item,c,source,scene,record,message,karma:karmaCost,pay:payFxKarma,applyMarker,sender});
    if(baseAnimation.enabled&&baseAnimation.automatic&&canvas.scene?.id===scene.id)try{
      await playAnimation(item,{...baseAnimation,mode:'self',timeMode:'animation'},{game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:source.object});
    }catch(error){console.warn('Visual de Martírio indisponível',error);}
    return;
  }
  if(c.runes){
    await invokeRunes({item,c,scene,source,target:scene.tokens.get(targetIds[0]),request,record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.pyromancy){
    await invokePyromancy({item,c,scene,source,request,record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.weatherField){
    const field=await resolveWeatherField({item,c,rule,scene,source,request,record,message,karmaCost,applyMarker,payFxKarma,allowDesignation:sender.isGM,allowExemptions:sender.isGM});
    const customVisual=item.getFlag(MODULE_ID,'jb2aFx');
    const generic=item.getFlag(MODULE_ID,'compendiumPreset')?.visual==='generic'&&customVisual?.file==='jb2a.magic_signs.circle.02.evocation.complete.red'&&Object.keys(customVisual).length===5&&customVisual.enabled&&customVisual.automatic&&customVisual.mode==='self'&&customVisual.timeMode==='animation';
    const infernoVisual={...animation,...(!customVisual?{enabled:true,automatic:true}:{}),
      ...(!customVisual||generic?{file:'jb2a.fireball.explosion.orange'}:{})};
    const weatherPreset={'inferno':'jb2a.fireball.explosion.orange','ethereal-rain':'jb2a.sleet_storm.01.blue','nature-aid':'jb2a.entangle.green','illusory-fog':'jb2a.fog_cloud.01.white','earthquake':'jb2a.ground_cracks.01.orange'}[c.weatherField.kind];
    if(weatherPreset&&c.weatherField.kind!=='inferno'&&(!customVisual||generic))infernoVisual.file=weatherPreset;
    if(weatherPreset&&infernoVisual.enabled&&infernoVisual.automatic)try{
      const area=visualArea({...c,distance:field.kind==='earthquake'?Math.min(field.radius,12):field.radius},{origin:{x:field.x,y:field.y},direction:0},scene);
      await playAnimation(item,{...infernoVisual,mode:'area',timeMode:'animation',area},{game,canvas,area,
        sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:source.object,
        user:{isGM:true,targets:new Set()}});
    }catch(error){console.warn('O visual de '+item.name+' ficou indisponível.',error);}
    return;
  }
  if(c.dome){
    await resolveDome({item,c,scene,source,request,message,targetIds,karmaCost,applyMarker,payFxKarma});
    return;
  }
  if(c.waterCreature){
    await createWaterCreature(item,c,request,message,sender,scene,source,scale,karmaCost);
    return;
  }
  if(c.stygianAura){
    await resolveStygianAura({item,c,record,scene,source,targetIds,message,sender,applyMarker});
    return;
  }
  if(c.mysticDuet){
    await prepareMysticDuet({item,c,source,targets:targetIds.map(id=>scene.tokens.get(id)),message,karma:karmaCost,pay:payFxKarma,sender,applyMarker});
    return;
  }
  if(c.naturalPair){
    await prepareNaturalPair({item,c,record,message,request,karma:karmaCost,pay:payFxKarma,reviewedTiers});
    return;
  }
  if(c.cambuOffer){
    await openOffering({item,c,message,record,karma:karmaCost,pay:payFxKarma});
    return;
  }
  if(c.familiar){
    await evokeFamiliar({item,c,scene,source,record,message,sender,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.modulation){
    await openMysticModulation({item,c,scene,source,message,request,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.intensify){
    await prepareIntensify({item,c,record,message,request,karma:karmaCost,pay:payFxKarma,allTiers:reviewedTiers});
    return;
  }
  if(c.possession){
    if(traditionWard(scene.tokens.get(targetIds[0])?.actor,item,c))throw Error('O alvo está protegido por Tradição da Tatuagem.');
    const spectralPayment=async()=>{
      if(!consumePower)throw Error('Reserva diária de Possessão indisponível.');
      await consumePower();
    };
    await possessBodies({item,c:c.spectralPossession?{...c,reviewedLevel:c.powerLevel}:c,source,target:scene.tokens.get(targetIds[0]),
      record,message,karma:c.spectralPossession?{force:c.fa}:karmaCost,pay:c.spectralPossession?spectralPayment:payFxKarma,applyMarker});
    return;
  }
  if(c.demonFear){
    await resolveDemonFear({item,c,source,scene,message,applyMarker});
    return;
  }
  if(c.animalFusion){
    await invokeNaturalFusion({item,c,source,scene,record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.animalMimic){
    await mimicAnimals({item,c,source,target:scene.tokens.get(targetIds[0]),scene,record,message,sender,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.animalGrowth){
    await growBoundAnimal({item,c,source,target:scene.tokens.get(targetIds[0]),record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.divineGround){
    await consecrateDivineGround({item,c,source,scene,request,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.counterTotem){
    await evokeCounterTotem({item,c,source,record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.primordialSpheres){
    await evokePrimordialSpheres({item,c,source,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.celestialGuard){
    await invokeCelestialGuard({item,c,source,record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.zoophagy){
    await resolveZoophagy({item,c,source,target:scene.tokens.get(targetIds[0]),record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.arcaneClone){
    await createArcaneClones({item,c,scene,source,target:scene.tokens.get(targetIds[0]),record,message,sender,karma:karmaCost,
      pay:payFxKarma,applyMarker,amount:request.amount});
    return;
  }
  if(c.soulless){
    await resolveSoulless({item,c,source,target:scene.tokens.get(targetIds[0]),record,sender,message,applyMarker});
    return;
  }
  if(c.planindea){
    await resolvePlanindea({item,c,target:scene.tokens.get(targetIds[0]),record,sender,message,consume:consumePower,applyMarker});
    return;
  }
  if(c.chronospecter){
    await chronospecterPower({item,c,source,target:scene.tokens.get(targetIds[0]),record,message,applyMarker});
    return;
  }
  if(c.vitalCreature){
    await openCreatureVital({item,c,source,target:scene.tokens.get(targetIds[0]),record,message,applyMarker});
    return;
  }
  if(c.vitalSacrifice){
    await resolveVitalSacrifice({item,c,source,target:scene.tokens.get(targetIds[0]),request,record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.bloodRitual){
    await resolveBloodRitual({item,c,source,target:scene.tokens.get(targetIds[0]),request:{...request,amount:request.amount??0},
      record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.rewind){
    await applyRewind({item,c,record,target:scene.tokens.get(targetIds[0]),message,sender,karma:karmaCost,pay:payFxKarma});
    return;
  }
  if(c.mindInvasion){
    await beginInvasion({item,c,source,target:scene.tokens.get(targetIds[0]),message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.realStory){
    await beginRealStory({item,c,source,targets:targetIds.map(id=>scene.tokens.get(id)),record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.sanctuary){
    await openNaturalSanctuary({item,c,scene,source,request,record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.guardianWeight){
    await evokeForestGuardian({item,c,scene,source,record,message,sender,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.grief){
    await resolveGrief({item,c,source,scene,request:{...request,targetIds},record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.mortalBond){
    await applyMortalBond({item,c,source,targets:targetIds.map(id=>scene.tokens.get(id)),message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.reciprocity){
    await applyReciprocity({item,c,source,target:scene.tokens.get(targetIds[0]),message,request,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.celestialTransfer){
    await transferCelestial({item,c,record,source,targets:targetIds.map(id=>scene.tokens.get(id)),message,karma:karmaCost,pay:payFxKarma,sender});
    return;
  }
  if(c.musicSync){
    await synchronizeMusic({item,c,record,source,target:scene.tokens.get(targetIds[0]),scene,message,karma:karmaCost,pay:payFxKarma});
    return;
  }
  if(c.reproduceSpell){
    await reproduceCast({item,c,record,source,scene,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.bardEncore){
    await prepareBardEncore({item,c,record,source,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.ascension){
    await prepareAscension({item,c,record,source,target:scene.tokens.get(targetIds[0]),message,sender,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.analogousMiracle){
    await prepareAnalogousMiracle({item,c,record,source,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.persistenceBonus){
    await resolvePersistence({item,c,record,message,karma:karmaCost,pay:payFxKarma});
    return;
  }
  if(c.magicalPlanting){
    await resolvePlanting({item,c,record,request,source,scene,message,karma:karmaCost,pay:payFxKarma});
    return;
  }
  if(c.elementalReceptacle){
    await prepareElementalReceptacle({item,c,record,source,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.creatureRepertoire){
    await resolveCreatureRepertoire({item,c,record,scene,source,sender,message});
    return;
  }
  if(c.perfection){
    await resolvePerfection({item,c,record,message,karma:karmaCost,pay:payFxKarma});
    return;
  }
  if(c.phaseOut){
    await applyPhaseOut({item,c,source,scene,sender,record,message,request,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.imbueSpirit){
    await resolveImbuement({item,c,source,scene,sender,message,request,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.detection){
    await resolveDetection({item,c,source,scene,sender,record,message,request,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.ominousArt){
    await resolveOminousArt({item,c,record,scene,source,sender,request,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.metalLimbs){
    await resolveMetalLimbs({item,c,scene,source,ids:targetIds,sender,record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.infernalSphere){
    const radius=await resolveInfernalSphere({item,c,scene,source,ids:targetIds,request,sender,message,karma:karmaCost,pay:payFxKarma,applyMarker,attackResult});
    if(radius&&animation.enabled&&animation.automatic)try{
      const area=visualArea({...c,shape:'circle',distance:radius},request,scene);
      await playAnimation(item,{...animation,mode:'area',timeMode:'instant',area},
        {game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:source.object,area,user:{isGM:true,targets:new Set()}});
    }catch(error){console.warn('O visual da Esfera Infernal ficou indisponível.',error);}
    return;
  }
  if(c.cruineJudgement||c.fertility){
    const context={item,c,scene,source,ids:targetIds,sender,record,request,message,karma:karmaCost,pay:payFxKarma,applyMarker};
    if(c.cruineJudgement)await applyCruineVerdict(context);else await applyFertility(context);
    return;
  }
  if(c.ultimateTree){
    if(c.ultimateTree.burned)await releaseBurnedTree({item,target:scene.tokens.get(targetIds[0]),sender,message});
    else await animateFinalTrees({item,c,scene,source,sender,request,targetIds,message,karma:karmaCost,pay:payFxKarma});
    return;
  }
  if(c.reanimateHours){
    await reanimateCorpse({item,c,scene,target:scene.tokens.get(targetIds[0]),sender,record,message,karma:karmaCost,pay:payFxKarma});
    return;
  }
  if(c.flyingCloud){
    await resolveFlyingCloud({item,c,record,scene,source,sender,request,message,karma:karmaCost,pay:payFxKarma});
    return;
  }
  if(c.dreamFriend){
    await resolveDreamFriend({item,c,record,scene,source,sender,request,message,karma:karmaCost,pay:payFxKarma});
    return;
  }
  if(c.shadowBeast){
    await resolveShadowBeast({item,c,source,message});
    return;
  }
  if(c.waterSpirit){
    await resolveWaterSpirit({item,c,scene,source,request,message,applyMarker});
    return;
  }
  if(c.manaDrain){
    await resolveManaDrain({item,c,record,scene,source,sender,request,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.heroicBlood){
    await resolveHeroicBlood({item,c,source,scene,sender,record,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.lastBattle){
    await resolveLastBattle({item,c,source,scene,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.warPaint){
    await resolveWarPaint({item,c,source,scene,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.warBlessing){
    await resolveWarBlessing({item,c,scene,source,targetIds,record,sender,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.perfectionism){
    await resolvePerfectionism({item,c,message,karma:karmaCost,pay:payFxKarma});
    return;
  }
  if(c.badLuck){
    await resolveBadLuck({item,c,target:scene.tokens.get(targetIds[0]),scene,source,message,request,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.seduction){
    await resolveSeduction({item,c,request,target:scene.tokens.get(targetIds[0]),sender,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.odor){
    await resolveOdor({item,c,request,source,scene,sender,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.intimidatingRoar){
    await resolveIntimidatingRoar({item,c,request,scene,source,sender,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    const visual=item.getFlag(MODULE_ID,'jb2aFx')?animation:{...animation,enabled:true,automatic:true,file:'jb2a.soundwave.01.blue'};
    if(visual.enabled&&visual.automatic)try{
      const area=visualArea({shape:'circle',distance:8,width:1,angle:360},{origin:source.object.center,direction:0},scene);
      await playAnimation(item,{...visual,mode:'area',timeMode:'animation',area},{game,canvas,sequencer:globalThis.Sequencer,
        SequenceClass:globalThis.Sequence,area,sourceToken:source.object,user:{isGM:true,targets:new Set()}});
    }catch(error){console.warn('Visual de Rugido Intimidador indisponível.',error);}
    return;
  }
  if(c.soundField){
    if(!Array.isArray(request.soundKnown)||request.soundKnown.some(id=>!scene.tokens.get(id)||scene.tokens.get(id).hidden&&!sender.isGM))
      throw Error('Confira quem foi marcado antes da evocação.');
    const entry=await resolveNoise({item,c,scene,source,request,record,message,karma:karmaCost,applyMarker,pay:payFxKarma});
    const visual=item.getFlag(MODULE_ID,'jb2aFx')?animation:{...animation,enabled:true,automatic:true,file:'jb2a.soundwave.01.blue'};
    if(entry&&visual.enabled&&visual.automatic)try{
      const config={...visual,mode:'area',timeMode:'animation',area:visualArea({shape:'circle',distance:entry.kind==='fascination'?8:entry.radius,width:1,angle:360},{origin:entry.origin,direction:0},scene)};
      await playAnimation(item,config,{game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,
        area:config.area,sourceToken:source.object,user:{isGM:true,targets:new Set()}});
    }catch(error){console.warn('Visual sonoro indisponível.',error);}
    return;
  }
  if(c.spiritRules){
    await resolveSpirit({item,c,source,scene,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.body){
    await resolveBodyCast({item,c,record,source,scene,targetIds,sender,message,karma:karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.ambush){
    await startBote({item,c,source,target:scene.tokens.get(targetIds[0]),scene,message,karmaCost,pay:payFxKarma,applyMarker});
    return;
  }
  if(c.silenceArea){
    const carrier=c.silenceArea.mobile?scene.tokens.get(targetIds[0]):null;
    const entry=await resolveSilence({item,c,scene,source,target:carrier,point:request.origin,message,karma:karmaCost,
      applyMarker,pay:payFxKarma});
    if(consumePower)await consumePower();
    if(entry&&animation.enabled&&animation.automatic)try{
      const config=entry.follows?{...animation,mode:'targets',timeMode:'instant'}:
        {...animation,mode:'area',timeMode:'instant',area:visualArea({...c,shape:'circle',distance:entry.radius},{origin:entry.origin,direction:0},scene)};
      await playAnimation(item,config,{game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,
        area:config.area,sourceToken:source.object,user:{isGM:true,targets:new Set(carrier?.object?[carrier.object]:[])}});
    }catch(error){console.warn('O visual de Silêncio ficou indisponível.',error);}
    return;
  }
  if(c.summonedBeast){
    const result=await castBeast({item,c,request,message,sender,scene,source,scale,karma:karmaCost});
    if(animation.enabled&&animation.automatic)try{
      await playAnimation(item,{...animation,mode:'targets',timeMode:'instant'},
        {game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,sourceToken:source.object,
          user:{isGM:true,targets:new Set([result.token.object])}});
    }catch(error){console.warn('O visual de '+item.name+' ficou indisponível.',error);}
    return;
  }
  if(c.summon){
    if(c.envoyCategory!==undefined && request.summonForms?.[0]!==c.summons[0].formUuid){
      const choices=await apeloEnvoys(item.actor,c.envoyCategory);
      const envoy=choices.find(entry=>entry.formUuid===request.summonForms?.[0]);
      if(!envoy)throw Error('O enviado escolhido já não corresponde ao deus e ao nível de Apelo.');
      c.summons=[envoy];
    }
    if(c.preparedSummon)c.summons=await preparedEntries(item.actor,c,request.summonForms,sender);
    if(record)c.summonOrder=record.subject;
    if(c.chronogenesis)validateCronogenesis(item.actor.uuid,c.chronogenesis.kind);
    const physicalCost=c.chronogenesis?cronogenesisPayment(item.actor,c.chronogenesis):null;
    await scheduleSummons(item,c,request,message,sender,karmaCost||physicalCost||consumePower?async(deformed)=>{
      if(karmaCost)await payFxKarma(item.actor,karmaCost,deformedPayment(deformed));
      if(physicalCost)await item.actor.update(physicalCost);
      if(consumePower)await consumePower();
    }:null);
    await processSummonJobs();
    return;
  }
  if(item.type==='Magia'&&karmaCost){
    const penalty=houndEvocationPenalty(item.actor);
    if(penalty){karmaCost={...karmaCost,force:karmaCost.force-penalty};c.fa-=penalty;}
  }
  if(c.resolution==="rm")c.fa+=c.resistanceBonus;
  const preparedGem=c.gemPhase?findPreparedGem(item.actor,c):null;
  let obsoleteRecords=[];
  if(c.recordGroup&&!c.recordTargets){
    const limit=c.recordLimit??Object.entries(c.recordLimitByKnown??{}).reduce((max,[tier,value])=>Number(tier)<=Number(item.system.nivel)?Math.max(max,value):max,0);
    const calendar=calendarNow(game);
    const existing=item.actor.effects.filter(effect=>{
      const timer=effect.getFlag(MODULE_ID,'spellTimer');
      const now=timer?.clock==='world'?game.time.worldTime:calendar;
      return timer?.recordGroup===c.recordGroup&&!effect.disabled&&!timer.expired&&
        (!Number.isFinite(timer.endsAt)||now===null||now<timer.endsAt);
    });
    if(existing.length>=limit){
      if(!c.replaceOldestRecord)throw Error('O limite de '+limit+' itens ativos foi atingido.');
      obsoleteRecords=existing.sort((a,b)=>(a._stats?.createdTime??0)-(b._stats?.createdTime??0))
        .slice(0,existing.length-limit+1).map(effect=>effect.id);
    }
  }
  if(c.moveCasterDistance){
    const position=source.object?.center;
    const {x,y}=request.origin;
    const rect=canvas.dimensions.sceneRect;
    const left=x-source.object?.w/2,top=y-source.object?.h/2;
    if(!position||Math.hypot(position.x-x,position.y-y)>c.moveCasterDistance*scale+0.001)
      throw Error('O destino deve estar a até '+c.moveCasterDistance+' metros da origem.');
    if(left<rect.x||top<rect.y||left+source.object.w>rect.right||top+source.object.h>rect.bottom)
      throw Error('Posicione todo o token dentro da cena.');
    await message.update({[`flags.${MODULE_ID}.castRequest.status`]:'running'});
    try{
      if(karmaCost)await payFxKarma(item.actor,karmaCost);
      await source.update({x:left,y:top},{animate:false});
      if(consumePower)await consumePower();
      if(c.effectName)await applyMarker(item.actor,item,c,source.object,message.id,message.whisper);
      await message.update({[`flags.${MODULE_ID}.castRequest.status`]:'done',content:`<p>${esc(item.name)}: evocador deslocado até o ponto escolhido.</p>`});
    }catch(error){
      await message.update({[`flags.${MODULE_ID}.castRequest.status`]:'interrupted',content:`<p>${esc(error.message)} Confira o Karma e a posição da ficha antes de repetir.</p>`});
      throw error;
    }
    return;
  }
  if(c.demonicPrison){
    if(!karmaCost)throw Error('Confirme o Karma de Prisão Demoníaca.');
    const plan=await prepareDemonicPrison(item,c,source,targetIds.map(id=>scene.tokens.get(id)),request);
    const blocked=await enforcePeace(scene,source,[plan.target],{spell:true,attack:true,whisper:message.whisper});
    if(blocked.has(plan.target.id))throw Error('A Área de Paz protege o alvo.');
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      const result=await captureDemon(item,c,plan,karmaCost,message,applyMarker,payFxKarma);
      await message.update({[flag]:'done',content:'<p>'+esc(result.text)+'</p>'+(result.mark?
        '<button type="button" data-release-demonic-prison="'+esc(result.mark.uuid)+'">Libertar por destruição do recipiente ou quebra do encanto</button>':'')});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.prisonShell){
    const target=scene.tokens.get(targetIds[0]);
    if(!karmaCost)throw Error('Confirme o Karma de Aprisionar.');
    availablePrison(item,target);
    const blocked=await enforcePeace(scene,source,[target],{spell:true,attack:true,whisper:message.whisper});
    if(blocked.has(target.id))throw Error('A Área de Paz protege o alvo.');
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      const mark=await createPrison(item,c,target,karmaCost.force,message,applyMarker);
      await message.update({[flag]:'done',content:mark
        ?'<p>'+esc(target.name)+' falhou na RM e está aprisionado.</p><button type="button" data-strike-prison="'+esc(mark.uuid)+'">Registrar golpe contra a prisão</button>'
        :'<p>'+esc(target.name)+' passou na RM.</p>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.spellWall){
    if(!karmaCost)throw Error('Confirme o Karma da muralha.');
    const wall=prepareWall(scene,source,request,c.spellWall,c.range);
    const flag='flags.'+MODULE_ID+'.castRequest.status';
    await message.update({[flag]:'running'});
    try{
      await payFxKarma(item.actor,karmaCost);
      const mark=await installWall({item,source,message,config:c,scene,wall,applyMarker});
      await message.update({[flag]:'done',content:'<p>'+esc(item.name)+' · Defesa L0 · '+wall.segments.length+' trechos.</p>'+
        '<button type="button" data-damage-spell-wall="'+esc(mark.uuid)+'">Aplicar dano a um trecho</button>'});
    }catch(error){
      await message.update({[flag]:'interrupted',content:'<p>'+esc(error.message)+'</p>'});
      throw error;
    }
    return;
  }
  if(c.scenePoint){
    const actorSet=new Map();
    if(c.pointConflictRange){
      for(const actor of [...game.actors,...scene.tokens.map(token=>token.actor)].filter(Boolean))actorSet.set(actor.uuid,actor);
    }
    const center=source.object?.center,{x,y}=request.origin,rect=canvas.dimensions.sceneRect;
    const range=c.pointRangePerKnown?c.pointRangePerKnown*Number(item.system.nivel):c.scenePointRange;
    if(range!==undefined&&(!Number.isFinite(range)||!center||(range===1.5?edgeDistance(scene,source,request.origin,{point:true})*scale:Math.hypot(x-center.x,y-center.y))>range*scale+0.001))
      throw Error('O ponto escolhido deve estar a até '+range+' metros do evocador.');
    if(x<rect.x||y<rect.y||x>=rect.right||y>=rect.bottom)
      throw Error('Escolha um ponto dentro da cena.');
    const region=c.terrainZone?.kind==='inviolable'?
      prepareInviolable(scene,c.terrainZone,source,request.amount,request.terrainKnown,level,message.whisper):null;
    if(region&&(!karmaCost||karmaCost.sphereDraw||region.expense>karmaCost.available-karmaCost.spent))
      throw Error('O Karma pessoal precisa cobrir o efeito inicial e a expansão da região.');
    const flag=`flags.${MODULE_ID}.castRequest.status`;
    await message.update({[flag]:'running'});
    try{
      if(karmaCost)await payFxKarma(item.actor,karmaCost,{},region?.expense??0);
      const conflicts=[];
      for(const actor of actorSet.values())for(const effect of actor.effects){
        const timer=effect.getFlag(MODULE_ID,'spellTimer'),point=timer?.scenePoint;
        const clock=timer?.clock==='world'?game.time.worldTime:calendarNow(game);
        if(effect.disabled||timer?.expired||!timer?.pointConflictRange||point?.sceneId!==scene.id)continue;
        if(Number.isFinite(timer.endsAt)&&clock!==null&&clock>=timer.endsAt)continue;
        if(Math.hypot(x-point.x,y-point.y)<c.pointConflictRange*scale)conflicts.push(effect);
      }
      if(conflicts.length){
        for(const effect of conflicts)await effect.delete();
        await message.update({[flag]:'done',content:'<p>As magias Armadilha a menos de 10 metros se dissiparam.</p>'});
        return;
      }
      if(!c.effectName){
        await message.update({[flag]:"done",content:`<p>${esc(item.name)} · ${esc(record?.subject??scene.name)}. Efeito imediato no ponto indicado.</p>`});
        return;
      }
      const naturalTrap=c.naturalTrap?prepareTrap(scene,{x,y},c.naturalTrap,c.reviewedLevel+Number(item.actor.system.atributos?.AUR??0),message.whisper):null;
      const terrainZone=region?.zone??(c.terrainZone?prepareTerrainZone(scene,{x,y},c.terrainZone,source,request.terrainKnown,karmaCost?.force??c.fa,message.whisper):null);
      if(region)c.effectNote+=' Raio solicitado: '+region.zone.radius+' m. Karma total: '+(karmaCost.spent+region.expense)+'.';
      await applyMarker(item.actor,item,c,source.object,message.id,message.whisper,{scenePoint:{sceneId:scene.id,x,y},naturalTrap,terrainZone,castKarma:karmaCost?.spent});
      if(consumePower)await consumePower();
      if(c.successCooldownDays)await recordProjectionCooldown(item.actor,c.successCooldownDays);
      if(obsoleteRecords.length)await item.actor.deleteEmbeddedDocuments("ActiveEffect",obsoleteRecords);
      await message.update({[flag]:'done',content:`<p>${esc(item.name)}: ponto registrado na aba Efeitos.</p>`});
    }catch(error){
      await message.update({[flag]:'interrupted',content:`<p>${esc(error.message)} Confira o Karma e a aba Efeitos antes de repetir.</p>`});
      throw error;
    }
    return;
  }
  // Ponto é apenas visual. Dados antigos de ataque, RM e transformação são ignorados.
  if(c.shape==='point'){
    const area=visualArea(c,request,scene);
    await message.update({[`flags.${MODULE_ID}.castRequest.status`]:'running'});
    try {
      await playAnimation(item,{...animation,mode:'area'},{game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,
        strict:true,area,sourceToken:source.object??canvas.tokens.placeables.find(t=>t.id===source.id),user:{isGM:true,targets:new Set()}});
      if(karmaCost)await payFxKarma(item.actor,karmaCost);
      await message.update({[`flags.${MODULE_ID}.castRequest.status`]:'done',content:`<section class="tagmar-fx-summary">${await itemCard(item)}<p class="mediaeval">Efeito posicionado no mapa.${animation.timeMode==='calendar'?' Duração registrada na aba Efeitos do evocador.':''}</p></section>`});
    }catch(error){
      await message.update({[`flags.${MODULE_ID}.castRequest.status`]:'interrupted',content:`<p>Efeito no ponto interrompido: ${esc(error.message)}</p>`});
      throw error;
    }
    return;
  }
  const animationArea=animation.enabled&&animation.mode==='area'?visualArea(c,request,scene):null;
  const primary=c.splashRadius>0?canvas.tokens.get(targetIds[0]):null;
  const nearby=primary?canvas.tokens.placeables.filter(token=>token.id!==primary.id&&token.actor&&
    Math.hypot(token.center.x-primary.center.x,token.center.y-primary.center.y)<c.splashRadius*scale):[];
  const line=c.lineThroughTargets?spellLineTargets(source.object,canvas.tokens.get(targetIds[0]),c.range*scale,scene.grid.size):null;
  const targets=line??(primary?[primary,...nearby]:autoOpponents?targetIds.map(id=>canvas.tokens.get(id)):canvas.tokens.placeables.filter(t=>t.actor&&(c.shape==='self'||acceptsTarget(source,t,c.targetFilter))&&
    (c.shape==='self'?t.id===source.id:c.shape==='targets'?targetIds?.includes(t.id):
      ((c.targetMode!=='source-area'||['Personagem','NPC'].includes(t.actor.type))&&(!c.areaMarked||targetIds.includes(t.id))&&(c.includeCaster||t.id!==source.id)&&(insideArea(t.center,request.origin,request.direction,c,scale)||anchor&&t.id!==anchor.id&&insideArea(t.center,anchor.center,request.direction,c,scale))&&(!anchor||t.id!==anchor.id)))));
  if(c.hostileRoar&&![1,-1].includes(source.disposition))throw Error('Defina o lado do evocador e dos inimigos na cena.');
  // Tokens vinculados à mesma ficha compartilham a reserva; não causar dano duplicado.
  const recipients=new Map();
  for(const target of targets){
    if(!target?.actor)continue;
    if(c.hostileRoar&&!roarRecipient(c,source,target.document,targetIds))continue;
    if(c.annihilation==='wave'&&(!['Personagem','NPC'].includes(target.actor.type)||target.document.elevation!==source.elevation))continue;
    if(!recipients.has(target.actor.uuid))recipients.set(target.actor.uuid,target);
  }
  let unique=[...recipients.values()].filter(t=>(!c.spectralTerror||terrorForce(t.actor,c.spectralTerror)>0)&&(!c.livingOnly||validLivingTarget(t.actor))&&eligibleInfluenceTarget(item.actor,t.actor,c));
  const puppetImpact=redirectPuppetTargets(unique,item,c,scene);
  unique=puppetImpact.targets;
  if(c.assembly){
    if(!karmaCost)throw Error('Confirme o Karma de Convocação.');
    unique=assemblyTargets(c,item.actor,unique,request.resisting);
  }
  if(c.rush){
    c.rushState=prepareRush(c.rush,source,unique,scale);
    unique=unique.filter(token=>token.id===source.id);
  }
  if(c.posture)c.useKey+='-'+item.actor.uuid;
  if(c.posture&&(!Number.isInteger(Number(item.actor.system.estagio))||Number(item.actor.system.estagio)<1||
    unique.some(token=>!Number.isInteger(moraleDefense(token.actor)))))throw Error('Confira o Moral dos alvos e o Estágio do evocador.');
  await validateConjuredTarget(conjuration,source.object,unique,scene);
  if(stygianAttack)validateStygianTarget(source.object,unique,scene);
  if(augments.some(({rule})=>rule.ordinaryBlade)){
    for(const token of unique)await confirmOrdinaryBladeTarget(token);
    augments=weaponAugments(item);
  }
  if(conjuration){activeConjuration(item);await refreshConjuredDamage(item,conjuration);}
  if(c.amuletMax){
    await resolveAmulet(item,c,unique[0],message,karmaCost,applyMarker,payFxKarma);
    return;
  }
  if(c.markProfile?.kind==='arcane')validateArcaneLimit(item.actor,c.markProfile,unique[0]?.actor);
  const mental=validateMentalTargets(c.mental?.ask,unique,request.mentalTargets);
  let alentoAfter;
  if(c.alentoCost){
    const target=unique[0]?.actor,key=energyKey(item.actor,'EH'),value=item.actor.system[key]?.value;
    if(!target||target.statuses.has('sleep')||target.statuses.has('unconscious'))throw Error('Aplique a canção quando o beneficiado estiver acordado.');
    if(!Number.isFinite(value))throw Error('Confira a EH do bardo.');
    alentoAfter=Math.max(0,value-c.alentoCost);
  }
  let blessingSacrifice=null;
  if(c.blessing){
    checkBlessingTargets(unique);
    if(c.casterEHSacrifice){
      const key=energyKey(item.actor,'EH'),value=item.actor.system[key]?.value;
      if(!Number.isFinite(value)||value<c.casterEHSacrifice)throw Error('A EH do sacerdote não cobre o sacrifício.');
      blessingSacrifice={['system.'+key+'.value']:value-c.casterEHSacrifice};
    }
  }
  if(c.targetEFSacrifice&&unique.some(({actor})=>!['Personagem','NPC'].includes(actor.type)||!Number.isFinite(actor.system[energyKey(actor,'EF')]?.value)))
    throw Error('Confira a EF na ficha do alvo.');
  if(c.mental?.kind==='love'&&c.reviewedLevel===15&&unique.length!==2)throw Error('Marque duas fichas distintas.');
  const rayGroups=c.fairyRays?groupFairyRays(c.fairyRays,request.fairyRays,new Map(unique.filter(token=>
    !['Tropa','Veiculo','Inventario'].includes(token.actor.type)&&token.actor.uuid!==item.actor.uuid&&Number.isFinite(Number(token.actor.system.rm))
  ).map(token=>[token.id,token.actor.uuid]))):null;
  if(rayGroups)unique=unique.filter(token=>rayGroups.has(token.id));
  let legionReserve=[];
  if(c.legion){
    const candidates=new Map(unique.filter(token=>['Personagem','NPC'].includes(token.actor.type)).map(token=>[token.id,token]));
    if(candidates.size!==targetIds.length)throw Error('Marque apenas um token por ficha elegível.');
    const first=initialLegionTargets(c.legion,targetIds,request.legionInitial);
    legionReserve=targetIds.filter(id=>!first.includes(id)).map(id=>candidates.get(id));
    unique=first.map(id=>candidates.get(id));
  }
  const peaceAttack=!!c.harmony||!!rayGroups||!!c.mysticRoots||item.type==='Combate'||c.resolution==='attack'||c.directEF||!c.healing&&(c.damage>0||c.ehLoss>0||c.karmaDamage);
  const blockedByPeace=peaceAttack?await enforcePeace(scene,source,unique.map(target=>target.document),{attack:true,whisper:message.whisper}):new Set();
  if(blockedByPeace.size){
    unique=unique.filter(target=>!blockedByPeace.has(target.id));
    if(!unique.length){
      await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'blocked',content:'<p>A Área de Paz impediu o ataque.</p>'});
      return;
    }
  }
  if(c.mysticPrison&&(unique.length!==1||demonRank(unique[0].actor)!==c.mysticPrison.rank))
    throw Error('Marque um demônio do tipo indicado e que ainda possa receber Pentagrama Místico.');
  if(c.tetherKeepAcrossScenes&&unique.some(token=>Math.hypot(token.center.x-source.object.center.x,token.center.y-source.object.center.y)>c.tetherRange*scale))
    throw Error('O alvo já está além do alcance do Vínculo.');
  if(c.onePledge&&!unique.length)throw Error('Este alvo já foi afetado por Piedade.');
  if(c.restoreConstruct){
    const state=summonState(unique[0]?.actor);
    const expected="Compendium."+game.system.id+".criaturas-t3er.Actor."+c.restoreConstruct;
    if(!state?.lastingCreation||state.casterUuid!==item.actor.uuid||state.formUuid!==expected||state.summonTier!==c.reviewedLevel)
      throw Error("Marque uma criação sua do mesmo tipo e nível de Geoanimação.");
  }
  maxSpellWeight(c.maxWeight,unique);
  checkAugmentRound(item,c.attackAugment);
  validateAnimalGroup(item.actor,unique,c);
  if(c.enmity&&unique.length!==2)throw Error('Marque duas fichas distintas para Inimizade.');
  if(c.revivalFloor!==undefined&&unique.some(({actor})=>{
    const value=energyEF(actor);
    return !Number.isFinite(value)||value>=0||value<c.revivalFloor;
  }))throw Error('A Dádiva exige um morto com EF de '+c.revivalFloor+' a −1 para este nível.');
  if(c.requiresWound&&unique.some(({actor})=>energyEF(actor)>=Number(actor.system[actor.type==="NPC"?"ef_npc":"ef"]?.max)))throw Error("O alvo precisa ter dano na EF e uma ferida exposta.");
  if(c.sharedResistance&&c.minTargets===2&&unique.length!==2)throw Error("Marque duas fichas distintas.");
  if(c.recordTargets)checkTargetRecords(item.actor,c,unique);
  if(c.extendLife&&unique.some(({actor})=>actor.getFlag(MODULE_ID,"lifeExtended")))throw Error("O alvo já recebeu Estender Juventude.");
  const necroOwn=c.necrocontrol?checkNecrocontrol(item,c,unique,targetIds,request.necroCreated):null;
  if(!necroOwn&&c.controlKind==='undead')checkUndeadControl(item,unique);
  if(c.karmaPerTarget){
    if(!unique.length||unique.some(({actor})=>Number(actor.system.estagio)!==0))throw Error('Marque somente aldeões sem Estágio.');
    if(!karmaCost||karmaCost.spent*unique.length>karmaCost.available)throw Error('Karma insuficiente para todos os aldeões marcados.');
    karmaCost={...karmaCost,spent:karmaCost.spent*unique.length};
  }
  const mentalCost=c.mental?.kind==='reminiscence'?energyLoss(item.actor,c.reviewedLevel*3):null;
  const targetsById=new Map(targets.map(token=>[token.id,token]));
  const strikes=c.beamCount?request.beamTargets.filter(id=>!blockedByPeace.has(id)).map(id=>targetsById.get(id)):unique;
  if(c.projectiles&&unique.length+blockedByPeace.size!==targetIds.length)throw Error('Marque apenas um token por ficha para distribuir os dardos.');
  if(c.projectiles&&unique.length===2&&!unique.some(token=>token.id===request.extraProjectile))
    throw Error('Selecione qual alvo recebe dois dardos.');
  if(c.directEF){
    if(!unique.length)throw Error('Marque as criaturas atingidas.');
    for(const {actor} of unique){
      if(!['Personagem','NPC'].includes(actor.type))throw Error('Para objetos, resolva a alteração de temperatura na mesa.');
      const ef=actor.type==='NPC'?actor.system.ef_npc:actor.system.ef;
      if(!Number.isFinite(ef?.value))throw Error('Confira a EF de '+actor.name+'.');
      if(c.secondaryRF&&!Number.isFinite(actor.system.rf))throw Error('Confira a RF de '+actor.name+'.');
    }
  }
  if(c.ehLoss!==undefined){
    for(const {actor} of unique){
      if(!['Personagem','NPC'].includes(actor.type))throw Error('A perda de EH exige uma ficha de personagem ou PNJ.');
      const energy=actor.type==='NPC'?actor.system.eh_npc:actor.system.eh;
      if(!Number.isFinite(energy?.value))throw Error('Confira a EH de '+actor.name+'.');
    }
  }
  if(c.healing){
    if(!unique.length)throw Error('Marque a ficha que recebeu a cura.');
    for(const {actor} of unique){
      if(!['Personagem','NPC'].includes(actor.type))throw Error('A cura exige uma ficha de personagem ou PNJ.');
      for(const attr of Object.keys(c.healing)){
        const key=attr.toLowerCase()+(actor.type==='NPC'?'_npc':'');
        if(!Number.isFinite(Number(actor.system[key]?.value))||!Number.isFinite(Number(actor.system[key]?.max)))
          throw Error('Confira os valores de '+attr+' de '+actor.name+'.');
      }
    }
  }
  if(c.physicalRounds&&unique.some(({actor})=>typeof actor._rollResistencia!=='function'||
    !Number.isFinite(actor.system.rf)||!Number.isFinite(actor.system[energyKey(actor,'EF')]?.value)))
    throw Error('Confira a RF e a EF nas fichas dos alvos.');
  if(hasBonuses(c)&&unique.some(t=>!['Personagem','NPC'].includes(t.actor.type)))throw Error('Bônus temporários são destinados a Personagens e PNJs.');
  const form=c.transform?await resolveForm(c.formUuid,sender):null;
  if(c.transform&&unique.some(t=>transformationState(t.document)))throw Error('Há um alvo já transformado. Volte à forma original antes de transformar novamente.');
  if(unique.some(t=>t.document.hidden))await message.update({whisper:game.users.filter(u=>u.isGM).map(u=>u.id)});
  const healingScale=c.chooseHealingCompletion?request.healingCompletion:c.fixedHealingScale??1;
  if(![0,0.5,1].includes(healingScale))throw Error('Informe quanto tempo durou a música.');
  const healingCalendar=c.healingCooldown||c.casterHealingCooldown||c.baptismCooldown?calendarNow(game):null;
  const healingTime=game.time.worldTime;
  if(c.healingCooldown&&unique.every(({actor})=>healingCooldownRemaining(actor,'motivationCooldown',healingCalendar,healingTime)>0))
    throw Error('Os ouvintes selecionados já receberam Motivação nas últimas 24 horas.');
  if(c.casterHealingCooldown&&healingCooldownRemaining(item.actor,'mesmerizeCooldown',healingCalendar,healingTime)>0)
    throw Error('O evocador já usou Mesmerizar nas últimas 24 horas.');
  if(c.baptismCooldown&&unique.some(({actor})=>healingCooldownRemaining(actor,'baptismCooldown',healingCalendar,healingTime)>0))
    throw Error('Este alvo já recebeu Batismo nos últimos seis meses.');
  const prophecy=c.prophecyOnce?pendingProphecy(item.actor,record.subject):null;
  if(c.ferventBlood)assertRestorationDay(item.actor);
  const spending={};
  const dailyClock=c.dailyCastKey?calendarNow(game):null;
  const dailyCast=c.dailyCastKey?{clock:dailyClock===null?'world':'tagmar',day:Math.floor((dailyClock??game.time.worldTime)/86400)}:null;
  const previousCast=dailyCast?item.actor.getFlag(MODULE_ID,'dailySpellCasts')?.[c.dailyCastKey]:null;
  if(previousCast?.day===dailyCast?.day&&dailyCast&&previousCast.clock===dailyCast.clock)
    throw Error(item.name+' só pode ser usado uma vez por dia.');
  const dailyRecord=c.dailyAuraLimit?dailyAuraRecord(item.actor):null;
  const resourceAction=validateResourceAction(item,c,rule,request,unique,karmaCost);
  if(c.divination&&rule.amountLabel&&record)record.subject+=" · "+rule.amountLabel+": "+request.amount;
  if(c.sacrificeLimits){
    const suffix=item.actor.type==='NPC'?'_npc':'';
    for(const [resource,max] of Object.entries(c.sacrificeLimits)){
      const spent=request.sacrifice?.[resource],available=item.actor.system[resource+suffix]?.value;
      if(!Number.isSafeInteger(spent)||spent<1||spent>max||!Number.isFinite(available)||spent>available)throw Error('Confira o sacrifício de '+resource.toUpperCase()+' e o saldo da ficha.');
      spending['system.'+resource+suffix+'.value']=available-spent;
    }
    c.duration=request.sacrifice.eh;
    c.effectNote+=' Sacrifício: '+request.sacrifice.ef+' EF (−'+request.sacrifice.ef+' para acertar o protegido) e '+request.sacrifice.eh+' EH.';
  }
  phasePreventDamage(item,c);
  if(c.selfDamage&&typeof item.actor._aplicarDano!=="function")throw Error("Confira a ficha do evocador para aplicar o dano do esforço.");
  const previousDistortions=c.distortion?distortionsToReplace(item,c,unique):[];
  const card=await itemCard(item);
  await message.update({[`flags.${MODULE_ID}.castRequest.status`]:'running'});
  const rows=[],affected=[];
  try {
    if(karmaCost&&!c.sphere)await payFxKarma(item.actor,karmaCost);
    if(previousDistortions.length)await replaceDistortion(previousDistortions,syncTemporaryEH);
    if(c.auraElemental&&await collapseElementalProtection(item.actor,c.protectionPool,{aura:true,whisper:message.whisper})){
      await message.update({['flags.'+MODULE_ID+'.castRequest.status']:'done',content:'<p>Aura Elemental e a proteção anterior entraram em colapso.</p>'});
      return;
    }
    if(mentalCost)await item.actor.update(mentalCost);
    if(blessingSacrifice)await item.actor.update(blessingSacrifice);
    if(alentoAfter!==undefined){
      await item.actor.update({['system.'+energyKey(item.actor,'EH')+'.value']:alentoAfter});
      if(alentoAfter===0)await applyMarker(item.actor,item,{
        reviewedLevel:level,duration:8,unit:'hours',effectName:'Canção do Alento · desmaio',
        effectNote:'O bardo desmaiou por exaustão e acorda depois de oito horas de sono.',
        markerKey:'alento-desmaio',asleep:true,conditionStatus:'unconscious',blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true
      },source.object,message.id,message.whisper);
    }
    if(consumePower)await consumePower();
    if(c.shakras){
      const key=item.actor.type==='NPC'?'ef_npc':'ef';
      await item.actor.update({['system.'+key+'.value']:1});
    }
    if(duskLightning)await markDuneLightning(scene,duskLightning);
    if(prophecy)await item.actor.setFlag(MODULE_ID,"prophecyConsultations",prophecy);
    if(c.gemPhase==="capture")await preparedGem.delete();
    if(dailyCast)await item.actor.update({['flags.'+MODULE_ID+'.dailySpellCasts.'+c.dailyCastKey]:dailyCast});
    if(dailyRecord)await item.actor.setFlag(MODULE_ID,"pressagioDaily",dailyRecord);
    if(resourceAction?.spending)await item.actor.update(resourceAction.spending);
    if(c.sacrificeLimits)await item.actor.update(spending);
    if(c.donorLimit)c.damage+=4*await drawCataclysmKarma(candidates,karmaCost?.force??c.fa,message.whisper);
    const selfDamage=c.selfDamage?await splitDuetCastLife(item.actor,c.selfDamage):0;
    if(selfDamage)await item.actor._aplicarDano({valor:selfDamage,isCura:false,curaTipo:null,isCritico:false},source.object);
    if(c.song&&c.duration>20&&unique.length)await applyMarker(item.actor,item,{effectName:"Canção do Sono · concentração",
      effectNote:"Remova este efeito ao parar de tocar.",songChannel:{id:message.id,sceneId:scene.id},markerKey:message.id,
      reviewedLevel:c.reviewedLevel,duration:c.duration,unit:"rounds"},source.object,message.id,message.whisper,{castKarma:karmaCost?.spent});
    if(c.casterDuration)await applyMarker(item.actor,item,{effectName:item.name+" "+c.reviewedLevel,reviewedLevel:c.reviewedLevel,
      duration:c.casterDuration,unit:"rounds",effectNote:c.effectNote},source.object,message.id,message.whisper);
    if(c.casterHealingCooldown)await item.actor.setFlag(MODULE_ID,'mesmerizeCooldown',{
      calendar:healingCalendar===null?null:healingCalendar+c.casterHealingCooldown,world:healingTime+c.casterHealingCooldown
    });
    if(unique.length)await spendSpitShot(conjuration,scene);
    if(unique.length)await markGripControlled(item,conjuration,scene);
    if(unique.length)await consumeAmmoOnce(item);
    const linkedResistance=new Map();
    if(c.sharedResistance&&strikes.length===2){
      for(const token of strikes){ const actor=token.actor;
        if(!Number.isFinite(Number(actor.system.rm)))throw Error('Confira a RM das duas criaturas.');
        const answer=encoreSuppressesSave(actor,encore)?{success:false}:await spellResistance(actor,c.fa,'Magía',{whisper:message.whisper,card:message,token});
        if(typeof answer?.success!=='boolean')throw Error('O sistema não retornou o resultado da RM.');
        linkedResistance.set(actor.uuid,answer);
      }
    }
    const healingOrAttackDie=divineGroundDie(scene,source,item,c);
    const sharedRoll=c.sharedAttackRoll&&strikes.length?await new Roll(healingOrAttackDie).evaluate():null;
    const areaDamage = !c.healing && c.damage>0 && ['circle','cone','line'].includes(c.shape);
    const shields = areaDamage ? sceneShields(scene) : [];
    const impacts = new Map();
    const reflection=new Map(),directTargets=strikes.length;
    const originalConfig=c,originalCost=karmaCost;
    for(const token of strikes){
      const actor=token.actor,returnedForce=reflection.get(token.id);
      let c=originalConfig,karmaCost=originalCost;
      const shelter=shelterFor(shields,token.center,source.object.center,request.origin);
      if(shelter){
        // Uma explosão é um impacto no mesmo domo, mesmo com vários ocupantes.
        if(!impacts.has(shelter.effect.uuid)){
          let detail='Confira o dano da magia para a soma manual desta rodada.';
          if(c.fireballLevel){
            const roll=sharedRoll??await new Roll(healingOrAttackDie).evaluate();
            const column=(originalCost?.force??c.fireballLevel+Number(item.actor.system.atributos?.AUR??0)+Number(item.system.total?.valorKarma??0))-roarAttackPenalty(item.actor);
            const hit=attackResult(game.tagmar.tabela_resol,column,roll.total,c.damage);
            detail=hit.color==='cinza'?'Crítico contra o domo. Determine o dano do crítico para a soma manual.':'Dano ao domo nesta rodada: '+hit.damage+'.';
            await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:item.actor}),whisper:message.whisper,
              flavor:'<p>'+esc(item.name)+' · '+esc(shelter.effect.name)+' · '+esc(detail)+'</p>'});
          }
          impacts.set(shelter.effect.uuid,detail);
          rows.push({name:shelter.effect.name,description:detail,damage:0,critical:false,applied:false,stage:'done',damageApplied:false,shieldImpact:true});
        }
        rows.push({name:token.name,tokenUuid:token.document.uuid,actorUuid:actor.uuid,description:'Protegido pelo Escudo Místico',damage:0,critical:false,applied:false,stage:'done',damageApplied:false,shielded:true});
        continue;
      }
      if(!returnedForce&&originalCost&&item.type==='Magia'&&!c.nonmagicalPower&&!c.manaDrain){
        const absorbed=await absorbIncomingMana({item,source,token,c,cost:originalCost,message,castConfiguration});
        if(absorbed?.blocked){
          rows.push({name:token.name,tokenUuid:token.document.uuid,actorUuid:actor.uuid,
            description:absorbed.description,damage:0,applied:false,critical:false,stage:'done'});
          continue;
        }
        if(absorbed?.config){c=absorbed.config;karmaCost=absorbed.cost;}
      }
      let reflectedDefense;
      if(!returnedForce&&source.object){
        const attempt=await reflectDirected({item,c,token,source,message,force:karmaCost?.force??c.fa,count:directTargets});
        if(attempt){
          reflectedDefense=c.resolution==='rm'?attempt.outcome:null;
          if(attempt.returned){
            reflection.set(source.id,attempt.returned);
            strikes.push(source.object);
          }
        }
      }
      if(c.roarFrenzy&&roarRecipient(c,source,token.document,targetIds)==='controlled'){
        const eh=c.roarFrenzy.eh;
        await applyMarker(actor,item,{...c,effectName:item.name+' · vigor',effectNote:'EH temporária para o evocador e suas criaturas.',
          useKey:c.useKey+'-vigor',combatModifier:0,skillModifier:0,combatPenalty:0,skillPenalty:0,
          resourceMode:'bonuses',bonuses:[{attribute:'EH',value:eh}],temporaryEH:eh},token,message.id,message.whisper);
        affected.push(token);
        rows.push({name:token.name,tokenUuid:token.document.uuid,actorUuid:actor.uuid,description:'EH temporária +'+eh,
          damage:0,applied:true,critical:false,stage:'done',damageApplied:false});
        continue;
      }
      const soulPlan=c.soulCapture?await storeSoulCapture({item,actor,c,record,message}):null;
      const originPower=c.powerAlias?{type:item.type,name:c.powerAlias}:item;
      const braveryProtected=!c.nonmagicalPower&&protectedByBravery(actor,originPower,c.powerLevel??c.reviewedLevel);
      if(await infernalGuard(item,level,token.document,scene,message.id,message.whisper)){
        rows.push({name:token.name,tokenUuid:token.document.uuid,description:'Protegido por Manipulação Infernal',damage:0,applied:false,critical:false,stage:'done'});
        continue;
      }
      const dragonWard=bruteSpellWard(actor,item,c)??dragonSpellWard(actor,item,c,karmaCost)??(dragonOrdinaryImmunity(actor)&&isOrdinaryWeapon(item,augments)?'proteção dracônica a armas comuns':null);
      const ward=dragonWard??(traditionWard(actor,originPower,c)?'Tradição da Tatuagem':planindeaImmunity(actor,item,c,augments,isOrdinaryWeapon)?'imunidade da Planindea':phaseDamageBlocked(item,actor,c,augments)?'intangibilidade de Esvaecimento':(specterPhysicalImmune(actor)||spectralOrdinaryImmunity(actor))&&isOrdinaryWeapon(item,augments)?'natureza incorpórea':
        isSpiritFamiliar(actor)&&isOrdinaryWeapon(item,augments)?'imunidade do familiar a armas comuns':
        isLightningElemental(actor)&&isOrdinaryWeapon(item,augments)?'imunidade do Paraelemental do Raio a armas comuns':
        isChronospecter(actor)&&isOrdinaryWeapon(item,augments)?'imunidade do Cronoespectro a armas comuns':
        isRevenant(actor)&&isOrdinaryWeapon(item,augments)?'imunidade do Vingador Negro a armas comuns':
        etherealAstral(actor)&&item.type==='Combate'&&item.system.tipo!=='MAG'?'Forma Etérea do Devorador Astral':
        !c.damageTraits?.includes('divineFire')&&vitalElementImmune(actor,c.damageElement)?'imunidade elemental da criatura':
        phoenixElementImmune(actor,c.damageElement)?'imunidade da Fênix Negra':spectralSensoryImmunity(actor,item,c)?'imunidade do Esqueleto Possuído':spellWard(actor,originPower,c));
      if(ward||braveryProtected||protectedSoul(actor,item,c.reviewedLevel)){
        rows.push({name:token.name,tokenUuid:token.document.uuid,actorUuid:actor.uuid,description:ward?'Imune por '+ward:braveryProtected?'Imune pela Bravura':'Imune pela Purificação da Alma',
          damage:0,applied:false,critical:false,stage:'done',damageApplied:false,...(ward?{spellWard:ward}:braveryProtected?{braveryProtected:true}:{purityProtected:true})});
        await message.update({[`flags.${MODULE_ID}.castResults`]:rows});
        continue;
      }
      if(c.targetEFSacrifice){
        const key=energyKey(actor,'EF'),value=actor.system[key].value;
        await actor.update({['system.'+key+'.value']:value-c.targetEFSacrifice});
      }
      if(c.mysticRoots){
        const outcome=await resolveMysticRoots({item,target:token,source:source.object,config:c,request,requestId:message.id,
          whisper:message.whisper,attackResult,
          apply:(victim,marker)=>applyMarker(victim.actor,item,marker,victim,message.id,message.whisper)});
        const victim=outcome.token;
        const description=(outcome.redirected?'Falha inicial: contra o evocador · ':'')+
          outcome.results.map(result=>'Raiz '+result.root+' '+result.verdict).join(' · ');
        rows.push({name:victim.name,tokenUuid:victim.document.uuid,actorUuid:victim.actor.uuid,description,
          roots:outcome.results,damage:0,applied:outcome.results.some(result=>result.attached),critical:false,stage:'done',damageApplied:false});
        if(outcome.results.some(result=>result.attached))affected.push(victim);
        await message.update({['flags.'+MODULE_ID+'.castResults']:rows});
        continue;
      }
      if(rayGroups){
        const outcome=await resolveFairyRays({item,token,source:source.object,level,force:karmaCost?.force??c.fa,
          selected:rayGroups.get(token.id),whisper:message.whisper,
          apply:marker=>applyMarker(actor,item,marker,token,message.id,message.whisper)});
        rows.push({name:token.name,tokenUuid:token.document.uuid,actorUuid:actor.uuid,...outcome,
          critical:false,stage:'done',damageApplied:outcome.damage>0});
        await message.update({['flags.'+MODULE_ID+'.castResults']:rows});
        continue;
      }
      if(c.necroTerror&&!await reserveNecroTerror(item.actor,actor))continue;
      if(c.gust){
        const breath=c.necroBreath?await resolveNecroBreath(item,token,message):null;
        if(breath&&(breath.critical||breath.percent<50)){
          rows.push({name:token.name,tokenUuid:token.document.uuid,actorUuid:actor.uuid,description:'Hálito encantado',
            damage:breath.damage,applied:breath.damage>0,critical:breath.critical,stage:'done',damageApplied:breath.damage>0});
          continue;
        }
        const outcome=gustOutcome(token,c.gust);
        const description=outcome.rounds?await resolveGust(token,outcome,request.direction,scene):outcome.description;
        if(outcome.rounds)await applyMarker(actor,item,{
          reviewedLevel:c.reviewedLevel,effectName:item.name+' · recuperar-se da queda',
          duration:outcome.rounds,unit:'rounds',conditionStatus:'prone',useKey:'gust-recovery',
          effectNote:description+'. Gaste '+outcome.rounds+' rodada(s) recuperando-se e levantando.',
          nonmagicalPower:c.nonmagicalPower
        },token,message.id,message.whisper);
        rows.push({name:token.name,tokenUuid:token.document.uuid,actorUuid:actor.uuid,description,
          damage:breath?.damage??0,applied:!!outcome.rounds||breath?.damage>0,critical:false,stage:'done',damageApplied:breath?.damage>0});
        await message.update({[`flags.${MODULE_ID}.castResults`]:rows});
        continue;
      }
      if(c.resolution==='attack'){
        await reserveBattleBeastAttack(source,item,token.document);
        const barrier=crossedDome(scene,source,token.document,c.shape==='circle'&&c.targetMode==='placed-area'?request.origin:null);
        if(barrier){
          const impact=await resolveDomeImpact({barrier,item,c,roll:sharedRoll,force:karmaCost?.force,augments,table:game.tagmar.tabela_resol});
          const description=impact.description;
          if(item.type==='Combate'&&augments.length)await spendAttackAugments(augments);
          if(impact.roll)await impact.roll.toMessage({speaker:ChatMessage.getSpeaker({actor:item.actor}),whisper:message.whisper,
            flavor:'<p>'+esc(description)+'</p>'});
          rows.push({name:token.name,tokenUuid:token.document.uuid,actorUuid:actor.uuid,description,damage:0,applied:false,critical:false,stage:'done',damageApplied:false});
          await message.update({['flags.'+MODULE_ID+'.castResults']:rows});
          continue;
        }
      }
      if(peaceAttack&&!c.healing&&!item.flags?.tagmarSync?.healTarget&&!item.flags?.tagmarSync?.healingMode)
        await breakDomination(actor,message.whisper);
      const auraDistance=c.auraElemental?Math.hypot(token.center.x-request.origin.x,token.center.y-request.origin.y)/scale:0;
      let damage=c.auraElemental?auraDamageAt(auraDistance,c.distance,c.damage):c.damage,apply=true,description=c.annihilation==='wave'?'Tremor · faça Acrobacia para evitar a queda':'Sem teste',critical=false,karmaCritical=false;
      const damageAura=c.addAuraToDamage?(Number(item.actor.system.atributos?.AUR)||0):0;
      const baseDamage=Math.max(0,c.damage+damageAura)+(c.projectiles?(unique.length===1?8:unique.length===2&&token.id===request.extraProjectile?4:0):0);
      const furyBonus=bloodFuryAttackBonus(item,actor,scene);
      const nilromColumn=item.type==='Combate'&&nilromRage(item.actor)?3:0;
      const frenzyBonus=wildFrenzyBonus(item);
      const missionBonus=necropotencyAttackBonus(item);
      const youthDamage=item.type==='Combate'&&item.system.tipo&&item.system.tipo!=='MAG'?youthCombat(item.actor).damage:0;
      const manaColumn=manaEnchantmentBonus(item,'column'),manaDamage=manaEnchantmentBonus(item,'damage')+(item.type==='Combate'?lastBattleDamage(item.actor):0)+youthDamage;
      const creatureMode=creatureAttackMode(item),bote=boteForAttack(item,actor,scene),insanity=Boolean(isInsanityAttack(item));
      const pronouncement=deathPronouncementForHit(item,actor);
      const curseForHit=weaponEnchantmentsForHit(item)[0];
      const killFrenzyDamage=matancaDamageBonus(item,scene),killFrenzyWeapon=matancaWeapon(item);
      let riteDecision;
      let attack=null, healing=c.healing, healingRoll=null, conjurationResisted=false;
      if(c.healByRoll){
        const result=await spellResistance(actor,karmaCost?.force??c.fa,'Magía',{whisper:message.whisper,card:message,token});
        if(typeof result?.success!=='boolean')throw Error('O sistema não retornou o resultado da RM.');
        apply=!result.success;
        description=result.success?'O alvo resistiu à cura.':result.waived?'O alvo aceitou a cura.':'O alvo falhou na RM.';
      }
      if(c.healByRoll&&apply){
        const roll=await new Roll(healingOrAttackDie).evaluate();
        const column=Number(item.system.nivel);
        const result=attackResult(game.tagmar.tabela_resol,column,roll.total,c.healing.EH);
        healingRoll={roll,column,result};
        apply=result.damage>0;
        healing={EH:result.damage};
        description=result.color==='cinza'?'Crítico de cura: resolva a quantidade na mesa.':
          result.damage>0?'Cura de '+result.percent+'%':'Nenhuma EH recuperada.';
      }
      if(typeof actor._aplicarDano!=='function')throw Error(`Ficha incompatível: ${token.name}`);
      const resistanceMode=(necroOwn&&!necroOwn.has(token.id))||c.assembly?'rm':c.resolution;
      if(necroOwn?.has(token.id))description='Criação do evocador · controle sem RM';
      if(!c.areaNoRM&&['rm','rf'].includes(resistanceMode)&&!(c.skipRMUnstaged&&Number(actor.system.estagio)===0)){
        const resistance=resistanceMode.toUpperCase();
        if(!Number.isFinite(Number(actor.system[resistanceMode])))throw Error(resistance+' não configurada: '+token.name);
        const repeated=resistanceMode==='rm'&&encoreSuppressesSave(actor,encore);
        let outcome=reflectedDefense??linkedResistance.get(actor.uuid)??(repeated?{success:false}:null)??await spellResistance(actor,returnedForce??(c.spectralTerror?terrorForce(actor,c.spectralTerror):c.fa),resistanceMode==='rm'?'Magía':'Física',{whisper:message.whisper,card:message,token,magical:!c.nonmagicalPower&&(item.type==="Magia"||c.resolution==="rm"||Boolean(c.assembly))});
        if(typeof outcome?.success!=='boolean')throw Error('Atualize o sistema para retornar o resultado da resistência.');
        if(resistanceMode==='rm'){
          const redirects=puppetImpact.counts.get(actor.uuid)??1;
          for(let index=1;index<redirects;index++){
            const duplicate=await spellResistance(actor,returnedForce??c.fa,'Magía',{whisper:message.whisper,card:message,token});
            if(typeof duplicate?.success!=='boolean')throw Error('Confira a RM da magia redirecionada pela marionete.');
            outcome={...outcome,success:outcome.success&&duplicate.success};
          }
        }
        if(!outcome.success&&resistanceMode==='rm'&&item.type==='Magia'&&!c.nonmagicalPower&&await cancelGoldenSpell(actor)){
          rows.push({name:token.name,tokenUuid:token.document.uuid,actorUuid:actor.uuid,description:'Defesa Mágica · 20 de Karma · efeito anulado',
            damage:0,applied:false,critical:false,stage:'done',damageApplied:false});
          await message.update({['flags.'+MODULE_ID+'.castResults']:rows});
          continue;
        }
        if (outcome.success && c.opposedSkill?.empathy) {
          await applyMarker(actor,item,{reviewedLevel:c.reviewedLevel,markerKey:'empatia-resistida',
            duration:7,unit:'days',effectName:item.name+' · RM bem-sucedida',
            effectNote:'Contra esta pessoa, Empatia, Persuasão e Negociação têm dois níveis a mais de dificuldade. Liderança fica indisponível.',
            opposedSkill:{empathy:true,value:-2}},token,message.id,message.whisper);
        }
        apply=!outcome.success;damage=outcome.success?(c.repeatRM&&c.repeatDamage?0:Math.ceil(c.damage*c.resistedDamage/100)):c.damage;
        description=(returnedForce?'Magia refletida · ':'')+(outcome.success?`Passou na ${resistance}`:outcome.waived?'Aceitou o efeito (sem RM)':`Falhou na ${resistance}`);
        if(outcome.success&&resistanceMode==='rm'&&item.type==='Magia'&&['targets','touch-choice'].includes(c.targetMode)&&!c.nonmagicalPower&&astralCreature(actor))
          await astralConvert(actor,karmaCost?.spent,applyMarker,message.whisper);
        if(repeated)description='Bis · efeito anterior ainda ativo, sem nova RM';
        if(c.posture){
          const moral=await resistPosture(actor,Number(item.actor.system.estagio),message.whisper);
          apply=!outcome.success&&!moral.success;
          description+=' · '+(moral.success?'Passou no Moral':'Falhou no Moral');
        }
        if(necroOwn&&outcome.success)description+=' · a mesa conduz a reação contra o evocador';
        if(!outcome.success&&[...linkedResistance.values()].some(result=>result.success)){apply=false;description+='; o outro elo resistiu';}
      }else if(c.resolution==='attack'){
        const physicalPhase=assertImmaterialAttack(item,actor,augments);
        const situational=attackAgainst(item,actor,scene);
        if(situational.blocked)throw Error('A Postura Imponente impede uma ação ofensiva direta contra este Arauto.');
        const terrainBonus=pressureAttack(item,actor,scene).bonus;
        const directionalGaze=gazeAttack(item,actor);
        if(directionalGaze.blocked)throw Error("O Olhar assustador impede atacar este evocador.");
        const fromItem=item.type==='Combate';
        const wildColumn=fromItem||drainWeapon||annihilationWeapon?0:wildWardPenalty(item.actor,actor,{technique:item.type==='Tecnica_Combate'})+wildExhaustion(item.actor,item.type==='Tecnica_Combate'?'technique':'attack');
        const targetPenalties=item.incomingAttackPenalties?.(actor) ?? [];
        const targetColumn=targetPenalties.reduce((sum,entry)=>sum+entry.value,0);
        const challenge=challengeBonus(item.actor,actor)+targetColumn;
        const defense=!fromItem&&c.defense?Number(actor.system.d_ativa?.valor):0;
        if(!Number.isFinite(defense))throw Error(`Defesa não configurada: ${token.name}`);
        const roll=(!returnedForce&&sharedRoll)||await new Roll(returnedForce?'1d20':healingOrAttackDie).evaluate();
        let result;
        if(returnedForce){
          result={...attackResult(game.tagmar.tabela_resol,returnedForce+targetColumn,roll.total,baseDamage),total:returnedForce+targetColumn};
        }else if(drainWeapon){
          const force=Number(item.system.nivel)+Number(item.actor.system.atributos?.AUR??0);
          if(!Number.isFinite(force))throw Error('Confira o nível da magia e a Aura na ficha.');
          result=itemAttackResult(drainWeapon,actor,game.tagmar.tabela_resol,roll.total,challenge,{columnLimit:force,damagePenalty:25});
        }else if(c.fireballLevel||c.spellAttack){
          const column=annihilationWeapon?itemAttackColumn(annihilationWeapon,actor):fromItem?itemAttackColumn(item,actor):c.columnFromKnown?Number(item.system.nivel):karmaCost?.force??(c.innatePower?c.fa:undefined)??(c.fireballLevel??Number(item.system.nivel))+Number(item.actor.system.atributos?.AUR??0)+Number(item.system.total?.valorKarma??0);
          const effectiveColumn=column+(receptacle?.column??0)+wildColumn+frenzyBonus+missionBonus+(darkAugment?.column??0)+challenge+directionalGaze.column+terrainBonus-(fromItem?0:roarAttackPenalty(item.actor));
          result={...attackResult(game.tagmar.tabela_resol,effectiveColumn,roll.total,baseDamage),total:effectiveColumn};
          if(result.color==='branco')Object.assign(result,{percent:0,damage:0});
          if(c.legion&&!result.critical&&result.percent>0)result.damage=Math.max(0,result.damage+(Number(item.actor.system.atributos?.AUR)||0));
          if(c.damageDegree&&!result.critical&&result.percent>0){
            const colors=['branco','amarelo','laranja','vermelho','azul','roxo'];
            const before=colors.indexOf(result.color),after=Math.max(0,Math.min(5,before+c.damageDegree));
            const percent=after===0?0:result.percent+(after-before)*25;
            Object.assign(result,{color:colors[after],percent,damage:Math.ceil(baseDamage*percent/100)});
          }
          if(c.karmaDamage&&result.color==='cinza'){
            karmaCritical=true;
            Object.assign(result,{color:'roxo',critical:false,percent:125,damage:Math.ceil(baseDamage*1.25)});
          }
        }else result=fromItem?itemAttackResult(item,actor,game.tagmar.tabela_resol,roll.total,attackColumnAddition(augments)+manaColumn+furyBonus+nilromColumn+frenzyBonus+challenge+directionalGaze.column+terrainBonus+situational.column+(bote?.bonus??0)+medusaGripColumn(item,actor)+houndAttackColumn(source,item,token.document)+hunterAttackBonus(item,actor,scene)-(physicalPhase?.penalty??0),{additionalPenalty:physicalPhase?.penalty??0}):attackResult(game.tagmar.tabela_resol,c.column-defense+(receptacle?.column??0)+wildColumn+frenzyBonus+missionBonus+(darkAugment?.column??0)+challenge+directionalGaze.column+terrainBonus,roll.total,c.damage);
        if(fromItem&&hasCombatRiteAttack(item)){
          riteDecision=await chooseCombatRiteAttack(item,scene,token,result,message);
          adjustCombatRiteResult(item,result,riteDecision);
        }
        if(bote)await commitBoteUse(bote);
        if(item.type==='Combate')await endCalmedWhenAttacked(item,token,scene);
        if(fromItem)await finishSerenityAttack(item,result);
        bruteOrdinaryCritical(actor,result,Number((fromItem?item.system.dano?.d100:c.fixedBreath?.[100]??baseDamage))||0);
        if(c.fixedBreath&&!result.critical&&result.percent>0)result.damage=c.fixedBreath[result.percent]??result.damage;
        applySizeDamage(item,result,astralCreature(actor)?-1:0);
        if(!result.critical&&result.percent>0)result.damage+=(fromItem?furyBonus:0)+frenzyBonus+missionBonus+killFrenzyDamage+manaDamage;
        if(fromItem)result.damage+=martyrDamageOn(item,actor,scene,result);
        if(!result.critical&&result.percent>0)result.damage=Math.max(0,result.damage+ancestralHawkDamage(item.actor));
        if(fromItem&&augments.length){result.damage+=attackDamageAddition(augments,item,result);await spendAttackAugments(augments);}
        const suppressedCritical=result.color==="cinza"&&immaterialCritical(item.actor,actor);
        if(suppressedCritical)Object.assign(result,{critical:false,percent:0,damage:0});
        damage=result.damage;critical=result.critical;apply=!critical&&result.percent>0;
        description=critical?(result.color==='verde'?'Falha crítica: resolver pela regra específica':'Crítico: resolver pela regra específica'):`${result.color} — ${result.percent}%`;
        if(wildFrenzyMagic(item)&&result.percent>0)description+=' · dano mágico';
        if(suppressedCritical)description="A forma imaterial ignora os efeitos da tabela de crítico.";
        const spit=conjuration?.attack.spit;
        if(spit&&result.color!=='verde'&&(critical||result.percent>0)&&await resistSpit(actor,spit.force,message.whisper)){
          conjurationResisted=true;
          damage=0;critical=false;apply=false;
          Object.assign(result,{damage:0,critical:false,percent:0,color:'branco'});
          description='Passou na RM contra o dardo';
        }
        if(conjuration?.attack.resistance&&!critical&&result.percent>0){
          const saved=await spellResistance(actor,conjuration.force,'Magía',{whisper:message.whisper,card:message});
          if(typeof saved?.success!=='boolean')throw Error('A ficha não retornou o resultado da RM.');
          if(saved.success){conjurationResisted=true;damage=result.damage=0;apply=false;description+=' · passou na RM';}
        }
          if(targetPenalties.length) result.targetPenalties=targetPenalties;
          attack={roll,result};
      }
      const silver=attack&&!c.healing&&lycanthropicSilver(actor,item);
      const revisedBefore=attack&&transformationState(token.document)?.body?.shapeConcentration?trackWoundBefore(actor):null;
      const silverBefore=silver&&!critical&&damage>0?trackWoundBefore(actor):null;
      if(attack&&!critical&&damage>0){
        if(silver){damage+=10;description+=' · +10 da prata';}
        damage=bruteReduce(actor,exhaustedAttackDamage(item.actor,damage));
        if(shapePotionArmor(token.document))damage=Math.ceil(damage*.75);
        attack.result.damage=damage;
      }
      if(attack&&!c.healing){
        await endSeductionForAttack([token]);
        if(odorSurprise(actor)&&!totemPreventsSurprise(actor))await ChatMessage.create({whisper:[...message.whisper],content:'<p><strong>Odor Irresistível.</strong> O alvo está em surpresa parcial.</p>'});
      }
      if(attack&&!c.healing&&await endFascinationForAttack(scene,[token]))
        await ChatMessage.create({whisper:[...message.whisper],content:'<p><strong>Fascínio encerrado.</strong> Surpresa parcial no ataque que despertou a plateia. Confira iniciativa e Ataque Oportuno.</p>'});
      const prison=attack&&!c.healing&&prisonShell(actor);
      if(prison){
        const result=critical?null:damage>0?await strikePrison(prison,token,damage,applyMarker,message.whisper):null;
        const description=result?.summary??(critical?'Resolva o crítico contra a prisão e registre o dano de um golpe no cartão de Aprisionar.':'O ataque não causou dano à prisão.');
        rows.push({name:token.name,tokenUuid:token.document.uuid,actorUuid:actor.uuid,description,
          damage:result?.remainder??0,applied:false,critical:false,stage:'done',damageApplied:Boolean(result?.remainder)});
        await message.update({['flags.'+MODULE_ID+'.castResults']:rows});
        await attackToChat(item,token,attack.roll,{...attack.result,critical:false},{whisper:message.whisper,
          damageApplied:true,requestId:message.id,useNativeCard:false,objectDamage:true});
        continue;
      }
      let sensoryDamage=false;
      if(!critical&&damage>0&&!c.healing&&!c.karmaDamage){
        damage=Math.max(0,damage-harmonyDamagePenalty(item.actor));
        const amplified=c.objectDamage||c.spiritDrain?damage:sensoryPainDamage(actor,damage,attack?.result.percent,c.directEF);
        sensoryDamage=amplified>damage;
        damage=amplified;
        if(sensoryDamage)description+=" · sensibilidade aumentada";
        if(attack)attack.result.damage=damage;
      }
      if(attack&&!critical&&damage>0&&!healing&&!c.objectDamage&&!c.karmaDamage){
        const remainder=await blockWithAegis({scene,source,target:token.document,damage,message});
        if(remainder<damage){
          damage=remainder;attack.result.damage=damage;attack.result.absorbed=true;
          description+=' · bloqueio de Égide';
        }
      }
      const shellDamage=attack&&!critical&&!c.objectDamage?reduceHydraDamage(actor,damage):damage;
      const hydraCovered=shellDamage<damage;
      if(hydraCovered){
        damage=shellDamage;
        attack.result.damage=damage;
        description+=' · escamas da Hidra';
      }
      const row={name:token.name,tokenUuid:token.document.uuid,actorUuid:actor.uuid,description,damage,applied:false,critical,stage:'applying',damageApplied:false};
      rows.push(row);
      await message.update({[`flags.${MODULE_ID}.castResults`]:rows});
      const hitType=c.damageElement||weaponDamageType(item,augments);
      const hitTraits=[...(c.damageTraits??[]),...weaponTraits(item),...(c.fireballLevel?['indirect']:[])];
      if(damage>0&&!critical&&!c.objectDamage&&!c.karmaDamage&&!c.spiritDrain){
        const reduced=await absorbElement(actor,hitType,damage,[...hitTraits,...(c.directEF?['directEF']:[])]);
        if(reduced.absorbed){
          damage=reduced.damage;row.damage=damage;
          row.description+=" · "+reduced.absorbed+" absorvidos pela proteção";
          if(attack)Object.assign(attack.result,{damage,absorbed:reduced.absorbed});
        }
      }
      const magma=attack&&!critical?magmaPower(actor):undefined;
      const wound=attack&&!critical&&(magma||hasMudRegeneration(actor))?mudWound(actor,item,augments,damage):0;
      const mudRecovery=magma?0:wound;
      const huntEffect=attack?hunterPrepared(item):null;
      const nilromTarget=Boolean(nilromPower(actor));
      const previousEF=hasCombatRiteAttack(item)||c.chimeraAcid||duneBeastPower(actor)||isHound(actor)||nilromTarget||insanity||bote||creatureMode||conjuration?.attack.spit||pronouncement||curseForHit||killFrenzyWeapon||furyBonus||huntEffect||c.legion||c.afterHit||c.impactWeight||c.primordialStun?energyEF(actor):null;
      const heroKey=actor.type==='NPC'?'eh_npc':'eh';
      const previousEH=duneBeastPower(actor)||isHound(actor)||insanity||bote||creatureMode||conjuration?.attack.spit||pronouncement||curseForHit||killFrenzyWeapon||furyBonus||huntEffect||c.legion?Number(actor.system[heroKey]?.value):null;
      if(damage>0&&!critical&&c.objectDamage)row.description+=" · "+damage+" de dano aos equipamentos";
      if(damage>0&&!critical&&!c.objectDamage){
        if(c.spiritDrain){
          const karmaKey=actor.type==='NPC'?'karma_npc':'karma';
          const reserve=Number(actor.system[karmaKey]?.value??0);
          const key=reserve>0?karmaKey:heroKey;
          const available=Number(actor.system[key]?.value);
          if(!Number.isFinite(reserve)||!Number.isFinite(available))throw Error('Confira as reservas de '+actor.name+'.');
          row.damage=Math.min(Math.max(0,available),damage,reserve>0?c.spiritDrain:Infinity);
          row.description+=' · '+row.damage+(reserve>0?' de Karma drenado':' de dano à EH');
          attack.result.damage=row.damage;
          if(row.damage)await actor.update({['system.'+key+'.value']:available-row.damage});
        }else if(c.karmaDamage){
          const attr=actor.type==='NPC'?'karma_npc':'karma';
          const current=Number(actor.system[attr]?.value);
          if(!Number.isFinite(current))throw Error('Confira o Karma de '+actor.name+'.');
          row.damage=Math.min(Math.max(0,current),damage);
          row.description=(karmaCritical?'Crítico: ':'')+row.damage+' de Karma drenado';
          if(row.damage)await actor.update({['system.'+attr+'.value']:current-row.damage});
        }else if(mudRecovery){
          row.damage=damage-mudRecovery;
          attack.result.damage=row.damage;
          row.description+=' · '+mudRecovery+' EF regenerada(s) imediatamente';
          if(row.damage)await actor._aplicarDano({valor:row.damage,resolvedDamageType:hitType,isCura:false,curaTipo:null,isCritico:false},token);
        }else if(ghostEHOnly(actor)){
          row.damage=await applyGhostDamage(actor,damage);
        }else if(c.periodicDamageMode){
          row.damage=await fieldDamage(actor,damage,c.periodicDamageMode);
        }else if(c.directEF||bote?.directEF){
          damage=(await absorbBark(actor,hitType,damage))??damage;row.damage=damage;
          const attr=actor.type==='NPC'?'ef_npc':'ef';
          await actor.update(applyAmuletLoss(actor,{['system.'+attr+'.value']:actor.system[attr].value-damage}));
        }else{
          const suffix=actor.type==="NPC"?"_npc":"";
          const eh=Number(actor.system["eh"+suffix]?.value);
          const overflow=eh>0&&attack&&(augments.some(({rule})=>rule.overflow)||furyBonus&&furorOverflow(item.actor))?Math.max(0,damage-eh):0;
          await actor._aplicarDano({valor:damage,resolvedDamageType:hitType,isCura:false,curaTipo:null,isCritico:false},token);
          if(overflow)await actor.update(applyAmuletLoss(actor,{["system.ef"+suffix+".value"]:actor.system["ef"+suffix].value-overflow}));
          if(magma&&wound){
            await queueMagmaWound({actor,power:magma,amount:wound,token,message,applyMarker});
            row.description+=' · regenera '+wound+' EF após uma rodada';
          }
        }
        row.damageApplied=true;
        await message.update({[`flags.${MODULE_ID}.castResults`]:rows});
      }
      if(revisedBefore&&row.damageApplied)await checkShapeConcentration(token,revisedBefore,attack.result);
      if(silverBefore&&row.damageApplied)await trackSilverWound(actor,silverBefore);
      if(nilromTarget&&row.damageApplied&&Number.isFinite(previousEF)){
        const reaction=await nilromAfterHit(item,source,token.document,previousEF,message,applyMarker);
        if(reaction)row.description+=' · '+reaction;
      }
      if(conjuration?.attack.spit&&attack&&!critical&&row.damageApplied){
        const pierced=await spitAfterHit({source:source.object,target:token,scene,damage:row.damage,
          result:attack.result,beforeEF:previousEF,beforeEH:previousEH,force:conjuration.attack.spit.force,message});
        if(pierced!==null)row.description+=' · +3 EF por perfuração';
      }
      if(stygianAttack&&attack&&!critical&&attack.result.percent>0)
        row.description+=' · '+await resolveStygianHit(item,token,message,applyMarker);
      if(c.legion?.chain&&attack&&!critical&&damage>0&&qualifiesForLegionChain({percent:attack.result.percent,
        bodyBefore:previousEF,bodyAfter:energyEF(actor),heroBefore:previousEH,heroAfter:Number(actor.system[heroKey]?.value)})){
        const next=legionReserve.shift();
        if(next){
          const blocked=await enforcePeace(scene,source,[next.document],{attack:true,whisper:message.whisper});
          if(blocked.has(next.id))blockedByPeace.add(next.id);
          else strikes.push(next);
        }else row.description+=' · Pode escolher mais um alvo dentro do alcance';
      }
      if(apply&&c.lifeDrain)await transferLife(item,c,actor,source.object,row,message);
      if(apply&&c.vitalResource)await deliverVitality(actor,token,c,resourceAction.amount,row);
      if(c.impactWeight&&attack&&!critical&&damage>0)await resolveShockImpact(actor,c,attack,previousEF,row,message.whisper);
      if(karmaCritical){
        const encounter=game.combat;
        const inCombat=encounter?.started&&encounter.combatants.some(entry=>entry.tokenId===token.id);
        await applyMarker(actor,item,{reviewedLevel:c.reviewedLevel,markerKey:'karma-critical',
          effectName:item.name+' · impedimento de evocar',duration:inCombat?2:1,unit:'rounds',blocksSpells:true,
          effectNote:inCombat?'Impede novas evocações na próxima rodada do combate.':'Impede novas evocações por uma rodada.',
          blockCombatRound:inCombat?{combatId:encounter.id,round:encounter.round+1}:null
        },token,message.id,message.whisper);
      }
      if(attack?.result.percent>=100&&row.damageApplied&&!serenityKeepsFocus(actor,attack.result,previousEF,energyEF(actor)))await interruptNoise(actor,scene);
      if(insanity&&attack&&row.damageApplied)await insanityHit({weapon:item,token,beforeEF:previousEF,beforeEH:previousEH,
        percent:attack.result.percent,message,applyMarker});
      if(bote&&attack&&row.damageApplied)await resolveBoteHit(bote,token,scene,{
        ef:energyEF(actor)<previousEF,eh:Number(actor.system[heroKey]?.value)<previousEH,percent:attack.result.percent
      },message,applyMarker);
      if(attack&&(riteDecision||hasCombatRiteAttack(item)))await combatRiteAfterHit({
        item,token:token.document,result:attack.result,source,scene,message,applyMarker,decision:riteDecision,beforeEF:previousEF
      });
      if(creatureMode&&attack&&row.damageApplied)await creatureAfterHit(item,token,previousEF,previousEH,attack.result,message,applyMarker);
      if(attack&&isHound(actor))await reactHoundHit(source,token,previousEF,previousEH,attack.result);
      if(attack&&row.damageApplied&&duneBeastPower(actor))await endDuneGripFromHit(token,previousEF,previousEH,attack.result);
      if(c.chimeraAcid&&attack&&row.damageApplied)
        await chimeraAcid({actor,token,item,result:attack.result,beforeEF:previousEF,applyMarker,message});
      if(pronouncement&&attack&&row.damageApplied&&await applyDeathPronouncement({
        weapon:item,target:token,beforeEF:previousEF,beforeEH:previousEH,result:attack.result,message,applyMarker
      }))row.description+=' · Morte Anunciada ativada';
      if(curseForHit&&attack&&row.damageApplied&&await applyBloodCurseAfterHit({
        target:token,curse:curseForHit,beforeEF:previousEF,beforeEH:previousEH,result:attack.result,message,applyMarker
      }))row.description+=' · Maldição de Sangue aplicada';
      if(killFrenzyWeapon&&attack&&row.damageApplied&&await recordMatancaHit({
        weapon:item,source:source.object,target:token,scene,result:attack.result,beforeEF:previousEF,
        beforeEH:previousEH,requestId:message.id,whisper:message.whisper,applyMarker
      })) row.description+=' · Matança concedeu um bônus';
      if(furyBonus&&attack){
        await recordBloodFuryAttack(item,token,scene,attack.result,previousEF,previousEH);
        if(attack.result.color==='cinza'){
          const outcome=await bloodFuryKnockdown(item,actor,scene);
          if(outcome)row.description+=' · '+outcome;
        }
      }
      if(hunterHit(huntEffect,actor,previousEF,previousEH,attack?.result)){
        const outcome=await spendHunterShot({weapon:item,token,source,effect:huntEffect,message,applyMarker});
        if(outcome)row.description+=' · '+outcome;
      }
      if(c.afterHit&&attack)await resolveAfterHit(source,item,c,token,previousEF,attack.result,damage,message,applyMarker,karmaCost);
      if(c.primordialStun&&attack&&!critical&&damage>0&&(attack.result.percent>=100||energyEF(actor)<previousEF)){
        const result=await spellResistance(actor,karmaCost?.spent??c.reviewedLevel,"Magía",{whisper:message.whisper,card:message});
        if(result?.success===false)await applyMarker(actor,item,{reviewedLevel:c.reviewedLevel,effectName:item.name+" · atordoamento",duration:c.primordialStun,unit:"rounds",conditionStatus:"stunned",effectNote:"Sem ações durante o atordoamento."},token,message.id,message.whisper);
      }
      if(apply&&c.baseDamageEFPercent){
        const attr=actor.type==='NPC'?'ef_npc':'ef';
        const extraEF=Math.ceil(c.damage*c.baseDamageEFPercent/100);
        await actor.update({['system.'+attr+'.value']:actor.system[attr].value-extraEF});
        row.extraEF=extraEF;
        await message.update({[`flags.${MODULE_ID}.castResults`]:rows});
      }
      if(apply&&c.secondaryRF){
        const test=c.secondaryRF;
        const outcome=await actor._rollResistencia(test.force,'Física',{whisper:message.whisper});
        if(typeof outcome?.success!=='boolean')throw Error('O sistema não retornou o resultado da RF.');
        if(!outcome.success)await applyMarker(actor,item,{
          reviewedLevel:c.reviewedLevel,markerKey:'secondary-rf',effectName:test.name,effectNote:test.note,
          conditionStatus:test.status,duration:test.duration,unit:'seconds'
        },token,message.id,message.whisper);
      }
      if(c.terror){
        const loss=await applyTerror(actor,item,c,token,message.id,message.whisper,!apply,applyMarker);
        if(Number.isFinite(loss))row.ehLost=loss;
        if(loss===null){apply=false;row.description+=' · vítima sem EH derrotada';}
      }
      if(!apply&&c.dailyResistance)await applyMarker(actor,item,{effectName:'Imunidade a '+item.name,duration:1,unit:'days',reviewedLevel:c.reviewedLevel,markerKey:'imunidade-'+c.dailyResistanceKey},token,message.id,message.whisper,{dailyResistance:c.dailyResistanceKey});
      if(apply&&c.ehLoss!==undefined){
        const attr=actor.type==='NPC'?'eh_npc':'eh';
        const before=Math.max(0,actor.system[attr].value);
        const amount=c.ehLossDemon!==undefined&&intimidationKind(actor)==='demon'?c.ehLossDemon:c.ehLoss;
        const loss=Math.min(before,amount);
        const after=before-loss;
        if(loss>0){
          await actor.update({['system.'+attr+'.value']:after});
          row.ehLost=loss;
          await message.update({['flags.'+MODULE_ID+'.castResults']:rows});
        }
        const zero=c.zeroEH;
        if(zero&&after===0&&(loss>0||zero.withoutEH)){
          await applyMarker(actor,item,{
            reviewedLevel:c.reviewedLevel,markerKey:'eh-depleted',effectName:zero.label,effectNote:zero.note,
            duration:zero.duration,unit:zero.unit,effectCondition:zero.condition
          },token,message.id,message.whisper);
        }
      }
      if(healingRoll){
        const {roll,column,result}=healingRoll;
        await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:item.actor}),whisper:message.whisper,
          flavor:'<h3>'+esc(item.name)+'</h3><p>'+esc(token.name)+' · coluna '+column+' · '+esc(result.color)+'</p><p>'+esc(description)+'</p>'});
      }
      if(apply&&c.healingCooldown&&healingCooldownRemaining(actor,'motivationCooldown',healingCalendar,healingTime)>0){
        apply=false;
        row.description='Já recebeu Motivação nas últimas 24 horas';
      }
      if(apply&&c.stabilizeEF!==undefined){
        const ef=actor.type==='NPC'?actor.system.ef_npc:actor.system.ef;
        const goal=c.stabilizeEF===-1?1:Math.ceil(ef.max*c.stabilizeEF);
        healing=c.stabilizeEF===1||ef.value<0?{EF:Math.max(0,goal-ef.value)}:null;
        if(!healing)row.description='EF estável; confira as demais curas do ritual';
      }
      if(apply&&c.cureDisease){
        const diseases=actor.effects.filter(effect=>{
          const timer=effect.getFlag(MODULE_ID,'spellTimer');
          return !effect.disabled&&!timer?.expired&&c.cureDisease.includes(timer?.disease);
        });
        if(diseases.length)await actor.deleteEmbeddedDocuments('ActiveEffect',diseases.map(effect=>effect.id));
        row.description=diseases.length?'Doenças removidas: '+diseases.map(effect=>effect.name).join(', '):'Confira o efeito de cura escolhido no texto da magia';
      }
      if(apply&&c.curePazuzuVenom&&await clearPazuzuVenom(actor))row.description='Veneno do Pazuzu neutralizado';
      if(apply&&await clearNecroDragonDisease(actor,item,c.reviewedLevel))row.description='Moléstia do Necrodragão curada';
      if(apply)await handleChronospecterRemedy(actor,item,c.reviewedLevel);
      let excessEH=0;
      if(apply&&healing&&rejectsRevenantHealing(actor,item))row.description='O Vingador Negro é imune a Curas Físicas e Curas Espirituais';
      else if(apply&&healing){
        row.healed={};
        for(const [attr,grant] of Object.entries(healing)){
          const key=attr.toLowerCase()+(actor.type==='NPC'?'_npc':'');
          const before=Number(actor.system[key].value);
          const max=Number(actor.system[key].max);
          const basis=c.healingMissing?Math.max(0,max+temporaryResourceRemaining(actor,attr)-before):max;
          const proposed=Math.floor(healingScale*(typeof grant==='number'?grant:basis*grant.fraction));
          const magicEF=attr==='EF'&&item.type==='Magia'&&!c.nonmagicalPower;
          const amount=magicEF?(chronospecterBlocksHealing(actor,item)?0:allowedSacrificeSpellHealing(actor,proposed)):proposed;
          if(amount<=0)continue;
          if(attr==='KARMA'){
            if(actor.uuid!==item.actor.uuid&&before<max)await actor.update({['system.'+key+'.value']:Math.min(max,before+amount)});
          }else if(attr==='EH'&&c.overhealEH){
            const ordinary=Math.min(amount,Math.max(0,max-before));
            excessEH=amount-ordinary;
            if(ordinary>0)await actor._aplicarDano({valor:ordinary,isCura:true,curaTipo:attr,isCritico:false},token);
          }else if(magicEF)await preserveSacrificeDebt(actor,()=>actor._aplicarDano({valor:amount,isCura:true,curaTipo:attr,isCritico:false},token));
          else await actor._aplicarDano({valor:amount,isCura:true,curaTipo:attr,isCritico:false},token);
          row.healed[attr]=Math.max(0,Number(actor.system[key].value)-before);
          if(attr==='EH')await removeTensionFatigue(actor,item,row.healed[attr]);
          if(attr==='EF'&&item.type==='Magia'&&!c.nonmagicalPower)await healHunterScar(actor,c.reviewedLevel??Number(item.system.nivel));
        }
        if(c.healingCooldown)await actor.setFlag(MODULE_ID,'motivationCooldown',{
          calendar:healingCalendar===null?null:healingCalendar+c.healingCooldown,world:healingTime+c.healingCooldown
        });
        const restored=Object.entries(row.healed).map(([attr,value])=>attr+' +'+value).join(' e ')||'nenhuma reserva recuperada';
        const exorcism=c.symbiosisExorcism?await trySymbiosisExorcism(actor,c.reviewedLevel,message):null;
        row.description='Cura aplicada: '+restored+(c.healingNote?' · '+c.healingNote:'')+(exorcism?' · '+exorcism:'');
      }
      if(apply){
        if(c.transform){
          await beginTransformation(token.document,item,c,form,message.id);
          // O item de um evocador desvinculado foi preservado no ActorDelta;
          // obtenha sua nova instância antes de gravar temporizadores.
          item=await fromUuid(request.itemUuid)??item;
          row.description+=`; transformado em ${form.name}`;
        }
        if(c.restoreConstruct){
          const energy=actor.system.ef_npc;
          await actor.update({"system.ef_npc.value":energy.max});
          row.description="Criação reanimada; a ordem anterior continua válida";
        }
        let applied;
        const retreat=c.roarFrenzy&&Number(actor.system.estagio)>0&&Number(actor.system.estagio)<=c.roarFrenzy.retreat;
        if(retreat)row.description+=' · recua de medo';
        const markerConfig=soulPlan?{...c,capturedCivilizedSoul:soulPlan.capture,blocksWeaponAttacks:true,blocksSpells:true,blocksMovement:true,blocksTraining:true}:returnedForce?{...c,fa:returnedForce}:c.distortion?distortionMarker(c,actor,source,scene):sensory?sensoryMarker(c,sensory):retreat?{...c,effectNote:c.effectNote+' Este alvo recua de medo.'}:excessEH>0?{...c,temporaryEH:excessEH,bonuses:[...c.bonuses,{attribute:'EH',value:excessEH}]}:c;
        if(c.degenerationOnset)await applyDegenerationOnset(actor,item,c,token,message,applyMarker);
        if(c.ferventBlood)await registerRestorationLocks(actor,item,token,message.id,message.whisper,applyMarker,c.reviewedLevel);
        if(c.casterEffect){
          const marker={...c,effectName:c.effectName+" · "+token.name};
          if(c.markProfile){
            marker.useKey=c.markProfile.kind+'-mark-'+actor.uuid;
            marker.trackMark=makeTrackMark(c.markProfile,scene,source,token.document);
            if(c.markProfile.kind==='arcane')await applyMarker(actor,item,arcaneTattooConfig(c,item.actor),token,message.id,message.whisper,{castKarma:karmaCost?.spent});
          }else if(c.markRange){
            marker.useKey="marca-da-morte-"+actor.uuid;
            marker.trackMark={sceneId:scene.id,sourceId:source.id,targetId:token.id,range:c.markRange,bearing:c.markBearing};
          }
          applied=await applyMarker(item.actor,item,marker,source.object,message.id,message.whisper,{source,castKarma:karmaCost?.spent});
        }else applied=resourceAction?.keepOldSphere?false:await applyMarker(c.transform?token.document.actor:actor,item,c.animalArmor?animalArmor(c,actor,item.actor):c.heroicPercent?scaleHeroicReserve(actor,c):mentalMarker(c.auraElemental?{...markerConfig,protectionPool:null}:markerConfig,token,unique,mental),token,message.id,message.whisper,{areaId:isRecurringArea(c)?message.id:null,source,castKarma:karmaCost?.spent,animalBond:animalBondState(c,actor,item.actor,message.whisper),enmityPartner:c.enmity?unique.find(t=>t.actor.uuid!==actor.uuid)?.actor.uuid:null,...((c.wardRadius||c.antiRadius)?{scenePoint:{sceneId:scene.id,...source.object.center}}:{})});
        if(c.mental?.kind==='reminiscence'&&mental[token.id]&&applied)await applyMarker(actor,item,{
          reviewedLevel:c.reviewedLevel,effectName:item.name+' · Incapaz de combater',markerKey:'reminiscence-trauma',
          duration:5,unit:'rounds',blocksWeaponAttacks:true,effectNote:'Abandona o que fazia e tenta fugir das lembranças.'
        },token,message.id,message.whisper);
        if(soulPlan&&applied)await soulPlan.commit();
        if(sensory&&applied)await resolveSensoryNausea(actor,item,c,sensory,token,message,applyMarker);
        if(c.memoryEffect&&applied)await syncMemoryStun(actor,item,c,token,message,applyMarker);
        if(c.onePledge&&applied)await actor.setFlag(MODULE_ID,'piedadeJuramento',true);
        if(c.parasiteTrial&&applied)await parasiteTrial(actor,karmaCost?.spent??c.reviewedLevel,message.id);
        if(c.extendLife)await actor.setFlag(MODULE_ID,"lifeExtended",true);
        if(c.roarSuppression&&applied!==false)await applyMarker(actor,item,makeRoarBlock(item,c,token),token,message.id,message.whisper);
        if(c.blockNextRounds&&applied!==false)await applyShockSpellBlock(actor,item,c,token,message);
        if(obsoleteRecords.length&&actor.uuid===item.actor.uuid){
          await actor.deleteEmbeddedDocuments('ActiveEffect',obsoleteRecords);
          obsoleteRecords=[];
        }
        if(c.baptismCooldown)await actor.setFlag(MODULE_ID,'baptismCooldown',{
          calendar:healingCalendar===null?null:healingCalendar+c.baptismCooldown,world:healingTime+c.baptismCooldown
        });
        affected.push(token);row.applied=true;
        if(markerConfig.temporaryEH>0)row.description+=`; EH temporária +${markerConfig.temporaryEH}`;
        if(c.temporaryEF>0)row.description+=`; EF temporária +${c.temporaryEF}`;
      }else if(c.repeatRM&&!c.entryOnlyRM&&(c.rmSuccess==='turn'||isRecurringArea(c))){
        await applyMarker(actor,item,c,token,message.id,message.whisper,{areaId:isRecurringArea(c)?message.id:null,success:true});
      }
      const sphereCanCharge=canChargeInfernal(item,c);
      const sphereCritical=sphereCanCharge&&attack?.result.critical&&attack.result.color==='cinza';
      if(sphereCanCharge&&apply&&(attack?.result.percent>=25||c.resolution==='rm')){
        const charged=await chargeInfernal({source,target:token.document,message});
        if(charged)row.description+=' · Esfera Infernal +'+charged+' EF';
      }
      row.stage='done';
      await message.update({[`flags.${MODULE_ID}.castResults`]:rows});
      if(attack){
        if(targetedProjectile && baseAnimation.enabled && baseAnimation.automatic){
          let count = 1;
          if (c.projectiles && targetIds.length === 1) count = 3;
          if (c.projectiles && targetIds.length === 2 && token.id === request.extraProjectile) count = 2;
          const projectile = {...baseAnimation, scale:baseAnimation.scale*Math.sqrt(count)};
          const missed = attack.result.percent === 0 && attack.result.color !== 'cinza';
          void playAnimation(item,projectile,{game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,
            sourceToken:source.object,targets:[token],missed}).catch(error=>console.warn('Tagmar FX | projétil de '+item.name,error));
        }
        const riteCritical=ritualCriticalMetadata(item,scene,attack.result,riteDecision,message,source,token.document);
        const chat=await attackToChat(item,token,attack.roll,attack.result,{whisper:message.whisper,damageApplied:row.damageApplied,requestId:message.id,riteCritical,hunterCritical:huntEffect&&attack.result.color==='cinza'?{effect:huntEffect.id,weapon:item.uuid,source:source.uuid,target:token.document.uuid}:null,useNativeCard:!riteDecision&&!riteCritical&&!attack.result.absorbed&&!silver&&!sphereCritical&&!nilromTarget&&!nilromColumn&&!returnedForce&&!insanity&&!bote&&!creatureMode&&!hasHydraArmor(actor)&&!isHound(actor)&&!ancestralHawkDamage(item.actor)&&!conjuration?.attack.spit&&!manaColumn&&!manaDamage&&!darkAugment&&!pronouncement&&!curseForHit&&!killFrenzyDamage&&!killFrenzyWeapon&&!missionBonus&&!frenzyBonus&&!furyBonus&&!hunterAttackBonus(item,actor,scene)&&!sensoryDamage&&!harmonyDamagePenalty(item.actor)&&!mudRecovery&&!c.fireballLevel&&!c.spellAttack&&!augments.length&&!attackAgainst(item,actor,scene).column&&!gazeAttack(item,actor).column&&!immaterialAttack(item,actor,augments)&&!conjurationResisted,objectDamage:c.objectDamage,criticalKind:c.criticalKind,bloodFuryCritical:(ancestralHawkDamage(item.actor)||isHound(actor)||silver||sphereCritical||nilromTarget||frenzyBonus||furyBonus||missionBonus||killFrenzyDamage||killFrenzyWeapon||insanity||bote||creatureMode||pronouncement||curseForHit||manaDamage||conjuration?.attack.spit)&&(item.type==='Combate'||c.fireballLevel||c.spellAttack)&&attack.result.critical?{weaponUuid:item.uuid,combatId:battleInScene(scene)?.id??null,bonus:furyBonus+frenzyBonus+missionBonus+killFrenzyDamage+manaDamage+(silver?10:0)+ancestralHawkDamage(item.actor),...(isHound(actor)?{cerberus:true,weaponType:item.type==='Magia'?'MAG':item.system.tipo}:{}),...(silver?{lycanSilver:true}:{}),...(killFrenzyWeapon?{matancaSource:source.uuid}:{}),...(nilromTarget?{nilromSource:source.uuid}:{}),...(insanity?{insanity:true}:{}),...(bote?{bote:bote.effect.uuid}:{}),...(creatureMode?{creatureAfters:true}:{}),...(sphereCritical?{infernalSource:source.uuid,infernalSphereId:infernalEffect(item.actor)?.id}:{}),...(pronouncement?{pronouncement:true}:{}),...(curseForHit?{curseForHit}:{}),...(conjuration?.attack.spit?{spit:{source:source.uuid,force:conjuration.attack.spit.force}}:{}),damage:Object.fromEntries([25,50,75,100].map(percent=>[percent,item.type==='Combate'?item.system.dano?.['d'+percent]:Math.ceil(baseDamage*percent/100)]))}:null,criticalWeaponType:(drainWeapon??annihilationWeapon)?.system.tipo,damageElement:hitType,damageTraits:hitTraits,criticalOnlyEH:c.periodicDamageMode==='eh-only',criticalDamageBase:!c.objectDamage&&!c.karmaDamage&&(c.fireballLevel||c.spellAttack)?baseDamage:0});
        if(!c.fireballLevel&&item.type==='Combate'&&!item.getFlag(MODULE_ID,'jb2aFx')){
          const sourceToken=source.object??canvas.tokens.placeables.find(t=>t.id===source.id);
          void playAttackVisual(item,{color:attack.result.color,target:token,source:sourceToken},
            {game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence})
            .catch(error=>console.error('Tagmar FX | visual do ataque',error));
        }
        if(conjuration?.consumeOnHit&&!critical&&attack.result.percent>0){
          await conjuration.effect.update({disabled:true});
          await pruneConjuredWeapons(item.actor);
        }
        if(critical&&chat?.criticalMessageId){
          row.criticalMessageId=chat.criticalMessageId;
          row.description=attack.result.color==='verde'?'Falha crítica: consulte a resolução individual':'Crítico: consulte a resolução individual';
          await message.update({[`flags.${MODULE_ID}.castResults`]:rows});
        }
      }
    }
    if(c.physicalRounds==='point'&&affected.length)
      await applyMarker(item.actor,item,{
        effectName:'Apontar Sufocante · concentração',effectNote:'Remova ao deixar de apontar ou perder a concentração.',
        reviewedLevel:level,duration:c.duration,unit:'rounds',markerKey:message.id,pointChannel:message.id
      },source.object,message.id,message.whisper);
    if(c.physicalRounds)for(const token of affected){
      const effect=token.actor.effects.find(entry=>entry.getFlag(MODULE_ID,'spellTimer')?.physicalRounds?.castId===message.id);
      if(effect)await resolvePhysicalRounds(token.actor,effect,applyMarker);
    }
    if(c.followDarkField)await applyMarker(item.actor,item,{...c,repeatRM:false,markerKey:c.auraElemental?'campo-movel-origem':'campo-de-trevas-origem',darkFieldOrigin:message.id},source.object,message.id,message.whisper,{castKarma:karmaCost?.spent});
    if(isRecurringArea(c))await saveResistanceArea(scene,item,c,request,message,c.followDarkField?unique:targets);
    if(!targetedProjectile&&!c.shieldRadius&&animation.enabled&&(affected.length||animation.mode==='area')){
      const previousVisual=item.getFlag(MODULE_ID,'activeJb2a')?.id;
      // Sincroniza o prazo apenas quando o visual foi configurado para o calendário.
      // Uma animação breve termina sozinha; o aviso/transformação continua ativo.
      const timedVisual=animation.timeMode==='calendar'&&(c.effectName||c.repeatRM||c.transform||c.invisible||hasAdjustments(c)||hasBonuses(c));
      try {await playAnimation(item,{...animation,...(timedVisual?{gameDuration:secondsFor(c),gameUnit:'seconds'}:{})}, {game,canvas,sequencer:globalThis.Sequencer,SequenceClass:globalThis.Sequence,
        sourceToken:source.object??canvas.tokens.placeables.find(t=>t.id===source.id),
        area:animationArea,
        user:{isGM:true,targets:new Set(affected)}});
        const visual=item.getFlag(MODULE_ID,'activeJb2a');
        if((c.repeatRM||c.transform)&&visual&&visual.id!==previousVisual)for(const token of affected){
          const state=transformationState(token.document);
          const effect=token.actor.effects.find(e=>e.getFlag(MODULE_ID,'spellTimer')?.recurringRM?.castId===message.id||
            (state?.id&&e.getFlag(MODULE_ID,'spellTimer')?.transformationId===state.id));
          if(effect)await effect.update({[`flags.${MODULE_ID}.spellTimer.visualId`]:visual.id});
          if(c.transform&&state?.castId===message.id)await token.document.update({[`flags.${MODULE_ID}.transformation.visualId`]:visual.id});
        }
      }catch(error){ui.notifications.warn(`Magia resolvida; visual não aplicado: ${error.message}`);}
    }
    if(c.resolution==='rm'&&!c.areaNoRM&&rows.length&&!(c.skipRMUnstaged&&strikes.every(({actor})=>Number(actor.system.estagio)===0))){
      // A resistência já publicou o cartão original dos alvos que rolaram.
      await rememberBardCast(message,{resolved:true});
      try{await observeReproducibleCast(message,{resolved:true});}
      catch(error){console.warn('Tagmar FX | resíduo de magia',error);}
      const warded=rows.filter(row=>row.purityProtected||row.braveryProtected||row.spellWard||row.shielded||row.shieldImpact||row.description.startsWith('Bis ·'));
      if(warded.length)await ChatMessage.create({user:sender.id,
        speaker:ChatMessage.getSpeaker({actor:item.actor,token:source}),whisper:message.whisper,
        content:warded.map(row=>'<p>'+targetName(row.name,row.tokenUuid)+': '+esc(row.description)+'.</p>').join(''),
        flags:{[MODULE_ID]:{castResults:warded,sourceRequestId:message.id}}});
      if(blockedByPeace.size)await ChatMessage.create({user:sender.id,whisper:message.whisper,
        content:'<p>A Área de Paz protegeu '+blockedByPeace.size+' alvo(s).</p>'});
      await completeNaturalPair(message,{resolved:true});
      await finishIntensification(message,item,{resolved:true});
      await message.delete();
      return;
    }
    const summary=`<section class="tagmar-fx-summary">${card}${c.divination?divinationBrief(rule,record,esc):''}${!c.divination&&record&&!c.effectName?`<p>${esc(rule.recordSubject)}: ${esc(record.subject)}</p>`:''}<hr>${selfDamage?`<p>Evocador: ${selfDamage} de dano pelo esforço.</p>`:''}${blockedByPeace.size?'<p>A Área de Paz protegeu '+blockedByPeace.size+' alvo(s).</p>':''}<h3 class="mediaeval rola">${reviewed?'Resumo da magia':'Resumo do ataque'}</h3>${karmaCost?`<p>Karma gasto: ${karmaCost.spent}${karmaCost.seedDraw?' ('+karmaCost.seedDraw+' da Muda)':''}${karmaSurcharge(item.actor,karmaCost.effectLevel)?' + '+karmaSurcharge(item.actor,karmaCost.effectLevel)+' de interferência':''}${karmaCost.sphereDraw?` (${karmaCost.sphereDraw} da Esfera Karmática)`:""}${c.annihilation||c.spiritDrain?'':' · FA: '+karmaCost.force}</p>`:''}${rows.map(r=>`<p class="mediaeval"><strong>${targetName(r.name,r.tokenUuid)}</strong>: ${summaryResult(r)}${r.damage>0&&!c.karmaDamage&&!c.spiritDrain?`; dano ${r.damage}`:''}${r.extraEF?`; +${r.extraEF} direto na EF`:''}${r.critical&&c.baseDamageEFPercent?`; se o crítico atingir, aplique também ${Math.ceil(c.damage*c.baseDamageEFPercent/100)} diretamente na EF`:''}${r.applied&&(c.effectName||c.repeatRM||c.transform||hasAdjustments(c)||hasBonuses(c))?`; duração registrada em Efeitos: ${esc(c.effectName||item.name)}${c.repeatRM&&!c.entryOnlyRM?' (nova RM no início do próximo turno)':''}`:''}.</p>`).join('')||'<p>Nenhum alvo elegível para esta configuração.</p>'}<p class="mediaeval">Resultados comuns já aplicados. ${rows.some(r=>r.critical)?'Críticos têm resolução individual no chat; sua aplicação é manual, pelos cartões de ataque.'+(stygianAttack?' Se acertar, aplique também Toque Pirético e Dreno de Energia Vital.':''):''}</p></section>`;
    // Primeiro conserva o registro concluído. Só remove a solicitação inicial
    // depois de salvar o resumo com o mesmo registro no fim do chat.
    await message.update({[`flags.${MODULE_ID}.castRequest.status`]:'done',content:summary});
    try {
      const finalMessage=await ChatMessage.create({user:sender.id,
        speaker:ChatMessage.getSpeaker({actor:item.actor,token:source}),whisper:message.whisper,
        content:summary,flags:{[MODULE_ID]:{castRequest:{...request,status:'done'},castResults:rows,sourceRequestId:message.id}}});
      if(finalMessage?.id&&message.delete)await message.delete();
    }catch(error){ui.notifications.warn(`Resultados aplicados; o resumo foi mantido na mensagem inicial: ${error.message}`);}
  }catch(error){
    await message.update({[`flags.${MODULE_ID}.castRequest.status`]:'interrupted',content:`<h3>${esc(item.name)} — interrompida</h3><p>${esc(error.message)}</p>${rows.map(r=>`<p>${esc(r.name)}: ${r.stage==='done'?'resolvido':(r.damageApplied||r.ehLost)?'dano aplicado; confira o efeito':r.healed?'cura iniciada; confira a ficha antes de repetir':'aplicação iniciada; confira a ficha antes de repetir'} (dano previsto: ${r.damage}).</p>`).join('')}<p>Não repetir o uso inteiro. Confira estes alvos antes de continuar manualmente.</p>`});
    throw error;
  }
}

function renderSpellCard(message, html) {
  const card = message.getFlag(MODULE_ID, 'castRequest')?.spellCard;
  const body = html.querySelector('.message-content');
  if (!card || !body || message.isContentVisible === false || body.querySelector('.tagmar-cast-card')) return;
  const wrapper = document.createElement('section');
  wrapper.className = 'tagmar-cast-card';
  const header = document.createElement('header');
  if (card.img) {
    const icon = document.createElement('img');
    icon.src = card.img;
    icon.alt = '';
    header.append(icon);
  }
  const title = document.createElement('strong');
  title.textContent = card.name;
  header.append(title);
  if (Number.isInteger(card.level)) {
    const level = document.createElement('small');
    level.textContent = 'Nível ' + card.level;
    header.append(level);
  }
  const description = body.querySelector('.tagmar-spell-card > .rola_desc');
  if (description) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Descrição da magia';
    details.append(summary, ...description.childNodes);
    description.parentElement.replaceWith(details);
  }
  const result = document.createElement('div');
  result.append(...body.childNodes);
  wrapper.append(header, result);
  body.append(wrapper);
}

export function registerCasts() {
  registerJusticeRecovery();
  const enqueue=task=>{
    processing=processing.then(task).catch(error=>{console.error('Tagmar FX | RM por turno',error);ui.notifications.error(error.message);});
    return processing;
  };
  registerResistanceAreas(enqueue,applyMarker);
  registerTethers(enqueue);
  registerPlantEffects(enqueue,()=>primaryGM()?.id===game.user.id);
  registerSleepRules(enqueue,()=>primaryGM()?.id===game.user.id);
  registerCombatSpellLimits(enqueue,()=>primaryGM()?.id===game.user.id);
  registerFields(enqueue,()=>primaryGM()?.id===game.user.id);
  registerArmorRepair(enqueue,()=>primaryGM()?.id===game.user.id,syncTemporaryEH);
  registerRecurringResistance(enqueue);
  registerTransformations(enqueue,applyMarker);
  registerShapePotions(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerNourishment(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerSummons(enqueue);
  registerDomes(enqueue,()=>primaryGM()?.id===game.user.id);
  registerWeatherFields(enqueue,applyMarker,()=>primaryGM()?.id===game.user.id);
  registerDestructiveCards();
  registerSpiritFieldControls();
  registerRunes(enqueue,()=>primaryGM()?.id===game.user.id);
  registerMartyrdom(enqueue,()=>primaryGM()?.id===game.user.id);
  registerHolyIcons(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerAncestralTotems(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerDeathSonnet(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerLycanthropy(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerRevisedShapes(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerPyromancy(enqueue,()=>primaryGM()?.id===game.user.id);
  registerWitchMalady(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerUncreation(enqueue,primaryGM);
  registerSummonJobs(enqueue);
  registerPotions(enqueue,primaryGM);
  registerIllusionRanges(enqueue,primaryGM);
  registerPortals(enqueue,primaryGM);
  registerDepartures();
  registerDemonicPrison(enqueue,primaryGM,applyMarker);
  registerBattleGrants(enqueue,()=>primaryGM()?.id===game.user.id);
  registerWarPaint(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerBloodDonors();
  registerReanimated(enqueue,()=>primaryGM()?.id===game.user.id);
  registerFlyingClouds(enqueue,()=>primaryGM()?.id===game.user.id);
  registerDreamFriends(enqueue,()=>primaryGM()?.id===game.user.id);
  registerOminousArt(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerWaterSpirits(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerManaDrain(enqueue,()=>primaryGM()?.id===game.user.id);
  registerDetections(enqueue,()=>primaryGM()?.id===game.user.id);
  registerLastBattle(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerImbuements(enqueue,()=>primaryGM()?.id===game.user.id);
  registerHonorRelics(enqueue,primaryGM,applyMarker);
  registerOathEvents(enqueue,primaryGM,applyMarker);
  registerMysticPrison();
  registerPrisons(enqueue,primaryGM,applyMarker);
  registerDemonService();
  registerPacification(enqueue,primaryGM);
  registerPeaceAreas(enqueue);
  registerDuneStorms(enqueue,()=>primaryGM()?.id===game.user.id);
  registerLegends(enqueue,primaryGM,applyMarker);
  registerDreams(enqueue,primaryGM);
  registerProvidential(enqueue,primaryGM);
  registerBattleVisions(enqueue,primaryGM);
  registerPotionIncense(enqueue,primaryGM,applyMarker);
  game.modules.get(MODULE_ID).api={...game.modules.get(MODULE_ID).api,handleItemUse,influenceSkillForRoll,bloodFuryEFMinimum:actor=>Math.min(bloodFuryEFMinimum(actor),wildFrenzyEFMinimum(actor),nilromRage(actor)?-10:0),providentialTraining,providentialColor,providentialNotes,blocksProvidentialKarma,blocksSleepRecovery,perceptionCheckModifier,wakeFromDamage,absorbElement,absorbBark,weaponDamageType,weaponTraits,
    getSpellEffectLevels:item=>ancestralLevels(item)??copiedLevels(item)??(isInnatePower(item)||isInnateField(item)||(isFreeActivation(item)&&!canChooseFreeSpellTier(item))?null:fireballTiers(item)??reviewedTiers(item)??fieldTiers(item)),
    getKarmaSphereBalance:(item,level)=>{
      if(fireballTiers(item)?.includes(level))return sphereBalance(activeKarmaSphere(item.actor)?.getFlag(MODULE_ID,"spellTimer"));
      if(!reviewedTiers(item)?.includes(level))return 0;
      const rule=reviewedRule(item,level);
      return rule.manualOnly||rule.sphere?0:sphereBalance(activeKarmaSphere(item.actor)?.getFlag(MODULE_ID,"spellTimer"));
    }};
  Hooks.on('renderChatMessageHTML',(message,html)=>renderCriticalDamage(message,html,{enqueue,applyMarker}));
  Hooks.on('createChatMessage',message=>{
    if(!message.getFlag(MODULE_ID,'castRequest')||primaryGM()?.id!==game.user.id)return;
    processing=processing.then(async()=>{
      await completeCastRequest(message);
    }).catch(async error=>{
      console.error('Tagmar FX | magia',error);ui.notifications.error(error.message);
      if(message.getFlag(MODULE_ID,'castRequest')?.status==='pending')await message.update({[`flags.${MODULE_ID}.castRequest.status`]:'rejected',content:`<p>Magia não aplicada: ${esc(error.message)}</p>`});
    });
  });
  registerNaturalTraps(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerPersistentTerrain(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerShadowPrisons(enqueue,primaryGM,applyMarker);
  registerInviolableMovement(enqueue,primaryGM);
  registerSpellWalls(enqueue,primaryGM);
  Hooks.on('deleteActiveEffect',effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer');
    if(primaryGM()?.id!==game.user.id||!state?.attributeRecovery||effect.disabled||state.expired)return;
    const now=state.clock==='world'?game.time.worldTime:calendarNow(game);
    if(now!==null)startAttributeRecovery(effect,state,Math.min(now,state.endsAt)).catch(console.error);
  });
  Hooks.on("deleteActiveEffect",effect=>{if(primaryGM()?.id===game.user.id)endTelekinesis(effect).catch(error=>console.warn(error));});
  const endAlentoOnSleep=effect=>{
    const actor=effect.parent;
    if(primaryGM()?.id!==game.user.id||effect.disabled||!effect.statuses.has('sleep')||actor?.documentName!=='Actor')return;
    enqueue(async()=>{
      const ids=actor.effects.filter(entry=>!entry.disabled&&entry.getFlag(MODULE_ID,'spellTimer')?.endWhenAsleep).map(entry=>entry.id);
      if(ids.length)await actor.deleteEmbeddedDocuments('ActiveEffect',ids);
    });
  };
  const restoreShape=effect=>{
    const state=effect.getFlag(MODULE_ID,'spellTimer');
    if(primaryGM()?.id===game.user.id&&state?.sizePotion)enqueue(()=>clearSizePotion(effect,effect.getFlag(MODULE_ID,'spellTimer')??state));
  };
  Hooks.on('deleteActiveEffect',effect=>{
    if(primaryGM()?.id!==game.user.id)return;
    const id=effect.getFlag(MODULE_ID,'spellTimer')?.ritualRequest,message=id&&game.messages.get(id);
    if(message?.getFlag(MODULE_ID,'castRequest')?.status==='preparing')message.update({['flags.'+MODULE_ID+'.castRequest.status']:'cancelled',content:'<p>Preparação cancelada.</p>'}).catch(console.error);
  });
  Hooks.on('deleteActiveEffect',restoreShape);
  Hooks.on('updateActiveEffect',effect=>{if(effect.disabled)restoreShape(effect);});
  Hooks.on('createActiveEffect',endAlentoOnSleep);
  Hooks.on('updateActiveEffect',endAlentoOnSleep);
  registerAnimalBonds(enqueue,()=>primaryGM()?.id===game.user.id);
  registerAnimalTattoos(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerTattooTradition(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerAid(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerDomination(enqueue,primaryGM);
  registerWildBlessing(enqueue,primaryGM,applyMarker);
  registerBloodFury(enqueue,primaryGM);
  registerWildFrenzy(enqueue,primaryGM,applyMarker);
  registerMatanca(enqueue,primaryGM);
  registerDistortion(enqueue,primaryGM);
  registerBeastMovement();
  registerSilenceAreas(enqueue,primaryGM);
  registerNoise(enqueue,primaryGM,applyMarker);
  registerMysticDuet(enqueue,primaryGM);
  registerReciprocity(enqueue,primaryGM);
  registerMortalBond(enqueue,()=>primaryGM()?.id===game.user.id);
  registerGrief(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerForestGuardian(enqueue,()=>primaryGM()?.id===game.user.id);
  registerNaturalSanctuary(enqueue,()=>primaryGM()?.id===game.user.id);
  registerMindStories(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerRewindHistory();
  registerTransposition();
  registerPossessions(enqueue,()=>primaryGM()?.id===game.user.id);
  registerSoulRites(enqueue,()=>primaryGM()?.id===game.user.id);
  registerArcaneLures(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerCampfires(enqueue,()=>primaryGM()?.id===game.user.id);
  registerGoldenElementals(enqueue,()=>primaryGM()?.id===game.user.id);
  registerGhostDragons(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerNecroDragonDisease();
  registerDeformedUndead(enqueue,()=>primaryGM()?.id===game.user.id);
  registerGuideServants(enqueue,()=>primaryGM()?.id===game.user.id);
  registerPuppetRites(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerCarselia(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerSpellStorage(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerCombatRites(enqueue,()=>primaryGM()?.id===game.user.id);
  registerInfernalManipulation(enqueue,()=>primaryGM()?.id===game.user.id,attackToChat);
  registerDivineWrath(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerMysticPlanes(enqueue,()=>primaryGM()?.id===game.user.id);
  registerSymbiosis(enqueue,()=>primaryGM()?.id===game.user.id);
  registerPacts(enqueue,()=>primaryGM()?.id===game.user.id);
  registerHawkBonds(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerBattleBeasts(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker,{"kind":"earthquake","preparation":0,"weight":1500,"penalty":7,"acrobatics":[[90,3],[240,2]],"physicalDifficulty":false,"note":"Criaturas abaixo de 1500 kg recebem −7 nas colunas. Para atacar, faça um teste de Acrobacias por rodada conforme o peso. A mesa verifica fendas e danos a estruturas pequenas ou médias."});
  registerCreatureVitals(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerChronospecter(enqueue,()=>primaryGM()?.id===game.user.id);
  registerSoulless(enqueue,()=>primaryGM()?.id===game.user.id);
  registerArcaneClones(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerZoophagy(enqueue,()=>primaryGM()?.id===game.user.id);
  registerCelestialGuard(enqueue,()=>primaryGM()?.id===game.user.id);
  registerSpheresActions();
  registerCounterTotem();
  registerDivineGrounds(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerAnimalGrowth(enqueue,()=>primaryGM()?.id===game.user.id);
  registerMimicAnimals(enqueue,()=>primaryGM()?.id===game.user.id);
  registerNaturalFusion(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerVitalSacrifice(enqueue,()=>primaryGM()?.id===game.user.id);
  registerModulation(enqueue,()=>primaryGM()?.id===game.user.id);
  registerBloodRitual(enqueue,()=>primaryGM()?.id===game.user.id);
  registerFamiliar(enqueue,()=>primaryGM()?.id===game.user.id,applyMarker);
  registerPairRituals();
  registerMagicalPlanting(enqueue,primaryGM);
  registerPazuzu(enqueue,primaryGM);
  registerNilrom(enqueue,primaryGM);
  registerBote(enqueue,primaryGM);
  registerSpectral(enqueue,primaryGM,applyMarker);
  registerDeathRites(enqueue,()=>primaryGM()?.id===game.user.id);
  registerInfluenceRolls();
  registerCraftwork();
  registerSeduction();
  registerPressureSkills();
  registerPerfectionism();
  registerPerfection(enqueue,primaryGM,applyMarker);
  registerWarBlessings(enqueue,primaryGM);
  registerOdor(enqueue,primaryGM,applyMarker);
  registerEsplendor(enqueue,primaryGM);
  registerBorrowing(enqueue,primaryGM);
  registerMysticChord(()=>primaryGM()?.id===game.user.id);
  registerCanidVision();
  registerRevenants(enqueue,()=>primaryGM()?.id===game.user.id);
  registerShadowBeast();
  registerSpiritTraining(enqueue,primaryGM);
  registerAncestralTraining(enqueue,primaryGM);
  registerCopiedSpells(enqueue,primaryGM);
  registerPredatorVision();
  Hooks.on('renderChatMessageHTML', renderSpellCard);
  Hooks.on('renderChatMessageHTML',(message,html)=>renderHunterCritical(message,html,enqueue,applyMarker));
  Hooks.on("combatTurnChange",(combat,previous,current)=>{
    if(primaryGM()?.id===game.user.id){
      const before={...previous},after={...current};
      void enqueue(()=>endGazeTurn(combat,before,after));
      void enqueue(()=>advanceInsight(combat,before,after));
    }
  });
  registerMemoryEffects(enqueue,()=>primaryGM()?.id===game.user.id);
  registerSensoryEffects(enqueue,()=>primaryGM()?.id===game.user.id);
  Hooks.on('updateActor',(actor,changes)=>{
    const key=actor.type==='NPC'?'system.ef_npc.value':'system.ef.value';
    if(primaryGM()?.id===game.user.id&&Object.hasOwn(foundry.utils.flattenObject(changes),key)&&energyEF(actor)<0)
      void enqueue(()=>endLinkedEnmity(actor));
  });
  Hooks.on('deleteActiveEffect',effect=>{
    if(primaryGM()?.id===game.user.id)void enqueue(()=>endPointConcentration(effect));
  });
  const expire=()=>enqueue(expireMarkers);
  Hooks.on("updateActor",actor=>{
    if(primaryGM()?.id===game.user.id&&actor.effects.some(e=>!e.disabled&&e.getFlag(MODULE_ID,"spellTimer")?.affliction?.infection)&&
      energyEF(actor)>=Number(actor.system[actor.type==="NPC"?"ef_npc":"ef"]?.max))expire();
  });
  const weaponChanged=effect=>{
    if(primaryGM()?.id===game.user.id&&effect.getFlag(MODULE_ID,'spellTimer')?.conjuredWeapon)
      enqueue(()=>pruneConjuredWeapons(effect.parent));
  };
  Hooks.on('deleteActiveEffect',weaponChanged);
  Hooks.on('updateActiveEffect',weaponChanged);
  Hooks.on('updateWorldTime',expire);Hooks.on('canvasReady',expire);
  Hooks.on('updateSetting',s=>{if(s.key?.startsWith('tagmar-calendario.'))expire();});
  expire();
}




