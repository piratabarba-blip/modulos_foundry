import {fxEnabled} from './fx-enabled.mjs';
import {MODULE_ID} from './core.mjs';
import {repertoirePicks,repertoireQuota} from './repertorios-criaturas.mjs';
import {planeDefaults} from './plano-mistico.mjs';
import {spellRuleName} from './catalogue-spell-text.mjs';
import {calendarNow,calendarMonthsSeconds} from './timers.mjs';
import {finishPotionProjection} from './pocoes-sonhadores-effects.mjs';

import {spellStartLevel,variableSpellLevels} from './spell-start-level.mjs';
import {aidLists,aidTableText,validAidTable} from './auxilio-incerto.mjs';
import {miracleName} from './milagre-analogo.mjs';

const bodies={change:'mutation',basic:'basic',animal:'animal-add',group:'collective'};
const forms=['extendAge','youthBrew','sizeBrew','maskBrew','doubleBrew','stoneBrew','vigorBrew','shrink','observe','remodel','transmute','imitate','metalwork','fusion','union','wolf','beasts','instinct',...Object.keys(bodies),'morph','sample','fluid','gas','stone','flex'];
const profiles={'<brutamontes efeitos especiais>':'bruteSurge','planindea efeitos especiais':'futureEgg','<poderes especiais(paraelemental do raio)>':'stormMagnet','besta das dunas efeitos especiais':'duneLeap','<necroarcano efeitos especiais>':'necroArmor','demônio tipo ii efeitos especiais':'demonDrain','<devorador astral efeitos especiais>':'astralDrain','<minotauro efeitos especiais>':'minoRegen','corcel demoníaco efeitos especiais':'horseMove','dragão do fogo efeitos especiais':'dragonHeat','<fera das sombras efeitos especiais>':'shadowMoves','fera escarlate efeitos especiais':'scarletBook','sidhe efeitos especiais':'sidheBook','dragão púrpura efeitos especiais':'purpleBook','dragão imperial do fogo efeitos especiais':'imperialBook','demônio tipo iv (lorde do caos)':'demonIV','demônio tipo v (inquisidor da dor)':'demonV','regeneração efeitos especiais':'rootRegen','<regeneração (paraelemental da lama)>':'mudRegen','<regeneração (paraelemental do magma)>':'lavaRegen','aura deflectiva':'mirrorAura','armamento vital':'vitalKit','ritual de sangue':'ritesFx','receptáculo de elementos':'vesselFx','pactos':'pactFx','sacrifício':'lifePrice','desintegração':'dissolveFx','naturalizar':'cleanNature','reproduzir':'repeatFx','soneto da morte':'sonnetFx','hálito de rajada de ar':'windBreath','elo animal (pe) - tessaldariano':'totemVoice','títere sinistro':'puppetFx','emboscada':'lureFx','arma espectral (pe)':'echoGear','esvaecimento':'fadeFx','divindades naturais':'natureGear','sutra físico':'bodySutra','incorporar':'spiritGem','encarnação':'spiritWander','lágrima de dragão':'truthFx','esfera dourada':'courierFx','retenção mágica':'holdSpell','prestidigitação':'sleight','bestializar':'beastBorrow','chamado de nil':'callNil','lágrimas de nil':'tearsNil','imperecer':'gemLife','infatigável':'endureFx','lugar de honra':'relicFx','assimilação':'absorbCopy','assimilação verdadeira':'watchCopy','milagre análogo':'analogFx','auxílio incerto':'aidFx','ascensão':'ascendFx','persistência':'retryFx','martírio':'martyrFx','retorno do mártir':'returnFx','ultima batalha':'battleFx','honra':'oathFx','sangue heroico':'bloodInk','glória heroica':'heroGlory','cobertura':'damageCover','corpo indomável':'unbroken','ossos de aço':'ironBones','mitridatismo':'venomWard','veneno da hidra - tipo v':'hydraPoison','resistência (pe - hidra)':'hydraSkin','primor':'primeRoll','tatuagem animal':'animalInk','desenvolvimento sobrenatural':'growthPod','zoofagia':'zooGift','habilidade animal':'beastGift','couraça animal':'totemMail','arapuca':'snareTask','malabarismo':'juggle','aprimorar habilidades':'practice','mão do destino':'destiny','proeza lendária':'featRite','arte da guerra':'briefing','aeroataque':'windLine','arqueirismo':'marksman','destreza animal':'agileStrike','bote':'pounce','mestre de armas':'mastery','vigor':'vitalBoost','aprimoramento':'spellBoost','coordenação':'teamBoost','inverno':'winter','planta venenosa':'toxicPlants','chuva etérea':'pureRain','secreção':'slipField','terremoto':'quakeField','geomanipulação':'shapeEarth','hidromanipulação':'shapeWater','argila':'clay','terra em lama':'mudPool','parede de cristal':'crystalWall','bloqueio':'gateZone','raízes profundas':'worldTree','domínio climático':'climate','desertificação':'dryLand','alma de pedra':'stoneSoul','alma de pedra (mon)':'stoneSoul','fito-manipulação':'plantLink','fito manipulação (vet)':'plantLink','caçada marcada':'huntTrack','casa dos sonhos':'dreamHome','libertação':'freeTask','espaço da fantasia':'wonderZone','assombração':'hauntSite','harmonia com a natureza':'woodSong','unidade natural':'woodStep','submissão à natureza':'restoreGrove','amizade':'friendship','sono':'slumber','comunhão natural':'natureView','convivência':'town','familiaridade natural':'trailMap','força mútua':'couragePack','laço mortal':'deathBond','elo ancestral':'hawkLink','vínculo vital':'lifeBond','mutualidade':'mutualPool','conversão energética':'convertBank','muda de karma':'seedBank','esfera karmática':'crystalBank','lagrima de ganis':'ganisWater','troca absoluta':'exchange','penhor sagrado':'pawn','oferenda':'offering','abrigo':'refuge','biosfera':'biome','ambiente natural':'environment','santuário natural':'shelter','aura mágica':'surfaceAura','solo divino':'divineLand','terreno hostil':'hostileLand','centro de poder':'powerCenter','campo abençoado':'blessedField','aura divina':'divineAura','redoma intangível':'manaDome','região inviolável':'protectedLand','totem anulador':'counterPole','totem ancestral':'ancestorPole','marca da morte':'deathTrack','marca arcana':'arcaneTrack','marca da vitalidade':'vitalPaint','marca de aço':'steelPaint','negação mística':'negateHit','marca antimagia':'antiMark','anulação mística':'nullify','intensificar':'boost','amplificar':'sphereBoost','simplificar':'quickScroll','obscurecer':'darkMantle','estender juventude':'extendAge','poção da juventude':'youthBrew','poção do tamanho':'sizeBrew','poção da metamorfose':'maskBrew','poção do duplo':'doubleBrew','poção do vigor':'vigorBrew','poção pele cascarocha':'stoneBrew','encolhimento':'shrink','mimetismo':'observe','remodelar':'remodel','transmutação':'transmute','mimetismo animal':'imitate','transformação metálica':'metalwork','fusão natural':'fusion','fusão corpórea':'union','licantropia lupina':'wolf','teriantropia':'beasts','animalidade':'instinct','mutação':'change','transformação':'basic','transformação animal':'animal','transformação coletiva':'group','metamorfose':'morph','transformação (fusão com mutação)':'sample','forma fluida':'fluid','contorcionismo':'flex','gaseificação':'gas','forma de pedra':'stone','redimensionar':'dome','transferência celeste':'celestial','telecinese':'force','magnetismo':'magnet','hidrotolerância':'hydro','respiração arcana':'breath','unidade com o mar':'ocean','plano místico':'plane','poção da viagem':'trip','retroceder':'rewind','projeção':'image','poção de projeção astral':'astral','projeção temporal':'hologram','distorção':'warp','interdição dimensional':'ward','retorno à distorção':'anchor','transposição temporal':'event'};
const laboratory=()=>fxEnabled();
const profile=item=>profiles[spellRuleName(item.name)];
export const dimensionItem=item=>laboratory()&&item.type==='Magia'&&Object.hasOwn(profiles,spellRuleName(item.name))
  &&!item.getFlag(MODULE_ID,'blessingBase')&&!item.getFlag(MODULE_ID,'editorDamageTest');

const labels={
  puppetMove:'Permitir mover a projeção',puppetBlink:'Permitir transporte instantâneo',puppetWait:'Tempo imóvel antes do transporte (s)',
  puppetDodge:'EH disponível para esquiva (%)',puppetStealth:'Ações Furtivas · reduzir dificuldade (graus)',
  puppetCast:'Nível de magia pela projeção (referência para a mesa)',puppetEnd:'Dissipar ao confirmar impacto',
  songCount:'Estrofes (uma por rodada)',songTest:'RM por ouvinte a cada estrofe',songForce:'FA (0 usa a da magia)',
  songLoss:'Perda de EH e EF atuais por falha (%)',songFatal:'Falhas para morte (0 desliga)',songBreak:'Interrupção fatal para o evocador',
  songCost:'RM do evocador ao terminar',songMiss:'Sentidos perdidos ao falhar',songCrit:'Sentidos perdidos em falha crítica',
  songFocus:'Reservar as ações do evocador durante o canto',
  repeatLoss:'Níveis funcionais perdidos de imediato',repeatGrace:'Intervalos sem perda adicional',
  repeatStep:'Níveis funcionais perdidos a cada intervalo',repeatEvery:'Segundos por intervalo',repeatLimit:'Validade máxima do resíduo (s)',
  repeatPrice:'Usar o Karma da evocação original',repeatSource:'Manter o preparo original na cópia',repeatDelay:'Preparo da cópia (s)',
  repeatWindow:'Tempo para usar a cópia (s, 0 usa o saldo do resíduo)',repeatEdited:'Manter ajustes do FX na cópia',
  natureStop:'Suspender pulsos nocivos durante o preparo',natureVenom:'Proteger de veneno até o tipo',natureClearVenom:'Expulsar veneno até o tipo',
  natureIll:'Proteger de doenças (níveis separados por vírgula ou *)',natureClearIll:'Expulsar doenças (níveis separados por vírgula ou *)',
  natureHex:'Proteger de maldições',natureClearHex:'Expulsar maldições',
  dustRank:'Quantidade de alvos',dustTest:'Oferecer RM para cada alvo',dustForce:'FA (0 usa a da magia)',
  dustStone:'Minerais · lado em cm',dustWood:'Vegetais · lado em cm',dustFlesh:'Animais · lado em cm',
  dustArt:'Orientar desenho com Arte',dustLoose:'Oferecer objetos sem ficha',
  sacPercent:'EF física sacrificada (%)',sacKarma:'Reserva de Karma',sacDonate:'Permitir doar Karma',
  sacHeal:'Permitir doar EF pagando Karma',sacEF:'EF transferida',sacOver:'Conservar excedente como EF temporária',
  sacDebt:'Recuperar a EF sacrificada apenas por meios não mágicos',sacComa:'Aplicar coma abaixo de zero',
  sacLimit:'Déficit máximo em coma (EF)',sacGone:'Marcar morte e ocultar o token além do limite',
  pactGold:'Ouro do ritual (MO)',pactEF:'Custo permanente em EF',pactEH:'Custo permanente em EH',
  pactRM:'Custo permanente em RM',pactRF:'Custo permanente em RF',pactSlots:'Pactos ativos (0 sem limite)',
  pactTimed:'Encerrar por tempo',pactSpan:'Duração do benefício',pactUnit:'Unidade de duração',
  pactSkill:'Bônus de Comércio e Jogatina',pactStep:'Avanço em tarefa aperfeiçoada',pactLevel:'Nível da magia concedida',
  pactCycle:'Intervalo dos eventos de sorte (s)',pactCount:'Eventos de sorte (0 sem limite)',
  vesselDamage:'Dano adicional',vesselColumn:'Colunas adicionais',vesselFee:'Materiais (MP)',vesselPay:'Descontar prata da ficha',
  vesselAll:'Incluir também magias não elementais',
  riteStats:'Quantidade de atributos',riteAdd:'Pontos por atributo',riteSlots:'Habilidades, técnicas e memórias',
  riteCap:'Nível máximo copiado (0 usa o nível da origem)',riteStage:'Usar o estágio do evocador como limite',
  riteSpan:'Duração',riteUnit:'Unidade de duração',
  vitalArm:'Oferecer ataque',vitalColumn:'Bônus de coluna',vitalDamage:'Dano adicional',
  vitalMail:'Oferecer armadura',vitalHelm:'Oferecer elmo',vitalShield:'Oferecer escudo',
  vitalDef:'Bônus de defesa',vitalAbs:'Absorção adicional',vitalGold:'Ouro do rito (MO)',vitalPay:'Descontar ouro do evocador',
  vitalEF:'EF do doador',vitalTake:'Descontar EF da ficha marcada',vitalAway:'Dias longe da aura (lembrete)',
  vitalManual:'Oferecer registro sem item na ficha',
  mirrorRank:'Nível de reflexão',mirrorCap:'Nível máximo refletido',mirrorUses:'Reflexões disponíveis',
  mirrorMood:'Insanidade nos ataques da ficha',mirrorEF:'Ao atingir EF',mirrorEH:'Ao atingir EH',
  mirrorPercent:'Percentual mínimo no ataque contra EH',mirrorRM:'Testar RM contra Insanidade',
  mirrorForce:'FA contra Insanidade (0 usa nível + Aura)',mirrorPower:'Nível de Insanidade',
  mirrorSteps:'Passos em direção à agressividade',mirrorSpan:'Duração da alteração de espírito',mirrorUnit:'Unidade da alteração',
  regenAuto:'Recuperar ferimentos comuns automaticamente',regenMax:'Limite de EF por ferimento (0 sem limite)',
  regenWait:'Tempo até recuperar (s)',regenTick:'Intervalo entre pulsos (s)',regenEF:'EF por pulso',regenEH:'EH por pulso',
  rockRank:'Rocha Flamejante · nível',rockPower:'Rocha Flamejante · dano máximo',rockSize:'Rocha Flamejante · raio (m)',rockAlly:'Poupar companheiros',rockOwn:'Incluir evocador',
  rockLimit:'Limitar alcance de Rocha Flamejante',rockRange:'Alcance (m)',rockQuota:'Rocha Flamejante · usos por dia (0 sem limite)',
  fireballRank:'Bola de Fogo · nível',fireballPower:'Bola de Fogo · dano máximo',fireballSize:'Bola de Fogo · raio (m)',fireballAlly:'Poupar companheiros',fireballOwn:'Incluir evocador',
  fireballLimit:'Limitar alcance de Bola de Fogo',fireballRange:'Alcance (m)',fireballQuota:'Bola de Fogo · usos por dia (0 sem limite)',
  demonBudget:'Evocações compartilhadas por dia (0 sem limite)',demonRadius:'Covardia · raio em metros',
  demonAlly:'Covardia · poupar companheiros',demonTier0:'Desintegração',demonTier1:'Escuridão',demonTier2:'Paralisia',demonTier3:'Maldições',demonTier4:'Covardia',demonTier5:'Refletir',demonTier6:'Transformação',demonTier7:'Telecinese',demonTier8:'Armadura Elemental',demonTier9:'Energia Infernal',
  bookQuota:'Vagas sugeridas por nível',bookList:'Seleção padrão (uma linha por nível, ex. 8: Amizade, Paralisia)',
  bookForm:'Oferecer troca de aparência',bookSize:'Copiar as dimensões do token',
  head1:'Cabeça 1',head2:'Cabeça 2',head3:'Cabeça 3',head4:'Cabeça 4',head5:'Cabeça 5',head6:'Cabeça 6',head7:'Cabeça 7',
  restEF:'EF por pulso em repouso',restEH:'EH por pulso em repouso',
  horseFear:'Imunidade ao medo',horseCooldown:'Recarga do voo (s, 0 sem recarga)',jumpHeight:'Altura sugerida (m)',
  flyVB:'Voo · VB',flySpan:'Voo · duração',flyUnit:'Voo · unidade',
  sprintVB:'Corrida curta · VB',sprintSpan:'Corrida curta · duração',sprintUnit:'Corrida curta · unidade',
  enduranceVB:'Corrida de fundo · VB',enduranceSpan:'Corrida de fundo · duração',enduranceUnit:'Corrida de fundo · unidade',
  jumpVB:'Salto · VB',jumpSpan:'Salto · duração',jumpUnit:'Salto · unidade',
  fireImmune:'Imunidade ao fogo',heatImmune:'Imunidade ao calor',divineImmune:'Incluir fogo divino',
  shadowDark:'Pouca luz · penalidade em colunas',shadowDim:'Luz parcial · penalidade em colunas',shadowNight:'Visão noturna (m, 0 desliga)',
  shadowSkills:'Habilidades afetadas, separadas por vírgula',shadowWalk:'Caminhar entre as Sombras · nível',shadowMeters:'Distância do passo (m)',
  sipRoll:'Rolar resistência',sipFA:'Força de ataque',sipTick:'Intervalo (s)',sipEH:'Dreno de EH por pulso',sipRest:'Descontar excedente da EF',
  sipKarma:'Karma drenado por pulso',sipConvert:'Converter Karma drenado em EF',sipSpell:'Converter Karma de magias resistidas',sipExtra:'Excedente como EF temporária',
  sipLock:'Imobilizar',sipPenalty:'Penalidade em colunas',sipLight:'Imunidade à luz',sipUses:'Forma etérea · usos por dia (0 sem limite)',
  sipAge1:'Filhote · duração',sipScale1:'Unidade',sipAge2:'Jovem · duração',sipScale2:'Unidade',sipAge3:'Adulta · duração',sipScale3:'Unidade',
  sipAge4:'Madura · duração',sipScale4:'Unidade',sipAge5:'Ancestral · duração',sipScale5:'Unidade',
  duneAttack:'Nome ou parte do nome do ataque',duneOnce:'Um salto por rodada',duneRoll:'Disputar Força na queda',duneForce:'Força da criatura',
  dunePercent:'Impacto mínimo em EH (%)',duneWait:'Rodadas até o segundo ataque',duneTest:'Testar Escapar ao agarrar',duneRank:'Grau para Escapar',
  duneTerm:'Rodadas sob a areia',duneSpells:'Impedir evocação',duneArms:'Impedir ataques',duneMove:'Imobilizar',duneFree:'Soltar ao sofrer impacto físico',
  duneDead:'Aplicar asfixia ao esgotar o prazo',necroPlate:'Armadura Elemental · nível',necroCap:'Absorção',necroQuota:'Usos diários (0 sem limite)',
  necroSight:'Visão constante',necroTouch:'Dano do Toque Gélido (0 usa a ficha de Combate)',necroFA:'Coluna do Toque Gélido',
  eggMagic:'Imune a magias',eggItems:'Imune a ataques mágicos',eggYear:'Limitar a um ovo por ano',eggDefault:'Milagre padrão (nome@nível, opcional)',
  eggText:'Descrição da visão',eggSpan:'Condição de término da visão',eggProphecy:'Pedir o relato da profecia',
  boltWard:'Imune a ataques comuns',boltPower:'Descarga · dano máximo',boltLevel:'Descarga · nível',boltFA:'Descarga · coluna',
  metalLimit:'Limitar a massa',metalMove:'Mover (kg)',metalDrag:'Arrastar (kg)',metalTopple:'Tombar (kg)',metalRate:'Movimento (m por rodada)',
  metalCount:'Máximo de alvos (0 sem limite)',metalReach:'Limitar o alcance do magnetismo',metalMeters:'Alcance do magnetismo (m)',
  metalTest:'Rolar RM para alvos com Aura',metalFA:'Magnetismo · força de ataque',metalTime:'Duração do magnetismo (rodadas)',
  stormRadius:'Chuva de metal · raio (m)',stormPower:'Chuva de metal · dano máximo',stormFA:'Chuva de metal · coluna',stormAlly:'Poupar companheiros',
  bruteDirect:'Imune a magias diretas',bruteCrit:'Imune a críticos',bruteAlive:'Resistir à morte até a desintegração',
  brutePct:'Redução inicial de dano (%)',bruteHeal:'EH por rodada de combate',bruteConvert:'Converter perda de EH em EF',
  bruteCap:'EF máxima após conversão (0 sem limite)',bruteGrow:'Dobrar o tamanho ao esgotar a EH',bruteWait:'Tempo após o combate (s)',
  bruteBlows:'Limite de golpes de punho por rodada (0 sem limite)',bruteAuto:'Tremor ao se mover',bruteJump:'Tremor ao saltar',
  bruteDist:'Raio do tremor (m)',bruteTerm:'Duração do tremor (rodadas)',bruteOnce:'Um tremor por rodada',
  lureRadius:'Raio do local (m)',lureTrip:'Limitar distância até o ponto',lurePoint:'Distância ao ponto (m)',
  lureSelected:'Oferecer atração simples',lureCap:'Quantidade de alvos marcados',lureTrap:'Oferecer armadilha',
  lureSleep:'Adormecer ao chegar',lureScan:'Detectar todos no raio, sem marcar alvos',lureDistance:'Raio de detecção (m)',lureSlots:'Vagas na armadilha',
  lureSave:'Resistência à magia',lureForce:'FA da RM (0 usa a da magia)',
  echoName:'Sufixo da cópia',echoMagic:'Considerar a cópia mágica',echoDismiss:'Desfazer ao desequipar',
  fadeWeight:'Peso de referência (kg)',fadeItem:'Objeto na ficha',fadeScene:'Objeto no mapa',fadeBeing:'Criatura marcada',
  fadeItemRM:'Oferecer RM ao portador do item',fadeSceneRM:'Oferecer RM ao objeto no mapa',fadeBeingRM:'Oferecer RM à criatura',
  fadeForce:'FA da RM (0 usa a da magia)',fadeProtect:'Proteger objeto no mapa, exceto contra arma mágica',
  fadeOutgoing:'Suspender o dano causado pela criatura',fadeIn:'Impedir dano recebido pela criatura',
  fadeAccess:'Suspender uso material do item',fadeGloves:'Permitir uso com luvas mágicas',fadeOwner:'Permitir uso pelo evocador',
  sutraInt:'Perda de Intelecto',sutraFis:'Ganho de Físico',sutraAur:'Perda de Aura',sutraFor:'Ganho de Força',
  sutraRM:'Perda de RM além do ajuste de Aura',sutraRF:'Ganho de RF além do ajuste de Físico',sutraRecovery:'Manter as perdas durante a recuperação',sutraTime:'Tempo de recuperação',sutraUnit:'Unidade da recuperação',
  gearOther:'Oferecer também a quem estiver marcado',gearWeapon:'Oferecer arma',gearColumn:'Coluna de ataque',
  gearReach:'Limitar alcance do ataque',gearMeters:'Alcance em metros',gearShield:'Oferecer escudo',gearDefense:'Defesa do escudo',gearReserve:'Absorção do escudo',
  gearHelm:'Oferecer elmo',helmReserve:'Absorção do elmo',helmDefense:'Defesa do elmo',gearArmor:'Absorver apenas dano que atinge a armadura',
  spiritRM:'Oferecer RM ao convocar',spiritFA:'FA da RM (0 usa a da magia)',spiritStay:'Acompanhamento após convocação',spiritUnit:'Unidade do acompanhamento',
  spiritFree:'Prazo de liberdade após resistir (referência)',freeUnit:'Unidade de liberdade',spiritStage:'Estágio de referência',spiritCost:'Moedas do ritual',
  spiritDebit:'Descontar moedas da ficha',spiritOpen:'Até a mesa encerrar',spiritInt:'Usar Intelecto da alma',spiritAur:'Usar Aura da alma',spiritCar:'Usar Carisma da alma',
  spiritPer:'Usar Percepção da alma',spiritSkills:'Trazer habilidades',spiritArts:'Trazer técnicas de combate',spiritFights:'Trazer ataques',
  spiritSpells:'Trazer magias',spiritEH:'Usar EH da alma',spiritKarma:'Usar Karma da alma',
  truthStop:'Quando termina a análise?',truthCount:'Número de respostas',truthRM:'Oferecer RM a cada mentira',truthFA:'FA da RM (0 usa a da magia)',
  truthIntent:'Analisar intenção oculta',truthBlue:'Cor para a verdade',truthRed:'Cor para mentira sem resistência',truthGreen:'Cor para intenção oculta',
  courierKm:'Raio de viagem em km (referência)',courierHeight:'Altura em metros',courierVB:'Velocidade Base',courierEF:'EF da esfera',
  courierDefense:'Defesa da esfera',courierAudio:'Tempo de som em segundos',courierSpan:'Prazo para rever a mensagem',courierUnit:'Unidade do prazo de revisão',
  courierRepeat:'Gastar o mesmo Karma ao rever',courierCommand:'Comando de voz (referência)',
  holdCap:'Nível máximo da magia retida (0 sem limite)',holdUses:'Liberações ao toque',holdSilver:'Materiais em moedas de prata',
  sleightSide:'Lado do cubo em cm (referência)',sleightMany:'Permitir vários objetos dentro do volume',
  beastFree:'Sem limite de capacidades',beastLevel:'Nível das habilidades e técnicas',beastValue:'Nível escolhido',
  nilLimit:'Estágios somados (referência)',nilUses:'Usos por participante',nilAll:'Sem limite de participantes',nilCount:'Máximo de participantes',
  nilRounds:'Duração do bônus (rodadas)',nilColumn:'Bônus em colunas contra o alvo',nilLife:'EH temporária',nilOthers:'Estender aos companheiros com Elo Animal',
  nilReturn:'Reativar no reencontro em outro combate',nilMourn:'Registrar luto na ficha',nilSpan:'Tempo de luto',nilUnit:'Unidade do luto',
  gemRenew:'Somar o tempo restante na renovação',gemRM:'Oferecer RM ao tocar a gema (mestre)',gemFA:'FA do toque (0 usa a da magia)',
  gemRecovery:'Reconstituição em dias (referência)',gemCost:'Valor da gema em MO',gemOffering:'Materiais do ritual em MO',
  relicGold:'Custo do ritual em MO',relicUses:'Ativações por dia',relicRounds:'Duração do poder (rodadas)',relicStr:'Força',relicBody:'Físico',relicAgi:'Agilidade',
  relicEH:'EH temporária (%)',relicEF:'EF temporária (%)',relicSize:'Aumento de tamanho no mapa (%, referência)',relicMount:'Estender tamanho, EH e EF à montaria marcada',
  marchMount:'Incluir montaria marcada',marchFast:'Viajar em corrida',burstPrepare:'Evocação em combate (s)',burstTime:'Duração em combate',burstUnit:'Unidade em combate',burstPercent:'Aumento da EH máxima (%)',
  learnSlots:'Máximo de magias assimiladas ao mesmo tempo',learnMax:'Nível máximo do efeito observado (0 sem limite)',
  learnExact:'Somente o nível indicado',learnStore:'Armazenar para um único uso',learnRounds:'Duração do elo (rodadas)',
  learnRM:'Oferecer RM ao alvo',learnFA:'FA para a resistência (0 usa a da magia)',
  learnUses:'Usos sugeridos ao evocar',learnPrice:'Reserva de Karma por uso (0 usa o nível copiado)',
  copyTier:'Nível concedido (0 usa o nível evocado)',copyMinutes:'Prazo para usar a cópia (min)',copyUses:'Usos da cópia',
  analogRest:'Recarga (min, 0 sem recarga)',analogNext:'Se o nível não existir, usar o próximo acima ou o último disponível',
  combatDelay:'Combate · evocação (s)',combatMinutes:'Combate · prazo da cópia (min)',combatDaily:'Combate · orações por dia (0 livre)',
  socialDelay:'Interpretação · evocação (s)',socialMinutes:'Interpretação · prazo da cópia (min)',socialDaily:'Interpretação · orações por dia (0 livre)',
  explorationDelay:'Exploração · evocação (s)',explorationMinutes:'Exploração · prazo da cópia (min)',explorationDaily:'Exploração · orações por dia (0 livre)',
  ascGain:'Aumento de nível',ascUses:'Evocações por dia (0 sem limite)',ascToday:'A cópia expira ao fim do dia',
  ascMinutes:'Tempo para usar a cópia (minutos)',retryColumn:'Ajuste de colunas por nova tentativa',retryStep:'Aumentar a dificuldade em graus por tentativa',
  retryCount:'Máximo de novas tentativas',retryStop:'Parar ao obter falha crítica',
  martArea:'Raio de proteção (m)',martAllies:'Adiar também o dano de aliados próximos',martKarma:'Somar o Karma gasto à coluna do ataque',
  martColumn:'Ajuste adicional na coluna',martFear:'Proteger contra medo até o nível (0 desliga)',martPassive:'Usar defesa passiva',
  mart25:'Bônus de dano a 25%',mart50:'Bônus de dano a 50%',mart75:'Bônus de dano a 75%',mart100:'Bônus de dano a 100% ou mais',
  returnYears:'Anos desde a morte (referência, 0 sem prazo)',returnLoss:'Estágios perdidos por período',returnPeriod:'Dias por período completo',
  returnMin:'Estágio mínimo após a perda',returnPool:'EF no retorno (% do máximo)',
  battleWake:'Retornar com EF igual ou inferior a',battleFall:'Encerrar na nova derrota com EF igual ou inferior a',
  battleEH:'EH ao retornar',battleEF:'EF ao retornar',battleAttack:'Bônus de ataque (colunas)',battleHit:'Bônus de dano',
  battleExtra:'Somar o Karma gasto ao custo de uma Ressurreição posterior',
  oathArea:'Usar área ao redor do evocador',oathSize:'Raio (m)',oathCaster:'Incluir o evocador na área',
  oathPeople:'Máximo de pessoas marcadas',oathSpan:'Duração sugerida até o evento',oathUnit:'Unidade do prazo',
  oathRoll:'Oferecer RM na tentativa de desonra',oathForce:'FA para a RM (0 usa a da magia)',
  oathRounds:'Rodadas de paralisia sugeridas ao mestre',oathHold:'Impedir deslocamento',oathMagic:'Impedir magias',
  oathStrike:'Impedir ataques',oathPhysical:'Impedir habilidades físicas',
  bloodSpan:'Duração da tatuagem',bloodUnit:'Unidade da tatuagem',bloodDelay:'Tempo para ativar (s)',
  bloodCount:'Capacidades por ativação',bloodRank:'Nível concedido (0 usa o estágio do evocador)',
  bloodH:'Habilidades',bloodT:'Técnicas',bloodG:'Grupos de armas',
  gloryUnarmed:'Desarmado contra oponente armado · ataque',gloryProne:'Caído contra oponente em pé · ataque',
  gloryGrade:'Melhorar o resultado do teste em graus',glorySkills:'Habilidades (separe por vírgula ou deixe vazio para perguntar ao rolar)',
  gloryBlind:'Sem visão · ataque',gloryHit:'Sem visão · dano',gloryHero:'Imobilizado · lembrar que a EH continua disponível',
  gloryDef:'Defesa por faixa',gloryDefStep:'Oponentes por faixa de defesa',gloryDefMax:'Defesa máxima (0 sem limite)',
  gloryCol:'Ataque por faixa',gloryColStep:'Oponentes por faixa de ataque',gloryColMax:'Ataque máximo (0 sem limite)',
  gloryDmg:'Dano por faixa',gloryDmgStep:'Oponentes por faixa de dano',gloryDmgMax:'Dano máximo (0 sem limite)',
  coverPool:'Dano que pode receber por protegido',coverCut:'Reduzir o dano transferido (%)',coverMany:'Máximo de protegidos',
  coverCrit:'Transferir também dano crítico',coverEnd:'Encerrar ao sair do alcance',
  bodySteps:'Reduzir o crítico em quantas cores (0 a 7)',bodyImmune:'Ignorar consequências do crítico',
  bodyFirst:'Descontar o crítico da EH e o excedente da EF',bodySave:'Manter a consciência ao chegar a 0 EF ou menos',
  bodyLimit:'Até quantos pontos abaixo de 0 EF',bodyKeep:'EF restante após resistir',bodyOnce:'Encerrar na primeira proteção efetiva',
  boneHeight:'Metros por faixa de queda',boneEF:'Dano em EF por faixa completa',boneSkip:'Ignorar torções e fraturas na queda',
  boneCrush:'Reduzir dano de esmagamento',boneSlash:'Reduzir dano de corte',boneImmune:'Ignorar críticos de esmagamento',
  boneSever:'Ignorar críticos de desmembramento',
  poisonRank:'Tipo do veneno',wardRank:'Proteger até o tipo',wardBonus:'Bônus de RF contra venenos',wardRetest:'Repetir a RF contra venenos ativos',wardForce:'FA para novo teste (0 usa a do veneno)',
  hydraHeads:'Cabeças sem acréscimo de FA',hydraBase:'FA inicial',hydraPlus:'FA por cabeça adicional',hydraTest:'Rolar RF inicial',hydraPass:'Ajuste físico se resistir',
  hydraDizzy:'Duração da tontura (s)',hydraMiss:'Ajuste físico se falhar',hydraFreeze:'Paralisia (rodadas)',hydraRepeat:'Repetir RF durante o envenenamento',
  hydraPeriod:'Intervalo entre testes (s)',hydraAfter:'FA do primeiro teste periódico',hydraRise:'Aumento de FA por teste',hydraLimit:'Falhas até a morte (0 deixa a decisão à mesa)',
  shellStart:'Cabeças para ativar as escamas',shellPercent:'Redução de dano (%)',shellDefault:'Cabeças iniciais',
  primeSkills:'Oferecer em habilidades',primeGroups:'Grupos de habilidades · deixe vazio para todos',
  primeTech:'Oferecer em técnicas',primeHit:'Oferecer em ataques com arma',primeSpell:'Oferecer em ataques mágicos',
  primeTest:'Em caso de falha · teste de FA',primeColor:'Cor após anular a falha',primeGray:'Permitir alcançar Cinza',
  inkScale:'Multiplicar a duração pelo nível conhecido',inkEF:'EF indisponível por criatura',inkDelay:'Concentração para libertar (s)',
  inkRest:'Intervalo após sair (% do tempo guardado)',inkSkills:'Usar habilidades da criatura',inkArts:'Usar técnicas de combate da criatura',
  podAge:'Nova idade ou etapa sugerida',podGold:'Materiais (MO)',podPay:'Descontar materiais na evocação',podHold:'Suspender ações durante a adaptação',
  podAlpha:'Conceder Alfa',podRank:'Aumento de estágio',podSkills:'Habilidades novas · Nome@total, uma por linha',podArts:'Técnicas novas · Nome@nível, uma por linha',
  podGiant:'Conceder Gigante',podHeight:'Aumento de altura (m)',podWeight:'Peso adicional por metro (kg)',podForce:'FOR por metro',podBody:'FIS por metro',
  podEF:'EF por metro',podHit:'Dano adicional a 100% por metro',
  zooColumn:'Ajuste de coluna nos ataques',zooDamage:'Ajuste de dano ao acertar',zooRF:'Ajuste de resistência física',
  zooSkills:'Copiar habilidades temporariamente',zooNames:'Incluir apenas estas habilidades (vazio para todas)',zooSkip:'Deixar de fora (nomes separados por vírgulas)',
  zooGold:'Materiais em moedas de ouro (referência)',zooSize:'Porte de referência para a mesa',
  giftCombo:'Oferecer efeitos anteriores ao evocar',giftMove:'Aumentar velocidade base',giftVB:'Multiplicar VB por',
  giftSight:'Visão aguçada',giftNear:'Detalhes visíveis normalmente até (m)',giftFar:'Alcance ampliado (m)',
  giftEcho:'Ecolocalização',giftSense:'Alcance da ecolocalização (m)',giftJump:'Salto ampliado',giftLeap:'Multiplicar distância do salto por',
  giftAir:'Apneia',giftBreath:'Apneia (minutos)',giftLand:'Amortecer queda',giftCut:'Redução do dano de queda (%)',
  mailCount:'Companheiros além do evocador (0 apenas pessoal)',mailPool:'Absorção do evocador',mailDef:'Bônus de Defesa com armadura',
  mailType:'Sem armadura · categoria',mailBase:'Sem armadura · Defesa base',mailOther:'Absorção de cada companheiro',
  mailPlus:'Companheiro com armadura · bônus de Defesa',mailSkin:'Companheiro sem armadura · categoria',mailValue:'Companheiro sem armadura · Defesa base',
  mailFilter:'Absorver dano de',
  snareBuild:'Habilidade de construção',snareSet:'Habilidade de montagem',snareA:'Ajuste na construção (colunas)',snareB:'Ajuste na montagem (colunas)',
  snareTrap:'Ajuste para quem tenta destravar (mesa)',snareAsk:'Perguntar se o teste faz parte da montagem',
  snareTitle:'Pedir identificação da armadilha',snareEnd:'Condição de término',
  rollAll:'Aceitar qualquer habilidade',rollNames:'Habilidades (separe por vírgulas)',rollPrompt:'Perguntar antes de gastar o uso',
  rollQuestion:'Pergunta ao jogador',rollStep:'Ajuste em graus',rollFloor:'Pior resultado possível',rollGray:'Resultado mínimo que pode virar Cinza',
  rollOnce:'Permitir essa conversão apenas uma vez',rollTimer:'Encerrar também por tempo',rollLimit:'Quantidade de usos',
  featSkill:'Teste de habilidade',featBlock:'Na falha, permitir apenas defesa',featTime:'Prazo para atacar ou se recuperar (rodadas)',
  featMin:'Resultado mínimo no ataque (%)',featAlt:'Oferecer também o efeito de outro nível',featTier:'Nível do efeito alternativo',
  featTimes:'Aplicações sugeridas à mesa',featDisarm:'Desarmar',featFall:'Derrubar',featPush:'Deslocamento a posicionar pela mesa (m)',
  featLeg:'Ferir perna',featVB:'VB restante (%)',featLegDays:'Perna ferida (dias)',featStop:'Incapacitar',featTurns:'Incapacitação (rodadas)',
  featArm:'Ferir braço',featPenalty:'Penalidade no braço (magnitude)',featArmDays:'Braço ferido (dias)',
  briefTime:'Tempo de observação por alvo (s)',briefVB:'Velocidade base',briefEH:'Energia heroica',briefEF:'Energia física',
  briefKarma:'Karma',briefRM:'Resistência à magia',briefSpec:'Especialização',briefStrategy:'Vulnerabilidade tática',briefMagic:'Vulnerabilidade mágica',
  briefMorale:'Vulnerabilidade moral',briefCha:'Bônus condicional de Carisma (0 desativa)',briefTerm:'Condição de término do bônus',
  windExtraHold:'Três cabeças · Força para se segurar',windExtraLoad:'Três cabeças · arremessar até (kg)',windExtraFall:'Três cabeças · derrubar até (kg)',
  totemLimit:'Contabilizar usos diários',totemUses:'Usos por dia',
  windLength:'Comprimento da faixa (m)',windWidth:'Largura da faixa (m)',windHit:'Acerto sugerido para selecionar (%)',
  windMode:'Como decidir o deslocamento',windLoad:'Arremessar até (kg)',windFall:'Derrubar até (kg)',windHold:'Força para se segurar (referência)',
  windFar:'Distância de arremesso (m)',windNear:'Distância de recuo (m)',windLong:'Recuperação do arremesso (rodadas)',
  windShort:'Recuperação da queda (rodadas)',windImpact:'Queda equivalente se houver obstáculo (m, referência)',
  bowQuiet:'Disponibilizar tiro concentrado (um uso)',bowTime:'Prazo do tiro concentrado em rodadas',bowAim:'Concentração sugerida (rodadas)',
  bowAccurate:'Converter verde ou branco em amarelo no tiro concentrado',bowSurprise:'Permitir surpresa parcial no tiro concentrado',
  bowWait:'Concentração para surpresa (rodadas, referência)',bowBattle:'Disponibilizar efeitos de combate',bowTerm:'Duração em combate (rodadas)',
  bowDisarm:'Oferecer desarme',bowMinimum:'Dano mínimo em % de EH para desarmar (dano na EF também vale)',
  bowLodge:'Encravar ao ferir a EF',bowPenalty:'Penalidade de movimento em colunas',bowBleed:'Perda de EF por rodada',
  bowFull:'Aplicar a penalidade a todo combate e habilidades',bowExtra:'Permitir um segundo tiro na rodada',bowLoss:'Redução do dano do segundo tiro (%)',
  bowCritical:'Oferecer dano crítico modificado',bowFactor:'Multiplicador do dano crítico',bowDrop:'Dispensar efeitos especiais do crítico',
  extraHit:'Fazer o segundo golpe com o mesmo ataque',strikeColumn:'Ajuste de colunas do segundo golpe',strikeGrade:'Ajuste de níveis do segundo resultado',
  strikeEnd:'Falha crítica inicial encerra a magia',pounceTime:'Prazo para o primeiro ataque (rodadas)',pounceRepeat:'Rodadas extras com surpresa',
  pouncePlain:'Rodadas extras sem surpresa',pounceFirst:'Ajustar a iniciativa frente ao alvo',pounceTech:'Somar Ataque Oportuno e Percepção',
  pounceEF:'Surpresa completa atinge a EF no primeiro ataque',pounceMod:'Ajuste adicional em colunas',pounceHit:'Testar moral se atingir a EF ou alcançar este percentual na EH',
  pounceFear:'Moral do alvo',pounceGroup:'Moral de seus companheiros se o alvo falhar',pounceStop:'Durante a fuga, suspender ataques, técnicas e magias',
  masteryLevel:'Bônus de nível para o ataque escolhido',masteryStage:'Limitar o nível resultante ao estágio',masteryMake:'Oferecer opção de improvisar',
  masteryDamage:'Dano a 100% ao improvisar',masteryClass:'Grupos sugeridos pela magia (referência)',
  boostEF:'Aumentar a EF atual e máxima',boostRecover:'Permitir recuperar a EF adicional durante o efeito',
  boostMagic:'Colunas de ataque das magias',boostBase:'Dano básico adicional das magias',
  boostCombat:'Colunas de combate',boostSkills:'Colunas de habilidades',boostDefense:'Penalidade para quem ataca o grupo',
  boostCount:'Quantidade máxima de alvos marcados',boostSelf:'Incluir o evocador além dos marcados',
  frostRanged:'Penalidade adicional em ataques à distância',frostEH:'EH perdida por rodada (0 desliga)',
  frostRoll:'Rolar RF para reduzir as penalidades à metade',frostEnd:'Encerrar se o evocador mudar de posição',
  frostMarked:'Como tratar as penalidades nos marcados',frostFire:'Redução do dano de fogo (%)',
  frostCold:'Bônus de dano de gelo/frio (%)',frostPoints:'Dano adicional de gelo/frio (pontos)',frostWater:'Bônus de água e gelo na rolagem (%)',
  frostConvert:'Aplicar o bônus da rolagem sobre o dano em vez de resolver na mesa',
  toxicRank:'Tipo de veneno',toxicDetect:'Usar Sentidos para perceber',toxicIdentify:'Venefício para identificar',
  toxicFA:'Força de ataque da RM (0 usa a da evocação)',toxicKnown:'Poupar os marcados como avisados',toxicOwner:'Poupar o evocador',
  stormSelf:'Incluir o evocador',stormPenalty:'Penalidade em colunas (valor positivo)',slipDef:'Penalidade de defesa',slipSide:'Lado do quadrado (m)',
  slipSpeed:'Penalidade de movimento',slipVB:'Aplicar a penalidade à VB da ficha',slipCheck:'Testar Acrobacias ao entrar ou se mover',
  slipRank:'Dificuldade',slipDown:'Derrubar ao falhar',slipAction:'Perder a ação ao falhar',slipTime:'Duração da falha em rodadas',
  quakeLimit:'Afetar abaixo deste peso em kg (0 sem limite)',quakeGround:'Apenas em terra firme',quakePhysical:'Dificultar habilidades físicas, exceto Natação',
  quakeEasy:'Acrobacias Fácil abaixo de (kg, 0 desliga)',quakeMedium:'Acrobacias Médio abaixo de (kg, 0 desliga)',
  stormMarked:'Penalizar só os alvos marcados',stormDispel:'Desfazer efeitos inferiores ao Karma gasto',
  bulk:'Volume (m³)',stoneLoss:'Redução ao fundir terra em pedra (%)',focusHold:'Lembrar a concentração',liftKg:'Carga em kg (0 omite)',
  skillOffer:'Oferecer teste de habilidade no chat',testOf:'Nome da habilidade na ficha',testAt:'Dificuldade de referência',airTurns:'Rodadas sem respirar (0 omite)',
  woodBulk:'Madeira em m³ (0 omite)',metalBulk:'Metal em m³ (0 omite)',rockBulk:'Rocha em m³ (0 omite)',poolDepth:'Profundidade (cm)',
  sink:'Lembrar afundamento',wallWidth:'Largura da parede (m)',wallBreak:'Dano mínimo por golpe para quebrar (0 desliga)',
  blockWalk:'Bloquear passagem no mapa',wallAngle:'Ângulo em graus (0 horizontal, 90 vertical)',
  gateRank:'Estágio de referência (0 omite)',fieldGold:'Materiais em MO (manual)',dryLoss:'Redução da vegetação em % (0 omite)',
  drySand:'Tornar o solo arenoso e infértil',treeWidth:'Diâmetro da árvore (m)',treeKarma:'Karma por recarga (0 desliga)',
  treeDelay:'Recarga em segundos',lowTemp:'Temperatura mínima (°C)',highTemp:'Temperatura máxima (°C)',
  rockLength:'Escavação em m (0 omite)',rockCar:'Fixar Carisma enquanto durar',rockValue:'Valor de Carisma',rockRM:'Ajuste de RM (0 desliga)',
  groveSlots:'Regiões simultâneas (0 sem limite)',groveRM:'Permitir ao mestre rolar RM de uma ordem pelo chat',
  groveForce:'FA da ordem (0 usa a da magia)',groveDanger:'Sentir perigo na região',groveObject:'Perceber a remoção do objeto',
  huntNear:'Avisar a proximidade até (m, 0 desliga)',huntGlow:'Brilho à noite (m, 0 desliga)',huntDetail:'Precisão da distância',
  homePeople:'Ocupantes de referência (0 omite)',homeRadius:'Raio exterior em m (0 omite)',homeFood:'Fornecer água e alimentação',
  homeRitual:'Oferecer também como ritual',homePrep:'Preparo do ritual em segundos (0 fica com a mesa)',homeGold:'Custo ritual em MO (manual)',
  homeTerm:'Duração do ritual concluído',homeScale:'Unidade de duração do ritual',homeKeys:'Pessoas com chaves (0 omite)',
  wonderWidth:'Diâmetro (m)',wonderSelf:'Incluir o evocador',wonderBreak:'Encerrar para quem perder EF ou EH',
  taskMode:'Resistência à Magia',taskHint:'Criatura de referência',taskWords:'Palavras sugeridas (0 para livre)',taskChange:'Permitir mudar a missão no chat',
  taskForever:'Missão sem prazo',taskStatue:'Indicar retorno a estátua no fim do prazo',taskLock:'Imobilizar a estátua até remover o efeito',
  siteStages:'Total sugerido de estágios',siteSilver:'Custo em moedas de prata (manual)',siteDeath:'Mostrar ação de morte no cartão',
  siteRemind:'Lembrar que a assombração permanece no local',
  groveAction:'Forma de união',groveBonus:'Redução da dificuldade de Ações Furtivas',groveOptional:'Perguntar antes de aplicar o ajuste',
  groveStill:'Imobilizar o evocador durante o efeito',groveExit:'Rodadas para romper a ligação (lembrete)',
  groveWords:'Palavras por rodada (0 para fala livre)',groveVolume:'Volume da fala',groveTravel:'Permitir transporte',
  grovePrepare:'Evocação do transporte (s)',groveCost:'Custo em MO (manual)',groveSustain:'Oferecer floresta sustentável',groveExpiry:'Oferecer prazo mínimo',
  byFavor:'Terminar por condição em vez de tempo',untilFavor:'Condição de término',restDepth:'Intensidade do sono',restIcon:'Mostrar a condição Dormindo na ficha',
  localRadius:'Raio da região em metros',localSight:'Ver',localHearing:'Ouvir',localSmell:'Sentir cheiros',localVoice:'Projetar a voz',
  localAll:'Transmitir a mesma mensagem em vários pontos',localRecord:'Oferecer campo para identificar o local',localPoint:'Marcar o centro no mapa',
  townScale:'Tamanho da localidade',townSecrets:'Lembrar o teste de Persuasão para segredos',
  packMax:'Máximo de companheiros (0 para todos)',packCaster:'Colunas do evocador',packAllies:'Colunas dos companheiros',packEH:'EH temporária dos companheiros',
  packGrief:'Aplicar penalidade pela morte de um companheiro',packLoss:'Penalidade em colunas',packLeave:'Encerrar quando todos saírem do combate',
  bondTerm:'Prazo',bondScale:'Unidade do prazo',packTerm:'Duração da penalidade',packScale:'Unidade da penalidade',
  soulForever:'Até restar apenas um vivo',soulDaily:'Mensagens por dia e por alvo (0 desliga)',soulVision:'Permitir visão pelo cartão',soulReverse:'Oferecer RM na visão inversa',soulCast:'Lembrar a evocação junto ao alvo',soulPrice:'Custo do ritual (MO)',soulPay:'Descontar ouro na ficha',
  hawkEH:'EH temporária',hawkResistance:'Bônus em RM e RF',hawkAttack:'Colunas de ataque',hawkDamage:'Dano adicional',hawkSkill:'Colunas de habilidades',hawkMind:'Proteção Mental (0 desliga)',
  hawkSharing:'Compartilhar benefícios',hawkEFGift:'Permitir transferência de EF',hawkEHGift:'Permitir transferência de EH',
  hawkRevenge:'Ativar vingança se o evocador morrer em combate',hawkShock:'Choque (rodadas)',hawkLock:'Suspender ações durante o choque',
  hawkMultiply:'Multiplicador na vingança',hawkAfter:'Aplicar penalidades após a vingança',hawkPenalty:'Multiplicador das penalidades',
  bondMax:'Participantes além do evocador',bondPrice:'Materiais do ritual (MO)',bondPay:'Descontar ouro na ficha',bondEF:'Dividir perda de EF',bondEH:'Dividir perda de EH',
  bondBreak:'Limite por aliado (% da EF máxima, 0 sem limite)',bondResist:'Divisor da soma de RM e RF dos aliados (0 desliga)',
  bondDegree:'Reduzir graus do dano',bondStun:'Atordoamento por morte crítica (rodadas)',bondMagic:'Compartilhar efeitos de magias',bondDivide:'Divisor do efeito compartilhado',
  mutualMax:'Nível máximo da magia paga pelo parceiro',mutualOut:'Evocador pode gastar do parceiro',mutualIn:'Parceiro pode gastar do evocador',
  convertPoints:'Karma por magia recebida',convertDirect:'Converter ao passar na RM de ataque direto',
  convertIndirect:'Converter ao sofrer dano mágico em EH ou EF',convertExtra:'Guardar excedente até o campo terminar',
  seedStock:'Karma compartilhado',seedFriends:'Companheiros além do evocador',seedDawn:'Germinar no início do dia seguinte',seedDelay:'Espera para germinar (s)',
  seedArea:'Usar o raio para gastar a reserva',seedSingle:'Limitar a um plantio por evocador',seedRest:'Espera entre plantios na mesma área (dias, 0 desliga)',
  crystalCap:'Karma máximo a transferir',crystalLoss:'Perda por intervalo',crystalPeriod:'Intervalo de perda (s)',crystalPrice:'Custo do ritual (MO)',
  crystalPay:'Descontar ouro na ficha',crystalBest:'Conservar a esfera de maior saldo',crystalFixed:'Fixar no local do ritual e limitar a distância',crystalReach:'Distância da esfera (m)',
  riverMonth:'Usar meses do calendário',riverCount:'Quantidade de meses',riverArea:'Corpo de água de referência',
  riverDrought:'Seca',riverFlood:'Inundação',riverLevel:'Regular o volume das águas',
  tradeMode:'Referência da troca',tradeAsk:'Pedido',tradeGive:'Oferta',tradeAnswer:'Quem responde',tradeConfirm:'Solicitar confirmação ao aceitar',
  pawnWeight:'Peso de referência (kg)',pawnLimit:'Limitar ao peso indicado',pawnFee:'Custo da marca (MO)',pawnSilver:'Prata recebida por kg (MP)',
  pawnGold:'Resgate por kg (MO)',pawnDebit:'Movimentar as moedas na ficha',pawnCondition:'Condição de término',
  bloodPrice:'EF ofertada',bloodPay:'Descontar EF na ficha',bloodBoost:'Aumento de nível',bloodSteps:'Avançar por efeitos cadastrados em vez de níveis',
  bloodCount:'Evocações beneficiadas',bloodBlock:'Impedir recuperação mágica de EF enquanto durar',bloodRoll:'Oferecer RM ao evocador',
  bloodForce:'FA da resistência (0 = FA da magia)',
  refugeRange:'Alcance de referência (m)',refugeArea:'Raio de avaliação (m, 0 = sem indicação)',refugePeople:'Pessoas a pé',
  refugeRiders:'Pessoas com montaria',refugeWords:'Palavras de orientação (0 = resposta completa)',refugeAvoid:'Indicar proteção contra o dano da calamidade',
  refugeQuick:'Evocação para calamidade (s)',refugeBuild:'Graus a facilitar na construção',refugeHide:'Graus a dificultar na detecção',
  refugeSurvival:'Habilidade de construção',refugeTrack:'Habilidade para rastrear',refugeSense:'Habilidade para perceber',

  ecosystem:'Área do bioma (hectares)',biomes:'Biomas de referência',accessNote:'Passagem pelo portal',
  companionMax:'Maior nível sugerido da outra magia',capPair:'Limitar ao nível indicado',supplyMaterial:'Suprir ingredientes naturais',
  shelterMax:'Raio máximo sugerido (m)',shelterCap:'Limitar o raio ao valor indicado',shelterPeople:'Pessoas',shelterMounts:'Montarias',
  shelterQuiet:'Abafar sons',shelterScent:'Conter odores',shelterSense:'Usar os Sentidos (m, 0 = desligado)',
  shelterRoll:'Testar reconhecimento por RM',shelterForce:'FA (0 = nível aprendido)',shelterGroups:'Observadores sugeridos pela regra',
  shelterExpel:'Mover ocupantes para fora ao terminar',
  auraSize:'Área total das superfícies (m²)',auraRM:'RM da superfície',auraMO:'Custo do ritual (MO)',auraPay:'Descontar ouro na ficha',
  auraMonth:'Duração de um mês do calendário',auraBarrier:'Indicar bloqueio de passagem incorpórea',auraBreak:'Indicar quebra de magias por contato',
  groundArea:'Área protegida (km²)',groundRepel:'Afastar os alvos indicados pelo mestre',groundCap:'Estágio máximo para afastar (0 = sem limite)',
  groundRoll:'Rolar RM contra o pânico',groundFA:'FA da resistência (0 = FA da magia)',groundPanic:'Duração do pânico',groundUnit:'Unidade do pânico',
  groundDestroy:'Oferecer destruição ao mestre',groundFatal:'Estágio máximo para oferecer destruição',
  groundBoost:'Fixar o dado de ataque ou cura de magias',groundDie:'Resultado no d20',groundOwner:'Beneficiar o evocador',groundAll:'Beneficiar todos na área',
  terrainSurvive:'Sobrevivência · dificuldade adicional',terrainTrack:'Seguir Trilhas · dificuldade adicional',terrainSneak:'Ações Furtivas · dificuldade adicional',
  terrainRoll:'Rolar RF ao entrar',terrainFA:'FA da resistência (0 = FA da magia)',terrainAggressive:'Avisar sobre hostilidade ao entrar',
  terrainPresent:'Poupar quem já estava na área',terrainOwner:'Poupar evocador',terrainMarked:'Poupar os marcados na evocação',
  centerMonth:'Usar um mês do calendário para o ritual',centerDiscount:'Desconto de Karma por evocação (uma vez sobre o total)',
  centerTouch:'Considerar os alvos da área ao alcance de toque',centerSense:'Perceber evocações dentro da área',
  centerWake:'Percepção para despertar',centerPresence:'Perceber presenças',centerAura:'Aura mínima para detectar',
  centerClasses:'Outros grupos que a mesa pode marcar',centerCount:'Percepção para contar',centerLocate:'Percepção para localizar',
  centerObjects:'Percepção para notar objetos mágicos',centerAlert:'Evitar surpresa completa (parcial ainda possível)',
  fieldPeriod:'Intervalo de recuperação (segundos)',fieldLight:'EH por descanso ou esforço leve',fieldHeavy:'EH por esforço pesado',
  fieldKarma:'Karma por intervalo, sem espera inicial',fieldAttack:'Bônus de colunas no ataque',
  fieldInside:'Bônus só contra adversários dentro do campo',fieldAll:'Bonificar contra qualquer adversário (desmarcado usa os marcados)',fieldSense:'Avisar quando um inimigo marcado entrar',
  fieldMedicine:'Redução de dificuldade em Medicina',fieldStable:'Estabilizar feridos após permanência no campo',
  fieldDelay:'Tempo até estabilizar (segundos)',fieldMin:'EF mínima para estabilizar',fieldMax:'EF máxima para estabilizar',
  divinePenalty:'Redução de colunas de ataque',divineAll:'Aplicar a todos os atacantes (desmarcado usa apenas os marcados na evocação)',
  divinePhysical:'Aplicar aos ataques físicos e técnicas',divineMagic:'Aplicar às magias de ataque',
  domeSelf:'Bonificar a RM do evocador',domeMarked:'Bonificar a RM dos alvos marcados',
  domeBonus:'Bônus de RM',domeStage:'Calcular o ajuste de FA pelo estágio do evocador',
  domeDivisor:'Divisor do estágio (arredondar para cima)',domeRaise:'Somar à FA do evocador',
  domeLower:'Reduzir a FA dos demais',domeGift:'Aumento da FA',domeLoss:'Redução da FA',
  domeChecks:'Testar RM por rodada nos seres indicados pelo mestre no cartão',domePenalty:'Ajuste de RM por rodada',
  domeForce:'Ajuste de FA para esse teste',domeBind:'Falha de um ser animado impede movimento',
  domeSummon:'Falha de um invocado impede movimento',domeSphere:'Incluir altitude no raio',
  domeFocus:'Lembrar a concentração (mesa)',
  landStart:'Raio inicial (m)',landMax:'Raio máximo (m)',landStep:'Expansão por rodada (m)',
  landCost:'Karma por rodada de expansão',landSpeed:'VB disponível por rodada (%)',landRoll:'Testar RF para poder se mover',
  landForce:'Força de ataque contra RF',landSpare:'Poupar o evocador',landMarked:'Poupar os tokens marcados ao evocar',
  poleCap:'Nível máximo a interromper (0 sem limite)',poleDivisor:'Níveis interrompidos por ponto de Karma (arredonda o custo para cima)',
  poleRound:'Interrupções por rodada (0 sem limite)',poleReserve:'Descontar a reserva do limite de recuperação de Karma',
  poleMode:'Efeito do totem',poleColumn:'Ajuste nas colunas',poleEH:'EH temporária por estágio',
  poleSurprise:'Proteger contra surpresa',poleImpression:'Registrar impressões da área',poleTouch:'Distância para ler impressões em metros (0 sem limite)',
  poleInit:'Ajuste na iniciativa',poleRefuse:'Devolver o adversário à posição anterior se falhar na RM',
  poleDelay:'Rodadas de penalidade ao recusar entrada',poleForce:'Ajuste na FA para a RM',poleRolls:'Rolagens de recuperação (usar a melhor)',
  poleDefense:'Ajuste na defesa de aliados',polePenalty:'Redução da defesa de adversários',poleFloor:'Coluna mínima da defesa',
  trackRange:'Alcance da percepção em m (0 desliga o limite)',trackDirection:'Direção revelada',trackDistance:'Precisão da distância',
  trackNear:'Muito próximo até (m)',trackFar:'Perto até (m)',trackMax:'Elos simultâneos (0 desliga o limite)',
  trackRecognize:'Identificar tatuagem pelo toque (mesa)',trackCreator:'Identificar criador pelo toque (mesa)',
  trackHarm:'Pressentir perigo (mesa)',trackDream:'Conversar em sonho',trackSave:'Oferecer RM para o sonho em Efeitos',
  trackFree:'Conversas livres por dia (referência)',
  paintDefense:'Ajuste na defesa',paintArmor:'Categoria da defesa',paintEF:'EF temporária',
  paintCost:'Sacrifício de EF ao aplicar',paintFury:'Proteger de consequências de críticos com Fúria de Sangue (exceto morte)',
  paintCritical:'Usar a absorção da armadura contra críticos',paintPain:'Imunidade à dor',paintCheck:'Somar o total do rito contra inconsciência (mesa)',
  paintGuard:'Bloquear por força de ataque',paintCap:'Ajuste ao total do rito',paintFloor:'Combater até quantos pontos abaixo de zero de EF',
  paintGrades:'Reduzir o dano em graus de 25%',
  negReduce:'Redução por golpe comum',negPool:'Onde descontar o excedente',negBreak:'Desfazer a barreira ao sofrer um crítico',
  negCritical:'Direcionar o dano do crítico ao Karma e ignorar consequências',
  markReduce:'Redução por dano mágico',markAura:'Somar Aura à redução',markMind:'Bloquear efeitos mentais nocivos',
  markEqual:'Bloquear também em empate de total',markBonus:'Ajuste ao total da marca',markRM:'Bônus de RM',
  markRMAura:'Somar Aura à RM',markRetry:'Oferecer nova RM na primeira falha (vale o novo resultado)',
  nullLevel:'Anular magias até o nível',nullBreak:'Permitir Quebra de Encantos de mesmo nível',
  nullField:'Campo fixo no local do evocador',nullGap:'Distância entre campos (m, 0 desliga)',nullCost:'Ouro do ritual (referência)',
  nullTarget:'Direcionar aos alvos',nullSpread:'Distância máxima entre alvos (m, 0 desliga)',
  nullPrep:'Evocação direcionada (s)',nullDuration:'Duração nos alvos',nullUnit:'Unidade nos alvos',
  modUses:'Usos disponíveis',modPicks:'Quantidade de bônus',modSlots:'Pergaminhos simultâneos',modKnown:'Nível conhecido para liberar este limite',
  modGold:'Custo em ouro (referência para a mesa)',modRounds:'Até quantas rodadas pode tornar instantânea (0 desliga)',
  modBrief:'Reduzir evocações curtas',modBriefMax:'Até quantos segundos',modBriefTo:'Novo tempo em segundos',
  modLong:'Reduzir evocações longas',modLongMax:'Até quantos segundos',modLongTo:'Novo tempo em segundos',
  modRitual:'Reduzir rituais longos',modRitualTo:'Tempo final do ritual em segundos',
  modTime:'Prolongar',modAttack:'Aperfeiçoar',modPower:'Potencializar',modRange:'Estender',
  modTimeAura:'Somar a Aura à duração',modAttackAura:'Somar a Aura à coluna',modPowerAura:'Somar a Aura ao poder',
  modTimeAdd:'Duração adicional na unidade da magia',modAttackAdd:'Colunas adicionais de ataque',modPowerAdd:'Dano, cura, EH, EF e absorção adicionais',
  modPercent:'Acréscimo ao alcance (%)',modTouch:'Estender também o alcance de toque',
  modTurns:'Rodadas extras',modNumber:'Acréscimo a um número escolhido em mesa',modDamage:'Dano básico adicional',
  modDirect:'Colunas de magia direta',modIndirect:'Colunas de magia indireta',modDiscount:'Desconto de Karma (mínimo gasto de 1)',
  modAgain:'Permitir intensificar uma dose já melhorada',
  mantleColumn:'Colunas de ataque da magia',mantleDamage:'Acréscimo ao dano básico antes da porcentagem',
  mantleMode:'Aplicar o manto em',
  restoreYouth:'Recuperar EF perdida',pauseNatural:'Suspender doenças e venenos naturais registrados',
  youthFirst:'Primeira impressão (lembrete)',youthStrength:'Testes de Força e habilidades',youthBody:'Testes de Físico e habilidades',
  youthSight:'Testes de Percepção e habilidades',youthSense:'Sensitividade',youthHit:'Colunas de ataque físico',
  youthDamage:'Dano físico',youthRM:'Ajuste de RM',withdraw:'Aplicar abstinência',withdrawRF:'Oferecer RF contra a abstinência',
  withdrawTime:'Abstinência em segundos (0 = mesma duração da dose)',withdrawTests:'Ajuste em habilidades e combate',
  withdrawResist:'Ajuste em RF e RM',withdrawNote:'Orientação durante a abstinência',depend:'Acompanhar dependência',
  cycleDays:'Duração do ciclo',cycleUnit:'Unidade do ciclo',addictionCount:'Doses no ciclo',youthFA:'FA da dependência e da abstinência',
  grow:'Oferecer crescimento',growPct:'Aumento da imagem em %',growEF:'EF temporária em % da EF máxima',growFOR:'Ajuste de Força',
  growGrade:'Ajuste do dano ao crescer (passos de 25%)',oneHand:'Lembrar possibilidade de usar uma mão',
  shrink:'Oferecer encolhimento',shrinkPct:'Redução da imagem em %',shrinkEF:'Redução de EF em % da EF máxima',
  shrinkAGI:'Ajuste de Agilidade',shrinkGrade:'Ajuste do dano ao encolher (passos de 25%)',allowMix:'Oferecer escolha ou sorteio ao beber',
  autoGold:'Descontar o ouro na ficha',modelRef:'Forma padrão (nome, ID ou UUID opcional)',copyName:'Usar o nome da forma no token',
  untilSleep:'Até dormir ou perder a consciência',transition:'Rodadas até mudar (0 para imediato)',
  transitionGuard:'Proteger durante a mudança',guardKind:'Categoria de defesa',guardScore:'Valor da defesa',guardRate:'Redução do dano em %',
  painStart:'Aplicar dor ao mudar',painEnd:'Aplicar dor ao voltar',shapePenalty:'Ajuste da dor em habilidades, combate e resistências',shapePain:'Duração da dor em segundos',
  socialShift:'Redução de dificuldade no disfarce (referência para a mesa)',refusedPain:'Oferecer a opção de aplicar só a dor se a mesa recusar a forma',
  abdominal:'Ajuste em habilidades físicas e combate',abdominalTime:'Duração da dor abdominal em segundos',
  coin:'Moeda do custo',skinEF:'EF adicional',healEF:'Permitir recuperar a EF adicional',armorClass:'Categoria de defesa',armorBonus:'Ajuste de defesa',
  heroic:'EH temporária',untilExit:'Conceder somente em combate, até sair dele',
  remaining:'Tamanho final em % do original',objectCm:'Lado do objeto em cm (referência)',beingCm:'Lado da criatura em cm (0 sem referência)',
  scaleImage:'Reduzir imagem do token (mínimo visual de 10%)',scaleEF:'Reduzir EF proporcionalmente',floorEF:'EF mínima para quem tem EF positiva',
  scaleVB:'Reduzir VB proporcionalmente',floorVB:'VB mínima em % da original',stronger:'Substituir apenas por um nível maior',
  copySkills:'Máximo de habilidades',copyTechniques:'Máximo de técnicas',copyGroups:'Máximo de grupos de armas',
  useHigher:'Usar o maior total entre a magia e a capacidade observada',groupHigher:'Usar o maior total para grupos de armas',
  initialLoss:'Penalidade inicial em colunas',perRound:'Redução da penalidade por rodada observada',
  measureMax:'Quantidade de referência',enforceMax:'Limitar a quantidade na evocação',
  donors:'Máximo de doadores',capabilities:'Total de capacidades',adjustColumns:'Adaptar colunas ao estágio',stageLoss:'Redução por estágio de diferença',
  adaptDamage:'Usar o maior dano do recebedor, se houver',copySpeed:'Velocidade Base',copyTraits:'Habilidades',copyTech:'Técnicas',
  copyAttacks:'Ataques',copyText:'Capacidades narrativas',allowLoose:'Metal na cena',allowHolder:'Item de um portador',
  centimeters:'Dimensão em cm (referência)',disableGear:'Impedir uso do item escolhido enquanto deformado',
  joinEH:'Somar à EH esta porcentagem da EH de cada participante',joinEF:'Somar à EF esta porcentagem da EF de cada participante',
  joinKarma:'Somar ao Karma esta porcentagem do Karma do parceiro',shareMagic:'Copiar magias do parceiro durante a fusão',
  splitLoss:'Dividir o gasto de energias entre as duas fichas ao separar',stunValue:'Ajuste após separar · ataques, habilidades e FA',stunSeconds:'Duração do ajuste (s)',
  sumTraits:'Somar atributos em vez de usar o maior',grantSkills:'Combinar habilidades',sumSkills:'Somar habilidades em vez de usar o maior total',
  resistShare:'Bônus na RM em % do Karma gasto',frenzyRisk:'Registrar risco de frenesi',phobiaCount:'Fobias sugeridas (0 desativa exposição)',
  stressFA:'FA inicial para estresse e exaustão',stressGain:'Acréscimo de FA por rodada',thresholdEH:'Testar estresse com EH em % ou menos (0 desativa)',
  flashPenalty:'Ajuste na rodada após fobia instantânea',flashTime:'Duração do ajuste (rodadas)',reliefTime:'Rodadas até passar o frenesi após alívio',
  exhaustTime:'Rodadas de frenesi até começar a testar RF',
  wolfColumn:'Colunas de ataque',wolfDamage:'Ajuste de dano',wolfEF:'EF temporária',wolfEH:'EH temporária',wolfSpeed:'Ajuste da Velocidade Base',
  wolfSenses:'Seguir Trilhas e Usar os Sentidos · níveis',silverHit:'Dano adicional por prata',silverScar:'Excluir feridas de prata da regeneração',
  wolfClaw:'Conceder Garras',wolfBite:'Conceder Mordida',wolfForce:'Somar Força ao dano natural',wolfArt:'Usar imagem de lobisomem no mapa',
  clawHit:'Garras · dano a 100%',clawL:'Garras · L',clawM:'Garras · M',clawP:'Garras · P',
  biteHit:'Mordida · dano a 100%',biteL:'Mordida · L',biteM:'Mordida · M',biteP:'Mordida · P',
  wolfRage:'Teste de controle',wolfCheck:'Testar ao assumir a forma',wolfRepeat:'Repetir a cada quantas rodadas',
  mendEF:'EF por recuperação',mendEH:'EH por recuperação',periodEF:'Intervalo de EF (s)',periodEH:'Intervalo de EH (s)',
  beastName:'Forma',onColumn:'Aplicar bônus de coluna também a',onDamage:'Aplicar bônus de dano também a',
  animalDefense:'Defesa ativa',animalColumn:'Colunas de habilidade',animalDegrees:'Reduzir dificuldade em graus',
  animalPrompt:'Perguntar se o ambiente favorece o teste',animalRestricted:'Preservar exigência de treino em habilidades restritas',
  animalM:'Manobra',animalS:'Subterfúgio',animalG:'Geral',animalC:'Conhecimento',animalI:'Influência',animalP:'Profissional',
  minM:'Nível mínimo · Manobra',minS:'Nível mínimo · Subterfúgio',minG:'Nível mínimo · Geral',minC:'Nível mínimo · Conhecimento',minI:'Nível mínimo · Influência',minP:'Nível mínimo · Profissional',
  ownerCanEnd:'Permitir que o dono da ficha encerre a forma',addStats:'Somar atributos em vez de substituir os físicos',
  addVital:'Somar EF e EH da forma',addTalents:'Somar níveis repetidos em vez de manter o maior',
  keepFis:'Preservar o Físico original',onlyPhysical:'Copiar só habilidades físicas e ataques naturais',
  freeLook:'Oferecer também disfarce livre sem ficha',
  fuse:'Fundir equipamento à forma',heroPercent:'Somar à EH esta porcentagem da EH da forma',scaleStage:'Ajustar níveis, RF e RM pela diferença de estágio',
  copyMoves:'Copiar ataques naturais',copyTalents:'Copiar habilidades e técnicas',copyPowers:'Copiar poderes especiais',
  magicMoves:'Ataques naturais mágicos',switchBody:'Permitir trocar de forma durante o encanto',castGuide:'Indicar uso de magias sem ritual',
  sightMode:'Sem amostra · aparência',sampleMode:'Com amostra · transformação pessoal',sampleTime:'Evocação com amostra (s)',
  appearance:'Alterar apenas a aparência',efficiency:'Máximo de EF em múltiplos da EF original',
  concentration:'Testar Concentração ao perder EF ou sofrer golpe de 100%',breakZero:'Retornar ao atingir zero de EF',
  registerSample:'Permitir registrar uma amostra em um pertence',ritualTime:'Preparo da amostra (s)',goldRate:'M.O. por estágio',
  chargeGold:'Descontar moedas ao registrar a amostra',
  speak:'Pode falar',magicShare:'Dano recebido de armas mágicas (%)',shock:'Graus adicionais de dano elétrico',
  whip:'Criar chicote de água na aba Combate',whipColumn:'Coluna do chicote',whipRange:'Limitar alcance do chicote',distanceWhip:'Alcance do chicote (m)',
  hit100:'Dano a 100%',hit75:'Dano a 75%',hit50:'Dano a 50%',hit25:'Dano a 25%',
  fifth:'Retorno · até 1/5 perdido (EF, referência)',quarter:'Retorno · 1/4 perdido (EF, referência)',
  third:'Retorno · 1/3 perdido (EF, referência)',half:'Retorno · metade perdida (EF, referência)',
  degreeName:'Habilidade com dificuldade reduzida',degrees:'Graus de redução',skillName:'Habilidade com bônus',columns:'Bônus em colunas',
  massHint:'Massa de referência (kg, 0 para omitir)',panic:'Perda de EH',ordinary:'Ignorar dano de ataques físicos comuns',
  mist:'Corpo inteiro imaterial',material:'Ouro para o ritual (referência)',
  domeRadius:'Raio do domo (m)',keysMax:'Número de chaves',keyTime:'Rito de chave ou palavra-chave (s)',entryTime:'Tempo de entrada (s)',ratio:'Minutos internos por minuto externo',
  venom:'Veneno',rank:'Tipo máximo de veneno',disease:'Doença',wound:'Ferimentos na EF',curse:'Maldição',spirit:'Espírito',
  allowRM:'Consultar o receptor sobre a RM',stageBonus:'Somar o Estágio à RM',extraRM:'Ajuste adicional de RM',
  weigh:'Limitar massa',rollAura:'Oferecer RM para alvos com Aura',rounds:'Duração (rodadas)',attraction:'Raio de atração (m)',
  mass:'Massa por alvo com portador (kg)',move:'Mover · massa total (kg)',drag:'Arrastar · massa total (kg)',
  topple:'Tombar · massa total (kg)',rate:'Mover ou arrastar (m por rodada)',
  loss:'Penalidade de ataque submerso (colunas, 0 desliga)',noAgility:'Descontar Agilidade da defesa submersa',
  sensesWater:'Usar os sentidos normalmente',normalEH:'Usar EH normalmente',
  waterRadius:'Raio em km (referência, 0 livre)',waves:'Altura da onda em metros (referência, 0 livre)',
  lifespan:'Duração do plano',planeUnit:'Unidade da duração',dimensions:'Dimensões (referência)',
  area:'Área do espelho em cm² (referência)',toll:'Materiais por pérola',metal:'Moeda',
  recital:'Recitação para abrir (rodadas)',stay:'Permanência por viajante (s, 0 para livre)',
  openingCost:'Cobrar o nível em Karma na abertura',mirrorReach:'Distância do espelho (m, referência)',
  departure:'Preparativos por nível ao beber (M.O., referência)',points:'Máximo de pontos de dano ou cura',
  windowRounds:'Prazo para desfazer dano e efeito (rodadas, 0 para livre)',limitHealing:'Aplicar o prazo também à cura',
  resist:'Oferecer RM ao desfazer um efeito',
  defense:'Defesa da imagem',eh:'EH da imagem',test:'Rolar RM ao sofrer dano na EF da imagem',force:'Força de ataque da RM',
  sleep:'Inconsciência após falha (s)',
  label:'Nome da dose',quantity:'Máximo de doses',price:'Custo por nível (M.O.)',batch:'Cobrar por lote',
  seconds:'Duração após beber (s)',trance:'Corpo em transe',travel:'Deslocamento (m por rodada, referência)',
  limit:'Distância do corpo (m, 0 para livre)',multiple:'Multiplicar a EF máxima por quanto ao somar à EH da imagem',
  wake:'Atordoamento ao despertar (rodadas, 0 desliga)',through:'Atravessa paredes',vertical:'Movimento vertical livre',
  altitude:'Altura sobre o solo (m)',start:'Distância inicial do ponto (m)',senses:'Sentidos projetados',
  perKnown:'Alcance por nível conhecido (m, 0 para livre)',capacity:'Hologramas guardados (0 para livre)',
  replaceOld:'Substituir o holograma mais antigo ao atingir o limite',cooldown:'Recarga após sucesso (0 desliga)',
  cooldownUnit:'Unidade da recarga',clip:'Duração da cena projetada (s)',audio:'Cena com som',
  past:'Passado',present:'Presente',future:'Futuro',playerTime:'Jogador escolhe a época',
  speed:'Ajuste da velocidade base (%)',physical:'Ajuste das atividades físicas',initiative:'Ajuste da iniciativa',
  combat:'Ajuste de combate (colunas)',action:'Ações por intervalo (negativo para perder)',interval:'Intervalo entre avisos (rodadas)',
  targets:'Máximo de alvos',replace:'Substituir o mesmo nível lançado anteriormente',prepare:'Evocação (s)',permanent:'Sem prazo de término',duration:'Duração',unit:'Unidade',
  radius:'Raio de proteção (m)',height:'Altura até o teto (m, referência)',gold:'Materiais em ouro (referência)',
  blockSummon:'Impedir convocações na área',blockTransit:'Impedir transporte dimensional na área',
  silver:'Materiais em prata (referência)',away:'Tempo máximo fora do local (s, 0 para livre)',
  distance:'Afastamento máximo (m, 0 para livre)',rm:'Oferecer Resistência à Magia ou aceitação ao alvo',
  limited:'Limitar alcance',reach:'Alcance (m)',uses:'Usos antes de encerrar',
  sameRound:'Considerar apenas acontecimentos desta rodada',energy:'Transferir alterações de EF e EH',
  effect:'Transferir efeito simples',story:'Permitir registro narrativo pelo mestre',note:'Orientação à mesa'
};
const units={seconds:'Segundos',rounds:'Rodadas',minutes:'Minutos',hours:'Horas',days:'Dias'};
const animalGroups={M:'manobra',S:'subterfugio',G:'geral',C:'conhecimento',I:'influencia',P:'profissional'};
const destinations={none:'Sem ajuste',def:'Defesa',armor:'Absorção',rm:'RM',rf:'RF',...Object.fromEntries(Object.entries(animalGroups).map(([k,g])=>[g,labels['animal'+k]]))};
const centerTests={none:'Não usar',easy:'Fácil',medium:'Médio',hard:'Difícil',very:'Muito difícil',impossible:'Impossível'};
const bondUnits={...units,months:'Meses',years:'Anos'};
const bondSeconds=(n,u)=>u==='months'?Math.floor(n/12)*361*86400+(n%12?calendarMonthsSeconds(n%12):0):n*({rounds:15,minutes:60,hours:3600,days:86400,seconds:1,years:361*86400})[u];
const toxicDifficulties=Object.fromEntries(['Rotineiro','Fácil','Médio','Difícil','Muito Difícil','Absurdo','Impossível'].map(v=>[v,v]));
const moraleOptions={0:'Sem teste',2:'Fácil',3:'Médio',4:'Difícil',5:'Muito Difícil',6:'Absurdo'};
const snareKey=name=>name.normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const gradeNames={verde:'Verde',branco:'Branco',amarelo:'Amarelo',laranja:'Laranja',vermelho:'Vermelho',azul:'Azul',roxo:'Azul escuro',cinza:'Cinza'};
const hideGrades={none:'Deixar para a mesa',L:'Leve',M:'Média',P:'Pesada'};
const poisonRanks={1:'I',2:'II',3:'III',4:'IV',5:'V'};
const illnessSet=value=>value.trim()==='*'?true:value.trim()==='0'?[]:value.split(',').map(t=>Number(t.trim()));
const hexModes={no:'Não',timed:'Temporárias',all:'Incluindo permanentes'};
const choices={necroSight:{normal:'Normal',low:'Visão Noturna 2',dark:'Visão Noturna 4'},sipScale1:units,sipScale2:units,sipScale3:units,sipScale4:units,sipScale5:units,flyUnit:units,sprintUnit:units,enduranceUnit:units,jumpUnit:units,demonTier0:{"0":"Fora da reserva","1":"Nível 1","2":"Nível 2","4":"Nível 4","6":"Nível 6","8":"Nível 8","10":"Nível 10"},
  demonTier1:{"0":"Fora da reserva","1":"Nível 1","2":"Nível 2","4":"Nível 4","6":"Nível 6","8":"Nível 8","10":"Nível 10"},
  demonTier2:{"0":"Fora da reserva","1":"Nível 1","2":"Nível 2","4":"Nível 4","6":"Nível 6","8":"Nível 8","10":"Nível 10"},
  demonTier3:{"0":"Fora da reserva","1":"Nível 1","2":"Nível 2","4":"Nível 4","6":"Nível 6","8":"Nível 8","10":"Nível 10"},
  demonTier4:{"0":"Fora da reserva","1":"Nível 1","2":"Nível 2","3":"Nível 3","5":"Nível 5","8":"Nível 8","10":"Nível 10"},
  demonTier5:{"0":"Fora da reserva","1":"Nível 1","2":"Nível 2","3":"Nível 3","5":"Nível 5","7":"Nível 7","9":"Nível 9"},
  demonTier6:{"0":"Fora da reserva","1":"Nível 1","2":"Nível 2","4":"Nível 4","6":"Nível 6","8":"Nível 8","10":"Nível 10"},
  demonTier7:{"0":"Fora da reserva","1":"Nível 1","2":"Nível 2","3":"Nível 3","5":"Nível 5","7":"Nível 7","9":"Nível 9"},
  demonTier8:{"0":"Fora da reserva","1":"Nível 1","3":"Nível 3","6":"Nível 6","8":"Nível 8","10":"Nível 10"},
  demonTier9:{"0":"Fora da reserva","1":"Nível 1","2":"Nível 2","4":"Nível 4","6":"Nível 6","8":"Nível 8","10":"Nível 10"},mirrorUnit:units,riteUnit:bondUnits,pactUnit:bondUnits,natureVenom:{0:'Não',...poisonRanks},natureClearVenom:{0:'Não',...poisonRanks},natureHex:hexModes,natureClearHex:hexModes,lureSave:{each:'Uma RM por alvo',group:'Uma RM por grupo',none:'Sem teste'},gearColumn:{force:'Força de ataque da magia',effect:'Nível do efeito',total:'Total da magia'},sutraUnit:units,spiritUnit:units,freeUnit:units,courierUnit:units,truthStop:{count:'Número de respostas',time:'Fim do prazo',talk:'Fim da conversa'}, beastLevel:{stage:'Estágio do evocador',tier:'Nível do efeito',source:'Nível do doador',custom:'Valor fixo'},nilUnit:units,burstUnit:units,oathUnit:units,bloodUnit:units,wardRank:poisonRanks,poisonRank:poisonRanks,primeTest:{off:'Manter a falha',auto:'Dispensar o teste',branco:'Rotineiro',amarelo:'Fácil',laranja:'Médio',vermelho:'Difícil',azul:'Muito difícil',roxo:'Absurdo',cinza:'Impossível'},primeColor:gradeNames,zooSize:{none:'A critério da mesa',small:'Pequeno',medium:'Até médio',large:'Até grande'},mailType:hideGrades,mailSkin:hideGrades,mailFilter:{physicalArmor:'Armadura física (exceto críticos)',armor:'Armadura inclusive críticos',all:'Qualquer dano',elements:'Elementos',fire:'Fogo',cold:'Gelo / frio'},rollFloor:gradeNames,rollGray:{no:'Não elevar até Cinza',...gradeNames},featSkill:{manual:'A mesa resolve o teste',amarelo:'Fácil',laranja:'Média',vermelho:'Difícil',azul:'Muito difícil',roxo:'Absurda'},windMode:{weight:'Pelo peso da ficha',throw:'Arremessar os selecionados',fall:'Derrubar os selecionados'},pounceFear:moraleOptions,pounceGroup:moraleOptions,masteryClass:{light:'Leve',medium:'Leve ou médio',all:'Leve, médio ou pesado'},frostMarked:{normal:'Igual aos demais',double:'Dobrar',bonus:'Transformar em bônus',ignore:'Ignorar'},toxicRank:{I:'I',II:'II',III:'III',IV:'IV',V:'V'},toxicDetect:toxicDifficulties,toxicIdentify:toxicDifficulties,slipRank:{facil:'Fácil',medio:'Médio',dificil:'Difícil'},homeScale:units,huntDetail:{none:'Sem distância',coarse:'Longe, perto ou muito perto',fifty:'Intervalos de 50 m',km:'Quilômetros',meters:'Metros'},taskMode:{none:'Sem resistência',rm:'Rolar RM',choose:'Escolher ao evocar'},groveVolume:{soft:'Sussurro baixo',whisper:'Sussurro moderado',voice:'Voz normal'},groveAction:{hide:'Camuflagem',merge:'União com a árvore',jump:'Transporte'},restDepth:{drowsy:'Sonolência',light:'Sono leve',heavy:'Sono pesado'},townScale:{village:'Vila',small:'Cidade pequena',medium:'Cidade média',large:'Cidade grande',capital:'Capital'},bondScale:bondUnits,packScale:bondUnits,groundUnit:{seconds:'Segundos',rounds:'Rodadas',minutes:'Minutos',hours:'Horas',days:'Dias'},centerCount:centerTests,centerLocate:centerTests,centerWake:centerTests,centerObjects:centerTests,poleMode:{valour:'Totem da Bravura',alarm:'Totem do Alerta',dread:'Totem Assustador',health:'Totem da Saúde',defense:'Totem da Defesa'},trackDirection:{none:'Não revelar',coarse:'Aproximada',exact:'Exata'},trackDistance:{none:'Apenas dentro ou fora do alcance',arcane:'Faixas de proximidade',km:'Quilômetros',fifty:'Intervalos de 50 m',meters:'Metros'},paintArmor:{same:'Manter categoria',L:'Leve',M:'Média',P:'Pesada'},paintGuard:{none:'Sem bloqueio',fear:'Medo e similares',mind:'Efeitos mentais nocivos'},negPool:{ask:'Escolher EH ou Karma ao receber o golpe',eh:'EH',karma:'Karma'},markMind:{none:'Sem bloqueio',spells:'Magias',all:'Qualquer origem reconhecida'},nullUnit:units,mantleMode:{known:'Trevas reconhecidas ou declaradas na evocação',declare:'Somente quando a mesa marcar como trevas',all:'Todas as magias de ataque'},cycleUnit:units,guardKind:{L:'L',M:'M',P:'P'},coin:{'M.P.':'Prata','M.O.':'Ouro','M.C.':'Cobre'},armorClass:{same:'Manter categoria',L:'L',M:'M',P:'P'},wolfRage:{0:'Sem teste',1:'Branco · Rotineiro',2:'Amarelo · Fácil',3:'Laranja · Médio',4:'Vermelho · Difícil'},onColumn:destinations,onDamage:destinations,unit:units,cooldownUnit:units,planeUnit:{seconds:'Segundos',days:'Dias',months:'Meses de Tagmar'},metal:{mp:'Prata',mo:'Ouro'}};
const youthAdjust=['domeForce','domePenalty','poleColumn','poleInit','poleForce','poleDefense','poleFloor','paintDefense','paintCap','markBonus','markRM','mantleColumn','youthFirst','youthStrength','youthBody','youthSight','youthSense','youthHit','youthDamage','youthRM','withdrawTests','withdrawResist'];
const minimum=k=>['relicStr','relicBody','relicAgi'].includes(k)?-100:k==='retryColumn'?-100:['battleWake','battleFall','martColumn'].includes(k)?-100:['hydraMiss','hydraPass'].includes(k)?-100:['zooColumn','zooDamage','zooRF'].includes(k)?-100:['snareA','snareB','snareTrap'].includes(k)?-100:k==='rollStep'?-7:k==='windHold'?-100:k==='strikeGrade'?-6:['pounceMod','masteryLevel','strikeColumn'].includes(k)?-100:['lowTemp','highTemp'].includes(k)?-273:['rockValue','rockRM'].includes(k)?-100:['packCaster','packAllies'].includes(k)?-100:k==='groundArea'?0.000001:['fieldMin','fieldMax'].includes(k)?-15:youthAdjust.includes(k)?-100:['growGrade','shrinkGrade'].includes(k)?-12:['growFOR','shrinkAGI','shapePenalty','abdominal','guardScore','armorBonus','stunValue','flashPenalty'].includes(k)?-100:/^(claw|bite)[LMP]$/.test(k)||['wolfSpeed','animalColumn','animalDefense'].includes(k)?-100:k==='extraRM'?-100:k==='speed'?-100:['physical','initiative','combat','action'].includes(k)?-100:positive.includes(k)?decimal.includes(k)?0.01:1:0;
const maximum=k=>k==='truthFA'?100:k==='truthCount'?1000:['holdCap','holdUses','beastValue'].includes(k)?100:['nilUses','nilCount','nilColumn'].includes(k)?100:k==='nilRounds'?1000:k==='nilLife'?100000:['relicStr','relicBody','relicAgi','relicUses','gemFA'].includes(k)?100:['relicRounds','burstPercent','relicEF','relicEH','relicSize'].includes(k)?1000:['learnSlots','learnMax','learnFA','learnUses','learnPrice'].includes(k)?100:k==='learnRounds'?1000:['copyUses','copyTier','combatDaily','socialDaily','explorationDaily'].includes(k)?100:['copyMinutes','analogRest','combatMinutes','socialMinutes','explorationMinutes'].includes(k)?525600:k==='retryCount'?10:k==='retryStep'?6:['ascGain','ascUses','retryColumn'].includes(k)?100:['battleWake','battleFall'].includes(k)?-1:k.startsWith('mart')&&k!=='martArea'||['returnPool','returnLoss','returnMin','battleAttack','battleHit'].includes(k)?100:k==='oathRounds'?1000:k==='oathForce'?100:k==='bloodCount'||k==='bloodRank'?100:k==='gloryGrade'?7:k.startsWith('glory')?100:k==='coverCut'?100:k==='bodySteps'?7:['shellStart','shellPercent','shellDefault','wardBonus','hydraHeads','hydraPlus','hydraRise','hydraLimit','hydraMiss','hydraPass'].includes(k)?100:['hydraDizzy','hydraPeriod'].includes(k)?31536000:k==='inkRest'?100:k==='inkDelay'?31536000:['podRank','podHeight','podForce','podBody','podEF','podHit'].includes(k)?100:['zooColumn','zooDamage','zooRF'].includes(k)?100:['giftCut','mailCount'].includes(k)?100:['giftVB','giftLeap'].includes(k)?100:['snareA','snareB','snareTrap'].includes(k)?100:k==='rollStep'?7:k==='rollLimit'?100:k==='featVB'?100:k==='featMin'?300:k==='featTier'?100:k==='featTimes'?10:['featPenalty','briefCha'].includes(k)?100:k==='windHit'?300:k==='windHold'?100:['bowLoss','bowPenalty','bowBleed'].includes(k)?100:k==='bowMinimum'?300:k==='bowFactor'?10:k==='strikeGrade'?6:['pounceTime','pounceRepeat','pouncePlain','pounceMod','masteryLevel','strikeColumn'].includes(k)?100:k==='pounceHit'?300:['boostCount','boostCombat','boostSkills','boostDefense','boostEF','boostMagic','boostBase','frostFire','frostRanged','frostEH','frostCold','frostPoints','frostWater','stormPenalty','slipDef','slipSpeed'].includes(k)?100:k==='stoneLoss'?100:k==='wallAngle'?360:k==='dryLoss'?100:['rockValue','rockRM'].includes(k)?100:k==='groveForce'?1000:['hawkMultiply','hawkPenalty'].includes(k)?10:k==='hawkEH'?1000:['packMax','packCaster','packAllies','packLoss','soulDaily','hawkResistance','hawkAttack','hawkDamage','hawkMind','hawkShock','hawkSkill'].includes(k)?100:k==='bondDegree'?5:['bondMax','bondBreak','bondResist','bondDivide'].includes(k)?100:k==='mutualMax'?100:['seedFriends','crystalLoss','seedRest'].includes(k)?100:k==='riverCount'?12:['bloodPrice','bloodBoost','bloodCount'].includes(k)?100:k==='bloodForce'?1000:['refugeBuild','refugeHide'].includes(k)?7:k==='companionMax'?100:k==='shelterForce'?1000:k==='groundDie'?20:['terrainSurvive','terrainTrack','terrainSneak'].includes(k)?6:['groundCap','groundFatal','terrainFA','groundFA'].includes(k)?1000:['centerDiscount','centerAura'].includes(k)?100:['fieldMin','fieldMax'].includes(k)?-1:k==='fieldMedicine'?6:['fieldLight','fieldHeavy','fieldKarma','fieldAttack'].includes(k)?100:k==='divinePenalty'?100:['domeBonus','domeDivisor','domeGift','domeLoss'].includes(k)?100:['landSpeed','landCost','landForce'].includes(k)?100:['landStart','landMax','landStep'].includes(k)?1000000:k==='poleRolls'?10:['poleDelay','poleDivisor','poleRound','poleCap','polePenalty','poleEH'].includes(k)?100:k==='paintGrades'?12:['paintEF','paintCost','paintFloor'].includes(k)?10000:k==='negReduce'?10000:k==='markReduce'?10000:k==='nullLevel'?100:k==='modPicks'?6:['modUses','modSlots','modKnown','modAttackAdd','modDirect','modIndirect','modDiscount'].includes(k)?100:youthAdjust.includes(k)||['youthFA','addictionCount'].includes(k)?100:k==='cycleDays'?365:['shrinkPct','shrinkEF'].includes(k)?90:['growGrade','shrinkGrade'].includes(k)?12:['growEF','growPct'].includes(k)?300:['growFOR','shrinkAGI','transition','shapePenalty','abdominal','guardScore','guardRate','socialShift','armorBonus','remaining','floorVB'].includes(k)?100:['copySkills','copyTechniques','copyGroups','initialLoss','perRound'].includes(k)?100:['donors','capabilities','stageLoss'].includes(k)?100:['joinEH','joinEF','joinKarma','thresholdEH','resistShare','stressFA','stressGain','phobiaCount','stunValue','flashPenalty'].includes(k)?100:k==='animalDegrees'?7:/^(wolf|claw|bite|mend|silverHit|animal|^min[MSGCIP]$)/.test(k)?100:k==='shock'?5:['magicShare','whipColumn'].includes(k)?100:['columns','degrees'].includes(k)?100:k==='extraRM'?100:k==='rank'?5:['uses','targets','combat','physical','initiative','action'].includes(k)?100:k==='speed'?1000:31536000;
const positive=['bruteTerm','bruteDist','bruteWait','boltPower','boltLevel','metalTime','metalRate','stormPower','stormRadius','duneWait','duneTerm','necroPlate','necroCap','sipKarma','sipTick','sipEH','sipAge1','sipAge2','sipAge3','sipAge4','sipAge5','flySpan','sprintSpan','enduranceSpan','jumpSpan','shadowWalk','shadowMeters','demonRadius','regenWait','regenTick','rockRank','fireballRank','rockPower','fireballPower','rockSize','fireballSize','mirrorRank','mirrorCap','mirrorUses','mirrorPower','mirrorSteps','mirrorSpan','riteSpan','pactLevel','pactSpan','pactCycle','sacPercent','sacKarma','sacEF','dustRank','repeatEvery','repeatLimit','songCount','totemUses','lureRadius','lurePoint','lureDistance','lureCap','lureSlots','gearMeters','sutraTime','spiritStay','spiritFree','truthCount','courierKm','courierVB','courierEF','courierAudio','courierSpan','holdUses','beastValue','sleightSide','nilUses','nilRounds','nilCount','nilSpan','burstTime','relicRounds','relicUses','learnSlots','learnRounds','learnUses','copyUses','copyMinutes','combatMinutes','socialMinutes','explorationMinutes','ascGain','ascMinutes','retryCount','battleEF','returnPeriod','returnPool','martArea','oathPeople','oathSize','oathSpan','oathRounds','bloodCount','bloodSpan','gloryDefStep','gloryColStep','gloryDmgStep','coverMany','coverPool','bodyKeep','boneHeight','shellDefault','hydraBase','hydraAfter','hydraPeriod','hydraDizzy','giftVB','giftNear','giftFar','giftSense','giftLeap','giftBreath','rollLimit','featTime','featMin','featTimes','featTier','featLegDays','featTurns','featArmDays','windLength','windWidth','windLong','windShort','bowTerm','bowTime','bowFactor','pounceTime','masteryDamage','boostCount','slipSide','slipTime','bulk','poolDepth','wallWidth','treeDelay','treeWidth','homeTerm','wonderWidth','localRadius','packTerm','bondTerm','hawkPenalty','hawkMultiply','bondMax','bondDivide','mutualMax','convertPoints','seedStock','crystalCap','crystalPeriod','crystalReach','riverCount','pawnWeight','bloodCount','bloodBoost','ecosystem','companionMax','shelterMax','auraSize','groundPanic','groundDie','groundArea','fieldPeriod','fieldDelay','domeDivisor','landStep','landMax','landStart','landForce','poleRolls','poleDivisor','poleDelay','nullLevel','nullDuration','modUses','modPicks','modSlots','modKnown','modBriefMax','modLongMax','cycleDays','addictionCount','youthFA','shapePain','abdominalTime','heroic','remaining','floorEF','measureMax','centimeters','donors','capabilities','stressFA','flashTime','exhaustTime','reliefTime','periodEF','periodEH','wolfRepeat','efficiency','keysMax','ratio','domeRadius','rank','move','drag','topple','rate','mass','attraction','rounds','lifespan','points','eh','force','sleep','quantity','seconds','clip','targets','interval','radius','height','duration','uses'];
const decimal=['lureRadius','lurePoint','lureDistance','fadeWeight','gearMeters','courierHeight','courierKm','martArea','giftNear','giftFar','giftSense','giftLeap','featPush','bulk','liftKg','woodBulk','metalBulk','rockBulk','poolDepth','wallWidth','treeWidth','fieldGold','rockLength','huntGlow','huntNear','homeRadius','homeGold','pawnWeight','pawnSilver','pawnGold','ecosystem','shelterSense','auraMO','groundArea','poleTouch','trackRange','trackNear','trackFar','nullGap','nullSpread','nullCost','modGold','efficiency','distanceWhip','ratio','domeRadius','move','drag','topple','rate','mass','attraction','mirrorReach','area','altitude','start','travel','limit','perKnown','radius','height','distance','reach'];
const boostOptions=s=>[['modTime','Prolongar'],['modAttack','Aperfeiçoar'],['modPower','Potencializar'],['modRange','Estender']].filter(([k])=>s[k]).map(([,label])=>label);
const sphereOptions=s=>[s.modTurns,s.modNumber,s.modDamage,s.modDirect||s.modIndirect,s.modPercent,s.modDiscount].filter(Boolean).length;
function dimensionDefaults(kind,base,item,saved){
  if(kind==='dissolveFx')return Object.fromEntries([1,2,4,6,8,10].map((n,i)=>[n,{
    prepare:15,limited:true,reach:n*5,dustRank:Math.max(1,i),dustTest:true,dustForce:0,
    dustStone:[10,50,100,200,300,400][i],dustWood:[0,0,10,50,100,200][i],dustFlesh:[0,0,0,0,20,60][i],
    dustArt:n>=6,dustLoose:true,note:'A mesa decide a matéria, a visibilidade e o volume total. A desintegração é narrada sem apagar fichas ou tokens.'}]));
  if(kind==='lifePrice')return Object.fromEntries([1,2,4,6,8,10].map((n,i)=>[n,{
    prepare:0,duration:1,unit:'hours',limited:true,reach:5,sacPercent:10*n,sacKarma:[2,4,8,12,18,24][i],
    sacDonate:n>=4,sacHeal:n>=4,sacEF:[4,8,16,24,36,48][i],sacOver:true,sacDebt:true,
    sacComa:true,sacLimit:15,sacGone:false,note:'Use a EF básica com Físico e Força, sem armadura. A mesa decide quem recebe a doação e o destino do corpo.'}]));
  if(kind==='pactFx')return Object.fromEntries([1,2,4,6,8,10].map((n,i)=>[n,{
    prepare:n*3600,pactGold:n*10,pactEF:[0,1,1,1,2,3][i],pactEH:[0,0,0,2,1,0][i],pactRF:+[4,10].includes(n),pactRM:+(n>=8),
    ...(n!==10?{pactSlots:3,pactTimed:n!==2,pactSpan:[7,1,6,1,1][i],pactUnit:['days','days','months','years','years'][i]}:{}),
    ...([1,10].includes(n)?{pactCycle:86400,pactCount:n===1?7:0}:{}),
    ...([4,10].includes(n)?{pactSkill:1}:{}),...([6,10].includes(n)?{pactStep:1}:{}),
    ...([8,10].includes(n)?{pactLevel:5}:{}),
    note:['Sorte. A mesa interpreta a oferenda de sete litros de sangue.','Favor. Encerre quando cumprir o pedido.',
      'Vaidade. Para aplicar o bônus, peça sorte financeira.','Conhecimento. Teste uma tarefa relacionada pela magia.',
      'Poder. Informe o UUID de uma magia como pedido.','Almas. O benefício é permanente e não ocupa vaga. A mesa decide o retorno à vida.'][i]}]));
  if(kind==='vesselFx')return Object.fromEntries([1,3,5,7,9].map((n,i)=>[n,{
    prepare:1200,duration:2,unit:'days',vesselDamage:[4,4,8,8,12][i],vesselColumn:[1,3,3,5,5][i],
    vesselAll:false,vesselFee:3,vesselPay:false,note:'Quatro elementais '+['menores','fracos','médios','médios','fortes'][i]+', cinco minutos com cada. A mesa escolhe o objeto.'}]));
  if(kind==='ritesFx')return Object.fromEntries([1,3,5,7,9].map((n,i)=>[n,{
    prepare:15,limited:true,reach:1,riteSpan:[1,7,14,21,1][i],riteUnit:n===9?'months':'days',
    riteStats:[1,2,3,1,2][i],riteAdd:n>=7?2:1,riteSlots:i+2,riteStage:true,riteCap:0,
    note:'A mesa decide a elegibilidade do alvo e as capacidades. Um novo ritual substitui o anterior.'}]));
  if(kind==='vitalKit')return Object.fromEntries([1,3,5,7,9].map((n,i)=>[n,{
    prepare:3600,duration:361,unit:'days',limited:true,reach:1,vitalArm:true,vitalColumn:i+1,vitalDamage:0,
    vitalMail:true,vitalHelm:n===1,vitalShield:n<=3,vitalDef:i,vitalAbs:n+1,vitalGold:n,vitalPay:false,
    vitalEF:5,vitalTake:false,vitalAway:7,vitalManual:true,
    note:'A mesa avalia a fabricação, a cota por aura e o reparo ao reforjar. Reaplicar no mesmo item substitui o encanto anterior.'}]));
  if(kind==='mirrorAura')return {1:{prepare:0,duration:12,unit:'hours',mirrorRank:9,mirrorCap:10,mirrorUses:2,
    mirrorMood:true,mirrorEF:true,mirrorEH:true,mirrorPercent:100,mirrorRM:true,mirrorForce:0,mirrorPower:9,
    mirrorSteps:4,mirrorSpan:1,mirrorUnit:'hours',note:'Ative a reflexão pela ficha. A Insanidade acompanha os ataques mesmo quando acabam as reflexões.'}};
  if(kind==='rootRegen')return {1:{prepare:0,permanent:true,duration:1,unit:'minutes',regenTick:15,regenEF:1,regenEH:3,
    note:'Recupera até o máximo da ficha. Remova o efeito para interromper.'}};
  if(kind==='mudRegen')return {1:{prepare:0,regenAuto:true,regenMax:0,note:'A recuperação da lama é imediata. Informe a perda de EF somente para um ferimento resolvido pela mesa.'}};
  if(kind==='lavaRegen')return {1:{prepare:0,regenAuto:true,regenMax:0,regenWait:15,
    rockRank:6,rockPower:32,rockSize:4,rockQuota:1,rockAlly:false,rockOwn:true,rockLimit:true,rockRange:50,
    fireballRank:5,fireballPower:28,fireballSize:6,fireballQuota:5,fireballAlly:false,fireballOwn:true,fireballLimit:true,fireballRange:50,
    note:'A mesa define o local de impacto e as proteções. Registre uma perda de EF manual apenas se ela ainda não foi agendada.'}};
  if(kind==='demonIV'||kind==='demonV')return {1:{demonBudget:kind==='demonIV'?10:15,
    demonTier0:'10',demonTier1:'10',demonTier2:'6',demonTier3:'10',demonTier4:'10',demonTier5:kind==='demonIV'?'0':'7',demonTier6:kind==='demonIV'?'0':'8',demonTier7:kind==='demonIV'?'0':'9',demonTier8:kind==='demonIV'?'0':'10',demonTier9:kind==='demonIV'?'0':'10',
    demonRadius:30,demonAlly:false,note:'Adicione as magias que quiser usar à ficha. A reserva compartilha os usos entre elas.'}};
  if(kind==='scarletBook')return {1:{prepare:0,
    head1:'Piromanipulação@8',head2:'Meteoros@4',head3:'Bola de Fogo@5',head4:'Raio Elétrico@6',
    head5:'Escuridão@8, Visão Noturna@4',head6:'Amizade@2, Covardia@2',head7:'Transporte Dimensional@10, Energia Infernal@5',
    note:'Separe as magias com vírgulas e use nome@nível. Deixe vazias as cabeças sem magia.'}};
  if(['sidheBook','purpleBook','imperialBook'].includes(kind)){
    const species={sidheBook:'sidhe',purpleBook:'purple',imperialBook:'imperial-fire'}[kind];
    const fallback={sidhe:{10:10,15:5,20:3,25:2},purple:{8:5},'imperial-fire':{10:10,15:5,20:5,25:1,30:1}};
    let quota={counts:fallback[species]};
    if(item.actor?.type==='NPC')try{quota=repertoireQuota(item.actor,species)}catch{}
    const bookQuota=Object.entries(quota.counts).map(([l,n])=>'Nível '+l+' · '+n).join(', ')+(quota.extras?', extras · '+quota.extras:'');
    return {1:{prepare:0,bookQuota,bookList:'',...(kind==='sidheBook'?{bookForm:true,bookSize:true}:{}),
      note:'As vagas são uma sugestão. A mesa escolhe as magias. É possível informar uma nova lista ao preparar.'}};
  }
  if(kind==='minoRegen')return {1:{prepare:0,permanent:true,duration:1,unit:'hours',regenTick:3600,regenEF:1,regenEH:4,restEF:2,restEH:8,
    note:'A mesa avalia a surpresa em terreno conhecido. Trocar o modo reinicia a contagem.'}};
  if(kind==='horseMove')return {1:{prepare:0,horseFear:true,flyVB:50,flySpan:4,flyUnit:'rounds',horseCooldown:3600,
    sprintVB:0,sprintSpan:10,sprintUnit:'rounds',enduranceVB:0,enduranceSpan:8,enduranceUnit:'hours',jumpVB:0,jumpHeight:2,jumpSpan:1,jumpUnit:'rounds',
    note:'VB zero mantém a velocidade da ficha. A mesa define a trajetória e as condições da corrida.'}};
  if(kind==='dragonHeat')return {1:{fireImmune:true,heatImmune:true,divineImmune:false,note:'Proteção passiva enquanto o poder estiver na ficha.'}};
  if(kind==='shadowMoves')return {1:{prepare:0,shadowDark:5,shadowDim:2,shadowNight:20,shadowSkills:'Escutar, Observar, Usar os Sentidos, Procurar, Rastrear, Seguir Trilhas',
    shadowWalk:7,shadowMeters:100,note:'A mesa avalia a iluminação, as sombras nos dois pontos e a carga transportada.'}};
  if(['demonDrain','astralDrain'].includes(kind)){
    const demon=kind==='demonDrain';
    return {1:{prepare:0,limited:true,reach:1.5,sipRoll:true,sipFA:demon?7:17,sipTick:15,fireImmune:true,heatImmune:true,
      ...(demon?{sipEH:5,sipRest:true,note:'RM por rodada. A mesa decide o contato e a Percepção Muito Difícil. Encerre o vínculo no chat.'}:
        {sipKarma:10,sipConvert:true,sipSpell:true,sipExtra:true,sipLock:true,sipPenalty:7,sipLight:true,sipUses:2,
          sipAge1:10,sipScale1:'rounds',sipAge2:30,sipScale2:'minutes',sipAge3:1,sipScale3:'hours',sipAge4:2,sipScale4:'hours',sipAge5:3,sipScale5:'hours',
          note:'RF inicial. A mesa decide a mordida, Escapar, soltura, digestão e Moral para Covardia 10.'})}};
  }
  if(kind==='duneLeap')return {1:{prepare:0,limited:true,reach:10,duneOnce:true,duneAttack:'Mordida',dunePercent:100,duneRoll:true,duneForce:2,
    duneWait:1,duneTest:true,duneRank:3,duneTerm:3,duneMove:true,duneSpells:true,duneArms:true,duneFree:true,duneDead:true,
    note:'A mesa julga as duas rodadas em linha reta e o trajeto sob a areia. Um golpe na EF também conta como impacto.'}};
  if(kind==='necroArmor')return {1:{prepare:0,necroPlate:1,necroCap:6,necroQuota:2,duration:225,unit:'seconds',necroSight:'low',necroTouch:0,necroFA:10,
    limited:true,reach:1,note:'Com dano zero, use o Toque Gélido pela aba Combate. A mesa escolhe os demais poderes.'}};
  if(kind==='futureEgg')return {1:{prepare:0,eggMagic:true,eggItems:true,eggDefault:'',eggYear:true,eggProphecy:true,
    eggText:'A visão pode causar distúrbios gradativos.',permanent:true,eggSpan:'Evolução a critério da mesa',duration:1,unit:'hours',
    note:'A mesa escolhe os milagres e interpreta o futuro. O ovo fica registrado no chat.'}};
  if(kind==='stormMagnet')return {1:{prepare:0,boltWard:true,boltPower:40,boltLevel:10,boltFA:12,limited:true,reach:2,
    metalLimit:true,metalMove:200,metalDrag:400,metalTopple:600,metalReach:true,metalMeters:30,metalRate:5,metalCount:0,metalTest:false,metalFA:9,metalTime:10,
    stormRadius:15,stormPower:30,stormFA:9,stormAlly:false,
    note:'A mesa decide o contato, o material dos alvos e a derrota que provoca a chuva de metal.'}};
  if(kind==='bruteSurge')return {1:{prepare:0,bruteDirect:true,bruteCrit:true,bruteAlive:true,brutePct:Number(item.actor?.getFlag(MODULE_ID,'bruteReduction'))||0,
    bruteHeal:1,bruteConvert:true,bruteCap:310,bruteGrow:true,bruteWait:3600,bruteBlows:0,limited:true,reach:200,bruteAuto:true,bruteJump:true,
    bruteOnce:true,bruteDist:10,bruteTerm:15,stormPenalty:7,quakeLimit:1500,quakePhysical:false,quakeGround:true,quakeEasy:240,quakeMedium:90,
    note:'A mesa julga a queda, o solo e as estruturas atingidas. Para restaurar a redução inicial, deixe a porcentagem vazia.'}};
  if(kind==='cleanNature')return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>{
    const disease=tier=>tier>=10?'*':tier>=3?'1,3,5,7,10':tier>=1?'1,3,7':'0';
    const grade=Math.ceil(n/2),clear=Math.floor(n/2)*2;
    return [n,{prepare:3600,limited:true,reach:1,duration:t.duration,unit:t.unit,natureStop:true,
      natureVenom:String(grade),natureClearVenom:String(clear/2),natureIll:disease(+n),natureClearIll:disease(clear),
      natureHex:n>=10?'all':n>=9?'timed':'no',natureClearHex:n>=10?'all':'no',
      note:['Doenças curáveis não fatais.','Também curáveis fatais.','Também incuráveis não fatais.','Também incuráveis fatais.','Inclui maldições.'][grade-1]+
        ' A mesa classifica casos sem registro. Doenças: 0 desliga e * inclui todas.'}];
  }));
  if(kind==='repeatFx')return Object.fromEntries(Object.keys(base.levels).map(n=>[n,{
    limited:true,reach:2,repeatLoss:1,repeatGrace:1,repeatStep:1,repeatEvery:15,repeatLimit:1500,
    repeatPrice:true,repeatSource:true,repeatDelay:0,repeatWindow:0,copyUses:1,repeatEdited:true,
    note:'A mesa avalia a origem e as condições da magia. Consulte o resíduo e escolha o novo alvo ao usar a cópia.'}]));
  if(kind==='sonnetFx')return {20:{prepare:0,limited:true,reach:50,songCount:4,songTest:true,songForce:0,songLoss:50,songFatal:2,
    songBreak:true,songCost:true,songMiss:1,songCrit:2,songFocus:true,note:'A mesa decide quem ouve. Marque para excluir.'}};
  if(kind==='puppetFx')return Object.fromEntries([1,3,5,7,9].map((n,i)=>[n,{
    prepare:15,duration:10,unit:'minutes',limited:true,reach:10*2**i,puppetMove:true,puppetBlink:n>=5,puppetWait:30,
    puppetDodge:50,puppetStealth:n>=9?1:0,puppetCast:n>=7?1:0,puppetEnd:true,
    note:'Corpo inerte, sentidos na projeção. A mesa verifica a concentração do evocador (fácil por incômodo ou muito difícil por dano na EF) e a origem das magias.'}]));
  if(kind==='lureFx')return Object.fromEntries(Object.entries(base.levels).map(([n,t],i)=>{
    const p=t.variants.pessoas;
    return [n,{prepare:45,duration:30,unit:'days',lureRadius:3,lureTrip:true,lurePoint:p.scenePointRange,
      lureSelected:true,lureCap:p.maxTargets,limited:true,reach:p.range,lureTrap:true,lureSleep:true,
      lureScan:false,lureDistance:[1000,1000,2000,2000,5000,5000][i],lureSlots:p.maxTargets,lureSave:'each',lureForce:0,
      note:'A mesa escolhe quem pode ser atraído e conduz o percurso. '+['Grupo alimentar.','Espécie.','Escolha visual.','Grupo alimentar.','Espécie.','Escolha individual.'][i]}];
  }));
  if(kind==='echoGear')return {1:{echoName:'espectral',echoMagic:true,echoDismiss:true,note:'Selecione o ataque da ficha que servirá de modelo.'}};
  if(kind==='fadeFx')return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>[n,{
    prepare:0,duration:t.duration,unit:t.unit,limited:true,reach:1,fadeWeight:t.variants.object.phaseOut.kg,
    fadeItem:true,fadeScene:true,fadeBeing:true,fadeItemRM:false,fadeSceneRM:true,fadeBeingRM:true,fadeForce:0,
    fadeProtect:true,fadeOutgoing:true,fadeIn:true,fadeAccess:false,fadeGloves:+n<9,fadeOwner:+n>=9,
    note:'A mesa decide a natureza da Aura, a gravidade e o transporte do objeto.'}]));
  if(kind==='natureGear')return Object.fromEntries(Object.keys(base.levels).map((n,i)=>[n,{
    prepare:45,duration:1,unit:'hours',gearOther:i===4,gearWeapon:true,hit100:16+4*i,hit75:12+3*i,hit50:8+2*i,hit25:4+i,
    gearReach:false,gearMeters:1,gearColumn:'force',gearShield:true,gearReserve:[2,5,8,10,13][i],gearDefense:[1,1,1,2,3][i],
    gearHelm:true,helmReserve:[1,3,5,8,10][i],helmDefense:0,gearArmor:true,
    note:i===0?'Madeira e vegetais.':i===1?'Pedra e vegetais.':'A mesa escolhe os materiais naturais.'}]));
  if(kind==='bodySutra')return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>{
    const {points,resistance}=t.sutraTransfer;
    return [n,{prepare:0,duration:1,unit:'hours',sutraInt:points,sutraFis:points,sutraAur:points,sutraFor:points,sutraRM:resistance,sutraRF:resistance,
      sutraRecovery:true,sutraTime:2,sutraUnit:'days',note:'A mesa confere os limites dos atributos e a interação com outros encantos.'}];
  }));
  if(kind==='spiritGem'||kind==='spiritWander'){
    const gem=kind==='spiritGem';
    return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>{
      const r=t.soulRite;
      if(r.mode==='sense')return [n,{prepare:0,note:'A mesa pode indicar outras presenças além das fichas da cena.'}];
      if(r.mode==='summon')return [n,{prepare:0,spiritRM:true,spiritFA:0,spiritStay:1,spiritUnit:'days',spiritFree:361,freeUnit:'days',
        note:'Escolha a ficha do espírito. A mesa decide se há resistência.'}];
      return [n,{prepare:0,limited:true,reach:1,spiritStage:r.maxStage,spiritCost:gem?15*n:r.price,spiritDebit:false,
        spiritOpen:!t.duration,duration:t.duration??1,unit:t.unit??'days',spiritInt:true,spiritAur:true,spiritCar:true,spiritPer:!gem,
        spiritSkills:gem,spiritArts:gem,spiritFights:gem,spiritSpells:gem,spiritEH:gem,spiritKarma:gem,
        note:gem?'A mesa identifica a gema e decide o destino da alma ao término.':'A mesa conduz a personalidade e o serviço do espírito.'}];
    }));
  }
  if(kind==='truthFx')return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>[n,{
    prepare:15,limited:true,reach:1,truthStop:t.uses?'count':t.duration?'time':'talk',truthCount:t.uses??3,duration:t.duration??1,unit:t.unit??'hours',
    truthRM:true,truthFA:0,truthIntent:n==='9',truthBlue:'Azul',truthRed:'Vermelha',truthGreen:'Verde',
    note:n==='1'?'Respostas simples e diferentes.':n==='3'?'Respostas complexas e diferentes.':n==='5'?'Pode repetir respostas.':
      n==='7'?'Todas as perguntas durante o prazo.':'Inclui a intenção de quem responde.'}]));
  if(kind==='courierFx')return Object.fromEntries(Object.keys(base.levels).map((n,i)=>[n,{
    prepare:75,duration:30,unit:'days',courierKm:[5,10,20,30,50,100][i],courierHeight:[2.5,3,8,15,40,40][i],courierVB:[60,90,120,120,150,150][i],
    courierEF:20,courierDefense:'L7',courierAudio:30,courierSpan:1,courierUnit:'days',courierRepeat:true,
    courierCommand:'Libere a Mensagem, esfera!',note:n>=7?'A esfera pode ser usada por outra pessoa que a segure.':'A mesa interpreta a viagem e a entrega.'}]));
  if(kind==='holdSpell')return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>[n,{
    prepare:n*3600,duration:t.duration,unit:t.unit,holdCap:Number(n),holdUses:t.uses,holdSilver:8*n,
    note:'A mesa decide o objeto e quando houve contato. A cada toque, use a cópia da magia na ficha.'}]));
  if(kind==='sleight')return Object.fromEntries(Object.entries(base.levels).map(([n,t],i)=>[n,{
    prepare:0,duration:t.duration,unit:t.unit,limited:true,reach:1,allowRM:true,sleightSide:[10,25,50,100,200][i],sleightMany:i>=2,
    note:'A mesa retira os objetos e os devolve ao encerrar o efeito ou quando o prazo termina.'}]));
  if(kind==='beastBorrow')return Object.fromEntries(Object.entries(base.levels).map(([n,t],i)=>[n,{
    prepare:15,duration:t.duration/(i?86400:3600),unit:i?'days':'hours',limited:false,reach:1,
    beastFree:n==='10',capabilities:[1,1,2,2,3,3][i],beastLevel:'stage',beastValue:1,
    copyTraits:true,copyTech:true,copySpeed:true,copyText:true,copyAttacks:false,adjustColumns:false,adaptDamage:false,stageLoss:1,
    note:'A mesa decide sobre contato, vestígios e adaptações corporais.'}]));
  if(kind==='callNil')return Object.fromEntries(Object.entries(base.levels).map(([n,t],i)=>[n,{
    prepare:15,limited:false,reach:base.range,nilLimit:[17,21,25,30,35][i],nilUses:t.uses,nilAll:true,nilCount:1,
    note:'A mesa escolhe os participantes e o momento em que chegam pelos próprios meios.'}]));
  if(kind==='tearsNil')return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>[n,{
    prepare:0,nilRounds:t.duration,nilColumn:t.grief.bonus,nilLife:t.grief.eh,nilOthers:true,nilReturn:true,nilMourn:true,
    nilSpan:t.grief.days,nilUnit:'days',note:'A mesa decide as circunstâncias da perda, a duração prévia do elo e a interpretação do luto.'}]));
  if(kind==='gemLife')return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>[n,{
    prepare:n*3600,duration:t.duration,unit:t.unit,gemRenew:true,gemRM:true,gemFA:0,gemRecovery:7,gemCost:100,gemOffering:10*n,
    note:'A mesa decide a reconstituição, a quebra do vínculo e a troca de corpos.'}]));
  if(kind==='relicFx')return Object.fromEntries(Object.keys(base.levels).map(n=>[n,{
    prepare:n*3600,duration:base.duration,unit:base.unit,limited:false,reach:1,relicGold:Number(n),
    relicUses:n>=5?2:1,relicRounds:n>=7?15:n>=3?10:5,relicStr:1,relicBody:n>=3?1:0,relicAgi:n>=5?1:0,
    relicEH:n>=7?10:0,relicEF:n>=7?10:0,relicSize:n>=7?10:0,relicMount:n>=9,
    note:'Ative o poder pela aba Efeitos. A mesa conduz as premonições, o tamanho no mapa e o vínculo com o povoado.'}]));
  if(kind==='endureFx')return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>{
    const {marcha,combate}=t.variants;
    return [n,{prepare:n*3600,duration:marcha.duration,unit:marcha.unit,marchMount:!!marcha.maxTargets,marchFast:n>=19,
      burstPrepare:n<17?45:n<21?30:n<30?15:0,burstTime:combate.duration,burstUnit:combate.unit,burstPercent:combate.heroicPercent,
      note:'Na viagem, o evocador segue sem fadiga nem descanso. A mesa interpreta o terreno e o ritmo.'}];
  }));
  if(kind==='absorbCopy'||kind==='watchCopy')return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>{
    const a=t.spellAssimilation;
    return [n,{prepare:0,limited:true,reach:base.range,learnSlots:3,copyMinutes:a?.minutes??480,learnMax:a?.cap??Number(n),
      ...(a?{learnExact:a.exact,learnStore:a.stored,learnRounds:base.duration,learnRM:true,learnFA:0}:{learnUses:1,learnPrice:0}),
      note:a?'Durante o elo, abra a magia de novo para escolher os efeitos observados.':'A mesa decide o teste de Misticismo e quais evocações foram observadas.'}];
  }));
  if(kind==='analogFx')return Object.fromEntries(Object.keys(base.levels).map(n=>[n,{
    prepare:0,copyMinutes:10080,copyUses:1,copyTier:0,analogRest:10080,analogNext:false,
    analogTable:base.recordChoices.map(deity=>deity+' = '+miracleName(deity)).join('\n'),
    note:'A mesa escolhe o milagre. A cópia usa as regras do efeito concedido.'}]));
  if(kind==='aidFx'){
    const first=spellStartLevel(item,base.levels);
    const last=Math.min(1000,Math.max(first,Number(item.system.nivel)||1,...Object.keys(saved??{}).map(Number).filter(Number.isSafeInteger)));
    return Object.fromEntries(variableSpellLevels(first,last).map(n=>[n,{
      copyTier:0,copyUses:1,
      ...Object.fromEntries(Object.keys(aidLists).flatMap(context=>[
        [context+'Delay',context==='exploration'?600:0],[context+'Minutes',context==='exploration'?1440:1],
        [context+'Daily',context==='exploration'?1:0],[context+'Table',aidTableText(context)]])),
      note:'A mesa escolhe o contexto antes de rolar o dado.'}]));
  }
  if(kind==='ascendFx')return {1:{prepare:0,ascGain:2,ascUses:1,ascToday:true,ascMinutes:60,note:'A mesa decide quem pode receber o poder.'}};
  if(kind==='retryFx')return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>[n,{
    prepare:0,retryColumn:t.persistenceBonus,retryStep:2,retryCount:2,retryStop:true,note:'A mesa decide se a tarefa pode ser repetida.'}]));
  if(kind==='martyrFx')return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>{
    const [mart25,mart50,mart75,mart100]=t.martyrdom.damage;
    return [n,{prepare:0,duration:t.duration,unit:'rounds',martArea:t.martyrdom.radius,martAllies:true,
      martKarma:true,martColumn:0,martFear:100,martPassive:true,mart25,mart50,mart75,mart100,
      note:'A mesa decide quem enfrenta o evocador. O dano protegido é cobrado no fim.'}];
  }));
  if(kind==='returnFx')return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>[n,{
    prepare:n*3600,limited:true,reach:1,returnYears:t.deathRite.maxYears??0,returnLoss:1,returnPeriod:361,
    returnMin:1,returnPool:100,note:'A mesa decide as condições do retorno e remove ferimentos críticos registrados separadamente.'}]));
  if(kind==='battleFx')return Object.fromEntries(Object.entries(base.levels).map(([n,t])=>{
    const v=t.variants.pledge.lastBattle;
    return [n,{prepare:0,battleWake:-16,battleFall:-1,battleEH:v.eh,battleEF:v.ef,battleAttack:v.column,
      battleHit:v.damage,battleExtra:true,note:'Ao vencer ou sofrer outra derrota, encerre o efeito. O evocador cai morto.'}];
  }));
  if(kind==='oathFx')return Object.fromEntries(Object.keys(base.levels).map((n,i)=>[n,{
    prepare:75,oathArea:n==='20',oathSize:100,oathCaster:true,limited:true,reach:1,oathPeople:[5,15,30,1][i],
    oathSpan:[7,15,30,1][i],oathUnit:'days',oathRoll:true,oathForce:0,oathRounds:1,
    oathHold:true,oathMagic:true,oathStrike:true,oathPhysical:true,
    note:'A mesa define o evento. Referência de prazo · '+['fim da semana','quinze dias','fim do mês','mesmo dia'][i]+'.'
  }]));
  if(kind==='bloodInk')return Object.fromEntries(Object.keys(base.levels).map(n=>[n,{
    prepare:15,bloodSpan:30,bloodUnit:'days',bloodDelay:0,duration:10,unit:'rounds',bloodCount:(Number(n)+1)/2,bloodRank:0,
    bloodH:true,bloodT:true,bloodG:true,note:'A mesa escolhe a origem e as capacidades. Reativar substitui os benefícios anteriores.'
  }]));
  if(kind==='heroGlory'){
    return Object.fromEntries(Object.keys(base.levels).map(n=>[n,{
      prepare:0,duration:10,unit:'rounds',limited:true,reach:30,
      ...(n==='1'?{gloryUnarmed:5,gloryProne:5,gloryGrade:1,glorySkills:''}:
        n==='2'?{gloryBlind:7,gloryHit:1,gloryHero:true,gloryGrade:2,glorySkills:'Escapar'}:{
          gloryDef:1,gloryDefStep:1,gloryDefMax:n>=10?0:2*n,gloryCol:1,gloryColStep:2,gloryColMax:n>=10?0:+n,
          gloryDmg:n>=8?1:0,gloryDmgStep:4,gloryDmgMax:n==='8'?4:0}),
      note:'A mesa determina a situação do beneficiário.'
    }]));
  }
  if(kind==='damageCover'){
    return Object.fromEntries(Object.keys(base.levels).map((n,i)=>[n,{
      prepare:0,duration:30,unit:'rounds',limited:true,reach:15,coverEnd:true,coverMany:1+Math.floor(i/2),
      coverPool:10*(i+1),coverCut:n>=10?50:n>=6?25:0,coverCrit:true,
      note:'Morte instantânea não se transfere. A mesa resolve os efeitos do crítico no cartão.'
    }]));
  }
  if(kind==='unbroken'){
    return Object.fromEntries(Object.keys(base.levels).map(n=>[n,{
      prepare:0,duration:n>=8?15:n>=4?10:5,unit:'rounds',bodySteps:n>=8?3:n>=4?2:1,
      bodyImmune:n>=6,bodyFirst:n>=10,bodySave:n>=2,bodyLimit:n>=10?30:n>=6?25:20,bodyKeep:1,
      bodyOnce:true,note:'A cor mínima do crítico é verde.'
    }]));
  }
  if(kind==='ironBones'){
    const rows={};
    for(const n of Object.keys(base.levels)){
      rows[n]={prepare:0,limited:true,reach:1,duration:10,unit:'rounds',boneHeight:n==='1'?5:10,boneEF:1,boneSkip:true,
        boneCrush:n>=7?8:n>=5?4:0,boneSlash:n>=7?4:0,boneImmune:n>=9,boneSever:n>=9,
        note:'A mesa interpreta o gesto com o metal e as consequências da queda.'};
    }
    return rows;
  }
  if(kind==='venomWard'){
    const rows={};
    for(const [i,n] of Object.keys(base.levels).entries()){
      rows[n]={prepare:0,duration:6,unit:'hours',wardRank:String([1,2,3,3,4,5][i]),wardBonus:[2,4,4,6,6,8][i],
        wardRetest:true,wardForce:0,note:'A mesa resolve venenos sem registro de tipo ou de força.'};
    }
    return rows;
  }
  if(kind==='hydraSkin')return {1:{shellDefault:5,shellStart:9,shellPercent:25,note:'Atualize o número de cabeças ao perder ou recuperar uma.'}};
  if(kind==='hydraPoison')return {1:{poisonRank:'5',shellDefault:5,hydraTest:true,hydraBase:8,hydraHeads:5,hydraPlus:2,
    hydraPass:-3,hydraDizzy:86400,hydraMiss:-6,duration:7,unit:'days',hydraFreeze:1,hydraRepeat:true,
    hydraPeriod:28800,hydraAfter:16,hydraRise:1,hydraLimit:3,note:'A mesa decide exposição, recuperação por descanso e cura.'}};

  if(kind==='primeRoll'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const i=(Number(n)-1)/2;
      rows[n]={prepare:150,duration:base.duration,unit:base.unit,rollLimit:t.uses,
        primeSkills:true,primeGroups:['Influência','Profissional','Geral','Manobra'].slice(0,i+1).join(', '),
        primeTech:i>=1,primeHit:i>=2,primeSpell:i>=3,
        primeTest:['laranja','amarelo','branco','auto','auto'][i],primeColor:i===4?'amarelo':'branco',
        rollStep:Math.min(3,i),primeGray:i===4,note:'Escolha antes da primeira rolagem da ação.'};
    }
    return rows;
  }
  if(kind==='animalInk'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(!t.animalTattoo)return null;
      rows[n]={prepare:150,limited:true,reach:1,duration:8,unit:'hours',inkScale:true,inkDelay:75,inkRest:25,inkEF:1,
        inkSkills:true,inkArts:true,note:t.note+' A mesa decide o vínculo e a inscrição.'};
    }
    return rows;
  }
  if(kind==='growthPod'){
    const rows={};
    for(const [key,t] of Object.entries(base.levels)){
      if(!t.animalGrowth)return null;
      rows[key]={prepare:Number(key)*3600,duration:t.animalGrowth.days,unit:'days',limited:true,reach:base.range,
        podAge:key==='1'?'jovem':'adulto',podGold:Number(key),podPay:false,podHold:false,
        podAlpha:t.animalGrowth.alpha,podRank:3,podSkills:'',podArts:'',
        podGiant:t.animalGrowth.giant,podHeight:1,podWeight:60,podForce:1,podBody:1,podEF:10,podHit:8,
        note:'A mesa decide o vínculo, os materiais e a idade. Encerre o casulo antes do prazo para cancelar a mudança.'};
    }
    return rows;
  }
  if(kind==='zooGift'){
    const rows={};
    for(const [key,t] of Object.entries(base.levels)){
      if(!t.zoophagy)return null;
      rows[key]={prepare:Number(key)*3600,duration:base.duration,unit:base.unit,limited:true,reach:1,
        zooSkills:true,zooNames:'',zooSkip:'Voar',zooColumn:Number(key),zooDamage:t.zoophagy.damage,zooRF:t.zoophagy.rf,
        zooGold:Number(key),zooSize:['none','small','medium','large'][t.zoophagy.size],
        note:'A mesa escolhe a ficha de origem e decide sobre o ritual e as características singulares.'};
    }
    return rows;
  }
  if(kind==='beastGift'||kind==='totemMail'){
    const rows={};
    for(const [key,entry] of Object.entries(base.levels)){
      const n=+key;
      if(kind==='beastGift')rows[n]={prepare:0,duration:1,unit:'hours',...(n>1?{giftCombo:true}:{}),
        giftMove:n===1,giftVB:2,giftSight:n===2,giftNear:5,giftFar:100,giftEcho:n===4,giftSense:20,
        giftJump:n===6,giftLeap:3,giftAir:n===8,giftBreath:30,giftLand:n===10,giftCut:25,
        note:'A mesa resolve sentidos, saltos, apneia e quedas. Evocar novamente substitui o efeito.'};
      else{
        const a=entry.animalArmor;if(!a)return null;
        rows[n]={prepare:15,duration:base.duration,unit:base.unit,mailCount:base.maxTargets,limited:true,reach:base.range,
          mailFilter:'physicalArmor',mailPool:a.absorption,mailDef:a.defense,mailType:a.category,mailBase:a.value,
          mailOther:a.absorption/2,mailPlus:a.defense/2,mailSkin:'none',mailValue:0,
          note:'A mesa escolhe os portadores dos totens. O alcance vale apenas na evocação.'};
      }
    }
    return rows;
  }
  if(kind==='snareTask'){
    const rows={};
    for(const [i,n] of [1,3,5,7,9,10].entries()){
      if(!base.levels[n])return null;
      rows[n]={prepare:900,snareTitle:true,snareBuild:'Trabalhos Manuais',snareA:[0,2,4,5,6,7][i],snareSet:'Manusear Armadilhas',
        snareB:[2,3,5,6,8,10][i],snareTrap:[0,0,0,0,-4,-6][i],snareAsk:true,rollLimit:1,snareEnd:'Até acionar ou desativar a armadilha',
        note:'A mesa decide o ambiente. Registre o uso quando a armadilha for acionada ou desativada.'};
    }
    return rows;
  }
  if(['practice','juggle','destiny'].includes(kind)){
    const rows={},practice=kind==='practice',juggle=kind==='juggle';
    for(const key of Object.keys(base.levels)){
      const n=+key,high=kind==='destiny'&&n===10;
      rows[n]={prepare:0,rollLimit:base.levels[key].uses??1,rollTimer:practice,duration:practice?12:1,unit:practice?'hours':'rounds',
        rollAll:!juggle,rollNames:juggle?'Malabarismo':'',rollPrompt:practice||high,
        rollQuestion:high?'O teste é Absurdo ou Impossível e você deseja usar o encanto?':'Aplicar o encanto nesta habilidade e gastar um uso?',
        rollStep:practice?n===1?1:2:juggle?(n+1)/2:high?1:0,
        rollFloor:kind==='destiny'&&!high?({1:'branco',2:'amarelo',4:'laranja',6:'vermelho',8:'azul'})[n]:'verde',
        rollGray:high?'roxo':n===9?juggle?'azul':'roxo':'no',rollOnce:practice&&n===9,
        note:practice?'A mesa escolhe as habilidades beneficiadas.':juggle?'Gaste o uso no teste de Malabarismo.':high?'Absurdo passa a Muito Difícil e Impossível passa a Absurdo.':'Evocar junto ao teste da habilidade.'};
    }
    return rows;
  }
  if(kind==='featRite'||kind==='briefing'){
    const rows={};
    for(const key of Object.keys(base.levels)){
      const n=Number(key);
      if(kind==='featRite')rows[n]={prepare:0,featSkill:n===9?'laranja':n===3||n===5?'azul':'vermelho',featBlock:false,featTime:1,featMin:25,
        featAlt:n>1,featTier:n>=7?5:n===5?3:1,featTimes:2,featDisarm:n===1,featFall:n===3||n===5,featPush:1.5,
        featLeg:n===5,featVB:25,featLegDays:1,featStop:n>=7,featTurns:1,featArm:n>=7,featPenalty:4,featArmDays:1,
        note:'A mesa escolhe a ação e a técnica. Na falha, o evocador só se defende.'};
      else rows[n]={briefTime:1,limited:false,reach:10,briefVB:true,briefEH:true,briefEF:true,briefKarma:n>=13,briefRM:n>=13,
        briefSpec:n>=15,briefStrategy:n>=15,briefMagic:n>=17,briefMorale:n>=20,briefCha:n>=20?5:0,
        briefTerm:'Enquanto as informações servirem ao teste',note:'A mesa decide quais vulnerabilidades revelar e quando usar o bônus.'};
    }
    return rows;
  }
  if(kind==='totemVoice')return {1:{prepare:0,duration:10,unit:'minutes',totemLimit:true,totemUses:4,
    note:'Transe consciente. A mesa escolhe com quem se comunicar e interpreta as ideias simples do totem.'}};
  if(kind==='windBreath')return {1:{prepare:0,windLength:10,windWidth:3,windHit:50,windHold:4,windMode:'weight',
    windLoad:200,windFall:600,windExtraHold:5,windExtraLoad:250,windExtraFall:800,
    windFar:15,windNear:3,windLong:2,windShort:1,windImpact:7,
    note:'A mesa escolhe a rajada e confirma o apoio e os obstáculos.'}};
  if(kind==='windLine'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(!t.gust?.selectInRay)return null;
      rows[n]={prepare:0,windLength:base.distance,windWidth:base.width,windHit:50,windHold:t.gust.hold,windMode:'weight',
        windLoad:t.gust.carry,windFall:t.gust.knockdown,windFar:15,windNear:3,windLong:2,windShort:1,windImpact:7,
        note:'A mesa confere o ataque físico, o apoio e eventuais obstáculos.'};
    }
    return rows;
  }
  if(kind==='marksman'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(!t.variants?.aim)return null;
      rows[n]={prepare:0,bowQuiet:true,bowTime:t.variants.aim.combatRiteRounds,bowAim:1,bowAccurate:true,bowSurprise:n>=3,bowWait:2,
        bowBattle:!!t.variants.combat,bowTerm:t.variants.combat?.combatRiteRounds??3,bowDisarm:n>=3,bowMinimum:100,
        bowLodge:n>=5,bowPenalty:2,bowBleed:1,bowFull:false,bowExtra:n>=7,bowLoss:25,bowCritical:n>=9,bowFactor:2,bowDrop:true,
        note:'A mesa avalia a concentração, o rito de purificação e a ligação com a natureza.'};
    }
    return rows;
  }
  if(['agileStrike','pounce','mastery'].includes(kind)){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const i=(kind==='agileStrike'?[1,3,5,7,9]:[1,2,4,6,8,10]).indexOf(+n);
      if(i<0)return null;
      if(kind==='agileStrike')rows[n]={prepare:0,duration:t.duration/15,unit:'rounds',extraHit:true,
        strikeColumn:[-4,-2,0,-4,0][i],strikeGrade:i<3?-2:-1,strikeEnd:true,note:'Declare antes do ataque. A mesa avalia o ambiente e a forma de ataque.'};
      if(kind==='mastery')rows[n]={prepare:0,duration:t.duration/3600,unit:'hours',masteryClass:i===0?'light':i===1?'medium':'all',
        masteryLevel:+n,masteryStage:true,masteryMake:true,masteryDamage:12+4*i,note:'Para improvisar, escolha um ataque da ficha como modelo. A mesa define o objeto e o grupo.'};
      if(kind==='pounce'){
        const v=t.variants?.partial?.ambush;if(!v)return null;
        rows[n]={prepare:0,limited:true,reach:base.range,pounceTime:3,pouncePlain:0,pounceRepeat:v.followups,pounceFirst:true,pounceTech:true,
          pounceMod:0,pounceEF:true,pounceFear:String(v.morale),pounceHit:100,pounceGroup:String(v.allyMorale),pounceStop:false,
          note:'A mesa decide a surpresa e conduz a fuga.'};
      }
    }
    return rows;
  }
  if(['vitalBoost','spellBoost','teamBoost'].includes(kind)){
    const rows={},team=kind==='teamBoost',vital=kind==='vitalBoost';
    for(const [n,t] of Object.entries(base.levels)){
      const i=(team?[1,2,4,6,8,10]:vital?[1,2,3,5,7,9,10]:[11,13,15,17,20]).indexOf(+n);
      if(i<0||!t.duration||t.unit!=='seconds')return null;
      const hour=t.duration>=3600;
      rows[n]={prepare:team?15:vital?0:30,duration:t.duration/(hour?3600:15),unit:hour?'hours':'rounds',
        ...(team?{limited:true,reach:20,boostCount:4,boostSelf:true,boostCombat:1+(i>>1),boostSkills:1+(i>>1),boostDefense:(i+1)>>1}:
          vital?{limited:true,reach:1,boostCount:1,boostEF:[5,5,10,10,15,15,15][i],boostRecover:true}:
          {boostMagic:[3,4,4,5,5][i],boostBase:[0,0,4,8,12][i]}),note:''};
    }
    return rows;
  }
  if(kind==='winter'){
    const rows={};
    for(const n of [1,3,5,7,9]){
      if(!base.levels[n])return null;
      rows[n]={prepare:30,duration:7,unit:'rounds',radius:n===1?2:n===3?10:n===5?20:30,frostEnd:true,stormSelf:false,
        stormPenalty:n===3?2:n===9?6:0,frostRanged:n===7?3:0,frostRoll:true,terrainFA:0,frostMarked:'normal',
        frostEH:n===7?1:0,frostFire:n===9?100:n===5?50:0,frostCold:n===9?50:0,frostPoints:n===3?3:0,frostWater:n===5?25:0,
        frostConvert:false,note:'A mesa decide a afinidade com o clima. Marque os alvos antes da evocação para aplicar a exceção escolhida.'};
    }
    return rows;
  }
  if(kind==='toxicPlants'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const z=t.terrainZone;
      if(z?.kind!=='toxic')return null;
      rows[n]={prepare:15,duration:base.duration,unit:base.unit,limited:false,reach:10,radius:z.radius,
        toxicRank:z.poison,toxicDetect:z.detect,toxicIdentify:'Médio',toxicKnown:true,toxicOwner:true,rm:true,toxicFA:0,
        note:'A mesa resolve os efeitos do veneno.'};
    }
    return rows;
  }
  if(['slipField','quakeField','pureRain'].includes(kind)){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const f=t.weatherField;
      if(!f)return null;
      const slip=kind==='slipField',quake=kind==='quakeField';
      const rank=r=>f.acrobatics?.find(a=>a[1]===r)?.[0]??0;
      rows[n]={prepare:slip?15:f.preparation*15,duration:t.duration??base.duration,unit:'rounds',stormSelf:true,
        ...(slip?{limited:true,reach:t.range,slipSide:f.side,stormPenalty:4,slipDef:4,slipSpeed:1,slipVB:false,
          slipCheck:true,slipRank:'medio',slipDown:true,slipAction:true,slipTime:1,note:'Repita o teste ao se levantar ou rastejar.'}:
          quake?{radius:t.distance,stormPenalty:f.penalty,quakeLimit:f.weight,quakePhysical:f.physicalDifficulty,quakeGround:true,
            quakeEasy:rank(2),quakeMedium:rank(3),note:+n>=8?'A mesa resolve danos a estruturas e fendas.':'A mesa avalia o terreno.'}:
          {radius:base.distance,stormPenalty:f.penalty,stormMarked:true,rm:true,stormDispel:true,note:'A mesa identifica quem sofre a penalidade.'})};
    }
    return rows;
  }
  if(['shapeEarth','shapeWater','clay','mudPool','crystalWall'].includes(kind)){
    const rows={},earth=kind==='shapeEarth',water=kind==='shapeWater',clay=kind==='clay',mud=kind==='mudPool';
    for(const [n,t] of Object.entries(base.levels)){
      const i=(earth||water?[1,2,4,6,8,10]:clay?[1,3,5,7,9]:[1,3,5,7,9,10]).indexOf(+n);
      if(i<0||t.unit!=='seconds'||!t.duration)return null;
      rows[n]={prepare:clay?75:water?15:0,limited:true,reach:earth?20:water?15:clay||mud?1:5,
        duration:clay?t.duration/60:t.duration/15,unit:clay?'minutes':'rounds',
        ...(earth?{bulk:[4,10,25,35,45,60][i],stoneLoss:50,focusHold:true,note:'Molde o material visível. A mesa resolve a estabilidade da forma.'}:
          water?{bulk:[3,6,15,25,35,50][i],liftKg:[20,40,100,150,250,400][i],skillOffer:true,testOf:'Natação',testAt:'Difícil',airTurns:6,
            note:'A mesa resolve o deslocamento dos líquidos e os testes a cada rodada.'}:
          clay?{woodBulk:(i+1)/2,metalBulk:i/2,rockBulk:Math.max(0,(i-1)/2),allowRM:true,note:'Moldar com o diapasão, conservando o volume.'}:
          mud?{radius:[1,1,2,2,4,8][i],poolDepth:[10,20,40,60,120,200][i],skillOffer:true,testOf:'Acrobacias',testAt:'Médio',sink:true,
            note:'A mesa define as partes sólidas e resolve a passagem pela lama.'}:
          {wallWidth:6,height:4,defense:['P2','P3','P3','P3','P4','P4'][i],wallBreak:[20,30,40,50,60,80][i],blockWalk:false,wallAngle:0,
            note:'A mesa decide quais ataques e passagens especiais se aplicam.'})};
    }
    return rows;
  }
  if(['gateZone','dryLand','climate','worldTree'].includes(kind)){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const gate=kind==='gateZone',dry=kind==='dryLand',tree=kind==='worldTree';
      const i=(gate?[1,2,4,6,8,10]:dry?[1,3,5,7,9]:tree?[11,13,17,20]:[11,13,15,17,20]).indexOf(+n);
      if(i<0)return null;
      rows[n]={prepare:gate?n*3600:dry?150:tree?75:43200,limited:!!base.scenePointRange,reach:base.scenePointRange??1,
        permanent:!gate,duration:t.duration??1,unit:t.unit??'days',
        ...(gate?{radius:[3,5,7,15,25,50][i],gateRank:[2,4,7,10,13,16][i],fieldGold:2*n,groveRM:true,groveForce:0,
          note:'A mesa indica quem tenta entrar. Quem falhar na RM permanece fora.'}:
        dry?{radius:[15,35,75,150,300][i],dryLoss:[25,50,0,100,100][i],drySand:i===4,
          note:['Reduz a vegetação.','Elimina frutos e raízes comestíveis.','Apenas plantas resistentes sobrevivem.','Destrói a vegetação.','Destrói a vegetação.'][i]+' Pode escolher um raio menor.'}:
        tree?{treeWidth:[3,6,12,25][i],height:[15,30,50,110][i],treeKarma:t.karmaFromUse,treeDelay:t.useRechargeSeconds,
          note:'O criador pode restaurar Karma em Efeitos. A mesa resolve a conexão com a árvore.'}:
        {ecosystem:[20,50,100,180,250][i],fieldGold:150,lowTemp:-100,highTemp:60,note:'A mesa descreve temperatura, solo, ventos e umidade.'})};
    }
    return rows;
  }
  if(kind==='stoneSoul'||kind==='plantLink'){
    const rows={},rock=kind==='stoneSoul';
    for(const [n,t] of Object.entries(base.levels)){
      const i=[11,13,15,17,20].indexOf(+n);
      if(i<0)return null;
      rows[n]={prepare:n*3600,limited:!rock,reach:rock?1:base.scenePointRange,permanent:!rock,
        duration:t.duration??1,unit:t.unit??'days',...(rock?{
          rockLength:[20,50,100,500,10000][i],rockCar:false,rockValue:0,rockRM:0,
          note:['Refúgios e pequenas grutas.','Túneis e grutas.','Túneis e grutas profundas.','Túneis, morros e colinas.','Galerias de túneis nas montanhas.'][i]+' A mesa decide quando aplicar os ajustes de Carisma e RM.'
        }:{
          groveSlots:base.recordLimit,replaceOld:true,groveRM:+n===20,groveForce:0,groveDanger:true,groveObject:true,
          note:({11:'Deformar madeira.',13:'Controlar a vegetação de modo sutil e mover árvores.',
            17:'Controlar a vegetação, cercar e prender.',20:'Controle total. Se resistir, a ordem vira um pedido.'})[n]+' A mesa decide o terreno e os alvos.'
        })};
    }
    return rows;
  }
  if(kind==='dreamHome'||kind==='huntTrack'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(kind==='huntTrack'){
        const p=t.markProfile;
        if(p?.kind!=='hunt'||t.unit!=='weeks')return null;
        rows[n]={prepare:0,limited:true,reach:base.range,rm:base.resolution==='rm',duration:t.duration*7,unit:'days',
          trackRange:p.range,trackDirection:p.direction,huntDetail:p.detail,huntNear:p.near??0,huntGlow:10,
          note:'Só o evocador percebe a marca. A mesa acompanha a trilha entre cenas.'};
        continue;
      }
      const i=[1,2,4,6,8,10].indexOf(+n),r=t.variants?.ritual,normal=t.variants?.comum??t;
      if(i<0||!normal.duration||!base.scenePoint)return null;
      rows[n]={prepare:60,limited:true,reach:1,duration:normal.duration,unit:normal.unit,homePeople:n*10,
        dimensions:['20 × 20 × 5 m','20 × 40 × 10 m','40 × 40 × 10 m','50 × 50 × 20 m','60 × 60 × 30 m','Livres'][i],
        homeRadius:[0,0,0,100,1000,5000][i],homeFood:i>=2,homeRitual:!!r,
        homePrep:0,homeGold:30,homeTerm:r?.duration??362,homeScale:r?.unit??'days',homeKeys:10,
        accessNote:'Porta visível por fora, com fechadura de dificuldade Absurda.',
        note:['Abrigo com fogueira.','Cômodos e móveis rústicos.','Casa confortável.','Casa com jardim e estábulo.','Fortaleza com mata, água, treino, livros e servos.','Castelo com arredores e servos.'][i]+' A mesa decide o acesso. Os objetos da casa se desfazem ao sair.'};
    }
    return rows;
  }
  if(['freeTask','wonderZone','hauntSite'].includes(kind)){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const i=[1,2,4,6,8,10].indexOf(+n);
      if(kind==='wonderZone'){
        if(!t.distance||!t.duration)return null;
        rows[n]={prepare:0,bondTerm:+n===10?1:t.duration,bondScale:+n===10?'months':t.unit,
          wonderWidth:t.distance*2,wonderSelf:!!base.includeCaster,rm:true,wonderBreak:true,
          note:'A mesa descreve a ilusão e decide o que conta como incômodo físico. Sair da área encerra o efeito.'};
      }else if(kind==='freeTask'){
        const old=base.guardianLegacy,split=!!t.variants?.outra;
        rows[n]={prepare:old?600:n*3600,limited:true,reach:5,targets:1,taskMode:split?'choose':'none',
          taskHint:['Estátua animada','Estátua animada','Gárgula','Golem de argila','Golem de pedra','Golem de ferro'][Math.min(5,i+(old&&i?1:0))],
          taskWords:25,taskChange:!!old&&+n===10,taskForever:!!old&&+n===10,bondTerm:old?2*(i+1):+n===1?6:+n,bondScale:old||+n!==1?'days':'hours',
          taskStatue:true,taskLock:false,siteSilver:old||split?0:2*n,note:'A mesa define a missão e escolhe a criatura. A contagem de palavras é uma referência.'};
      }else{
        rows[n]={prepare:n*3600,bondTerm:362,bondScale:'days',siteStages:[2,3,6,9,12,15][i],siteSilver:2*n,
          siteDeath:true,rm:true,siteRemind:true,note:'A atração acontece uma vez. A mesa escolhe os mortos-vivos e marca quem morreu aqui.'};
      }
    }
    return rows;
  }
  if(['woodSong','woodStep','restoreGrove'].includes(kind)){
    const rows={};
    for(const n of Object.keys(base.levels).map(Number)){
      const i=[1,3,5,7,9].indexOf(n);
      if(i<0)return null;
      if(kind==='woodSong'){
        rows[n]={prepare:150,bondTerm:1,bondScale:'hours',localRadius:[50,100,300,500,500][i],
          groveWords:[4,10,10,0,0][i],groveVolume:i===0?'soft':i<3?'whisper':'voice',localAll:n===9,groveStill:true,
          groveTravel:true,grovePrepare:0,limited:true,reach:[50,100,300,500,500][i],
          note:'Perceba a área e fale por meio da natureza. A mesa decide a defesa do corpo e quais regiões já foram visitadas.'};
      }else if(kind==='restoreGrove'){
        rows[n]={prepare:n*3600,localRadius:100*(i+1),groveCost:n,localPoint:true,localRecord:true,
          groveSustain:true,groveExpiry:true,bondTerm:[1,3,6,9,1][i],bondScale:n===9?'years':'months',
          note:'A mesa determina materiais, exclusões, disputas e se a floresta se sustenta após o ritual.'};
      }else{
        rows[n]={prepare:0,groveAction:n===1?'hide':n<7?'merge':'jump',groveBonus:n===1?1:0,
          groveOptional:true,groveStill:false,groveExit:n<7?1:0,permanent:n===1,duration:n===5?30:5,unit:'minutes',
          limited:true,reach:n===9?200:20,note:n===1?'Camuflagem junto às árvores.':n<7?'A mesa resolve o dano à árvore na ficha do evocador, mantendo a EH.':'Escolha o destino entre as árvores.'};
      }
    }
    return rows;
  }
  if(['friendship','slumber','natureView','town','trailMap'].includes(kind)){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const i=[1,2,4,6,8,10].indexOf(+n);
      if(kind==='friendship'||kind==='slumber'){
        const friends=kind==='friendship';
        rows[n]={prepare:0,limited:true,reach:base.range,targets:t.maxTargets??base.maxTargets,rm:base.resolution==='rm',
          ...(friends?{byFavor:!!t.condition,untilFavor:t.condition??'Até o favor ser feito'}:
            {restDepth:+n===7||+n===9?'heavy':t.asleep?'light':'drowsy',restIcon:!!t.asleep}),
          bondTerm:friends&&+n===10?1:t.duration??1,bondScale:friends&&+n===10?'months':t.unit??'hours',
          note:friends?t.note:'A mesa decide se o alvo desperta com ruído, toque ou movimento.'};
      }else if(kind==='town'){
        rows[n]={prepare:150,bondTerm:1,bondScale:'days',townScale:({1:'village',3:'small',5:'medium',7:'large',9:'capital'})[n],
          localRecord:true,townSecrets:true,note:'Converse com os moradores ao longo do efeito. Ao final, a mesa revela as principais informações locais.'};
      }else if(kind==='natureView'){
        if(i<0)return null;
        rows[n]={prepare:15,bondTerm:1,bondScale:'hours',localRadius:[50,100,300,300,500,500][i],localSight:true,localHearing:true,localSmell:true,
          localVoice:+n>=6,localAll:+n===10,localRecord:false,note:'A mesa descreve o que se percebe em cada ponto da área.'};
      }else{
        if(i<0)return null;
        rows[n]={prepare:3600*n,bondTerm:[1,3,5,7,1,6][i],bondScale:i>=4?'months':'days',localRadius:[1000,2000,3000,4000,5000,10000][i],
          localPoint:true,localRecord:true,note:'Após a caminhada, reconheça pontos de referência, abrigo, água e alimento. As referências se perdem ao fim do efeito.'};
      }
    }
    return rows;
  }
  if(kind==='hawkLink'){
    if(!base.levels[1]?.variants?.join?.hawkBondAction)return null;
    return {1:{hawkEH:35,hawkResistance:3,hawkAttack:3,hawkDamage:1,hawkSkill:1,hawkMind:7,hawkSharing:true,hawkEFGift:true,hawkEHGift:true,
      hawkRevenge:true,hawkShock:4,hawkLock:true,hawkMultiply:2,hawkAfter:true,hawkPenalty:2,packTerm:1,packScale:'years',
      note:'A mesa conduz o acordo, a imortalidade, a comunicação e a busca por vingança.'}};
  }
  if(kind==='deathBond'||kind==='couragePack'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(kind==='deathBond'){
        if(!t.mortalBond)return null;
        rows[n]={prepare:n*3600,limited:true,reach:1,bondMax:t.mortalBond.cap,soulForever:+n===10,bondTerm:({1:3,3:6,5:1,7:3,9:5,10:5})[n],
          bondScale:n<=3?'months':'years',soulPrice:50,soulPay:false,soulDaily:1,soulVision:true,soulReverse:true,soulCast:true,
          note:'A mesa decide quando registrar a visão e onde posicionar a evocação.'};
      }else{
        if(!t.maxTargets||base.targetMode!=='self-and-targets')return null;
        rows[n]={prepare:15,duration:15,unit:'rounds',limited:true,reach:10,packMax:+n===9?0:t.maxTargets,packCaster:+n+1,packAllies:+n+1,packEH:5*(+n+1)/2,
          packLeave:true,packGrief:true,packLoss:+n+1,packTerm:({1:1,3:3,5:7,7:15,9:1})[n],packScale:+n===9?'months':'days',
          note:'Marque os companheiros. A mesa decide quem participa e quais condições da aventura se aplicam.'};
      }
    }
    return rows;
  }
  if(kind==='lifeBond'){
    if(base.targetMode!=='self-and-targets'||base.minTargets!==1)return null;
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(!t.maxTargets)return null;
      rows[n]={prepare:n*3600,riverMonth:true,riverCount:1,duration:30,unit:'days',limited:true,reach:base.range,bondMax:t.maxTargets,
        bondPrice:+n,bondPay:false,bondEF:true,bondEH:true,bondBreak:50,bondResist:n>=7?4:n>=3?5:0,bondDegree:n>=5?1:0,bondStun:1,
        bondMagic:true,bondDivide:2,note:'Marque os aliados do vínculo. O alvo recebe a sobra da divisão. A mesa resolve as consequências narrativas e os materiais.'};
    }
    return rows;
  }
  if(kind==='mutualPool'){
    if(base.targetMode!=='self-and-targets'||base.maxTargets!==1)return null;
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const cap=({1:1,2:3,3:7,5:10})[n];
      if(!cap||!t.duration)return null;
      rows[n]={prepare:15,duration:t.duration,unit:t.unit,limited:true,reach:base.range,mutualMax:cap,mutualOut:true,mutualIn:true,
        note:'O mestre confirma o acordo. Na evocação escolha de quem gastar o Karma. Fora do alcance o elo fica suspenso até o retorno.'};
    }
    return rows;
  }
  if(kind==='convertBank'){
    if(base.targetMode!=='self'||base.resolution!=='none')return null;
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const points=({1:1,3:2,5:2,7:3,9:3})[n];
      if(!points||!t.duration)return null;
      rows[n]={prepare:30,duration:t.duration,unit:t.unit,convertPoints:points,convertDirect:true,convertIndirect:true,convertExtra:true,
        note:'Cada ataque mágico de outro evocador pode gerar Karma uma vez, até o valor gasto. O dano é aplicado normalmente.'};
    }
    return rows;
  }
  if(kind==='seedBank'||kind==='crystalBank'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const b=t.karmaSeedBed,p=t.sphere;
      if(kind==='seedBank'){
        if(!b||!base.scenePoint)return null;
        rows[n]={prepare:n*3600,radius:b.radius,seedArea:true,seedStock:b.balance,seedFriends:b.companions,seedDawn:true,seedDelay:0,
          riverMonth:+n===10,riverCount:1,duration:t.duration,unit:'days',seedSingle:false,seedRest:0,
          note:'Plante as sementes e marque os companheiros. A mesa decide se o local pode ser reutilizado. A reserva termina ao esgotar.'};
      }else{
        if(!p||base.useKey!=='esfera-karmatica')return null;
        rows[n]={prepare:n*3600,crystalCap:p.capacity,crystalLoss:1,crystalPeriod:p.decay,crystalPrice:+n,crystalPay:false,
          crystalBest:true,crystalFixed:false,crystalReach:2,note:'Toque o cristal. A reserva cobre o que faltar após o Karma pessoal e o foco. A mesa acompanha o cristal carregado.'};
      }
    }
    return rows;
  }
  if(kind==='ganisWater'){
    if(!base.scenePoint||base.recordSubject!=='Corpo de água e alteração pedida')return null;
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      rows[n]={prepare:0,riverMonth:true,riverCount:t.duration/30,duration:t.duration,unit:'days',
        riverArea:+n===20?'Bacia hidrográfica':+n===17?'Rios, lagos, lagoas e açudes próximos':'Rio',
        riverDrought:+n!==13,riverFlood:+n!==11,riverLevel:+n>=17,note:'A mesa determina a região afetada e as consequências. Remova o efeito para encerrar antes do prazo.'};
    }
    return rows;
  }
  if(['exchange','pawn','offering'].includes(kind)){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(kind==='exchange'){
        if(!t.cambuOffer)return null;
        rows[n]={prepare:3600*n,tradeMode:t.cambuOffer,tradeGive:base.recordSubject,tradeAsk:base.recordTriggerLabel,tradeAnswer:'Cambu',tradeConfirm:true,
          note:'A mesa avalia a proposta e decide como realizar a troca.'};
      }else if(kind==='pawn'){
        const weight=({1:5,3:15,5:30,7:50})[n];
        if(!weight||!t.condition)return null;
        rows[n]={prepare:0,pawnWeight:weight,pawnLimit:false,pawnFee:1,pawnSilver:1,pawnGold:1,pawnDebit:false,pawnCondition:t.condition,
          note:'A mesa confirma o toque e a entrega do objeto. A ficha conserva o item.'};
      }else{
        const i=[1,3,5,7,9].indexOf(+n);
        if(i<0||t.duration!==300)return null;
        rows[n]={prepare:0,duration:20,unit:'rounds',bloodPrice:[1,3,3,5,5][i],bloodPay:true,bloodBoost:i<3?1:2,bloodSteps:false,
          bloodCount:[1,2,3,2,5][i],bloodBlock:true,bloodRoll:true,bloodForce:0,note:'A mesa decide quais evocações são milagres.'};
      }
    }
    return rows;
  }
  if(kind==='refuge'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const i=[1,3,5,7,9].indexOf(+n);
      if(i<0||!t.variants?.construir)return null;
      rows[n]={prepare:15,refugeQuick:0,refugeRange:5000,refugeArea:+n===9?20:0,refugePeople:[3,4,6,8,10][i],refugeRiders:i?i+1:0,
        refugeWords:i<3?i+2:0,refugeAvoid:+n===9,refugeBuild:i+1,refugeSurvival:'Sobrevivência',uses:1,
        refugeHide:Math.max(0,i-1),refugeTrack:'Seguir Trilhas',refugeSense:'Usar os Sentidos',
        note:'O mestre indica o local, a segurança ou a atitude a tomar. A proteção é ambiental.'};
    }
    return rows;
  }
  if(['biome','environment','shelter'].includes(kind)){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(kind==='biome'){
        const i=[11,13,15,17,20].indexOf(+n);
        if(i<0||base.recordSubject!=='Portal e bioma')return null;
        rows[n]={prepare:3600,limited:true,reach:1,permanent:true,duration:1,unit:'days',
          ecosystem:[30,70,120,200,500][i],biomes:['Desertos e savanas','planícies','pântanos','montanhas','florestas'].slice(0,i+1).join(', '),
          accessNote:'Evocador e quem consumiu algo da biosfera.',note:'Portal fixo. A mesa decide o local, a amostra e o espaço disponível.'};
      }else if(kind==='environment'){
        if(!t.naturalPair)return null;
        rows[n]={companionMax:t.naturalPair,capPair:false,supplyMaterial:true,note:'O preparo e a duração seguem a magia combinada.'};
      }else{
        const f=t.sanctuary;
        if(!f)return null;
        rows[n]={prepare:150,duration:t.duration,unit:t.unit,limited:true,reach:1,shelterMax:base.amountMax,shelterCap:false,
          shelterPeople:f.people,shelterMounts:f.mounts,shelterQuiet:+n>=3,shelterScent:+n>=5,shelterSense:+n>=7?10:0,
          shelterRoll:true,shelterForce:0,shelterGroups:['Animais, gigantes e sombrios','povos, seres artificiais e místicos','elementais e mortos-vivos','monstros e hidras','dragões e infernais'].slice(0,f.degree).join(', '),
          shelterExpel:true,note:'A mesa decide o terreno, os ocupantes e quem pode perceber a entrada.'};
      }
    }
    return rows;
  }
  if(kind==='surfaceAura'){
    if(!base.scenePoint||base.recordSubject!=='Superfícies abrangidas')return null;
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const i=[1,2,4,6].indexOf(+n);
      if(i<0||t.unit!=='days')return null;
      rows[n]={prepare:n*3600,auraMonth:+n===4,duration:t.duration,unit:t.unit,auraSize:10**(i+1),auraRM:1+3*i,
        auraMO:+n,auraPay:false,auraBarrier:true,auraBreak:true,note:'A mesa distribui a área entre as superfícies e resolve as interações.'};
    }
    return rows;
  }
  if(kind==='hostileLand'||kind==='divineLand'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(kind==='hostileLand'){
        const z=t.terrainZone,d=z?.difficulties;
        if(z?.kind!=='hostile'||!d)return null;
        rows[n]={prepare:75,duration:base.duration,unit:base.unit,radius:z.radius,
          terrainPresent:true,terrainOwner:true,terrainMarked:true,terrainRoll:true,terrainFA:0,
          terrainSurvive:d.sobrevivencia,terrainTrack:d['seguir trilhas'],terrainSneak:d['acoes furtivas'],
          terrainAggressive:z.aggressive,note:'A mesa decide a reação das criaturas locais.'};
      }else{
        const g=t.divineGround;
        if(!g)return null;
        rows[n]={prepare:n*3600,duration:g.days,unit:'days',groundArea:g.area,groundRepel:true,groundCap:g.repel,
          groundRoll:true,groundFA:0,groundPanic:1,groundUnit:'days',groundDestroy:true,groundFatal:g.destroy,
          groundBoost:true,groundDie:19,groundOwner:true,groundAll:false,note:'O mestre indica os alvos e os beneficiários no cartão. A mesa decide a direção da fuga.'};
      }
    }
    return rows;
  }
  if(kind==='powerCenter'){
    if(base.useKey!=='centro-de-poder')return null;
    const rows={};
    for(const n of Object.keys(base.levels)){
      const i=[11,13,15,17,20].indexOf(+n);
      if(i<0)return null;
      rows[n]={centerMonth:true,prepare:2592000,permanent:true,duration:1,unit:'days',radius:[20,40,80,200,1000][i],
        centerDiscount:[0,0,2,4,6][i],centerTouch:true,centerSense:true,centerWake:'medium',
        centerPresence:true,centerAura:[9,7,5,3,3][i],
        centerClasses:['Demônios','mortos-vivos','elementais','seres de outro plano'].slice(0,i+1).join(', '),
        centerCount:['very','hard','medium','medium','easy'][i],centerLocate:['impossible','very','hard','medium','easy'][i],
        centerObjects:i===4?'medium':'none',centerAlert:i===4,
        note:'A mesa define os limites do local e julga sobreposições. O novo vínculo substitui o anterior.'};
    }
    return rows;
  }
  if(kind==='blessedField'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(t.duration!==28800||![1,2,4,6,8,10].includes(+n))return null;
      rows[n]={prepare:n>=6?n*3600:150,duration:8,unit:'hours',radius:n>=8?10000:n>=6?1000:20,
        fieldPeriod:3600,fieldLight:2,fieldHeavy:1,fieldKarma:n>=4?1:0,fieldAttack:n>=10?3:n>=2?2:0,fieldAll:false,fieldInside:n>=10,
        fieldSense:n>=6,fieldMedicine:n>=8?2:n>=6?1:0,fieldStable:n>=6,fieldDelay:3600,fieldMin:-15,fieldMax:-11,
        note:n>=10?'A mesa indica quem pretende prejudicar alguém ou o ambiente.':n>=4?'Sugestão da magia: infernais, mortos-vivos e raças selvagens.':n>=2?'Sugestão da magia: infernais e mortos-vivos.':'A mesa decide o esforço de cada participante.'};
    }
    return rows;
  }
  if(kind==='divineAura'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(t.duration!==300)return null;
      rows[n]={prepare:0,duration:20,unit:'rounds',divinePenalty:Math.floor(+n/2)+1,
        divineAll:false,divinePhysical:true,divineMagic:true,
        note:'Só o evocador fica protegido. A mesa identifica os atacantes. Não há teste de RM.'};
    }
    return rows;
  }
  if(kind==='manaDome'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const radius=({11:2.5,13:5,15:7,17:9,20:12})[n];
      if(!radius||!t.duration)return null;
      rows[n]={prepare:n*3600,duration:t.duration,unit:t.unit,radius,domeSphere:n>=20,domeSelf:true,domeMarked:true,domeBonus:+n,
        domeRaise:true,domeLower:true,domeStage:true,domeDivisor:2,domeGift:Math.ceil(n/2),domeLoss:Math.ceil(n/2),
        domeChecks:true,domePenalty:-3,domeForce:0,domeBind:true,domeSummon:false,domeFocus:n<=13,
        note:'A redoma acompanha o evocador. O mestre indica os seres pelo cartão e decide o destino dos invocados.'};
    }
    return rows;
  }
  if(kind==='protectedLand'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(t.terrainZone?.kind!=='inviolable')return null;
      rows[n]={prepare:0,duration:base.duration,unit:base.unit,landStart:t.amountMin,landMax:t.terrainZone.maxRadius,
        landStep:10,landCost:+n,landSpeed:t.terrainZone.percent,landRoll:true,landForce:+n,landSpare:false,landMarked:true,
        note:'A mesa resolve o contato com o chão e o critério para as exceções.'};
    }
    return rows;
  }
  if(kind==='counterPole'||kind==='ancestorPole'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(kind==='counterPole'){
        if(!base.counterTotem)return null;
        rows[n]={prepare:3600,duration:base.duration,unit:base.unit,limited:true,reach:30,poleCap:+n,poleDivisor:n>=5?2:1,
          poleRound:1,poleReserve:true,note:'A mesa decide se o evocador percebeu a magia e se está com o Focus. Prepare a interrupção pelo cartão.'};
      }else{
        const p=t.ancestralTotem;
        if(!p||!Object.hasOwn(choices.poleMode,p.kind))return null;
        rows[n]={poleMode:p.kind,prepare:n*3600,duration:p.days,unit:'days',limited:true,reach:1,radius:p.radius,gold:+n,
          poleColumn:1,poleEH:1,poleSurprise:true,poleImpression:true,poleTouch:1,
          poleInit:-5,poleRefuse:true,poleDelay:1,rm:true,poleForce:0,poleRolls:2,poleDefense:5,polePenalty:5,poleFloor:-7,
          note:'A mesa decide o tempo do ritual, os materiais e o empilhamento das áreas.'};
      }
    }
    return rows;
  }

  if(kind==='arcaneTrack'||kind==='deathTrack'){
    const rows={},arcane=kind==='arcaneTrack';
    for(const [n,t] of Object.entries(base.levels)){
      const p=t.markProfile;
      if(arcane?p?.kind!=='arcane':!t.markRange)return null;
      rows[n]={prepare:arcane?15:0,duration:t.duration,unit:t.unit,limited:true,reach:base.range,rm:base.resolution==='rm',
        trackRange:arcane?(p.range??0):t.markRange,trackDirection:arcane?p.direction:t.markBearing?'exact':'none',
        trackDistance:arcane?p.detail:'none',trackNear:50,trackFar:100,
        ...(arcane?{trackMax:p.limit,trackRecognize:n>=6,trackCreator:n>=10,trackHarm:n>=10,trackDream:n>=8,
          trackSave:true,trackFree:n>=10?1:0}:{}),
        note:arcane?'A mesa resolve toque e separação ou regeneração de membros.':'Apenas o evocador acompanha a marca. A mesa resolve o caminho e a proximidade entre cenas.'};
    }
    return rows;
  }
  if(kind==='steelPaint'||kind==='vitalPaint'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(t.duration!==43200||![1,3,5,7,9].includes(+n))return null;
      rows[n]={prepare:600,duration:12,unit:'hours',...(kind==='steelPaint'?{
        paintDefense:n>=5?2:1,paintArmor:n>=5?'P':'M',paintCritical:true,paintPain:true,paintCheck:true,
        paintGuard:n>=7?'mind':n>=3?'fear':'none',paintCap:0,paintFloor:n>=7?15:n>=5?10:0,paintGrades:n>=9?1:0,
        note:'A mesa decide a pintura, a retirada do equipamento e os testes para evitar inconsciência.'
      }:{paintCost:1,paintEF:4*(+n+1),paintDefense:(n-1)/2,paintFury:true,
        note:'A mesa decide o uso de equipamento durante o rito.'})};
    }
    return rows;
  }
  if(kind==='negateHit'){
    const rows={},values={1:4,3:8,5:12,7:16,9:20,10:24};
    for(const [n,t] of Object.entries(base.levels)){
      if(t.duration!==150||!values[n])return null;
      rows[n]={prepare:15,duration:10,unit:'rounds',negReduce:values[n],negPool:'ask',negBreak:true,negCritical:true,
        note:'Protege contra golpes não mágicos. A mesa decide o que exceder a reserva escolhida.'};
    }
    return rows;
  }
  if(kind==='antiMark'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(t.duration!==43200||![1,3,5,7,9].includes(+n))return null;
      rows[n]={prepare:600,duration:12,unit:'hours',markReduce:3*(+n+1)/2,markAura:true,markMind:n>=5?'all':n>=3?'spells':'none',
        markEqual:n>=5,markBonus:0,markRM:0,markRMAura:n>=7,markRetry:n>=9,
        note:'A mesa decide a pintura e os efeitos mentais fora da automação.'};
    }
    return rows;
  }
  if(kind==='nullify'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const f=t.variants?.campo,a=t.variants?.alvos;
      if(!f?.antiRadius)return null;
      rows[n]={nullLevel:+n,nullBreak:true,nullField:true,prepare:n>=7?n*3600:0,nullCost:n>=7?2:0,radius:f.antiRadius,nullGap:20,
        duration:f.duration,unit:f.unit,nullTarget:!!a,nullPrep:0,targets:a?.maxTargets??1,nullSpread:a?.targetSpread??0,rm:true,
        nullDuration:a?.duration??f.duration,nullUnit:a?.unit??f.unit,note:'O Karma da magia anulada é gasto. A mesa resolve itens e efeitos externos ao FX.'};
    }
    return rows;
  }
  if(['boost','sphereBoost','quickScroll'].includes(kind)){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(kind==='boost'){
        if(!t.intensify)return null;
        const has=x=>t.intensify==='choose'||t.intensify===x;
        rows[n]={prepare:0,modPicks:t.intensify==='choose'?2:1,modTime:has('prolongar'),modTimeAura:true,modTimeAdd:0,
          modAttack:has('aperfeicoar'),modAttackAura:true,modAttackAdd:0,modPower:has('potencializar'),modPowerAura:true,modPowerAdd:0,
          modRange:has('estender'),modPercent:50,modTouch:false,modAgain:false,note:'Vincule uma magia ou uma dose preparada. O bônus vale para o próximo uso no nível indicado.'};
      }else if(kind==='sphereBoost'){
        if(base.useKey!=='amplificar-esfera')return null;
        rows[n]={prepare:150,modUses:t.uses,modPicks:(+n+1)/2,modTurns:6,modNumber:5,modDamage:4,modDirect:1,modIndirect:3,modPercent:50,modDiscount:1,
          note:'A nova esfera substitui a anterior. Selecione os bônus ao evocar outra magia. O ajuste de um número é resolvido pela mesa.'};
      }else{
        if(base.recordGroup!=='simplificar')return null;
        rows[n]={prepare:3600*n,modUses:t.uses,modSlots:n>=10?3:n>=7?2:1,modKnown:+n===8?7:+n,modGold:({1:1,2:2.5,4:5,6:7.5,8:10,10:100})[n],
          modRounds:Math.min(3,+n),modBrief:n>=6,modBriefMax:600,modBriefTo:45,modLong:n>=8,modLongMax:3600,modLongTo:600,
          modRitual:n>=10,modRitualTo:3600,note:'A mesa confere os materiais e a posse do pergaminho aberto. Ao exceder o limite, o mais antigo se desfaz.'};
      }
    }
    return rows;
  }
  if(kind==='darkMantle'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(!t.darkMagicAttack)return null;
      rows[n]={prepare:15,duration:t.duration,unit:base.unit,mantleColumn:t.darkMagicAttack.column,mantleDamage:t.darkMagicAttack.damage,
        mantleMode:'known',note:'O manto de mana envolve o evocador. O acréscimo de dano entra antes do cálculo da porcentagem.'};
    }
    return rows;
  }
  if(kind==='extendAge'||kind==='youthBrew'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(kind==='extendAge'){
        if(!base.extendLife||!t.duration)return null;
        rows[n]={prepare:3600*n,targets:base.maxTargets,limited:false,reach:1,rm:false,duration:t.duration,unit:t.unit,
          note:'Estende a expectativa de vida e retarda o envelhecimento pelo prazo indicado. A mesa decide os requisitos e se pode repetir o milagre.'};
      }else{
        const p=t.potion;
        if(p?.effect?.kind!=='youth')return null;
        const penalty=-Math.max(1,Math.floor(n/2));
        rows[n]={prepare:3600,label:p.label,quantity:p.quantity,price:p.price,batch:p.costPerBatch,autoGold:true,
          transition:2,duration:1,unit:'days',restoreYouth:n>=5,pauseNatural:+n===9,youthFirst:+n===3?4:0,
          youthStrength:n>=5?4:0,youthBody:n>=5?4:0,youthSight:n>=7?4:0,youthSense:+n===9?4:0,
          youthHit:n>=7?1:0,youthDamage:n>=5?1:0,youthRM:+n===9?2:0,
          note:(+n===1?'Remove marcas da idade e cicatrizes superficiais.':'Rejuvenesce a pele e remove cicatrizes profundas.')+' A mesa confere o sangue e os ingredientes.',
          withdraw:true,withdrawRF:false,withdrawTime:0,withdrawTests:penalty,withdrawResist:penalty,
          withdrawNote:'Aparência envelhecida e irritação. Testes de Carisma e habilidades ligadas ficam um nível mais difíceis.',
          depend:true,cycleDays:7,cycleUnit:'days',addictionCount:3,youthFA:+n};
      }
    }
    return rows;
  }
  if(kind==='sizeBrew'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const p=t.variants?.grow?.potion,e=p?.effect,f=e?.sizePotion;
      if(!f)return null;
      rows[n]={prepare:3600,label:'Poção do Tamanho '+n,quantity:p.quantity,price:p.price,coin:p.currency,batch:p.costPerBatch,
        rm:true,transition:1,duration:e.seconds/60,unit:'minutes',grow:true,growPct:f.percent,growEF:f.percent,
        growFOR:f.attribute,growGrade:f.grade,oneHand:f.oneHand,shrink:true,shrinkPct:f.percent,shrinkEF:f.percent,
        shrinkAGI:f.attribute,shrinkGrade:-f.grade,allowMix:true,
        note:'A mesa decide altura e ingredientes. Dente de ogro para crescer, unha de pequenino para encolher.'};
    }
    return rows;
  }
  if(kind==='maskBrew'||kind==='doubleBrew'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels))for(const [v,d] of Object.entries(t.variants??{'':t})){
      const p=d.potion,e=p?.effect;
      if(e?.kind!=='shape-potion')return null;
      const clone=e.double;
      rows[v?n+'-'+v:n]={prepare:3600,label:p.label,quantity:p.quantity,price:p.price,batch:p.costPerBatch,autoGold:true,
        modelRef:'',rm:!clone,transition:1,transitionGuard:clone,guardKind:'P',guardScore:1,guardRate:clone?25:0,
        untilSleep:clone,duration:(e.seconds??3600)/3600,unit:'hours',ownerCanEnd:true,
        copyName:clone,appearance:false,addStats:false,keepFis:false,addVital:false,copyMoves:e.formMode!=='guise',
        copyTalents:e.formMode!=='guise',addTalents:false,onlyPhysical:false,
        painStart:!clone,painEnd:!clone,shapePenalty:-2,shapePain:300,
        ...(clone?{socialShift:2,refusedPain:true,abdominal:-1,abdominalTime:7200}:{}),
        note:clone?'A mesa decide a forma, o disfarce, o equipamento e as limitações mágicas.':'A mesa decide a amostra e a forma. A dor pode acompanhar a mudança e o retorno.'};
    }
    return rows;
  }
  if(['stoneBrew','vigorBrew'].includes(kind)){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const p=t.potion,e=p?.effect;
      if(!e||!['skin','vigor'].includes(e.kind))return null;
      const skin=e.kind==='skin';
      rows[n]={prepare:3600,label:p.label,quantity:p.quantity,price:p.price,coin:p.currency,batch:true,rm:true,
        ...(skin?{skinEF:e.ef,healEF:true,armorClass:e.category,armorBonus:e.defense}:{heroic:e.amount,untilExit:true}),
        duration:skin?e.seconds/60:1,unit:skin?'minutes':'hours',
        note:skin?'Componentes especiais: lasca de pedra e casca de árvore.':'A mesa resolve a fadiga e o efeito das ervas.'};
    }
    return rows;
  }
  if(kind==='shrink'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const i=[1,3,5,7,9].indexOf(Number(n));
      if(i<0)return null;
      rows[n]={prepare:15,duration:t.duration,unit:t.unit,limited:true,reach:base.range,
        remaining:[90,75,50,10,1][i],objectCm:[50,100,200,400,800][i],beingCm:[0,10,50,100,200][i],
        rm:false,scaleImage:true,scaleEF:true,floorEF:1,scaleVB:true,floorVB:50,stronger:true,
        note:'A mesa decide o tamanho e a composição. A EH permanece intacta.'};
    }
    return rows;
  }
  if(['observe','remodel','transmute'].includes(kind)){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(kind==='observe'){
        if(!t.mimicry)return null;
        rows[n]={prepare:0,duration:t.duration,unit:t.unit,copySkills:t.mimicry.skills,copyTechniques:t.mimicry.techniques,
          copyGroups:t.mimicry.groups,useHigher:t.mimicry.higher,groupHigher:false,initialLoss:5,perRound:1,
          note:'Marque quem foi observado e escolha as capacidades. A mesa decide quais podem ser copiadas.'};
      }else{
        const change=kind==='transmute';
        if(!t.amountMax)return null;
        rows[n]={prepare:600,measureMax:t.amountMax,enforceMax:false,allowRM:change,
          note:(change?t.note+' A mesa decide a dificuldade e as consequências.':'A mesa decide se o material e a forma são adequados.')+' A mudança é permanente.'};
      }
    }
    return rows;
  }
  if(kind==='imitate'||kind==='metalwork'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const mimic=kind==='imitate';
      const s=rows[n]={prepare:15,duration:t.duration??base.duration,unit:t.unit??base.unit,limited:true,reach:mimic?1:base.range,rm:true};
      if(mimic)Object.assign(s,{donors:t.animalMimic.donors,capabilities:t.animalMimic.capabilities,adjustColumns:true,stageLoss:1,
        adaptDamage:true,copySpeed:true,copyTraits:true,copyTech:true,copyAttacks:true,copyText:true,
        note:'Marque quem recebe. A mesa decide os elos, a procedência e o consentimento. Use VB para velocidade ou Especial: texto para uma capacidade narrativa.'});
      else Object.assign(s,{allowLoose:true,allowHolder:true,centimeters:t.metalShape.centimeters,disableGear:false,
        note:'A mesa decide a aura e o tamanho. Descreva a alteração ou escolha um item do portador.'});
    }
    return rows;
  }
  if(kind==='fusion'||kind==='union'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const a=t.animalFusion,nature=kind==='fusion';
      if(nature&&!a)return null;
      const s=rows[n]={prepare:nature?75:45,duration:nature?7:t.duration,unit:nature?'days':t.unit,
        limited:true,reach:1,rm:true,joinEH:nature?a.eh*100:100,joinEF:nature?a.ef*100:100};
      if(nature)Object.assign(s,{targets:a.donors,sumTraits:a.sum,sumSkills:a.sum,grantSkills:true,resistShare:50,
        frenzyRisk:a.frenzy,phobiaCount:a.phobias,stressFA:10,stressGain:1,thresholdEH:50,flashPenalty:-5,flashTime:1,reliefTime:10,exhaustTime:10,
        note:'Marque os participantes da fusão. A mesa decide os vínculos, as fobias e a conduta no frenesi.'});
      else Object.assign(s,{joinKarma:100,shareMagic:true,splitLoss:true,stunValue:-7,stunSeconds:3600,
        note:'Marque um alvo para unir-se a ele ou dois para uni-los. O primeiro mantém a ficha de base. A mesa decide quem controla o ser.'});
    }
    return rows;
  }
  if(['wolf','beasts','instinct'].includes(kind)){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const s=rows[n]={prepare:15,duration:kind==='instinct'?6:1,unit:'hours'};
      if(kind==='wolf'){
        const w=t.lycanthropy;
        if(!w)return null;
        Object.assign(s,{wolfColumn:w.bonus,wolfDamage:w.bonus,wolfEF:w.ef,wolfEH:w.eh,wolfSpeed:w.speed,wolfSenses:1,
          silverHit:10,silverScar:true,wolfArt:n>=5,wolfForce:true,wolfClaw:n>=3,clawHit:12,clawL:3,clawM:0,clawP:-3,
          wolfBite:n>=3,biteHit:16,biteL:1,biteM:0,biteP:-1,wolfRage:String(w.difficulty),wolfCheck:n>=7,wolfRepeat:5,
          mendEF:n>=9?1:0,periodEF:600,mendEH:n>=9?1:0,periodEH:60,note:'O teste orienta a interpretação. A mesa escolhe as ações e o alvo do frenesi.'});
      }else if(kind==='beasts'){
        const [beastName,onColumn,onDamage]=({1:['Urso','def','armor'],5:['Leão','rm','rf'],7:['Rato','subterfugio','manobra'],9:['Águia','conhecimento','influencia']})[n];
        Object.assign(s,{beastName,onColumn,onDamage,note:'Os bônus acompanham a Licantropia Lupina enquanto as duas formas estiverem ativas.'});
      }else{
        Object.assign(s,{animalDefense:n>=9?3:n>=5?2:1,animalColumn:n>=9?6:n>=5?4:2,animalDegrees:n>=9?1:0,animalPrompt:true,animalRestricted:true,
          animalM:true,minM:n>=7?5:n>=5?3:n>=3?1:0,animalS:true,minS:n>=7?5:n>=5?3:0,animalG:true,minG:n>=7?5:0,
          animalC:false,minC:0,animalI:false,minI:0,animalP:false,minP:0,note:'A mesa decide se a habilidade aproveita a adaptação ao ambiente.'});
      }
    }
    return rows;
  }
  if(Object.hasOwn(bodies,kind)){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const personal=kind==='change'||kind==='animal',animal=kind==='animal',mutation=kind==='change';
      const s=rows[n]={prepare:animal?75:kind==='basic'?30:mutation?15:0,permanent:!t.duration,
        duration:t.duration??1,unit:t.unit??'days'};
      if(!personal)Object.assign(s,{limited:true,reach:t.range??base.range,rm:true});
      if(kind==='group')s.targets=t.maxTargets;
      Object.assign(s,{ownerCanEnd:personal,appearance:mutation&&+n===1,fuse:Boolean(t.body?.fused),
        copyMoves:personal,copyTalents:personal,addStats:animal,addVital:animal,addTalents:animal,
        keepFis:kind==='group',onlyPhysical:mutation,
        note:'A mesa escolhe a ficha, o porte, o equipamento e as ações permitidas na nova forma.'});
      if(mutation)s.freeLook=+n===1;
    }
    return rows;
  }
  if(kind==='morph'||kind==='sample'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const morph=kind==='morph',x=morph?t.revisedShape:t.variants?.material?.revisedShape;
      if(!x)return null;
      const s=rows[n]={duration:t.duration,unit:base.unit};
      if(morph)Object.assign(s,{prepare:0,fuse:true,heroPercent:50,scaleStage:true,copyMoves:true,copyTalents:true,
        copyPowers:true,magicMoves:n>=10,switchBody:n>=10,speak:n>=6,castGuide:n>=4,
        note:'A mesa escolhe a ficha, o porte, a caracterização, a amostra e as ações possíveis.'});
      else Object.assign(s,{sightMode:true,prepare:0,rm:true,limited:true,reach:base.range,
        sampleMode:true,sampleTime:15,appearance:+n===1,efficiency:x.efficiency,fuse:n>=4,copyMoves:true,
        concentration:true,breakZero:true,registerSample:true,ritualTime:3600,goldRate:2,chargeGold:false,
        note:'A mesa decide a amostra, o porte e a compatibilidade da forma. Pode usar nome, ID ou UUID de uma ficha acessível.'});
    }
    return rows;
  }
  if(forms.includes(kind)){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const s=rows[n]={prepare:kind==='stone'?n*3600:0,permanent:false,duration:t.duration,unit:t.unit??base.unit};
      if(kind==='fluid'){
        delete s.permanent;
        Object.assign(s,{prepare:15,speak:n>=3,ordinary:true,magicShare:50,shock:1,whip:n>=7,whipColumn:n>=9?12:10,
          whipRange:true,distanceWhip:2,hit100:n>=9?27:23,hit75:n>=9?21:18,hit50:n>=9?15:13,hit25:n>=9?9:8,
          fifth:2,quarter:4,third:6,half:8,note:'A mesa resolve passagens, camuflagem, objetos e a recomposição do corpo.'});
      }
      if(kind==='flex')Object.assign(s,{degreeName:'Escapar',degrees:Number(n),skillName:'Sedução',columns:({1:1,3:2,5:2,7:3,9:4})[n],
        note:'A mesa avalia as contorções e o efeito do espetáculo.'});
      if(kind==='gas')Object.assign(s,{limited:true,reach:base.range,rm:true,panic:t.ehLoss??0,massHint:t.maxWeight??0,
        mist:!!t.immaterialForm,ordinary:true,note:n>=7?'Corpo inteiro. A mesa avalia a movimentação e a percepção.':n>=5?'Membros inteiros.':'Pequenos corpos ou extremidades.'});
      if(kind==='stone')Object.assign(s,{limited:true,reach:1,material:Number(n),ordinary:true,
        note:'A mesa decide o consentimento, o coma, a suspensão de doenças e maldições, a imunidade mágica e o intervalo até o próximo ritual.'});
    }
    return rows;
  }
  if(kind==='dome'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      if(!t.scenePointRange||!t.duration)return null;
      rows[n]={prepare:0,limited:true,reach:t.scenePointRange,duration:t.duration,unit:t.unit,
        domeRadius:({1:5,2:10,4:20,6:40,8:80,10:160})[n],keysMax:({1:1,2:2,4:3,6:4,8:4,10:5})[n],
        keyTime:600,entryTime:15,ratio:5,note:'A mesa conduz o acesso, o portal de saída e a passagem do tempo interno.'};
    }
    return rows;
  }
  if(kind==='celestial'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const v=t.variants;
      if(!v?.venom?.celestialTransfer)return null;
      rows[n]={prepare:150,limited:true,reach:1,allowRM:true,stageBonus:true,extraRM:0,venom:true,rank:v.venom.celestialTransfer.rank,
        disease:!!v.disease,wound:!!v.wound,curse:!!v.curse,spirit:!!v.spirit,
        note:'Marque dois participantes ou apenas o outro se o evocador participar. A troca é permanente. O efeito mantém seu prazo original.'};
    }
    return rows;
  }
  if(kind==='force'||kind==='magnet'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const force=kind==='force',v=t.variants;
      if(force?!v?.move?.telekinesis:!t.scenePointRange)return null;
      const s=rows[n]={prepare:15,rounds:force?base.duration:t.duration,limited:true,reach:force?base.range:t.scenePointRange,rollAura:true};
      if(force)Object.assign(s,{targets:t.maxTargets,rate:5,weigh:true,move:v.move.telekinesis.maxMass,
        drag:v.drag.telekinesis.maxMass,topple:v.topple.telekinesis.maxMass,note:'Mantenha a concentração para controlar o movimento.'});
      else Object.assign(s,{attraction:({1:2,3:3,5:10,7:20,9:50})[n],weigh:true,mass:({1:1,3:5,5:50,7:100,9:150})[n],
        note:'A mesa indica o metal afetado e inclui o peso do portador. O mestre pode marcar os alvos e atraí-los pelo chat.'});
    }
    return rows;
  }
  if(['hydro','breath','ocean'].includes(kind)){
    const rows={},ocean=kind==='ocean',hydro=kind==='hydro';
    for(const [n,t] of Object.entries(base.levels)){
      if(hydro&&!t.hydrotolerance||!t.duration)return null;
      const s=rows[n]={prepare:hydro?0:n*3600,permanent:false,duration:t.duration,unit:t.unit};
      if(hydro)Object.assign(s,{limited:true,reach:base.range,loss:t.hydrotolerance.penalty,noAgility:n==6||n==8,
        sensesWater:n>=4,normalEH:n>=6,note:n==10?'Movimentação livre, inclusive para objetos.':'A mesa decide manobras e manifestações de magia na água.'});
      else if(ocean)Object.assign(s,{waterRadius:({11:50,13:100})[n]??0,waves:n==11?10:0,
        note:({11:'Criar ou desfazer ondas.',13:'Controlar a maré.',17:'Mover grandes volumes de água e alterar correntes.',
          20:'Controlar as águas e criaturas marinhas. A mesa decide os efeitos.'})[n]});
      else Object.assign(s,{gold:Number(n),note:'Respirar em qualquer ambiente, inclusive sob a água e em meio a gases.'});
    }
    return rows;
  }
  if(kind==='plane'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const r=planeDefaults[n];
      if(!r||!t.variants?.create?.mysticPlaneAction)return null;
      rows[n]={prepare:n*3600,lifespan:r.months??r.duration/86400,planeUnit:r.months?'months':'days',
        dimensions:r.dimensions,toll:r.price,metal:r.metal,recital:3,openingCost:true,area:r.area,
        mirrorReach:10,stay:r.stay??0,note:'A mesa decide o que cabe, quem entra e se o espelho é adequado.'};
    }
    return rows;
  }
  if(kind==='rewind'){
    const rows={},names=[];
    for(const [n,t] of Object.entries(base.levels)){
      if(!t.rewind?.max)return null;
      names.push(({1:'atordoamento',2:'sono',4:'veneno',6:'perda dos sentidos',8:'maldição',10:'crítico'})[n]);
      rows[n]={prepare:0,limited:true,reach:base.range,points:t.rewind.max,windowRounds:3,limitHealing:false,resist:true,
        note:'A mesa decide o que pode ser desfeito. Referência deste nível: '+names.join(', ')+'.'};
    }
    return rows;
  }
  if(kind==='trip'){
    const rows={};
    for(const [n,t] of Object.entries(base.levels)){
      const recipe=t.potion,fx=recipe?.effect;
      if(fx?.family!=='pocao-viagem')return null;
      rows[n]={prepare:3600,label:recipe.label,quantity:recipe.quantity,price:recipe.price,batch:recipe.costPerBatch,
        departure:fx.departurePrice/n,seconds:fx.seconds,trance:fx.trance,note:fx.note.replace('O corpo fica em transe por quatro horas. ','')};
    }
    return rows;
  }
  if(kind!=='astral')return base.levels;
  const rows={};
  for(const [n,t] of Object.entries(base.levels)){
    for(const [variant,v] of Object.entries(t.variants??{'':t})){
      const recipe=v.potion,fx=recipe?.effect;
      if(fx?.family!=='pocao-projecao-astral')return null;
      const image=!!fx.astral;
      rows[variant?n+'-'+variant:n]={
        prepare:3600,label:recipe.label,quantity:recipe.quantity,price:recipe.price,batch:recipe.costPerBatch,
        seconds:fx.seconds,trance:fx.trance??true,travel:+n===1?10:image?(+n===3?20:30):15,
        limit:({1:100,3:200,5:500,7:1000,9:0})[n],
        ...(image?{multiple:fx.astral.efMultiple,wake:fx.astral.dazed?1:0,through:n>=5,vertical:n>=7,altitude:1}:
          {start:+n===1?10:0,senses:+n===9?'Todos os sentidos':'Visão, audição e olfato'}),
        note:image?'A mesa movimenta a imagem sem EF. Ao esgotar a EH no cartão, a projeção termina. Apenas magia e armas mágicas a atingem.':'A mesa acompanha o ponto sensorial invisível.'
      };
    }
  }
  return rows;
}
function potionDefinition(rows,trip){
  const levels={};
  for(const [key,s] of Object.entries(rows)){
    const [n,v]=key.split('-'),image=s.multiple!=null;
    const notes=trip?[s.note,s.trance?'O corpo fica em transe.':'Sem transe.',s.departure?'Preparativos para a partida: '+s.departure*n+' M.O. (mesa).':'']:[s.note,image?'Imagem astral.':'Sentidos: '+s.senses+'. Ponto inicial a '+s.start+' m.',
      'Deslocamento de '+s.travel+' m por rodada.',s.limit?'Até '+s.limit+' m do corpo.':'Distância livre.'];
    if(image)notes.push(s.through?'Atravessa paredes.':'Sem atravessar paredes.',
      s.vertical?'Movimento vertical livre.':'Altura de '+s.altitude+' m.',
      s.wake?'Atordoamento ao despertar por '+s.wake+' rodada(s).':'Desperta sem atordoamento.');
    const note=notes.join(' ');
    const effect={kind:'timed-potion',family:trip?'pocao-viagem':'pocao-projecao-astral',seconds:s.seconds,trance:s.trance,note,
      ...(trip?{departurePrice:s.departure*n}:{}),
      ...(image?{astral:{efMultiple:s.multiple,dazed:s.wake>0,wakeRounds:s.wake}}:{})};
    const rule={instant:true,targetMode:'self',shape:'self',resolution:'none',curseTiming:true,preparationTime:s.prepare,
      amountLabel:'Quantidade de doses',amountMin:1,amountMax:s.quantity,note,
      potion:{label:s.label,quantity:s.quantity,price:s.price,currency:'M.O.',costPerBatch:s.batch,effect}};
    if(v){
      const tier=levels[n]??={variants:{}};
      tier.variants[v]={...rule,variantLabel:s.label};
    }else levels[n]=rule;
  }
  return {levels};
}
function rowsFor(item,base){
  const kind=profile(item),rows={},saved=item.getFlag(MODULE_ID,'dimensionSettings');
  const defaults=dimensionDefaults(kind,base,item,saved);
  if(!defaults)return null;
  for(const [n,tier] of Object.entries(defaults)){
    const ward=kind==='ward',anchor=kind==='anchor';
    const s=defaults!==base.levels?tier:{prepare:ward?n*3600:anchor?600:45,permanent:!tier.duration,duration:tier.duration??1,unit:tier.unit??'rounds'};
    if(kind==='image'){
      const i=[1,3,5,7,10].indexOf(+n);
      if(i<0)return null;
      Object.assign(s,{prepare:30,defense:['L1','L3','L4','L5','L6'][i],eh:[10,20,30,40,55][i],limit:[30,30,200,300,500][i],
        test:true,force:5,sleep:3600,note:'A mesa movimenta a imagem. O corpo fica indefeso. Registre o dano na imagem no cartão do chat.'});
    }else if(kind==='hologram'){
      if(base.recordGroup!=='projecao-temporal'||![1,3,5,7,9].includes(+n))return null;
      Object.assign(s,{prepare:150,perKnown:base.pointRangePerKnown,capacity:base.recordLimit,replaceOld:base.replaceOldestRecord,
        cooldown:base.successCooldownDays,cooldownUnit:'days',clip:11-n,audio:n>=7,past:n>=5,present:n>=3,future:n<=3||+n===9,
        playerTime:+n===9,note:'A mesa decide se o acontecimento existiu. É possível rever a cena sem interferir nela.'});
    }else if(kind==='warp'){
      if(!tier.distortion)return null;
      const {speed,physical,action}=tier.distortion;
      Object.assign(s,{prepare:0,permanent:false,duration:base.duration,unit:base.unit,targets:tier.maxTargets,
        limited:true,reach:base.range,speed,physical,initiative:physical,combat:physical,action,interval:5,replace:true,
        note:'O aviso no chat indica a mudança de ações. A mesa conduz o turno.'});
    }else if(ward){
      if(!tier.variants?.circulo?.wardRadius)return null;
      Object.assign(s,{radius:tier.variants.circulo.wardRadius,height:100,gold:({11:5,13:10,15:20,17:40,20:60})[n],
        blockSummon:true,blockTransit:true,note:'A mesa confere teto, formas especiais e deslocamento comum.'});
    }else if(defaults===base.levels){
      Object.assign(s,{limited:true,reach:1});
      if(anchor)Object.assign(s,{silver:5*n,distance:0,away:0,rm:true,note:'Escolha o objeto no mapa ou registre o local na ficha. A mesa resolve a recomposição e os obstáculos.'});
      else Object.assign(s,{uses:1,sameRound:true,energy:true,effect:true,story:true,note:'Escolha um acontecimento presenciado. A mesa resolve os efeitos ligados a outras fichas.'});
    }
    for(const [k,x] of Object.entries(s)){
      const v=saved?.[n]?.[k];
      if(typeof v!==typeof x||choices[k]&&!Object.hasOwn(choices[k],v))continue;
      if(typeof v==='number'&&(!Number.isFinite(v)||v<minimum(k)||v>maximum(k)||!decimal.includes(k)&&!Number.isInteger(v)))continue;
      s[k]=v;
    }
    rows[n]=s;
  }
  return rows;
}

export function dimensionRule(item,base){
  if(!base?.levels)return base;
  const rows=rowsFor(item,base),kind=profile(item),levels={};
  if(!rows)return base;
  if(kind==='dissolveFx'){
    for(const [n,s] of Object.entries(rows)){
      const note=['Lado do cubo (cm): minerais '+s.dustStone+', vegetais '+s.dustWood+', animais '+s.dustFlesh+'.',
        'Até '+s.dustRank+' alvo(s).',s.dustArt&&'Desenho com Arte.',s.note].filter(Boolean).join(' ');
      const variants={aura:{variantLabel:'Alvos marcados',targetMode:'targets',shape:'targets',allowMarkedCaster:true,
        maxTargets:s.dustRank,minTargets:1,resolution:s.dustTest?'rm':'none',...(s.dustForce&&s.dustTest?{fixedForce:s.dustForce}:{}),
        ...(s.limited?{range:s.reach}:{}),dustResult:'marked'}};
      if(s.dustLoose)variants.matter={variantLabel:'Objetos sem ficha',targetMode:'self',shape:'self',resolution:'none',
        recordSubject:'Objeto(s) ou trecho atingido',recordChars:180,dustResult:'object'};
      levels[n]={curseTiming:true,preparationTime:s.prepare,variants,note};
    }
    return {levels,instant:true,shape:'self',targetMode:'self',resolution:'none'};
  }
  if(kind==='lifePrice'){
    for(const [n,s] of Object.entries(rows)){
      const price={fx:true,percent:s.sacPercent,karma:s.sacKarma,seconds:bondSeconds(s.duration,s.unit),
        debt:s.sacDebt,coma:s.sacComa,limit:s.sacLimit,gone:s.sacGone,over:s.sacOver};
      const other={targetMode:'targets',shape:'targets',minTargets:1,maxTargets:1,...(s.limited?{range:s.reach}:{})};
      const variants={self:{variantLabel:'Gerar reserva de Karma',freeActivation:true,vitalSacrifice:{...price,mode:'self'}}};
      if(s.sacDonate)variants.karma={...other,variantLabel:'Doar parte ou todo o Karma',freeActivation:true,
        amountMin:1,amountMax:s.sacKarma,amountLabel:'Karma a doar',vitalSacrifice:{...price,mode:'karma'}};
      if(s.sacHeal)variants.ef={...other,variantLabel:'Transferir '+s.sacEF+' EF',vitalSacrifice:{...price,mode:'ef',ef:s.sacEF}};
      levels[n]={duration:s.duration,unit:s.unit,curseTiming:true,preparationTime:s.prepare,variants,
        note:'Sacrifique '+s.sacPercent+'% da EF física. Reserva de '+s.sacKarma+' Karma. '+s.note};
    }
    return {levels,shape:'self',targetMode:'self',resolution:'none',recordSubject:'EF física sem armadura, ou escreva auto'};
  }
  if(kind==='pactFx'){
    const names={1:'Sorte',2:'Favor',4:'Vaidade',6:'Conhecimento',8:'Poder',10:'Vida eterna'};
    for(const [n,s] of Object.entries(rows)){
      const pactFx={price:s.pactGold,cost:{ef:s.pactEF,eh:s.pactEH,rf:s.pactRF,rm:s.pactRM},slots:s.pactSlots,
        seconds:s.pactTimed?bondSeconds(s.pactSpan,s.pactUnit):0,cycle:s.pactCycle,count:s.pactCount,skill:s.pactSkill,
        step:s.pactStep,level:s.pactLevel};
      const make=(key,action='accept')=>({variantLabel:action==='refuse'?'Registrar recusa':(+n===10?'Almas · ':'Confirmar ')+names[key],
        pactAction:action,pactBenefit:+key,recordSubject:'UUID da entidade | '+(+key===8?'UUID da magia':'Pedido')+' | Oferenda',recordChars:300});
      const variants={accept:make(n),refuse:make(n,'refuse')};
      if(+n===10)for(const k of [1,2,4,6,8])variants['soul'+k]=make(k);
      const extra={innatePower:true,recordChars:300,preparationTime:0};
      if(+n===2)variants.release={...extra,variantLabel:'Encerrar favor',pactAction:'release',recordSubject:'Pedido registrado na ficha'};
      if(+n===6||+n===10)variants.knowledge={...extra,variantLabel:'Testar conhecimento',pactAction:'knowledge',recordSubject:'Conhecimento | Habilidade'};
      levels[n]={curseTiming:true,preparationTime:s.prepare,variants,pactFx,note:s.note};
    }
    return {levels,shape:'self',targetMode:'self',resolution:'none'};
  }
  if(kind==='vesselFx'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={duration:s.duration,unit:s.unit,curseTiming:true,preparationTime:s.prepare,
        elementalReceptacle:{seconds:bondSeconds(s.duration,s.unit),column:s.vesselColumn,damage:s.vesselDamage,
          all:s.vesselAll,fee:s.vesselPay?s.vesselFee:0},
        note:'Materiais: '+s.vesselFee+' MP '+(s.vesselPay?'(desconto automático). ':'(controle da mesa). ')+s.note};
    }
    return {levels,shape:'self',targetMode:'self',resolution:'none',recordSubject:'Nome ou ID do objeto carregado na ficha'};
  }
  if(kind==='ritesFx'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={duration:bondSeconds(s.riteSpan,s.riteUnit),unit:'seconds',longDuration:true,curseTiming:true,preparationTime:s.prepare,
        ...(s.limited?{range:s.reach,touchFromEdge:true}:{}),
        bloodRitual:{fx:true,stats:s.riteStats,points:s.riteAdd,slots:s.riteSlots,stage:s.riteStage,cap:s.riteCap},
        note:'Até '+s.riteStats+' atributo(s) com +'+s.riteAdd+' e '+s.riteSlots+' capacidade(s). '+s.note};
    }
    return {levels,shape:'targets',targetMode:'targets',resolution:'none',allowDead:true,minTargets:1,maxTargets:1,
      recordSubject:'Atributos (ex. FOR, AGI) ou nenhum',recordChars:80,recordTrigger:true,recordTriggerWords:80,
      recordTriggerLabel:'Habilidade | Técnica | Memória: descrição (ou nenhuma)'};
  }
  if(kind==='vitalKit'){
    for(const [n,s] of Object.entries(rows)){
      const variants={},cost={gold:s.vitalPay?s.vitalGold:0,ef:s.vitalTake?s.vitalEF:0};
      const note=s.vitalGold+' MO'+(s.vitalPay?' (automático)':' (mesa)')+', '+s.vitalEF+' EF'+(s.vitalTake?' (automático)':' (mesa)')+
        '. Prazo longe da aura: '+s.vitalAway+' dias. '+s.note;
      for(const [i,use] of [s.vitalArm,s.vitalMail,s.vitalHelm,s.vitalShield,s.vitalManual].entries()){
        if(!use)continue;
        const name=['Arma','Armadura','Elmo','Escudo','Registrar na mesa'][i];
        const extra=i===0?'Coluna +'+s.vitalColumn+', dano +'+s.vitalDamage:i===4?'A mesa aplica os ajustes':'Defesa +'+s.vitalDef+', absorção +'+s.vitalAbs;
        variants['item'+i]={variantLabel:name,recordSubject:i===4?'Nome do equipamento':'Nome exato ou ID do equipamento na ficha marcada',
          vitalKit:{...cost,name,extra,manual:i===4,weapon:i===0,column:s.vitalColumn,damage:s.vitalDamage,defense:s.vitalDef,abs:s.vitalAbs},
          extraNote:extra};
      }
      levels[n]={duration:s.duration,unit:s.unit,curseTiming:true,preparationTime:s.prepare,variants,note,
        ...(s.limited?{range:s.reach,touchFromEdge:true}:{})};
    }
    return {levels,shape:'targets',targetMode:'targets',allowMarkedCaster:true,resolution:'none',minTargets:1,maxTargets:1};
  }
  if(kind==='mirrorAura'){
    const s=rows[1];
    levels[1]={duration:s.duration,unit:s.unit,curseTiming:true,preparationTime:s.prepare,uses:s.mirrorUses,
      reflection:{level:s.mirrorRank,max:s.mirrorCap},note:s.note};
    return {levels,shape:'self',targetMode:'self',resolution:'none',innatePower:true};
  }
  if(['rootRegen','mudRegen','lavaRegen'].includes(kind)){
    const s=rows[1],core={innatePower:true,levels},level=levels[1]={curseTiming:true,preparationTime:s.prepare,note:s.note};
    const self={targetMode:'self',shape:'self',resolution:'none',nonmagicalPower:true};
    if(kind==='rootRegen'){
      Object.assign(level,s.permanent?{condition:'Regeneração ativa'}:{duration:s.duration,unit:s.unit},
        {affliction:{interval:s.regenTick,recovery:{EF:s.regenEF,EH:s.regenEH}}});
      return {...core,...self,useKey:'mandragora-regeneracao'};
    }
    if(kind==='mudRegen')return {...core,...self,instant:true,mudRegeneration:true,amountLabel:'EF perdida',amountMin:1,amountMax:10000};
    const variants=level.variants={regenerate:{...self,magmaRegeneration:true,variantLabel:'Regenerar ferimento',
      extraNote:'Recuperação após '+s.regenWait+' s.'}};
    for(const k of ['rock','fireball']){
      const rock=k==='rock',n=s[k+'Rank'],uses=s[k+'Quota'];
      variants[k]={targetMode:'placed-area',shape:'circle',includeCaster:s[k+'Own'],targetFilter:s[k+'Ally']?'excludeCompanions':'all',
        resolution:'attack',spellAttack:true,powerLevel:n,powerKey:rock?'magma-rocha':'magma-bola',
        ...(uses?{powerLimit:'day',powerUses:uses}:{}),damage:s[k+'Power'],distance:s[k+'Size'],
        ...(s[k+'Limit']?{range:s[k+'Range']}:{}),variantLabel:(rock?'Rocha Flamejante ':'Bola de Fogo ')+n,
        ...(rock?{criticalKind:'Esmagamento'}:{damageElement:'fire',magmaExplosion:true}),
        extraNote:(uses?uses+' uso(s) ao dia. ':'Sem limite diário. ')+'Raio '+s[k+'Size']+' m, dano máximo '+s[k+'Power']+'.'};
    }
    return {...core,instant:true};
  }
  if(kind==='demonIV'||kind==='demonV')return {innatePower:true,levels:{1:{manualOnly:true,instant:true,note:rows[1].note}}};
  if(['scarletBook','sidheBook','purpleBook','imperialBook'].includes(kind)){
    const s=rows[1],species={scarletBook:'scarlet',sidheBook:'sidhe',purpleBook:'purple',imperialBook:'imperial-fire'}[kind];
    const mode=(action,variantLabel)=>({variantLabel,creatureRepertoire:{species,action,settings:s}});
    const variants={quota:mode('quota','Consultar repertório'),
      prepare:{...mode('prepare','Preparar seleção'),preparationTime:s.prepare,recordChars:5000,recordOptional:true,
        recordSubject:species==='scarlet'?'Lista alternativa por cabeça (ex. 1: Amizade@2). Em branco usa o FX':
          'Uma linha por nível (ex. 8: Amizade, Paralisia). Em branco usa o FX'},
      clear:mode('clear','Remover cópias sem alterações')};
    if(s.bookForm)variants.appearance={...mode('appearance','Assumir aparência'),recordSubject:'Nome do token ou UUID da ficha',recordChars:300};
    if(species==='sidhe')variants.restore=mode('restore','Restaurar aparência original');
    levels[1]={variants,curseTiming:true,preparationTime:0,note:s.note};
    return {levels,innatePower:true,nonmagicalPower:true,instant:true,targetMode:'self',shape:'self',resolution:'none'};
  }
  if(['minoRegen','horseMove','dragonHeat','shadowMoves'].includes(kind)){
    const s=rows[1],variants={},level=levels[1]={curseTiming:true,preparationTime:s.prepare??0,note:s.note,variants};
    const self={innatePower:true,nonmagicalPower:true,levels,shape:'self',targetMode:'self',resolution:'none'};
    if(kind==='minoRegen'){
      Object.assign(level,s.permanent?{condition:'Regeneração ativa'}:{duration:s.duration,unit:s.unit});
      for(const [k,variantLabel,EF,EH] of [['active','Em atividade',s.regenEF,s.regenEH],['rest','Em repouso',s.restEF,s.restEH]])
        variants[k]={variantLabel,affliction:{interval:s.regenTick,recovery:{EF,EH}},extraNote:'Recupera '+EF+' EF e '+EH+' EH a cada '+s.regenTick+' s.'};
      return {...self,useKey:'minotauro-regeneracao'};
    }
    if(kind==='horseMove'){
      for(const [k,variantLabel] of Object.entries({fly:'Voar',sprint:'Corrida curta',endurance:'Corrida de fundo',jump:'Salto'}))
        variants[k]={variantLabel,duration:s[k+'Span'],unit:s[k+'Unit'],...(s[k+'VB']?{vbOverride:s[k+'VB']}:{}),
          ...(k==='fly'&&s.horseCooldown?{powerKey:'corcel-demoniaco-voo',powerInterval:s.horseCooldown}:{}),
          ...(k==='jump'?{extraNote:'Altura sugerida de '+s.jumpHeight+' m.'}:{})};
      return {...self,useKey:'corcel-movimento'};
    }
    if(kind==='dragonHeat'){
      const kinds=[s.fireImmune&&'fogo',s.heatImmune&&'calor',s.divineImmune&&(s.fireImmune||s.heatImmune)&&'divino'].filter(Boolean);
      variants.protection={variantLabel:'Consultar proteção natural',extraNote:kinds.length?'Imunidade · '+kinds.join(', '):'Sem imunidade.'};
      return {...self,instant:true};
    }
    for(const [k,variantLabel] of Object.entries({dark:'Pouca luz · −'+s.shadowDark,dim:'Iluminação parcial · −'+s.shadowDim,bright:'Iluminação normal'}))
      variants[k]={variantLabel,shadowBeast:k,nonmagicalPower:true};
    variants.walk={variantLabel:'Caminhar entre as Sombras',shape:'point',scenePoint:true,instant:true,moveCasterDistance:s.shadowMeters,dimensional:true,powerLevel:s.shadowWalk};
    return {...self,nonmagicalPower:false};
  }
  if(kind==='demonDrain'||kind==='astralDrain'){
    const s=rows[1],demon=kind==='demonDrain',variants={};
    const mode={targetMode:'targets',shape:'targets',minTargets:1,maxTargets:1,...(s.limited?{range:s.reach}:{}),
      condition:demon?'Enquanto houver contato':'Até terminar o vínculo',variantLabel:demon?'Dreno vital':'Mordida drenante',
      vitalCreature:{kind:demon?'incubus':'astral',fx:true,reach:s.limited?s.reach:null,roll:s.sipRoll,fa:s.sipFA,interval:s.sipTick,
        ...(demon?{loss:s.sipEH,spill:s.sipRest}:{loss:s.sipKarma,convert:s.sipConvert,lock:s.sipLock,penalty:s.sipPenalty})}};
    variants.drain=mode;
    if(!demon)for(const [i,age] of ['filhote','jovem','adulta','madura','ancestral'].entries())
      variants[age]={variantLabel:'Forma etérea · '+age,condition:'Forma etérea',
        vitalCreature:{kind:'ethereal',age,uses:s.sipUses,span:[s['sipAge'+(i+1)],s['sipScale'+(i+1)]]}};
    levels[1]={variants,curseTiming:true,preparationTime:s.prepare,note:s.note};
    return {levels,innatePower:true,nonmagicalPower:true,targetMode:'self',shape:'self',resolution:'none'};
  }
  if(kind==='duneLeap'||kind==='necroArmor'){
    const s=rows[1],variants={};
    levels[1]={curseTiming:true,preparationTime:s.prepare,note:s.note,variants};
    if(kind==='duneLeap'){
      variants.leap={variantLabel:'Saltar e preparar '+s.duneAttack,shape:'point',scenePoint:true,
        ...(s.limited?{scenePointRange:s.reach}:{}),duneBeastLeap:true};
      return {levels,innatePower:true,shape:'self',targetMode:'self',resolution:'none'};
    }
    variants.armor={variantLabel:'Armadura Elemental '+s.necroPlate,powerLevel:s.necroPlate,
      protectionPool:{kind:'elemental-armor',max:s.necroCap},useKey:'armadura-elemental',duration:s.duration,unit:s.unit,
      ...(s.necroQuota?{powerLimit:'day',powerUses:s.necroQuota,powerKey:'undead-armadura-elemental'}:{}),extraNote:'Absorve '+s.necroCap+' pontos.'};
    variants.vision={variantLabel:choices.necroSight[s.necroSight]+' · constante',nonmagicalPower:true,instant:true};
    variants.touch={variantLabel:s.necroTouch?'Toque Gélido':'Toque Gélido · veja Combate',instant:true,...(s.necroTouch?
      {targetMode:'targets',shape:'targets',resolution:'attack',spellAttack:true,damageElement:'cold',minTargets:1,maxTargets:1,
        fixedForce:s.necroFA,damage:s.necroTouch,...(s.limited?{range:s.reach}:{})}:{extraNote:'Use os valores da aba Combate.'})};
    return {levels,innatePower:true,shape:'self',targetMode:'self',resolution:'none'};
  }
  if(kind==='futureEgg'||kind==='stormMagnet'){
    const s=rows[1],variants={},targets={targetMode:'targets',shape:'targets',minTargets:1};
    const root={levels,innatePower:true,nonmagicalPower:true,shape:'self',targetMode:'self',resolution:'none'};
    levels[1]={variants,curseTiming:true,preparationTime:s.prepare,note:s.note};
    if(kind==='futureEgg'){
      variants.miracle={variantLabel:'Preparar milagre',planindea:'milagre',recordSubject:'Nome da magia@nível',recordOptional:!!s.eggDefault.trim(),extraNote:s.eggDefault};
      variants.vision={...targets,maxTargets:1,variantLabel:'Mostrar o futuro',planindea:'visão',recordSubject:'Profecia ou referência ao registro privado',
        recordChars:800,recordOptional:!s.eggProphecy,...(s.permanent?{condition:s.eggSpan||'A critério da mesa'}:{duration:s.duration,unit:s.unit})};
      variants.egg={variantLabel:'Materializar ovo',planindea:'ovo',recordSubject:'Local onde o ovo será colocado',
        ...(s.eggYear?{powerLimit:'year',powerKey:'planindea-egg'}:{})};
      return root;
    }
    const attack={instant:true,resolution:'attack',spellAttack:true};
    variants.discharge={...targets,...attack,maxTargets:1,variantLabel:'Descarga Elétrica',damage:s.boltPower,fixedForce:s.boltFA,
      ...(s.limited?{range:s.reach}:{}),lightningPower:'discharge',damageElement:'lightning',powerAlias:'Raio Elétrico',powerLevel:s.boltLevel};
    for(const [mode,label,maxMass] of [['move','Mover',s.metalMove],['drag','Arrastar',s.metalDrag],['topple','Tombar',s.metalTopple]]){
      variants['magnet-'+mode]={...targets,variantLabel:'Magnetismo · '+label,lightningPower:'magnet',instant:mode==='topple',
        telekinesis:{mode,maxMass,edited:true,limit:s.metalLimit,speed:s.metalRate,roll:s.metalTest},fixedForce:s.metalFA,
        ...(s.metalCount?{maxTargets:s.metalCount}:{unlimitedTargets:true}),...(s.metalReach?{range:s.metalMeters}:{}),
        duration:s.metalTime,unit:'rounds',extraNote:(s.metalLimit?'Até '+maxMass+' kg. ':'')+(mode==='topple'?'Queda imediata.':s.metalRate+' m por rodada.')};
    }
    variants.burst={...attack,variantLabel:'Chuva de metal',lightningPower:'burst',targetMode:'source-area',shape:'circle',distance:s.stormRadius,
      includeCaster:false,spareAllies:s.stormAlly,damage:s.stormPower,fixedForce:s.stormFA};
    return root;
  }
  if(kind==='bruteSurge'){
    const s=rows[1],bruteTremor={kind:'earthquake',preparation:0,weight:s.quakeLimit,penalty:s.stormPenalty,physicalDifficulty:s.quakePhysical,
      onlyGround:s.quakeGround,acrobatics:[[s.quakeMedium,3],[s.quakeEasy,2]].filter(([kg])=>kg>0),note:s.note};
    levels[1]={curseTiming:true,preparationTime:s.prepare,note:s.note,variants:{
      reduction:{variantLabel:'Definir redução de dano',combatBeast:'reduction',recordOptional:true,recordSubject:'Redução de 0 a 100%. Em branco usa o valor do FX'},
      thermal:{variantLabel:'Alternar visão térmica',combatBeast:'vision'},
      tremor:{variantLabel:'Tremor',combatBeast:'tremor',bruteTremor},
      leap:{variantLabel:'Saltar',combatBeast:'jump',shape:'point',scenePoint:true,...(s.limited?{scenePointRange:s.reach}:{}),bruteTremor},
      ...(s.bruteAlive?{destroyed:{variantLabel:'Confirmar desintegração total',combatBeast:'disintegrated',confirm:'A mestragem confirma a desintegração total.'}}:{})}};
    return {levels,innatePower:true,nonmagicalPower:true,shape:'self',targetMode:'self',resolution:'none'};
  }
  if(kind==='cleanNature'){
    for(const [n,s] of Object.entries(rows)){
      const ward={poison:+s.natureVenom,ill:illnessSet(s.natureIll),hex:s.natureHex};
      const clear={poison:+s.natureClearVenom,ill:illnessSet(s.natureClearIll),hex:s.natureClearHex};
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,...(s.limited?{range:s.reach}:{}),
        natureClean:{ward,clear,stop:s.natureStop},note:[s.note,'Proteção / expulsão · Veneno: '+s.natureVenom+' / '+s.natureClearVenom+
          ' · Doenças: '+s.natureIll+' / '+s.natureClearIll+' · Maldições: '+hexModes[s.natureHex]+' / '+hexModes[s.natureClearHex]+'.'].join(' ')};
    }
    return {levels,targetMode:'touch-choice',resolution:'none',maxTargets:1,useKey:'naturalizar',longDuration:true};
  }
  if(kind==='repeatFx'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={note:s.note,variants:{
        list:{variantLabel:'Consultar resíduos'+(s.limited?' a até '+s.reach+' m':''),reproduceSpell:{action:'list',...s},freeActivation:true},
        reproduce:{variantLabel:'Reproduzir uma evocação',reproduceSpell:{action:'cast',...s},recordChars:160,
          recordSubject:'Código do resíduo ou nome exato da magia',extraNote:s.repeatPrice?'Use o Karma da evocação original.':'Use o Karma escolhido para o efeito.'}
      }};
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none',instant:true};
  }
  if(kind==='sonnetFx'){
    const s=rows[20],need=s.songCost?Math.max(s.songMiss,s.songCrit):0;
    levels[20]={curseTiming:true,preparationTime:s.prepare,duration:s.songCount,unit:'rounds',deathSonnet:s,
      note:[s.note,s.songCount+' estrofe(s). Perda de '+s.songLoss+'% da EH e EF atuais.',s.songFatal&&'Fatal após '+s.songFatal+' falha(s).',
        s.songBreak&&'Interromper o canto é fatal.'].filter(Boolean).join(' ')};
    return {levels,targetMode:'self',shape:'self',resolution:'none',confirm:'Marque somente quem NÃO vai ouvir o canto. Confirme com a mesa.',
      ...(need?{recordChars:100,recordSubject:'Ordem das perdas (mínimo '+need+'): visão, audição, fala'}:{})};
  }
  if(kind==='puppetFx'){
    for(const [n,s] of Object.entries(rows)){
      const puppet={blink:s.puppetBlink,delay:s.puppetWait,dodge:s.puppetDodge,stealth:s.puppetStealth,cast:s.puppetCast,end:s.puppetEnd};
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        ...(s.limited?{scenePointRange:s.reach}:{}),
        illusion:{moving:s.puppetMove,focusMove:false,breakTouch:false,range:s.limited?s.reach:null,puppet},
        note:[s.note,puppet.cast&&'Magias pela projeção até o nível '+puppet.cast+' (mesa). Karma do evocador.',puppet.stealth&&'Ações Furtivas: reduza a dificuldade em '+puppet.stealth+' grau(s).'].filter(Boolean).join(' ')};
    }
    return {levels,shape:'point',scenePoint:true,targetMode:'self',resolution:'none'};
  }
  if(kind==='lureFx'){
    for(const [n,s] of Object.entries(rows)){
      const variants={},profile={edited:true,capture:s.lureRadius,test:s.lureSave!=='none',group:s.lureSave==='group',force:s.lureForce};
      if(s.lureSelected)variants.pessoas={variantLabel:'Atrair ao local',targetMode:'targets',requireTargets:true,minTargets:1,maxTargets:s.lureCap,
        ...(s.limited?{range:s.reach}:{}),arcaneLure:{...profile,mode:'rational',slots:s.lureCap,sleep:false}};
      if(s.lureTrap)variants.animais={variantLabel:s.lureScan?'Atrair quem entrar no raio':'Atrair os marcados à armadilha',
        targetMode:s.lureScan?'self':'targets',requireTargets:!s.lureScan,...(!s.lureScan?{minTargets:1,maxTargets:s.lureSlots}:{}),
        arcaneLure:{...profile,mode:'chosen',sleep:s.lureSleep,slots:s.lureSlots,scan:s.lureScan,radius:s.lureScan?s.lureDistance:null}};
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,variants,
        ...(s.lureTrip?{scenePointRange:s.lurePoint}:{}),note:s.note+' Raio do local '+s.lureRadius+' m.'};
    }
    return {levels,shape:'point',scenePoint:true,resolution:'none',longDuration:true};
  }
  if(kind==='echoGear'){
    const s=rows[1];
    return {...base,levels:{1:{note:s.note,variants:{
      summon:{variantLabel:'Materializar',spectralWeapon:{suffix:s.echoName.trim(),magic:s.echoMagic,dismiss:s.echoDismiss},recordSubject:'Ataque da ficha · nome, ID ou UUID'},
      drop:{variantLabel:'Desfazer',spectralWeapon:'drop'}
    }}}};
  }
  if(kind==='fadeFx'){
    for(const [n,s] of Object.entries(rows)){
      const variants={};
      for(const [v,kind,label,enabled,test] of [['object','item','Objeto na ficha',s.fadeItem,s.fadeItemRM],['scene','prop','Objeto no mapa',s.fadeScene,s.fadeSceneRM],['construct','construct','Criatura marcada',s.fadeBeing,s.fadeBeingRM]]){
        if(!enabled)continue;
        variants[v]={variantLabel:label,phaseOut:{edited:true,kind,kg:s.fadeWeight,reach:s.limited?s.reach:null,test,force:s.fadeForce,
          protect:s.fadeProtect,outgoing:s.fadeOutgoing,incoming:s.fadeIn,access:s.fadeAccess,owner:s.fadeOwner,gloves:s.fadeGloves},
          ...(kind==='item'?{recordSubject:'Objeto na ficha do evocador ou de um portador marcado · nome, ID ou UUID'}:{}),
          note:s.note+' Peso de referência '+s.fadeWeight+' kg.'+(kind==='item'?'':' Marque um alvo no mapa.')};
      }
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,variants};
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none',longDuration:true};
  }
  if(kind==='bodySutra'){
    for(const [n,s] of Object.entries(rows)){
      const loss=[{attribute:'INT',value:-s.sutraInt},{attribute:'AUR',value:-s.sutraAur},{attribute:'RMAG',value:-s.sutraRM}].filter(x=>x.value);
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,resourceMode:'bonuses',
        bonuses:[{attribute:'FIS',value:s.sutraFis},{attribute:'FOR',value:s.sutraFor},{attribute:'RFIS',value:s.sutraRF},...loss],
        ...(s.sutraRecovery&&loss.length?{sutraRecovery:{seconds:bondSeconds(s.sutraTime,s.sutraUnit),bonuses:loss}}:{}),
        note:s.note+(s.sutraRecovery?' As perdas continuam após o término por '+bondSeconds(s.sutraTime,s.sutraUnit)+' s.':'')};
    }
    return {levels,resolution:'none',targetMode:'self',shape:'self',longDuration:true};
  }
  if(kind==='natureGear'){
    for(const [n,s] of Object.entries(rows)){
      const variants={};
      for(const other of s.gearOther?[false,true]:[false]){
        const suffix=other?'Target':'',label=other?' · alvo marcado':' · evocador';
        const config=(name)=>({variantLabel:name+label,shape:other?'targets':'self',targetMode:other?'targets':'self',requireTargets:other,minTargets:other?1:0,maxTargets:1});
        if(s.gearWeapon)variants['weapon'+suffix]={...config('Arma'),armament:{natureGear:true,columnFromEffect:s.gearColumn==='effect',totalFromSpell:s.gearColumn==='total',
          attacks:[{label:'Arma divina',range:s.gearReach?s.gearMeters:null,damage:[s.hit100,s.hit75,s.hit50,s.hit25],element:'magicWeapon'}],consumeOnHit:false}};
        for(const [id,name,show,def,reserve] of [['shield','Escudo',s.gearShield,s.gearDefense,s.gearReserve],['helm','Elmo',s.gearHelm,s.helmDefense,s.helmReserve]]){
          if(show)variants[id+suffix]={...config(name),resourceMode:'bonuses',bonuses:def?[{attribute:'DEF',value:def}]:[],
            ...(reserve?{protectionPool:{kind:'typed-armor',filter:s.gearArmor?'armor':'all',max:reserve,editorMode:true}}:{}),
            note:s.note+' '+name+' · Defesa +'+def+', absorção +'+reserve+'.'};
        }
      }
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,variants,note:s.note};
    }
    return {levels,resolution:'none',longDuration:true};
  }
  if(kind==='spiritGem'||kind==='spiritWander'){
    for(const [n,s] of Object.entries(rows)){
      const mode=base.levels[n].soulRite.mode,gem=mode==='gem',summon=mode==='summon';
      const common={curseTiming:true,preparationTime:s.prepare,resolution:'none',note:s.note};
      if(mode==='sense'||summon){
        levels[n]={...common,targetMode:'self',shape:'self',instant:true,soulRite:{edited:true,mode,
          ...(summon?{test:s.spiritRM,force:s.spiritFA,stay:bondSeconds(s.spiritStay,s.spiritUnit),free:bondSeconds(s.spiritFree,s.freeUnit)}:{})},
          ...(summon?{recordSubject:'Espírito · nome, ID ou UUID'}:{})};
        continue;
      }
      const attributes=['Int','Aur','Car','Per'].filter(k=>s['spirit'+k]).map(k=>k.toUpperCase());
      const types=[['Habilidade','Skills'],['Tecnica_Combate','Arts'],['Combate','Fights'],['Magia','Spells']].filter(([,k])=>s['spirit'+k]).map(([t])=>t);
      const pools=['eh','karma'].filter(k=>k==='eh'?s.spiritEH:s.spiritKarma);
      levels[n]={...common,targetMode:'targets',shape:'targets',minTargets:1,maxTargets:1,...(s.limited?{range:s.reach}:{}),
        ...(s.spiritOpen?{condition:'Até o espírito deixar o corpo'}:{duration:s.duration,unit:s.unit}),
        recordSubject:'Alma · nome, ID ou UUID',soulRite:{mode,edited:true,attributes,types,pools,price:s.spiritCost,debit:s.spiritDebit,maxStage:s.spiritStage},
        note:[s.note,'Estágio de referência '+s.spiritStage+'. Ritual de '+s.spiritCost+(gem?' MP':' MO')+(s.spiritDebit?' com desconto automático.':' com acerto em mesa.')].join(' ')};
    }
    return {resolution:'none',longDuration:true,levels};
  }
  if(kind==='truthFx'){
    for(const [n,s] of Object.entries(rows)){
      const count=s.truthStop==='count';
      levels[n]={curseTiming:true,preparationTime:s.prepare,...(s.limited?{range:s.reach}:{}),
        ...(s.truthStop==='time'?{duration:s.duration,unit:s.unit}:{condition:count?'Até '+s.truthCount+' respostas':'Até terminar a conversa'}),
        sightFx:{truthTest:{remaining:count?s.truthCount:null,rm:s.truthRM,force:s.truthFA,blue:s.truthBlue,red:s.truthRed,green:s.truthIntent?s.truthGreen:null}},
        note:[s.note,'O mestre analisa cada resposta na aba Efeitos da ficha do alvo.'].join(' ')};
    }
    return {levels,resolution:'none',targetMode:'targets',maxTargets:1,longDuration:true};
  }
  if(kind==='courierFx'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
      sightFx:{courier:{phase:'empty',ef:s.courierEF,defense:s.courierDefense,command:s.courierCommand,record:s.courierAudio,
        seconds:bondSeconds(s.courierSpan,s.courierUnit),paid:s.courierRepeat}},
      note:[s.note,'Destino até '+s.courierKm+' km. Altura '+s.courierHeight+' m. VB '+s.courierVB+'.','Grave a mensagem e indique o destino na aba Efeitos.'].join(' ')};
    return {levels,targetMode:'self',resolution:'none',longDuration:true};
  }
  if(kind==='holdSpell'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        holdSpell:{uses:s.holdUses,cap:s.holdCap,seconds:bondSeconds(s.duration,s.unit)},recordSubject:'Preparar objeto',recordChars:400,
        recordFields:[{key:'object',label:'Objeto',maxLength:100},{key:'spell',label:'Magia aprendida ou assimilada',type:'hold'},
          {key:'tier',label:'Nível do efeito retido',type:'holdTier'}],
        note:[s.note,s.holdUses+' liberação(ões).',s.holdCap?'Até o nível '+s.holdCap+'.':'','Custo de referência: '+s.holdSilver+' MP.'].filter(Boolean).join(' ')};
    }
    return {levels,targetMode:'self',resolution:'none',longDuration:true};
  }
  if(kind==='sleight'){
    for(const [n,s] of Object.entries(rows))levels[n]={pointSummary:true,curseTiming:true,preparationTime:s.prepare,
      duration:s.duration,unit:s.unit,...(s.limited?{scenePointRange:s.reach}:{}),matterFx:{allowRM:s.allowRM},
      recordSubject:base.recordSubject,recordOptional:true,recordTrigger:s.allowRM,recordTriggerLabel:'RM do objeto (opcional)',recordTriggerChars:4,
      note:[s.sleightMany?'Um ou mais objetos.':'Um objeto.','Volume de referência: cubo de '+s.sleightSide+' cm de lado.',s.note].join(' ')};
    return {levels,targetMode:'self',scenePoint:true,shape:'point',resolution:'none',longDuration:true};
  }
  if(kind==='beastBorrow'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
      recordSubject:'Uma linha por capacidade: nome, ID ou UUID da ficha | capacidade',recordChars:3200,
      animalMimic:{...s,beast:true,edited:true,rm:false,donors:3200,capabilities:s.beastFree?3200:s.capabilities},
      note:[s.note,s.beastFree?'Capacidades à escolha.':'Até '+s.capabilities+' capacidade(s).',
        'Para copiar a velocidade, use VB. Para descrever uma capacidade, escreva Especial: guelras.'].join(' ')};
    return {levels,resolution:'none',targetMode:'self',longDuration:true};
  }
  if(kind==='callNil'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,uses:s.nilUses,
      ...(s.limited?{range:s.reach}:{}),...(s.nilAll?{unlimitedTargets:true}:{maxTargets:s.nilCount}),condition:base.levels[n].condition,
      note:[s.note,'Referência: '+s.nilLimit+' estágios somados, '+s.reach+' m.'].join(' ')};
    return {levels,targetMode:'targets',resolution:'none'};
  }
  if(kind==='tearsNil'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.nilRounds,unit:'rounds',
      grief:{fx:true,bonus:s.nilColumn,eh:s.nilLife,rounds:s.nilRounds,others:s.nilOthers,again:s.nilReturn,
        mourning:s.nilMourn?bondSeconds(s.nilSpan,s.nilUnit):0,note:s.note},
      note:[s.note,'Marque o adversário. +'+s.nilColumn+' colunas, +'+s.nilLife+' EH por '+s.nilRounds+' rodada(s).'].join(' ')};
    return {levels,targetMode:'targets',shape:'targets',resolution:'none',minTargets:1,maxTargets:1,recordOptional:true,
      recordSubject:'Companheiro perdido (opcional)',recordChars:260};
  }
  if(kind==='gemLife'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
      extendRitual:s.gemRenew,sightFx:{gemLife:true,contactRM:s.gemRM,gemFA:s.gemFA},
      note:[s.note,s.gemRenew?'Renovar soma o prazo ao tempo restante.':'Nova evocação substitui o prazo.',
        'Reconstituição em até '+s.gemRecovery+' dia(s). Materiais: '+s.gemOffering+' MO. Gema: '+s.gemCost+' MO.',
        s.gemRM?'Quando alguém tocar a gema, o mestre pode testar a RM na aba Efeitos.':''].filter(Boolean).join(' ')};
    return {levels,targetMode:'self',resolution:'none',longDuration:true,recordSubject:base.recordSubject,recordOptional:true,useKey:base.useKey};
  }
  if(kind==='relicFx'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
      ...(s.limited?{range:s.reach}:{}),honorBond:{uses:s.relicUses,rounds:s.relicRounds,FOR:s.relicStr,FIS:s.relicBody,AGI:s.relicAgi,
        eh:s.relicEH,ef:s.relicEF,size:s.relicSize,mount:s.relicMount},
      note:[s.note,'Ritual: '+s.relicGold+' MO. Poder por '+s.relicRounds+' rodada(s), '+s.relicUses+' uso(s) por dia.',
        s.relicMount?'Para incluir a montaria, marque-a ao ativar o poder.':''].filter(Boolean).join(' ')};
    return {levels,targetMode:'touch-choice',requireTargets:true,maxTargets:1,resolution:'none',longDuration:true,
      recordSubject:base.recordSubject,recordOptional:true,useKey:base.useKey};
  }
  if(kind==='endureFx'){
    for(const [n,s] of Object.entries(rows)){
      const pace=s.marchFast?'em corrida':'em velocidade normal';
      levels[n]={variants:{
        marcha:{variantLabel:'Viajar '+pace,curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
          targetMode:s.marchMount?'self-and-targets':'self',maxTargets:1,minTargets:0,useKey:'infatigavel-marcha',
          extraNote:[s.note,'Deslocamento '+pace+'.',s.marchMount?'Marque uma montaria se quiser incluí-la.':''].filter(Boolean).join(' ')},
        combate:{variantLabel:'Combate · +'+s.burstPercent+'% de EH',curseTiming:true,preparationTime:s.burstPrepare,duration:s.burstTime,unit:s.burstUnit,
          targetMode:'self',strictTemporaryEH:true,heroicPercent:s.burstPercent,useKey:'infatigavel-combate',extraNote:'EH temporária de '+s.burstPercent+'% da EH máxima.'}
      }};
    }
    return {levels,resolution:'none',targetMode:'self',longDuration:true};
  }
  if(kind==='absorbCopy'||kind==='watchCopy'){
    const watch=kind==='watchCopy';
    for(const [n,s] of Object.entries(rows)){
      const common={fx:true,slots:s.learnSlots,cap:s.learnMax,minutes:s.copyMinutes};
      levels[n]={curseTiming:true,preparationTime:s.prepare,...(s.limited?{range:s.reach}:{}),
        note:s.note+' Até '+s.learnSlots+' magia(s) por '+s.copyMinutes+' min.',
        ...(watch?{trueAssimilation:{...common,uses:s.learnUses,price:s.learnPrice,reach:s.limited?s.reach:null},resolution:'none',duration:s.copyMinutes,unit:'minutes'}:
          {resolution:s.learnRM?'rm':'none',duration:s.learnRounds,unit:'rounds',
            spellAssimilation:{...common,stored:s.learnStore,exact:s.learnMax>0&&s.learnExact,rounds:s.learnRounds,rm:s.learnRM,force:s.learnFA}})};
    }
    return {levels,shape:'targets',targetMode:'targets',minTargets:watch?0:1,maxTargets:1,requireTargets:!watch};
  }
  if(kind==='analogFx'){
    for(const [n,s] of Object.entries(rows)){
      const choices=s.analogTable.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
      levels[n]={curseTiming:true,preparationTime:s.prepare,analogousMiracle:true,
        recordChoices:choices,recordSubject:'Origem e milagre',recordChars:180,
        grantFx:{minutes:s.copyMinutes,uses:s.copyUses,tier:s.copyTier,rest:s.analogRest,next:s.analogNext,choices},
        note:[s.note,'Cópia por '+s.copyMinutes+' min, '+s.copyUses+' uso(s).',s.analogRest?'Recarga em '+s.analogRest+' min.':'Sem recarga.'].join(' ')};
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none',instant:true};
  }
  if(kind==='aidFx'){
    for(const [n,s] of Object.entries(rows)){
      const variants={};
      for(const [context,group] of Object.entries(base.levels[1].variants)){
        const minutes=s[context+'Minutes'],daily=s[context+'Daily'];
        variants[context]={variantLabel:group.variantLabel,uncertainAid:context,preparationTime:s[context+'Delay'],
          grantFx:{minutes,daily,uses:s.copyUses,tier:s.copyTier,table:s[context+'Table'].trimEnd().split(/\r?\n/).map(row=>row.trim())},
          extraNote:'Resposta por '+minutes+' min, '+s.copyUses+' uso(s). '+(daily?daily+' oração(ões) por dia.':'Sem limite diário.')};
      }
      levels[n]={curseTiming:true,variants,note:s.note};
    }
    return {levels,variableEffectLevel:true,aidByLevel:true,targetMode:'self',shape:'self',resolution:'none'};
  }
  if(kind==='ascendFx'){
    const s=rows[1];
    return {innatePower:true,targetMode:'targets',shape:'targets',maxTargets:1,requireTargets:true,resolution:'none',instant:true,
      recordSubject:'Magia ou poder | nível original | Karma a gastar (opcional)',
      levels:{1:{curseTiming:true,preparationTime:s.prepare,ascension:true,ascendFx:s,
        note:[s.note,'+'+s.ascGain+' nível(is).',s.ascUses?s.ascUses+' uso(s) por dia.':'Sem limite diário.',s.ascToday?'Até o fim do dia.':s.ascMinutes+' min.'].join(' ')}}};
  }
  if(kind==='retryFx'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,persistenceBonus:s.retryColumn,retryFx:s,
      note:[s.note,'Até '+s.retryCount+' nova(s) tentativa(s). Ajuste de '+s.retryColumn+' colunas. Dificuldade +'+s.retryStep+' por tentativa.'].join(' ')};
    return {targetMode:'self',shape:'self',resolution:'none',instant:true,recordSubject:'Habilidade | dificuldade inicial de 1 (Rotineiro) a 7 (Impossível)',levels};
  }
  if(kind==='martyrFx'){
    for(const [n,s] of Object.entries(rows)){
      const damage=[s.mart25,s.mart50,s.mart75,s.mart100];
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        martyrdom:{fx:true,radius:s.martArea,damage,allies:s.martAllies,karma:s.martKarma,column:s.martColumn,ward:s.martFear,passive:s.martPassive},
        note:[s.note,s.martAllies?'Raio de '+s.martArea+' m.':'Só o evocador.', 'Bônus de dano de 25% a 100%: '+damage.join(' / ')+'.'].join(' ')};
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none',recordSubject:'Ataque',recordChars:500,longDuration:true};
  }
  if(kind==='returnFx'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:s.prepare,...(s.limited?{range:s.reach}:{}),
        deathRite:{kind:'martyr',fx:true,loss:s.returnLoss,period:s.returnPeriod,min:s.returnMin,pool:s.returnPool},
        note:[s.note,s.returnYears?'Referência de tempo desde a morte: até '+s.returnYears+' ano(s).':'Sem prazo.',
          'Retorna com '+s.returnPool+'% de EF. Perde '+s.returnLoss+' estágio(s) a cada '+s.returnPeriod+' dias.'].join(' ')};
    }
    return {levels,targetMode:'targets',shape:'targets',requireTargets:true,maxTargets:1,resolution:'none',instant:true};
  }
  if(kind==='battleFx'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,note:s.note,variants:{
        pledge:{variantLabel:'Evocar Última Batalha',preparationTime:s.prepare,
          lastBattle:{action:'prepare',eh:s.battleEH,ef:s.battleEF,column:s.battleAttack,damage:s.battleHit,
            wake:s.battleWake,fall:s.battleFall,extra:s.battleExtra},
          extraNote:'Com EF de '+s.battleWake+' ou menos, retorna com '+s.battleEH+' EH, '+s.battleEF+' EF, ataque +'+s.battleAttack+' e dano +'+s.battleHit+'.'},
        finish:{variantLabel:'Encerrar a Última Batalha',lastBattle:{action:'finish'},freeActivation:true,preparationTime:0,
          extraNote:'Encerra o retorno e marca a morte na ficha. Não custa Karma.'}
      }};
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none'};
  }
  if(kind==='oathFx'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:s.prepare,oathFx:s,amountDefault:s.oathSpan,unit:s.oathUnit,
        amountLabel:'Até o fim do evento · '+units[s.oathUnit],amountMin:1,amountMax:Math.floor(365*86400/({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.oathUnit]),
        ...(s.oathArea?{shape:'circle',targetMode:'source-area',distance:s.oathSize,includeCaster:s.oathCaster}:
          {shape:'targets',targetMode:'touch-choice',requireTargets:true,maxTargets:s.oathPeople,...(s.limited?{range:s.reach}:{})}),
        note:[s.note,s.oathRoll?'Resolver RM quando o mestre indicar a tentativa.':'O mestre confirma a paralisia sem RM.'].join(' ')};
    }
    return {levels,resolution:'none',duration:1,durationFromAmount:true,honorOath:true,recordSubject:'Evento futuro',recordOptional:true};
  }
  if(kind==='bloodInk'){
    for(const [n,s] of Object.entries(rows)){
      const kinds=[s.bloodH&&'H: Nome',s.bloodT&&'T: Nome',s.bloodG&&'G: Código'].filter(Boolean);
      levels[n]={curseTiming:true,bloodFx:s,note:s.note,variants:{
        inscribe:{variantLabel:'Criar tatuagem',heroicBlood:'inscribe',duration:s.bloodSpan,unit:s.bloodUnit,
          preparationTime:s.prepare,recordSubject:'Nome ou ID do token escolhido na cena'},
        activate:{variantLabel:'Ativar tatuagem',heroicBlood:'activate',duration:s.duration,unit:s.unit,preparationTime:s.bloodDelay,
          recordSubject:'Separe com ponto e vírgula. '+kinds.join(', '),recordChars:500,
          extraNote:'Até '+s.bloodCount+' capacidade(s). Nível '+(s.bloodRank||'igual ao estágio do evocador')+'.'}
      }};
    }
    return {levels,shape:'self',targetMode:'self',resolution:'none',longDuration:true};
  }
  if(kind==='heroGlory'){
    for(const [n,s] of Object.entries(rows)){
      const level=levels[n]={curseTiming:true,preparationTime:s.prepare,...(s.limited?{range:s.reach}:{}),
        duration:s.duration,unit:s.unit,note:s.note,gloryFx:s};
      if(n==='1')level.variants={
        unarmed:{variantLabel:'Desarmado contra adversário armado',extraNote:'Ataque +'+s.gloryUnarmed+', desarmar +'+s.gloryGrade+' grau(s).'},
        down:{variantLabel:'Caído contra adversário em pé',extraNote:'Ataque +'+s.gloryProne+'.'},
        both:{variantLabel:'Desarmado e caído',extraNote:'Aplicar os dois ajustes.'}
      };
      else if(n==='2')level.variants={
        blind:{variantLabel:'Sem visão',extraNote:'Ataque +'+s.gloryBlind+', dano +'+s.gloryHit+'.'},
        held:{variantLabel:'Imobilizado',extraNote:'Soltar-se +'+s.gloryGrade+' grau(s).'},
        both:{variantLabel:'Sem visão e imobilizado',extraNote:'Aplicar os dois ajustes.'}
      };
      else Object.assign(level,{amountLabel:'Quantidade de oponentes',amountDefault:1,amountMin:1,amountMax:1000000});
    }
    return {levels,shape:'targets',targetMode:'self-or-one',requireTargets:false,maxTargets:1,resolution:'none',useKey:'gloria-heroica-fx'};
  }
  if(kind==='damageCover'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:s.prepare,...(s.limited?{range:s.reach}:{}),duration:s.duration,unit:s.unit,damageCover:s,
        maxTargets:s.coverMany,note:[s.coverPool+' pontos por alvo. O evocador perde EH e depois EF.',
          s.coverCut>0&&'Dano transferido reduzido em '+s.coverCut+'%.',s.coverCrit&&'Inclui críticos.',s.note].filter(Boolean).join(' ')};
    }
    return {levels,shape:'targets',targetMode:'targets',minTargets:1,requireTargets:true,resolution:'none',useKey:'cobertura-fx'};
  }
  if(kind==='unbroken'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,unbroken:s,
        note:[s.bodySteps>0&&'Crítico −'+s.bodySteps+' cor(es).',s.bodyImmune&&'Sem consequências adicionais.',
          s.bodyFirst&&'Crítico na EH e excedente na EF.',s.bodySave&&'De 0 a −'+s.bodyLimit+' EF, mantém '+s.bodyKeep+' EF.',
          s.bodyOnce&&'Termina ao proteger pela primeira vez.',s.note].filter(Boolean).join(' ')};
    }
    return {levels,shape:'self',targetMode:'self',resolution:'none',useKey:'corpo-indomavel-fx'};
  }
  if(kind==='ironBones'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:s.prepare,...(s.limited?{range:s.reach}:{}),duration:s.duration,unit:s.unit,ironBones:s,
        note:[s.boneEF+' EF a cada '+s.boneHeight+' m completos de queda.',s.boneSkip&&'Sem torções ou fraturas na queda.',
          'Esmagamento −'+s.boneCrush+' · Corte −'+s.boneSlash+'.',s.boneImmune&&'Sem crítico de esmagamento.',
          s.boneSever&&'Sem desmembramento.',s.note].filter(Boolean).join(' ')};
    }
    return {levels,shape:'targets',targetMode:'targets',minTargets:1,maxTargets:1,requireTargets:true,resolution:'none',useKey:'ossos-de-aco-fx'};
  }
  if(kind==='venomWard'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,venomWard:s,
        note:'RF contra venenos até o tipo '+poisonRanks[s.wardRank]+' · +'+s.wardBonus+'. '+s.note};
    }
    return {levels,shape:'self',targetMode:'self',resolution:'none',useKey:'mitridatismo-fx'};
  }
  if(kind==='hydraPoison'||kind==='hydraSkin'){
    const s=rows[1],venom=kind==='hydraPoison',targetMode=venom?'targets':'self';
    const note=venom?('Tipo '+poisonRanks[s.poisonRank]+' · '+(s.hydraTest?'FA '+s.hydraBase+' + '+s.hydraPlus+' por cabeça além de '+s.hydraHeads:'Sem RF inicial')):
      ('Redução de '+s.shellPercent+'% a partir de '+s.shellStart+' cabeça(s)');
    return {innatePower:true,nonmagicalPower:true,instant:true,resolution:'none',shape:targetMode,targetMode,
      ...(venom?{maxTargets:1,requireTargets:true,hydraVenom:s}:{hydraArmor:s}),amountLabel:'Cabeças ativas',amountMin:1,amountMax:100,amountDefault:s.shellDefault,
      levels:{1:{note:note+'. '+s.note}}};
  }
  if(kind==='primeRoll'){
    for(const [n,s] of Object.entries(rows)){
      const note=[s.note,s.rollLimit+' uso(s).',s.rollStep+' grau(s) fora de falha.',
        'Falha · '+choices.primeTest[s.primeTest]+(s.primeTest==='off'?'':' → '+gradeNames[s.primeColor])+'.'].join(' ');
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,uses:s.rollLimit,primeRoll:s,note};
    }
    return {levels,shape:'self',targetMode:'self',resolution:'none',useKey:'primor-fx'};
  }
  if(kind==='animalInk'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:s.prepare,...(s.limited?{range:s.reach}:{}),
        recordOptional:true,recordSubject:'Inscrição',recordChars:250,
        note:[s.duration+' '+units[s.unit].toLowerCase()+(s.inkScale?' por nível conhecido.':'.'),
          s.inkEF+' EF indisponível por criatura.','Libertação em '+s.inkDelay+' s.',s.note].filter(Boolean).join(' '),
        animalTattoo:{...s,seconds:bondSeconds(s.duration,s.unit)}};
    }
    return {levels,shape:'targets',targetMode:'targets',requireTargets:true,minTargets:1,maxTargets:1,resolution:'none'};
  }
  if(kind==='growthPod'){
    for(const [n,s] of Object.entries(rows)){
      const summary=['Mudança permanente após a adaptação de '+s.duration+' '+units[s.unit].toLowerCase()+'.',
        'Etapa · '+s.podAge+'.',s.podAlpha&&'Alfa · +'+s.podRank+' estágio(s).',
        s.podGiant&&'Gigante · +'+s.podHeight+' m.',s.podGold+' MO '+(s.podPay?'descontadas.':'de referência.'),s.note].filter(Boolean).join(' ');
      levels[n]={curseTiming:true,preparationTime:s.prepare,...(s.limited?{range:s.reach}:{}),note:summary,
        recordSubject:'Nova etapa se diferente da sugerida',recordOptional:true,
        animalGrowth:{edited:true,level:Number(n),alpha:s.podAlpha,giant:s.podGiant,seconds:bondSeconds(s.duration,s.unit),settings:s}};
    }
    return {levels,shape:'targets',targetMode:'targets',minTargets:1,maxTargets:1,resolution:'none'};
  }
  if(kind==='zooGift'){
    for(const [n,s] of Object.entries(rows)){
      const names=v=>v.split(/[,;\n]/).map(snareKey).filter(Boolean);
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,...(s.limited?{range:s.reach}:{}),
        zoophagy:{edited:true,column:s.zooColumn,damage:s.zooDamage,rf:s.zooRF,skills:s.zooSkills,include:names(s.zooNames),skip:names(s.zooSkip)},
        note:'Coluna '+s.zooColumn+', dano '+s.zooDamage+', RF '+s.zooRF+'. Porte · '+choices.zooSize[s.zooSize]+'. Materiais · '+s.zooGold+' MO. '+s.note};
    }
    return {levels,shape:'targets',targetMode:'targets',minTargets:1,maxTargets:1,resolution:'none',allowDead:true};
  }
  if(kind==='beastGift'){
    const earlier=[];
    for(const [n,s] of Object.entries(rows)){
      const text=[s.giftMove&&'VB ×'+s.giftVB,s.giftSight&&'visão de '+s.giftNear+' m a '+s.giftFar+' m',
        s.giftEcho&&'ecolocalização '+s.giftSense+' m',s.giftJump&&'saltos ×'+s.giftLeap,
        s.giftAir&&'apneia '+s.giftBreath+' min',s.giftLand&&'queda −'+s.giftCut+'%'].filter(Boolean).join(' · ');
      const gift={level:+n,text,move:s.giftMove?s.giftVB:1};
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        beastGift:{current:gift,earlier:s.giftCombo?[...earlier]:[]},note:[text,s.note].filter(Boolean).join('. ')};
      if(text)earlier.push(gift);
    }
    return {levels,shape:'self',targetMode:'self',resolution:'none',useKey:'habilidade-animal-fx'};
  }
  if(kind==='totemMail'){
    for(const [n,s] of Object.entries(rows)){
      const sharing=s.mailCount>0;
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        targetMode:sharing?'self-and-targets':'self',shape:sharing?'targets':'self',minTargets:0,maxTargets:s.mailCount,
        ...(sharing&&s.limited?{range:s.reach}:{}),
        animalArmor:{edited:true,absorption:s.mailPool,defense:s.mailDef,category:s.mailType,value:s.mailBase,filter:s.mailFilter,
          other:{absorption:s.mailOther,defense:s.mailPlus,category:s.mailSkin,value:s.mailValue}},
        note:'Absorção '+s.mailPool+(sharing?' · até '+s.mailCount+' companheiro(s) com '+s.mailOther+' cada. ':'. ')+s.note};
    }
    return {levels,resolution:'none',resourceMode:'bonuses',useKey:'couraca-animal'};
  }
  if(kind==='snareTask'){
    for(const [n,s] of Object.entries(rows)){
      const tasks=[[s.snareBuild.trim(),s.snareA],[s.snareSet.trim(),s.snareB]].filter(([,value])=>value!==0);
      const skillDifficulty={names:tasks.map(([key])=>key),column:true,values:Object.fromEntries(tasks.map(([key,value])=>[snareKey(key),value])),
        ...(s.snareAsk?{optional:'Está construindo ou montando esta armadilha?'}:{})};
      levels[n]={curseTiming:true,preparationTime:s.prepare,practiceFx:true,skillDifficulty,condition:s.snareEnd,
        ...(s.snareTitle?{recordSubject:'Identificação da armadilha'}:{}),uses:s.rollLimit,
        note:[...tasks.map(([k,v])=>k+' '+(v>0?'+':'')+v),s.snareTrap?'A mesa aplica '+s.snareTrap+' para destravar.':'',s.note].filter(Boolean).join(' · ')};
    }
    return {levels,shape:'self',targetMode:'self',resolution:'none'};
  }
  if(['practice','juggle','destiny'].includes(kind)){
    const grade=x=>Object.keys(gradeNames).indexOf(x);
    for(const [n,s] of Object.entries(rows)){
      const skillDifficulty={value:s.rollStep,limited:true,minimumColor:grade(s.rollFloor),
        impossibleFrom:s.rollGray==='no'?8:grade(s.rollGray),singleImpossible:s.rollOnce,
        ...(s.rollAll?{all:true}:{names:s.rollNames.split(/[,;\n]/).map(x=>x.trim()).filter(Boolean)}),
        ...(s.rollPrompt?{optional:s.rollQuestion}:{})};
      levels[n]={curseTiming:true,preparationTime:s.prepare,practiceFx:true,uses:s.rollLimit,skillDifficulty,
        ...(s.rollTimer?{duration:s.duration,unit:s.unit}:{condition:'Até gastar os usos'}),
        note:s.note+' '+s.rollLimit+' uso(s). Ajuste de '+s.rollStep+' grau(s). Mínimo · '+gradeNames[s.rollFloor]+'.'};
    }
    return {levels,shape:'self',targetMode:'self',resolution:'none',useKey:kind==='practice'?'aprimorar-habilidades':'graus-fx-'+kind};
  }
  if(kind==='briefing'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.briefTime,militaryBrief:s,
      ...(s.limited?{range:s.reach}:{}),note:'Observação de '+s.briefTime+' s por indivíduo. '+s.note,
      ...(!s.briefCha?{instant:true}:{condition:s.briefTerm,extraNote:'+'+s.briefCha+' em teste de Carisma que use as informações.'})};
    return {levels,shape:'targets',targetMode:'targets',unlimitedTargets:true,resolution:'none'};
  }
  if(kind==='featRite'){
    for(const [n,s] of Object.entries(rows)){
      const rite=(v,times)=>({combatRite:'feat',combatRiteAction:'evoke',featFx:{...v,featMin:s.featMin,featTime:s.featTime,featSkill:s.featSkill,featBlock:s.featBlock,times},
        ...(s.featSkill==='manual'?{}:{recordSubject:'Habilidade da ficha (nome ou ID) | Técnica opcional',recordChars:180}),
        note:choices.featSkill[s.featSkill]+' · ataque a partir de '+s.featMin+'%. '+s.note});
      const level=levels[n]={curseTiming:true,preparationTime:s.prepare};
      if(s.featAlt&&rows[s.featTier]&&s.featTier!==+n)level.variants={
        normal:{...rite(s,1),variantLabel:'Efeito do nível '+n},
        anterior:{...rite(rows[s.featTier],s.featTimes),variantLabel:'Efeito do nível '+s.featTier+' · '+s.featTimes+'× (mesa)'}};
      else Object.assign(level,rite(s,1));
    }
    return {levels,shape:'self',targetMode:'self',resolution:'none'};
  }
  if(kind==='totemVoice'){
    const s=rows[1];
    return {levels:{1:{curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,note:s.note}},
      targetMode:'self',shape:'self',resolution:'none',innatePower:true,useKey:'elo-animal-tessaldariano',
      ...(s.totemLimit?{powerLimit:'day',powerUses:s.totemUses,powerKey:'elo-animal-tessaldariano'}:{})};
  }
  if(kind==='windBreath'){
    const s=rows[1];
    const branch=(variantLabel,hold,carry,knockdown)=>({variantLabel,
      gust:{selectInRay:true,mode:s.windMode,hit:s.windHit,hold,carry,knockdown,
        far:s.windFar,near:s.windNear,long:s.windLong,short:s.windShort,impact:s.windImpact},
      note:'Faixa de '+s.windLength+' × '+s.windWidth+' m. '+choices.windMode[s.windMode]+'. '+s.note});
    levels[1]={curseTiming:true,preparationTime:s.prepare,distance:s.windLength,width:s.windWidth,variants:{
      comum:branch('Aedra comum',s.windHold,s.windLoad,s.windFall),
      'tres-cabecas':branch('Aedra de três cabeças',s.windExtraHold,s.windExtraLoad,s.windExtraFall)}};
    return {levels,innatePower:true,nonmagicalPower:true,targetMode:'oriented-area',shape:'ray',areaMarked:true,resolution:'none',instant:true};
  }
  if(kind==='windLine'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,distance:s.windLength,width:s.windWidth,
      gust:{selectInRay:true,mode:s.windMode,hit:s.windHit,hold:s.windHold,carry:s.windLoad,knockdown:s.windFall,
        far:s.windFar,near:s.windNear,long:s.windLong,short:s.windShort,impact:s.windImpact},
      note:'Faixa de '+s.windLength+' × '+s.windWidth+' m. '+choices.windMode[s.windMode]+'. '+s.note};
    return {levels,targetMode:'oriented-area',shape:'ray',areaMarked:true,resolution:'none',instant:true};
  }
  if(kind==='marksman'){
    for(const [n,s] of Object.entries(rows)){
      const variants={};
      const profile={hit:s.bowAccurate,surprise:s.bowSurprise,disarm:s.bowDisarm,min:s.bowMinimum,lodge:s.bowLodge,
        penalty:s.bowPenalty,bleed:s.bowBleed,full:s.bowFull,extra:s.bowExtra,loss:s.bowLoss,critical:s.bowCritical,factor:s.bowFactor,drop:s.bowDrop};
      const common={recordSubject:'Nome ou ID do ataque na ficha',recordChars:180,combatRite:'archery'};
      if(s.bowQuiet)variants.aim={...common,variantLabel:'Tiro concentrado · um uso',combatRiteAction:'aim',combatRiteRounds:s.bowTime,
        archeryFx:{...profile,note:'Concentração sugerida · '+s.bowAim+' rodada(s). '+(s.bowSurprise?'Surpresa · '+s.bowWait+' rodada(s). ':'')+s.note}};
      if(s.bowBattle)variants.combat={...common,variantLabel:'Combate · '+s.bowTerm+' rodada(s)',combatRiteAction:'evoke',
        combatRiteRounds:s.bowTerm,archeryFx:{...profile,note:s.note}};
      const level={curseTiming:true,preparationTime:s.prepare,note:s.note};
      if(Object.keys(variants).length===1)Object.assign(level,Object.values(variants)[0]);
      else level.variants=variants;
      levels[n]=level;
    }
    return {levels,shape:'self',targetMode:'self',resolution:'none'};
  }
  if(['agileStrike','pounce','mastery'].includes(kind)){
    for(const [n,s] of Object.entries(rows)){
      const level=levels[n]={curseTiming:true,preparationTime:s.prepare,note:s.note};
      if(kind==='pounce'){
        if(s.limited)level.range=s.reach;
        level.variants={};
        for(const [situation,variantLabel] of Object.entries({normal:'Sem surpresa',partial:'Surpresa parcial',total:'Surpresa completa'})){
          const followups=situation==='normal'?s.pouncePlain:s.pounceRepeat;
          level.variants[situation]={variantLabel,ambush:{edited:true,situation,followups,window:s.pounceTime,priority:s.pounceFirst,tech:s.pounceTech,
            column:s.pounceMod,direct:s.pounceEF,morale:+s.pounceFear,allyMorale:+s.pounceGroup,hit:s.pounceHit,stop:s.pounceStop,note:s.note}};
        }
        continue;
      }
      Object.assign(level,{duration:s.duration,unit:s.unit});
      if(kind==='agileStrike'){
        level.secondStrike={label:'Destreza Animal',enabled:s.extraHit,column:s.strikeColumn,degree:s.strikeGrade,breakOnFail:s.strikeEnd};
        level.note=[s.extraHit?'Segundo golpe · colunas '+s.strikeColumn+', níveis '+s.strikeGrade+'.':'',s.note].filter(Boolean).join(' ');
      }else{
        const mastery={column:s.masteryLevel,cap:s.masteryStage};
        Object.assign(level,{recordSubject:'Nome ou ID do ataque na ficha',recordChars:180,mastery,
          note:[choices.masteryClass[s.masteryClass]+'. Ajuste de nível '+s.masteryLevel+'.',s.note].join(' ')});
        if(s.masteryMake)level.variants={normal:{variantLabel:'Usar o ataque da ficha',mastery},
          improvise:{variantLabel:'Improvisar · dano '+s.masteryDamage,mastery:{...mastery,damage:s.masteryDamage}}};
      }
    }
    return kind==='pounce'?{levels,targetMode:'targets',minTargets:1,maxTargets:1,resolution:'none'}:
      {levels,shape:'self',targetMode:'self',resolution:'none',longDuration:true};
  }
  if(['vitalBoost','spellBoost','teamBoost'].includes(kind)){
    for(const [n,s] of Object.entries(rows)){
      const level=levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        ...(s.limited?{range:s.reach}:{}),...(s.boostCount?{maxTargets:s.boostCount}:{})};
      if(kind==='teamBoost')Object.assign(level,{targetMode:s.boostSelf?'self-and-targets':'targets',minTargets:s.boostSelf?0:1,
        incomingAttackPenalty:s.boostDefense,combatModifier:s.boostCombat,skillModifier:s.boostSkills,
        note:'Combate +'+s.boostCombat+', habilidades +'+s.boostSkills+', atacantes −'+s.boostDefense+'. '+s.note});
      if(kind==='vitalBoost')Object.assign(level,{resourceMode:'bonuses',bonuses:[{attribute:'EF',value:s.boostEF}],
        boostRecover:s.boostRecover,note:'EF atual e máxima +'+s.boostEF+'. '+s.note});
      if(kind==='spellBoost')Object.assign(level,{spellBoost:{column:s.boostMagic,damage:s.boostBase},
        note:'Ataques de magia +'+s.boostMagic+' colunas, dano básico +'+s.boostBase+'. '+s.note});
    }
    return {levels,shape:kind==='spellBoost'?'self':'targets',targetMode:kind==='spellBoost'?'self':kind==='vitalBoost'?'touch-choice':'targets',
      resolution:'none',longDuration:true};
  }
  if(kind==='winter'){
    for(const [n,s] of Object.entries(rows)){
      const note=[s.frostEnd?'Movimento do evocador encerra a área.':'Área fixa.',s.stormPenalty?'−'+s.stormPenalty+' coluna(s).':'',
        s.frostRanged?'À distância, −'+s.frostRanged+'.':'',s.frostRoll&&(s.stormPenalty||s.frostRanged)?'RF reduz a penalidade à metade.':'',
        s.frostEH?'Perda de '+s.frostEH+' EH por rodada.':'',s.frostFire?'Fogo −'+s.frostFire+'%.':'',
        s.frostCold?'Gelo/frio +'+s.frostCold+'%.':'',s.frostPoints?'Gelo/frio +'+s.frostPoints+' de dano.':'',
        s.frostWater?'Água e gelo +'+s.frostWater+'% '+(s.frostConvert?'no dano.':'na rolagem (mesa).'):'',
        s.frostMarked==='normal'?'':'Marcados · '+choices.frostMarked[s.frostMarked]+'.',s.note].filter(Boolean).join(' ');
      const weatherField={kind:'winter',editedWeather:true,preparation:0,penalty:s.stormPenalty,ranged:s.frostRanged,rollRF:s.frostRoll,
        fa:s.terrainFA,marked:s.frostMarked,stopOnMove:s.frostEnd,spareCaster:!s.stormSelf,loss:s.frostEH,fire:s.frostFire,cold:s.frostCold,
        points:s.frostPoints,water:s.frostConvert?s.frostWater:0,note};
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,includeCaster:s.stormSelf,distance:s.radius,weatherField,note};
    }
    return {levels,shape:'circle',targetMode:'source-area',minTargets:0,resolution:'none',longDuration:true};
  }
  if(kind==='toxicPlants'){
    for(const [n,s] of Object.entries(rows)){
      const rank=Object.keys(choices.toxicRank).indexOf(s.toxicRank)+1;
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,...(s.limited?{range:s.reach}:{}),
        terrainZone:{kind:'toxic',editable:true,radius:s.radius,rank,poison:s.toxicRank,detect:s.toxicDetect,identify:s.toxicIdentify,
          marked:s.toxicKnown,owner:s.toxicOwner,roll:s.rm,fa:s.toxicFA},
        note:[s.radius+' m de raio. Veneno tipo '+s.toxicRank+'. Usar Sentidos '+s.toxicDetect+', Venefício '+s.toxicIdentify+'.',
          s.toxicKnown?'Marque antes de evocar quem já conhece o perigo.':'',s.toxicOwner?'Evocador protegido.':'',
          s.rm?'RM a cada entrada.':'Sem RM ao entrar.',s.note].filter(Boolean).join(' ')};
    }
    return {levels,shape:'point',scenePoint:true,targetMode:'self',resolution:'none',longDuration:true};
  }
  if(['slipField','quakeField','pureRain'].includes(kind)){
    const slip=kind==='slipField',quake=kind==='quakeField';
    for(const [n,s] of Object.entries(rows)){
      const field={editedWeather:true,preparation:0,penalty:s.stormPenalty,spareCaster:!s.stormSelf};
      const notes=[];
      if(slip){
        Object.assign(field,{kind:'slippery',side:s.slipSide,defAdjust:s.slipDef,moveLoss:s.slipSpeed,applyVB:s.slipVB,
          slipCheck:s.slipCheck,slipRank:s.slipRank,slipDown:s.slipDown,slipAction:s.slipAction,slipTime:s.slipTime});
        notes.push('Ataque −'+s.stormPenalty+', defesa −'+s.slipDef+', movimento −'+s.slipSpeed+'.');
      }else if(quake){
        const acrobatics=[[s.quakeMedium,3],[s.quakeEasy,2]].filter(([weight])=>weight>0);
        Object.assign(field,{kind:'earthquake',weight:s.quakeLimit,acrobatics,physicalDifficulty:s.quakePhysical,onlyGround:s.quakeGround});
        notes.push(s.quakeLimit?'Abaixo de '+s.quakeLimit+' kg.':'Sem limite de peso.',s.quakePhysical?'Habilidades físicas um grau mais difíceis.':'',
          ...acrobatics.map(([w,d])=>'Acrobacias '+(d===2?'Fácil':'Médio')+' abaixo de '+w+' kg.'));
      }else{
        Object.assign(field,{kind:'ethereal-rain',markedOnly:s.stormMarked,rollRM:s.rm,dispel:s.stormDispel});
        notes.push(s.stormMarked?'Penalidade nos marcados.':'Penalidade em toda a área.',s.rm?'Com RM.':'Sem RM.',s.stormDispel?'Desfaz magias de nível inferior ao Karma gasto.':'');
      }
      if(!slip&&s.stormPenalty)notes.push('Penalidade de '+s.stormPenalty+' coluna(s).');
      field.note=[...notes,s.note].filter(Boolean).join(' ');
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,includeCaster:s.stormSelf,
        distance:slip?s.slipSide/2:s.radius,...(slip&&s.limited?{range:s.reach}:{}),weatherField:field,note:field.note};
    }
    return {levels,shape:'circle',targetMode:slip?'placed-area':'source-area',minTargets:0,resolution:'none',longDuration:true};
  }
  if(['shapeEarth','shapeWater','clay','mudPool','crystalWall'].includes(kind)){
    for(const [n,s] of Object.entries(rows)){
      const t=levels[n]={pointSummary:true,curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        ...(s.limited?{scenePointRange:s.reach}:{}),recordOptional:true,recordChars:100};
      const parts=[];
      if(kind==='clay'){
        Object.assign(t,{matterFx:{allowRM:s.allowRM},recordSubject:'Objeto a moldar',recordTrigger:s.allowRM,
          recordTriggerLabel:'RM do objeto mágico (opcional)',recordTriggerChars:4});
        for(const [k,material] of [['woodBulk','Madeira'],['metalBulk','Metal'],['rockBulk','Rocha']])if(s[k])parts.push(material+': '+s[k]+' m³.');
      }else if(kind==='shapeEarth'){
        t.recordSubject='Terra ou pedra a moldar';
        parts.push(s.bulk+' m³ por rodada.',s.stoneLoss?'Ao fundir terra em pedra: '+Number((s.bulk*(100-s.stoneLoss)/100).toFixed(4))+' m³ após a redução de '+s.stoneLoss+'%.':'',
          s.focusHold?'Encerre ao perder a concentração.':'');
      }else if(kind==='crystalWall'){
        t.recordSubject='Centro da parede';
        t.materialAction={limit:s.wallBreak,width:s.wallWidth,angle:s.wallAngle,block:s.blockWalk};
        parts.push(s.wallWidth+' m × '+s.height+' m. Defesa '+s.defense+'.',s.wallBreak?'Quebra com '+s.wallBreak+' ou mais em um único golpe.':'',
          s.blockWalk?'Parede de movimento no mapa a '+s.wallAngle+'°.':'A passagem é controlada pela mesa.');
      }else{
        if(kind==='shapeWater'){
          t.recordSubject='Líquido e local';
          parts.push(s.bulk+' m³.',s.liftKg?'Carga de '+s.liftKg+' kg.':'',s.airTurns?'Inconsciência após mais de '+s.airTurns+' rodadas sem respirar.':'');
        }else{
          t.recordSubject='Centro da poça';
          parts.push('Raio de '+s.radius+' m e profundidade de '+s.poolDepth+' cm.',s.sink?'A mesa decide quem afunda e fica preso.':'');
        }
        if(s.skillOffer){
          t.materialAction={skill:s.testOf.trim(),difficulty:s.testAt.trim()};
          parts.push(s.testOf+' ('+s.testAt+').');
        }
      }
      t.note=[...parts,s.note].filter(Boolean).join(' ');
    }
    return {levels,targetMode:'self',resolution:'none',scenePoint:true,shape:'point',longDuration:true};
  }
  if(['gateZone','dryLand','climate','worldTree'].includes(kind)){
    for(const [n,s] of Object.entries(rows)){
      const tree=kind==='worldTree';
      levels[n]={pointSummary:true,curseTiming:true,preparationTime:s.prepare,...(s.limited?{scenePointRange:s.reach}:{}),
        ...(s.permanent?{condition:tree?'Enquanto a árvore existir':'Até desfazer o efeito'}:{duration:s.duration,unit:s.unit}),
        ...(tree&&s.treeKarma?{uses:1,karmaFromUse:s.treeKarma,useRechargeSeconds:s.treeDelay}:{}),
        ...(s.groveRM?{vineRoll:true,vineForce:s.groveForce,gateRoll:true}:{}),
        note:[s.radius?'Raio de '+s.radius+' m.':'',s.gateRank?'Estágio de referência: '+s.gateRank+'.':'',
          s.fieldGold?'Materiais: '+s.fieldGold+' MO (manual).':'',s.dryLoss?'Redução vegetal de '+s.dryLoss+'%.':'',
          s.drySand?'Solo infértil e arenoso.':'',s.ecosystem?s.ecosystem+' ha, de '+s.lowTemp+' a '+s.highTemp+' °C.':'',
          tree?'Diâmetro de '+s.treeWidth+' m e altura de '+s.height+' m.':'',s.treeKarma?'Reserva: '+s.treeKarma+' Karma.':'',s.note].filter(Boolean).join(' ')};
    }
    return {levels,targetMode:'self',resolution:'none',scenePoint:true,shape:'point',recordSubject:base.recordSubject,recordOptional:true,recordChars:200,longDuration:true};
  }
  if(kind==='stoneSoul'||kind==='plantLink'){
    for(const [n,s] of Object.entries(rows)){
      const point={pointSummary:true,curseTiming:true,preparationTime:s.prepare,...(s.limited?{scenePointRange:s.reach}:{}),
        ...(s.permanent?{condition:'Até desfazer o vínculo'}:{duration:s.duration,unit:s.unit})};
      if(kind==='stoneSoul'){
        levels[n]={...point,rockFx:{car:s.rockCar?s.rockValue:null,rm:s.rockRM},
          note:[s.rockLength?'Escavação até '+s.rockLength+' m.':'',s.rockCar?'Carisma fixado em '+s.rockValue+'.':'',
            s.rockRM?'Ajuste de RM: '+s.rockRM+'.':'',s.note].filter(Boolean).join(' ')};
      }else{
        levels[n]={...point,recordGroup:base.recordGroup,recordLimit:s.groveSlots||Number.MAX_SAFE_INTEGER,replaceOldestRecord:s.replaceOld,
          vineRoll:s.groveRM,vineForce:s.groveForce,
          note:[s.groveSlots?'Regiões: '+s.groveSlots+'.':'',s.groveDanger?'Sente quando a região está ameaçada.':'',
            s.groveObject?'Percebe quem moveu o objeto e sua localização.':'',s.note].filter(Boolean).join(' ')};
      }
    }
    return {levels,targetMode:'self',resolution:'none',scenePoint:true,shape:'point',recordSubject:base.recordSubject,recordOptional:true,recordChars:200,longDuration:true};
  }
  if(kind==='huntTrack'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        resolution:s.rm?'rm':'none',...(s.limited?{range:s.reach,touchFromEdge:s.reach<=1}:{}),
        markProfile:{kind:'hunt',range:s.trackRange||null,direction:s.trackDirection,detail:s.huntDetail,near:s.huntNear||null},
        note:[s.huntGlow?'Brilho noturno até '+s.huntGlow+' m.':'',s.note].filter(Boolean).join(' ')};
    }
    return {levels,casterEffect:true,shape:'targets',targetMode:'targets',maxTargets:1,longDuration:true};
  }
  if(kind==='dreamHome'){
    for(const [n,s] of Object.entries(rows)){
      const note=[s.dimensions+'.',s.homePeople?s.homePeople+' ocupantes.':'',s.homeRadius?'Raio exterior de '+s.homeRadius+' m.':'',
        s.homeFood?'Água e alimentação.':'',s.note].filter(Boolean).join(' ');
      const normal={preparationTime:s.prepare,duration:s.duration,unit:s.unit,note};
      const ritual={variantLabel:'Ritual'+(s.homeGold?' · '+s.homeGold+' MO':''),preparationTime:s.homePrep,duration:s.homeTerm,unit:s.homeScale,
        note:[note,s.homePrep?'':'Preparo do ritual pela mesa.',s.homeGold?'Custo manual de '+s.homeGold+' MO.':'',
          s.homeKeys?'Chaves para '+s.homeKeys+' pessoas.':'',s.accessNote].filter(Boolean).join(' ')};
      levels[n]={curseTiming:true,pointSummary:true,...(s.limited?{scenePointRange:s.reach}:{}),
        ...(s.homeRitual?{variants:{comum:{variantLabel:'Evocação comum',...normal},ritual}}:normal)};
    }
    return {levels,targetMode:'self',shape:'point',scenePoint:true,resolution:'none',recordSubject:base.recordSubject,recordOptional:true,recordChars:200,longDuration:true};
  }
  if(kind==='wonderZone'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,
      duration:bondSeconds(s.bondTerm,s.bondScale),unit:'seconds',distance:s.wonderWidth/2,includeCaster:s.wonderSelf,
      areaNoRM:!s.rm,wonderZone:true,...(s.wonderBreak?{affliction:{endOnDamage:true}}:{}),
      note:'Diâmetro de '+s.wonderWidth+' m. '+(s.rm?'RM ao entrar. ':'Sem RM. ')+(s.wonderBreak?'Dano encerra a ilusão para quem o sofreu. ':'')+s.note};
    return {levels,targetMode:'source-area',resolution:'rm',shape:'circle',repeatRM:true,entryOnlyRM:true,rmSuccess:'end',longDuration:true};
  }
  if(kind==='freeTask'||kind==='hauntSite'){
    const task=kind==='freeTask';
    for(const [n,s] of Object.entries(rows)){
      const cost=s.siteSilver?'Materiais: '+s.siteSilver+' MP (manual). ':'';
      const timing={curseTiming:true,preparationTime:s.prepare,...(s.taskForever?{condition:'Até encerrar a missão'}:{duration:bondSeconds(s.bondTerm,s.bondScale),unit:'seconds'})};
      if(task){
        levels[n]={...timing,...(s.limited?{range:s.reach}:{}),maxTargets:s.targets,
          ...(s.taskMode==='choose'?{variants:{propria:{variantLabel:'Sem resistência',resolution:'none'},outra:{variantLabel:'Rolar RM',resolution:'rm'}}}:{resolution:s.taskMode}),
          useKey:'libertacao-missao',recordSubject:'Missão da criatura',recordOptional:true,recordChars:500,
          localBond:{kind:'task',statue:s.taskStatue,lock:s.taskLock,change:s.taskChange},
          note:[s.taskHint,cost,s.taskWords?'Referência: '+s.taskWords+' palavras.':'',s.note].filter(Boolean).join(' ')};
      }else{
        levels[n]={...timing,recordSubject:'Ambiente assombrado',recordOptional:true,
          localBond:{kind:'site',death:s.siteDeath,roll:s.rm,remind:s.siteRemind},
          note:'Até '+s.siteStages+' estágios. '+cost+s.note};
      }
    }
    return {levels,targetMode:task?'targets':'self',resolution:'none',longDuration:true};
  }
  if(['woodSong','woodStep','restoreGrove'].includes(kind)){
    for(const [n,s] of Object.entries(rows)){
      const timing={curseTiming:true,preparationTime:s.prepare};
      const jump={variantLabel:'Transportar-se',instant:true,shape:'point',moveCasterDistance:s.limited?s.reach:Number.MAX_SAFE_INTEGER,note:s.note};
      if(kind==='woodStep'){
        const bonus=s.groveBonus;
        levels[n]={...timing,...(s.groveAction==='jump'?jump:{
          ...(s.permanent?{condition:'Até romper a ligação'}:{duration:s.duration,unit:s.unit}),
          useKey:'natural-fx-tree',blocksMovement:s.groveStill,
          ...(bonus?{skillDifficulty:{name:'Ações Furtivas',value:bonus,...(s.groveOptional?{optional:'Aplicar a camuflagem nesta ação?'}:{})}}:{}),
          note:[choices.groveAction[s.groveAction]+'.',bonus?'Ações Furtivas: reduza a dificuldade em '+bonus+' grau(s).':'',
            s.groveExit?'Reserve '+s.groveExit+' rodada(s) para romper o elo.':'',s.note].filter(Boolean).join(' ')
        })};
      }else if(kind==='woodSong'){
        const observe={variantLabel:'Perceber e falar',...timing,duration:bondSeconds(s.bondTerm,s.bondScale),unit:'seconds',
          blocksMovement:s.groveStill,note:['Raio de '+s.localRadius+' m.',choices.groveVolume[s.groveVolume]+'.',
            s.groveWords?s.groveWords+' palavras por rodada.':'Fala livre.',s.localAll?'Projete a voz para a área, com exclusões a critério da mesa.':'Projete a voz em um ponto.',s.note].join(' ')};
        levels[n]=s.groveTravel?{variants:{observe:{...observe,extraNote:observe.note},
          jump:{...jump,extraNote:jump.note,curseTiming:true,preparationTime:s.grovePrepare}}}:observe;
      }else{
        const variants={};
        if(s.groveSustain)variants.sustentavel={variantLabel:'Floresta sustentável',condition:'Enquanto a região sustentar a floresta'};
        if(s.groveExpiry)variants.prazo={variantLabel:'Acompanhar prazo mínimo',duration:bondSeconds(s.bondTerm,s.bondScale),unit:'seconds'};
        levels[n]={...timing,variants,...(s.localPoint?{shape:'circle',scenePoint:true,distance:s.localRadius}:{}),
          ...(s.localRecord?{recordSubject:'Região e exclusões (opcional)',recordOptional:true}:{}),
          note:'Raio de até '+s.localRadius+' m. '+(s.groveCost?'Materiais ou '+s.groveCost+' MO (manual). ':'')+s.note};
      }
    }
    return {levels,targetMode:'self',resolution:'none',longDuration:true};
  }
  if(kind==='friendship'||kind==='slumber'){
    for(const [n,s] of Object.entries(rows)){
      const rest=s.restDepth?choices.restDepth[s.restDepth]+'. ':'';
      levels[n]={curseTiming:true,preparationTime:s.prepare,...(s.limited?{range:s.reach}:{}),
        maxTargets:s.targets,resolution:s.rm?'rm':'none',asleep:!!s.restIcon,
        ...(s.byFavor?{condition:s.untilFavor}:{duration:bondSeconds(s.bondTerm,s.bondScale),unit:'seconds'}),
        note:rest+s.note};
    }
    return {levels,targetMode:'targets',minTargets:1,longDuration:true};
  }
  if(['natureView','town','trailMap'].includes(kind)){
    for(const [n,s] of Object.entries(rows)){
      const notes=[];
      if(s.townScale){
        notes.push(choices.townScale[s.townScale]+'.');
        if(s.townSecrets)notes.push('A mesa pode pedir Persuasão para obter informações sigilosas.');
      }
      if(s.localRadius)notes.push('Raio de '+s.localRadius+' m.');
      if(kind==='natureView'){
        const senses=[s.localSight&&'visão',s.localHearing&&'audição',s.localSmell&&'olfato'].filter(Boolean);
        if(senses.length)notes.push('Sentidos disponíveis: '+senses.join(', ')+'.');
        if(s.localVoice)notes.push(s.localAll?'Projete a mesma mensagem em vários pontos da região.':'Projete a voz em um ponto da região.');
      }
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:bondSeconds(s.bondTerm,s.bondScale),unit:'seconds',
        ...(s.localPoint?{scenePoint:true,shape:'point'}:{}),
        ...(s.localRecord?{recordSubject:'Local (opcional)',recordOptional:true}:{}),
        note:[...notes,s.note].filter(Boolean).join(' ')};
    }
    return {levels,targetMode:'self',resolution:'none',longDuration:true};
  }
  if(kind==='hawkLink'){
    const s=rows[1],variants={...base.levels[1].variants};
    variants.join={...variants.join,confirm:undefined};
    variants.finish={...variants.finish,confirm:undefined};
    variants.release={hawkBondAction:'release',variantLabel:'Encerrar o elo por acordo'};
    if(!s.hawkEFGift)delete variants.donateEF;
    if(!s.hawkEHGift)delete variants.donateEH;
    if(!s.hawkRevenge)delete variants.finish;
    return {...base,levels:{1:{variants,note:s.note,hawkSettings:{...s,seconds:bondSeconds(s.packTerm,s.packScale)}}}};
  }
  if(kind==='couragePack'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
      ...(s.limited?{range:s.reach}:{}),...(s.packMax?{maxTargets:s.packMax}:{unlimitedTargets:true}),
      couragePack:{caster:s.packCaster,allies:s.packAllies,eh:s.packEH,leave:s.packLeave,loss:s.packGrief?s.packLoss:0,
        seconds:bondSeconds(s.packTerm,s.packScale)},note:s.note};
    return {levels,targetMode:'targets',minTargets:1,resolution:'none',longDuration:true};
  }
  if(kind==='deathBond'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,
      ...(s.soulForever?{condition:'Até restar apenas um vivo'}:{duration:bondSeconds(s.bondTerm,s.bondScale),unit:'seconds'}),
      ...(s.limited?{range:s.reach}:{}),maxTargets:s.bondMax,
      mortalBond:{editable:true,cap:s.bondMax,permanent:s.soulForever,price:s.soulPrice,pay:s.soulPay,daily:s.soulDaily,vision:s.soulVision,reverse:s.soulReverse,cast:s.soulCast},
      note:s.note+' Ritual de '+s.soulPrice+' MO ('+(s.soulPay?'automático':'manual')+').'};
    return {levels,targetMode:'targets',minTargets:1,resolution:'none',longDuration:true};
  }
  if(kind==='lifeBond'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,
      duration:s.riverMonth?calendarMonthsSeconds(s.riverCount):s.duration,unit:s.riverMonth?'seconds':s.unit,
      ...(s.limited?{range:s.reach}:{}),maxTargets:s.bondMax,
      lifeBond:{price:s.bondPay?s.bondPrice:0,ef:s.bondEF,eh:s.bondEH,limit:s.bondBreak,resist:s.bondResist,degree:s.bondDegree,stun:s.bondStun,
        divide:s.bondMagic?s.bondDivide:0},note:s.note+' Materiais: '+s.bondPrice+' MO ('+(s.bondPay?'automático':'manual')+').'};
    return {levels,targetMode:'targets',minTargets:1,resolution:'none',longDuration:true};
  }
  if(kind==='mutualPool'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
      ...(s.limited?{range:s.reach}:{}),mutualPool:{cap:s.mutualMax,out:s.mutualOut,in:s.mutualIn,limited:s.limited,reach:s.reach},note:s.note};
    return {levels,targetMode:'targets',maxTargets:1,minTargets:1,resolution:'none',longDuration:true};
  }
  if(kind==='convertBank'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
      conversionField:{cap:s.convertPoints,direct:s.convertDirect,indirect:s.convertIndirect,overflow:s.convertExtra},note:s.note};
    return {levels,targetMode:'self',resolution:'none',useKey:'conversao-energetica'};
  }
  if(kind==='seedBank'){
    for(const [n,s] of Object.entries(rows)){
      const seconds=s.riverMonth?calendarMonthsSeconds(s.riverCount):s.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.unit];
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:seconds,unit:'seconds',amountMax:s.radius,maxTargets:s.seedFriends,
        karmaSeedBed:{editable:true,seconds,radius:s.radius,balance:s.seedStock,companions:s.seedFriends,dawn:s.seedDawn,delay:s.seedDelay,
          area:s.seedArea,single:s.seedSingle,rest:s.seedRest},note:s.note};
    }
    return {levels,shape:'point',targetMode:'self-and-targets',minTargets:0,resolution:'none',scenePoint:true,amountLabel:'Raio do plantio (m)',amountMin:1,longDuration:true};
  }
  if(kind==='crystalBank'){
    for(const [n,s] of Object.entries(rows))levels[n]={curseTiming:true,preparationTime:s.prepare,condition:'Até o Karma da esfera se esgotar',
      amountMax:s.crystalCap,sphere:{editable:true,capacity:s.crystalCap,decay:s.crystalPeriod,loss:s.crystalLoss,price:s.crystalPay?s.crystalPrice:0,
        best:s.crystalBest,reach:s.crystalFixed?s.crystalReach:0},note:s.note+' Ritual de '+s.crystalPrice+' MO ('+(s.crystalPay?'automático':'manual')+').'};
    return {levels,targetMode:'self',resolution:'none',recordSubject:'Esfera de cristal',recordOptional:true,useKey:'esfera-karmatica',amountLabel:'Karma pessoal a transferir',amountMin:1};
  }
  if(kind==='ganisWater'){
    for(const [n,s] of Object.entries(rows)){
      const variants={};
      for(const [k,label] of [['riverDrought','Seca'],['riverFlood','Inundação'],['riverLevel','Regular o volume']])
        if(s[k])variants[k]={variantLabel:label,extraNote:label+' · '+s.riverArea+'.'};
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.riverMonth?calendarMonthsSeconds(s.riverCount)/86400:s.duration,
        unit:s.riverMonth?'days':s.unit,ganisWater:true,variants,note:s.note};
    }
    return {levels,targetMode:'self',shape:'point',scenePoint:true,recordSubject:'Corpo de água e alteração (opcional)',recordOptional:true,longDuration:true,resolution:'none'};
  }
  if(['exchange','pawn','offering'].includes(kind)){
    for(const [n,s] of Object.entries(rows)){
      const level=levels[n]={curseTiming:true,preparationTime:s.prepare};
      if(kind==='exchange')Object.assign(level,{cambuOffer:s.tradeMode,exchange:{answer:s.tradeAnswer,confirm:s.tradeConfirm},
        recordSubject:s.tradeGive,recordChars:200,recordTrigger:true,recordTriggerWords:50,recordTriggerLabel:s.tradeAsk,
        condition:'Até a resposta de '+s.tradeAnswer,note:s.tradeMode+'. '+s.note});
      if(kind==='pawn')Object.assign(level,{recordSubject:base.recordSubject,recordTrigger:true,recordTriggerLabel:'Peso do objeto em kg',
        amountLabel:'Resgate combinado (MO, 0 = calcular pelo peso)',amountMin:0,amountMax:1000000,
        condition:s.pawnCondition,pawn:{weight:s.pawnWeight,limit:s.pawnLimit,fee:s.pawnFee,mp:s.pawnSilver,mo:s.pawnGold,debit:s.pawnDebit},
        note:[s.pawnLimit?'Limite':'Referência',s.pawnWeight+' kg.',s.pawnFee+' MO pela marca.',s.pawnSilver+' MP/kg recebida(s), '+s.pawnGold+' MO/kg para resgate.',
          s.pawnDebit?'Moedas pela ficha, arredondadas para cima.':'Moedas pela mesa.',s.note].filter(Boolean).join(' ')});
      if(kind==='offering')Object.assign(level,{duration:s.duration,unit:s.unit,
        offering:{price:s.bloodPrice,pay:s.bloodPay,bonus:s.bloodBoost,steps:s.bloodSteps,count:s.bloodCount,block:s.bloodBlock,roll:s.bloodRoll,force:s.bloodForce},
        note:[s.bloodPrice+' EF '+(s.bloodPay?'na ficha.':'pela mesa.'),'+'+s.bloodBoost+(s.bloodSteps?' efeito(s) cadastrado(s)':' nível(is)')+' para '+s.bloodCount+' evocação(ões).',
          s.bloodBlock?'Sem cura mágica de EF enquanto durar.':'',s.note].filter(Boolean).join(' ')});
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none',longDuration:true};
  }
  if(kind==='refuge'){
    for(const [n,s] of Object.entries(rows)){
      const common={curseTiming:true,preparationTime:s.prepare,divination:true};
      const description=[s.refugeRange?'Até '+s.refugeRange+' m.':'',s.refugeArea?'Avaliação em '+s.refugeArea+' m de raio.':'',
        s.refugePeople+' pessoas a pé'+(s.refugeRiders?' ou '+s.refugeRiders+' com montaria.':'.'),
        s.refugeHide?'Detecção por '+s.refugeTrack+' ou '+s.refugeSense+' dificultada em '+s.refugeHide+' grau(s).':''].filter(Boolean).join(' ');
      const cover=s.refugeHide?{difficulty:s.refugeHide,names:[s.refugeTrack,s.refugeSense]}:null;
      levels[n]={note:s.note,variants:{
        refugio:{...common,variantLabel:'Procurar ou avaliar abrigo',instant:true,refugeCover:cover,extraNote:description},
        agir:{...common,variantLabel:'Agir diante de uma calamidade',instant:true,preparationTime:s.refugeQuick,
          extraNote:(s.refugeWords?'Orientação de até '+s.refugeWords+' palavras.':'Orientação completa.')+(s.refugeAvoid?' A atitude evita o dano da calamidade.':'')},
        construir:{...common,variantLabel:'Construir abrigo',refugeCover:cover,extraNote:description+(s.refugeBuild?' Facilita '+s.refugeSurvival+' em '+s.refugeBuild+' grau(s) por '+s.uses+' teste(s).':''),
          ...(s.refugeBuild?{condition:'Até usar na construção',uses:s.uses,refugeConstruction:true,
            skillDifficulty:{name:s.refugeSurvival,value:s.refugeBuild,limited:true,optional:'É um teste para construir o abrigo?'}}:{instant:true})}
      }};
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none',recordSubject:base.recordSubject,recordOptional:true};
  }
  if(kind==='biome'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:s.prepare,...(s.permanent?{condition:'Até encerrar o portal'}:{duration:s.duration,unit:s.unit}),
        ...(s.limited?{scenePointRange:s.reach}:{}),biomeArea:s.ecosystem,
        note:[s.ecosystem+' ha ('+s.ecosystem*10000+' m²).',s.biomes,s.accessNote,s.note].filter(Boolean).join(' ')};
    }
    return {levels,targetMode:'self',shape:'point',scenePoint:true,resolution:'none',recordSubject:base.recordSubject,recordOptional:true,recordChars:200,longDuration:true};
  }
  if(kind==='environment'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:0,naturalPair:s.companionMax,naturalLink:{cap:s.capPair,materials:s.supplyMaterial},
        amountMin:1,amountMax:s.capPair?s.companionMax:100,amountLabel:'Nível da outra magia ('+(s.capPair?'até ':'referência até ')+s.companionMax+')',
        note:[s.supplyMaterial?'Supre ambiente e ingredientes naturais.':'Supre o ambiente natural.',s.note].filter(Boolean).join(' ')};
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none',condition:base.condition,recordSubject:base.recordSubject,recordChars:260};
  }
  if(kind==='shelter'){
    for(const [n,s] of Object.entries(rows)){
      const max=s.shelterCap?s.shelterMax:1000000;
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,limitRange:s.limited,
        ...(s.limited?{range:s.reach}:{}),amountMin:1,amountMax:max,amountLabel:'Raio em metros ('+(s.shelterCap?'até ':'referência até ')+s.shelterMax+')',
        sanctuary:{editable:true,max,people:s.shelterPeople,mounts:s.shelterMounts,quiet:s.shelterQuiet,scent:s.shelterScent,
          sense:s.shelterSense,roll:s.shelterRoll,fa:s.shelterForce,groups:s.shelterGroups,expel:s.shelterExpel,reach:s.limited?s.reach:null},
        note:[s.shelterPeople+' pessoas e '+s.shelterMounts+' montarias.',s.shelterQuiet?'Abafa sons.':'',s.shelterScent?'Contém odores.':'',s.shelterSense?'Sentidos a '+s.shelterSense+' m.':'',s.note].filter(Boolean).join(' ')};
    }
    return {levels,targetMode:'placed-area',shape:'circle',distance:base.distance,resolution:'none',recordSubject:base.recordSubject,recordOptional:true,longDuration:true};
  }
  if(kind==='surfaceAura'){
    for(const [n,s] of Object.entries(rows)){
      const note=[s.auraSize+' m² no total. RM '+s.auraRM+'.',s.auraMO+' MO '+(s.auraPay?'na ficha.':'pela mesa.'),
        s.auraBarrier?'Impede passagem incorpórea.':'',s.auraBreak?'Pode interromper magias ao contato.':'',s.note].filter(Boolean).join(' ');
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.auraMonth?calendarMonthsSeconds(1)/86400:s.duration,unit:s.auraMonth?'days':s.unit,
        surfaceAura:{area:s.auraSize,rm:s.auraRM,gold:s.auraPay?s.auraMO:0,barrier:s.auraBarrier,breakOnContact:s.auraBreak},note};
    }
    return {levels,targetMode:'self',shape:'point',scenePoint:true,resolution:'none',recordSubject:base.recordSubject,recordChars:200,longDuration:true};
  }
  if(kind==='hostileLand'||kind==='divineLand'){
    for(const [n,s] of Object.entries(rows)){
      const level=levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit};
      if(kind==='hostileLand'){
        level.terrainZone={kind:'hostile',editable:true,radius:s.radius,aggressive:s.terrainAggressive,
          present:s.terrainPresent,owner:s.terrainOwner,marked:s.terrainMarked,roll:s.terrainRoll,fa:s.terrainFA,
          difficulties:{sobrevivencia:s.terrainSurvive,'seguir trilhas':s.terrainTrack,'acoes furtivas':s.terrainSneak}};
        level.note=[s.radius+' m de raio.',s.terrainMarked?'Marque os isentos antes de evocar.':'',
          s.terrainRoll?'RF ao entrar.':'Sem RF.','Dificuldades: Sobrevivência +'+s.terrainSurvive+', Seguir Trilhas +'+s.terrainTrack+', Ações Furtivas +'+s.terrainSneak+'.',s.note].filter(Boolean).join(' ');
      }else{
        level.distance=1000*Math.sqrt(s.groundArea/Math.PI);
        level.divineGround={editable:true,area:s.groundArea,repel:s.groundRepel,cap:s.groundCap,roll:s.groundRoll,fa:s.groundFA,
          panic:s.groundPanic,panicUnit:s.groundUnit,destroy:s.groundDestroy,fatal:s.groundFatal,
          boost:s.groundBoost,die:s.groundDie,owner:s.groundOwner,all:s.groundAll};
        level.note=[s.groundArea+' km².',s.groundRepel?'Pânico '+(s.groundRoll?'com RM.':'sem teste.'):'',
          s.groundDestroy?'Destruição só com confirmação do mestre.':'',s.groundBoost?'Dado de magia: '+s.groundDie+'.':'',s.note].filter(Boolean).join(' ');
      }
    }
    return {levels,targetMode:'source-area',shape:'self',scenePoint:kind==='hostileLand',resolution:'none',longDuration:true};
  }
  if(kind==='powerCenter'){
    for(const [n,s] of Object.entries(rows)){
      const test=k=>centerTests[s[k]],max=Math.floor(s.radius);
      const powerCenter={touch:s.centerTouch,discount:s.centerDiscount,sense:s.centerSense,wake:test('centerWake'),
        presence:s.centerPresence,aura:s.centerAura,groups:s.centerClasses,count:test('centerCount'),locate:test('centerLocate'),
        objects:test('centerObjects'),alert:s.centerAlert};
      const note=[s.centerTouch?'Alvos da região ao alcance de toque.':'',s.centerDiscount?'Desconto de até '+s.centerDiscount+' de Karma sobre o total.':'',
        s.centerSense?'Percebe evocações. Percepção para acordar: '+powerCenter.wake+'.':'',
        s.centerPresence?'Presenças com Aura a partir de '+s.centerAura+'. A mesa pode indicar também: '+s.centerClasses+'. Contar: '+powerCenter.count+'. Localizar: '+powerCenter.locate+'.':'',
        s.centerObjects!=='none'?'Notar objetos mágicos: '+powerCenter.objects+'.':'',s.centerAlert?'Sem surpresa completa. A parcial continua possível.':'',s.note].filter(Boolean).join(' ');
      levels[n]={curseTiming:true,preparationTime:s.centerMonth?calendarMonthsSeconds(1):s.prepare,
        ...(s.permanent?{condition:'Até desfazer ou substituir o centro'}:{duration:s.duration,unit:s.unit}),
        amountLabel:'Raio escolhido em metros (até '+max+')',amountMin:1,amountMax:max,powerCenter,note};
    }
    return {levels,targetMode:'self',shape:'point',scenePoint:true,resolution:'none',useKey:'centro-de-poder',longDuration:true};
  }
  if(kind==='blessedField'){
    for(const [n,s] of Object.entries(rows)){
      const note=[s.radius+' m de raio a partir do ponto de evocação.',s.fieldSense||s.fieldAttack&&!s.fieldAll?'Marque os adversários no mapa.':'',s.note].filter(Boolean).join(' ');
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,note,
        blessedField:{radius:s.radius,period:s.fieldPeriod,light:s.fieldLight,heavyRate:s.fieldHeavy,karma:s.fieldKarma,
          bonus:s.fieldAttack,all:s.fieldAll,inside:s.fieldInside,sense:s.fieldSense,medicine:s.fieldMedicine,stable:s.fieldStable,delay:s.fieldDelay,min:s.fieldMin,max:s.fieldMax}};
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none',longDuration:true};
  }
  if(kind==='divineAura'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        divineAura:{penalty:s.divinePenalty,all:s.divineAll,physical:s.divinePhysical,magic:s.divineMagic},
        note:(s.divineAll?'Todos os atacantes. ':'Marque os atacantes afetados antes de evocar. ')+
          'Redução de '+s.divinePenalty+' coluna(s). '+s.note};
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none',longDuration:true};
  }
  if(kind==='manaDome'){
    for(const [n,s] of Object.entries(rows)){
      const amount=Math.ceil((Number(item.actor?.system.estagio)||0)/s.domeDivisor);
      const manaDome={radius:s.radius,sphere:s.domeSphere,self:s.domeSelf,marked:s.domeMarked,bonus:s.domeBonus,
        raise:s.domeRaise?(s.domeStage?amount:s.domeGift):0,lower:s.domeLower?(s.domeStage?amount:s.domeLoss):0,
        checks:s.domeChecks,penalty:s.domePenalty,force:s.domeForce,animated:s.domeBind,summoned:s.domeSummon};
      const note=[s.radius+' m de raio.',s.domeMarked?'Marque quem recebe o bônus de RM.':'',
        s.domeFocus?'A mesa acompanha a concentração.':'',s.note].filter(Boolean).join(' ');
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,manaDome,note};
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none',longDuration:true};
  }
  if(kind==='protectedLand'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        terrainZone:{kind:'inviolable',initial:s.landStart,maxRadius:s.landMax,step:s.landStep,cost:s.landCost,
          percent:s.landSpeed,roll:s.landRoll,testForce:s.landForce,spare:s.landSpare,marked:s.landMarked},
        amountLabel:'Raio desejado (m)',amountMin:s.landStart,amountMax:s.landMax,
        note:'VB a '+s.landSpeed+'%'+(s.landRoll?' ao passar na RF contra '+s.landForce:' sem teste')+'. '+
          (s.landMarked?'Marque quem fica de fora. ':'')+(s.landSpare?'O evocador está isento. ':'')+s.note};
    }
    return {levels,targetMode:'source-area',shape:'self',scenePoint:true,resolution:'none',longDuration:true};
  }
  if(kind==='counterPole'||kind==='ancestorPole'){
    const counter=kind==='counterPole';
    for(const [n,s] of Object.entries(rows)){
      const tier=levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,recordOptional:true,note:s.note};
      if(counter){
        tier.recordSubject='Focus (opcional)';
        tier.counterTotem={reach:s.limited?s.reach:null,cap:s.poleCap,divisor:s.poleDivisor,perRound:s.poleRound,
          blockRecovery:s.poleReserve,span:s.duration+' '+units[s.unit].toLowerCase()};
      }else{
        const seconds=s.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.unit];
        const p=tier.ancestralTotem={kind:s.poleMode,name:choices.poleMode[s.poleMode],radius:s.radius,seconds,gold:s.gold,
          column:s.poleColumn,eh:s.poleEH,surprise:s.poleSurprise,impression:s.poleImpression,alertRange:s.poleTouch,
          initiative:s.poleInit,refuse:s.poleRefuse,delay:s.poleDelay,rm:s.rm,fa:s.poleForce,rolls:s.poleRolls,
          defense:s.poleDefense,penalty:s.polePenalty,floor:s.poleFloor};
        tier.recordSubject='Base (opcional). Mestre pode usar Base | aliados | adversários, com nomes separados por vírgulas';
        tier.recordChars=800;
        tier.distance=s.radius;
        if(s.limited){tier.range=s.reach;tier.areaRangeOnly=true}
        tier.note=p.name+' · raio '+p.radius+' m · '+p.gold+' MO. '+s.note;
      }
    }
    return {levels,targetMode:counter?'self':'placed-area',shape:counter?'self':'circle',resolution:'none',longDuration:true};
  }
  if(kind==='arcaneTrack'||kind==='deathTrack'){
    const arcane=kind==='arcaneTrack';
    for(const [n,s] of Object.entries(rows)){
      const notes=[s.note];
      if(s.trackRecognize)notes.push('Reconhece marcas pelo toque.');
      if(s.trackCreator)notes.push('Identifica o criador pelo toque.');
      if(s.trackHarm)notes.push('Pressente quando o elo sofre algum mal.');
      if(s.trackDream)notes.push('Pode conversar em sonho.'+(s.trackSave?' Teste a RM do sonho em Efeitos.':''));
      if(s.trackFree)notes.push(s.trackFree+' conversa(s) livre(s) por dia, a combinar com a mesa.');
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        resolution:s.rm?'rm':'none',...(s.limited?{range:s.reach,touchFromEdge:s.reach<=1}:{}),
        markProfile:{kind:arcane?'arcane':'marca-da-morte',range:s.trackRange||null,limit:s.trackMax||null,
          detail:s.trackDistance,direction:s.trackDirection,close:s.trackNear,far:s.trackFar},
        ...(s.trackDream&&s.trackSave?{sightFx:{contactRM:true,arcaneDream:true}}:{}),note:notes.join(' ')};
    }
    return {levels,casterEffect:true,shape:'targets',targetMode:'targets',maxTargets:1,longDuration:true};
  }
  if(kind==='steelPaint'||kind==='vitalPaint'){
    for(const [n,s] of Object.entries(rows)){
      const total=Number(item.system.nivel)+(Number(item.system.total?.valorKarma)||0)+(Number(item.actor?.system.atributos?.AUR)||0)+(s.paintCap||0);
      const bonuses=[],notes=[];
      if(s.paintDefense)bonuses.push({attribute:'DEF',value:s.paintDefense});
      if(s.paintEF)bonuses.push({attribute:'EF',value:s.paintEF});
      if(s.paintCost)notes.push('Sacrifício de '+s.paintCost+' EF.');
      if(s.paintFury)notes.push('Com Fúria de Sangue, ignora consequências não fatais de críticos.');
      if(s.paintPain)notes.push('Imune à dor.');
      if(s.paintCheck)notes.push('Contra inconsciência: '+total+' coluna(s) do rito.');
      if(s.paintGuard&&s.paintGuard!=='none')notes.push((s.paintGuard==='mind'?'Mente':'Medo')+' protegida até FA '+total+'.');
      if(s.paintFloor)notes.push('Combate até −'+s.paintFloor+' EF.');
      if(s.paintGrades)notes.push('Dano reduzido em '+s.paintGrades+' grau(s).');
      const paint=kind==='steelPaint'?{steel:true,total,guard:s.paintGuard,pain:s.paintPain,critical:s.paintCritical,armor:s.paintArmor,
        floor:s.paintFloor,grades:s.paintGrades}:{vital:true,cost:s.paintCost,fury:s.paintFury};
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,resourceMode:'bonuses',bonuses,
        paint,note:[...notes,s.note].filter(Boolean).join(' ')};
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none'};
  }
  if(kind==='negateHit'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        negation:{reduction:s.negReduce,pool:s.negPool,breaks:s.negBreak,critical:s.negCritical},
        note:'Reduz '+s.negReduce+' por golpe comum. '+s.note};
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none'};
  }
  if(kind==='antiMark'){
    const aura=Number(item.actor?.system.atributos?.AUR)||0;
    for(const [n,s] of Object.entries(rows)){
      const rm=s.markRM+(s.markRMAura?aura:0),reduction=Math.max(0,s.markReduce+(s.markAura?aura:0));
      const total=Number(item.system.nivel)+(Number(item.system.total?.valorKarma)||0)+aura+s.markBonus;
      levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        antiMark:{reduction,total,mind:s.markMind,equal:s.markEqual,retry:s.markRetry},
        ...(rm?{resourceMode:'bonuses',bonuses:[{attribute:'RMAG',value:rm}]}:{}),
        note:'Reduz '+reduction+' por dano mágico.'+(s.markMind==='none'?'':' Bloqueio mental para total '+(s.markEqual?'até ':'inferior a ')+total+'. ')+
          (s.markRetry?' Nova RM opcional na primeira falha. ':' ')+s.note};
    }
    return {levels,targetMode:'self',shape:'self',resolution:'none'};
  }
  if(kind==='nullify'){
    for(const [n,s] of Object.entries(rows)){
      const variants={},common={curseTiming:true,antiLevel:s.nullLevel,antiBreak:s.nullBreak};
      const note='Anula até o nível '+s.nullLevel+(s.nullBreak?', exceto Quebra de Encantos de mesmo nível. ':'. ')+s.note;
      if(s.nullField)variants.campo={...common,variantLabel:'Campo na cena',targetMode:'self',shape:'self',resolution:'none',
        antiRadius:s.radius,antiSpacing:s.nullGap,preparationTime:s.prepare,duration:s.duration,unit:s.unit,
        note:'Raio de '+s.radius+' m. '+(s.nullCost?'Ritual de '+s.nullCost+' M.O. (mesa). ':'')+note};
      if(s.nullTarget)variants.alvos={...common,variantLabel:'Direcionada aos alvos',targetMode:'targets',shape:'targets',resolution:s.rm?'rm':'none',
        antiSubject:true,preparationTime:s.nullPrep,maxTargets:s.targets,targetSpread:s.nullSpread,duration:s.nullDuration,unit:s.nullUnit,note};
      levels[n]={variants};
    }
    return {levels,longDuration:true};
  }
  if(kind==='boost'){
    for(const [n,s] of Object.entries(rows)){
      const options=boostOptions(s),count=Math.min(options.length,s.modPicks);
      const combos=[[]];
      for(const x of options)combos.push(...combos.filter(a=>a.length<count).map(a=>[...a,x]));
      const select=combos.filter(a=>a.length===count).map(a=>a.join(', '));
      levels[n]={curseTiming:true,preparationTime:s.prepare,intensify:{...s,options,count},note:s.note+' '+options.join(' · ')+'.',
        ...(select.length>1?{recordTrigger:true,recordTriggerLabel:'Bônus da evocação',recordTriggerWords:12,boostChoices:select}:{})};
    }
    return {targetMode:'self',shape:'self',resolution:'none',condition:'Até usar o efeito vinculado',recordSubject:'Nome ou UUID da magia ou da dose',recordChars:260,
      amountMin:1,amountMax:100,amountLabel:'Nível da magia ou dose',levels};
  }
  if(kind==='sphereBoost'||kind==='quickScroll'){
    const scroll=kind==='quickScroll',slots={};
    for(const [n,s] of Object.entries(rows)){
      if(scroll)slots[s.modKnown]=s.modSlots;
      levels[n]={curseTiming:true,preparationTime:s.prepare,uses:s.modUses,condition:'Até esgotar os usos ou substituir',
        spellModifier:{...s,kind},note:s.note+' '+s.modUses+' uso(s). '+(scroll?'Custo: '+s.modGold+' M.O.':s.modPicks+' bônus por uso.')};
    }
    const known=Object.keys(slots).map(Number).filter(n=>n<=Number(item.system.nivel)).sort((a,b)=>b-a)[0];
    return {targetMode:'self',shape:'self',resolution:'none',levels,...(scroll?
      {recordSubject:'Identificação do pergaminho',recordGroup:'simplificar',replaceOldestRecord:true,recordLimit:slots[known]??1}:{useKey:'amplificar-esfera'})};
  }
  if(kind==='darkMantle'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={preparationTime:s.prepare,curseTiming:true,duration:s.duration,unit:s.unit,
        darkMagicAttack:{column:s.mantleColumn,damage:s.mantleDamage,mode:s.mantleMode},
        note:[s.note,choices.mantleMode[s.mantleMode]+'.','Colunas: '+s.mantleColumn+'. Dano básico: +'+s.mantleDamage+'.'].join(' ')};
    }
    return {shape:'self',targetMode:'self',resolution:'none',useKey:'obscurecer',levels};
  }
  if(kind==='extendAge'){
    for(const [n,s] of Object.entries(rows)){
      levels[n]={preparationTime:s.prepare,curseTiming:true,maxTargets:s.targets,allowMarkedCaster:true,
        resolution:s.rm?'rm':'none',...(s.limited?{range:s.reach}:{}),duration:s.duration,unit:s.unit,note:s.note};
    }
    return {shape:'targets',targetMode:'targets',minTargets:1,longDuration:true,levels};
  }
  if(kind==='youthBrew'){
    for(const [n,s] of Object.entries(rows)){
      const seconds=s.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.unit];
      const note=s.note+' Duração: '+s.duration+' '+units[s.unit].toLowerCase()+'.'+
        (s.depend?' Dependência a partir de '+s.addictionCount+' dose(s) em '+s.cycleDays+' '+units[s.cycleUnit].toLowerCase()+'.':'');
      levels[n]={instant:true,targetMode:'self',shape:'self',resolution:'none',curseTiming:true,preparationTime:s.prepare,
        amountLabel:'Quantidade de doses',amountMin:1,amountMax:s.quantity,note,
        potion:{label:s.label,quantity:s.quantity,price:s.price,currency:'M.O.',costPerBatch:s.batch,
          effect:{kind:'youth',note,youth:{...s,seconds,cycleSeconds:s.cycleDays*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.cycleUnit]}}}};
    }
    return {levels};
  }
  if(kind==='sizeBrew'){
    for(const [n,s] of Object.entries(rows)){
      const variants={},seconds=s.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.unit];
      const options={};
      if(s.grow)options.grow={percent:s.growPct,efPercent:s.growEF,attribute:s.growFOR,grade:s.growGrade,oneHand:s.oneHand};
      if(s.shrink)options.shrink={percent:s.shrinkPct,efPercent:s.shrinkEF,attribute:s.shrinkAGI,grade:s.shrinkGrade};
      const modes=Object.keys(options);
      if(s.grow&&s.shrink&&s.allowMix)modes.push('both');
      for(const mode of modes){
        const label={grow:'Crescimento',shrink:'Encolhimento',both:'Escolher ou sortear ao beber'}[mode];
        const note=[s.note,s.transition?'Mudança depois de '+s.transition+' rodada(s).':'Mudança imediata.',
          mode!=='shrink'?'Crescimento de '+s.growPct+'%, EF +'+s.growEF+'%, FOR '+s.growFOR+', ajuste de dano '+s.growGrade+'.'+(s.oneHand?' A mesa pode permitir o uso com uma mão.':''):'',
          mode!=='grow'?'Encolhimento de '+s.shrinkPct+'%, EF −'+s.shrinkEF+'%, AGI '+s.shrinkAGI+', ajuste de dano '+s.shrinkGrade+'.':'',
          'Duração de '+seconds+' s.'].filter(Boolean).join(' ');
        const effect={kind:'timed-potion',family:'pocao-tamanho',seconds,durationUnit:s.unit,note,optionalResistance:s.rm,
          sizePotion:{edited:true,mode,options,transition:s.transition,rm:s.rm}};
        variants[mode]={instant:true,variantLabel:label,targetMode:'self',shape:'self',resolution:'none',curseTiming:true,preparationTime:s.prepare,
          amountLabel:'Quantidade de doses',amountMin:1,amountMax:s.quantity,note,
          potion:{label:s.label+' · '+label,quantity:s.quantity,price:s.price,currency:s.coin,costPerBatch:s.batch,effect}};
      }
      levels[n]={variants};
    }
    return {levels};
  }
  if(kind==='maskBrew'||kind==='doubleBrew'){
    const clone=kind==='doubleBrew';
    for(const [key,s] of Object.entries(rows)){
      const [n,v]=key.split('-');
      const body={edited:true,ownerCanEnd:s.ownerCanEnd,copyName:s.copyName,onlyAppearance:s.appearance,addStats:s.addStats,
        keepFis:s.keepFis,addVital:s.addVital,copyMoves:s.copyMoves,copyTalents:s.copyTalents,addTalents:s.addTalents,
        onlyPhysical:s.onlyPhysical,copyNatural:s.copyMoves||s.copyTalents};
      const seconds=s.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.unit];
      const note=[s.note,s.transition?'Mudança em '+s.transition+' rodada(s).':'Mudança imediata.',
        s.untilSleep?'Até dormir ou perder a consciência.':'Duração de '+seconds+' s.',
        s.transition&&s.transitionGuard?'Durante a mudança, defesa '+s.guardKind+s.guardScore+' e redução de '+s.guardRate+'% do dano.':'',
        clone&&s.socialShift?'Ao sustentar a identidade copiada, reduza a dificuldade em '+s.socialShift+' grau(s) se a mesa aprovar.':'',
        (s.painStart||s.painEnd)&&s.shapePenalty?'Dor ('+[s.painStart?'mudança':'',s.painEnd?'retorno':''].filter(Boolean).join(' e ')+'): '+s.shapePenalty+' por '+s.shapePain+' s.':''
      ].filter(Boolean).join(' ');
      const effect={kind:'shape-potion',edited:true,double:clone,modelRef:s.modelRef.trim(),charge:s.autoGold,optionalResistance:s.rm,
        transition:s.transition,guard:s.transitionGuard?{category:s.guardKind,score:s.guardScore,rate:s.guardRate}:null,
        untilSleep:s.untilSleep,seconds,body,note,pain:{start:s.painStart,end:s.painEnd,value:s.shapePenalty,seconds:s.shapePain},
        refusal:s.refusedPain?{value:s.abdominal,seconds:s.abdominalTime}:null};
      const rule={instant:true,targetMode:'self',shape:'self',resolution:'none',curseTiming:true,preparationTime:s.prepare,
        amountLabel:'Quantidade de doses',amountMin:1,amountMax:s.quantity,note,
        recordSubject:'Nome, ID ou UUID da forma',
        recordOptional:!!effect.modelRef,recordChars:260,
        potion:{label:s.label,quantity:s.quantity,price:s.price,currency:'M.O.',costPerBatch:s.batch,recordLabel:'Forma registrada',effect}};
      if(v)(levels[n]??={variants:{}}).variants[v]={...rule,variantLabel:s.label};
      else levels[n]=rule;
    }
    return {levels};
  }
  if(['stoneBrew','vigorBrew'].includes(kind)){
    for(const [n,s] of Object.entries(rows)){
      const seconds=s.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.unit];
      const skin=kind==='stoneBrew';
      const note=(skin?'Defesa '+(s.armorClass==='same'?'original':s.armorClass)+' ('+(s.armorBonus>=0?'+':'')+s.armorBonus+'), +'+s.skinEF+' EF'+(s.healEF?' recuperáveis':' temporárias'):
        '+'+s.heroic+' EH temporária')+(s.untilExit?' até sair do combate.':' por '+s.duration+' '+units[s.unit].toLowerCase()+'.')+' '+s.note;
      const effect={kind:skin?'skin':'vigor',seconds,durationUnit:s.unit,rollRM:s.rm,note,
        ...(skin?{optionalResistance:s.rm,ef:s.skinEF,recover:s.healEF,defense:s.armorBonus,category:s.armorClass==='same'?null:s.armorClass}:
          {amount:s.heroic,untilExit:s.untilExit})};
      levels[n]={instant:true,targetMode:'self',shape:'self',resolution:'none',curseTiming:true,preparationTime:s.prepare,
        amountLabel:'Quantidade de doses',amountMin:1,amountMax:s.quantity,note,
        potion:{label:s.label,quantity:s.quantity,price:s.price,currency:s.coin,costPerBatch:s.batch,effect}};
    }
    return {levels};
  }
  if(kind==='shrink'){
    for(const [n,s] of Object.entries(rows)){
      const hint=' Tamanho final: '+s.remaining+'%. Referência por lado: objeto '+s.objectCm+' cm'+(s.beingCm?', criatura '+s.beingCm+' cm.':' (somente objeto no texto).');
      levels[n]={duration:s.duration,unit:s.unit,preparationTime:s.prepare,curseTiming:true,...(s.limited?{range:s.reach}:{}),
        note:s.note+hint,shrinkFx:s,variants:{
          being:{variantLabel:'Ficha marcada',allowMarkedCaster:true,resolution:s.rm?'rm':'none'},
          object:{variantLabel:'Objeto na cena',shape:'point',targetMode:'placed-area',scenePoint:true,recordSubject:'Objeto',recordOptional:true,
            ...(s.limited?{scenePointRange:s.reach}:{})}
        }};
    }
    return {shape:'targets',targetMode:'targets',minTargets:1,maxTargets:1,resolution:'none',levels};
  }
  if(['observe','remodel','transmute'].includes(kind)){
    const mimic=kind==='observe';
    for(const [n,s] of Object.entries(rows)){
      const t=levels[n]={preparationTime:s.prepare,curseTiming:true,note:s.note};
      if(mimic){
        Object.assign(t,{duration:s.duration,unit:s.unit,amountLabel:'Rodadas de observação',amountMin:0,amountMax:Number.MAX_SAFE_INTEGER,
          mimicry:{edited:true,skills:s.copySkills,techniques:s.copyTechniques,groups:s.copyGroups,higher:s.useHigher,
            groupHigher:s.groupHigher,initialLoss:s.initialLoss,perRound:s.perRound}});
        t.note+=' Habilidades: '+s.copySkills+' · Técnicas: '+s.copyTechniques+' · Grupos: '+s.copyGroups+
          '. Penalidade inicial de '+s.initialLoss+' coluna(s), reduzida em '+s.perRound+' por rodada.';
      }else{
        const change=kind==='transmute',unit=change?'g':'cm³';
        Object.assign(t,{instant:true,divination:true,matterFx:{allowRM:s.allowRM},recordSubject:base.recordSubject,
          recordOptional:true,recordTrigger:s.allowRM,recordTriggerLabel:'RM do material (opcional)',recordTriggerChars:4,
          amountLabel:(change?'Massa':'Volume')+' em '+unit+' ('+(s.enforceMax?'máximo ':'referência ')+s.measureMax+')',
          amountMin:1,amountMax:s.enforceMax?s.measureMax:Number.MAX_SAFE_INTEGER});
      }
    }
    return mimic?{shape:'targets',targetMode:'targets',maxTargets:1,minTargets:1,resolution:'none',levels}:
      {targetMode:'self',resolution:'none',levels};
  }
  if(kind==='imitate'||kind==='metalwork'){
    const mimic=kind==='imitate';
    for(const [n,s] of Object.entries(rows)){
      const t=levels[n]={duration:s.duration,unit:s.unit,curseTiming:true,preparationTime:s.prepare,
        ...(s.limited?{range:s.reach}:{}),note:s.note};
      if(mimic){
        t.animalMimic={...s,edited:true};
        t.recordSubject='Uma linha por capacidade · nome, ID ou UUID do doador | capacidade';
        t.recordChars=1400;
        t.note+=' Até '+s.donors+' doador(es) e '+s.capabilities+' capacidade(s).';
      }else{
        const shape={edited:true,centimeters:s.centimeters,disableGear:s.disableGear};
        t.metalShape=shape;
        t.note+=' Dimensão de referência: '+s.centimeters+' cm.';
        t.recordSubject='Metal e alteração desejada';t.recordOptional=true;t.recordChars=200;
        const variants=t.variants={};
        if(s.allowLoose)variants.loose={variantLabel:'Metal na cena',shape:'point',targetMode:'point',scenePoint:true,
          ...(s.limited?{scenePointRange:s.reach}:{}),metalShape:{...shape,kind:'loose'}};
        if(s.allowHolder)variants.carried={variantLabel:'Marcar o portador',resolution:s.rm?'rm':'none',metalShape:{...shape,kind:'carried'}};
      }
    }
    return {shape:'targets',targetMode:'targets',minTargets:1,maxTargets:1,resolution:'none',levels};
  }
  if(kind==='fusion'||kind==='union'){
    for(const [n,s] of Object.entries(rows)){
      const nature=kind==='fusion';
      const t=levels[n]={duration:s.duration,unit:s.unit,curseTiming:true,preparationTime:s.prepare,
        touchFromEdge:s.reach===1,...(s.limited?{range:s.reach}:{}),minTargets:1,maxTargets:nature?s.targets:2,
        note:s.note,animalFusion:{...s,edited:true,pair:!nature,eh:s.joinEH/100,ef:s.joinEF/100,
          sum:s.sumTraits,frenzy:s.frenzyRisk,phobias:s.frenzyRisk?s.phobiaCount:0,donors:s.targets}};
      if(nature&&t.animalFusion.phobias){
        t.recordSubject='Fobias (referência: '+s.phobiaCount+'), separadas por vírgula';
        t.recordOptional=true;t.recordChars=400;
      }
    }
    return {shape:'targets',targetMode:kind==='fusion'?'targets':'touch-choice',resolution:'none',longDuration:true,levels};
  }
  if(['wolf','beasts','instinct'].includes(kind)){
    for(const [n,s] of Object.entries(rows)){
      const t=levels[n]={duration:s.duration,unit:s.unit,curseTiming:true,preparationTime:s.prepare,note:s.note,useKey:'forma-fx-'+kind};
      if(kind==='wolf'){
        t.lycanthropy={...s,edited:true,bonus:s.wolfColumn,damage:s.wolfDamage,difficulty:Number(s.wolfRage),ef:s.wolfEF,eh:s.wolfEH,speed:s.wolfSpeed};
      }else if(kind==='beasts'){
        t.therian={beastName:s.beastName,onColumn:s.onColumn,onDamage:s.onDamage};
        t.note=s.beastName+' · '+s.note;
      }else{
        const minimums={};
        for(const [k,g] of Object.entries(animalGroups))if(s['animal'+k])minimums[g]=s['min'+k];
        t.activeDefense=s.animalDefense;
        t.skillDifficulty={all:true,column:true,groups:Object.keys(minimums),minimums,animalDegrees:s.animalDegrees,
          animalRestricted:s.animalRestricted,value:s.animalColumn,optional:s.animalPrompt?'O ambiente favorece esta ação?':null};
      }
    }
    return {targetMode:'self',shape:'self',resolution:'none',levels};
  }
  if(Object.hasOwn(bodies,kind)){
    for(const [n,s] of Object.entries(rows)){
      const group=kind==='group',personal=kind==='animal'||kind==='change';
      const t=levels[n]={note:s.note,curseTiming:true,preparationTime:s.prepare,
        ...(s.permanent?{condition:'Até desfazer a transformação'}:{duration:s.duration,unit:s.unit}),
        ...(personal?{shape:'self',targetMode:'self'}:{shape:'targets',targetMode:group?'targets':'self-or-one',maxTargets:s.targets??1,...(s.limited?{range:s.reach}:{})})};
      const form={recordSubject:'Ficha da forma (nome, ID ou UUID)',body:{...s,kind:bodies[kind],level:+n,edited:true,
        fused:s.fuse,onlyAppearance:s.appearance,copyNatural:s.copyMoves||s.copyTalents}};
      if(s.freeLook)t.variants={appearance:{...form,variantLabel:'Copiar a forma de uma ficha'},disguise:{variantLabel:'Disfarce livre',recordSubject:null}};
      else Object.assign(t,form);
    }
    return {resolution:'none',recordChars:500,levels};
  }
  if(kind==='morph'||kind==='sample'){
    const label='Ficha da forma (nome, ID ou UUID)';
    for(const [n,s] of Object.entries(rows)){
      const t=levels[n]={duration:s.duration,unit:s.unit,note:s.note,curseTiming:true};
      if(kind==='morph'){
        Object.assign(t,{targetMode:'self',shape:'self',recordSubject:label,preparationTime:s.prepare,
          revisedShape:{...s,edited:true,mode:'metamorph',level:+n}});
        t.note+=' '+(s.speak?'Pode falar.':'Sem fala.')+(s.castGuide?' Magias sem ritual previstas.':'');
      }else{
        const v=t.variants={};
        if(s.sightMode)v.vista={variantLabel:'Sem amostra',shape:'targets',targetMode:'self-or-one',maxTargets:1,
          ...(s.limited?{range:s.reach}:{}),recordSubject:label,preparationTime:s.prepare,
          revisedShape:{...s,edited:true,mode:'cosmetic',level:+n}};
        if(s.sampleMode)v.material={variantLabel:'Com amostra',shape:'self',targetMode:'self',recordSubject:label,preparationTime:s.sampleTime,
          revisedShape:{...s,edited:true,mode:'sampled',level:+n}};
        if(s.registerSample)v.preparar={variantLabel:'Preparar amostra',shape:'self',targetMode:'self',instant:true,
          recordSubject:label+' | Nome do pertence',preparationTime:s.ritualTime,
          extraNote:(s.chargeGold?'Cobrar ':'Referência: ')+s.goldRate+' M.O. por estágio.',
          revisedShape:{...s,edited:true,mode:'prepare',level:+n}};
      }
    }
    return {resolution:'none',recordChars:500,levels};
  }
  if(forms.includes(kind)){
    for(const [n,s] of Object.entries(rows)){
      const t=levels[n]={curseTiming:true,preparationTime:s.prepare,note:s.note,
        ...(s.permanent?{condition:'Até encerrar a transformação'}:{duration:s.duration,unit:s.unit}),
        ...(s.limited?{range:s.reach}:{})};
      if(kind==='flex'){
        if(s.degrees)t.skillDifficulty={name:s.degreeName,value:s.degrees};
        if(s.columns)Object.assign(t,{resourceMode:'bonuses',bonuses:[{attribute:'SKILL_NAME',name:s.skillName,value:s.columns}]});
        t.note+=[s.degrees?' '+s.degreeName+': reduz a dificuldade em '+s.degrees+' grau(s).':'',
          s.columns?' '+s.skillName+': +'+s.columns+' coluna(s).':''].join('');
      }else if(kind==='fluid'){
        t.immaterialForm={fluid:true,magicShare:s.magicShare,shock:s.shock,...(s.ordinary?{weaponIn:'ordinary'}:{})};
        if(s.whip)t.armament={attacks:[{label:'Chicote de água',column:s.whipColumn,range:s.whipRange?s.distanceWhip:null,
          damage:[s.hit100,s.hit75,s.hit50,s.hit25],element:'water'}],consumeOnHit:false};
        t.note+=' '+(s.speak?'Pode falar.':'Sem fala.')+' Retorno: para 1/5, 1/4, 1/3 ou metade perdida, a mesa desconta '+
          [s.fifth,s.quarter,s.third,s.half].join('/')+' EF, respectivamente.';
      }else{
        if(kind==='gas'){
          t.resolution=s.rm?'rm':'none';
          if(s.panic)t.ehLoss=s.panic;
          if(s.massHint)t.note+=' Referência da mesa: '+s.massHint+' kg.';
        }else if(s.material)t.note+=' Materiais: '+s.material+' M.O.';
        if(s.ordinary&&(s.mist||kind==='stone'))t.immaterialForm={weaponIn:'ordinary'};
      }
    }
    if(kind==='fluid')return {targetMode:'self',longDuration:true,resolution:'none',levels};
    return {targetMode:kind==='flex'?'self':kind==='stone'?'self-or-one':'targets',requireTargets:kind==='gas',
      maxTargets:1,useKey:'forma-fx-'+kind,longDuration:true,resolution:'none',levels};
  }
  if(kind==='dome'){
    for(const [n,s] of Object.entries(rows)){
      const summary='Raio de '+s.domeRadius+' m. Até '+s.keysMax+' chave(s). Tempo interno ×'+s.ratio+'. '+s.note;
      levels[n]={shape:'point',scenePoint:true,...(s.limited?{scenePointRange:s.reach}:{}),curseTiming:true,
        preparationTime:s.prepare,duration:s.duration,unit:s.unit,note:summary,
        domeFx:{...s,summary,period:s.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.unit]}};
    }
    return {targetMode:'self',resolution:'none',recordSubject:'Região transportada',longDuration:true,useKey:'redimensionar',levels};
  }
  if(kind==='celestial'){
    for(const [n,s] of Object.entries(rows)){
      const variants={};
      for(const k of ['venom','disease','wound','curse','spirit'])if(s[k]){
        variants[k]={variantLabel:labels[k]+(k==='venom'?' até tipo '+s.rank:''),recordSubject:'Transferência',
          celestialTransfer:{kind:k,rank:s.rank,edited:true,allowRM:s.allowRM,stageBonus:s.stageBonus,extraRM:s.extraRM}};
      }
      levels[n]={curseTiming:true,preparationTime:s.prepare,...(s.limited?{range:s.reach}:{}),note:s.note,variants};
    }
    return {targetMode:'touch-choice',shape:'targets',maxTargets:2,requireTargets:true,resolution:'none',instant:true,levels};
  }
  if(kind==='force'||kind==='magnet'){
    const force=kind==='force';
    for(const [n,s] of Object.entries(rows)){
      const t=levels[n]={curseTiming:true,preparationTime:s.prepare,duration:s.rounds,unit:'rounds',note:s.note};
      if(force){
        Object.assign(t,{maxTargets:s.targets,variants:{},...(s.limited?{range:s.reach}:{})});
        for(const mode of ['move','drag','topple']){
          const instant=mode==='topple';
          t.variants[mode]={variantLabel:base.levels[n].variants[mode].variantLabel,instant,
            telekinesis:{mode,limit:s.weigh,roll:s.rollAura,maxMass:s[mode],speed:s.rate,edited:true},
            extraNote:(s.weigh?'Massa total de até '+s[mode]+' kg. ':'')+(instant?'Queda imediata.':'Até '+s.rate+' m por rodada.')};
        }
      }else Object.assign(t,{shape:'point',scenePoint:true,...(s.limited?{scenePointRange:s.reach}:{}),
        magnetFx:{radius:s.attraction,maxMass:s.mass,limit:s.weigh,roll:s.rollAura}});
    }
    return {targetMode:force?'targets':'self',resolution:'none',levels};
  }
  if(kind==='plane'){
    for(const [n,s] of Object.entries(rows)){
      const variants={};
      for(const [action,original] of Object.entries({...base.levels[10].variants,...base.levels[n].variants})){
        const mode=variants[action]={...original,curseTiming:true,preparationTime:action==='create'?s.prepare:0,
          mysticPlaneAction:{action,settings:s},note:s.note+' Dimensões: '+s.dimensions+'. Espelho de '+s.area+' cm² a até '+s.mirrorReach+' m.'};
        delete mode.confirm;
        if(action==='create')mode.recordSubject='Nome do plano | UUID da cena interna (opcional para guardar objetos)';
        if(action==='start')mode.recordSubject='Nome ou ID da pérola';
        if(action==='duplicate')mode.variantLabel='Duplicar pérola';
        if(action==='open'){
          mode.variantLabel='Concluir a abertura';
          mode.innatePower=!s.openingCost;
        }
      }
      levels[n]={variants};
    }
    return {shape:'self',targetMode:'self',resolution:'none',levels};
  }
  if(kind==='trip'||kind==='astral')return potionDefinition(rows,kind==='trip');
  if(kind==='rewind'){
    for(const [n,s] of Object.entries(rows)){
      const age=s.windowRounds?'Prazo de '+s.windowRounds+' rodada(s)'+(s.limitHealing?'.':', exceto para cura.'):'Sem limite de tempo dentro do histórico.';
      levels[n]={instant:true,curseTiming:true,preparationTime:s.prepare,...(s.limited?{range:s.reach}:{}),
        rewind:{edited:true,max:s.points,windowRounds:s.windowRounds,limitHealing:s.limitHealing,resist:s.resist},
        recordSubject:'Dano EF '+s.points+', Cura EH '+s.points+' ou Efeito seguido do nome exato ou ID',recordChars:250,
        note:s.note+' Até '+s.points+' ponto(s). '+age+' '+(s.resist?'RM para efeitos. O mestre pode informar a força original após |.':'Efeitos sem RM.')};
    }
    return {targetMode:'touch-choice',maxTargets:1,allowDead:true,shape:'targets',resolution:'none',levels};
  }
  for(const [n,s] of Object.entries(rows)){
    const notes=[s.note];
    const rule=levels[n]={curseTiming:true,preparationTime:s.prepare,
      ...(s.permanent?{condition:'Até encerrar o encanto'}:{duration:s.duration,unit:s.unit})};
    if(kind==='hydro'){
      Object.assign(rule,{targetMode:'self-or-one',touchFromEdge:true,useKey:'hidrotolerancia',...(s.limited?{range:s.reach}:{}),
        hydrotolerance:{level:Number(n),edited:true,submerged:false,penalty:s.loss,noAgility:s.noAgility}});
      notes.push('Respiração subaquática.',s.sensesWater?'Sentidos normais.':'',s.normalEH?'EH normal.':'',
        s.loss?'Ataque submerso: −'+s.loss+' coluna(s).':'',s.noAgility?'Descontar Agilidade da defesa submersa.':'');
    }else if(kind==='ocean'){
      if(s.waterRadius)notes.push('Raio de '+s.waterRadius+' km.');
      if(s.waves)notes.push('Ondas de até '+s.waves+' m.');
    }else if(kind==='breath'){
      if(s.gold)notes.push('Materiais: '+s.gold+' M.O. (mesa).');
    }else if(kind==='image'){
      rule.imageBody={defense:s.defense,eh:s.eh,test:s.test,force:s.force,sleep:s.sleep};
      notes.push('Defesa '+s.defense+', EH '+s.eh+'. '+(s.limit?'Afastamento até '+s.limit+' m.':'Distância livre.'));
      if(s.test)notes.push('Dano na EF da imagem exige RM contra FA '+s.force+'. Falha causa inconsciência por '+s.sleep+' s.');
    }else if(kind==='hologram'){
      const periods=['past','present','future'].filter(k=>s[k]).map(k=>labels[k].toLowerCase());
      const seconds={seconds:1,rounds:15,minutes:60,hours:3600,days:86400}[s.cooldownUnit]*s.cooldown;
      Object.assign(rule,{shape:'point',scenePoint:true,recordSubject:'Acontecimento investigado',recordGroup:'projecao-temporal',
        pointRangePerKnown:s.perKnown||undefined,recordLimit:s.capacity||Number.MAX_SAFE_INTEGER,
        replaceOldestRecord:s.replaceOld,successCooldownDays:seconds/86400});
      notes.push('Cena de '+s.clip+' s '+(s.audio?'com':'sem')+' som. Época: '+(periods.join(', ')||'livre')+
        '. Escolha do '+(s.playerTime?'jogador':'mestre')+'.');
      if(seconds)notes.push('Recarga de '+s.cooldown+' '+units[s.cooldownUnit].toLowerCase()+' após o sucesso.');
      if(s.capacity)notes.push('Até '+s.capacity+' holograma(s). '+(s.replaceOld?'Ao exceder o limite, substitui o mais antigo.':'Libere uma vaga antes de exceder o limite.'));
    }else if(kind==='warp'){
      Object.assign(rule,{targetMode:'targets',minTargets:1,maxTargets:s.targets,...(s.limited?{range:s.reach}:{}),
        distortion:{speed:s.speed,physical:s.physical,initiative:s.initiative,combat:s.combat,action:s.action,interval:s.interval,replace:s.replace}});
      notes.push('VB '+s.speed+'%, atividades físicas '+s.physical+', iniciativa '+s.initiative+', combate '+s.combat+'.');
      if(s.action)notes.push('Ações: '+s.action+' a cada '+s.interval+' rodada(s).');
    }else if(kind==='ward'){
      notes.push('Raio de '+s.radius+' m, altura de referência até '+s.height+' m. Materiais: '+s.gold+' moedas de ouro.');
      rule.variants={
        circulo:{variantLabel:'Círculo na cena',wardRadius:s.radius,wardOptions:{summon:s.blockSummon,transit:s.blockTransit}},
        forma:{variantLabel:'Formato resolvido na mesa',recordSubject:'Local protegido'}
      };
    }else if(kind==='anchor'){
      notes.push('Materiais: '+s.silver+' moedas de prata.');
      if(s.distance)notes.push('Até '+s.distance+' m de afastamento.');
      if(s.away)notes.push('Até '+s.away+' s fora da posição.');
      rule.variants={
        mesa:{variantLabel:'Registrar na ficha',recordSubject:'Objeto e local de retorno'},
        mapa:{variantLabel:'Vincular o token marcado',targetMode:'targets',maxTargets:1,minTargets:1,
          resolution:s.rm?'rm':'none',...(s.limited?{range:s.reach}:{}),returnAnchor:{distance:s.distance,away:s.away}}
      };
    }else{
      notes.push('Usos por evocação: '+s.uses+'.');
      rule.temporalTranspose={uses:s.uses,range:s.limited?s.reach:null,sameRound:s.sameRound,
        energy:s.energy,effect:s.effect,story:s.story};
    }
    rule.note=notes.join(' ');
  }
  return {targetMode:'self',resolution:'none',longDuration:true,levels};
}

function control(k,x,kind){
  const label=k==='spiritCost'?(kind==='spiritGem'?'Custo em moedas de prata':'Custo em moedas de ouro'):kind==='endureFx'&&k==='prepare'?'Evocação da viagem (s)':kind==='endureFx'&&k==='duration'?'Duração da viagem':kind==='endureFx'&&k==='unit'?'Unidade da viagem':kind==='relicFx'&&k==='duration'?'Duração do vínculo':kind==='bloodInk'&&k==='duration'?'Duração por ativação':kind==='bloodInk'&&k==='unit'?'Unidade da ativação':kind==='bloodInk'&&k==='prepare'?'Tempo para criar (s)':['winter','toxicPlants','quakeField','pureRain'].includes(kind)&&k==='radius'?'Raio de efeito (m)':kind==='mudPool'&&k==='radius'?'Raio da poça (m)':kind==='crystalWall'&&k==='height'?'Altura da parede (m)':kind==='crystalWall'&&k==='defense'?'Defesa da parede':kind==='clay'&&k==='allowRM'?'Oferecer RM do objeto mágico ao evocar':kind==='dryLand'&&k==='radius'?'Raio da desertificação (m)':kind==='worldTree'&&k==='height'?'Altura da árvore (m)':kind==='climate'&&k==='ecosystem'?'Área da região (hectares)':kind==='gateZone'&&k==='groveRM'?'Oferecer RM de entrada pelo chat':kind==='gateZone'&&k==='groveForce'?'FA de entrada (0 usa a da magia)':kind==='plantLink'&&k==='replaceOld'?'Substituir a região mais antiga ao atingir o limite':kind==='dreamHome'&&k==='accessNote'?'Entrada no ritual':kind==='counterPole'&&k==='reach'?'Alcance da interrupção em metros':kind==='ancestorPole'&&k==='gold'?'Custo em moedas de ouro':k==='price'&&['sizeBrew','stoneBrew','vigorBrew'].includes(kind)?'Custo de referência por nível':k==='measureMax'?(kind==='transmute'?'Massa de referência em g':'Volume de referência em cm³'):
    k==='allowRM'&&kind==='sleight'?'Oferecer RM do objeto':k==='allowRM'&&['remodel','transmute'].includes(kind)?'Oferecer RM do material ao evocar':labels[k];
  const data='data-dimension="'+k+'"';
  if(kind==='aidFx'&&k.endsWith('Table')){
    const names={combat:'Combate',exploration:'Preparação e exploração',social:'Interpretação'};
    return '<details><summary>Tabela d20 · '+names[k.slice(0,-5)]+'</summary><p>Uma linha por face, de 1 a 20. Use o nome da magia, @menor, @mestre, @jogador ou @extra (escolha e acontecimento).</p><label>Tabela<textarea rows="20" '+data+'>'+foundry.utils.escapeHTML(x)+'</textarea></label></details>';
  }
  if(k==='bookList'||k==='bookQuota'||/^head[1-7]$/.test(k))return '<label>'+label+'<textarea rows="'+(k==='bookList'?6:2)+'" maxlength="5000" '+data+'>'+foundry.utils.escapeHTML(x)+'</textarea></label>';
  if(k==='analogTable')return '<details><summary>Lista de milagres</summary><label>Uma opção por linha, no formato Origem = Magia<textarea rows="15" '+data+'>'+foundry.utils.escapeHTML(x)+'</textarea></label></details>';
  if(typeof x==='boolean')return '<label><input type="checkbox" '+data+(x?' checked':'')+'> '+label+'</label>';
  const max=maximum(k);
  const html=(k==='modelRef'||k==='centerClasses')?'<input type="text" maxlength="260" '+data+' value="'+foundry.utils.escapeHTML(x)+'">':choices[k]?'<select '+data+'>'+Object.entries(choices[k]).map(([v,t])=>'<option value="'+v+'"'+(x===v?' selected':'')+'>'+t+'</option>').join('')+'</select>':
    ['duneAttack','natureIll','natureClearIll','echoName','truthBlue','truthRed','truthGreen','courierCommand','courierDefense','podAge','snareBuild','snareSet','snareEnd','testOf','testAt','taskHint','untilFavor','riverArea','tradeMode','tradeAsk','tradeGive','tradeAnswer','pawnCondition','refugeSurvival','refugeTrack','refugeSense','beastName','degreeName','skillName','label','senses','defense','dimensions'].includes(k)?'<input type="text" required maxlength="100" '+data+' value="'+foundry.utils.escapeHTML(x)+'">':
    ['eggDefault','eggText','eggSpan','shadowSkills','glorySkills','primeGroups','podSkills','podArts','zooNames','zooSkip','rollNames','rollQuestion','briefTerm','withdrawNote','note','biomes','accessNote','shelterGroups'].includes(k)?'<textarea '+data+'>'+foundry.utils.escapeHTML(x)+'</textarea>':
    '<input type="number" required '+data+' min="'+minimum(k)+'" step="'+(decimal.includes(k)?'any':'1')+'" max="'+max+'" value="'+x+'">';
  return '<label>'+label+html+'</label>';
}
export function dimensionPanel(item,base){
  if(!base?.levels)return null;
  const rows=rowsFor(item,base);
  if(!rows)return null;
  const html=Object.entries(rows).sort(([a],[b])=>Number.parseInt(a,10)-Number.parseInt(b,10)).map(([n,s])=>'<details data-dimension-level="'+n+'"><summary>Nível '+n.replace('-copies',' · Receita alternativa').replace('-full',' · Receita principal').replace('-astral',' · Imagem astral').replace('-sensorial',' · Sentidos')+'</summary>'+
    Object.entries(s).map(([k,x])=>control(k,x,profile(item))).join('')+'</details>').join('');
  const field=(el,k)=>el.querySelector('[data-dimension="'+k+'"]');
  const form=forms.includes(profile(item));
  const mantle=['hawkLink','couragePack','deathBond','lifeBond','mutualPool','convertBank','seedBank','crystalBank','ganisWater','exchange','pawn','offering','refuge','biome','environment','surfaceAura','powerCenter','blessedField','manaDome','counterPole','ancestorPole','deathTrack','arcaneTrack','steelPaint','vitalPaint','negateHit','antiMark','nullify','boost','sphereBoost','quickScroll','darkMantle'].includes(profile(item));
  const wood=({bruteSurge:'absorption',futureEgg:'perception',stormMagnet:'damage',duneLeap:'movement',necroArmor:'defense',demonDrain:'absorption',astralDrain:'absorption',minoRegen:'healing',horseMove:'movement',dragonHeat:'defense',shadowMoves:'perception',scarletBook:'enchantment',sidheBook:'enchantment',purpleBook:'enchantment',imperialBook:'enchantment',demonIV:'enchantment',demonV:'enchantment',rootRegen:'healing',mudRegen:'healing',lavaRegen:'healing',mirrorAura:'defense',vitalKit:'enchantment',ritesFx:'enchantment',vesselFx:'enchantment',pactFx:'enchantment',lifePrice:'healing',dissolveFx:'transformation',cleanNature:'healing',repeatFx:'enchantment',sonnetFx:'control',windBreath:'movement',totemVoice:'perception',puppetFx:'perception',lureFx:'control',echoGear:'enchantment',fadeFx:'transformation',natureGear:'enchantment',bodySutra:'enchantment',spiritGem:'control',spiritWander:'control',truthFx:'perception',courierFx:'perception',holdSpell:'enchantment',sleight:'movement',beastBorrow:'transformation',tearsNil:'enchantment',callNil:'enchantment',gemLife:'healing',endureFx:'enchantment',relicFx:'enchantment',absorbCopy:'enchantment',watchCopy:'enchantment',analogFx:'enchantment',aidFx:'enchantment',ascendFx:'enchantment',retryFx:'enchantment',martyrFx:'defense',returnFx:'healing',battleFx:'enchantment',oathFx:'control',bloodInk:'enchantment',heroGlory:'enchantment',damageCover:'defense',unbroken:'defense',ironBones:'defense',venomWard:'defense',hydraSkin:'defense',hydraPoison:'damage',primeRoll:'enchantment',animalInk:'transformation',growthPod:'transformation',zooGift:'enchantment',beastGift:'enchantment',totemMail:'defense',snareTask:'enchantment',practice:'enchantment',juggle:'enchantment',destiny:'enchantment',featRite:'enchantment',briefing:'perception',windLine:'control',marksman:'enchantment',agileStrike:'enchantment',pounce:'enchantment',mastery:'enchantment',teamBoost:'enchantment',vitalBoost:'enchantment',spellBoost:'enchantment',winter:'control',toxicPlants:'control',slipField:'control',quakeField:'control',pureRain:'control',shapeEarth:'transformation',shapeWater:'transformation',clay:'transformation',mudPool:'control',crystalWall:'defense',dryLand:'enchantment',climate:'enchantment',worldTree:'enchantment',gateZone:'defense',stoneSoul:'enchantment',plantLink:'control',huntTrack:'perception',dreamHome:'movement',freeTask:'control',hauntSite:'enchantment',wonderZone:'perception',woodSong:'perception',woodStep:'movement',restoreGrove:'enchantment'})[profile(item)];
  const woodTitle=({damage:'Dano',absorption:'Absorção',healing:'Cura e restauração',transformation:'Transformação',defense:'Defesa',control:'Controle',perception:'Percepção',movement:'Movimento e transporte',enchantment:'Encantamento'})[wood];
  const social=['friendship','slumber'].includes(profile(item)),local=['natureView','town','trailMap'].includes(profile(item));
  return {family:wood??(social?'control':local?'perception':['shelter','divineLand','divineAura'].includes(profile(item))?'defense':['hostileLand','protectedLand'].includes(profile(item))?'control':mantle?'enchantment':form?'transformation':'movement'),html:'<fieldset data-rules><legend>'+(wood?woodTitle+' · '+foundry.utils.escapeHTML(item.name):social||local?(social?'Controle · ':'Percepção · ')+foundry.utils.escapeHTML(item.name):profile(item)==='shelter'?'Defesa · Santuário Natural':profile(item)==='divineLand'?'Defesa · Solo Divino':profile(item)==='hostileLand'?'Controle · Terreno Hostil':profile(item)==='divineAura'?'Defesa · Aura Divina':profile(item)==='protectedLand'?'Controle · Região Inviolável':mantle?'Encantamento · '+foundry.utils.escapeHTML(item.name):form?(['youthBrew','sizeBrew','stoneBrew','vigorBrew','maskBrew','doubleBrew'].includes(profile(item))?'Poções · ':'Transformação · ')+foundry.utils.escapeHTML(item.name):'Movimento e transporte · '+(['hydro','breath','ocean'].includes(profile(item))?'Água e respiração':['force','magnet'].includes(profile(item))?'Forças':profile(item)==='celestial'?'Transferência':'Espaço e tempo'))+'</legend>'+html+'</fieldset>',
    bind(root){
      for(const box of root.querySelectorAll('[data-dimension-level]')){
        const sync=()=>{
          if(field(box,'byFavor')){
            for(const k of ['bondTerm','bondScale'])field(box,k).closest('label').hidden=field(box,'byFavor').checked;
            field(box,'untilFavor').closest('label').hidden=!field(box,'byFavor').checked;
          }
          if(field(box,'localVoice'))field(box,'localAll').closest('label').hidden=!field(box,'localVoice').checked;
          if(field(box,'soulForever')){
            for(const k of ['bondTerm','bondScale'])field(box,k).closest('label').hidden=field(box,'soulForever').checked;
            for(const k of ['soulCast','soulReverse'])field(box,k).closest('label').hidden=!field(box,'soulVision').checked;
          }
          if(field(box,'puppetBlink'))field(box,'puppetWait').closest('label').hidden=!field(box,'puppetBlink').checked;
          if(field(box,'repeatSource'))field(box,'repeatDelay').closest('label').hidden=field(box,'repeatSource').checked;
          if(field(box,'sacHeal')){
            for(const k of ['sacEF','sacOver'])field(box,k).closest('label').hidden=!field(box,'sacHeal').checked;
            field(box,'sacLimit').closest('label').hidden=!(field(box,'sacComa').checked||field(box,'sacGone').checked);
          }
          if(field(box,'pactTimed'))for(const k of ['pactSpan','pactUnit'])field(box,k).closest('label').hidden=!field(box,'pactTimed').checked;
          if(field(box,'vitalArm')){
            for(const k of ['vitalColumn','vitalDamage'])field(box,k).closest('label').hidden=!field(box,'vitalArm').checked;
            for(const k of ['vitalDef','vitalAbs'])field(box,k).closest('label').hidden=!['vitalMail','vitalHelm','vitalShield'].some(j=>field(box,j).checked);
          }
          if(field(box,'mirrorMood')){
            for(const k of ['mirrorEF','mirrorEH','mirrorPercent','mirrorRM','mirrorForce','mirrorPower','mirrorSteps','mirrorSpan','mirrorUnit'])
              field(box,k).closest('label').hidden=!field(box,'mirrorMood').checked||k==='mirrorPercent'&&!field(box,'mirrorEH').checked||k==='mirrorForce'&&!field(box,'mirrorRM').checked;
          }
          if(field(box,'rockLimit'))for(const k of ['rock','fireball'])field(box,k+'Range').closest('label').hidden=!field(box,k+'Limit').checked;
          if(field(box,'demonTier4'))for(const k of ['demonAlly','demonRadius'])field(box,k).closest('label').hidden=field(box,'demonTier4').value==='0';
          if(field(box,'bookForm'))field(box,'bookSize').closest('label').hidden=!field(box,'bookForm').checked;
          if(field(box,'sipRoll'))field(box,'sipFA').closest('label').hidden=!field(box,'sipRoll').checked;
          if(field(box,'duneRoll'))field(box,'duneForce').closest('label').hidden=!field(box,'duneRoll').checked;
          if(field(box,'necroTouch')){
            const on=+field(box,'necroTouch').value>0;
            for(const k of ['necroFA','limited'])field(box,k).closest('label').hidden=!on;
            field(box,'reach').closest('label').hidden=!on||!field(box,'limited').checked;
          }
          if(field(box,'eggSpan'))field(box,'eggSpan').closest('label').hidden=!field(box,'permanent').checked;
          if(field(box,'metalLimit')){
            for(const k of ['metalMove','metalDrag','metalTopple'])field(box,k).closest('label').hidden=!field(box,'metalLimit').checked;
            field(box,'metalFA').closest('label').hidden=!field(box,'metalTest').checked;
            field(box,'metalMeters').closest('label').hidden=!field(box,'metalReach').checked;
          }
          if(field(box,'bruteConvert'))field(box,'bruteCap').closest('label').hidden=!field(box,'bruteConvert').checked;
          if(field(box,'dustTest'))field(box,'dustForce').closest('label').hidden=!field(box,'dustTest').checked;
          if(field(box,'songCost'))for(const k of ['songMiss','songCrit'])field(box,k).closest('label').hidden=!field(box,'songCost').checked;
          if(field(box,'lureSave')){
            const yes=k=>field(box,k).checked,show=(k,b)=>field(box,k).closest('label').hidden=!b;
            show('lurePoint',yes('lureTrip'));show('lureForce',field(box,'lureSave').value!=='none');
            for(const k of ['lureCap','limited'])show(k,yes('lureSelected'));
            show('reach',yes('lureSelected')&&yes('limited'));
            for(const k of ['lureSleep','lureScan','lureSlots'])show(k,yes('lureTrap'));
            show('lureDistance',yes('lureTrap')&&yes('lureScan'));
          }
          if(field(box,'fadeItem')){
            const yes=k=>field(box,k).checked,hide=(ks,h)=>ks.forEach(k=>field(box,k).closest('label').hidden=h);
            hide(['fadeItemRM','fadeAccess'],!yes('fadeItem'));
            hide(['fadeGloves','fadeOwner'],!yes('fadeItem')||!yes('fadeAccess'));
            hide(['fadeSceneRM','fadeProtect'],!yes('fadeScene'));
            hide(['fadeBeingRM','fadeIn','fadeOutgoing'],!yes('fadeBeing'));
            hide(['fadeForce'],!['fadeItem','fadeScene','fadeBeing'].some(k=>yes(k)&&yes(k+'RM')));
          }
          if(field(box,'sutraRecovery'))for(const k of ['sutraTime','sutraUnit'])field(box,k).closest('label').hidden=!field(box,'sutraRecovery').checked;
          if(field(box,'gearWeapon')){
            const hide=(k,hidden)=>field(box,k).closest('label').hidden=hidden;
            for(const k of ['hit100','hit75','hit50','hit25','gearReach','gearColumn'])hide(k,!field(box,'gearWeapon').checked);
            hide('gearMeters',!field(box,'gearWeapon').checked||!field(box,'gearReach').checked);
            for(const k of ['gearDefense','gearReserve'])hide(k,!field(box,'gearShield').checked);
            for(const k of ['helmDefense','helmReserve'])hide(k,!field(box,'gearHelm').checked);
            hide('gearArmor',!field(box,'gearShield').checked&&!field(box,'gearHelm').checked);
          }
          if(field(box,'spiritRM'))for(const k of ['spiritFA','spiritFree','freeUnit'])field(box,k).closest('label').hidden=!field(box,'spiritRM').checked;
          if(field(box,'spiritOpen'))for(const k of ['duration','unit'])field(box,k).closest('label').hidden=field(box,'spiritOpen').checked;
          if(field(box,'truthStop')){
            const end=field(box,'truthStop').value;
            for(const k of ['duration','unit'])field(box,k).closest('label').hidden=end!=='time';
            field(box,'truthCount').closest('label').hidden=end!=='count';
            field(box,'truthGreen').closest('label').hidden=!field(box,'truthIntent').checked;
            field(box,'truthFA').closest('label').hidden=!field(box,'truthRM').checked;
          }
          if(field(box,'nilAll'))field(box,'nilCount').closest('label').hidden=field(box,'nilAll').checked;
          if(field(box,'nilMourn'))for(const k of ['nilSpan','nilUnit'])field(box,k).closest('label').hidden=!field(box,'nilMourn').checked;
          if(field(box,'gemRM'))field(box,'gemFA').closest('label').hidden=!field(box,'gemRM').checked;
          if(field(box,'learnRM')){
            field(box,'learnFA').closest('label').hidden=!field(box,'learnRM').checked;
            field(box,'learnExact').closest('label').hidden=!field(box,'learnMax').valueAsNumber;
          }
          if(field(box,'ascToday'))field(box,'ascMinutes').closest('label').hidden=field(box,'ascToday').checked;
          if(field(box,'martAllies'))field(box,'martArea').closest('label').hidden=!field(box,'martAllies').checked;
          if(field(box,'oathArea')){
            const area=field(box,'oathArea').checked;
            for(const k of ['oathSize','oathCaster'])field(box,k).closest('label').hidden=!area;
            for(const k of ['limited','oathPeople'])field(box,k).closest('label').hidden=area;
            field(box,'reach').closest('label').hidden=area||!field(box,'limited').checked;
            field(box,'oathForce').closest('label').hidden=!field(box,'oathRoll').checked;
          }
          if(field(box,'coverEnd'))field(box,'coverEnd').closest('label').hidden=!field(box,'limited').checked;
          if(field(box,'bodySave'))for(const k of ['bodyLimit','bodyKeep'])field(box,k).closest('label').hidden=!field(box,'bodySave').checked;
          if(field(box,'wardRetest'))field(box,'wardForce').closest('label').hidden=!field(box,'wardRetest').checked;
          if(field(box,'hydraTest')){
            for(const k of ['hydraBase','hydraHeads','hydraPlus','hydraPass','hydraDizzy'])field(box,k).closest('label').hidden=!field(box,'hydraTest').checked;
            for(const k of ['hydraPeriod','hydraAfter','hydraRise','hydraLimit'])field(box,k).closest('label').hidden=!field(box,'hydraRepeat').checked;
          }
          if(field(box,'primeSkills')){
            field(box,'primeGroups').closest('label').hidden=!field(box,'primeSkills').checked;
            field(box,'primeColor').closest('label').hidden=field(box,'primeTest').value==='off';
          }
          if(field(box,'podAlpha')){
            for(const k of ['podRank','podSkills','podArts'])field(box,k).closest('label').hidden=!field(box,'podAlpha').checked;
            for(const k of ['podHeight','podWeight','podForce','podBody','podEF','podHit'])field(box,k).closest('label').hidden=!field(box,'podGiant').checked;
          }
          if(field(box,'zooSkills'))for(const k of ['zooNames','zooSkip'])field(box,k).closest('label').hidden=!field(box,'zooSkills').checked;
          if(field(box,'giftMove')){
            for(const [k,names] of Object.entries({giftMove:['giftVB'],giftSight:['giftNear','giftFar'],giftEcho:['giftSense'],
              giftJump:['giftLeap'],giftAir:['giftBreath'],giftLand:['giftCut']}))
              for(const name of names)field(box,name).closest('label').hidden=!field(box,k).checked;
          }
          if(field(box,'rollAll')){
            field(box,'rollNames').closest('label').hidden=field(box,'rollAll').checked;
            field(box,'rollQuestion').closest('label').hidden=!field(box,'rollPrompt').checked;
            field(box,'rollOnce').closest('label').hidden=field(box,'rollGray').value==='no';
            for(const k of ['duration','unit'])field(box,k).closest('label').hidden=!field(box,'rollTimer').checked;
          }
          if(field(box,'featSkill')){
            for(const [k,keys] of Object.entries({featAlt:['featTier','featTimes'],featFall:['featPush'],featLeg:['featVB','featLegDays'],featStop:['featTurns'],featArm:['featPenalty','featArmDays']}))
              for(const key of keys)field(box,key).closest('label').hidden=!field(box,k).checked;
            field(box,'featBlock').closest('label').hidden=field(box,'featSkill').value==='manual';
          }
          if(field(box,'briefCha'))field(box,'briefTerm').closest('label').hidden=!Number(field(box,'briefCha').value);
          if(field(box,'totemLimit'))field(box,'totemUses').closest('label').hidden=!field(box,'totemLimit').checked;
          if(field(box,'windMode')){
            const mode=field(box,'windMode').value;
            if(field(box,'windExtraLoad'))for(const k of ['windExtraLoad','windExtraFall'])field(box,k).closest('label').hidden=mode!=='weight';
            for(const k of ['windLoad','windFall'])field(box,k).closest('label').hidden=mode!=='weight';
            for(const k of ['windFar','windLong','windImpact'])field(box,k).closest('label').hidden=mode==='fall';
            for(const k of ['windNear','windShort'])field(box,k).closest('label').hidden=mode==='throw';
          }
          if(field(box,'bowQuiet')){
            const show=(keys,on)=>keys.forEach(k=>field(box,k).closest('label').hidden=!on);
            const on=k=>field(box,k).checked;
            show(['bowTime','bowAim','bowAccurate','bowSurprise'],on('bowQuiet'));
            show(['bowWait'],on('bowQuiet')&&on('bowSurprise'));
            show(['bowTerm','bowDisarm','bowLodge','bowExtra','bowCritical'],on('bowBattle'));
            show(['bowMinimum'],on('bowBattle')&&on('bowDisarm'));
            show(['bowPenalty','bowBleed','bowFull'],on('bowBattle')&&on('bowLodge'));
            show(['bowLoss'],on('bowBattle')&&on('bowExtra'));
            show(['bowFactor','bowDrop'],on('bowBattle')&&on('bowCritical'));
          }
          if(field(box,'extraHit'))for(const k of ['strikeColumn','strikeGrade','strikeEnd'])field(box,k).closest('label').hidden=!field(box,'extraHit').checked;
          if(field(box,'masteryMake'))field(box,'masteryDamage').closest('label').hidden=!field(box,'masteryMake').checked;
          if(field(box,'pounceFear'))for(const k of ['pounceGroup','pounceStop','pounceHit'])field(box,k).closest('label').hidden=field(box,'pounceFear').value==='0';
          if(field(box,'frostRoll')){
            field(box,'terrainFA').closest('label').hidden=!field(box,'frostRoll').checked;
            field(box,'frostConvert').closest('label').hidden=!field(box,'frostWater').valueAsNumber;
          }
          if(field(box,'toxicFA'))field(box,'toxicFA').closest('label').hidden=!field(box,'rm').checked;
          if(field(box,'packGrief'))for(const k of ['packLoss','packTerm','packScale'])field(box,k).closest('label').hidden=!field(box,'packGrief').checked;
          if(field(box,'hawkRevenge')){
            const on=field(box,'hawkRevenge').checked;
            for(const k of ['hawkShock','hawkMultiply','hawkAfter'])field(box,k).closest('label').hidden=!on;
            field(box,'hawkLock').closest('label').hidden=!on||!field(box,'hawkShock').valueAsNumber;
            for(const k of ['hawkPenalty','packTerm','packScale'])field(box,k).closest('label').hidden=!on||!field(box,'hawkAfter').checked;
          }
          if(field(box,'bondMagic'))field(box,'bondDivide').closest('label').hidden=!field(box,'bondMagic').checked;
          if(field(box,'seedDawn'))field(box,'seedDelay').closest('label').hidden=field(box,'seedDawn').checked;
          if(field(box,'crystalFixed')){
            field(box,'crystalReach').closest('label').hidden=!field(box,'crystalFixed').checked;
            field(box,'crystalPeriod').closest('label').hidden=!field(box,'crystalLoss').valueAsNumber;
          }
          if(field(box,'riverMonth')){
            const on=field(box,'riverMonth').checked;
            field(box,'riverCount').closest('label').hidden=!on;
            for(const k of ['duration','unit'])field(box,k).closest('label').hidden=on;
          }
          if(field(box,'bloodRoll'))field(box,'bloodForce').closest('label').hidden=!field(box,'bloodRoll').checked;
          if(field(box,'refugeHide')){
            for(const k of ['refugeTrack','refugeSense'])field(box,k).closest('label').hidden=!field(box,'refugeHide').valueAsNumber;
            for(const k of ['refugeSurvival','uses'])field(box,k).closest('label').hidden=!field(box,'refugeBuild').valueAsNumber;
          }
          if(field(box,'shelterRoll'))for(const k of ['shelterForce','shelterGroups'])field(box,k).closest('label').hidden=!field(box,'shelterRoll').checked;
          if(field(box,'auraMonth')){
            for(const k of ['duration','unit'])field(box,k).closest('label').hidden=field(box,'auraMonth').checked;
          }
          if(field(box,'groundRepel')){
            const show=(k,condition)=>field(box,k).closest('label').hidden=!condition;
            const enabled=k=>field(box,k).checked;
            for(const k of ['groundCap','groundRoll','groundPanic','groundUnit'])show(k,enabled('groundRepel'));
            show('groundFA',enabled('groundRepel')&&enabled('groundRoll'));
            show('groundFatal',enabled('groundDestroy'));
            for(const k of ['groundDie','groundAll'])show(k,enabled('groundBoost'));
            show('groundOwner',enabled('groundBoost')&&!enabled('groundAll'));
          }
          if(field(box,'terrainRoll'))field(box,'terrainFA').closest('label').hidden=!field(box,'terrainRoll').checked;
          if(field(box,'centerMonth')){
            field(box,'prepare').closest('label').hidden=field(box,'centerMonth').checked;
            field(box,'centerWake').closest('label').hidden=!field(box,'centerSense').checked;
            for(const k of ['centerAura','centerClasses','centerCount','centerLocate'])
              field(box,k).closest('label').hidden=!field(box,'centerPresence').checked;
            const radius=field(box,'radius');radius.min=1;radius.step=1;
          }
          if(field(box,'fieldStable')){
            for(const k of ['fieldMin','fieldMax','fieldDelay'])field(box,k).closest('label').hidden=!field(box,'fieldStable').checked;
            for(const k of ['fieldAll','fieldInside'])field(box,k).closest('label').hidden=!field(box,'fieldAttack').valueAsNumber;
          }
          if(field(box,'domeStage')){
            const stage=field(box,'domeStage').checked,raise=field(box,'domeRaise').checked,lower=field(box,'domeLower').checked;
            field(box,'domeBonus').closest('label').hidden=!field(box,'domeSelf').checked&&!field(box,'domeMarked').checked;
            field(box,'domeStage').closest('label').hidden=!raise&&!lower;
            field(box,'domeDivisor').closest('label').hidden=!stage||!raise&&!lower;
            field(box,'domeGift').closest('label').hidden=stage||!raise;
            field(box,'domeLoss').closest('label').hidden=stage||!lower;
            for(const k of ['domePenalty','domeForce','domeBind','domeSummon'])field(box,k).closest('label').hidden=!field(box,'domeChecks').checked;
          }
          if(field(box,'landRoll')){
            field(box,'landForce').closest('label').hidden=!field(box,'landRoll').checked;
            for(const k of ['landStep','landCost'])field(box,k).closest('label').hidden=field(box,'landStart').value===field(box,'landMax').value;
          }
          if(field(box,'poleMode')){
            const mode=field(box,'poleMode').value;
            for(const [type,keys] of Object.entries({valour:['poleColumn','poleEH'],alarm:['poleSurprise','poleImpression','poleTouch'],
              dread:['poleInit','poleRefuse','poleDelay'],health:['poleRolls'],defense:['poleDefense','polePenalty','poleFloor']}))
              for(const k of keys)field(box,k).closest('label').hidden=type!==mode;
            const save=mode==='dread'||mode==='defense',roll=save&&field(box,'rm').checked;
            field(box,'rm').closest('label').hidden=!save;
            field(box,'poleForce').closest('label').hidden=!roll;
            field(box,'poleTouch').closest('label').hidden=mode!=='alarm'||!field(box,'poleImpression').checked;
            field(box,'poleRefuse').closest('label').hidden=mode!=='dread'||!roll;
            field(box,'poleDelay').closest('label').hidden=mode!=='dread'||!roll||!field(box,'poleRefuse').checked;
          }
          if(field(box,'slipCheck')){
            for(const k of ['slipRank','slipDown','slipAction','slipTime'])field(box,k).closest('label').hidden=!field(box,'slipCheck').checked;
            field(box,'slipVB').closest('label').hidden=!field(box,'slipSpeed').valueAsNumber;
          }
          if(field(box,'skillOffer'))for(const k of ['testOf','testAt'])field(box,k).closest('label').hidden=!field(box,'skillOffer').checked;
          if(field(box,'wallAngle'))field(box,'wallAngle').closest('label').hidden=!field(box,'blockWalk').checked;
          if(field(box,'treeDelay'))field(box,'treeDelay').closest('label').hidden=!field(box,'treeKarma').valueAsNumber;
          if(field(box,'rockCar'))field(box,'rockValue').closest('label').hidden=!field(box,'rockCar').checked;
          if(field(box,'groveRM')){
            field(box,'groveForce').closest('label').hidden=!field(box,'groveRM').checked;
            if(field(box,'groveSlots'))field(box,'replaceOld').closest('label').hidden=!field(box,'groveSlots').valueAsNumber;
          }
          if(field(box,'homeRitual'))for(const k of ['homePrep','homeGold','homeTerm','homeScale','homeKeys','accessNote'])
            field(box,k).closest('label').hidden=!field(box,'homeRitual').checked;
          if(field(box,'trackDistance'))for(const k of ['trackNear','trackFar'])field(box,k).closest('label').hidden=field(box,'trackDistance').value!=='arcane';
          if(field(box,'trackDream'))field(box,'trackSave').closest('label').hidden=!field(box,'trackDream').checked;
          if(field(box,'paintGuard'))field(box,'paintCap').closest('label').hidden=field(box,'paintGuard').value==='none'&&!field(box,'paintCheck').checked;
          if(field(box,'markMind'))for(const k of ['markEqual','markBonus'])field(box,k).closest('label').hidden=field(box,'markMind').value==='none';
          if(field(box,'nullField')){
            for(const k of ['prepare','nullCost','radius','nullGap','duration','unit'])field(box,k).closest('label').hidden=!field(box,'nullField').checked;
            for(const k of ['nullPrep','targets','nullSpread','rm','nullDuration','nullUnit'])field(box,k).closest('label').hidden=!field(box,'nullTarget').checked;
          }
          if(field(box,'modTime')){
            for(const prefix of ['modTime','modAttack','modPower','modRange']){
              const enabled=field(box,prefix).checked;
              for(const k of prefix==='modRange'?['modPercent','modTouch']:[prefix+'Aura',prefix+'Add'])field(box,k).closest('label').hidden=!enabled;
            }
          }
          if(field(box,'modSlots'))for(const prefix of ['modBrief','modLong','modRitual']){
            for(const suffix of ['Max','To'])if(field(box,prefix+suffix))field(box,prefix+suffix).closest('label').hidden=!field(box,prefix).checked;
          }
          if(field(box,'withdraw')){
            const withdraw=field(box,'withdraw').checked,dep=field(box,'depend').checked;
            for(const k of ['withdrawRF','withdrawTime','withdrawTests','withdrawResist','withdrawNote'])field(box,k).closest('label').hidden=!withdraw;
            for(const k of ['cycleDays','cycleUnit','addictionCount'])field(box,k).closest('label').hidden=!dep;
            field(box,'youthFA').closest('label').hidden=!dep&&!(withdraw&&field(box,'withdrawRF').checked);
          }
          if(field(box,'growPct')){
            for(const k of ['growPct','growEF','growFOR','growGrade','oneHand'])field(box,k).closest('label').hidden=!field(box,'grow').checked;
            for(const k of ['shrinkPct','shrinkEF','shrinkAGI','shrinkGrade'])field(box,k).closest('label').hidden=!field(box,'shrink').checked;
            field(box,'allowMix').closest('label').hidden=!field(box,'grow').checked||!field(box,'shrink').checked;
          }
          if(field(box,'transitionGuard')){
            const show=(k,v)=>field(box,k).closest('label').hidden=!v;
            const transition=field(box,'transition').valueAsNumber>0;
            show('transitionGuard',transition);
            for(const k of ['guardKind','guardScore','guardRate'])show(k,transition&&field(box,'transitionGuard').checked);
            for(const k of ['duration','unit'])show(k,!field(box,'untilSleep').checked);
            for(const k of ['shapePenalty','shapePain'])show(k,field(box,'painStart').checked||field(box,'painEnd').checked);
            if(field(box,'refusedPain'))for(const k of ['abdominal','abdominalTime'])show(k,field(box,'refusedPain').checked);
          }
          if(field(box,'untilExit'))for(const k of ['duration','unit'])field(box,k).closest('label').hidden=field(box,'untilExit').checked;
          if(field(box,'skinEF'))field(box,'healEF').closest('label').hidden=!field(box,'skinEF').valueAsNumber;
          if(field(box,'scaleEF')){
            field(box,'floorEF').closest('label').hidden=!field(box,'scaleEF').checked;
            field(box,'floorVB').closest('label').hidden=!field(box,'scaleVB').checked;
          }
          if(field(box,'copySkills')){
            field(box,'groupHigher').closest('label').hidden=!field(box,'copyGroups').valueAsNumber;
            field(box,'useHigher').closest('label').hidden=!field(box,'copySkills').valueAsNumber&&!field(box,'copyTechniques').valueAsNumber;
            field(box,'perRound').closest('label').hidden=!field(box,'initialLoss').valueAsNumber;
          }
          if(field(box,'windowRounds'))field(box,'limitHealing').closest('label').hidden=!field(box,'windowRounds').valueAsNumber;
          if(field(box,'test'))for(const k of ['force','sleep'])field(box,k).closest('label').hidden=!field(box,'test').checked;
          if(field(box,'vertical'))field(box,'altitude').closest('label').hidden=field(box,'vertical').checked;
          if(field(box,'permanent'))for(const k of ['duration','unit'])field(box,k).closest('label').hidden=field(box,'permanent').checked;
          if(field(box,'capacity'))field(box,'replaceOld').closest('label').hidden=!field(box,'capacity').valueAsNumber;
          if(field(box,'cooldown'))field(box,'cooldownUnit').closest('label').hidden=!field(box,'cooldown').valueAsNumber;
          if(field(box,'interval'))field(box,'interval').closest('label').hidden=!field(box,'action').valueAsNumber;
          if(field(box,'allowHolder'))for(const k of ['rm','disableGear'])field(box,k).closest('label').hidden=!field(box,'allowHolder').checked;
          if(field(box,'beastFree')){
            field(box,'capabilities').closest('label').hidden=field(box,'beastFree').checked;
            field(box,'beastValue').closest('label').hidden=field(box,'beastLevel').value!=='custom';
          }
          if(field(box,'copyAttacks')){
            const show=field(box,'copyAttacks').checked;
            for(const k of ['adjustColumns','adaptDamage'])field(box,k).closest('label').hidden=!show;
            field(box,'stageLoss').closest('label').hidden=!show||!field(box,'adjustColumns').checked;
          }
          if(field(box,'frenzyRisk')){
            const show=field(box,'frenzyRisk').checked;
            for(const k of ['phobiaCount','stressFA','stressGain','thresholdEH','reliefTime','exhaustTime'])field(box,k).closest('label').hidden=!show;
            for(const k of ['flashTime','flashPenalty'])field(box,k).closest('label').hidden=!show||!field(box,'phobiaCount').valueAsNumber;
            field(box,'sumSkills').closest('label').hidden=!field(box,'grantSkills').checked;
            field(box,'resistShare').closest('label').hidden=!field(box,'rm').checked;
          }
          if(field(box,'stunValue'))field(box,'stunSeconds').closest('label').hidden=!field(box,'stunValue').valueAsNumber;
          if(field(box,'wolfRage')){
            const visible=(k,show)=>field(box,k).closest('label').hidden=!show;
            for(const k of ['wolfCheck','wolfRepeat'])visible(k,field(box,'wolfRage').value!=='0');
            for(const [toggle,prefix] of [['wolfClaw','claw'],['wolfBite','bite']])
              for(const k of ['Hit','L','M','P'])visible(prefix+k,field(box,toggle).checked);
            visible('wolfForce',field(box,'wolfClaw').checked||field(box,'wolfBite').checked);
            for(const k of ['EF','EH'])visible('period'+k,field(box,'mend'+k).valueAsNumber>0);
          }
          if(field(box,'animalM'))for(const k of Object.keys(animalGroups))
            field(box,'min'+k).closest('label').hidden=!field(box,'animal'+k).checked;
          if(field(box,'addStats')){
            const appearance=field(box,'appearance').checked;
            for(const k of ['copyMoves','copyTalents','addStats','addVital','keepFis'])field(box,k).closest('label').hidden=appearance;
            const talents=field(box,'copyTalents').checked;
            field(box,'addTalents').closest('label').hidden=appearance||!talents;
            field(box,'onlyPhysical').closest('label').hidden=appearance||!talents&&!field(box,'copyMoves').checked;
          }
          if(field(box,'sightMode')){
            const visible=(k,show)=>field(box,k).closest('label').hidden=!show;
            const sight=field(box,'sightMode').checked,material=field(box,'sampleMode').checked;
            for(const k of ['prepare','rm','limited'])visible(k,sight);
            for(const k of ['sampleTime','appearance','fuse','concentration','breakZero'])visible(k,material);
            for(const k of ['efficiency','copyMoves'])visible(k,material&&!field(box,'appearance').checked);
            for(const k of ['ritualTime','goldRate','chargeGold'])visible(k,field(box,'registerSample').checked);
          }
          if(field(box,'whip')){
            const show=field(box,'whip').checked;
            for(const k of ['hit100','hit75','hit50','hit25','whipColumn','whipRange'])field(box,k).closest('label').hidden=!show;
            field(box,'distanceWhip').closest('label').hidden=!show||!field(box,'whipRange').checked;
          }
          if(field(box,'mist'))field(box,'ordinary').closest('label').hidden=!field(box,'mist').checked;
          if(field(box,'venom')){
            field(box,'rank').closest('label').hidden=!field(box,'venom').checked;
            for(const k of ['stageBonus','extraRM'])field(box,k).closest('label').hidden=!field(box,'allowRM').checked;
          }
          if(field(box,'weigh'))for(const k of ['move','drag','topple','mass'])if(field(box,k))field(box,k).closest('label').hidden=!field(box,'weigh').checked;
          if(field(box,'reach'))field(box,'reach').closest('label').hidden=field(box,'oathArea')?.checked||!field(box,'limited').checked||field(box,'sightMode')?.checked===false;
          if(field(box,'mailCount')){
            const shared=Number(field(box,'mailCount').value)>0;
            for(const k of ['mailOther','mailPlus','mailSkin','limited'])field(box,k).closest('label').hidden=!shared;
            field(box,'reach').closest('label').hidden=!shared||!field(box,'limited').checked;
            field(box,'mailValue').closest('label').hidden=!shared||field(box,'mailSkin').value==='none';
            field(box,'mailBase').closest('label').hidden=field(box,'mailType').value==='none';
          }
          if(field(box,'taskForever')){
            for(const k of ['bondTerm','bondScale','taskStatue'])field(box,k).closest('label').hidden=field(box,'taskForever').checked;
            field(box,'taskLock').closest('label').hidden=field(box,'taskForever').checked||!field(box,'taskStatue').checked;
          }
          if(field(box,'siteDeath'))for(const k of ['rm','siteRemind'])field(box,k).closest('label').hidden=!field(box,'siteDeath').checked;
          if(field(box,'groveExpiry'))for(const k of ['bondTerm','bondScale'])field(box,k).closest('label').hidden=!field(box,'groveExpiry').checked;
          if(field(box,'groveTravel')||field(box,'groveAction')){
            const travel=field(box,'groveTravel')?.checked??(field(box,'groveAction').value==='jump');
            field(box,'limited').closest('label').hidden=!travel;
            field(box,'reach').closest('label').hidden=!travel||!field(box,'limited').checked;
            if(field(box,'grovePrepare'))field(box,'grovePrepare').closest('label').hidden=!travel;
            else{
              for(const k of ['groveStill','groveBonus','groveExit','permanent'])field(box,k).closest('label').hidden=travel;
              field(box,'groveOptional').closest('label').hidden=travel||!field(box,'groveBonus').valueAsNumber;
              for(const k of ['duration','unit'])field(box,k).closest('label').hidden=travel||field(box,'permanent').checked;
            }
          }
        };
        box.addEventListener('input',sync);box.addEventListener('change',sync);sync();
      }
    },
    collect(root){
      const out={};
      for(const [n,row] of Object.entries(rows)){
        const box=root.querySelector('[data-dimension-level="'+n+'"]'),s=out[n]={};
        for(const [k,x] of Object.entries(row)){
          const el=field(box,k);
          if(!el?.checkValidity())throw Error('Confira '+labels[k]+' no nível '+n+'.');
          s[k]=typeof x==='boolean'?el.checked:typeof x==='number'?el.valueAsNumber:el.value;
        }
        for(const key of ['tradeMode','tradeAsk','tradeGive','tradeAnswer','pawnCondition'])if(key in s&&!s[key].trim())throw Error('Preencha '+labels[key]+' no nível '+n+'.');
        if('analogTable' in s){
          const lines=s.analogTable.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
          if(!lines.length||lines.length>100||lines.some(line=>line.length>180||line.split('=').length!==2||line.split('=').some(part=>!part.trim())))
            throw Error('Use uma linha por milagre no formato Origem = Magia no nível '+n+'.');
        }
        if('combatTable' in s)for(const k of Object.keys(aidLists)){
          if(!validAidTable(s[k+'Table']))throw Error('Confira as 20 linhas da tabela de '+base.levels[1].variants[k].variantLabel+' do nível '+n+'.');
        }
        if(s.groveExpiry===false&&!s.groveSustain)throw Error('Selecione uma modalidade de floresta no nível '+n+'.');
        if((s.groveAction==='jump'||s.groveTravel)&&s.limited&&!s.reach)throw Error('Informe o alcance do transporte no nível '+n+'.');
        if(s.byFavor&&!s.untilFavor.trim())throw Error('Informe a condição de término do nível '+n+'.');
        if(s.bondTerm&&bondSeconds(s.bondTerm,s.bondScale)>36100*86400||s.packTerm&&bondSeconds(s.packTerm,s.packScale)>36100*86400)throw Error('Prazo acima de 100 anos no nível '+n+'.');
        if(s.riverArea!=null&&(!s.riverArea.trim()||!s.riverDrought&&!s.riverFlood&&!s.riverLevel))throw Error('Informe o corpo de água e um efeito no nível '+n+'.');
        if(s.groundRepel&&s.groundPanic*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.groundUnit]>36100*86400)throw Error('Confira a duração do pânico no nível '+n+'.');
        if(s.centerMonth!=null&&(!Number.isSafeInteger(s.radius)||s.radius<1))throw Error('Use um raio inteiro em metros no nível '+n+'.');
        if(s.landMax&&s.landStart>s.landMax)throw Error('O raio inicial supera o raio máximo do nível '+n+'.');
        if(s.fieldStable&&s.fieldMin>s.fieldMax)throw Error('Confira a faixa de EF do nível '+n+'.');
        if((s.fieldPeriod||s.divinePenalty!=null||s.domeDivisor||s.landMax||s.poleMode||s.poleDivisor)&&s.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.unit]>36100*86400)throw Error('Confira a duração do efeito no nível '+n+'.');
        if(s.stormSelf!=null&&bondSeconds(s.duration,s.unit)>36100*86400)throw Error('Confira a duração do nível '+n+'.');
        if(s.stormSelf!=null&&s.radius!=null&&s.radius<1)throw Error('Use pelo menos um metro de raio no nível '+n+'.');
        if(s.podAge!=null){
          if(!s.podAge.trim()||s.podGiant&&!s.podHeight)throw Error('Confira a etapa e a altura no nível '+n+'.');
          if(s.podAlpha)for(const text of [s.podSkills,s.podArts])for(const line of text.split(/[|\n]/).map(v=>v.trim()).filter(Boolean)){
            if(!/^.+@\s*([1-9]\d?|100)$/.test(line))throw Error('Use Nome@nível entre 1 e 100 no nível '+n+'.');
          }
        }
        if((s.podAge!=null||s.zooSkills!=null||s.mailCount!=null||s.giftMove!=null)&&bondSeconds(s.duration,s.unit)>36100*86400)throw Error('Confira o prazo do nível '+n+'.');
        if(s.mailCount&&s.limited&&!s.reach)throw Error('Informe o alcance no nível '+n+'.');
        if(s.giftMove!=null&&!s.giftMove&&!s.giftSight&&!s.giftEcho&&!s.giftJump&&!s.giftAir&&!s.giftLand&&!s.note.trim())throw Error('Escolha um efeito ou escreva uma orientação no nível '+n+'.');
        if(s.snareEnd!=null&&(!s.snareEnd.trim()||!s.snareBuild.trim()||!s.snareSet.trim()||s.snareA&&s.snareB&&snareKey(s.snareBuild)===snareKey(s.snareSet)))throw Error('Preencha a condição de término e indique habilidades distintas no nível '+n+'.');
        if(s.oathSpan&&s.oathSpan*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.oathUnit]>365*86400)
          throw Error('Informe um prazo sugerido de até 365 dias no nível '+n+'.');
        if(s.bloodCount&&!s.bloodH&&!s.bloodT&&!s.bloodG)throw Error('Escolha pelo menos um tipo de capacidade no nível '+n+'.');
        if(s.rollAll===false&&!s.rollNames.split(/[,;\n]/).some(v=>v.trim()))throw Error('Escolha uma habilidade no nível '+n+'.');
        if(s.rollPrompt&&!s.rollQuestion.trim())throw Error('Preencha a pergunta no nível '+n+'.');
        if(s.rollTimer&&bondSeconds(s.duration,s.unit)>36100*86400)throw Error('Confira o prazo no nível '+n+'.');
        if(s.featAlt&&(!Object.hasOwn(rows,s.featTier)||s.featTier===+n))throw Error('Escolha outro nível cadastrado para a alternativa do nível '+n+'.');
        if(s.briefCha&&!s.briefTerm.trim())throw Error('Preencha a condição do bônus no nível '+n+'.');
        if(s.windMode==='weight'&&s.windExtraLoad>s.windExtraFall)throw Error('Revise os pesos da rajada de três cabeças.');
        if(s.windMode==='weight'&&s.windLoad>s.windFall)throw Error('O peso de arremesso supera o de queda no nível '+n+'.');
        if(s.bowQuiet===false&&!s.bowBattle)throw Error('Escolha tiro concentrado ou combate no nível '+n+'.');
        if(s.skillOffer&&(!s.testOf.trim()||!s.testAt.trim()))throw Error('Preencha a habilidade e a dificuldade no nível '+n+'.');
        if((s.wallWidth||s.bulk||s.poolDepth||s.woodBulk!=null)&&bondSeconds(s.duration,s.unit)>36100*86400)throw Error('Confira a duração do nível '+n+'.');
        if((s.gemRenew!=null||s.relicRounds||s.burstTime)&&Math.max(bondSeconds(s.duration,s.unit),s.burstTime?bondSeconds(s.burstTime,s.burstUnit):0)>36100*86400)
          throw Error('Confira a duração do nível '+n+'.');
        if((s.holdUses||s.sleightSide||s.beastLevel)&&bondSeconds(s.duration,s.unit)>36100*86400)throw Error('Confira a duração do nível '+n+'.');
        if(s.puppetDodge!=null&&(s.puppetDodge>100||s.puppetCast>100))throw Error('Revise a porcentagem de EH e o nível de magia no nível '+n+'.');
        if(s.natureVenom&&[s.natureIll,s.natureClearIll].some(v=>!/^\s*(?:0|\*|[1-9]\d?(?:\s*,\s*[1-9]\d?)*)\s*$/.test(v)))throw Error('Doenças no nível '+n+': informe 0, * ou níveis como 1,3,7.');
        if(s.repeatEvery&&(s.repeatLimit>86400||s.repeatWindow>86400||s.repeatDelay>86400||s.copyUses>100))throw Error('Use no máximo um dia e 100 usos por cópia.');
        if(s.sacPercent>100)throw Error('O sacrifício não pode passar de 100% da EF no nível '+n+'.');
        if(s.pactLevel>100||s.pactTimed&&bondSeconds(s.pactSpan,s.pactUnit)>36100*86400)throw Error('Confira o nível da magia (1 a 100) e a duração do pacto (até 100 anos).');
        if(s.riteStats>7||s.riteCap>100||s.riteSpan&&bondSeconds(s.riteSpan,s.riteUnit)>36100*86400)throw Error('Use até 7 atributos, nível 100 e 100 anos de duração.');
        if(s.vitalArm!==undefined&&!s.vitalArm&&!s.vitalMail&&!s.vitalShield&&!s.vitalHelm&&!s.vitalManual)throw Error('Ofereça ao menos uma opção de equipamento no nível '+n+'.');
        if(s.mirrorMood&&!(s.mirrorEF||s.mirrorEH))throw Error('Escolha o gatilho em EF ou EH para Insanidade.');
        if(s.mirrorSteps>6||s.mirrorRank>100||s.mirrorCap>100||s.mirrorPower>100||s.mirrorPercent>300)throw Error('Confira os níveis (1 a 100), o percentual (0 a 300) e os passos (1 a 6).');
        if(s.regenTick&&!(s.regenEF||s.regenEH))throw Error('Informe a EF ou a EH a recuperar.');
        if(s.rockRank>100||s.fireballRank>100||s.rockLimit&&!s.rockRange||s.fireballLimit&&!s.fireballRange)throw Error('Confira o nível (1 a 100) e o alcance.');
        if(s.head1!==undefined||s.bookList!==undefined)repertoirePicks(s);
        if(s.restEF!=null&&!(s.restEF||s.restEH))throw Error('Informe a recuperação em repouso.');
        if(s.sipTick&&s.limited&&!s.reach)throw Error('Informe o alcance ou desative o limite.');
        if(s.shadowWalk>100)throw Error('Escolha um nível de 1 a 100.');
        if(s.duneRank!=null&&(s.duneRank>7||!s.duneAttack.trim()))throw Error('Informe o ataque e o grau de Escapar entre 0 e 7.');
        if(s.necroPlate>100||(s.duneTerm||s.necroTouch)&&s.limited&&!s.reach)throw Error('Confira o alcance e o nível do poder.');
        if(s.eggDefault?.trim()&&!/^.+?@\s*(?:[1-9]\d?|100)$/u.test(s.eggDefault.trim()))throw Error('Use Nome da magia@nível (1 a 100).');
        if(s.boltLevel&&(s.boltLevel>100||s.limited&&!s.reach||s.metalReach&&!s.metalMeters||s.metalLimit&&!(s.metalMove&&s.metalDrag&&s.metalTopple)))throw Error('Confira o nível, o alcance e as massas do magnetismo.');
        if(s.bruteTerm&&(s.brutePct>100||s.limited&&!s.reach||s.quakeEasy&&s.quakeMedium>s.quakeEasy))throw Error('Confira a redução (0 a 100), o alcance e as faixas de peso.');
        if(s.songCount&&(s.songCount>100||s.songLoss>100||Math.max(s.songMiss,s.songCrit)>3))throw Error('Use até 100 estrofes, 100% de perda e 3 sentidos.');
        if(s.lureSave&&(!s.lureSelected&&!s.lureTrap||bondSeconds(s.duration,s.unit)>36100*86400))throw Error('Confira a duração e escolha ao menos um modo de atração no nível '+n+'.');
        if(s.echoName!=null&&!s.echoName.trim())throw Error('Indique o sufixo da cópia.');
        if(s.fadeWeight!=null&&(!s.fadeItem&&!s.fadeScene&&!s.fadeBeing||bondSeconds(s.duration,s.unit)>36100*86400))throw Error('Confira a duração e selecione um tipo de alvo no nível '+n+'.');
        if(s.gearWeapon===false&&!s.gearHelm&&!s.gearShield)throw Error('Ofereça pelo menos um equipamento no nível '+n+'.');
        if((s.gearColumn||s.sutraUnit)&&bondSeconds(s.duration,s.unit)>36100*86400||s.sutraRecovery&&bondSeconds(s.sutraTime,s.sutraUnit)>365*86400)throw Error('Confira os prazos no nível '+n+'.');
        if(s.spiritOpen===false&&bondSeconds(s.duration,s.unit)>36100*86400||s.spiritStay&&Math.max(bondSeconds(s.spiritStay,s.spiritUnit),bondSeconds(s.spiritFree,s.freeUnit))>36100*86400)throw Error('Confira os prazos no nível '+n+'.');
        if(s.truthStop&&(!s.truthRed.trim()||!s.truthBlue.trim()||s.truthIntent&&!s.truthGreen.trim()))throw Error('Indique as cores das lágrimas no nível '+n+'.');
        if((s.truthStop==='time'||s.courierSpan)&&bondSeconds(s.duration,s.unit)>36100*86400)throw Error('Confira a duração do nível '+n+'.');
        if(s.courierSpan&&(!s.courierDefense.trim()||!s.courierCommand.trim()))throw Error('Preencha a defesa e o comando de voz no nível '+n+'.');
        if(s.nilMourn&&bondSeconds(s.nilSpan,s.nilUnit)>365*86400)throw Error('O luto pode durar até 365 dias no nível '+n+'.');
        if(s.lowTemp>s.highTemp)throw Error('Confira as temperaturas do nível '+n+'.');
        if((s.rockCar!=null||s.groveRM!=null||s.dryLoss!=null||s.lowTemp!=null||s.treeKarma!=null)&&!s.permanent&&bondSeconds(s.duration,s.unit)>36100*86400)throw Error('Confira o prazo do nível '+n+'.');
        if(s.huntDetail==='coarse'&&!s.huntNear)throw Error('Informe a distância de proximidade do nível '+n+' ou escolha outra precisão.');
        if(s.homeRitual&&bondSeconds(s.homeTerm,s.homeScale)>36100*86400)throw Error('Confira o tempo do ritual no nível '+n+'.');
        if(s.trackDistance==='arcane'&&s.trackFar<s.trackNear)throw Error('Confira as faixas de proximidade do nível '+n+'.');
        if((s.trackDistance||s.huntDetail||s.homePeople!=null||s.paintDefense!=null)&&s.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.unit]>((s.trackDistance||s.huntDetail||s.homePeople!=null)?36100:365)*86400)
          throw Error('Confira a duração da marca no nível '+n+'.');
        if(s.nullLevel&&!s.nullField&&!s.nullTarget)throw Error('Escolha campo ou alvos no nível '+n+'.');
        if(s.modKnown&&Object.values(out).some(r=>r!==s&&r.modKnown===s.modKnown))throw Error('Use níveis conhecidos distintos para os limites de pergaminhos.');
        if(s.modPicks>(s.modTime!=null?boostOptions(s).length:sphereOptions(s)))throw Error('Ative mais bônus ou diminua a quantidade no nível '+n+'.');
        if(s.mantleMode&&s.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.unit]>365*86400)
          throw Error('A duração do manto deve ser de até 365 dias.');
        if(s.grow!=null&&!s.grow&&!s.shrink)throw Error('Selecione crescer ou encolher no nível '+n+'.');
        if(s.copySkills!=null&&!s.copySkills&&!s.copyTechniques&&!s.copyGroups)throw Error('Escolha ao menos uma capacidade no nível '+n+'.');
        if(s.allowLoose!=null&&!s.allowHolder&&!s.allowLoose)throw Error('Escolha onde aplicar o efeito no nível '+n+'.');
        if(s.copyAttacks!=null&&![s.copySpeed,s.copyTraits,s.copyTech,s.copyAttacks,s.copyText].some(Boolean))throw Error('Escolha as capacidades que podem ser copiadas no nível '+n+'.');
        if(Object.hasOwn(row,'venom')&&!s.venom&&!s.disease&&!s.wound&&!s.curse&&!s.spirit)throw Error('Escolha o que transferir no nível '+n+'.');
        if(s.planeUnit&&(!s.dimensions.trim()||s.lifespan>({months:12,days:36100,seconds:31536000})[s.planeUnit]))
          throw Error('Confira as dimensões e a duração do plano. Para mais de 12 meses, use dias.');
        if(s.sightMode!=null&&!s.sightMode&&!s.sampleMode&&!s.registerSample)throw Error('Selecione ao menos uma modalidade no nível '+n+'.');
        if((s.withdraw!=null||s.coin&&!s.untilExit||s.copyMoves!=null||s.joinKarma!=null)&&!s.permanent&&!s.untilSleep&&s.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.unit]>365*86400)
          throw Error('A duração da forma deve ser de até 365 dias.');
        if(s.whip&&(s.hit25>s.hit50||s.hit50>s.hit75||s.hit75>s.hit100))throw Error('Confira a progressão do dano do chicote no nível '+n+'.');
        if(s.degreeName!=null&&(!s.degreeName.trim()||!s.skillName.trim()))throw Error('Preencha as duas habilidades no nível '+n+'.');
        if(s.defense!=null&&!s.defense.trim())throw Error('Preencha a defesa no nível '+n+'.');
        if(s.label!=null&&!s.label.trim())throw Error('Preencha o nome da dose no nível '+n+'.');
        if(s.duration&&!s.permanent&&s.duration*({seconds:1,rounds:15,minutes:60,hours:3600,days:86400})[s.unit]>36100*86400)
          throw Error('A duração no nível '+n+' passa de 36.100 dias.');
        if(s.uses&&s.refugeBuild==null&&!s.energy&&!s.effect&&!s.story)throw Error('Selecione ao menos um tipo de acontecimento.');
      }
      return {['flags.'+MODULE_ID+'.dimensionSettings']:profile(item)==='aidFx'?{...item.getFlag(MODULE_ID,'dimensionSettings'),...out}:out};
    }};
}

const timer=e=>e?.getFlag(MODULE_ID,'spellTimer');
const markPath='flags.'+MODULE_ID+'.spellTimer.returnAnchor';
const now=t=>t.clock==='world'?game.time.worldTime:calendarNow(game);

const projectionStatus='flags.'+MODULE_ID+'.castRequest.status';
const projectionState=e=>timer(e)?.imageBody;
function activeProjection(item,id){
  return item?.actor?.effects.find(e=>{
    const t=timer(e);
    if(!t?.imageBody||(t.imageBody.dose??t.source)!==item.uuid||t.markerKey!==id||e.disabled||e.isSuppressed||t.expired)return false;
    const time=now(t);
    return !Number.isFinite(t.endsAt)||time==null||time<t.endsAt;
  });
}
export function potionImageCard(dose,id){
  if(!laboratory())return '';
  const body=projectionState(activeProjection(dose,id));
  return body?.dose?imageCard(body):'';
}
function imageCard(body){
  return '<p><strong>Projeção</strong> · '+(body.dose?'':'Defesa '+foundry.utils.escapeHTML(body.defense)+' · ')+'EH '+body.remaining+'/'+body.eh+'</p>'+
    '<p>'+foundry.utils.escapeHTML(body.note)+'</p>'+
    '<label>Dano na EH da imagem<input data-image-loss type="number" value="1" min="1" step="1"></label>'+
    '<button type="button" data-image-action="eh">Descontar EH</button>'+
    (body.dose?'':'<button type="button" data-image-action="ef">Dano na EF da imagem</button>')+
    '<button type="button" data-image-action="end">Voltar ao corpo</button>';
}
export async function startProjection({item,source,message,c,rule,karma,pay,applyMarker}){
  const body={...rule.imageBody,remaining:rule.imageBody.eh,note:rule.note};
  await message.update({[projectionStatus]:'running'});
  if(karma)await pay(item.actor,karma);
  await applyMarker(item.actor,item,{...c,markerKey:message.id,imageBody:body,effectName:'Projeção · corpo em suspensão',
    effectNote:body.note},source.object,message.id,message.whisper);
  await message.update({[projectionStatus]:'done',content:imageCard(body)});
}
export async function resolveProjection({item,request,message,sender,applyMarker}){
  const actor=item?.actor;
  if(!laboratory()||!actor||!sender||!actor.testUserPermission(sender,'OWNER'))throw Error('Apenas o responsável pela ficha pode resolver a projeção.');
  const mark=activeProjection(item,request.original),card=game.messages.get(request.original);
  if(!mark||!card||card.getFlag(MODULE_ID,'castRequest')?.itemUuid!==item.uuid)throw Error('Esta projeção já terminou.');
  const body=projectionState(mark),action=request.action;
  if(!['eh','ef','end'].includes(action)||body.dose&&action==='ef'||action==='eh'&&(!Number.isSafeInteger(request.loss)||request.loss<=0))
    throw Error('Confira o dano na imagem.');
  await message.update({[projectionStatus]:'running'});
  let result;
  const remaining=action==='eh'?Math.max(0,body.remaining-request.loss):0;
  if(action==='eh'&&(!body.dose||remaining>0)){
    await mark.update({['flags.'+MODULE_ID+'.spellTimer.imageBody.remaining']:remaining});
    await card.update({content:imageCard({...body,remaining})});
    result='EH da imagem: '+remaining+'.';
  }else{
    const trauma=action==='ef'&&body.sleep>0;
    let failed=false;
    if(trauma&&body.test){
      const rm=await actor._rollResistencia(body.force,'Magía',{whisper:card.whisper});
      if(typeof rm?.success!=='boolean')throw Error('A RM da projeção ficou sem resultado.');
      failed=!rm.success;
    }
    const previous=timer(mark);
    await mark.delete();
    if(body.dose&&previous.projectionWake)await finishPotionProjection(actor,mark,previous,applyMarker);
    result=action==='end'?'Retorno voluntário ao corpo.':'A imagem se desfez.';
    if(failed){
      await applyMarker(actor,item,{reviewedLevel:timer(mark).reviewedTier,markerKey:message.id,effectName:'Projeção · inconsciência',
        effectNote:'Falha na RM após dano na EF da imagem.',duration:body.sleep,unit:'seconds',conditionStatus:'unconscious'},
        null,message.id,card.whisper);
      result+=' Falhou na RM e ficou inconsciente por '+body.sleep+' s.';
    }else if(trauma&&body.test)result+=' Passou na RM.';
    await card.update({content:'<p>Projeção encerrada. '+result+'</p>'});
  }
  await message.update({[projectionStatus]:'done',content:'<p>'+result+'</p>'});
}
function bindProjectionChat(){
  Hooks.on('renderChatMessageHTML',(message,html)=>{
    for(const button of html.querySelectorAll('[data-image-action]'))button.addEventListener('click',async()=>{
      const item=await fromUuid(message.getFlag(MODULE_ID,'castRequest')?.itemUuid);
      if(!item?.isOwner||!activeProjection(item,message.id))return ui.notifications.warn('Confira a projeção ativa na sua ficha.');
      const action=button.dataset.imageAction,loss=html.querySelector('[data-image-loss]')?.valueAsNumber;
      if(action==='eh'&&(!Number.isSafeInteger(loss)||loss<1))return ui.notifications.warn('Informe o dano na EH da imagem.');
      button.disabled=true;
      try{
        await ChatMessage.create({content:'<p>Resolvendo projeção…</p>',whisper:message.whisper,
          flags:{[MODULE_ID]:{castRequest:{kind:'image-action',status:'pending',itemUuid:item.uuid,original:message.id,sceneId:message.getFlag(MODULE_ID,'castRequest')?.sceneId,action,loss}}}});
      }finally{button.disabled=false}
    });
  });
}

const domePath='flags.'+MODULE_ID+'.spellTimer.domeFx';
const domes=new Map();
const updatingDomes=new Set();
function liveDome(e,id){
  const t=timer(e),d=t?.domeFx;
  if(!d||id!==d.id||!e.parent?.effects.has(e.id)||e.disabled||e.isSuppressed||t.expired||!Number.isFinite(now(t))||now(t)>=t.endsAt)return null;
  return d;
}
function domeNote(d){
  const guests=d.guests.map(g=>g.name).join(', ');
  return [d.summary,'Chaves: '+(d.keys.join(', ')||'nenhuma')+'.','No interior: '+(guests||'ninguém')+'.',
    d.task?'Em andamento: '+d.task.name+'.':'',d.last].filter(Boolean).join(' ');
}
export async function manageDome(e,id,action,value){
  if(updatingDomes.has(e.uuid)){
    if(action==='tick')return;
    throw Error('Aguarde a ação anterior no domo.');
  }
  updatingDomes.add(e.uuid);
  try{return await updateDome(e,id,action,value)}
  finally{updatingDomes.delete(e.uuid)}
}
async function updateDome(e,id,action,value){
  if(!laboratory()||!game.user.isGM)throw Error('Só o mestre pode gerenciar o domo.');
  const current=liveDome(e,id);
  if(!current)throw Error('Este domo já se encerrou.');
  const d=foundry.utils.deepClone(current),t=timer(e),time=now(t);
  const write={};
  if(action==='end')return e.delete();
  if(action==='cancel')d.task=null;
  else if(action==='revoke'){
    if(!d.keys.includes(value))throw Error('Escolha uma chave ativa.');
    d.keys=d.keys.filter(k=>k!==value);
  }else if(action==='exit'){
    const g=d.guests.find(x=>x.uuid===value);
    if(!g)throw Error('Escolha um participante no interior.');
    d.guests=d.guests.filter(x=>x!==g);
    const elapsed=Math.max(0,time-g.since);
    d.last='Saída de '+g.name+'. Tempo interno: '+Math.round(elapsed*d.ratio)+' s. Retorno ao local de entrada pela mesa.';
  }else{
    if(action!=='tick'){
      if(d.task)throw Error('Aguarde o rito em andamento ou cancele-o.');
      if(action==='key'||action==='words'){
        const name=action==='words'?'Troca de palavras-chave':String(value??'').trim();
        if(!name||name.length>80||action==='key'&&d.keys.includes(name))throw Error('Dê um nome diferente à chave, com até 80 caracteres.');
        d.task={action,name,at:time+d.keyTime};
      }else if(action==='enter'){
        const token=canvas.scene?.tokens.get(value);
        if(!token?.actor||d.guests.some(g=>g.uuid===token.uuid))throw Error('Escolha um participante fora do domo.');
        d.task={action,uuid:token.uuid,name:token.name,at:time+d.entryTime};
      }else if(action==='renew'){
        d.task={action,name:'Renovação',at:time+d.prepare};
      }else throw Error('Ação inválida.');
    }
    const job=d.task;
    if(!job||job.at>time&&action==='tick')return;
    if(job.at>=t.endsAt)throw Error('O rito terminaria após o encerramento do domo.');
    if(job.at<=time){
      if(job.action==='key'){
        d.keys.push(job.name);
        if(d.keys.length>d.keysMax)d.keys.shift();
      }else if(job.action==='renew'){
        const left=job.at+d.period-time;
        write['flags.'+MODULE_ID+'.spellTimer.endsAt']=job.at+d.period;
        write['duration.seconds']=left;
        write['duration.startTime']=game.time.worldTime;
        d.last='Prazo renovado. A mesa decide quais participantes permanecem.';
      }else if(job.action==='enter')d.guests.push({uuid:job.uuid,name:job.name,since:job.at});
      else if(job.action==='words')d.last='Palavras-chave renovadas pela mesa.';
      d.task=null;
    }
  }
  await e.update({...write,[domePath]:d,['flags.'+MODULE_ID+'.spellTimer.note']:domeNote(d)});
}

function registerDomes(enqueue,primaryGM){
  const watch=e=>{
    if(timer(e)?.domeFx?.task&&!e.disabled&&!timer(e).expired)domes.set(e.uuid,e);
    else domes.delete(e.uuid);
  };
  for(const a of game.actors)for(const e of a.effects)watch(e);
  for(const scene of game.scenes)for(const t of scene.tokens)if(!t.actorLink)for(const e of t.actor?.effects??[])watch(e);
  Hooks.on('createActiveEffect',watch);
  Hooks.on('updateActiveEffect',watch);
  Hooks.on('deleteActiveEffect',e=>domes.delete(e.uuid));
  const tick=()=>{
    if(primaryGM()?.id!==game.user.id)return;
    for(const e of domes.values()){
      const t=timer(e),d=t?.domeFx;
      if(d?.task&&liveDome(e,d.id)&&d.task.at<=now(t))enqueue(async()=>{
        if(liveDome(e,d.id)?.task)await manageDome(e,d.id,'tick');
      });
    }
  };
  Hooks.on('updateWorldTime',tick);
  Hooks.on('updateSetting',s=>{if(s.key?.startsWith('tagmar-calendario.'))tick()});
  tick();
  Hooks.on('renderChatMessageHTML',(m,html)=>{
    const btn=html.querySelector('[data-manage-dome]');
    if(!btn)return;
    if(!game.user.isGM)return btn.remove();
    btn.onclick=async()=>{
      try{
        const item=await fromUuid(m.getFlag(MODULE_ID,'castRequest')?.itemUuid);
        const e=item?.actor?.effects.find(a=>liveDome(a,m.id));
        if(!e)throw Error('Este domo já se encerrou.');
        const d=timer(e).domeFx,esc=foundry.utils.escapeHTML;
        const opts=pairs=>pairs.map(([id,label])=>'<option value="'+esc(id)+'">'+esc(label)+'</option>').join('');
        const actions=d.task?[['cancel','Cancelar rito']]:[['key','Encantar chave'],['words','Trocar palavras-chave'],['enter','Registrar entrada do alvo marcado'],['renew','Renovar sem gastar Karma']];
        if(d.keys.length)actions.push(['revoke','Revogar chave']);
        if(d.guests.length)actions.push(['exit','Registrar saída']);
        actions.push(['end','Encerrar o domo']);
        const result=await foundry.applications.api.DialogV2.prompt({
          window:{title:'Redimensionar · gerenciar domo'},rejectClose:false,
          content:'<p>'+esc(domeNote(d))+'</p><p>A mesa decide o acesso, posiciona os participantes e guarda as palavras-chave.</p>'+
            '<label>Ação<select name="act">'+opts(actions)+'</select></label>'+
            '<label data-arg="key">Nome da nova chave<input name="key" maxlength="80"></label>'+
            '<label data-arg="revoke">Chave<select name="revoke">'+opts(d.keys.map(k=>[k,k]))+'</select></label>'+
            '<label data-arg="exit">Participante<select name="exit">'+opts(d.guests.map(g=>[g.uuid,g.name]))+'</select></label>'+
            '<label data-arg="enter">Alvo marcado<select name="enter">'+opts([...game.user.targets].filter(t=>t.actor).map(t=>[t.id,t.name]))+'</select></label>',
          render:(_ev,dialog)=>{
            const root=dialog.element,act=root.querySelector('[name=act]');
            const sync=()=>{for(const el of root.querySelectorAll('[data-arg]'))el.hidden=el.dataset.arg!==act.value};
            act.onchange=sync;sync();
          },
          ok:{label:'Confirmar',callback:(_ev,b)=>{
            const fields=b.form.elements,act=fields.act.value;
            return {act,value:fields.namedItem(act)?.value};
          }}
        });
        if(result)await manageDome(e,m.id,result.act,result.value);
      }catch(err){ui.notifications.warn(err.message);}
    };
  });
}

export function registerReturnAnchors(enqueue,primaryGM){
  if(laboratory()){bindProjectionChat();registerDomes(enqueue,primaryGM);}
  if(!laboratory())return;
  const isGM=()=>primaryGM()?.id===game.user.id;
  const pending=new Map();
  const timed=new Map();
  const watch=effect=>{
    const a=timer(effect)?.returnAnchor;
    if(!a?.away||effect.disabled||timer(effect).expired||a.leftAt==null)timed.delete(effect.uuid);
    else timed.set(effect.uuid,effect);
  };
  for(const scene of game.scenes)for(const token of scene.tokens)for(const effect of token.actor?.effects??[])watch(effect);
  Hooks.on('createActiveEffect',watch);
  const home=async (effect,token,finished=false)=>{
    const t=timer(effect),a=t?.returnAnchor;
    if(!a||!token||token.uuid!==a.token||token.actor?.uuid!==effect.parent?.uuid)return;
    if(!finished&&(effect.disabled||t.expired||!token.actor.effects.has(effect.id)))return;
    const away=token.x!==a.x||token.y!==a.y||token.elevation!==a.elevation;
    const key=effect.uuid;
    if(!away){pending.delete(key);return}
    const scale=token.parent.grid.distance/token.parent.grid.size;
    const far=a.distance>0&&Math.hypot((token.x-a.x)*scale,(token.y-a.y)*scale,token.elevation-a.elevation)>a.distance+0.001;
    const time=now(t);
    if(!finished&&!far){
      if(!a.away||time==null)return;
      const since=a.leftAt??pending.get(key)??time;
      if(a.leftAt==null){
        pending.set(key,since);
        await effect.update({[markPath+'.leftAt']:since});
      }
      if(now(t)-since<a.away)return;
    }
    pending.delete(key);
    await token.update({x:a.x,y:a.y,elevation:a.elevation},{animate:false,tagmarTransit:true,tagmarReturn:true});
    if(!finished&&timer(effect).returnAnchor.leftAt!=null)await effect.update({[markPath+'.leftAt']:null});
  };
  const close=effect=>{
    const a=timer(effect)?.returnAnchor;
    if(!isGM()||!a)return;
    pending.delete(effect.uuid);
    enqueue(async()=>home(effect,await fromUuid(a.token),true));
  };
  Hooks.on('deleteActiveEffect',effect=>{timed.delete(effect.uuid);if(!effect.disabled&&!timer(effect)?.expired)close(effect)});
  Hooks.on('updateActiveEffect',(effect,changes)=>{
    if(!timer(effect)?.returnAnchor)return;
    watch(effect);
    if(changes.disabled===true||foundry.utils.flattenObject(changes)['flags.'+MODULE_ID+'.spellTimer.expired']===true)close(effect);
  });
  Hooks.on('updateToken',(token,change,options)=>{
    if(!isGM()||options.tagmarReturn||!['x','y','elevation'].some(k=>Object.hasOwn(change,k)))return;
    for(const effect of token.actor?.effects??[]){
      const a=timer(effect)?.returnAnchor;
      if(a?.token!==token.uuid||effect.disabled||effect.isSuppressed||timer(effect).expired)continue;
      if(a.away&&a.leftAt==null&&!pending.has(effect.uuid))pending.set(effect.uuid,now(timer(effect)));
      enqueue(async()=>{
        if(token.x===a.x&&token.y===a.y&&token.elevation===a.elevation){
          pending.delete(effect.uuid);
          if(a.leftAt!=null)await effect.update({[markPath+'.leftAt']:null});
        }else await home(effect,token);
      });
    }
  });
  const tick=()=>{
    if(!isGM())return;
    for(const effect of timed.values()){
      const t=timer(effect),a=t?.returnAnchor;
      if(!a||effect.disabled||effect.isSuppressed||t.expired||!a.away||a.leftAt==null||now(t)<a.leftAt+a.away)continue;
      enqueue(async()=>home(effect,await fromUuid(a.token)));
    }
  };
  Hooks.on('updateWorldTime',tick);
  Hooks.on('updateSetting',setting=>{if(setting.key?.startsWith('tagmar-calendario.'))tick()});
}
