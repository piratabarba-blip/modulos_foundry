import {applyDamageEdits} from './damage-catalogue-editor.mjs';
import {MODULE_ID} from './core.mjs';
import {envoyModels,envoyTypes} from './apelo.mjs';

import {preparationSeconds} from './ritual-time.mjs';
const names=['bencao selvagem','genocidio','maldicao da justica','maldicao de sangue','maldicoes','pocao da maldicao','sorte','tradicao da tatuagem'];
const nameOf=item=>item.name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s*\(cr\)$/,'').trim();
const sheetSpells=['aparicoes (pe)','pocao do sono','<fenix negra efeitos especiais>','<mumia menor (guardia) efeitos especiais>','<necrodragao efeitos especiais>'];
const fearSpells=['medo','covardia','terror'];
const commandSpells=['ordens','sugestao','sugestao coletiva'];
const sensorySpells=['privacao sensorial','alucinacao','alteracao sensorial'];
const musicAndCommand=['dominio','cancao do controle','cancao da discordia'];
const sleepSpells=['cancao do sono','sonambulismo','hibernar'];
const dustPowers=['polen sonifero','po sonifero 1xd','po alucinante 1xd','po paralisante 1xd'];
const skillRanks=Object.fromEntries(['Rotineiro','Fácil','Médio','Difícil','Muito difícil','Absurdo','Impossível'].map((l,i)=>[i+1,l]));
const dustOptions={
  'summonFx.envoy':{...Object.fromEntries(envoyTypes.map((type,i)=>[i,'Deus da ficha · '+type])),fixed:'Usar fichas fixas por ID ou UUID'},
  'sightFx.surprise':{none:'Nenhuma',partial:'Parcial',full:'Completa'},
  'sightFx.wealth':{presence:'Presença',total:'Quantidade',bearing:'Direção',position:'Posição exata'},
  'sightFx.detail':{minimum:'Nível sugerido',presence:'Presença',nature:'Natureza',source:'Especialização e força'},
  'sightFx.threshold':{8:'Não permitir',6:'Absurdo',5:'Muito difícil',4:'Difícil',3:'Médio',2:'Fácil',1:'Rotineiro'},
  'armorFx.defense':{L:'Leve',M:'Média',P:'Pesada'},
  'waterCreature.category':{L:'Leve',M:'Média',P:'Pesada'},
  'summonedBeast.defense':{L:'Leve',M:'Média',P:'Pesada'},
  'revenant.vision':{normal:'Visão da ficha',low:'Pouca luz',dark:'Visão no escuro'},
  'fusion.control':{stage:'Pela diferença de estágio',host:'Hospedeiro',demon:'Simbionte',contest:'Em disputa'},
  'houndFx.escape':skillRanks,'nilFx.escape':skillRanks,'nilFx.strength':skillRanks,
  'gripFx.dodgeRank':skillRanks,'gripFx.escapeRank':skillRanks,
  damageElement:{fire:'Fogo',cold:'Gelo / frio',heat:'Calor',lightning:'Eletricidade',acid:'Ácido',infernal:'Energia infernal',magic:'Energia mágica',air:'Ar',earth:'Terra',water:'Água',light:'Luz',impact:'Impacto'},
  'auraSettings.resource':{ef_npc:'Energia Física',eh_npc:'Energia Heroica'},
  'auraSettings.burstSave':{rm:'Resistência à Magia',rf:'Resistência Física',none:'Sem teste'},
  loveMode:{first:'Primeira pessoa encontrada',pair:'Par recíproco',interest:'Indicar uma pessoa por alvo'},
  'animalGroup.wounds':{none:'Sem reação automática',any:'Romper ao perder EF',half:'Nova RM ao cruzar o limite de EF'},
  dustMode:{area:'Área ao redor do evocador',targets:'Alvos selecionados'},
  resolution:{rm:'Resistência à Magia',rf:'Resistência Física',none:'Sem teste'},
  powerLimit:{none:'Sem limite',encounter:'Por encontro',day:'Por dia',week:'Por semana',year:'Por ano'}
};
const socialSpells=['confidencias','boato','escarnio'];
const contactSpells=['seducao','tocar a memoria'];
const behaviorSpells={'manipular confianca':'confidence','manipulacao mental':'intrusion','descontrole':'frenzy'};
const artSpells=['aura ameacadora','horror','fascinio'];
const senseModes={
  'olho animal':'eyes','olhos das sombras':'eyes','terceiro olho':'eyes','sentido natural':'eyes','tremor sensorial':'eyes','projecao sensorial':'eyes',
  'premonicao':'eyes','pressagio':'eyes','previsibilidade':'eyes','detectar intencao':'eyes','antecipacao':'eyes','perspicacia':'eyes',
  'analise':'eyes','analisar':'eyes','avaliacao':'eyes','olhos da cobica':'eyes','deteccao de magia':'eyes','verdade absoluta':'eyes','conhecimento':'eyes','conhecimento natural':'eyes','geo conhecimento':'eyes',
  'escrita':'eyes','escrituras':'eyes','escrituras misticas':'eyes','conhecimento linguistico':'eyes','leitura labial':'eyes','memorizacao':'eyes','manipular codigos':'eyes','detectar ou ocultar riqueza':'eyes',
  'criptograma mistico':'eyes',
  'orientacao':'eyes','rastreamento':'eyes','despistamento':'eyes','localizar objeto':'eyes','espelho de agua':'eyes','lendas':'eyes',
  'contatos':'eyes','contatos mentais':'eyes','contatos musicais':'eyes','contatar espirito':'eyes','elo empatico':'eyes','ventriloquismo':'eyes','mensagem dos sonhos':'eyes',
  'identificacao':'eyes','intuicao':'eyes','leitura':'eyes','leitura de habitos':'eyes','leitura espelhada':'eyes','necroconhecimento':'eyes','sonho providencial':'eyes',
  'lenda viva':'eyes','lenda vivida':'eyes',
  'mascara':'eyes','replicas ilusorias':'eyes','camuflagem':'eyes',
  'imagem':'eyes','ilusoes':'eyes','ilusao completa':'eyes','pseudoconsciencia':'eyes','pseudomateria':'eyes',
  'invisibilidade':'eyes',
  'ausencia':'eyes','brumas da noite':'eyes','vigilia':'eyes',
  'pocao da comunicacao':'eyes',
  'visao de batalhas':'eyes','clarividencia':'eyes',faro:'eyes','sexto sentido':'eyes',
  ...Object.fromEntries(["visao animal","visao mistica","visao noturna","visao periferica","visao termica","visao da alma","visao arcana","visao de cena","visao do passado","visao espelhada","visao penetrante","visao noturna (pe)","ver no escuro"].map(name=>[name,'eyes'])),
  'criacao sonora':'music','amplificador sonoro':'music','ondas sonoras':'music','acorde mistico':'music',bis:'music','dueto mistico':'music','dueto magico':'music','sincronia musical':'music',
  'ninfa efeitos especiais (cos)':'waterFey','naiades efeitos especiais (cos)':'waterFey',iludir:'deceive',esplendor:'glow','<dragao imperial dourado>':'goldDragon',pacificacao:'dune',vinculo:'sightBond','vinculo sombrio':'sightBond',sombras:'shade','sombras (pe)':'shade',
  ...Object.fromEntries(['elemental da agua','elemental da terra','elemental do fogo','elemental do ar',
    'marionetes misticas','replicas','sosia','personificacao','cronogenesis','fortalecimento metalico','forja fria','segredo de artifice','manipular materiais','mestre artifice','artificio','fabricacao divina','plantio dos irmaos','frutos','fitogenese','florescimento','fertilidade','materializar','provedor','ferramentas','invocar instrumento','conjurar objetos','amigo imaginario','criado-guia','familiar','criatura disforme','animacao magica','animacao final','animacao metalica','necroanimacao','animacao vegetal','guardiao espiritual','reanimar os mortos','desfazer','ser de agua','fera de luz','fera de trevas','ajuda de ganis','apelo','criacao','geoanimacao','guardiao das aguas','conjuracao natural','conjuracao demoniaca'].map(n=>[n,'callCreature'])),'<dragao fantasma efeitos especiais>':'ghostDragon','quimera efeitos especiais':'chimera','<vingador negro efeitos especiais>':'revenant','<transmorfo efeitos especiais>':'morpher','simbionte infernal efeitos especiais':'symbiote','<cerberus efeitos especiais>':'hound','<nilroml efeitos especiais>':'nilrom','<pazuzu efeitos especiais>':'pazuzu','demonio tipo i efeitos especiais':'fiend','lagarto do gelo sopro de gelo efeitos especiais':'frost','ira divina':'wrath','matanca':'killFrenzy','selvageria':'wildFrenzy','<cronoespectro efeitos especiais>':'chrono','<desalmadoefeitos especiais>':'soulless','<fantasmas efeitos especiais>':'ghost','<esqueleto possui doefeitos especiais>':'spectralAura','<fogo-fatuo efeitos especiais>':'spectralAura','<espectro menor efeitos especiais>':'specters','<espectro maior efeitos especiais>':'specters','<basilisco original efeitos especiais>':'fatalGaze','<basilisco reptiliano efeitos especiais>':'fatalGaze','<cocatriz efeitos especiais>':'fatalGaze','<medusa efeitos especiais>':'fatalGaze','dominio natural':'plantBond','mestre das feras':'beastBond','visao do amor':'love',corrente:'chain','lingua de serpente':'persuade',retorno:'departure',esconjuracao:'departure',expulsao:'departure','presenca mortal':'deathGaze','redencao dos oprimidos':'community','bloqueio mistico':'lock',engodo:'trick',rejeicao:'rejection',sufocar:'choke','invocar espiritos':'spirits',convocacao:'assembly','controle mecanico':'mechanism','capturar no tempo':'timeVault',enlacar:'rope','memoria assimilada':'audience',encarcerar:'gem','carcere de almas':'prisonGem','olhar do predador':'predator','odor irresistivel':'odor','rugido intimidador':'intimidation','postura imponente':'posture','rugido selvagem':'vigorRoar','rugido supressor':'suppressRoar',servidao:'haunting','dominio demoniaco':'demonLink','elo animal':'link','elo sombrio':'shadowLink',adestramento:'training','convocacao animal':'favor','dominacao animal':'tame',controle:'undead',necrocontrole:'necro','grilhao espiritual':'shackle','roubar energia':'theft',obstinacao:'mission','furia de sangue':'rage','furor vigoroso':'linkedRage','toque de furia':'furyTouch',pesadelo:'nightmare',piedade:'oath',cegar:'blind',silencio:'silence','santuario do sono':'dome'};
const mindSpells=[...Object.keys(senseModes),'pocao das emocoes',...artSpells,'serenidade','prisao imaginaria','area de paz',...Object.keys(behaviorSpells),'aura emocional','atormentar','modificar espirito',...contactSpells,...socialSpells,...dustPowers,...sleepSpells,...musicAndCommand,'invasao mental','narrativa real','dominio mental','possessao','esquecimento','empatia','distracao','inimizade','espiral temporal',...sensorySpells];
const peaceSpells=['comando de paz','diplomacia','tratado'];
const bindingSpells=['prisao','prisao vegetal','aprisionar','prisao demoniaca','pentagrama mistico','raizes misticas','prisao das sombras','correntes de gleipnir','teia viscosa','petrificacao'];
export const curseItem=item=>[...names,...sheetSpells,...fearSpells,...commandSpells,...mindSpells,...peaceSpells,...bindingSpells].includes(nameOf(item))||Boolean(item.getFlag(MODULE_ID,'curseTemplate'));
const sheetLabels={
  disease:'Nível da doença',column:'Coluna de ataque',fixedForce:'Força de ataque',powerInterval:'Recarga (segundos)',
  'fixedBreath.25':'Hálito · dano a 25%','fixedBreath.50':'Hálito · dano a 50%',
  'fixedBreath.75':'Hálito · dano a 75%','fixedBreath.100':'Hálito · dano a 100%',
  summonRange:'Alcance da invocação (m)',summonBlueprint:'Ficha da criatura invocada',powerLevel:'Nível do poder',
  damage:'Dano',directEF:'Aplicar dano direto na EF',ehLoss:'Perda de EH',
  combatModifier:'Ajuste em combate',skillModifier:'Ajuste em habilidades',degenerationOnset:'Impedir ações na primeira rodada',
  blocksSpells:'Impedir evocação',blocksWeaponAttacks:'Impedir ataques com armas',conditionStatus:'Condição aplicada',
  'zeroEH.duration':'Duração da fuga','zeroEH.unit':'Unidade da fuga','zeroEH.withoutEH':'Afetar alvo sem EH','zeroEH.note':'Descrição da fuga',
  powerUses:'Usos por período',stageBudget:'Soma dos estágios',tetherRange:'Distância do vínculo (m)',width:'Largura (m)',
  'gust.carry':'Peso transportado (kg)','gust.hold':'Força para se segurar','gust.knockdown':'Peso derrubado (kg)',
  scenePointRange:'Alcance do ponto (m)','illusion.range':'Alcance da ilusão (m)','illusion.moving':'Ilusão móvel',
  'illusionAddon.mind.range':'Alcance de reação (m)','illusionAddon.matter.ef':'EF da ilusão','illusionAddon.matter.eh':'EH da ilusão',
  'illusionAddon.matter.damage':'Dano da ilusão','illusionAddon.matter.defense':'Defesa da ilusão','illusionAddon.matter.attack':'Ataque da ilusão',
  'potion.effect.penalty':'Penalidade em colunas','potion.effect.drowsySeconds':'Sonolência (segundos)',
  'potion.effect.sleepSeconds':'Sono (segundos)','potion.effect.areaSeconds':'Incenso ativo (segundos)',
  'potion.effect.secondSave':'Nova RM antes do sono','potion.effect.wakeByDamage':'Acordar ao sofrer dano',
  'potion.effect.suppressible':'Permitir interromper o descanso','potion.effect.sleepNote':'Descrição do sono'
};
const labels={
  preparationTime:'Tempo de evocação (segundos)',range:'Alcance (m)',distance:'Raio (m)',maxTargets:'Máximo de alvos',duration:'Duração',unit:'Unidade',
  note:'Descrição',condition:'Condição de término',confirm:'Confirmação da mesa',recordSubject:'Informação ao evocar',
  extraNote:'Descrição da modalidade',recordWords:'Limite de palavras',recordChars:'Limite de caracteres',
  'wildBlessing.attack':'Ajuste de ataque do agressor','wildBlessing.technique':'Ajuste de técnica do agressor',
  'wildBlessing.exhaustion':'Ajuste por exaustão','wildBlessing.minutes':'Exaustão (minutos)',
  'justiceWeapon.weapons':'Máximo de armas','bloodCurse.weapons':'Máximo de armas','bloodCurse.penalty':'Penalidade em colunas',
  'bloodCurse.rounds':'Rodadas de penalidade','bloodCurse.halveSpeed':'Reduzir a velocidade à metade','bloodCurse.sacrifice':'EF sacrificada',
  'potion.quantity':'Doses por preparo','potion.price':'Preço-base por nível','potion.costPerBatch':'Cobrar por lote',
  'potion.label':'Nome da poção','potion.effect.label':'Nome da maldição','potion.effect.note':'Efeito ao consumir',
  'tattooTradition.seconds':'Tempo do ritual (segundos)','tattooTradition.price':'Custo em moedas de prata',
  'tattooTradition.lifetime':'Duração da inscrição (segundos)','tattooTradition.bonus':'Graduação ou bônus da inscrição'
};
const units={rounds:'Rodadas',seconds:'Segundos',minutes:'Minutos',hours:'Horas',days:'Dias'};
const esc=v=>foundry.utils.escapeHTML(String(v));
const read=(o,key)=>key.split('.').reduce((v,k)=>v?.[k],o);
function write(o,path,v){
  const keys=path.split('.');
  for(const k of keys.slice(0,-1)){o[k]={...o[k]};o=o[k];}
  o[keys.at(-1)]=v;
}
const artLabels={
  roll:'Testar RM',force:'FA da RM (0 usa a da evocação)',radius:'Raio (m)',exempt:'Máximo de fichas imunes além do evocador',
  penalty:'Penalidade em colunas',touch:'Alcance de toque (m, 0 sem limite)',rounds:'Rodadas sem ação',
  breakAttack:'Interromper ao ser atacado',repeat:'Permitir exposições consecutivas',second:'Testar outra RM para a penalidade',
  residual:'Duração da penalidade (rodadas)',skills:'Penalidade em habilidades',combat:'Penalidade em combate',
  hours:'Duração (horas)',untilDusk:'Até o fim do dia em vez das horas indicadas',recovery:'Recuperação de EH no próximo sono (%)',
  flee:'Aplicar pânico',days:'Duração (dias)',delay:'Espera até a lembrança (dias)',decay:'Redução da FA por dia',exemptCaster:'Poupar evocador'
};
function prepareArt(tier,n){
  for(const mode of Object.values(tier.variants??{main:tier})){
    delete mode.confirm;
    delete mode.extraNote;
    mode.preparationTime??=0;
    const art=mode.ominousArt;
    if(mode.soundField?.kind==='fascination'){
      mode.soundField={radius:50,delay:10,every:1,roll:true,force:0,breakAttack:true,focus:true,audible:true,...mode.soundField};
      continue;
    }
    if(!art)continue;
    const {action,kind}=art,create=action==='create'||action==='place';
    const config={};
    if(create&&kind!=='horror'||action==='touch')config.touch=1;
    if(create&&kind==='area'){
      mode.preparationTime=600;
      const [radius,exempt]=({1:[5,1],2:[10,4],4:[20,7],6:[40,10],8:[80,13],10:[160,16]})[n];
      Object.assign(config,{radius,exempt,penalty:n,exemptCaster:true,roll:true,force:0});
    }
    if(action==='touch')config.rounds=1;
    if(action==='expose'){
      Object.assign(config,{roll:true,force:0,exemptCaster:true});
      if(kind==='image'){
        Object.assign(config,{rounds:n===10?5:n<=2?1:n,breakAttack:true,repeat:false,second:n===10,
          residual:n===1?3:n===2?1:n===10?5:0,combat:n<=2?1:0,skills:n<=2?1:n===10?6:0});
      }else{
        if(n===11)Object.assign(config,{penalty:2,hours:1});
        if(n===13)config.penalty=4;
        if(n===15)Object.assign(config,{penalty:4,untilDusk:true,hours:24});
        if(n===15||n===17)config.recovery=50;
        if(n===17||n===20)config.flee=true;
        if(n===20)Object.assign(config,{penalty:4,days:7});
        if(n===30)config.days=7;
      }
    }
    if(action==='leave'&&n===13)Object.assign(config,{penalty:2,hours:1});
    if(action==='shock')config.hours=6;
    if(action==='save')Object.assign(config,{roll:true,force:0,decay:1});
    if(action==='recall')Object.assign(config,{delay:7,hours:2});
    mode.ominousArt={...config,...art};
  }
}
function prepareSenseMode(data,tier,n,kind,name,item){
  data.senseMode=kind;
  data.curseTiming=true;
  delete data.confirm;delete tier.confirm;
  if(['lock','trick','rejection','choke'].includes(kind)){
    delete data.note;delete tier.note;
    tier.preparationTime??=0;tier.resolution??=data.resolution;
    tier.limitRange??=data.range!=null;tier.range??=data.range??1;
    tier.maxTargets??=data.maxTargets??1;tier.unlimitedTargets??=false;
    tier.duration??=data.duration;tier.unit??=data.unit;
    if(kind==='lock'){
      tier.blocksSpells??=true;tier.repeatRM??=true;tier.repeatEveryRounds??=2;
      tier.repeatOutsideCombat??=false;
      tier.reminder??='A mesa decide como interromper uma evocação em curso.'+(n>=3?' Confira a suspensão de efeitos ativos.':'');
    }
    if(kind==='trick'){
      tier.highestTierOnly??=true;
      tier.memoryEdit??={events:n===9?3:n===8||n<5?2:0,memories:n===9?3:n>=7?2:n===5?1:0};
    }
    if(kind==='rejection'){
      tier.influenceSkill??={group:'Influência',value:({1:-2,3:0,5:-4,7:-6,9:0})[n]};
      tier.reminder??=({1:'Interpreta as falas como grosseiras.',3:'As pessoas esquecem a conversa após uma rodada.',
        5:'Precisa interromper a conversa para ser notado.',7:'As pessoas se afastam.',
        9:'Ao ser ignorado, a mesa resolve nova RM para distinguir reação verbal ou física.'})[n];
    }
    if(kind==='choke'){
      tier.combatPenalty??=data.combatPenalty;tier.skillPenalty??=data.skillPenalty;
      tier.breathCheck??=true;
    }
    return;
  }
  if(kind==='waterFey'){
    const {breath,fountain,hydro,temporary,permanent,empathy,invis,elemental,swim}=tier.variants;
    for(const m of Object.values(tier.variants)){
      delete m.confirm;m.preparationTime=0;
      if(m.resolution==='rm')Object.assign(m,{rollMagic:true,fixedForce:m.powerLevel,useFixedForce:false});
      if(m.targetMode==='targets')Object.assign(m,{unlimitedTargets:false,limitRange:!!m.range,range:m.range??10});
    }
    Object.assign(breath,{useTimer:false,duration:1,unit:'hours',note:'Respira normalmente debaixo d’água.'});
    if(fountain){
      fountain.waterFx={step:25,penalty:1};
      hydro.variantLabel='Hidrotolerância';hydro.hydrotolerance.edited=true;
      for(const m of [temporary,permanent]){
        const timed=m===temporary;
        Object.assign(m,{variantLabel:timed?'Elo temporário':'Elo permanente',recordOptional:true,
          useTimer:timed,preparationTime:15,condition:m.condition??'Até a mesa encerrar o vínculo',
          duration:m.duration??7,unit:'days',linkSettings:{limited:!timed},
          animalGroup:{bond:'elo-animal',cap:3,chosenByTable:true,permanent:!timed}});
      }
    }else{
      empathy.variantLabel='Empatia';
      Object.assign(invis,{variantLabel:'Invisibilidade',breakAction:true});delete invis.extraNote;
      Object.assign(elemental,{preparationTime:15,summonDelay:0,range:elemental.summonRange,limitRange:true,
        summonHostile:false,summonFx:{forms:elemental.summonBlueprint,leashed:false,leash:10}});
      Object.assign(swim,{variantLabel:'Transporte Dimensional pela água',range:swim.moveCasterDistance,limitRange:true,
        note:'A mesa determina quais pontos podem ser usados no transporte.'});
    }
    return;
  }
  if(kind==='deceive'||kind==='glow'){
    const glow=kind==='glow';
    delete data.note;
    Object.assign(tier,{preparationTime:glow?15:0,limitRange:true,rollMagic:true,useFixedForce:false,fixedForce:n,
      unlimitedTargets:glow,unit:tier.unit??data.unit});
    if(glow)tier.socialGlow={edited:true,interval:60,endCombat:true,endAttack:true};
    else tier.note=(n<=3?'A mentira deve conter parte da verdade.':n===5?'A falsidade não pode ser provada de imediato.':'A mentira pode ser absurda.')+
      ' A mesa escolhe a reação. Ao final, a vítima esquece quem lhe contou.';
    return;
  }
  if(kind==='goldDragon'){
    const {quota,powers,prepare,ward,fury,elementals,gust,shape}=tier.variants;
    for(const m of Object.values(tier.variants)){
      delete m.confirm;delete m.goldenPower;m.preparationTime=0;
    }
    const age=Object.entries({jovem:25,adulto:30,maduro:35,ancestral:50}).find(([word])=>new RegExp('\\b'+word+'\\b','i').test(item.actor?.name));
    const stage=age?.[1]??Number(item.actor?.system?.estagio);
    const [n10,n15,n20,n25,n30,count]=stage>=50?[4,5,5,10,10,6]:stage>=35?[5,10,5,5,5,4]:stage>=30?[10,5,5,5,1,3]:[0,15,5,1,1,2];
    quota.goldFx={n10,n15,n20,n25,n30,count};
    powers.goldFx={immunity:10,perception:3,total:58,skills:3};
    powers.recordSubject='Números dos poderes | colégio | habilidades separadas por vírgula';
    prepare.recordSubject='Uma linha por nível. Exemplo: 15: Amizade, Aeroataque. Para indicar a origem, use Nome | pasta.';
    ward.goldFx={karma:20};
    Object.assign(fury,{flee:true,rollMagic:true,useFixedForce:false,fixedForce:5,powerUses:1,unlimitedTargets:false,variantLabel:'Fúria Apavorante'});
    delete fury.note;fury.zeroEH.note='O alvo foge apavorado.';
    elementals.goldFx={limit:10,strong:5,limited:true,combat:true,death:true};
    elementals.recordSubject='Nome da ficha, ID ou UUID | quantidade | forte ou médio (opcional)';
    elementals.recordChars=300;
    shape.recordSubject='Nome da ficha, ID ou UUID';
    Object.assign(shape,{powerKey:'golden-dragon-shape',powerLimit:'day',powerUses:20,recordChars:300});
    delete gust.note;gust.variantLabel='Causar Ventania';
    Object.assign(gust.gust,{far:15,near:3,long:2,short:1,impact:7});
    return;
  }
  if(kind==='dune'){
    const {movel,fixa,tempestade,raio}=tier.variants;
    for(const m of Object.values(tier.variants)){delete m.confirm;m.preparationTime=0}
    for(const m of [movel,fixa]){
      Object.assign(m.peaceArea,{edited:true,roll:true,perRound:true,force:0,breakAttack:true,breakSpell:true});
      m.amountMin=1;
    }
    delete fixa.powerLimit;delete fixa.powerUses;
    tempestade.sandFx={delay:45,weather:true,km:10,uses:1};
    delete tempestade.recordSubject;
    Object.assign(raio,{limitRange:true,unlimitedTargets:false,useFixedForce:false,fixedForce:10,needStorm:true});
    delete raio.note;
    return;
  }
  if(kind==='sightBond'){
    delete data.note;delete tier.note;
    if(name==='vinculo sombrio'){
      Object.assign(tier,{preparationTime:30,limitRange:true,tetherEnabled:true,tetherKeepAcrossScenes:true,
        tetherRange:({1:100,2:500,4:1000,6:10000,8:50000,10:100000})[n],
        rollMagic:true,useFixedForce:false,fixedForce:n,unlimitedTargets:false,sightShare:true,hearingShare:true,
        reminder:'A mesa verifica se o alvo se moveu durante a evocação e se percebeu a sombra.'});
      return;
    }
    for(const m of Object.values(tier.variants)){
      Object.assign(m,{preparationTime:30,limitRange:false,range:1,tetherEnabled:true,
        rollMagic:m.resolution==='rm',useFixedForce:false,fixedForce:n,unlimitedTargets:false,
        sightShare:true,oneWayVoice:n>8});
      if(m.resolution==='rm')m.variantLabel='Alvo involuntário';
    }
    return;
  }
  if(kind==='eyes'){
    delete data.note;delete tier.note;
    const idx=(n-1)/2;
    if(name==='escrita'||name==='escrituras'||name==='conhecimento linguistico'||name==='memorizacao'){
      const language=name==='conhecimento linguistico',reading=name==='escrituras',memory=name==='memorizacao';
      const i=language?[1,2,4,6,8,10].indexOf(n):idx;
      tier.preparationTime=name==='escrita'?0:15;
      data.recordSubject=memory?'Imagem ou som (opcional)':'Língua ou texto (opcional)';data.recordOptional=true;
      if(reading){
        tier.sightFx={script:['Típica civilizada','Típica selvagem','Incomum civilizada','Incomum selvagem ou de criatura','Morta civilizada'][i],text:'Permite a leitura. A mesa interpreta a língua.'};
        return;
      }
      if(memory){
        tier.skillDifficulty={name:'Usar os Sentidos',value:2,optional:'É um teste sobre o som ou a imagem memorizada?'};
        tier.sightFx={memories:i+1,side:50*(i+1),length:[5,15,30,45,60][i],secondary:'Percepção',text:'A mesa combina os trechos de som ou imagem.'};
        return;
      }
      if(language){
        tier.skillDifficulty={name:'Línguas',value:Math.min(5,i+1),optional:'Usar o bônus na língua escolhida?'};
        tier.sightFx={languages:[1,1,3,6,10,10][i],allLanguages:n===10,primary:n>1,fast:[1,1,1,2,4,10][i],
          secondary:'Escrita',third:'Códigos',threshold:n===10?6:8,text:'A mesa acompanha o uso de Códigos sem nível.'};
        return;
      }
      tier.skillDifficulty={name:'Escrita',value:i+1,limited:true,optional:'É um teste na língua escolhida?'};
      tier.sightFx={writing:tier.uses,threshold:n===9?5:8,text:'Use ao escrever ou ler na língua escolhida.'};
      delete tier.uses;
      return;
    }
    if(name==='leitura labial'){
      tier.preparationTime=0;data.recordOptional=true;data.recordSubject='Conversa observada (opcional)';
      tier.sightFx={speakers:1,meters:15,text:['Tema central.','Posição sobre o tema.','Posição e argumentos.','Conversa em detalhes.'][idx]};
      return;
    }
    if(name==='escrituras misticas'){
      data.recordOptional=true;tier.preparationTime=n*3600;
      tier.sightFx={scroll:n,readings:tier.uses,text:'Ao pronunciar a inscrição, registre o uso e resolva o encanto com seu tempo de evocação.'};
      delete tier.uses;
      return;
    }
    if(name==='criptograma mistico'){
      data.recordOptional=true;
      tier.preparationTime=({1:45,2:3600,4:0,6:0,8:28800,10:36000})[n];
      if(n===4||n===6){
        for(const m of Object.values(tier.variants??{main:tier})){
          m.sightFx={drawMin:1,drawMax:10,text:n===4?'O evocador desenha a imagem.':'Acompanhe o transe enquanto o evocador desenha.'};
          if(n===6)Object.assign(m,{limitRange:true,range:1,rollMagic:m.resolution==='rm'});
        }
        delete tier.extraNote;
      }else if(n===8){
        tier.sightFx={capture:tier.recordingSeconds,meters:25,offering:6,text:'O mestre descreve as conversas registradas no livro.'};
        delete tier.recordingSeconds;delete tier.extraNote;
      }else tier.sightFx={offering:n===1?0:n===2?1:6,text:({1:'Ocultar texto ou desenho.',2:'Sacrifício por pena. Os participantes leem a mensagem.',
        10:'As folhas gêmeas reproduzem a escrita e o que ocorrer com o papel.'})[n]};
      return;
    }
    if(name==='manipular codigos'){
      data.recordOptional=true;
      const {analisar:a,criar:b}=tier.variants;
      delete a.confirm;delete b.confirm;
      Object.assign(a,{preparationTime:60,divination:true,sightFx:{cipher:n,hint:n>=3,stamp:n>=5,author:n>=7,change:n===9,
        text:n===1?'Revela presença, origem e chave simples.':'Inclui chave moderada.'}});
      Object.assign(b,{preparationTime:3600,sightFx:{sheets:4**idx,width:20*(2**idx),height:30*(2**idx),ink:1,
        text:'A mesa registra a mensagem e a chave.'}});
      return;
    }
    if(name==='detectar ou ocultar riqueza'){
      for(const m of Object.values(tier.variants)){
        delete m.confirm;
        m.preparationTime=0;
        m.sightFx=m.detection.kind==='wealth'?{wealth:m.detection.detail,meters:100,checkAura:true}:
          {conceal:true,meters:100,report:true};
      }
      return;
    }
    if(name==='analise'||name==='analisar'){
      data.recordOptional=true;
      const ritual=name==='analise';
      tier.preparationTime=ritual?n*3600:0;
      tier.sightFx=ritual?{cap:n,properties:1,silver:5*n,text:'O mestre revela as propriedades da menor para a maior.'}:
        {structures:n>=3,activation:n>=5,large:n>=7,manufacture:n>=9,text:'Revela valor, integridade e propriedades do material.'};
      return;
    }
    if(name==='avaliacao'||name==='olhos da cobica'){
      const appraisal=name==='avaliacao';
      tier.preparationTime=0;
      tier.skillDifficulty={name:'Negociação',value:idx+1};
      tier.sightFx=appraisal?
        {warning:n>=3,exact:n>=5,intentions:n>=5,ward:n>=5,essence:n>=7,safeTouch:n>=7,cancel:n===9,
          threshold:n===9?5:8,text:n<5?'Valor de mercado e presença de magia.':n===5?'Inclui pequenas edificações e mecanismos simples.':
          n===7?'Inclui construções e mecanismos de qualquer porte.':'Inclui intenções exatas. A proteção é pessoal.'}:
        {alternate:'Persuasão',threshold:n===9?6:8,extent:['Pequeno objeto','Livro ou capacete','Móvel pequeno','Carroça','Qualquer dimensão'][idx],
          text:'Revela raridade, valor, presença de magia e origem.'};
      return;
    }
    if(name==='conhecimento'||name==='conhecimento natural'){
      const nature=name==='conhecimento natural',i=[1,2,4,6,8,10].indexOf(n);
      tier.preparationTime=nature?300:0;
      data.recordOptional=true;
      tier.skillDifficulty=nature?{name:'Navegação',minimumColor:i+1,value:0,limited:true,optional:'Você está na área examinada e quer usar a magia?'}:
        {all:true,column:true,value:n,limited:true,optional:'Este teste serve para obter informação?'};
      tier.sightFx=nature?{charges:1,meters:[500,500,2000,4000,7000,10000][i],secretRM:n>=8,
        text:['Ar, água, solo, espécies comuns.',n>=2?'Potabilidade e localização das espécies comuns.':'',n>=4?'Cavernas, minério e trilhas.':'',
          n>=6?'Animais gigantes.':'',n>=8?'Localização dos gigantes e espécies místicas.':'',n===10?'Conhecimento pleno do terreno. A mesa trata Impossível como Absurdo.':''].filter(Boolean).join(' ')}:
        {charges:1,text:'Para obter informações com qualquer habilidade.'};
      delete tier.uses;
      return;
    }
    if(name==='verdade absoluta'){
      const i=[11,13,15,17,19,30].indexOf(n);
      tier.preparationTime=15;
      tier.sightFx={difficulty:[6,8,12,15,18,30][i],meters:[2,3,4,7,10,10][i],vision:n===30,
        ancestral:n===30,any:n===30,text:'O mestre indica as ilusões e presenças invisíveis percebidas.'};
      return;
    }
    if(name==='geo conhecimento'){
      tier.preparationTime=0;
      tier.sightFx={meters:5000,quantity:n>=13,locate:n>=17,identify:n===20,text:'Percebe animais, veios de minérios e túneis.'};
      return;
    }
    if(name==='deteccao de magia'){
      for(const m of Object.values(tier.variants)){
        const f=m.detection,reveal=f.kind==='reveal';
        delete m.confirm;
        m.preparationTime=reveal?n*3600:0;
        m.sightFx={scan:true,checkAura:true,
          ...(reveal?{scope:1,cap:f.cap===1000?10:f.cap,properties:f.max,allLevels:n===10,allPowers:n>=8}:
          {scope:n===1?1:f.scope==='vision'?5:f.scope,vision:f.scope==='vision',detail:f.detail})};
      }
      return;
    }
    if(name==='orientacao'){
      const i=[1,2,4,6,8,10].indexOf(n);
      tier.preparationTime=30;
      data.recordSubject='Destino (opcional)';data.recordOptional=true;
      tier.sightFx={guesses:tier.uses??0,north:true,location:n>=6,threshold:n===10?5:8,
        text:i===0?'O mestre descreve o caminho.':i===1?'Memoriza ou produz mapas simples.':'Memoriza e produz mapas detalhados. O mestre indica as rotas possíveis.'};
      delete tier.uses;delete tier.skillDifficulty.note;
      tier.usesKeepEffect=true;tier.useActionLabel='Registrar palpite';tier.usesExhaustedLabel='Palpites esgotados';
      return;
    }
    if(name==='rastreamento'){
      data.recordSubject='Trilha procurada (opcional)';data.recordOptional=true;
      tier.preparationTime=15;
      tier.skillDifficulty={name:'Ações Furtivas',value:n>=7?idx-2:0,optional:'Você está seguindo a trilha e pressentiu inimigos à espreita?'};
      tier.sightFx={meters:1000,trailAge:[4,24,48,72,168][idx],danger:5-idx,living:n>=5,energy:n===9,
        text:['Direção da trilha.','Número aproximado de seres.','Número exato e tipo aproximado.','Tipo exato das criaturas.','Reconhece a trilha pela aura.'][idx]};
      return;
    }
    if(name==='despistamento'){
      const i=[1,2,4,6,8,10].indexOf(n);
      data.recordSubject='Direção da trilha falsa (opcional)';data.recordOptional=true;
      tier.preparationTime=15;
      tier.skillDifficulty={name:'Manusear Armadilhas',value:Math.max(0,i-2),optional:'O teste faz parte do despistamento?'};
      tier.sightFx={falseTrail:[1,2,3,3,4,5][i],realTrail:Math.max(0,i-2),text:'O mestre interpreta a direção escolhida e os testes do perseguidor.'};
      return;
    }
    if(name==='localizar objeto'){
      data.recordOptional=true;tier.preparationTime=150;
      tier.sightFx={meters:({1:10,2:50,3:100,5:300,7:500,9:1000})[n],concentrate:2,retryMeters:500,
        text:'Teste de Aura. Rotineiro: vínculo. Fácil: direção. Médio: distância aproximada. Muito difícil: distância exata.'};
      return;
    }
    if(name==='espelho de agua'){
      delete data.dailyCastKey;data.recordOptional=true;
      tier.preparationTime=1200;
      tier.sightFx={touches:4,images:({1:1,3:3,9:5,10:10})[n]??0,clip:({5:15,7:60,9:120,10:180})[n]??0,
        text:'O mestre responde com fatos do dia e acompanha o limite diário.'};
      return;
    }
    if(name==='lendas'){
      data.recordOptional=true;
      for(const [key,m] of Object.entries(tier.variants??{local:tier})){
        const implant=key==='inserir';
        m.preparationTime=implant?n*3600:45;
        m.sightFx={testimonies:key==='relatos'?(n===6?3:5):key==='ouvir'?1:0,facts:n===6?1:n===8?2:0,
          text:({ouvir:'Existência da lenda.',examinar:'Examinar o que foi tocado.',epigrafe:'Informação principal.',impressao:'Impressão mais forte.',
            local:'Nome do lugar de origem.',relatos:'Os relatos devem trazer informações distintas.',identificar:'Identificar lenda implantada.',inserir:'Registrar a lenda até a quebra do encanto.'})[key]};
        if(implant){
          m.variantLabel='Implantar lenda';Object.assign(m.sightFx,{goldCost:10,words:25});
          m.recordOptional=false;
        }
      }
      return;
    }
    if(name==='contatos'){
      tier.preparationTime=n===1?0:n*3600;data.recordOptional=true;
      tier.sightFx={question:tier.recordWords,reply:[0,1,1,4,7][idx],goldCost:[0,10,18,23,30][idx],
        text:['Intuição geral.','Sim ou não.','Uma palavra livre.','Resposta curta.','Resposta detalhada.'][idx]};
      delete tier.recordWords;
      return;
    }
    if(name==='contatar espirito'){
      data.recordSubject='Espírito ou objeto do rito (opcional)';data.recordOptional=true;
      tier.preparationTime=n*3600;
      tier.sightFx={planes:({1:'Material e éter',2:'Ar e terra',4:'Água e fogo',6:'Astral e limbo',8:'Luz e trevas',10:'Infernais e divinos'})[n],
        silver:n*4,truthful:true,text:'O mestre interpreta o espírito e decide se é preciso um teste para obter informações.'};
      return;
    }
    if(name==='ventriloquismo'){
      tier.preparationTime=0;
      tier.sightFx={voiceRange:({1:1,2:3,3:10,4:20,6:30,8:50,10:70})[n],moveVoice:true,
        text:'A mesa escolhe a origem da voz. Pode combinar com outros efeitos sonoros.'};
      return;
    }
    if(name==='contatos mentais'){
      tier.preparationTime=0;
      Object.assign(tier,{limitRange:true,unlimitedTargets:tier.maxTargets==null,maxTargets:tier.maxTargets??2,rollMagic:tier.resolution==='rm'});
      tier.sightFx={send:n<=5,receive:n>1,suggest:n===9,
        text:n<=5?'O contato é voluntário.':'A mesa interpreta a leitura dos pensamentos e o efeito sobre o alvo.'};
      return;
    }
    if(name==='contatos musicais'){
      tier.preparationTime=0;
      Object.assign(tier,{limitRange:false,range:20,unlimitedTargets:false});
      tier.sightFx={melody:tier.recordWords,musicRM:true};
      delete tier.recordWords;
      return;
    }
    if(name==='mensagem dos sonhos'){
      tier.preparationTime=60;
      tier.sightFx={conversation:tier.dream.kind,listeners:tier.dream.max,secondsDream:tier.dream.seconds};
      delete tier.dream;delete tier.duration;delete tier.unit;
      return;
    }
    if(name==='elo empatico'){
      tier.preparationTime=n*3600;
      data.recordOptional=true;
      Object.assign(tier,{limitRange:true,range:1,unlimitedTargets:false,minTargets:2});
      tier.sightFx={bondAlarm:true,compass:n>=2,sharedDream:n>=4,viewMin:n>=6?30:0,splitMin:n>=8?1:0,
        projectMin:n===10?5:0,meditate:n===10?5:0,projectFA:5,silver:n===1?5:0,goldCost:({2:1,4:2,6:4,8:8})[n]??0,
        text:'A mesa acompanha a meditação, os usos compartilhados e as informações transmitidas.'};
      return;
    }
    if(name==='identificacao'||name==='leitura espelhada'){
      const identity=name==='identificacao';
      if(identity)data.recordSubject='Pessoa representada (opcional)';
      data.recordOptional=true;tier.preparationTime=identity?150:1800;
      tier.sightFx=identity?{contactRM:true,revisit:7,
        text:['Amizade longa e perfil conhecido.','Amizade de um a cinco anos.','Amizade com alguns segredos.',
          'Contato de um mês a um ano.','Conhecido há pelo menos um dia.'][idx]}:
        {contactRM:true,pages:n===10?2500:[1,20,100,500][idx],syncAt:30,nameAt:60,thoughtAt:300,recentAt:1800,daysAt:3600,goalAt:14400,
        text:'A mesa mede a leitura e decide quando se perde a concentração ou se esgota o texto.'};
      return;
    }
    if(name==='leitura'||name==='leitura de habitos'){
      const habit=name==='leitura de habitos';
      data.recordOptional=true;data.divination=true;
      tier.preparationTime=0;
      tier.skillDifficulty={name:habit?'Percepção':'Códigos',value:habit?Number(n===5):Math.max(0,idx-1),
        optional:habit?'Está verificando se os hábitos observados são fingidos?':'O teste é para decifrar a obra tocada?'};
      tier.sightFx={grantedRolls:1,...(habit?{socialClass:n===1||n===7,originInfo:n===3||n===7,
        profession:n===5||n===7,detectFake:n===7,text:n===7?'O mestre fornece detalhes adicionais.':'O mestre interpreta os gestos observados.'}:
        {pageTime:n<=3?1:0,findCode:n>=3,magicScript:n===9,memorize:n>=7,fillMissing:n>=7?30:0,finishSpell:n===9,
          text:['Língua conhecida.','Língua civilizada ou selvagem.','Língua civilizada ou selvagem.','Língua atual do plano material.','Língua atual ou morta do plano material ou infernal.'][idx]})};
      return;
    }
    if(name==='necroconhecimento'){
      tier.preparationTime=n*3600;data.recordOptional=true;
      tier.sightFx={questions:tier.uses,corpseRange:2,silver:n*5,deathLimit:['1 hora','1 dia','1 mês','1 ano','10 anos'][idx],
        lastSeconds:idx*15,hearDead:n>=3,smellDead:n>=5,seeDead:n>=7,touchDead:n>=9,earlySense:n===9};
      delete tier.uses;
      tier.useActionLabel='Registrar pergunta';
      return;
    }
    if(name==='intuicao'){
      delete data.dailyCastKey;
      if(data.innatePower){
        delete tier.unit;
        tier.preparationTime=0;data.divination=true;
        tier.sightFx={clueWords:5,clueDays:1,text:'Pista sobre o paradeiro do assassino. Pode vir por imagens, odores ou sons.'};
      }else{
        tier.preparationTime=15;
        tier.sightFx={warnRadius:15,surprise:n>=5?'full':'partial',counterBonus:[1,2,4,6,8][idx],counterUses:tier.uses,
          techniques:'Ataque Oportuno'+(n>=7?', Esquiva':'')+(n===9?', Desviar':'')};
        delete tier.uses;tier.useActionLabel='Registrar uso do bônus';
        tier.usesExhaustedLabel='Bônus usado. O alerta permanece ativo.';
      }
      return;
    }
    if(name==='sonho providencial'){
      Object.assign(tier,{preparationTime:600,limitRange:true,range:1});
      tier.sightFx={sleepSeconds:7200,awakeSeconds:86400,suspendKarma:true,untilSleep:true,instructions:n===10?2:1,
        lessonBonus:n===1||n===10,lessonExtra:n===2||n===10,lessonDetail:n===4||n===10,lessonRank:n===6||n===10,lessonStep:n===8||n===10,
        bonusFirst:1,bonusExtra:2,trainedRank:1,colorSteps:1};
      return;
    }
    if(name==='lenda viva'||name==='lenda vivida'){
      const vivid=name==='lenda vivida',i=vivid?[1,2,4,6,8,10].indexOf(n):idx;
      tier.preparationTime=3600*n;
      delete data.recordTriggerWords;
      tier.sightFx={storyWords:40,knownRM:!vivid,newRM:true,allowNew:vivid,breakRM:true,touchLegend:vivid,
        goldCost:[1,3,6,12,24,48][i],objectSize:vivid?'2 m³':'2 m × 2 m × 2 m',
        village:vivid?(n<=2?'Aldeia':n<=6?'Aldeia ou vila':'Aldeia, vila ou cidade'):'Local da lenda',
        text:'Acredita no retorno da lenda. A mesa interpreta os presságios.'};
      return;
    }
    if(name==='mascara'){
      delete tier.extraNote;data.recordOptional=true;
      tier.variants={};
      for(const [key,label,rounds,difficulty] of [
        ['simple','Alteração leve',1,'Rotineiro ou fácil'],['random','Forma imaginada',5,'Médio'],
        ['known','Rosto conhecido',10,'Difícil'],['foreign','Outra raça humanoide',15,'Muito difícil'],
        ['exotic','Forma não humanoide',20,'Absurdo']]){
        tier.variants[key]={variantLabel:label,preparationTime:rounds*15,sightFx:{faceColor:n>=2,perception:difficulty,listen:'Difícil',
          text:'A cabeça muda e a voz conserva o zumbido do diapasão. A mesa interpreta a semelhança.'}};
      }
      return;
    }
    if(name==='replicas ilusorias'){
      tier.preparationTime=0;tier.useActionLabel='Dissipar uma réplica';
      tier.sightFx={copies:n<5?1:n<9?3:5,soundCopy:n>=9,copyRange:50,text:'Posicione as imagens na mesa e retire uma a cada ataque contra ela.'};
      return;
    }
    if(name==='camuflagem'){
      tier.preparationTime=15;
      tier.maxTargets=data.maxTargets;tier.unlimitedTargets??=false;tier.limitRange=true;tier.range=1;
      tier.endOnMovement??=false;tier.useTimer=!!tier.duration;
      tier.duration??=10;tier.unit??='minutes';tier.condition??='Até perder a camuflagem';
      tier.sightFx={detectRank:'Muito difícil',pace:n<=2?0:n===4?1:n===6?2:50,relativePace:n>=8,
        text:n===1?'Vegetação densa, desnível acentuado ou escuridão.':n===2?'Vegetação ou desnível mediano.':n===10?'Inclui ambientes não naturais.':'Vegetação baixa ou pequeno desnível.'};
      return;
    }
    if(name==='imagem'||name==='ilusoes'){
      const image=name==='imagem';
      data.recordOptional=true;
      delete tier.extraNote;
      tier.preparationTime=image?(n<=2?15:n<=6?45:n*3600):0;
      tier.limitRange=true;tier.range=tier.scenePointRange??data.scenePointRange??(image?50:100);
      tier.unit??=data.unit;
      tier.sightFx={moveFigure:!image,breakTouch:true,focusMove:!image,fadeFar:!image,
        ...(image?{edgeSize:({1:10,2:10,4:30,6:45,8:75,10:100})[n],goldCost:n===8?3:n===10?10:0}:
          {volumeImage:[1,2,5,10,20][idx],smellRadius:[3,5,10,15,20][idx],intensity:['Muito leve','Leve','Médio','Forte','Muito forte'][idx],
           soundPower:['Uma pessoa falando','Cinco pessoas falando','Rugido de leão','Urro de dragão','Grande evento natural'][idx],
           imageSight:true,imageSound:true,imageSmell:true,imageTaste:true})};
      return;
    }
    if(name==='pseudoconsciencia'||name==='pseudomateria'){
      const mind=name==='pseudoconsciencia';
      tier.preparationTime=0;delete tier.extraNote;
      const m=tier.illusionAddon?.matter;
      tier.sightFx=mind?{autonomy:tier.illusionAddon?.mind?.range??10,limitMind:true,
        reactions:n===1?'Reações simples.':n<=5?'Gestos, expressões e conversa inteligente.':'Decide segundo a vontade do evocador.'}:
        {bodyEF:m?.ef??1,bodyEH:m?.eh??0,bodyMax:m?.damage??0,bodyDefense:m?.defense??1,bodyAttack:m?.attack??0,
          staticDefense:1,bodyNote:'O mestre resolve o toque, a descrença e o ataque da figura.'};
      return;
    }
    if(name==='ilusao completa'){
      delete tier.extraNote;data.recordOptional=true;
      tier.preparationTime=0;
      tier.sightFx={sumLimit:tier.illusionLimit,checkSum:true,allowFrame:true,allowMotion:true,allowMind:true,allowBody:true,
        inheritRange:true,inheritTime:true,contactRM:true};
      tier.range=100;tier.limitRange=true;tier.duration=10;tier.unit='rounds';
      return;
    }
    if(name==='invisibilidade'){
      const modern=!!data.levels[2].allowManualObject||data.modernVeil===true;
      if(modern)data.modernVeil=true;
      tier.variants={};
      if(n>1)tier.variants.creature={
        variantLabel:'Criatura ou grupo',preparationTime:0,invisible:true,limitRange:true,range:1,
        endOnMovement:n===2,rollMagic:false,maxTargets:tier.maxTargets,
        sightFx:{veil:true,breakSpell:true,breakStrike:true,breakTechnique:modern,breakGroup:modern,groupLimit:modern?20:0,
          veilPenalty:modern?2:0,veilSense:modern?'Muito difícil':'',
          veilMove:n===2?'Permanecer imóvel.':n===4?'Sem movimentos rápidos.':modern?'Pode correr e saltar. Em grupo, andar e manter concentração.':'Evite movimentos bruscos.'}
      };
      if(n===1||modern)tier.variants.object={
        variantLabel:'Objeto',preparationTime:0,targetMode:'self',invisible:false,recordSubject:'Objeto (opcional)',recordOptional:true,
        sightFx:{objectSide:({1:50,2:100,4:150,6:200,8:300,10:500})[n],veilNote:'O objeto fica invisível. A mesa verifica o toque e a posse.'}
      };
      delete tier.maxTargets;delete tier.manualOnly;delete tier.allowManualObject;delete tier.invisible;delete tier.confirm;
      return;
    }
    if(name==='ausencia'){
      tier.preparationTime=0;tier.invisible=true;
      tier.sightFx={recognition:({1:'Nenhuma',3:'Baixa',5:'Média',8:'Alta'})[n],
        veilNote:'A mesa avalia a roupa, o movimento e quem procura o evocador.'};
      return;
    }
    if(name==='brumas da noite'){
      tier.preparationTime=45;tier.shape='point';tier.limitRange=true;tier.range=50;
      tier.sightFx={fogRadius:({1:2,2:4,4:8,6:16,8:32,10:64})[n],fogDetect:n>=6,
        fogAll:n===10,fogReach:n===6?8:16,clearSight:4,stealthSteps:1,mysticism:'Muito difícil'};
      return;
    }
    if(name==='vigilia'){
      tier.preparationTime=15;tier.limitRange=true;tier.range=1;tier.requireTargets=false;
      tier.sightFx={vigil:true,senseZero:n===1,senseColumn:0,sensitivity:n>=3,sensitivityZero:n===3,sensitivityColumn:0,
        noTraining:-7,minorSkills:n===9,minorColumn:0,minorTask:'Rotineiro',restBody:true,restHero:true,restKarma:25,
        wakeEarly:true,nightMove:n<5?'Acorda com perigo iminente.':n===5?'Pode andar em direção predefinida e evitar obstáculos.':'Pode falar, seguir caminhos e realizar tarefas simples.'};
      return;
    }
    if(name==='pocao da comunicacao'){
      const recipe=tier.potion,e=recipe.effect;
      tier.preparationTime=n*3600;
      tier.sightFx={communication:true,eloquence:!!e.speechBonus,eloquenceLevel:e.speechBonus==='level',eloquenceBonus:1,
        eloquenceSkills:'Empatia, Extrair Informação, Liderança, Negociação, Persuasão, Enganação, Língua, Línguas',
        telepathy:[4,8,10].includes(n),contactRM:true,speechRange:n===4?15:n===8?100:0,
        speechLanguages:n===2?'Qualquer idioma.':n===8?'Idioma do interlocutor, em voz alta ou por telepatia.':'',
        speechInstructions:n===10?'Beba antes de dormir e pense no interlocutor. A conversa ocorre durante o sonho.':''};
      return;
    }
    if(name==='premonicao'){
      delete data.prophecyOnce;data.recordOptional=true;
      tier.preparationTime=75;
      tier.sightFx={revelations:tier.uses,years:({11:5,13:10,17:15,20:30})[n],dialogue:n===20,
        text:({11:'Flashes nítidos.',13:'Cenas de até cinco minutos.',17:'Visão clara e nítida.',20:'Visão de fatos, locais e pessoas.'})[n]};
      return;
    }
    if(name==='pressagio'){
      delete data.dailyAuraLimit;data.recordOptional=true;data.divination=true;
      tier.preparationTime=30;
      tier.sightFx={horizon:n,luck:n>=3,objects:n>=5,creatures:n>=7,others:n>=9,
        text:'A mesa interpreta o perigo e acompanha as consultas diárias pela Aura.'};
      return;
    }
    if(name==='previsibilidade'){
      data.recordOptional=true;
      Object.assign(tier,{preparationTime:0,limitRange:true,range:data.range,
        sightFx:{observe:4,text:({1:'Próxima frase comum.',3:'Próxima atitude simples.',5:'Próxima atitude complexa.',8:'Próxima ação em combate.'})[n]}});
      return;
    }
    if(name==='detectar intencao'){
      tier.preparationTime=0;
      tier.sightFx={details:n>=8,audience:({1:'Evocador',2:'Evocador',4:'Evocador e acompanhantes',6:'Pessoa mencionada',8:'Pessoa mencionada',10:'Pessoa citada ou próxima'})[n],
        text:n===10?'Intenção precisa.':n===1||n===6?'Presença de intenção forte.':'Categoria da intenção forte.'};
      return;
    }
    if(name==='antecipacao'){
      const amount=({11:1,13:2,15:3,17:4,20:6})[n];
      Object.assign(tier,{preparationTime:15,targetMode:'targets',requireTargets:true,maxTargets:1,casterEffect:true,
        sightFx:{focus:true,closePenalty:amount,farPenalty:amount,attackBonus:amount,
          text:'O mestre anuncia o ataque antes da iniciativa.'+(n===20?' Identifica magia, arma ou projétil.':n>=17?' Indica corpo a corpo, distância ou magia.':n>=15?' Indica corpo a corpo ou distância.':'')}});
      return;
    }
    if(name==='perspicacia'){
      Object.assign(tier,{preparationTime:15,limitRange:true,range:data.range,duration:data.duration,unit:data.unit,
        sightFx:{perFailure:2,text:'Compartilhe as fraquezas observadas com quem você avisar.'}});
      return;
    }
    if(name==='olho animal'){
      Object.assign(tier,{preparationTime:15,limitRange:true,rollMagic:true,skipRMUnstaged:true,
        skillDifficulty:{name:'Usar os Sentidos',value:-1},
        sightFx:{swap:1,text:'O mestre indica quem está ao alcance. No transe, o evocador vê pelo alvo. A mesa acompanha a troca e encerra o vínculo em caso de morte.'}});
      return;
    }
    if(name==='olhos das sombras'){
      tier.preparationTime=0;
      tier.sightFx={meters:({1:150,2:300,4:500,6:1000,8:2000,10:5000})[n],speed:2,
        smell:n>=2,audio:n>=6,touch:n===10,kg:n===10?2:0,breakOnHurt:true,
        text:'O corpo fica em transe. A sombra vê em tons de cinza. A mesa acompanha a iluminação e o retorno da sombra.'};
      return;
    }
    if(name==='terceiro olho'){
      const mode=focus=>({variantLabel:focus?'Concentrar em um adversário':'Todos os adversários',
        targetMode:focus?'targets':'self',casterEffect:focus,...(focus?{maxTargets:1}:{}),preparationTime:0,
        duration:15,unit:'rounds',sightFx:{focus,closePenalty:(idx+1)*(focus?2:1),farPenalty:(n+1)*(focus?2:1),
          text:focus?'Marque um adversário. Os demais atacam normalmente.':'Aplica-se aos ataques contra o evocador.'}});
      delete tier.duration;delete tier.unit;
      tier.variants={all:mode(false),focus:mode(true)};
      return;
    }
    if(name==='sentido natural'){
      tier.preparationTime=75;
      tier.skillDifficulty={name:'Usar os Sentidos',value:-1,otherwise:n>=7?idx-2:0,optional:'Você está percebendo os arredores do seu corpo físico?'};
      tier.sightFx={meters:[50,120,300,500,1000][idx],senses:idx+1,gap:5,speed:1,breakOnEF:true,fullHit:true,
        text:'A mesa acompanha a caminhada entre as plantas, os obstáculos e a chegada dos sentidos.'};
      return;
    }
    if(name==='tremor sensorial'){
      data.recordOptional=true;
      tier.preparationTime=30;
      tier.sightFx={meters:[30,50,100,150,200][idx],size:n>=5,count:n>=7,distance:n>=7,velocity:n>=9,
        text:'O mestre informa se há movimento e estima os detalhes percebidos.'};
      return;
    }
    if(name==='projecao sensorial'){
      Object.assign(tier,{preparationTime:45,limitRange:true,range:tier.scenePointRange,
        sightFx:{senses:n>=8?3:n>=4?2:1,choices:'Visão, audição e olfato',
          text:'O ponto é fixo. A mesa decide o que se percebe e acompanha os sentidos projetados, ausentes do corpo.'}});
      delete tier.scenePointRange;
      data.recordSubject='Sentidos projetados (opcional)';data.recordOptional=true;
      return;
    }
    if(name==='clarividencia'){
      tier.preparationTime=150;data.recordOptional=true;
      tier.sightFx={gold:n,player:n>=5,audio:n>=9,text:'A mesa decide a precisão do vislumbre. O futuro pode mudar.'};
      return;
    }
    if(name==='faro'){
      tier.preparationTime=0;
      data.recordSubject='Odor procurado (opcional)';data.recordOptional=true;
      tier.skillDifficulty={name:'Usar os Sentidos',value:idx+1,optional:'Este teste é para farejar?'};
      tier.sightFx={meters:1000*(idx+1),traits:[1,2,4,6,10][idx],age:[0,0,5,10,15][idx],rain:n>=5,approach:n>=7,
        impossible:n===9,text:'A mesa confere as amostras e o que o odor revela.'};
      return;
    }
    if(name==='sexto sentido'){
      tier.preparationTime=75;
      tier.sightFx={weather:n>=2?n:0,emotion:n>=4,lie:n>=6,danger:n>=8,impossible:n===10,
        unlimited:false,uses:tier.uses,
        surprise:({4:'Teste extra Difícil para surpresa parcial.',6:'Teste Médio contra surpresa parcial ou completa.',
          8:'Imune à surpresa parcial. Teste Fácil contra a completa.',10:'Imune à surpresa parcial e completa.'})[n]??'',
        text:[n>=2?'Clima: Fácil.':'',n>=4?'Emoções: Médio.':'',n>=6?'Mentiras: '+(n>=8?'Médio.':'Difícil.'):'',
          n>=8?'Perigo: '+(n===10?'Difícil.':'Muito Difícil.'):'',n===10?'Em 1, nova tentativa com dois graus a mais.':''].filter(Boolean).join(' ')};
      delete tier.uses;
      return;
    }
    if(name==='visao de batalhas'){
      const {passado:p,futuro:b}=tier.variants;
      delete p.confirm;delete b.confirm;delete p.extraNote;
      p.preparationTime=b.preparationTime=0;p.recordOptional=true;
      p.sightFx={meters:10,days:[1,7,30,361,4693][idx],text:'O mestre descreve fragmentos da batalha ligada ao vestígio.'};
      b.limitRange=true;
      b.sightFx={allies:b.maxTargets,guards:b.uses??0,follow:true,text:b.extraNote.split(' Consuma')[0]};
      delete b.maxTargets;delete b.uses;delete b.extraNote;
      return;
    }
    if(data.useKey==='visao-canideos'){
      tier.sightFx={passive:true,apply:true,text:'A mesa interpreta a comunicação por sons, movimentos, expressões e cheiro.'};
      return;
    }
    tier.preparationTime=0;
    if(tier.unit==='seconds'&&tier.duration%3600===0){tier.duration/=3600;tier.unit='hours'}
    if(name==='visao noturna'){
      const classic=!!data.levels[2];
      const profile=(dark,magic,full)=>({apply:true,dark,magic,full});
      Object.assign(tier,{limitRange:true,range:1,unlimitedTargets:false,touchFromEdge:true});
      if(classic||n<5)tier.sightFx=profile(n>=2,n===4,n===4);
      else{
        const options={
          natural:{variantLabel:'Escuridão natural',maxTargets:tier.maxTargets,sightFx:profile(true,false,false)},
          partial:{variantLabel:'Escuridão mágica parcial',maxTargets:n===5?1:tier.maxTargets,sightFx:profile(true,true,false)}
        };
        if(n>=7)options.total={variantLabel:'Escuridão mágica total',maxTargets:n===9?2:1,sightFx:profile(true,true,true)};
        tier.variants=options;
      }
      return;
    }
    if(name==='visao animal'){
      tier.sightFx={apply:true,dark:n>=4,magic:n>=8,full:n>=8,normal:n>=10?5:n>=6?3:n>=2?2:1,dim:n>=8?3:n>=4?2:1,black:n>=8?2:n>=4?1:0};
      return;
    }
    if(name==='visao mistica'){
      Object.assign(tier,{duration:10,unit:'rounds',preparationTime:15,defenseAdjustment:[1,2,2,3,4][idx],
        sightFx:{apply:n>=5,dark:n>=5,normal:n===1?2:3,hidden:n===9}});
      return;
    }
    if(name==='visao periferica'){
      tier.preparationTime=15;
      tier.sightFx={eyes:n===10?4:n===1?1:2,glare:2,meters:100};
      return;
    }
    if(name==='visao da alma'){
      tier.sightFx={auras:true,depth:n>=3?30:0,hostile:n>=5,ethos:n>=7,compare:n>=5};
      return;
    }
    if(name==='visao termica'){
      Object.assign(tier,{duration:5,unit:'rounds',sightFx:{heat:true,meters:20+15*idx,
        text:['Pontos de calor difusos, sem separar formas muito próximas.','Contornos aproximados. Usar os Sentidos (Médio) para identificar.',
          'Distingue as formas com precisão.','Contornos muito nítidos.','Traços pessoais e identificação com Usar os Sentidos, a critério da mesa.'][idx]}});
      return;
    }
    if(name==='visao penetrante'){
      tier.preparationTime=15;
      tier.sightFx={metal:true,meters:100,copper:n>=3,silver:n>=5,noble:n>=7,wood:n>=7,stone:n>=9,
        text:n===1?'Examine uma pessoa ou um objeto.':'A mesa revela o conteúdo metálico que puder ser visto.'};
      return;
    }
    data.recordOptional=true;
    if(name==='visao espelhada'){
      tier.preparationTime=15;
      data.recordSubject='Espelhos de entrada e saída (opcional)';
      tier.sightFx={mirror:true,meters:[100,1000,10000,100000,0][idx],outputs:3,audio:n>=3,voice:n>=7,
        text:'O mestre pode pedir Observar ou Escutar.'};
      return;
    }
    if(name==='visao de cena'){
      data.recordSubject='Rastro e acontecimento (opcional)';
      tier.preparationTime=300;
      tier.sightFx={hours:[1,3,6,12,24][idx],minutes:n===1?1:10,audio:false,
        text:['Formas e cores desfocadas.','Seres borrados, diferenças de porte e raça visíveis.','Reconhece rostos conhecidos.',
          'Identifica até rostos desconhecidos.','Distingue detalhes e permite leitura labial.'][idx]};
      return;
    }
    if(name==='visao do passado'){
      data.recordSubject='Pessoa, objeto ou local e acontecimento (opcional)';
      tier.preparationTime=600;
      tier.sightFx={days:[7,15,60,361,3610][idx],price:8*n,text:n<5?'Formas e cores, sem detalhes.':'Visão nítida dos momentos escolhidos.'};
      return;
    }
    if(name==='visao arcana'){
      data.recordSubject='Objeto tocado (opcional)';
      tier.preparationTime=30;
      tier.sightFx={hours:[12,24,72,168,336][idx],text:['Pouco nítida. Observar (Difícil).','Observar (Médio).','Observar (Fácil).',
        'Observar (Rotineiro).','Visão nítida.'][idx]};
      return;
    }
  }
  if(kind==='music'){
    delete data.note;delete tier.note;
    tier.preparationTime??=name==='ondas sonoras'?15:tier.mysticDuet?n*3600:0;
    if(name==='dueto magico'){
      data.targetMode='targets';data.requireTargets=true;data.maxTargets=1;
      tier.duration=10;tier.unit='rounds';
      tier.bardDuet??={levels:({1:1,3:2,4:2,5:3,7:3,9:4})[n],damage:({4:4,7:8,9:12})[n]??0,fatigue:15,rest:10};
      tier.limitRange??=false;tier.range??=10;
      return;
    }
    if(tier.mysticDuet){
      tier.mysticDuet={limited:true,share:true,divisor:5,split:true,aura:true,silver:3*n,...tier.mysticDuet};
      return;
    }
    if(tier.musicSync){
      tier.range??=data.range??2;tier.limitRange??=true;
      tier.syncFx??={matchLevel:true,matchKarma:true};
      data.recordSubject='Nome da magia | voz ou instrumento';
      return;
    }
    if(data.unit)tier.unit??=data.unit;
    if(tier.perception){
      tier.perception.amplify??=true;
      if(tier.perception.kind==='chord'){
        const p=tier.perception;
        tier.perception={demons:true,elementals:n>=13,undead:n>=17,countKinds:n>=17,
          notice:n>=14,item:n>=15,observe:2,meters:1,magic:n>=18,listen:1,objects:n>=19,
          illusions:n>=20,delay:2,difficulty:'Médio',...p};
        for(const [i,[at,count,value]] of [[11,13,9],[14,15,7],[17,18,5],[19,19,3],[20,20,0]].entries()){
          if(n<at)continue;
          tier.perception['aura'+i]??=value;
          tier.perception['count'+i]??=n>=count;
        }
      }
    }else if(tier.bardEncore){
      data.recordSubject='Nome da magia anterior';
      tier.bardEncore={rounds:5,uses:1,skip:true,...tier.bardEncore};
    }else if(name==='amplificador sonoro'){
      data.recordOptional=true;
      tier.amplifier??={meters:({1:5,3:10,5:15,7:30,9:50,10:100})[n],automatic:true};
    }else{
      tier.soundCreation??={meters:10,standalone:true,
        reminder:'A mesa escolhe o objeto que produz o som e quais magias sonoras são inibidas.'};
    }
    return;
  }
  if(kind==='shade'||kind==='callCreature'){
    const shade=kind==='shade',guardian=name==='guardiao das aguas';
    const envoy=name==='apelo',geo=name==='geoanimacao',undead=name==='criacao';
    if(name==='marionetes misticas'){
      for(const [k,v] of Object.entries(tier.variants)){
        const {range,capacity,rounds}=v.puppetRite;
        delete v.confirm;
        delete v.maxTargets;
        const f=v.puppetRite={action:k};
        if(k==='create'||k==='upgrade'){
          Object.assign(f,{range,limited:true});
          v.preparationTime=0;v.limitRange=true;v.range=k==='create'?2:1;
        }
        if(k==='create'){
          delete v.scenePointRange;
          v.variantLabel='Encantar nova marionete';
          v.recordSubject='Nome | simples ou realista | comprada ou fabricada (só o nome é obrigatório)';
          Object.assign(f,{body:7,collapse:16,repair:1,repairEH:1,interval:3600,
            simple:2,real:5,connectors:5,discount:50,charge:false,checkSkill:false,skill:'Carpintaria',easy:3,hard:5});
        }
        if(k==='animate'){
          v.variantLabel='Animar marionetes';
          Object.assign(f,{capacity,rounds,delay:1,channel:n===9,redirect:true,fragile:true});
        }
        if(k==='focus')Object.assign(f,{expose:true,still:true,defenseless:true});
      }
      return;
    }
    if(['replicas','sosia','personificacao'].includes(name)){
      delete data.confirm;delete tier.note;
      for(const v of Object.values(tier.variants??{main:tier})){
        const f=v.arcaneClone;
        const replica=f.kind==='replica',double=f.kind==='double',renew=f.action==='renew';
        delete v.confirm;delete v.instant;
        v.preparationTime=replica?45:double||f.instant?0:300;
        Object.assign(f,{fixed:replica?2:double||f.instant?0:1,percent:double?50:f.instant?20:0});
        if(!renew){
          Object.assign(f,{limited:f.range!=null,range:f.range??1000,body:replica?2:0});
          if(!replica)Object.assign(f,{shock:1,placement:5,limitPlacement:true});
        }
        if(replica){
          f.shared=true;f.collapse=1;
          delete tier.amountMax;delete tier.amountMin;
        }else if(double){
          f.rest=1;f.charge=true;
          if(renew){
            delete v.recordSubject;delete v.minTargets;delete v.maxTargets;
            v.limitRange=true;f.years=50;
          }else{
            v.recordSubject='Magias da ficha por nome ou ID, separadas por | (opcional)';
            v.recordOptional=true;v.recordChars=800;
            Object.assign(f,{maximum:3,backlash:50,defaultSpell:f.slots?'':'Mutação'});
          }
        }else{
          v.variantLabel=f.instant?'Personificação rápida':'Personificação normal';
          f.lock=true;f.replace=true;
        }
      }
      return;
    }
    if(name==='cronogenesis'){
      delete data.note;
      for(const v of Object.values(tier.variants)){
        const f=v.chronogenesis,permanent=f.kind==='permanent';
        delete v.confirm;delete v.extraNote;
        Object.assign(v,{useTimer:!permanent,condition:'Até a destruição ou substituição',preparationTime:0,
          limitRange:true,range:v.summonRange,summonIndependent:false,summonHostile:false,
          summonFx:{forms:v.summonBlueprint,leashed:false,leash:10}});
        Object.assign(f,{percent:f.life?20:0,charge:false,single:true,replace:permanent,death:permanent});
      }
      return;
    }
    if(name==='fortalecimento metalico'){
      delete data.confirm;delete data.note;delete data.duration;delete data.unit;
      Object.assign(tier,{preparationTime:30,duration:20,unit:'rounds',limitRange:true,range:1});
      return;
    }
    if(['artificio','fabricacao divina'].includes(name)){
      delete data.confirm;delete data.duration;delete data.unit;
      delete tier.note;
      for(const [key,v] of Object.entries(tier.variants)){
        delete v.note;
        const f=v.craftwork;
        v.preparationTime=0;
        Object.assign(f,{minimum:f.minimum??0,shift:f.shift??0,required:f.required??'',
          pair:name==='artificio',haste:true});
      }
      return;
    }
    if(name==='mestre artifice'){
      delete data.note;delete data.confirm;delete tier.note;
      data.recordSubject='Habilidade de montagem ou desmontagem (opcional, substitui o padrão do FX)';
      data.recordOptional=true;
      Object.assign(tier,{preparationTime:0,limitRange:true,range:1,duration:1,unit:'hours',useTimer:false,
        condition:'Até esgotar os testes de montagem ou desmontagem',
        benchFx:{kind:'master',skill:'Trabalhos Manuais',shift:({1:1,5:2,9:3})[n]}});
      return;
    }
    if(name==='forja fria'||name==='segredo de artifice'){
      const secret=name==='segredo de artifice';
      delete data.confirm;delete data.note;
      data.recordOptional=true;
      data.recordSubject=secret?'Tarefa (opcional)':'Metal tocado (opcional)';
      tier.recordTrigger=true;
      tier.recordTriggerLabel='RM, se houver (em branco dispensa o teste)';
      tier.preparationTime=0;
      tier.benchFx=secret?{kind:'haste',allowRM:true,gold:2,charge:false,speed:[2,3,20,60,240][(n-1)/2]}:
        {kind:'cold',allowRM:true,volume:tier.note.replace(/^Torna maleável a quantidade de metal correspondente a /i,'')};
      delete tier.note;
      return;
    }
    if(name==='manipular materiais'){
      delete data.confirm;delete data.note;delete tier.note;
      data.recordOptional=true;
      data.recordSubject='Material e trabalho (opcional)';
      for(const [key,v] of Object.entries(tier.variants)){
        v.preparationTime=key==='refinar'?600:0;
        v.benchFx={kind:key,volumeMax:tier.amountMax,limitVolume:false};
        if(key!=='refinar'){
          delete v.instant;
          Object.assign(v,{duration:1,unit:'rounds'});
          v.benchFx.speed=2;
        }
      }
      return;
    }
    if(name==='plantio dos irmaos'){
      const {prepare,plant,grow}=tier.variants;
      delete data.duration;delete data.unit;
      delete prepare.confirm;delete prepare.magicalPlanting.delay;
      prepare.preparationTime=0;
      Object.assign(prepare.magicalPlanting,{silver:5,charge:false});
      Object.assign(plant,{duration:10,unit:'minutes',limitRange:true,range:plant.scenePointRange});
      delete plant.scenePointRange;
      if(grow)delete grow.confirm;
      return;
    }
    if(name==='fertilidade'){
      delete data.condition;
      data.recordOptional=true;
      for(const [k,v] of Object.entries(tier.variants)){
        delete v.confirm;
        delete v.maxTargets;
        v.variantLabel=k==='grant'?'Conceder fertilidade':'Retirar fertilidade';
        Object.assign(v,{preparationTime:0,freeActivation:n===30,useTimer:false,duration:1,unit:'days',
          condition:'Até a mesa encerrar o ritual',useFixedForce:false,fixedForce:n});
        Object.assign(v.fertility,{roll:k==='remove',population:n!==11});
      }
      return;
    }
    if(['frutos','fitogenese','florescimento'].includes(name)){
      delete data.confirm;delete data.note;delete tier.note;
      data.recordOptional=true;
      const fruit=name==='frutos',field=name==='florescimento',i=[1,2,4,6,8,9,10].indexOf(n);
      Object.assign(tier,{preparationTime:fruit||field||n===10?0:150,limitRange:fruit,range:1});
      if(fruit)tier.gardenFx={size:['pequeno','médio','grande','qualquer'][(n-1)/2],fresh:3,revive:n===7};
      else{
        tier.useTimer=!!tier.duration;tier.duration??=30;tier.unit??='days';
        tier.condition??='Até a mesa encerrar';
        if(field)tier.gardenFx={hectares:({11:2,13:5,15:10,17:30,20:50})[n],benefit:'Campo Abençoado 10',purpose:'Terras férteis para plantio. A mesa interpreta o clima e a suspensão da bênção.'};
        else tier.gardenFx={radius:[2,7,10,20,30,50,100][i],gold:n===10?5:0,step:10,charge:false,
          plants:['Vegetação rasteira','Clareira e árvore menor','Plantas e árvores pequenas','Plantas, flores e árvores médias','Flores, plantas e raízes comestíveis','Árvores frutíferas grandes, plantas, flores e raízes comestíveis','Árvores frutíferas grandes, plantas, flores e raízes comestíveis'][i]};
      }
      return;
    }
    if(name==='materializar'){
      delete data.confirm;delete data.note;delete tier.note;
      data.recordSubject='Objeto replicado (opcional)';
      data.recordOptional=true;
      const index=[1,2,4,6,8,10].indexOf(n);
      for(const [key,v] of Object.entries(tier.variants)){
        const fast=key==='instantanea';
        v.variantLabel=fast?'Instantânea':'Preparada';
        v.preparationTime=fast?0:300;
        v.matrixFx={weight:3*2**index,properties:n===10?0:index+1,fixed:fast?0:1,percent:fast?20:0,
          lock:true,replace:true,allowRM:true,die:10,collapse:1};
        v.recordTrigger=true;
        v.recordTriggerLabel='RM da matriz com aura (deixe em branco para dispensar)';
      }
      return;
    }
    if(name==='provedor'){
      delete data.confirm;delete data.note;delete tier.note;
      data.recordSubject='Famílias ou comunidade atendida (opcional)';
      data.recordOptional=true;
      tier.provisionFx={people:({11:10,13:30,17:100,20:300})[n],lock:true};
      tier.preparationTime=0;
      return;
    }
    if(name==='ferramentas'){
      delete data.confirm;delete data.note;delete data.recordTrigger;delete data.recordTriggerWords;delete data.recordTriggerLabel;delete data.divination;
      data.recordSubject='Objeto ou conjunto e tarefa (opcional)';
      data.recordOptional=true;
      tier.borrowedTools={volume:tier.note,weeks:n};
      delete tier.note;
      Object.assign(tier,{preparationTime:30,useTimer:false,duration:1,unit:'hours'});
      return;
    }
    if(name==='invocar instrumento'||name==='conjurar objetos'){
      delete data.confirm;delete data.note;delete tier.note;delete tier.confirm;
      const j=(n-1)/2;
      if(name==='invocar instrumento'){
        data.recordSubject='Nome de um instrumento por ritual';
        tier.preparationTime=86400;
        tier.instrumentFx={slots:[1,1,1,2,4][j],gold:[3,5,10,15,20][j],charge:false,replace:true,weight:20};
      }else{
        for(const [mode,v] of Object.entries(tier.variants??{mao:tier})){
          v.preparationTime=0;
          v.objectCreation={weight:[1,5,10,20,40][j]};
          if(mode==='mapa'){v.range=v.scenePointRange;delete v.scenePointRange}
          if(mode!=='mao')v.limitRange=true;
          if(v.targetMode==='targets'){
            v.requireTargets=true;v.rollMagic=mode==='resiste';v.useFixedForce=false;v.fixedForce=n;
          }
        }
      }
      return;
    }
    if(name==='amigo imaginario'){
      for(const v of Object.values(tier.variants)){
        const f=v.dreamFriend;
        delete v.confirm;
        if(f.kind==='save')continue;
        if(f.kind==='create'){
          v.preparationTime=0;
          v.recordSubject='Nome | personalidade opcional | ID ou UUID da ficha (opcional)';
          Object.assign(f,{model:'',gold:n,charge:false});
        }else{
          const brief=f.kind==='brief';
          Object.assign(v,{preparationTime:brief?15:60,summonIndependent:false,summonHostile:false});
          Object.assign(f,{limited:true,distance:5,leashed:true,leash:100,sleep:true,empty:true,timed:brief,
            ...(brief?{aura:true,maximum:1}:{uses:1})});
        }
      }
      return;
    }
    if(name==='criado-guia'){
      for(const v of Object.values(tier.variants??{main:tier})){
        delete v.confirm;
        const act=v.guideServant;
        if(act==='conjure'){
          v.recordSubject='Patrono | solo, voo ou nado | atributos | habilidades | técnica (opcional, substitui os padrões do FX)';
          v.recordOptional=true;v.limitRange=true;
        }
        if(act==='grow'){
          v.recordOptional=true;
          v.recordSubject='Habilidade | técnica | atributos separados por vírgula (opcional)';
        }
        if(act==='trance')v.recordSubject='Rodadas de transe';
        if(['conjure','grow'].includes(act))v.preparationTime=0;
        v.guideFx={
          conjure:{gold:2,charge:false,offering:10,hide:false,ef:10,eh:10,vb:30,other:15,special:25,stage:1,
            attributes:'2,1,1,1,-1,0,0',skills:'',technique:'',patron:'',movement:'solo',radius:10000,awake:false},
          trance:{rounds:20,expose:true},call:{uses:1,meters:2},dismiss:{uses:1,meters:2},safe:{uses:1},
          grow:{gold:2,charge:false,cap:true,limited:true,distance:9,eh:4,column:1,skillGain:1,techGain:1,
            skill:'',technique:'',stages:'5,9,13,17',attributeMax:2,threshold:20,extra:2,finalMax:3},
          extend:{uses:2,cap:true}
        }[act];
        if(!v.guideFx)delete v.guideFx;
      }
      return;
    }
    if(name==='familiar'){
      delete data.confirm;delete data.recordTriggerWords;
      data.recordTriggerLabel='Magias da ficha por nome ou ID, separadas por | (opcional)';
      data.recordTriggerChars=1800;data.recordTriggerWords=300;
      data.recordSubject='Ficha do familiar (nome, ID ou UUID)';
      data.recordOptional=true;
      tier.preparationTime=10800;
      Object.assign(tier.familiar,{ef:1,model:'',spells:'',size:20,ward:true,leashed:true,leash:1,stun:1});
      return;
    }
    if(name==='criatura disforme'){
      delete data.range;delete data.maxTargets;
      for(const v of Object.values(tier.variants)){
        delete v.confirm;
        const f=v.deformedUndead;
        if(f.action==='abandon')continue;
        Object.assign(f,{byBody:f.kind==='per-corpse',checkDeath:false});
        Object.assign(v,{limitRange:true,range:1,maxTargets:60});
        if(f.action==='prepare'){
          v.recordOptional=true;
          v.recordSubject='Grupos (opcional). Separe os nomes ou IDs por vírgula e os grupos por |. Primeiro o corpo-base.';
        }
      }
      return;
    }
    if(name==='animacao magica'){
      delete data.note;delete tier.note;delete data.maxTargets;delete data.requireTargets;
      data.recordSubject='Magia da ficha (nome ou ID, em branco para registrar manualmente)';
      data.recordOptional=true;
      const rank=({11:1,13:5,15:9,20:10})[n];
      tier.imprintFx={rank,spell:'',level:1,cooldown:1,byLevel:true,gold:1,charge:false,permanent:!!tier.condition};
      delete tier.condition;tier.duration??=1;tier.unit??='days';
      tier.preparationTime=15;tier.limitRange=true;tier.range=1;
      return;
    }
    if(name==='animacao final'){
      delete data.maxTargets;delete data.condition;
      const {animate,burned}=tier.variants;
      delete animate.confirm;delete burned.confirm;
      delete animate.scenePointRange;delete animate.scenePoint;
      Object.assign(animate,{preparationTime:300,limitRange:true,range:1});
      if(animate.ultimateTree.area)animate.variantLabel='Animar árvores marcadas na área';
      Object.assign(animate.ultimateTree,{edited:true,charge:false,ef:2,attributes:2,eh:40,adjust:true,bond:true,
        radius:60,limit:false,minimum:3,divisor:4});
      burned.preparationTime=0;
      return;
    }
    if(name==='animacao metalica'){
      delete data.note;delete tier.note;data.recordOptional=true;
      data.recordSubject='Ordem para a armadura (opcional)';
      Object.assign(tier,{preparationTime:n*3600,limitRange:true,range:5,summonIndependent:false,summonHostile:false,
        armorFx:{cap:3,gold:n,ward:true,repair:1,collapse:16,model:'',useModel:false,ef:0,
          eh:n===1?10:10+5*n,rm:n,defense:'P',defenseValue:Math.max(1,n/2),column:Math.floor(1.5*n),
          first:n===1?16:n===10?0:20,second:n===4||n===6?20:n===8?24:0,third:0,
          name1:n===10?'Ataque 1':'Ataque médio',name2:n===10?'Ataque 2':n>=6?'Ataque pesado':'Segundo ataque médio',name3:'Ataque 3'}});
      return;
    }
    if(name==='necroanimacao'||name==='animacao vegetal'){
      const group=name==='necroanimacao';
      delete tier.note;delete data.note;data.recordOptional=true;
      data.recordSubject=group?'Grupo ou ordem (opcional)':'Árvore ou ordem (opcional)';
      const models={1:'07044cfb690433e7',3:'76c1e6f18340fcc2',5:'deb8091a034877a9',7:'deb8091a034877a9',9:'cfd32a53d2f64556'};
      Object.assign(tier,{preparationTime:group?150:n*3600,limitRange:true,range:group?100:5,
        summonIndependent:false,summonHostile:false,
        riteFx:{kind:group?'dead':'tree',manual:false,limited:true,control:group?100:50,
          ...(group?{count:({1:3,2:7,4:15,6:30,8:60,10:100})[n],silver:1,fall:1,endOnDeath:true}:{cap:1,gold:n}),
          models:group?'bd1af1fdf6f4c76c\n88c7996151960802':models[n]}});
      return;
    }
    if(tier.guardianWeight){
      data.recordOptional=true;data.recordSubject='Floresta ou local da vigília (opcional)';
      tier.preparationTime=150;
      tier.watchFx={count:4,ef:100*tier.guardianWeight,eh:100*tier.guardianWeight,sleep:true,wake:true,regen:2,
        interrupt:true,magic:true,attacks:true,opacity:65};
      return;
    }
    if(tier.reanimateHours){
      delete data.recordSubject;delete data.maxTargets;
      Object.assign(tier,{limitRange:true,range:5,preparationTime:n*3600,
        reviveFx:{gold:n,charge:false,cap:3,heroism:50,skills:50,combat:50,techniques:50,spells:50}});
      return;
    }
    if(tier.uncreationLimit){
      delete tier.note;delete data.note;delete data.requireTargets;delete data.maxTargets;
      Object.assign(tier,{preparationTime:15,range:1,limitRange:true,
        undoFx:{roll:true,force:0,rounds:1,disobey:true,movement:true,attacks:true,skills:true,magic:true}});
      return;
    }
    if(tier.waterCreature){
      const w=tier.waterCreature;
      delete data.scenePointRange;delete tier.note;
      Object.assign(tier,{scenePoint:true,limitRange:true,range:20,preparationTime:15,summonIndependent:false,summonHostile:false});
      Object.assign(w,{useModel:false,model:'',category:'L',vb:10,attack:!!w.damage,byForce:true,column:n,
        d100:w.damage?.[0]??0,d75:w.damage?.[1]??0,d50:w.damage?.[2]??0,d25:w.damage?.[3]??0,
        cap:1,protect:true,breakOnDeath:true,follow:true,reach:3,water:({1:'1 copo',3:'1 balde',5:'50 litros',7:'100 litros',9:'200 litros'})[n]??'',
        piercing:25});
      return;
    }
    if(tier.summonedBeast){
      const b=tier.summonedBeast;
      delete data.note;delete tier.note;
      Object.assign(tier,{preparationTime:15,range:5,limitRange:true,summonIndependent:false,summonHostile:false});
      Object.assign(b,{useModel:false,model:'',ward:true,limited:true,hasRM:b.rm!=null,rm:b.rm??0,
        attack:!!b.columns,l:b.columns?.[0]??0,m:b.columns?.[1]??0,p:b.columns?.[2]??0,
        damage:b.damage??0,flight:b.flight??0});
      return;
    }
    if(name==='ajuda de ganis'){
      delete tier.note;delete data.note;data.summonDelay=0;
      for(const mode of Object.values(tier.variants)){
        delete mode.minTargets;delete mode.maxTargets;
        Object.assign(mode,{animalGroup:{count:mode.animalGroup.count,chosenByTable:true},preparationTime:30,
          ganisFixed:false,summonFx:{forms:''},summonIndependent:false,summonHostile:false,
          range:10,limitRange:false,note:'A mesa escolhe as criaturas e combina a tarefa ou a ajuda em combate.'});
      }
      return;
    }
    if(envoy||geo||undead){
      delete data.apelo;delete tier.note;delete data.note;delete data.confirm;
      for(const mode of Object.values(tier.variants??{main:tier})){
        const timed=!mode.permanentSummon;
        mode.preparationTime=envoy&&timed?15:n*3600;
        mode.range=geo?1:5;mode.limitRange=!geo;
        if(mode.restoreConstruct){
          mode.restoreConstruct={edited:true,amount:0};
          mode.variantLabel='Reanimar a criação indicada';
          mode.note='Marque a ficha a restaurar. A ordem anterior é mantida.';
          continue;
        }
        const gold=envoy?({4:10,6:30,9:50})[n]??0:geo&&!tier.variants?({1:2,3:4,5:6,6:3,7:8,9:10})[n]:
          undead&&data.levels[3]?({4:12,6:2,7:3,8:4,10:7})[n]??0:n;
        const silver=undead&&data.levels[3]?({1:3,2:6,3:9,5:15,9:55})[n]??0:0;
        Object.assign(mode,{useTimer:timed,condition:mode.condition??'Até a mesa encerrar a invocação',duration:mode.duration??30,unit:mode.unit??'rounds',
          summonIndependent:true,summonHostile:false,summonEndsOnDeath:envoy,
          summonFx:{forms:mode.summonBlueprint,leashed:false,leash:10,gold,silver}});
        if(geo){
          delete mode.recordWords;mode.recordOptional=true;mode.recordChars=500;mode.recordSubject='Ordem ou tarefa (opcional)';
        }
        if(envoy){
          const category=envoyModels.indexOf(mode.summonBlueprint);
          mode.summonFx.envoy=category<0?'fixed':String(category);
        }
        mode.note=envoy?'A mesa escolhe o Enviado e conduz o pedido.':geo?'A mesa decide a missão ou o local de guarda.':
          'A mesa escolhe os corpos e resolve o controle da criatura.';
      }
      return;
    }
    delete data.note;delete data.confirm;
    if(shade)delete data.recordSubject;
    if(data.recordSubject)data.recordOptional=true;
    tier.preparationTime??=guardian?120:shade&&n<=4?(n===3?45:0):shade&&n===6?0:3600*n;
    if(shade&&[1,2,4,6,9].includes(n)){
      delete tier.note;
      const cage=n===1||n===6;
      Object.assign(tier,{targetMode:cage?'placed-area':'targets',shape:cage?'circle':'targets',
        range:({1:25,2:5,4:10,6:50,9:10})[n],limitRange:true});
      if(cage||n===2)Object.assign(tier,{rollMagic:true,useFixedForce:false,fixedForce:n,
        conditionStatus:cage?'restrained':'stun',blocksMovement:true,blocksTraining:!cage,blocksSpells:!cage,
        blocksWeaponAttacks:!cage,applyStatus:true});
      if(cage)Object.assign(tier,{distance:n===1?3:6,areaMarked:true});
      else Object.assign(tier,{maxTargets:1,unlimitedTargets:false,requireTargets:true});
      if(n===4)tier.banishment={kind:'expel',roll:true,force:0};
      if(n===9)tier.releaseLeash=true;
      return;
    }
    for(const mode of Object.values(tier.variants??{main:tier})){
      const defaults=shade?[n>=8?'818d5c22dd990b53':'2709737fca4cb204']:mode.summonBlueprints??[mode.summonBlueprint];
      delete mode.confirm;
      mode.duration??=data.duration;mode.unit??=data.unit;
      mode.limitRange=shade||data.summonRange!=null;mode.range=shade?({3:10,5:20,7:30,8:30,10:30})[n]:data.summonRange??1;
      mode.summonIndependent=data.summonIndependent??false;mode.summonHostile=data.summonHostile??false;
      mode.summonFx={forms:defaults.join('\n'),leashed:shade,leash:shade?mode.range:10,
        gold:shade?({7:5,8:3,10:15})[n]??0:name.startsWith('conjuracao ')?n*3:guardian?0:n};
      if(name.startsWith('elemental '))mode.summonFx.silver=5;
      mode.note=shade?'A mesa conduz as ordens da criatura.':guardian?'A mesa registra os bens e a palavra-chave.':
        name.startsWith('elemental ')?'A mesa resolve o pedido, a Persuasão ou a RM do elemental.':'O domínio da criatura é resolvido em separado.';
    }
    return;
  }
  if(kind==='ghostDragon'){
    const v=tier.variants;
    for(const [key,m] of Object.entries(v)){
      delete m.confirm;delete m.stageBudget;delete m.livingOnly;
      if(m.recordSubject)m.recordOptional=true;
      m.variantLabel=m.variantLabel.replace(/ \d+(?= ·|$)/,'').replace(/ · efeito (dobrado|triplicado)$/,'');
      if(m.range)m.limitRange=true;
      if(m.maxTargets&&!m.ghostDragonAction)m.unlimitedTargets=false;
      if(m.resolution==='rm'||m.controlKind||m.telekinesis){
        m.rollMagic=m.resolution==='rm'||!!m.telekinesis;
        m.useFixedForce=false;m.fixedForce=m.powerLevel;
      }
      if(m.controlKind){
        m.commandLink={limited:false,factor:5,note:'A mesa indica os alvos de Controle.'};
        m.useTimer=false;m.duration=1;m.unit='minutes';delete m.note;
      }
      if(m.telekinesis){
        delete m.note;delete m.extraNote;
        m.telekinesis.limit=true;
        if(m.instant){delete m.telekinesis.speed;delete m.duration;delete m.unit}
      }
    }
    v.pass.limitRange=true;v.pass.range=v.pass.scenePointRange;
    for(const [m,fear] of [[v.fear,true],[v.rage,false]]){
      m.dragonFx={radius:1000,combat:fear?-5:5,skill:fear?-5:0,fright:fear,roll:true,force:25};
    }
    v.possession.dragonFx={roll:true,force:30,spawn:true,form:'',hide:true,movement:true,attacks:true,training:true,spells:true};
    v.possession.condition='Até a restituição da alma';
    v.mental.extraNote='Leitura mental e sugestão conduzidas pela mesa.';
    delete v.nightmare.note;v.nightmare.denyEH=true;v.nightmare.denyKarma=true;
    v.haunting.note='Até 30 estágios de mortos-vivos no local, atraídos uma vez.';
    v.animate.note='Anima até 100 corpos. A mesa escolhe as fichas.';
    v.controlOther.variantLabel='Controle · outra origem (usos compartilhados com criação própria)';
    delete v.controlOther.powerUses;delete v.controlOther.powerLimit;
    v.decay.fixedForce=9;v.decay.useFixedForce=false;v.decay.decayFx={stun:true,rounds:1,roll:true};
    delete v.decay.note;
    for(const m of [v.flame,v.ethereal]){
      m.fixedBreath={25:12,50:19,75:26,100:33};
      m.heroOnly=m===v.ethereal;
    }
    return;
  }
  if(kind==='chimera'){
    const {acid,image,howl,fire,cowardice,quietPoint,quietMobile,suggestion,teleport}=tier.variants;
    for(const m of Object.values(tier.variants)){
      delete m.confirm;delete m.note;
      m.variantLabel=m.variantLabel.replace(/ \d+(?= |$)/,'');
      if(m.recordSubject)m.recordOptional=true;
      if(m.range)m.limitRange=true;
      if(m.maxTargets&&!m.silenceArea)m.unlimitedTargets=false;
      if(m.resolution==='rm'){
        m.rollMagic=true;
        m.useFixedForce=m.fixedForce!==undefined;m.fixedForce??=m.powerLevel;
      }
      if(m.silenceArea)Object.assign(m.silenceArea,{edited:true,silent:true,instantOnly:true});
    }
    Object.assign(acid,{damageElement:'acid',chimeraAcid:{armor:true,amount:4,rounds:4,percent:100}});
    fire.areaMarked=true;
    image.limitRange=true;image.scenePoint=true;
    howl.areaMarked=false;howl.paralyze=true;
    cowardice.shape='targets';cowardice.requireTargets=true;cowardice.flee=true;delete cowardice.unit;
    cowardice.zeroEH.note='O alvo foge apavorado.';
    quietPoint.range=quietMobile.range=20;quietPoint.limitRange=quietMobile.limitRange=false;
    quietMobile.variantLabel='Serpente · Silêncio móvel (usos compartilhados com o ponto)';
    delete quietMobile.powerLimit;delete quietMobile.powerUses;
    delete suggestion.recordWords;suggestion.recordSubject='Sugestão (opcional)';
    suggestion.note='A mesa decide a ordem e sua interpretação.';
    teleport.limitRange=true;teleport.range=teleport.transport.distance;
    tier.variants.carselia={variantLabel:'Carselia · alvos marcados',shape:'targets',targetMode:'targets',
      requireTargets:true,resolution:'none',limitRange:true,range:100,unlimitedTargets:true,maxTargets:1,
      useTimer:false,duration:1,unit:'minutes',condition:'Até sair do raio ou a mesa encerrar',
      blocksSpells:true,blocksWeaponAttacks:true,blocksTraining:true,
      note:'A mesa indica quem deve se afastar da Quimera.'};
    return;
  }
  if(kind==='revenant'){
    const {armor,vision,legendsTouch,nightmares,fear,curse,detect}=tier.variants;
    for(const m of Object.values(tier.variants)){
      delete m.confirm;
      m.variantLabel=m.variantLabel.replace(/ \d+(?= ·|$)/,'');
      if(m.recordSubject)m.recordOptional=true;
      if(m.resolution==='rm')Object.assign(m,{rollMagic:true,useFixedForce:false,fixedForce:m.powerLevel,
        limitRange:true,unlimitedTargets:false});
    }
    delete armor.note;
    delete legendsTouch.powerUses;delete legendsTouch.powerLimit;
    legendsTouch.variantLabel='Lendas · por toque (usos compartilhados com relatos)';
    detect.extraNote='A mesa descreve as emanações detectadas.';
    nightmares.denyEH=true;nightmares.denyKarma=true;delete nightmares.note;
    fear.fearFx=true;fear.note='Quem sentir medo tenta fugir ou se afastar do perigo.';
    curse.useTimer=false;curse.duration=1;curse.unit='days';
    vision.variantLabel='Características permanentes';
    delete vision.condition;delete vision.extraNote;vision.instant=true;
    vision.revenant={vision:'dark',ordinary:true,physical:true,spiritual:true,eh:1,ehSeconds:60,ef:1,efSeconds:600};
    return;
  }
  if(kind==='morpher'||kind==='symbiote'){
    for(const [v,m] of Object.entries(tier.variants)){
      delete m.confirm;delete m.extraNote;delete m.note;delete m.recordSubject;
      if(m.morph==='change'){
        m.variantLabel='Assumir a forma do alvo';
        m.morphFx={wait:600,fade:90,skills:true};m.duration=361;m.unit='days';
      }
      if(m.symbiosisAction==='join'){
        m.limitRange=true;
        m.fusion={control:'stage',difference:3,stage2:8,stage3:14,bonus1:2,bonus2:4,bonus3:6,death:true,immune:true};
      }
      if(m.symbiosisAction==='weekly'){
        m.variantLabel='Disputar o controle';m.fusion={roll:true,force:10,interval:604800};
      }
      if(m.symbiosisAction==='armor')m.fusion={armor:0};
      if(m.symbiosisAction==='leave')m.fusion={minor:8,major:10,damage:50};
      if(!m.powerAlias)continue;
      if(m.symbiosisRank){
        m.variantLabel='Tipo '+['','I','II','III'][m.symbiosisRank]+' · Domínio Mental';
        m.shape='targets';m.targetMode='targets';m.tetherEnabled=true;delete m.symbiosisRank;delete m.stageBudget;
      }else m.variantLabel=({sleep:'Sono',hint:'Sugestão',friend:'Amizade'})[v];
      m.rollMagic=true;m.unlimitedTargets=false;m.limitRange=true;
      m.fixedForce=m.powerLevel;m.useFixedForce=false;
      if(v==='hint'){m.repeatRM=false;m.repeatEveryRounds=1}
    }
    return;
  }
  if(kind==='hound'){
    const {howlPup,howlAdult,charge,grip,release,fury,vision}=tier.variants;
    for(const m of [howlPup,howlAdult]){
      delete m.confirm;delete m.note;delete m.cerberusHowl;delete m.distance;delete m.areaMarked;
      m.variantLabel=m===howlPup?'Filhote · Uivo Aterrador':'Adulto · Uivo Aterrador';
      m.targetMode='targets';m.shape='targets';m.rollMagic=true;m.limitRange=true;m.unlimitedTargets=true;
      m.useFixedForce=false;m.fixedForce=m.powerLevel;m.houndFx={fear:true};
    }
    charge.houndFx={factor:2,paw:0,opportunity:true,bite:0,fall:true,percent:100,rounds:1};
    grip.variantLabel='Segurar vítima';
    grip.houndFx={advantage:5,combat:-3,skill:-3,magic:3,escape:3,hold:true,hit:true,percent:100};
    grip.useTimer=false;grip.duration=1;grip.unit='minutes';
    fury.variantLabel='Alternar Fúria';fury.houndFx={bonus:3,finish:true};
    fury.useTimer=false;fury.duration=5;fury.unit='rounds';
    vision.houndFx={perception:1};
    tier.variants.critical={variantLabel:'Crítico e cabeças',combatBeast:'heads',
      houndFx:{knock:true,heads:3,lethal:true,delay:60}};
    return;
  }
  if(kind==='nilrom'){
    const {rage,end}=tier.variants;
    delete rage.extraNote;delete end.extraNote;
    rage.variantLabel='Entrar em Fúria';
    rage.nilFx={auto:true,threshold:50,column:3,fear:true,pain:true,negative:10,defense:false,finish:true};
    tier.variants.grip={variantLabel:'Prender mão e arma',targetMode:'targets',shape:'targets',requireTargets:true,
      maxTargets:1,nilromMode:'grip',nilFx:{react:true,test:true,force:15,escape:5,strength:6,attacks:true,spells:true}};
    tier.variants.free={variantLabel:'Soltar a vítima',targetMode:'targets',shape:'targets',requireTargets:true,maxTargets:1,nilromMode:'free'};
    return;
  }
  if(kind==='pazuzu'){
    const {lift,release}=tier.variants;
    delete lift.extraNote;delete release.extraNote;
    lift.gripFx={dodge:true,dodgeRank:3,escape:true,escapeRank:5,step:50,penalty:10};
    tier.variants.venom={variantLabel:'Veneno da cauda',pazuzuMode:'venom',duration:12,unit:'hours',
      venomFx:{auto:true,test:true,first:9,shock:1,repeat:true,second:5,loss:3,rounds:15,paralysis:1800,
        paralyzeAtZero:true,move:50,initiative:50,attack:-7,skill:-7}};
    return;
  }
  if(kind==='fiend'||kind==='frost'){
    for(const [v,m] of Object.entries(tier.variants)){
      delete m.confirm;delete m.extraNote;delete m.note;
      if(v==='breath'){
        m.instant=true;
        if(m.shape==='ray')delete m.angle;
        if(kind==='fiend'){m.range=10;m.limitRange=false;m.unlimitedTargets=false}
        continue;
      }
      if(v==='release'){m.beastFx={shock:10};continue}
      m.useTimer=false;m.duration=1;m.unit='minutes';
      if(v==='freeze'){
        m.beastFx={rm:true,force:20,loss:10,stun:true,movement:true,attacks:true,skills:true,magic:true,
          special:true,marked:false,extra:30,drain:true,lethal:true,delay:300};
        delete m.width;
      }else{
        m.variantLabel='Pavor';m.range=10;m.limitRange=true;
        delete m.effectCondition;delete m.fa;
        m.beastFx={rm:true,force:3,area:false,fear:true};
      }
    }
    return;
  }
  if(kind==='wrath'){
    for(const [action,m] of Object.entries(tier.variants)){
      delete m.confirm;delete m.recordSubject;delete m.recordChars;
      m.preparationTime=0;
      if(action==='cancel'){delete m.maxTargets;continue}
      if(action==='ritual'){
        m.variantLabel='Ritual regional';m.duration=7;m.unit='days';
        m.wrathFx={radius:({1:500,3:500,5:3000,7:6000,9:15000})[n],
          ...(n===3?{morale:-3,fear:true}:{})};
        continue;
      }
      if(action==='instant'){m.maxTargets=({1:2,3:2,5:3,7:5,9:1})[n];m.unlimitedTargets=false}
      if(n!==9){m.duration=n===5?2:1;m.unit=n===5?'rounds':'days'}
      m.wrathFx={rm:true,...({
        1:{combat:-3,skill:-3,resistance:-3},3:{persuasion:5,fear:true},5:{rf:true,perTurn:true},
        7:{rf:true,perTurn:false,movement:50},9:{rounds:2,lethal:true,limb:true,prone:true,immobile:true,magic:action!=='rebound',training:true,weapon:true}
      })[n]};
    }
    return;
  }
  if(kind==='killFrenzy'||kind==='wildFrenzy'){
    delete data.note;delete tier.note;
    if(kind==='killFrenzy'){
      tier.killFrenzy={editable:true,once:true,efHit:true,percent:100,...tier.killFrenzy};
      data.condition='Até o primeiro golpe que ativa o bônus';
    }else{
      tier.duration??=data.duration;tier.unit??=data.unit;
      tier.range??=data.range;tier.limitRange??=true;
      tier.wildFrenzy={editable:true,bonus:tier.wildFrenzy.bonus,damage:tier.wildFrenzy.bonus,
        self:true,companions:true,manual:true,battle:true,pain:true,fear:n>=3,magic:n>=7,
        negative:n>=5?15:0,early:n>=9,fatigue:true,grace:50,...tier.wildFrenzy};
    }
    return;
  }
  if(kind==='chrono'){
    delete data.condition;
    const {fly,possess,rest,sun,release}=tier.variants;
    for(const m of Object.values(tier.variants))delete m.confirm;
    fly.chrono??={rounds:3,cooldown:8,immune:true};
    possess.variantLabel='Possuir alvo';
    delete possess.recordSubject;
    possess.chrono??={test:true,force:15,swap:true,aging:1,loss:1,byRace:true,every:5,medium:25,long:50,
      unknown:0,blockHealing:true,regen:4,spiritual:8,survival:false};
    rest.chrono??={amount:1,hours:24};
    sun.chrono??={points:1,freeSeconds:15,hostSeconds:3600};
    return;
  }
  if(kind==='soulless'){
    const {capture,mirror}=tier.variants;
    for(const m of [capture,mirror]){delete m.confirm;delete m.note}
    capture.limitRange??=false;
    capture.duration??=7;capture.unit??='days';
    capture.recordSubject='Magias a copiar (nomes separados por vírgulas, opcional)';
    capture.recordOptional=true;
    capture.memories??={skills:true,combat:true,techniques:true,spells:true,growth:true};
    mirror.duration??=1;mirror.unit??='rounds';
    mirror.reflection??={spells:true,training:true,attack:true,hold:false};
    return;
  }
  if(kind==='ghost'){
    for(const mode of Object.values(tier.variants)){
      delete mode.confirm;delete mode.extraNote;
      mode.limitRange??=true;
      if(mode.possession){
        mode.variantLabel='Possessão';
        mode.useFixedForce??=false;mode.fixedForce??=mode.powerLevel;
        mode.possession.test??=true;mode.possession.suspend=true;mode.possession.allowMagic??=false;
      }
      if(mode.illusion){
        delete mode.note;
        mode.illusion.range??=mode.scenePointRange;
        mode.scenePoint=true;
        mode.solid??=true;mode.independent??=true;
        mode.illusion.matterLevel??=mode.powerLevel+1;
        mode.illusion.mindLevel??=mode.powerLevel+1;
      }
    }
    return;
  }
  if(kind==='spectralAura'){
    const skeleton=!!tier.variants.disperse;
    const mode=tier.variants.check;
    mode.auraSettings??={
      physicalImmune:true,mindImmune:skeleton,glow:true,radius:skeleton?4:2,roll:true,force:skeleton?7:4,
      penalty:skeleton?3:1,linger:3,resource:skeleton?'ef_npc':'eh_npc',
      flash:true,burst:skeleton?9:6,viewer:true,burstSave:skeleton?'rm':'rf',burstForce:skeleton?7:4,blindRounds:4,
      ...(skeleton?{gas:true,gasRadius:9,gasRoll:true,gasForce:7,gasLoss:1,gasLinger:3}:{})
    };
    for(const entry of Object.values(tier.variants))delete entry.extraNote;
    return;
  }
  if(kind==='specters'){
    for(const mode of Object.values(tier.variants)){
      delete mode.extraNote;
      if(mode.powerLimit){mode.powerUses??=1}
      if(mode.summonSpecters){
        if(mode.summonSpecters===true)mode.summonSpecters={roll:true,dice:2,faces:10,extra:1,count:3,form:''};
        continue;
      }
      mode.rollMagic??=true;
      if(mode.spectralTerror){
        mode.physicalImmune??=true;
        mode.variantLabel='Terror';
        mode.spectralTerror.heroic||=mode.spectralTerror.vulnerable;
        if(mode.shape==='circle')mode.includeCaster??=false;
      }else{
        mode.variantLabel='Medo';
        mode.limitRange??=true;
        mode.useFixedForce??=false;
        mode.fixedForce??=mode.powerLevel;
      }
      if(mode.maxTargets)mode.unlimitedTargets??=false;
    }
    return;
  }
  if(kind==='fatalGaze'){
    const passives={
      '<basilisco original efeitos especiais>':{force:20,stun:1,grip:true,drain:5},
      '<basilisco reptiliano efeitos especiais>':{force:15,stun:3,once:true},
      '<cocatriz efeitos especiais>':{stage:true,force:10,repeat:1,blind:true,hold:true,spells:true,attack:true,training:true},
      '<medusa efeitos especiais>':{grip:true,column:8,force:8,loss:5,hours:1,ticks:3,days:7,lethal:true}
    };
    const primary=tier.variants.release??tier.variants.gaze;
    if(primary&&passives[name])primary.onHit??={enabled:true,roll:true,...passives[name]};
    for(const mode of Object.values(tier.variants)){
      if(!mode.creatureGaze)continue;
      delete mode.extraNote;
      Object.assign(mode.creatureGaze,{editable:true,once:true,roll:true,random:true,days:1,rest:1,
        penalty:4,slow:50,hold:true,spells:true,attack:true,training:true});
    }
    return;
  }
  if(kind==='plantBond'||kind==='beastBond'){
    const beast=kind==='beastBond';
    delete data.note;delete tier.note;
    for(const mode of Object.values(tier.variants??{main:tier})){
      const permanent=!!mode.animalGroup?.permanent;
      mode.preparationTime??=beast?(permanent?n*3600:0):15;
      mode.limitRange??=true;mode.range??=data.range;mode.rollMagic??=true;
      mode.maxTargets??=1;mode.unlimitedTargets??=false;
      mode.useTimer??=!mode.condition;mode.duration??=7;mode.unit??='days';
      mode.condition??=beast?'Até concluir o pedido':'Até concluir a missão';
      mode.recordSubject??='Ordem ou pedido';mode.recordOptional=true;
      mode.linkSettings??={limited:true,...(beast?{gold:permanent?n:0}:{service:mode.useTimer})};
      mode.animalGroup??={bond:'dominio-natural',cap:mode.useTimer?5:2};
      const group=mode.animalGroup;
      group.chosenByTable=true;
      if(beast){
        delete group.stageMax;delete group.stageMin;delete group.doubleStage;delete group.kind;
        if(!permanent){group.wounds??='none';group.threshold??=50}
      }
    }
    return;
  }
  if(kind==='love'){
    delete tier.note;delete data.note;
    tier.preparationTime??=({11:15,13:30,15:54000,17:45,20:45})[n];
    tier.rollMagic??=true;tier.limitRange??=true;
    if(tier.targetMode!=='placed-area')tier.loveMode??=n===15?'pair':n===17?'interest':'first';
    return;
  }
  if(kind==='chain'||kind==='persuade'){
    delete tier.note;delete data.note;
    tier.preparationTime??=15;
    if(kind==='chain'){
      tier.rollMagic??=true;tier.limitRange??=true;tier.range??=data.range;
      tier.blocksSpells??=true;tier.blocksWeaponAttacks??=true;tier.blocksMovement??=true;
      tier.blocksTraining??=false;tier.blocksSkills??=false;
    }else tier.talkRange??=50;
    return;
  }
  if(kind==='departure'){
    const b=tier.banishment;
    delete tier.note;delete data.note;
    tier.limitRange??=true;tier.range??=b.range;
    tier.preparationTime??=b.kind==='return'?15:0;
    b.roll??=true;b.force??=b.kind==='return'?n:0;
    if(b.kind==='turn'){
      tier.duration??=data.duration;tier.unit??=data.unit;
      b.release??=true;b.destroyEnabled??=b.destroy!=null;b.destroy??=0;
    }
    if(b.kind==='expel')b.stage??=({11:11,13:14,15:18,17:21,20:25})[n];
    if(b.kind==='return')for(const k of ['weak','medium','strong'])b.quotas[k]??={total:0,automatic:0};
    return;
  }
  if(kind==='deathGaze'){
    delete tier.note;delete data.note;
    tier.preparationTime??=15;tier.limitRange??=false;tier.range??=10;
    tier.predatorSight??={editable:true,deathGaze:true,roll:true,force:0,initiative:false,block:false,penalty:0,
      angle:0,once:false,reminder:'Evita o combate e prefere negociar ou se render. A mesa resolve Lutar às Cegas.'};
    return;
  }
  if(kind==='community'){
    delete tier.note;delete data.note;
    const common={preparationTime:n*3600,range:({1:500,3:1000,5:1500,7:2000,10:2000})[n],limitRange:true,
      highestTierOnly:true,combatModifier:n,skillModifier:n,morale:n};
    tier.variants??={village:{...common,variantLabel:'Registrar o povoado'},
      people:{...common,variantLabel:'Aplicar nos participantes marcados',targetMode:'targets',resolution:'rm',
        requireTargets:true,unlimitedTargets:true,maxTargets:1}};
    return;
  }
  if(kind==='spirits'){
    const f=tier.weatherField;
    delete tier.note;
    tier.preparationTime??=(f.preparation??1)*15;
    tier.duration??=data.duration;tier.unit??=data.unit;
    Object.assign(f,{preparation:0,editable:true,roll:true,concentration:true,rank:4,passive:true,
      hold:true,blockMagic:true,blockAttack:true,blockTraining:true});
    return;
  }
  if(kind==='assembly'){
    delete tier.note;delete data.note;
    tier.preparationTime??=({1:0,2:0,4:150,6:300,8:600,10:3600})[n];
    tier.limitRange??=true;
    tier.instant??=false;tier.duration??=1;tier.unit??=data.unit;
    tier.assembly={ask:true,prioritize:true,limited:!!tier.assembly?.limit,limit:tier.assembly?.limit??1};
    delete data.unlimitedTargets;
    tier.invitation??=n===1?'Mostrar as motivações e facilitar a persuasão':n===2?'Solicitar pequenos favores':'Reunir voluntários para a causa';
    return;
  }
  if(kind==='mechanism'){
    delete tier.note;delete data.note;
    tier.preparationTime??=0;tier.range??=tier.scenePointRange;tier.limitRange??=true;
    tier.mechanism??={strength:({1:0,3:2,5:3,7:4,9:6})[n],focus:n<5};
    return;
  }
  if(kind==='timeVault'){
    delete tier.note;delete data.note;
    tier.preparationTime??=15;
    tier.timeVault??={radius:2,capacity:Math.ceil(n/4),limit:n};
    return;
  }
  if(kind==='rope'){
    delete data.note;delete tier.note;
    for(const [key,mode] of Object.entries(tier.variants)){
      const creatures=key==='criaturas';
      mode.preparationTime??=0;
      mode.rope??={min:11-n,max:10,ef:10+5*((n-1)/2),weight:({1:200,3:400,5:800,7:1200,9:2000})[n],
        ...(creatures?{constrain:true}:{})};
      if(creatures){
        mode.range??=data.range;mode.limitRange??=true;mode.rollMagic??=true;
        mode.sharedResistance??=true;
      }
    }
    return;
  }
  if(kind==='audience'){
    delete tier.note;
    tier.preparationTime??=15;
    tier.limitRange??=true;tier.range??=data.range;
    tier.minTargets??=data.minTargets??6;
    tier.assimilated={editable:true,influence:n===1?1:0,profissional:n===3?3:n===5?2:0,
      conhecimento:n===5?2:0,tecnica:n===5?1:0,any:n>=7?5:0,
      rank:n===9?2:1,weapon:n,untrained:n===9?9:0};
    return;
  }
  if(kind==='gem'||kind==='prisonGem'){
    const prison=kind==='prisonGem';
    delete data.note;delete tier.note;
    for(const mode of Object.values(tier.variants??{main:tier})){
      delete mode.stageBudget;
      const prepare=mode.gemPhase==='prepare';
      mode.preparationTime??=prepare||prison?n*3600:15;
      if(prepare){
        mode.jewel??={gold:2};
        continue;
      }
      mode.jewel??=prison?{inventory:true,capacity:3,materials:6}:{requireGem:true,limited:true};
      mode.useTimer??=!mode.condition;
      mode.duration??=1;mode.unit??='days';mode.condition??='Até a alma ser libertada';
      mode.rollMagic??=true;mode.range??=data.range;mode.limitRange??=true;
      mode.blocksMovement??=true;mode.blocksTraining??=true;mode.blocksSpells??=true;mode.blocksWeaponAttacks??=true;
    }
    return;
  }
  if(kind==='predator'){
    delete tier.note;delete data.note;
    tier.preparationTime??=0;tier.limitRange??=true;tier.range??=data.range;
    tier.duration??=data.duration;tier.unit??=data.unit;
    tier.predatorSight={editable:true,roll:true,force:0,initiative:true,penalty:n>=7?4:n>=3?2:0,
      block:n>=5,rounds:n>=9?4:2,angle:n>=9?180:0,once:true,
      basic:true,vitals:n>=3,powers:n>=5,training:n>=7};
    return;
  }
  if(kind==='odor'){
    for(const mode of Object.values(tier.variants??{})){
      delete mode.confirm;delete mode.recordSubject;delete mode.extraNote;
      mode.preparationTime??=0;mode.duration??=tier.duration;mode.unit??=tier.unit;
      mode.limitRange??=true;
      mode.range??=mode.odor.people?100:1000;
      mode.unlimitedTargets??=mode.odor.people;
      mode.maxTargets??=mode.odor.animals||1;
      mode.rollMagic??=true;
      mode.odor={...mode.odor,editable:true,surprise:true,mixedRange:mode.odor.people&&mode.odor.animals>0,
        animalRange:1000};
    }
    return;
  }
  if(kind==='intimidation'){
    tier.preparationTime??=15;
    tier.condition??=tier.effectCondition??'Até a mesa encerrar o efeito';
    delete tier.effectCondition;delete tier.extraNote;
    tier.useTimer??=false;tier.duration??=1;tier.unit??='rounds';
    tier.recordSubject='Poupar alvos por nome, separados por vírgula (opcional)';
    tier.recordOptional=true;
    const r=tier.intimidatingRoar;
    delete r.animalOnly;
    Object.assign(r,{editable:true,test:true,choose:true,difficulty:3,frightened:true,
      blockAttack:!r.avoid,blockMagic:!r.avoid,blockTraining:!r.avoid});
    return;
  }
  if(kind==='posture'||kind==='vigorRoar'||kind==='suppressRoar'){
    delete tier.note;
    for(const mode of Object.values(tier.variants??{main:tier})){
      mode.preparationTime??=0;mode.rollMagic??=true;
      mode.unit??=data.unit;mode.duration??=data.duration;
      if(kind==='posture'){
        delete mode.extraNote;
        mode.limitRange??=false;mode.range??=10;
        mode.unlimitedTargets??=true;mode.maxTargets??=1;
        mode.posture={morale:true,useStage:true,force:n,...mode.posture};
      }else{
        mode.distance??=data.distance;
        if(mode.roarFrenzy)mode.includeCaster??=true;
        if(mode.roarSuppression)mode.roarSuppression.enabled??=true;
      }
    }
    return;
  }
  if(kind==='haunting'){
    for(const [key,mode] of Object.entries(tier.variants??{})){
      mode.preparationTime??=key==='assign'?45:0;
      if(key!=='assign')continue;
      delete mode.confirm;delete mode.extraNote;
      mode.limitRange??=true;
      mode.recordOptional=true;
      mode.recordSubject='Objetivo da vingança (opcional)';
      mode.serviceRules??={test:true,force:10,bed:true,bedSeconds:86400,death:true,deathSeconds:172800};
    }
    return;
  }
  if(kind==='demonLink'){
    delete data.note;
    for(const mode of Object.values(tier.variants??{main:tier})){
      const d=mode.demonControl;
      if(!d)continue;
      const service=d.mode==='service';
      mode.preparationTime??=150;
      mode.limitRange??=true;mode.range??=data.range;
      mode.maxTargets??=data.maxTargets??1;
      mode.unlimitedTargets??=false;
      mode.useTimer??=!mode.condition;
      mode.condition??='Até a mesa encerrar o vínculo';
      mode.duration??=1;mode.unit??='days';
      mode.rollMagic??=!d.paid;
      mode.recordSubject??='Ordem (opcional)';
      mode.recordOptional=true;mode.recordChars=150;
      mode.demonSettings??={service,limited:!!d.limit,limit:d.limit??3,...(!tier.variants?{pair:!!d.pair}:{})};
      mode.note=mode.extraNote??mode.note??tier.note??'';
      delete mode.extraNote;
      if(tier.variants)mode.variantLabel=(service?'Serviço':'Servidão')+(d.paid?' · Acordo':' · Imposição');
    }
    if(tier.variants)delete tier.note;
    return;
  }
  if(kind==='link'||kind==='shadowLink'){
    delete data.note;
    for(const [key,mode] of Object.entries(tier.variants??{main:tier})){
      const permanent=key==='permanente',self=mode.targetMode==='self';
      mode.preparationTime??=permanent?3600:self?n*3600:15;
      mode.useTimer??=!permanent&&!self;
      mode.condition??='Até a mesa encerrar o vínculo';
      mode.duration??=1;mode.unit??='days';
      if(self)continue;
      mode.rollMagic??=true;
      mode.dailyResistance??=data.dailyResistance??true;
      mode.limitRange??=mode.range!=null;
      mode.range??=15;
      mode.unlimitedTargets??=false;
      mode.maxTargets??=tier.maxTargets??1;
      if(permanent){
        mode.linkSettings??={limited:true,gold:n};
        mode.note??='Vínculo permanente. A mesa decide como interpretar as ordens e a comunicação.';
      }else if(mode.animalGroup)mode.note??='Vínculo temporário. A mesa decide como interpretar as ordens e a comunicação.';
    }
    if(tier.variants)delete tier.note;
    return;
  }
  if(kind==='training'||kind==='favor'){
    const training=kind==='training';
    delete data.note;
    data.targetMode='targets';
    data.requireTargets=true;
    for(const [key,mode] of Object.entries(tier.variants??{main:tier})){
      const task=key==='tarefa';
      mode.note??=tier.note??'';
      mode.recordSubject??=training?'Truque ensinado (opcional)':'Pedido (opcional)';
      mode.recordOptional=true;
      mode.recordChars=150;
      mode.preparationTime??=training?600:task?300:15;
      mode.range??=training?1:data.range;
      mode.limitRange??=true;
      mode.unlimitedTargets??=task;
      mode.maxTargets??=1;
      mode.rollMagic??=training||key==='favor';
      mode.useTimer??=training;
      mode.condition??='Até a mesa encerrar o adestramento';
      mode.duration??=1;
      mode.unit??='rounds';
      if(!training&&mode.variantLabel==='Favor · com RM')mode.variantLabel='Favor';
      if(!training&&mode.variantLabel==='Favor · RM dispensada pelo mestre')mode.variantLabel='Favor com agrado';
    }
    if(!training)delete tier.note;
    return;
  }
  delete data.note;delete tier.note;
  if(['tame','undead','necro'].includes(kind)){
    const animal=kind==='tame',necro=kind==='necro';
    delete tier.stageBudget;
    for(const [key,mode] of Object.entries(tier.variants??{main:tier})){
      mode.preparationTime??=animal?0:150;
      mode.range??=data.range;mode.limitRange??=true;
      mode.maxTargets??=data.maxTargets??1;mode.unlimitedTargets??=false;
      mode.rollMagic??=animal||necro||key==='outro';
      mode.duration??=data.duration??6;mode.unit??=data.unit??'rounds';
      if(animal){
        mode.animalDomination={editable:true,steps:1,breakOnAttack:true,together:true,...mode.animalDomination};
        mode.variantLabel=(mode.animalDomination.action==='acalmar'?'Acalmar':'Espantar')+
          (n<4?'':key.endsWith('-ad')?' · grupo maior':' · grupo menor');
      }else{
        if(key==='outro')mode.variantLabel='Outra origem';
        mode.useTimer??=false;
        mode.commandLink??={limited:true,...(necro?{capacity:mode.necrocontrol.capacity,waive:true}:{factor:5,copper:n*5}),
          note:'A mesa conduz as ordens e a reação de quem resiste.'};
      }
    }
    return;
  }
  if(kind==='shackle'||kind==='theft'){
    const k=tier.karmaInterference;
    if(!k)return;
    k.editable=true;
    tier.preparationTime??=kind==='shackle'?15:0;
    tier.duration??=data.duration;tier.unit??=data.unit;
    tier.range??=data.range;tier.limitRange??=true;
    tier.maxTargets??=data.maxTargets??1;tier.unlimitedTargets??=false;
    tier.highestTierOnly??=data.highestTierOnly??true;
    tier.rollMagic??=false;
    if(kind==='shackle'){
      k.tether??=false;k.radius??=20;
    }else{
      k.perLevel??=k.extra?1:0;delete k.extra;
      k.every??=3;k.check??=true;k.intellect??=5;k.concentration??=4;
    }
    return;
  }
  if(kind==='mission'){
    const bonus=(n+1)/2;
    tier.preparationTime??=3600*n;
    if(tier.duration===5184000&&tier.unit==='seconds'){tier.duration=60;tier.unit='days'}
    tier.mission??={column:bonus,damage:bonus,rf:bonus,rm:bonus,eh:5*bonus,fear:true,curse:true,disease:true,
      test:true,force:n,hours:24,note:'Encerre ao concluir ou abandonar a missão. A mesa decide as consequências de uma falha no prazo.'};
    return;
  }
  if(kind==='rage'){
    const bonus=({1:2,3:3,5:6})[n]??0;
    tier.preparationTime??=15;
    tier.rage??={column:bonus,damage:bonus,cost:2,vb:4,limit:5*n,multiplier:2,knock:n>=3,
      other:n===5?1000:500,blunt:n===5?3000:1500,track:false,blockInt:false,strength:1,charisma:1,scent:1,
      note:({1:'Prioridade sugerida para a mesa — inimigos, neutros e aliados.',
        3:'Inimigos e neutros. Ignore carga média ao se mover.',5:'Alvo livre. Ignore carga média e alta ao se mover.'})[n]??''};
    return;
  }
  if(kind==='linkedRage'){
    for(const mode of Object.values(tier.variants)){
      mode.preparationTime??=0;
      mode.duration??=data.duration;
      mode.unit??=data.unit;
      mode.inheritTime??=true;
      mode.furor={fear:true,disarm:n>=3,overflow:n>=3,relief:n>=5,defense:n>=5,perFA:1,perTotal:1,...mode.furor};
    }
    return;
  }
  const area=kind==='silence'||kind==='dome';
  if(kind==='oath')delete data.onePledge;
  if(kind==='furyTouch'){
    data.targetMode='targets';
    data.allowMarkedCaster=true;
    tier.preparationTime??=30;
    tier.range??=1;
    tier.rollMagic??=false;
    tier.furyTouch??={eh:n===1?25:n===3?50:100,tech:n<5?0:n===5?50:100,groups:n>=9?100:0,
      borrow:true,stun:1,note:'Enquanto durar o efeito, o evocador apenas se defende. A mesa conduz suas ações.'};
    if(tier.duration===450&&tier.unit==='seconds'){tier.duration=30;tier.unit='rounds'}
  }
  if(kind==='dome'){
    delete data.recordSubject;
    tier.silenceArea??={mobile:false,radius:n===5?10:6,dome:true,
      silent:n>=7,hearing:n<7?2:0,vision:n===3||n===5?1:0,blackout:n===9,alarm:n===5?100:0};
  }
  for(const mode of Object.values(tier.variants??{main:tier})){
    delete mode.extraNote;
    const mobile=mode.silenceArea?.mobile;
    mode.preparationTime??=kind==='oath'?3600*n:kind==='dome'?({1:15,3:60,5:600})[n]??0:kind==='silence'?0:15;
    mode.limitRange??=kind!=='silence';
    mode.range??=tier.scenePointRange??data.range??(kind==='oath'?1:15);
    mode.duration??=tier.duration??data.duration;
    mode.unit??=tier.unit??data.unit;
    if(!area||mobile)mode.rollMagic??=true;
    if(!area){
      mode.maxTargets??=tier.maxTargets??data.maxTargets??1;
      mode.unlimitedTargets??=tier.unlimitedTargets??false;
    }
    if(kind==='nightmare'){
      mode.denyEH??=true;
      mode.denyKarma??=true;
    }
    if(mode.blindness){
      const b=mode.blindness;
      b.edited=true;
      if(b.kind==='object')b.bonus??=10;
      else{
        b.penalty??=10;
        b.training??=true;
      }
      if(b.kind==='total'||b.kind==='blur')b.blind??=mode.conditionStatus==='blind';
      if(mode.recordSubject){
        mode.recordOptional=true;
        mode.recordSubject=b.kind==='person'?'Pessoa (nome do token, opcional)':'Objeto ou portador / arma (opcional)';
      }
    }
    if(area){
      mode.silenceArea.silent??=true;
      mode.silenceArea.instantOnly??=mode.silenceArea.silent;
      mode.silenceArea.edited=true;
      delete tier.scenePointRange;
    }
  }
}
function fields(rule){
  const fearLabels={...labels,ehLoss:'Perda de EH','zeroEH.duration':'Duração da fuga','zeroEH.unit':'Unidade da fuga','zeroEH.withoutEH':'Fuga em alvo sem EH','zeroEH.note':'Descrição da fuga','terrorLoss.minimum':'Perda mínima de EH','terrorLoss.percent':'Percentual da EH atual','terrorLoss.defeat':'Derrotar alvo sem reserva de EH ao falhar na RM'};
  const commandLabels={...labels,repeatRM:'Repetir RM durante o efeito'};
  const mindLabels={...labels,blocksTraining:'Impedir técnicas',blocksWeaponAttacks:'Impedir ataques com armas',sensoryLimit:'Sentidos que podem ser escolhidos','sensory.distance':'Penalidade por distância confundida','sensory.nausea':'Penalidade de náusea','sensory.pain':'Aumento de dano por dor (%)','sensory.hearing':'Penalidade contra surpresa','sensory.perception':'Penalidade de percepção',memoryStun:'Atordoamento (rodadas)',blocksSpells:'Impedir evocação',blocksNonphysicalSkills:'Impedir habilidades não físicas',stageBudget:'Soma dos estágios',tetherRange:'Distância do vínculo (m)',
    'possession.stun':'Atordoamento se o alvo resistir (rodadas)','possession.suspend':'Suspender o corpo do evocador',
    'possession.allowMagic':'Usar magias do espírito no corpo ocupado','possession.price':'Materiais (M.P.)'};
  if(rule.senseMode){
    Object.assign(mindLabels,{variantLabel:'Nome da modalidade',limitRange:'Limitar alcance',unlimitedTargets:'Sem limite de alvos',
      rollMagic:'Testar Resistência à Magia',denyEH:'Impedir recuperação de EH ao dormir',denyKarma:'Impedir recuperação de Karma ao dormir',
      useTimer:'Encerrar por tempo',
      'commandLink.limited':'Limitar vínculos ativos do evocador',
      'commandLink.capacity':'Máximo de vínculos ativos','commandLink.factor':'Vínculos por ponto do total na magia',
      'commandLink.waive':'Permitir dispensar a RM por alvo na evocação','commandLink.copper':'Custo de materiais em cobre (lembrete)',
      'commandLink.note':'Orientação à mesa','animalDomination.steps':'Redução da dificuldade de Lidar com Animais (graus)',
      'animalDomination.breakOnAttack':'Encerrar por ataque','animalDomination.together':'Romper o efeito em todo o grupo',
      highestTierOnly:'Conservar o efeito de maior nível',
      'karmaInterference.extra':'Karma adicional por gasto','karmaInterference.tether':'Bloquear evocação fora do vínculo',
      'karmaInterference.radius':'Raio do vínculo (m)','karmaInterference.check':'Testar a cada rodada de evocação',
      'karmaInterference.intellect':'Dificuldade de Intelecto','karmaInterference.concentration':'Dificuldade de Concentração',
      'karmaInterference.perLevel':'Custo extra de Karma por nível','karmaInterference.steals':'Recuperar Karma para o evocador',
      'karmaInterference.every':'Pontos gastos para recuperar 1 Karma',
      'mission.column':'Colunas de ataque','mission.damage':'Bônus de dano','mission.rf':'Ajuste de RF','mission.rm':'Ajuste de RM',
      'mission.eh':'EH temporária','mission.fear':'Imunidade a medo','mission.curse':'Imunidade a maldições','mission.disease':'Imunidade a doenças',
      'mission.test':'Rolar RM se o prazo se esgotar','mission.force':'FA para a RM final','mission.hours':'Prazo após falha (horas, 0 desliga o lembrete)','mission.note':'Orientação à mesa',
      'rage.cost':'EF gasta ao evocar','rage.column':'Colunas de ataque','rage.damage':'Dano adicional ao acertar','rage.vb':'Bônus de VB',
      'rage.limit':'Pontos abaixo de zero na EF que ainda permitem agir','rage.multiplier':'Multiplicador contra oponente ferido (1 sem aumento)',
      'rage.knock':'Derrubar no crítico','rage.other':'Peso máximo (kg)','rage.blunt':'Peso máximo com esmagamento ou mãos nuas (kg)',
      'rage.track':'Encerrar a fúria após rodada sem ataque ou perseguição','rage.blockInt':'Falha automática em Intelecto',
      'rage.strength':'Redução da dificuldade em Força (graus)','rage.charisma':'Aumento da dificuldade em Carisma (graus)',
      'rage.scent':'Redução ao rastrear o ferido (graus)','rage.note':'Orientação à mesa',
      inheritTime:'Usar duração da Fúria de Sangue','furor.fear':'Imunidade a medo e intimidação','furor.disarm':'Proteção contra desarme',
      'furor.overflow':'Aplicar excedente da EH na EF','furor.relief':'Reduzir penalidade do atacante','furor.perFA':'Redução por ponto de FA',
      'furor.defense':'Penalizar Aparar, Desviar e Égide','furor.perTotal':'Penalidade por ponto do total da magia',
      'furyTouch.eh':'EH temporária (% da EH máxima do evocador)',
      'furyTouch.tech':'Técnicas (% dos níveis do evocador)','furyTouch.borrow':'Incluir técnicas ausentes na ficha',
      'furyTouch.groups':'Grupos de armas (% dos níveis do evocador)','furyTouch.stun':'Atordoamento inicial (rodadas, 0 desliga)',
      'furyTouch.note':'Orientação à mesa',
      'blindness.penalty':'Penalidade nas colunas de ataque','blindness.training':'Reduzir a penalidade com Luta às Cegas',
      'blindness.bonus':'Bônus de ataque do objeto contra a vítima','blindness.blind':'Aplicar condição de cegueira',
      'silenceArea.radius':'Raio (m)','silenceArea.silent':'Silêncio total','silenceArea.instantOnly':'Permitir apenas magias instantâneas',
      'silenceArea.hearing':'Dificuldade para escutar (graus)','silenceArea.vision':'Dificuldade para enxergar (graus)',
      'silenceArea.blackout':'Escuridão total','silenceArea.alarm':'Raio do alarme (m, 0 desliga)'});
    if(['link','shadowLink'].includes(rule.senseMode)){
      Object.assign(mindLabels,{dailyResistance:'Imunidade por um dia ao resistir',
        'linkSettings.gold':'Custo do ritual em M.O. (lembrete)',
        'linkSettings.limited':'Limitar elos permanentes','animalGroup.cap':'Total de elos permanentes (animais e sombrios)'});
    }
    if(rule.senseMode==='demonLink')Object.assign(mindLabels,{
      'demonSettings.service':'Serviço com botão de conclusão no chat (desmarque para servidão)',
      'demonSettings.limited':'Limitar vínculos ativos nesta modalidade','demonSettings.limit':'Máximo de vínculos ativos',
      'demonSettings.pair':'Escolher dois alvos e dispensar um da RM'});
    if(rule.senseMode==='audience'){
      delete mindLabels.unlimitedTargets;
      Object.assign(mindLabels,{minTargets:'Mínimo de pessoas na plateia (0 desliga)',
        'assimilated.influence':'Bônus em Influência com a plateia',
        'assimilated.profissional':'Escolhas de habilidades profissionais',
        'assimilated.conhecimento':'Escolhas de habilidades de conhecimento',
        'assimilated.tecnica':'Escolhas de técnicas','assimilated.any':'Escolhas livres de habilidades, técnicas ou grupos de armas',
        'assimilated.rank':'Níveis nas habilidades e técnicas escolhidas',
        'assimilated.weapon':'Colunas em grupo conhecido','assimilated.untrained':'Coluna final em grupo desconhecido'});
    }
    if(['gem','prisonGem'].includes(rule.senseMode)){
      delete mindLabels.maxTargets;
      Object.assign(mindLabels,{
        'jewel.gold':'Custo da preparação em M.O. (lembrete)','jewel.materials':'Moedas de cada metal (lembrete)',
        'jewel.inventory':'Registrar a alma na gema do inventário','jewel.capacity':'Usos por gema',
        'jewel.requireGem':'Consumir uma preparação deste nível por tentativa',
        'jewel.limited':'Limitar o total de almas presas','recordLimit':'Almas simultâneas por evocador',
        blocksMovement:'Impedir deslocamento do corpo'});
    }
    if(['lock','trick','rejection','choke'].includes(rule.senseMode))Object.assign(mindLabels,{
      resolution:'Resistência de entrada',repeatRM:'Repetir RM até resistir',repeatEveryRounds:'Intervalo entre testes (rodadas)',
      repeatOutsideCombat:'Repetir fora de combate',reminder:'Orientação à mesa','memoryEdit.events':'Fatos a reordenar',
      'memoryEdit.memories':'Lembranças a alterar','influenceSkill.group':'Grupo de habilidades','influenceSkill.value':'Ajuste no grupo',
      breathCheck:'Testar RF a cada rodada para respirar',combatPenalty:'Penalidade nas colunas de combate',skillPenalty:'Penalidade nas habilidades'});
    if(rule.senseMode==='spirits')Object.assign(mindLabels,{
      'weatherField.penalty':'Penalidade em colunas (valor positivo)','weatherField.concentration':'Testar Concentração',
      'weatherField.rank':'Dificuldade de Concentração','weatherField.capacity':'Confinamentos simultâneos (0 desliga)',
      'weatherField.roll':'Testar RM para confinar','weatherField.hold':'Impedir deslocamento',
      'weatherField.passive':'Usar defesa passiva','weatherField.blockMagic':'Impedir evocação',
      'weatherField.blockAttack':'Impedir ataques','weatherField.blockTraining':'Impedir técnicas'});
    if(rule.senseMode==='assembly')Object.assign(mindLabels,{
      instant:'Efeito instantâneo',invitation:'Pedido à mesa','assembly.ask':'Consultar RM de cada participante',
      'assembly.limited':'Limitar participantes','assembly.limit':'Máximo de participantes',
      'assembly.prioritize':'Dar preferência a quem não tem EH'});
    if(rule.senseMode==='mechanism')Object.assign(mindLabels,{
      'mechanism.strength':'Força equivalente','mechanism.focus':'Lembrar concentração durante a operação'});
    if(rule.senseMode==='timeVault')Object.assign(mindLabels,{
      'timeVault.radius':'Raio da distorção (m, referência)','timeVault.capacity':'Espaços para encantos',
      'timeVault.limit':'Nível máximo (referência)'});
    if(rule.senseMode==='rope'){
      delete mindLabels.maxTargets;
      Object.assign(mindLabels,{'rope.min':'Comprimento mínimo (m)','rope.max':'Comprimento máximo (m)',
        'rope.ef':'EF para romper em um golpe','rope.weight':'Carga suportada (kg)',
        'rope.constrain':'Limitar deslocamento pelo laço','sharedResistance':'Uma RM bem-sucedida libera os dois'});
      if(!rule.rope?.hasOwnProperty('constrain'))delete mindLabels.sharedResistance;
    }
    if(['plantBond','beastBond'].includes(rule.senseMode))Object.assign(mindLabels,{
      'linkSettings.service':'Contar como serviço em vez de servidão','linkSettings.limited':'Limitar vínculos nesta modalidade',
      'animalGroup.cap':'Vínculos simultâneos','linkSettings.gold':'Custo em M.O. (referência)',
      'animalGroup.wounds':'Reação à perda de EF','animalGroup.threshold':'Limite de EF restante (%)'});
    if(rule.senseMode==='love')Object.assign(mindLabels,{loveMode:'Escolha do par',includeCaster:'Incluir o evocador na área'});
    if(rule.senseMode==='waterFey'){
      delete mindLabels.resolution;
      Object.assign(mindLabels,{powerLevel:'Nível do efeito',useFixedForce:'Usar FA fixa',fixedForce:'FA fixa',
        powerLimit:'Limitar usos',powerUses:'Usos por período',dailyResistance:'Imunidade por um dia ao resistir',
        'waterFx.step':'Distância por faixa (m)','waterFx.penalty':'Penalidade por faixa (colunas, 0 desliga)',
        'hydrotolerance.penalty':'Penalidade submerso (colunas, 0 desliga)',breakAction:'Encerrar ao atacar, usar técnica ou evocar',
        'linkSettings.limited':'Limitar elos simultâneos','animalGroup.cap':'Máximo de elos ativos',
        'summonFx.forms':'Fichas (ID ou UUID, uma por linha)','summonFx.leashed':'Retornar se sair do alcance',
        'summonFx.leash':'Distância máxima do evocador (m)',summonIndependent:'Somente o mestre controla a criatura',
        summonHostile:'Token hostil'});
      if(rule.summonFx)mindLabels.range='Alcance para posicionar (m)';
    }
    if(['glow','deceive'].includes(rule.senseMode)){
      delete mindLabels.resolution;delete mindLabels.minTargets;
      Object.assign(mindLabels,{note:'Orientação à mesa',useFixedForce:'Usar FA fixa',fixedForce:'FA fixa',
        'socialGlow.interval':'Repetir RM de quem resistiu após quantos segundos (0 desliga)',
        'socialGlow.endCombat':'Encerrar se começar um combate','socialGlow.endAttack':'Encerrar se o evocador atacar'});
    }
    if(rule.senseMode==='goldDragon'){
      delete mindLabels.preparationTime;delete mindLabels.resolution;delete mindLabels.unit;delete mindLabels.recordChars;
      Object.assign(mindLabels,{
        ehLoss:'Perda de EH',flee:'Fuga ao zerar a EH','zeroEH.duration':'Duração da fuga','zeroEH.unit':'Unidade da fuga',
        'zeroEH.withoutEH':'Afetar alvo sem EH','zeroEH.note':'Descrição da fuga',
        'goldFx.count':'Poderes especiais (referência)','goldFx.immunity':'Imunidade parcial até este gasto de Karma',
        'goldFx.perception':'Graus de percepção','goldFx.skills':'Quantidade de habilidades fenomenais','goldFx.total':'Total das habilidades fenomenais',
        'goldFx.karma':'Karma para anular uma magia','goldFx.limit':'Invocações por dia','goldFx.strong':'Invocações fortes por dia',
        'goldFx.limited':'Limitar invocações por dia','goldFx.combat':'Recolher ao encerrar o combate','goldFx.death':'Recolher ao morrer',
        powerLimit:'Limite de usos',powerUses:'Usos por período',powerLevel:'Nível do efeito',useFixedForce:'Usar FA fixa',fixedForce:'FA fixa',
        areaMarked:'Apenas alvos marcados na área',distance:'Comprimento (m)',width:'Largura (m)',
        'gust.carry':'Arremessar até (kg)','gust.hold':'Força para segurar (referência)','gust.knockdown':'Derrubar até (kg)',
        'gust.far':'Arremesso (m)','gust.near':'Recuo (m)','gust.long':'Recuperação do arremesso (rodadas)',
        'gust.short':'Recuperação da queda (rodadas)','gust.impact':'Altura de queda se houver obstáculo (m, referência)'});
      for(const n of [10,15,20,25,30])mindLabels['goldFx.n'+n]='Magias de nível '+n+' (referência)';
    }
    if(rule.senseMode==='dune'){
      delete mindLabels.preparationTime;delete mindLabels.resolution;delete mindLabels.amountMin;delete mindLabels.amountMax;delete mindLabels.amountLabel;
      Object.assign(mindLabels,{powerLevel:'Nível do poder',powerLimit:'Limite das duas áreas (compartilhado)',powerUses:'Usos por período',
        'peaceArea.radius':'Raio máximo (m)','peaceArea.mobile':'Acompanhar o evocador',
        'peaceArea.roll':'Testar RM de quem atacar','peaceArea.force':'FA da RM (0 usa a FA do poder)',
        'peaceArea.perRound':'Reaproveitar resultado na rodada','peaceArea.breakAttack':'Desfazer por ataque de protegido',
        'peaceArea.breakSpell':'Desfazer por magia de protegido','sandFx.delay':'Espera até a tempestade (s)',
        'sandFx.weather':'Mostrar chuva na cena','sandFx.km':'Extensão em km (referência para a mesa)',
        'sandFx.uses':'Descargas por tempestade (0 sem limite)',needStorm:'Exigir tempestade ativa do evocador',
        damage:'Dano máximo',damageElement:'Tipo de dano',useFixedForce:'Usar FA fixa',fixedForce:'FA fixa'});
    }
    if(rule.senseMode==='sightBond'){
      delete mindLabels.resolution;
      Object.assign(mindLabels,{tetherEnabled:'Romper se ultrapassar a distância do vínculo',tetherKeepAcrossScenes:'Manter vínculo entre cenas',
        reminder:'Lembrete para a mesa',hearingShare:'Compartilhar audição com o evocador',sightShare:'Compartilhar visão com o evocador',oneWayVoice:'Permitir comunicação do evocador ao alvo',
        limitRange:'Limitar alcance ao evocar',useFixedForce:'Usar FA fixa',fixedForce:'FA fixa'});
    }
    if(rule.senseMode==='eyes'){
      delete mindLabels.resolution;
      if(rule.illusionAddon){delete mindLabels.duration;delete mindLabels.unit}
      if(rule.sightFx?.passive)delete mindLabels.condition;
      Object.assign(mindLabels,{
        'sightFx.drawMin':'Desenho · mínimo em minutos','sightFx.drawMax':'Desenho · máximo em minutos',
        'sightFx.offering':'Sacrifício em ouro (referência)','sightFx.capture':'Captação do livro (segundos)',
        'sightFx.script':'Tipo de escrita','sightFx.memories':'Imagens ou sons','sightFx.side':'Lado da imagem (cm)',
        'sightFx.length':'Duração do som (s)','sightFx.secondary':'Segunda habilidade','sightFx.third':'Terceira habilidade',
        'sightFx.languages':'Quantidade de línguas','sightFx.allLanguages':'Qualquer língua','sightFx.primary':'Domínio de língua primária',
        'sightFx.fast':'Multiplicador de velocidade','sightFx.writing':'Testes de escrita','sightFx.speakers':'Pessoas observadas por vez',
        'sightFx.scroll':'Nível da magia inscrita (referência)','sightFx.readings':'Leituras do pergaminho',
        'sightFx.cipher':'Nível de mensagem oculta','sightFx.hint':'Pistas sobre o autor','sightFx.stamp':'Data e autoria conhecida',
        'sightFx.author':'Identificar autor desconhecido','sightFx.change':'Permitir alterar e ocultar de novo',
        'sightFx.sheets':'Folhas','sightFx.width':'Largura (cm)','sightFx.height':'Altura (cm)','sightFx.ink':'Tinta em prata (referência)',
        'sightFx.wealth':'Informação sobre o metal','sightFx.report':'Informar tentativas ao expirar',
        'sightFx.silver':'Materiais em prata (referência)','sightFx.cap':'Nível máximo do poder',
        'sightFx.properties':'Poderes revelados por uso','sightFx.structures':'Composição e funcionamento de estruturas',
        'sightFx.activation':'Função e ativação mágica','sightFx.large':'Incluir grandes estruturas','sightFx.manufacture':'Revelar fabricação',
        'sightFx.warning':'Avisar sobre problemas','sightFx.exact':'Identificar problemas','sightFx.intentions':'Ler intenções na negociação',
        'sightFx.ward':'Proteção mental na negociação (mesa)','sightFx.essence':'Revelar essências','sightFx.safeTouch':'Proteção ao tocar (mesa)',
        'sightFx.cancel':'Cancelar danos e ilusões (mesa)','sightFx.alternate':'Outra habilidade favorecida',
        'sightFx.threshold':'Resultado mínimo para alcançar Impossível','sightFx.extent':'Porte do objeto',
        'sightFx.charges':'Usos disponíveis','skillDifficulty.minimumColor':'Resultado mínimo no teste',
        'sightFx.secretRM':'Lembrar o mestre da RM secreta de animais místicos',
        'sightFx.difficulty':'Dificuldade máxima da ilusão','sightFx.vision':'Usar campo de visão',
        'sightFx.ancestral':'Incluir ilusões ancestrais','sightFx.any':'Qualquer dificuldade',
        'sightFx.quantity':'Informar quantidades e dimensões','sightFx.locate':'Localização exata','sightFx.identify':'Espécies, minérios e resistência dos túneis',
        'sightFx.checkAura':'Testar RM em portadores com aura','sightFx.scope':'Alcance (m, 1 para toque)',
        'sightFx.allLevels':'Qualquer nível de poder','sightFx.allPowers':'Revelar todos os poderes','sightFx.detail':'Informação da aura',
        'sightFx.guesses':'Palpites sobre rotas (0 desliga)','sightFx.north':'Saber a direção norte','sightFx.location':'Localizar-se com um mapa',
        'skillDifficulty.exclusive':'Usar apenas o maior bônus em graus',
        'sightFx.trailAge':'Idade da trilha (horas)','sightFx.danger':'Seguir Trilhas para pressentir perigos',
        'sightFx.living':'Incluir perigos vivos','sightFx.energy':'Seguir a aura',
        'sightFx.falseTrail':'Dificuldade extra para notar a trilha falsa','sightFx.realTrail':'Dificuldade extra para seguir a verdadeira',
        'sightFx.concentrate':'Concentração para teste de Aura (rodadas)','sightFx.retryMeters':'Deslocamento para repetir (m, referência)',
        'sightFx.touches':'Toques no espelho','sightFx.images':'Imagens estáticas','sightFx.clip':'Cena em segundos',
        'sightFx.testimonies':'Relatos (referência)','sightFx.facts':'Fatos a revelar','sightFx.goldCost':'Custo em ouro (referência)',
        'sightFx.words':'Palavras da lenda',
        'sightFx.question':'Palavras na pergunta','sightFx.reply':'Palavras na resposta (0 para intuição)',
        'sightFx.planes':'Planos de referência','sightFx.truthful':'Perceber mentiras e más intenções',
        'sightFx.voiceRange':'Alcance da projeção vocal (m, referência)','sightFx.moveVoice':'Deslocar a voz livremente',
        'sightFx.send':'Transmitir pensamentos','sightFx.receive':'Receber pensamentos','sightFx.suggest':'Implantar sugestão',
        'sightFx.melody':'Palavras na mensagem','sightFx.musicRM':'Oferecer RM aos destinatários',
        'sightFx.conversation':'Contato durante o sono','sightFx.listeners':'Máximo de destinatários','sightFx.secondsDream':'Duração no sonho (segundos)',
        'sightFx.bondAlarm':'Sentir perigo e sofrimento','sightFx.compass':'Saber direção e distância',
        'sightFx.sharedDream':'Sonho semanal em comum','sightFx.viewMin':'Observação diária (min, 0 desliga)',
        'sightFx.splitMin':'Mínimo por observação (min, 0 para uso único)','sightFx.projectMin':'Projeção compartilhada por dia (min, 0 desliga)',
        'sightFx.meditate':'Meditação para projetar (min)','sightFx.projectFA':'FA da RM ao sofrer ataque na projeção',
        'sightFx.contactRM':'Botão de RM ao entrar em contato (mestre)','sightFx.revisit':'Intervalo entre representações (dias, referência)',
        'sightFx.pages':'Máximo de páginas (referência)','sightFx.syncAt':'Sincronizar após (s)','sightFx.nameAt':'Descobrir nome após (s)',
        'sightFx.thoughtAt':'Pensamentos após (s)','sightFx.recentAt':'Memórias recentes após (s)','sightFx.daysAt':'Memórias de dias após (s)',
        'sightFx.goalAt':'Intenções e qualquer memória após (s)','sightFx.grantedRolls':'Testes favorecidos (0 deixa a cargo da mesa)',
        'sightFx.socialClass':'Classe social','sightFx.originInfo':'Origem','sightFx.profession':'Profissão','sightFx.detectFake':'Reconhecer simulação',
        'sightFx.pageTime':'Segundos por página (0 para a obra toda ao toque)','sightFx.findCode':'Reconhecer códigos',
        'sightFx.magicScript':'Ler escritura mágica','sightFx.memorize':'Decorar o texto','sightFx.fillMissing':'Trecho faltante que pode completar (%)',
        'sightFx.finishSpell':'Completar rituais e magias','sightFx.questions':'Perguntas disponíveis','sightFx.corpseRange':'Distância ao morto (m, referência)',
        'sightFx.deathLimit':'Tempo desde a morte (referência)','sightFx.lastSeconds':'Últimos segundos da vida',
        'sightFx.hearDead':'Audição','sightFx.smellDead':'Olfato','sightFx.seeDead':'Visão','sightFx.touchDead':'Tato','sightFx.earlySense':'Acessar os sentidos antes da primeira resposta',
        'sightFx.clueWords':'Palavras da pista (referência)','sightFx.clueDays':'Intervalo em dias (referência)',
        'sightFx.warnRadius':'Raio de alerta (m, referência)','sightFx.surprise':'Imunidade à surpresa (mesa)',
        'sightFx.counterBonus':'Bônus na técnica','sightFx.counterUses':'Usos do bônus','sightFx.techniques':'Técnicas, separadas por vírgula',
        'sightFx.sleepSeconds':'Sono necessário (s)','sightFx.awakeSeconds':'Benefício após acordar (s)',
        'sightFx.suspendKarma':'Suspender recuperação de Karma durante o preparo','sightFx.untilSleep':'Encerrar ao dormir de novo',
        'sightFx.instructions':'Quantidade de instruções (1 a 10)','sightFx.lessonBonus':'Bônus simples','sightFx.bonusFirst':'Colunas do bônus simples',
        'sightFx.lessonExtra':'Bônus adicional','sightFx.bonusExtra':'Colunas do bônus adicional','sightFx.lessonDetail':'Tarefa ou aprimoramento',
        'sightFx.lessonRank':'Graduação provisória','sightFx.trainedRank':'Nível provisório','sightFx.lessonStep':'Subir resultado do ataque','sightFx.colorSteps':'Cores acima',
        'sightFx.storyWords':'Palavras para lenda e local','sightFx.knownRM':'Testar RM de quem conhece a lenda',
        'sightFx.allowNew':'Incluir quem desconhece a lenda','sightFx.newRM':'Testar RM de quem desconhece a lenda',
        'sightFx.breakRM':'Pedir RM antes de confirmar a destruição','sightFx.touchLegend':'Incluir contato por toque',
        'sightFx.objectSize':'Dimensões de referência','sightFx.village':'Localidade de referência',
        'sightFx.faceColor':'Pode alterar cor da pele e do cabelo','sightFx.perception':'Dificuldade de Percepção (mesa)',
        'sightFx.listen':'Dificuldade de Escutar (mesa)','sightFx.copies':'Número de réplicas','sightFx.copyRange':'Posicionamento até (m, referência)',
        'sightFx.soundCopy':'Emitir som','sightFx.detectRank':'Dificuldade de Usar os Sentidos (mesa)',
        'sightFx.relativePace':'Usar porcentagem da VB','sightFx.pace':'Movimento por rodada (m ou % da VB, referência)',
        'sightFx.moveFigure':'Permitir mover a imagem','sightFx.breakTouch':'Dissipar por toque sem Pseudomatéria',
        'sightFx.focusMove':'Confirmar concentração ao mover sem autonomia','sightFx.fadeFar':'Dissipar se o evocador sair do alcance',
        'sightFx.edgeSize':'Lado do cubo (m)','sightFx.volumeImage':'Volume visual (m³)','sightFx.smellRadius':'Raio de odor e sabor (m)',
        'sightFx.intensity':'Intensidade de odor e sabor','sightFx.soundPower':'Volume sonoro de referência',
        'sightFx.imageSight':'Imagem visual','sightFx.imageSound':'Som','sightFx.imageTaste':'Sabor','sightFx.imageSmell':'Odor',
        'sightFx.autonomy':'Alcance sem concentração (m)','sightFx.limitMind':'Limitar distância das reações independentes',
        'sightFx.reactions':'Reação da ilusão','sightFx.bodyEF':'EF','sightFx.bodyEH':'EH da figura móvel','sightFx.bodyMax':'Dano máximo da figura móvel',
        'sightFx.bodyDefense':'Defesa máxima da figura móvel','sightFx.bodyAttack':'Coluna da figura móvel','sightFx.staticDefense':'Defesa da figura imóvel',
        'sightFx.bodyNote':'Orientação à mesa','sightFx.checkSum':'Limitar soma dos níveis','sightFx.sumLimit':'Soma máxima dos componentes',
        'sightFx.allowFrame':'Permitir Imagem','sightFx.allowMotion':'Permitir Ilusões','sightFx.allowMind':'Permitir Pseudoconsciência',
        'sightFx.allowBody':'Permitir Pseudomatéria','sightFx.inheritRange':'Usar menor alcance dos componentes',
        'sightFx.inheritTime':'Usar maior duração dos componentes',
        'sightFx.objectSide':'Lado máximo do objeto em cm (referência)','sightFx.veilNote':'Orientação sobre o objeto',
        'sightFx.breakSpell':'Quebrar ao evocar','sightFx.breakStrike':'Quebrar ao atacar','sightFx.breakTechnique':'Quebrar ao usar técnica',
        'sightFx.breakGroup':'Uma ação revela todo o grupo','sightFx.groupLimit':'Distância do grupo ao evocador em metros (0 desliga)',
        'sightFx.veilPenalty':'Penalidade em Usar os Sentidos contra furtividade (níveis, referência)',
        'sightFx.veilSense':'Sensitividade (referência)','sightFx.veilMove':'Movimento e concentração (referência)',
        'sightFx.recognition':'Atenção ao reconhecimento (referência)','sightFx.fogRadius':'Raio do nevoeiro (m)',
        'sightFx.fogDetect':'Localizar na bruma pela aba Efeitos do mestre','sightFx.fogAll':'Localizar em toda a bruma',
        'sightFx.fogReach':'Distância de percepção a partir do evocador (m)','sightFx.clearSight':'Visão curta (m)',
        'sightFx.stealthSteps':'Dificuldade adicional ao perceber furtividade (níveis, referência)','sightFx.mysticism':'Misticismo (referência)',
        'sightFx.senseZero':'Fixar coluna de Usar os Sentidos','sightFx.senseColumn':'Coluna de Usar os Sentidos',
        'sightFx.sensitivity':'Incluir Sensitividade','sightFx.sensitivityZero':'Fixar coluna de Sensitividade',
        'sightFx.sensitivityColumn':'Coluna de Sensitividade','sightFx.noTraining':'Coluna sem treinamento nos sentidos',
        'sightFx.minorSkills':'Usar outras habilidades em tarefas simples','sightFx.minorColumn':'Coluna de outras habilidades',
        'sightFx.minorTask':'Dificuldade máxima (referência)','sightFx.restBody':'Recuperar EF','sightFx.restHero':'Recuperar EH',
        'sightFx.restKarma':'Karma total recuperado ao concluir (%)','sightFx.wakeEarly':'Permitir despertar com recuperação proporcional de EF e EH',
        'sightFx.nightMove':'Atividades durante a vigília',
        'sightFx.eloquence':'Ajustar habilidades','sightFx.eloquenceLevel':'Conceder nível temporário mesmo sem treino',
        'sightFx.eloquenceBonus':'Bônus de habilidade','sightFx.eloquenceSkills':'Habilidades separadas por vírgula',
        'sightFx.telepathy':'Comunicação telepática','sightFx.speechRange':'Alcance em metros (referência, 0 sem limite)',
        'sightFx.speechLanguages':'Idiomas','sightFx.speechInstructions':'Instruções para a mesa',
        'sightFx.revelations':'Revelações disponíveis','sightFx.years':'Horizonte da revelação (anos)','sightFx.dialogue':'Permitir diálogo com a divindade',
        'sightFx.horizon':'Horizonte do presságio (dias)','sightFx.luck':'Pressentir sorte','sightFx.objects':'Consultar objetos',
        'sightFx.creatures':'Consultar criaturas','sightFx.others':'Pressentir o futuro de terceiros',
        'sightFx.observe':'Observação prévia em rodadas (referência)','sightFx.details':'Incluir detalhes','sightFx.audience':'De quem se percebe a intenção',
        'sightFx.attackBonus':'Bônus contra o adversário (colunas)','sightFx.perFailure':'Colunas por falha na RM',insightTests:'Testes de RM (um por turno)',
        skipRMUnstaged:'Dispensar RM sem estágio','sightFx.swap':'Intervalo entre trocas (rodadas, referência)',
        'sightFx.speed':'Deslocamento da projeção (× VB)','sightFx.smell':'Permitir olfato','sightFx.touch':'Permitir tato',
        'sightFx.kg':'Peso que pode arrastar (kg)','sightFx.breakOnHurt':'Encerrar ao perder EF ou EH em ataque',
        'sightFx.fullHit':'Encerrar em acerto de 100% ou mais na EH','sightFx.breakOnEF':'Encerrar ao perder EF em ataque','sightFx.closePenalty':'Penalidade corpo a corpo (colunas)',
        'sightFx.farPenalty':'Penalidade à distância (colunas)','sightFx.senses':'Quantidade de sentidos',
        'sightFx.choices':'Sentidos sugeridos','sightFx.gap':'Intervalo entre plantas (m)',
        'skillDifficulty.otherwise':'Ajuste na projeção (+ facilita, − dificulta)',
        'sightFx.size':'Estimar tamanho','sightFx.count':'Estimar quantidade','sightFx.distance':'Estimar distância','sightFx.velocity':'Estimar velocidade',
        'sightFx.gold':'Custo em ouro (referência)','sightFx.player':'Jogador escolhe presente ou futuro',
        'sightFx.traits':'Características do odor','sightFx.age':'Idade do rastro em dias (0 só presente)',
        'sightFx.rain':'Pressentir chuva','sightFx.approach':'Perceber aproximação pelo cheiro',
        'sightFx.impossible':'Lembrar a regra da tarefa Impossível na mesa','sightFx.weather':'Previsão em dias (0 desliga)',
        'sightFx.emotion':'Sentir emoções','sightFx.lie':'Perceber mentiras','sightFx.danger':'Pressentir perigo',
        'sightFx.unlimited':'Sem limite de usos do ajuste','sightFx.uses':'Usos do ajuste','sightFx.surprise':'Regra de surpresa',
        'sightFx.allies':'Aliados além do evocador','sightFx.guards':'Proteções contra efeitos de crítico (0 desliga)',
        'sightFx.follow':'Manter até o fim do combate se participar','battleVision.initiative':'Ajuste de iniciativa',
        defenseAdjustment:'Defesa ativa e passiva','influenceSkill.name':'Habilidade beneficiada','influenceSkill.value':'Ajuste no total',
        'skillDifficulty.name':'Habilidade de percepção','skillDifficulty.value':'Ajuste em graus (+ facilita, − dificulta)','skillDifficulty.optional':'Pergunta antes de aplicar o ajuste',
        'sightFx.apply':'Aplicar visão ao token','sightFx.dark':'Enxergar na escuridão total','sightFx.magic':'Perceber escuridão mágica',
        'sightFx.full':'Incluir escuridão mágica total','sightFx.normal':'Multiplicador com luz normal','sightFx.dim':'Multiplicador com luz fraca',
        'sightFx.black':'Multiplicador sem luz (0 desliga)','sightFx.hidden':'Perceber o invisível (mestre)',
        'sightFx.eyes':'Olhos adicionais','sightFx.glare':'Multiplicador da duração de luz excessiva (mesa)',
        'sightFx.meters':rule.sightFx?.days?'Distância do vestígio (m)':rule.sightFx?.mirror?'Distância entre os espelhos (m, 0 sem limite)':'Alcance da visão (m)',
        'sightFx.depth':'Espessura atravessada (cm)','sightFx.hostile':'Perceber hostilidade','sightFx.ethos':'Perceber índole',
        'sightFx.compare':'Comparar força da magia com a RM sem rolar','sightFx.copper':'Detectar cobre','sightFx.silver':'Detectar prata',
        'sightFx.noble':'Detectar demais metais nobres','sightFx.wood':'Ver através de portas de madeira',
        'sightFx.stone':'Ver através de pedra e armadura','sightFx.outputs':'Saídas por entrada','sightFx.audio':'Ouvir som',
        'sightFx.voice':'Permitir comunicação','sightFx.hours':'Até quantas horas no passado','sightFx.minutes':'Trecho revelado (minutos)',
        'sightFx.days':'Até quantos dias no passado','sightFx.price':'Custo do ritual em prata (referência)','sightFx.text':'O que a visão revela'
      });
      if(rule.sightFx?.communication){
        delete mindLabels.amountMin;delete mindLabels.amountMax;delete mindLabels.amountLabel;
        Object.assign(mindLabels,{'potion.quantity':'Doses produzidas','potion.label':'Nome da poção',
          'potion.effect.seconds':'Duração após beber (s)','potion.price':'Custo por nível (M.O.)','potion.costPerBatch':'Cobrar por lote em vez de por dose',
          'sightFx.contactRM':'Permitir RM do interlocutor em Efeitos'});
      }
      if(rule.sightFx?.recognition!=null){
        mindLabels.invisible='Aplicar invisibilidade ao token';
        mindLabels['sightFx.veilNote']='Orientação para a mesa';
      }
      if(rule.sightFx?.vigil){
        mindLabels.requireTargets='Exigir marcação do alvo';
        mindLabels.maxTargets='Máximo de alvos';
      }
      if(rule.sightFx?.veil){
        mindLabels.endOnMovement='Revelar se o alvo se mover';
        mindLabels.rollMagic='Testar RM dos alvos';
        mindLabels.maxTargets='Máximo de criaturas';
      }
      if(rule.sightFx?.detectRank!=null){
        mindLabels.endOnMovement='Encerrar quando o alvo se mover';
        mindLabels.maxTargets='Máximo de alvos além do evocador';
        delete mindLabels.minTargets;
      }
      if(rule.sightFx?.faceColor!=null||rule.sightFx?.copies!=null||rule.sightFx?.detectRank!=null)mindLabels['sightFx.text']='Orientação para a mesa';
      if(rule.sightFx?.storyWords!=null)mindLabels['sightFx.text']='Efeito sobre a testemunha';
      if(rule.sightFx?.sleepSeconds!=null){delete mindLabels.condition;delete mindLabels.maxTargets;}
      if(rule.sightFx?.contactRM!=null||rule.sightFx?.grantedRolls!=null||rule.sightFx?.clueWords!=null)
        mindLabels['sightFx.text']='Orientação para a mesa';
      if(rule.sightFx?.bondAlarm!=null||rule.sightFx?.send!=null||rule.sightFx?.voiceRange!=null||rule.sightFx?.planes!=null||rule.sightFx?.question!=null)
        mindLabels['sightFx.text']='Orientação para a mesa';
      if(rule.sightFx?.drawMin!=null){
        delete mindLabels.duration;delete mindLabels.unit;delete mindLabels.amountMin;delete mindLabels.amountMax;
      }
      if(rule.sightFx?.capture)mindLabels['sightFx.meters']='Raio de captação (m)';
      if(rule.sightFx?.wealth||rule.sightFx?.conceal)mindLabels['sightFx.meters']='Raio (m)';
      if(rule.sightFx?.wealth)mindLabels['sightFx.checkAura']='Testar RM se o metal tocar a pele';
      if(rule.sightFx?.charges)mindLabels['skillDifficulty.value']='Bônus em colunas';
      if(rule.skillDifficulty?.minimumColor!=null)delete mindLabels['skillDifficulty.value'];
    }
    if(rule.senseMode==='music'){
      delete mindLabels.resolution;
      if(rule.bardDuet){
        delete mindLabels.maxTargets;
        Object.assign(mindLabels,{'bardDuet.levels':'Aumento do nível de efeito',
          'bardDuet.damage':'Dano mágico adicional a 100% (proporcional ao acerto)',
          'bardDuet.fatigue':'EH gasta ao parar de tocar','bardDuet.rest':'Descanso ao terminar (rodadas de referência)'});
      }
      if(rule.mysticDuet)delete mindLabels.maxTargets;
      if(rule.musicSync)delete mindLabels.maxTargets;
      Object.assign(mindLabels,{
        'mysticDuet.limited':'Limitar a distância entre os parceiros','mysticDuet.radius':'Distância do vínculo (m)',
        'mysticDuet.share':'Usar Karma do parceiro para aumentar a FA','mysticDuet.divisor':'Gasto dividido por (arredondar para cima)',
        'mysticDuet.split':'Dividir o custo em EF','mysticDuet.aura':'Somar a Aura do parceiro na RM','mysticDuet.silver':'Materiais em prata (referência)',
        'syncFx.matchLevel':'Usar o nível da magia original','syncFx.matchKarma':'Exigir o mesmo gasto de Karma da música',
        'amplifier.meters':'Aumentar o alcance em metros','amplifier.automatic':'Ampliar automaticamente escutas e campos sonoros',
        'soundCreation.meters':'Alcance sonoro (m)','soundCreation.standalone':'Lembrar a inibição quando evocada separadamente',
        'soundCreation.reminder':'Orientação à mesa','bardEncore.limit':'Maior nível da magia repetida',
        'bardEncore.rounds':'Prazo desde a primeira evocação (rodadas)','bardEncore.uses':'Repetições reservadas',
        'bardEncore.skip':'Dispensar nova RM de quem ainda está sob o efeito',
        'perception.range':'Raio de escuta (m)','perception.amplify':'Aceitar Amplificador Sonoro',
        'perception.demons':'Perceber demônios','perception.elementals':'Perceber elementais','perception.undead':'Perceber mortos-vivos',
        'perception.countKinds':'Informar a quantidade de cada grupo','perception.notice':'Avisar o mestre de evocações no alcance',
        'perception.item':'Identificar item observado','perception.observe':'Observação do item (rodadas)','perception.meters':'Distância do item (m)',
        'perception.magic':'Detectar magias ativas','perception.listen':'Escuta de magias (rodadas)','perception.objects':'Contar objetos mágicos e perceber focos',
        'perception.illusions':'Lembrar teste de ilusões','perception.difficulty':'Dificuldade de Percepção',
        'perception.delay':'Escuta para ilusões e última faixa de Aura (rodadas)'});
      for(let i=0;i<5;i++){
        mindLabels['perception.aura'+i]='Aura mínima na faixa '+(i+1);
        mindLabels['perception.count'+i]='Contar seres na faixa '+(i+1)+' em vez de só perceber';
      }
    }
    if(['shade','callCreature'].includes(rule.senseMode)){
      delete mindLabels.resolution;delete mindLabels.conditionStatus;
      if(rule.summonFx?.envoy!=null)mindLabels['summonFx.envoy']='Enviado de Apelo';
      Object.assign(mindLabels,{
        'summonFx.forms':'Fichas (ID ou UUID, uma por linha)','summonFx.leashed':'Retornar se sair do alcance',
        'summonFx.leash':'Distância máxima do evocador (m)','summonFx.gold':'Ouro (referência)','summonFx.silver':'Prata (referência)',
        summonIndependent:'Somente o mestre controla a criatura',summonHostile:'Token hostil',
        useFixedForce:'Usar FA fixa',fixedForce:'FA fixa',blocksMovement:'Impedir movimento',
        applyStatus:rule.conditionStatus==='stun'?'Aplicar atordoamento':'Aplicar aprisionamento',
        areaMarked:'Somente alvos marcados dentro da área',releaseLeash:'Suspender o limite de distância da invocação',
        'banishment.roll':'Testar RM','banishment.force':'FA da RM (0 usa a evocação)'});
      if(rule.summonFx)mindLabels.range='Alcance para posicionar (m)';
      if(rule.senseMode==='callCreature'){
        delete mindLabels.recordChars;
        if(rule.puppetRite){
          const labels={range:'Distância dos conectores (m)',limited:'Limitar distância dos conectores',body:'EF da marionete',
            collapse:'Romper o ritual ao atingir esta EF negativa (0 desliga)',repair:'EF recuperada fora de atividade',repairEH:'EH recuperada fora de atividade',
            interval:'Intervalo de recuperação (segundos)',simple:'Preço da simples (MO)',real:'Preço da realista (MO)',
            connectors:'Preço dos conectores (MO)',charge:'Descontar ouro da ficha',discount:'Desconto se fabricada (%)',
            checkSkill:'Testar habilidade de fabricação',skill:'Habilidade',easy:'Dificuldade da simples (grau)',hard:'Dificuldade da realista (grau)',
            capacity:'Máximo de marionetes simultâneas',rounds:'Duração do controle (rodadas)',delay:'Rodadas de conexão por marionete',
            channel:'Canalizar as magias do evocador',redirect:'Redirecionar magias diretas ao evocador',fragile:'Interromper ao perder EF',
            expose:'Dano do evocador direto na EF',still:'Imobilizar o evocador',defenseless:'Bloquear ataques e técnicas do evocador'};
          for(const [k,label] of Object.entries(labels))mindLabels['puppetRite.'+k]=label;
        }
        if(rule.arcaneClone){
          const f=rule.arcaneClone,renew=f.action==='renew';
          const labels={fixed:'Custo de EF por cópia (pontos)',percent:'Custo adicional (% da EF atual)',coins:'Custo do ritual (MO)',
            charge:'Descontar ouro da ficha',rest:'Lembrete de repouso (dias, 0 desliga)',years:'Vida máxima do Sósia (anos, 0 sem limite)'};
          if(!renew)Object.assign(labels,{
            body:'EF da cópia (0 usa o custo, mínimo 1)',eh:'EH da cópia',range:'Distância do evocador (m)',limited:'Limitar distância do vínculo',
            placement:'Alcance de criação (m)',limitPlacement:'Limitar a distância ao criar',shock:'Atordoamento por morte (rodadas, 0 desliga)',
            magic:'Copiar magias conhecidas',shared:'Usar Karma do evocador',collapse:'Desfazer com EF abaixo de',maximum:'Sósias ativos (0 sem limite)',
            mental:'Elo mental',backlash:'Perda de EF pela morte do Sósia (%)',slots:'Magias à escolha',spellCap:'Nível máximo das magias',
            defaultSpell:'Magia padrão quando não houver escolhas (opcional)',karma:'Karma do Sósia',lock:'Reservar a EF doada até o término',replace:'Substituir a personificação anterior'
          });
          if(f.kind==='replica')labels.count='Máximo de cópias por evocação';
          for(const [k,label] of Object.entries(labels))mindLabels['arcaneClone.'+k]=label;
        }
        if(rule.chronogenesis)Object.assign(mindLabels,{
          'chronogenesis.cost':'Custo do ritual (MO)','chronogenesis.charge':'Descontar ouro da ficha',
          'chronogenesis.percent':'Sacrifício de EF atual em % (0 desliga)',
          'chronogenesis.single':'Limitar a uma evocação desta duração',
          'chronogenesis.replace':'Substituir a anterior ao evocar novamente',
          'chronogenesis.death':'Retornar se o Cronomante morrer'});
        if(rule.metalStrength)Object.assign(mindLabels,{
          'metalStrength.limit':'Máximo de objetos e criaturas','metalStrength.abs':'Absorção temporária do equipamento',
          'metalStrength.defense':'Defesa do equipamento','metalStrength.weapon':'Dano adicional do ataque escolhido',
          'metalStrength.ef':'EF temporária da criatura','metalStrength.golemDamage':'Dano adicional dos ataques da criatura'
        });
        if(rule.craftwork)Object.assign(mindLabels,{
          'craftwork.skill':'Habilidade usada na ficha','craftwork.divisor':'Dividir o tempo original por',
          'craftwork.minimum':'Pior resultado possível','craftwork.shift':'Graus adicionais, exceto em falha',
          'craftwork.required':'Dificuldade especial (opcional)','craftwork.interruptible':'Encerrar ao realizar outra ação',
          'craftwork.masterpiece':'Obra-prima se o teste não falhar','craftwork.pair':'Combinar com Manipular Materiais',
          'craftwork.haste':'Aproveitar Segredo de Artífice'
        });
        if(rule.benchFx)Object.assign(mindLabels,{
          'benchFx.allowRM':'Oferecer RM ao evocar','benchFx.skill':'Habilidade padrão da ficha','benchFx.shift':'Redução da dificuldade em graus',
          'benchFx.gold':'Incenso (MO)','benchFx.charge':'Descontar o custo na ficha','benchFx.volume':'Volume de referência',
          'benchFx.speed':'Multiplicador da velocidade de trabalho','benchFx.volumeMax':'Volume de referência (cm³)','benchFx.limitVolume':'Limitar o volume ao valor indicado',
          uses:'Testes beneficiados'
        });
        if(rule.magicalPlanting)Object.assign(mindLabels,{
          'magicalPlanting.max':'Máximo de sementes por vez','magicalPlanting.silver':'Prata por semente (MP)',
          'magicalPlanting.charge':'Descontar a prata na ficha','magicalPlanting.delay':'Rodadas até florescer (0 para comando vocal)'
        });
        if(rule.fertility)Object.assign(mindLabels,{
          'fertility.scope':'Abrangência','fertility.population':'Registrar população e aplicar às fichas marcadas',
          'fertility.roll':'Rolar RM individual',freeActivation:'Dispensar custo de Karma',useFixedForce:'Usar FA fixa',fixedForce:'FA da magia'
        });
        if(rule.gardenFx)Object.assign(mindLabels,{
          'gardenFx.size':'Porte da árvore','gardenFx.fresh':'Multiplicador de conservação','gardenFx.revive':'Restaurar também árvores mortas',
          'gardenFx.radius':'Raio da vegetação (m)','gardenFx.gold':'Ouro por trecho de raio (MO)','gardenFx.step':'Tamanho do trecho (m)',
          'gardenFx.charge':'Descontar o custo da ficha','gardenFx.plants':'Vegetação criada','gardenFx.hectares':'Área de plantio (ha)',
          'gardenFx.benefit':'Bênção de referência','gardenFx.purpose':'Orientação à mesa'
        });
        if(rule.matrixFx)Object.assign(mindLabels,{
          'matrixFx.weight':'Peso de referência (kg)','matrixFx.properties':'Propriedades (0 para todas)',
          'matrixFx.fixed':'EF cedida em pontos','matrixFx.percent':'EF atual cedida (%)',
          'matrixFx.lock':'Reservar a EF até a cópia desaparecer','matrixFx.replace':'Substituir a cópia anterior',
          'matrixFx.allowRM':'Oferecer RM de objeto ao evocar','matrixFx.die':'Faces do dado de uso',
          'matrixFx.collapse':'Colapso em resultado até (0 para desativar)'
        });
        if(rule.provisionFx)Object.assign(mindLabels,{
          'provisionFx.people':'Pessoas atendidas','provisionFx.lock':'Reservar o Karma gasto até o fim'
        });
        if(rule.borrowedTools)Object.assign(mindLabels,{
          'borrowedTools.volume':'Volume de referência','borrowedTools.weeks':'Semanas por objeto danificado (orientação à mesa)'
        });
        if(rule.objectCreation||rule.instrumentFx)Object.assign(mindLabels,{
          'objectCreation.weight':'Peso de referência do objeto (kg)','instrumentFx.weight':'Peso de referência do instrumento (kg)',
          'instrumentFx.slots':'Máximo de marcas ativas (0 sem limite)','instrumentFx.replace':'Substituir a marca mais antiga ao atingir o limite',
          'instrumentFx.gold':'Custo por instrumento (MO)','instrumentFx.charge':'Descontar ouro na ficha',rollMagic:'Testar resistência à magia'
        });
        if(rule.dreamFriend){
          const labels={model:'Modelo por ID ou UUID (vazio para buscar no compêndio)',gold:'Materiais em ouro',charge:'Descontar ouro na ficha',
            limited:'Limitar alcance da convocação',distance:'Alcance para posicionar (m)',leashed:'Retornar se sair do alcance',leash:'Distância do evocador (m)',
            sleep:'Retornar ao dormir ou perder a consciência',empty:'Retornar ao ficar sem EH',timed:'Estabelecer duração',
            aura:'Usar a Aura como limite de amigos simultâneos',maximum:'Máximo de amigos breves simultâneos (0 sem limite)',uses:'Convocações longas por dia (0 sem limite)'};
          for(const [k,label] of Object.entries(labels))mindLabels['dreamFriend.'+k]=label;
        }
        if(rule.guideFx){
          const labels={gold:'Custo do ritual (MO)',charge:'Descontar ouro na ficha',offering:'Oferenda por estágio em caso de morte (MO)',
            hide:'Ocultar o corpo usado no ritual',ef:'EF base antes de FOR e FIS',eh:rule.guideServant==='grow'?'EH por estágio':'EH base antes de FIS',
            vb:'VB em solo',other:'VB no chão se voa ou nada',special:'VB em voo ou nado (referência)',stage:'Estágio inicial',
            attributes:'INT, AUR, CAR, FOR, FIS, AGI, PER',skills:'Habilidades separadas por vírgulas',technique:'Técnica de combate',
            patron:'Entidade tutora (opcional)',movement:'Locomoção (solo, voo ou nado)',radius:'Alcance do elo em metros (0 sem limite)',
            awake:'Verificar se ambos estão acordados',rounds:'Rodadas de transe por dia (0 sem limite)',expose:'Usar a EF em vez da EH durante o transe',
            uses:'Usos por dia (0 sem limite)',meters:'Distância de chegada (m)',cap:rule.guideServant==='grow'?'Limitar estágio ao do místico':'Limitar o nível da magia ao estágio do criado',
            limited:'Limitar distância do fortalecimento',distance:'Distância para fortalecer (m)',column:'Colunas por estágio',skillGain:'Aumento da habilidade',techGain:'Aumento da técnica',
            skill:'Habilidade',stages:'Estágios com aumento de atributo (separados por vírgulas)',attributeMax:'Valor máximo do atributo',
            threshold:'Estágio de aumento especial',extra:'Atributos no aumento especial',finalMax:'Máximo no aumento especial'};
          for(const [k,label] of Object.entries(labels))mindLabels['guideFx.'+k]=label;
        }
        if(rule.familiar)Object.assign(mindLabels,{
          'familiar.model':'Ficha de aparência (nome, ID ou UUID, vazio para escolher ao evocar)',
          'familiar.size':'Altura em cm','familiar.ef':'EF','familiar.eh':'EH','familiar.slots':'Quantidade de magias',
          'familiar.spells':'Magias do evocador (nomes ou IDs separados por |, vazio para escolher na hora)',
          'familiar.ward':'Imune a ataques comuns','familiar.leashed':'Desfazer ao se afastar',
          'familiar.leash':'Distância do evocador (m)','familiar.stun':'Atordoamento se destruído (rodadas, 0 desliga)'
        });
        if(rule.deformedUndead)Object.assign(mindLabels,{
          'deformedUndead.bodies':'Corpos por criação (máximo se o bônus for por corpo)',
          'deformedUndead.byBody':'Multiplicar EF, EH e colunas pelo número de corpos',
          'deformedUndead.ef':'Bônus de EF','deformedUndead.eh':'Bônus de EH','deformedUndead.column':'Bônus de colunas',
          'deformedUndead.damage':'Bônus de dano por ataque','deformedUndead.checkDeath':'Conferir morte na ficha dos corpos'
        });
        if(rule.imprintFx)Object.assign(mindLabels,{
          'imprintFx.rank':'Nível máximo sugerido pela magia (referência)',
          'imprintFx.spell':'Magia da ficha do evocador (nome ou ID, opcional)',
          'imprintFx.level':'Nível a gravar','imprintFx.byLevel':'Intervalo em rodadas igual ao nível gravado',
          'imprintFx.cooldown':'Intervalo entre usos (rodadas, 0 sem intervalo)',
          'imprintFx.gold':'Custo em ouro','imprintFx.charge':'Descontar ouro na ficha','imprintFx.permanent':'Manter até remover o efeito'
        });
        if(rule.ultimateTree?.edited)Object.assign(mindLabels,{
          'ultimateTree.area':'Animar os alvos marcados dentro da área','ultimateTree.radius':'Raio (m)',
          'ultimateTree.gold':'Custo em ouro','ultimateTree.charge':'Descontar ouro na ficha',
          'ultimateTree.ef':'Multiplicador de EF','ultimateTree.attributes':'Multiplicador de atributos',
          'ultimateTree.eh':'EH da árvore','ultimateTree.adjust':'Ajustar ataques pela diferença de Força',
          'ultimateTree.bond':'Vínculo mental permanente','ultimateTree.limit':'Limitar árvores ativas por estágio',
          'ultimateTree.minimum':'Mínimo de vagas','ultimateTree.divisor':'Divisor do estágio'
        });
        if(rule.armorFx)Object.assign(mindLabels,{
          range:'Alcance para posicionar (m)','armorFx.cap':'Armaduras ativas (0 sem limite)',
          'armorFx.gold':'Custo em ouro (referência)','armorFx.repair':'EF recuperada por hora (0 desliga)',
          'armorFx.collapse':'Encerrar ao atingir esta perda abaixo de 0 EF (0 desliga)',
          'armorFx.ward':'Imunidade a ilusões e ataques mentais','armorFx.useModel':'Usar uma ficha existente',
          'armorFx.model':'Ficha da armadura (ID ou UUID)','armorFx.ef':'EF do elmo (0 pergunta ao evocar)',
          'armorFx.eh':'EH','armorFx.rm':'Resistência à magia','armorFx.defense':'Defesa','armorFx.defenseValue':'Valor da defesa',
          'armorFx.column':'Grupo de armas','armorFx.first':'Dano do ataque 1 a 100% (0 desliga)','armorFx.name1':'Nome do ataque 1',
          'armorFx.second':'Dano do ataque 2 a 100% (0 desliga)','armorFx.name2':'Nome do ataque 2',
          'armorFx.third':'Dano do ataque 3 a 100% (0 desliga)','armorFx.name3':'Nome do ataque 3'
        });
        if(rule.riteFx)Object.assign(mindLabels,{
          'riteFx.manual':'Registrar na ficha e posicionar as criaturas por conta da mesa',
          'riteFx.models':rule.riteFx.kind==='dead'?'Fichas à escolha (ID ou UUID, uma por linha)':'Ficha da árvore (ID ou UUID)',
          range:'Alcance para posicionar (m)','riteFx.limited':'Deixar imóvel fora da distância de controle',
          'riteFx.control':'Distância de controle (m)','riteFx.count':'Corpos por evocação (1 a 100)',
          'riteFx.cap':'Árvores simultâneas (0 sem limite)','riteFx.silver':'Prata por corpo (referência)',
          'riteFx.gold':'Ouro (referência)','riteFx.fall':'Rodadas até cair após o fim',
          'riteFx.endOnDeath':'Encerrar se o evocador morrer'
        });
        if(rule.watchFx)Object.assign(mindLabels,{
          'watchFx.count':'Corpos etéreos (1 a 8)','watchFx.ef':'EF máxima do evocador (%)',
          'watchFx.eh':'EH máxima do evocador (%)','watchFx.opacity':'Opacidade dos corpos (%)',
          'watchFx.interrupt':'Encerrar se um corpo ficar sem EF','watchFx.sleep':'Adormecer durante a vigília',
          'watchFx.wake':'Despertar ao sofrer dano','watchFx.regen':'EH recuperada por hora de sono',
          'watchFx.magic':'Impedir evocações durante a vigília','watchFx.attacks':'Impedir ataques durante a vigília'
        });
        if(rule.reviveFx)Object.assign(mindLabels,{
          reanimateHours:'Horas desde a morte (referência)','reviveFx.cap':'Reanimados simultâneos (0 sem limite)',
          'reviveFx.gold':'Custo em ouro','reviveFx.charge':'Descontar ouro na ficha',
          'reviveFx.heroism':'EH mantida (%)','reviveFx.combat':'Nível de combate mantido (%)',
          'reviveFx.skills':'Nível das habilidades mantido (%)','reviveFx.techniques':'Nível das técnicas mantido (%)',
          'reviveFx.spells':'Nível das magias mantido (%)'
        });
        if(rule.undoFx)Object.assign(mindLabels,{
          uncreationLimit:'Nível da criação (referência)','undoFx.roll':'Testar RM','undoFx.force':'FA da RM (0 usa a evocação)',
          'undoFx.rounds':'Paralisia se resistir (rodadas, 0 desliga)','undoFx.movement':'Impedir movimento',
          'undoFx.attacks':'Impedir ataques','undoFx.magic':'Impedir evocação','undoFx.skills':'Impedir habilidades físicas',
          'undoFx.disobey':'Desobedecer até acabar o combate se resistir'
        });
        if(rule.waterCreature)Object.assign(mindLabels,{
          range:'Alcance de aparecimento e vínculo (m)','waterCreature.follow':'Romper o vínculo se sair do alcance',
          'waterCreature.water':'Água necessária (referência)','waterCreature.donation':'EF a doar (0 desliga)',
          'waterCreature.cap':'Seres simultâneos (0 sem limite)','waterCreature.protect':'Proteger o evocador com EF negativa',
          'waterCreature.breakOnDeath':'Encerrar com a morte do evocador','waterCreature.useModel':'Usar uma ficha existente',
          'waterCreature.model':'Ficha da criatura (ID ou UUID)','waterCreature.ef':'EF da criatura',
          'waterCreature.category':'Defesa','waterCreature.defense':'Valor da defesa','waterCreature.vb':'Velocidade base',
          'waterCreature.height':'Altura com unidade','waterCreature.weight':'Peso e carga (kg)',
          'waterCreature.reach':'Extensão em alturas (referência)','waterCreature.piercing':'Redução contra perfuração em % (referência)',
          'waterCreature.attack':'Incluir ataque de punhos','waterCreature.byForce':'Usar a FA como coluna de ataque',
          'waterCreature.column':'Coluna de ataque','waterCreature.d100':'Dano a 100%','waterCreature.d75':'Dano a 75%',
          'waterCreature.d50':'Dano a 50%','waterCreature.d25':'Dano a 25%'
        });
        if(rule.summonedBeast)Object.assign(mindLabels,{
          range:'Alcance de aparecimento (m)',
          'summonedBeast.limited':'Ficar inanimada além da distância indicada',
          'summonedBeast.leash':'Distância do evocador (m)',
          'summonedBeast.ward':'Imunidade a ilusões e ataques mentais',
          'summonedBeast.useModel':'Usar uma ficha existente em vez de gerar a fera',
          'summonedBeast.model':'Ficha da criatura (ID ou UUID)',
          'summonedBeast.height':'Altura (m)','summonedBeast.weight':'Peso (kg)',
          'summonedBeast.ef':'EF','summonedBeast.eh':'EH','summonedBeast.vb':'Velocidade base',
          'summonedBeast.defense':'Defesa','summonedBeast.defenseValue':'Valor da defesa',
          'summonedBeast.hasRM':'Definir RM','summonedBeast.rm':'Resistência à magia',
          'summonedBeast.flight':'Altura de voo na descrição (m)','summonedBeast.light':'Raio de luz (m)',
          'summonedBeast.attack':'Incluir ataque de garras','summonedBeast.l':'Coluna contra defesa leve',
          'summonedBeast.m':'Coluna contra defesa média','summonedBeast.p':'Coluna contra defesa pesada',
          'summonedBeast.damage':'Dano a 100%'
        });
        if(rule.ganisAid){
          mindLabels.ganisFixed='Usar fichas fixas em vez de escolher na evocação';
          mindLabels['animalGroup.count']='Quantidade de criaturas';
          mindLabels['summonFx.forms']='Fichas fixas (ID ou UUID, uma por linha)';
        }
        if(rule.useTimer!=null)mindLabels.useTimer='Encerrar por tempo (desmarque para permanente)';
        if(!rule.lastingCreation)mindLabels.summonEndsOnDeath='Retornar ao morrer ou perder o evocador em vínculo permanente';
        mindLabels['restoreConstruct.amount']='EF a recuperar (0 restaura toda a EF)';
      }
    }
    if(rule.senseMode==='ghostDragon'){
      delete mindLabels.resolution;
      if(rule.ghostDragonAction){delete mindLabels.maxTargets;delete mindLabels.preparationTime}
      if(rule.telekinesis)delete mindLabels.unit;
      Object.assign(mindLabels,{
        'dragonFx.radius':'Raio da aura (m)','dragonFx.combat':'Colunas em combate','dragonFx.skill':'Ajuste nas habilidades',
        'dragonFx.fright':'Aplicar medo','dragonFx.roll':'Testar RM','dragonFx.force':'FA do teste',
        'dragonFx.spawn':'Criar ficha ao falhar','dragonFx.form':'ID ou UUID da ficha (vazio usa Desalmado Comum)',
        'dragonFx.hide':'Ocultar token até remover o efeito','dragonFx.movement':'Impedir movimento','dragonFx.attacks':'Impedir ataques',
        'dragonFx.training':'Impedir técnicas','dragonFx.spells':'Impedir magia',
        powerLevel:'Nível do poder',useFixedForce:'Usar FA fixa',fixedForce:rule.fixedBreath?'Coluna de ataque':'FA fixa',
        powerLimit:'Limite de usos',powerUses:'Usos por período',powerInterval:'Recarga em segundos (0 desliga)',
        areaMarked:'Só alvos marcados dentro da área',angle:'Abertura do cone (graus)',heroOnly:'Dano somente na EH',
        damage:'Dano máximo','decayFx.stun':'Aplicar agonia','decayFx.roll':'Testar RM para evitar agonia','decayFx.rounds':'Rodadas de agonia',
        'telekinesis.limit':'Limitar massa','telekinesis.maxMass':'Massa máxima (kg)','telekinesis.speed':'Metros por rodada'
      });
      if(rule.telekinesis)mindLabels.duration='Duração em rodadas';
      if(rule.fixedBreath)mindLabels.distance='Comprimento (m)';
      for(const p of [25,50,75,100])mindLabels['fixedBreath.'+p]=sheetLabels['fixedBreath.'+p];
    }
    if(rule.senseMode==='chimera'){
      delete mindLabels.resolution;delete mindLabels.conditionStatus;
      if(rule.silenceArea)delete mindLabels.maxTargets;
      if(rule.illusion)delete mindLabels.scenePointRange;
      Object.assign(mindLabels,{
        'illusion.moving':'Permitir mover a imagem','illusion.range':'Alcance da imagem (m)',
        powerLevel:'Nível do poder',useFixedForce:'Usar FA fixa',fixedForce:rule.fixedBreath?'Coluna de ataque':'FA fixa',
        powerLimit:'Limite de usos',powerUses:'Usos por período',powerInterval:'Recarga em segundos (0 desliga)',
        areaMarked:'Apenas alvos marcados dentro da área',width:'Largura (m)',damageElement:'Tipo de dano',
        'chimeraAcid.armor':'Corroer armadura comum','chimeraAcid.percent':'Gatilho na EH (%) ou qualquer dano na EF',
        'chimeraAcid.amount':'Perda de EF por rodada (0 desliga)','chimeraAcid.rounds':'Rodadas de corrosão',
        paralyze:'Aplicar estado paralisado',blocksMovement:'Impedir movimento',ehLoss:'Perda de EH',flee:'Fuga ao zerar a EH'
      });
      if(rule.width)mindLabels.distance='Comprimento (m)';
      for(const k of Object.keys(sheetLabels))if(k.startsWith('zeroEH.')||k.startsWith('fixedBreath.'))mindLabels[k]=sheetLabels[k];
    }
    if(rule.senseMode==='revenant'){
      delete mindLabels.resolution;delete mindLabels.conditionStatus;
      if(rule.revenant)delete mindLabels.preparationTime;
      Object.assign(mindLabels,{
        'protectionPool.max':'Absorção máxima',fearFx:'Aplicar medo',
        powerLevel:'Nível do poder',useFixedForce:'Usar FA fixa',fixedForce:'FA fixa',powerLimit:'Limite de usos',powerUses:'Usos por período',
        'revenant.vision':'Visão do token','revenant.ordinary':'Ignorar dano de armas comuns',
        'revenant.physical':'Imune a Curas Físicas','revenant.spiritual':'Imune a Curas Espirituais',
        'revenant.eh':'EH por intervalo (0 desliga)','revenant.ehSeconds':'Intervalo de EH (segundos)',
        'revenant.ef':'EF por intervalo (0 desliga)','revenant.efSeconds':'Intervalo de EF (segundos)'
      });
    }
    if(['morpher','symbiote'].includes(rule.senseMode)){
      delete mindLabels.resolution;delete mindLabels.preparationTime;
      if(!rule.powerAlias)delete mindLabels.maxTargets;
      Object.assign(mindLabels,{
        'morphFx.wait':'Tempo para mudar (segundos)','morphFx.fade':'Regressão adicional (mesma unidade)','morphFx.skills':'Copiar habilidades temporariamente',
        'fusion.control':'Controle inicial','fusion.difference':'Diferença para controle pleno','fusion.stage2':'Estágio inicial do Tipo II',
        'fusion.stage3':'Estágio inicial do Tipo III','fusion.bonus1':'Tipo I · bônus de estágio','fusion.bonus2':'Tipo II · bônus de estágio',
        'fusion.bonus3':'Tipo III · bônus de estágio','fusion.death':'Morrer com o hospedeiro se ele tiver controle pleno',
        'fusion.immune':'Proteger contra banimento','fusion.roll':'Rolar RM na disputa','fusion.force':'FA da disputa',
        'fusion.interval':'Intervalo entre disputas (segundos, 0 para livre)','fusion.armor':'Bônus de defesa ativa com armadura (opcional)',
        'fusion.minor':'Nível de expulsão simples','fusion.major':'Nível de expulsão com dano','fusion.damage':'Dano na expulsão maior',
        powerLevel:'Nível do efeito',useFixedForce:'Usar FA fixa',fixedForce:'FA fixa',powerLimit:'Limite de usos',powerUses:'Usos por período',
        asleep:'Aplicar sono',repeatRM:'Repetir RM em combate',repeatEveryRounds:'Intervalo entre testes (rodadas)',tetherEnabled:'Limitar distância do vínculo'
      });
    }
    if(rule.senseMode==='hound'){
      for(const key of ['resolution','preparationTime','conditionStatus'])delete mindLabels[key];
      if(rule.combatBeast)delete mindLabels.maxTargets;
      Object.assign(mindLabels,{
        powerLevel:'Nível do uivo',useFixedForce:'Usar FA fixa',fixedForce:'FA fixa','houndFx.fear':'Aplicar medo',
        'houndFx.factor':'Multiplicador da técnica Carga','houndFx.paw':'Colunas adicionais na patada',
        'houndFx.opportunity':'Somar Ataque Oportuno','houndFx.bite':'Colunas adicionais na mordida',
        'houndFx.fall':'Derrubar na patada','houndFx.percent':'Dano mínimo na EH (%)','houndFx.rounds':'Rodadas no chão',
        'houndFx.advantage':'Colunas de mordida contra a vítima','houndFx.combat':'Ajuste de combate da vítima',
        'houndFx.skill':'Ajuste nas habilidades físicas','houndFx.magic':'Redução de FA ao evocar',
        'houndFx.escape':'Dificuldade de Escapar','houndFx.hold':'Impedir deslocamento','houndFx.hit':'Soltar ao perder EF ou sofrer dano na EH',
        'houndFx.bonus':'Colunas de ataque em Fúria','houndFx.finish':'Terminar no fim do combate',
        'houndFx.perception':'Graus adicionais de percepção','houndFx.knock':'Registrar nocaute no crítico desarmado',
        'houndFx.heads':'Quantidade de cabeças','houndFx.lethal':'Morte após outros críticos','houndFx.delay':'Tempo até a morte (segundos)'
      });
    }
    if(rule.senseMode==='nilrom'){
      for(const k of ['resolution','maxTargets','preparationTime'])delete mindLabels[k];
      Object.assign(mindLabels,{
        'nilFx.auto':'Entrar em Fúria ao perder EF','nilFx.threshold':'EF restante para ativar (%)','nilFx.column':'Colunas de ataque',
        'nilFx.fear':'Imunidade a medo','nilFx.pain':'Imunidade a dor','nilFx.negative':'EF negativa tolerada',
        'nilFx.defense':'Impedir manobras defensivas','nilFx.finish':'Encerrar no fim do combate',
        'nilFx.react':'Reagir a um golpe corpo a corpo que atinge a EF','nilFx.test':'Testar RF','nilFx.force':'Força de ataque',
        'nilFx.escape':'Dificuldade de Escapar','nilFx.strength':'Dificuldade de Força',
        'nilFx.attacks':'Impedir ataques físicos','nilFx.spells':'Impedir magia ofensiva'
      });
    }
    if(rule.senseMode==='pazuzu'){
      for(const k of ['resolution','maxTargets','preparationTime'])delete mindLabels[k];
      Object.assign(mindLabels,{
        'gripFx.dodge':'Testar Acrobacias se estiver na ficha','gripFx.dodgeRank':'Dificuldade de Acrobacias',
        'gripFx.escape':'Testar Escapar pelo chat','gripFx.escapeRank':'Dificuldade de Escapar',
        'gripFx.step':'Peso por faixa (kg)','gripFx.penalty':'Redução de VB de voo por faixa',
        'venomFx.auto':'Aplicar ao ferir a EF com a cauda','venomFx.test':'Testar RF inicial','venomFx.first':'FA inicial',
        'venomFx.shock':'Choque inicial (rodadas)','venomFx.repeat':'Testar RF após o choque','venomFx.second':'Segunda FA',
        'venomFx.loss':'EH perdida por rodada','venomFx.rounds':'Rodadas de perda de EH',
        'venomFx.paralysis':'Paralisia (segundos)','venomFx.paralyzeAtZero':'Paralisar ao esgotar a EH',
        'venomFx.move':'Movimento restante (%)','venomFx.initiative':'Iniciativa restante (%)',
        'venomFx.attack':'Ajuste de combate','venomFx.skill':'Ajuste de habilidades'});
    }
    if(['fiend','frost'].includes(rule.senseMode)){
      for(const k of ['resolution','instant','preparationTime','condition'])delete mindLabels[k];
      if(rule.iceLizard==='break')delete mindLabels.maxTargets;
      if(rule.shape==='ray')delete mindLabels.angle;
      Object.assign(mindLabels,{
        distance:'Comprimento (m)',angle:'Abertura do cone (graus)',width:'Largura da faixa (m)',
        column:'Coluna de ataque',fixedForce:'Coluna de ataque',damageElement:'Tipo de dano',powerInterval:'Recarga em segundos (0 desliga)',
        'beastFx.rm':'Testar RM','beastFx.force':'Força de ataque','beastFx.area':'Usar todos ao redor em vez dos alvos marcados',
        'beastFx.fear':'Aplicar medo','beastFx.loss':'Perda de EF se resistir','beastFx.shock':'Perda de EF ao quebrar o gelo',
        'beastFx.stun':'Atordoar','beastFx.movement':'Impedir movimento','beastFx.attacks':'Impedir ataques',
        'beastFx.skills':'Impedir técnicas','beastFx.magic':'Impedir magia','beastFx.special':'Usar efeito especial da Fera Escarlate',
        'beastFx.marked':'Aplicar efeito especial aos alvos marcados em vez de identificar a Fera',
        'beastFx.extra':'Especial · perda de EF se resistir','beastFx.drain':'Especial · zerar EH se resistir',
        'beastFx.lethal':'Especial · morte se o gelo não for quebrado','beastFx.delay':'Especial · tempo até a morte (segundos)'
      });
      for(const p of [25,50,75,100])mindLabels['fixedBreath.'+p]=sheetLabels['fixedBreath.'+p];
    }
    if(rule.senseMode==='wrath'){
      delete mindLabels.resolution;
      if(rule.divineWrath==='cancel')delete mindLabels.preparationTime;
      Object.assign(mindLabels,{
        'wrathFx.radius':'Raio da região em metros','wrathFx.morale':'Ajuste de Moral nos alvos indicados',
        'wrathFx.fear':'Aplicar medo','wrathFx.rm':'Testar RM inicial','wrathFx.combat':'Colunas de ataque',
        'wrathFx.skill':'Ajuste de habilidades','wrathFx.resistance':'Ajuste das resistências','wrathFx.persuasion':'Persuasão do evocador',
        'wrathFx.rf':'Testar RF para agir','wrathFx.perTurn':'Reutilizar a RF no mesmo turno',
        'wrathFx.movement':'Deslocamento restante (%)','wrathFx.rounds':'Rodadas com nova RM',
        'wrathFx.lethal':'Morte se falhar em nova RM','wrathFx.limb':'Sortear membro perdido ao resistir a todas',
        'wrathFx.prone':'Derrubar','wrathFx.immobile':'Impedir deslocamento','wrathFx.magic':'Impedir evocação',
        'wrathFx.training':'Impedir técnicas','wrathFx.weapon':'Impedir ataques com armas'
      });
    }
    if(rule.senseMode==='killFrenzy'){
      delete mindLabels.condition;
      Object.assign(mindLabels,{
        'killFrenzy.duration':'Rodadas após o primeiro bônus','killFrenzy.rounds':'Rodadas de cada bônus',
        'killFrenzy.once':'Uma ativação por alvo','killFrenzy.efHit':'Ativar ao atingir a EF',
        'killFrenzy.percent':'Percentual mínimo de dano na EH (0 desliga)',
        'killFrenzy.eh':'EH temporária','killFrenzy.ef':'Recuperação de EF','killFrenzy.columns':'Colunas de ataque',
        'killFrenzy.damage':'Dano adicional'});
    }
    if(rule.senseMode==='wildFrenzy')Object.assign(mindLabels,{
      'wildFrenzy.self':'Incluir evocador','wildFrenzy.companions':'Incluir aliados vinculados automaticamente',
      'wildFrenzy.manual':'Incluir alvos indicados pelo mestre','wildFrenzy.battle':'Ativar benefícios somente em combate',
      'wildFrenzy.bonus':'Colunas de ataque','wildFrenzy.damage':'Dano adicional','wildFrenzy.pain':'Imunidade à dor',
      'wildFrenzy.fear':'Imunidade ao medo','wildFrenzy.magic':'Dano mágico','wildFrenzy.negative':'Pontos de EF abaixo de zero para continuar lutando',
      'wildFrenzy.early':'Permitir encerrar pelo chat','wildFrenzy.fatigue':'Aplicar cansaço até o descanso',
      'wildFrenzy.grace':'Encerrar sem cansaço antes de atingir esta porcentagem da duração'});
    if(rule.senseMode==='chrono'){
      delete mindLabels.maxTargets;
      Object.assign(mindLabels,{
        'chrono.rounds':'Rodadas de voo','chrono.cooldown':'Rodadas de repouso após o voo','chrono.immune':'Imune a ataques comuns',
        'chrono.test':'Testar RM do alvo','chrono.force':'FA da possessão','chrono.swap':'Substituir a EH pela do evocador',
        'chrono.aging':'Anos de aparência por dia','chrono.loss':'EF perdida por período','chrono.byRace':'Ajustar intervalo conforme a raça da ficha',
        'chrono.every':'Intervalo padrão ou de humanos e pequeninos (dias, 0 desliga)','chrono.medium':'Anões e meio-elfos (dias)',
        'chrono.long':'Elfos (dias)','chrono.unknown':'Demais alvos (dias, 0 desliga)',
        'chrono.blockHealing':'Impedir Curas Físicas durante a recuperação','chrono.regen':'Nível de Regeneração para restaurar EF',
        'chrono.spiritual':'Nível de Curas Espirituais para expulsar','chrono.survival':'Limitar sobrevivência fora do corpo ao tempo de possessão',
        'chrono.amount':'EF por repouso','chrono.hours':'Horas entre repousos (0 desliga a espera)',
        'chrono.points':'EF perdida ao sol','chrono.freeSeconds':'Segundos entre perdas sem hospedeiro','chrono.hostSeconds':'Segundos entre perdas no hospedeiro'});
    }
    if(rule.senseMode==='soulless'){
      delete mindLabels.maxTargets;delete mindLabels.recordSubject;
      Object.assign(mindLabels,{'memories.skills':'Absorver habilidades','memories.combat':'Absorver proficiências',
        'memories.techniques':'Absorver técnicas','memories.spells':'Escolher magias ao aplicar','memories.growth':'Permitir evoluir memórias absorvidas',
        'reflection.spells':'Impedir evocação','reflection.training':'Impedir técnicas','reflection.attack':'Impedir ataques',
        'reflection.hold':'Impedir movimento'});
    }
    if(rule.senseMode==='ghost'){
      Object.assign(mindLabels,{
        powerLimit:'Limite de usos',powerUses:rule.illusion?'Usos compartilhados pelas ilusões':'Usos por período',
        powerLevel:rule.illusion?'Nível de Ilusões':'Nível de Possessão','possession.test':'Testar RM do hospedeiro',
        useFixedForce:'Usar FA fixa',fixedForce:'FA de Possessão',
        'illusion.range':'Alcance da imagem (m)','illusion.moving':'Permitir mover a imagem',
        solid:'Combinar com Pseudomatéria','illusion.matterLevel':'Nível de Pseudomatéria',
        'illusion.matter.ef':'EF da imagem','illusion.matter.eh':'EH da imagem',
        'illusion.matter.defense':'Defesa máxima','illusion.matter.attack':'Coluna de ataque','illusion.matter.damage':'Dano máximo',
        independent:'Combinar com Pseudoconsciência','illusion.mindLevel':'Nível de Pseudoconsciência',
        'illusion.mind.range':'Alcance das reações independentes (m)'});
    }
    if(rule.senseMode==='spectralAura'){
      delete mindLabels.preparationTime;
      Object.assign(mindLabels,{
        'auraSettings.physicalImmune':'Imune a ataques comuns','auraSettings.mindImmune':'Imune a magias de mente e sentidos',
        'auraSettings.glow':'Confundir na aura','auraSettings.radius':'Raio da aura (m)','auraSettings.roll':'Testar RM ao entrar',
        'auraSettings.force':'FA da aura','auraSettings.penalty':'Penalidade nos testes','auraSettings.linger':'Rodadas de confusão após sair',
        'auraSettings.resource':'Disparar ao zerar','auraSettings.flash':'Provocar clarão','auraSettings.burst':'Raio do clarão (m)',
        'auraSettings.viewer':'Atingir apenas quem olha para o clarão','auraSettings.burstSave':'Resistência ao clarão',
        'auraSettings.burstForce':'FA do clarão','auraSettings.blindRounds':'Rodadas de cegueira',
        'auraSettings.gas':'Criar gás na explosão','auraSettings.gasRadius':'Raio da nuvem (m)','auraSettings.gasRoll':'Testar RF contra o gás',
        'auraSettings.gasForce':'FA do gás','auraSettings.gasLoss':'EF perdida por rodada','auraSettings.gasLinger':'Rodadas de gás após sair'
      });
    }
    if(rule.senseMode==='specters'){
      Object.assign(mindLabels,{powerLevel:'Nível de Medo',useFixedForce:'Usar FA fixa',fixedForce:'FA de Medo',
        powerUses:'Usos por período',powerLimit:'Limite de usos',powerInterval:'Recarga em segundos (0 desliga)',
        physicalImmune:'Imunidade do espectro a ataques comuns',includeCaster:'Incluir o evocador na área',
        'spectralTerror.vulnerable':'FA contra alvo sem EH máxima','spectralTerror.heroic':'FA contra alvo com EH máxima',
        'summonSpecters.form':'Ficha a convocar (ID ou UUID, vazio usa Espectro Menor)',
        'summonSpecters.roll':'Sortear a quantidade','summonSpecters.count':'Quantidade fixa',
        'summonSpecters.dice':'Número de dados','summonSpecters.faces':'Faces por dado','summonSpecters.extra':'Quantidade adicional'});
    }
    if(rule.senseMode==='fatalGaze'){
      delete mindLabels.preparationTime;
      if(rule.creatureRelease)delete mindLabels.maxTargets;
      if(rule.onHit)Object.assign(mindLabels,{
        'onHit.enabled':'Aplicar efeitos do golpe da criatura','onHit.roll':'Testar RF no golpe',
        'onHit.stage':'Usar o estágio como FA da bicada','onHit.force':'FA contra RF',
        'onHit.stun':'Rodadas de atordoamento','onHit.grip':'Agarrar após o golpe',
        'onHit.drain':'EF perdida por rodada ao ser agarrado','onHit.once':'Usar espinhos uma vez por combate',
        'onHit.repeat':'Repetir a RF da bicada a cada quantas rodadas?','onHit.blind':'Cegar pela bicada',
        'onHit.hold':'Bicada impede movimento','onHit.spells':'Bicada impede evocar','onHit.attack':'Bicada impede atacar','onHit.training':'Bicada impede técnicas',
        'onHit.column':'Colunas contra o alvo agarrado','onHit.loss':'EF por dose de veneno',
        'onHit.hours':'Horas entre doses','onHit.ticks':'Máximo de doses','onHit.days':'Dias de veneno',
        'onHit.lethal':'Morte ao fim do veneno sem neutralização'});
      if(rule.creatureGaze)Object.assign(mindLabels,{
        'creatureGaze.once':'Uma tentativa por alvo no encontro','creatureGaze.roll':'Testar RM','creatureGaze.force':'FA do olhar',
        'creatureGaze.random':'Sortear os dias em catatonia','creatureGaze.die':'Faces do dado','creatureGaze.days':'Dias em catatonia',
        'creatureGaze.hold':'Impedir movimento','creatureGaze.spells':'Impedir evocação','creatureGaze.attack':'Impedir ataques',
        'creatureGaze.training':'Impedir técnicas','creatureGaze.rest':'Dias de recuperação (0 desliga)',
        'creatureGaze.penalty':'Penalidade física na recuperação','creatureGaze.slow':'Redução de velocidade na recuperação (%)'});
    }
    if(rule.senseMode==='chain')Object.assign(mindLabels,{blocksMovement:'Impedir deslocamento',blocksSkills:'Impedir todas as habilidades'});
    if(rule.senseMode==='persuade')Object.assign(mindLabels,{
      talkRange:'Alcance do diálogo (m, referência)','influenceSkill.name':'Habilidade beneficiada','influenceSkill.value':'Ajuste na habilidade'});
    if(rule.senseMode==='departure'){
      Object.assign(mindLabels,{'banishment.roll':'Testar RM','banishment.force':'FA da RM (0 usa a evocação)',
        'banishment.stage':'Estágio máximo de referência','banishment.budget':'Soma de estágios na busca automática',
        'banishment.release':'Desfazer controle ao afetar o alvo','banishment.destroyEnabled':'Retirar do mapa em vez de provocar fuga',
        'banishment.destroy':'Retirar até o estágio'});
      for(const [k,label] of Object.entries({weak:'Fracos',medium:'Médios',strong:'Fortes'})){
        mindLabels['banishment.quotas.'+k+'.total']=label+' na busca automática';
        mindLabels['banishment.quotas.'+k+'.automatic']=label+' sem RM';
      }
    }
    if(rule.senseMode==='deathGaze')Object.assign(mindLabels,{
      'predatorSight.roll':'Testar RM de quem encarar','predatorSight.force':'FA (0 usa a evocação)',
      'predatorSight.penalty':'Penalidade contra o evocador (colunas)','predatorSight.block':'Impedir técnicas contra o evocador',
      'predatorSight.reminder':'Consequência ao falhar'});
    if(rule.senseMode==='community'){
      Object.assign(mindLabels,{combatModifier:'Ajuste em combate',skillModifier:'Ajuste nas habilidades',morale:'Ajuste de Moral (lembrete)'});
      if(rule.targetMode==='targets')mindLabels.resolution='Resistência de entrada';
      else mindLabels.limitRange='Mostrar raio de referência';
    }
    if(rule.senseMode==='predator')Object.assign(mindLabels,{
      'predatorSight.roll':'Testar RM ao contemplar a face','predatorSight.force':'FA da RM (0 usa a evocação)',
      'predatorSight.initiative':'Lembrar perda de iniciativa','predatorSight.penalty':'Penalidade contra o evocador (colunas)',
      'predatorSight.block':'Impedir técnicas contra o evocador','predatorSight.rounds':'Rodadas de penalidade e bloqueio',
      'predatorSight.angle':'Campo visual em graus (0 mantém o do token)','predatorSight.once':'Uma observação por rodada',
      'predatorSight.basic':'Revelar velocidade, ataques e condições','predatorSight.vitals':'Revelar atributos e resistência',
      'predatorSight.powers':'Pedir à mesa os poderes e itens em uso','predatorSight.training':'Revelar técnicas e lembrar características'});
    if(rule.senseMode==='odor')Object.assign(mindLabels,{
      'odor.charisma':'Ajuste nas habilidades de Carisma','odor.surprise':'Surpresa parcial nos alvos em transe',
      'odor.mixedRange':'Usar outro alcance para animais identificados na ficha','odor.animalRange':'Alcance para animais (m)'});
    if(rule.senseMode==='intimidation'){
      delete mindLabels.amountMin;delete mindLabels.amountMax;
      Object.assign(mindLabels,{
        'intimidatingRoar.radius':'Raio do rugido (m)','intimidatingRoar.animal':'Som imitado',
        'intimidatingRoar.test':'Testar Moral','intimidatingRoar.choose':'Escolher dificuldade ao evocar',
        'intimidatingRoar.difficulty':'Dificuldade do Moral (1 a 6)','intimidatingRoar.avoid':'Evitar a região em vez de fugir',
        'intimidatingRoar.frightened':'Aplicar medo','intimidatingRoar.blockAttack':'Impedir ataques',
        'intimidatingRoar.blockMagic':'Impedir magias','intimidatingRoar.blockTraining':'Impedir técnicas'});
    }
    if(rule.senseMode==='posture')Object.assign(mindLabels,{
      'posture.morale':'Testar Moral','posture.useStage':'Usar o estágio do evocador como FA do Moral',
      'posture.force':'FA do Moral','posture.penalty':'Penalidade em colunas contra o evocador',
      'posture.block':'Impedir ataques diretos contra o evocador'});
    if(['vigorRoar','suppressRoar'].includes(rule.senseMode))Object.assign(mindLabels,{
      combatPenalty:'Penalidade nas colunas de combate',skillPenalty:'Penalidade nas habilidades',
      'roarSuppression.enabled':'Bloquear evocação','roarSuppression.all':'Incluir magias instantâneas',
      'roarSuppression.rounds':'Rodadas de bloqueio',includeCaster:'Conceder vigor ao evocador',
      'roarFrenzy.eh':'EH temporária para os beneficiados','roarFrenzy.retreat':'Estágio máximo para recuo (0 desliga)'});
    if(rule.senseMode==='haunting'){
      delete mindLabels.maxTargets;
      Object.assign(mindLabels,{
        'serviceRules.test':'Testar Resistência à Magia','serviceRules.force':'FA da Servidão',
        'serviceRules.bed':'Impedir movimento após recusa','serviceRules.bedSeconds':'Tempo até ficar acamado (segundos após a recusa)',
        'serviceRules.death':'Aplicar morte por recusa continuada','serviceRules.deathSeconds':'Tempo até a morte (segundos após a recusa)'});
    }
    if(!['plantBond','beastBond','training','favor','demonLink','haunting','intimidation','revenant','chimera','ghostDragon','goldDragon','waterFey','callCreature'].includes(rule.senseMode))delete mindLabels.recordSubject;
  }
  if(rule.artControl){
    mindLabels.variantLabel='Nome da modalidade';
    if(rule.freeActivation||rule.soundField)delete mindLabels.preparationTime;
    const labels=rule.soundField?{...artLabels,radius:'Raio da apresentação (m, 0 sem limite)',limit:'Máximo de ouvintes',
      delay:'Rodadas de apreciação antes da primeira RM',every:'Intervalo entre RMs (rodadas, 0 não repete)',
      breakAttack:'Encerrar para todos ao atacar um ouvinte fascinado',focus:'Exigir dedicação exclusiva do evocador',audible:'Depender de som e audição'}:rule.ominousArt?.radius!=null?{...artLabels,penalty:'Penalidade em colunas de quem resistiu'}:artLabels;
    for(const [key,label] of Object.entries(labels))mindLabels[(rule.soundField?'soundField.':'ominousArt.')+key]=label;
  }
  if(rule.serenityControl){
    Object.assign(mindLabels,{variantLabel:'Nome da modalidade',includeCaster:'Incluir o evocador',alliesOnly:'Apenas aliados',
      'serenity.hearing':'Proteger audição','serenity.vision':'Proteger visão','serenity.smell':'Proteger olfato',
      'serenity.touch':'Proteger tato','serenity.taste':'Proteger paladar','serenity.fear':'Proteger contra Covardia',
      'serenity.firstOnly':'Encerrar no primeiro ataque','serenity.white':'Transformar Branco em Amarelo',
      'serenity.steps':'Melhoria em graus (0 a 5)','serenity.cancelFailure':'Converter uma falha em Branco',
      'serenity.critical':'Converter um Azul escuro em crítico','serenity.focusEH':'Manter concentração em dano na EH',
      'serenity.focusLimit':'Preservar concentração até este dano na EF (%)','serenity.anyEF':'Preservar concentração com qualquer dano na EF, exceto crítico'});
    delete mindLabels.condition;
  }
  if(rule.illusionPrison){
    Object.assign(mindLabels,{limitRange:'Limitar alcance',resolution:'Resistência do alvo',resistanceBonus:'Ajuste de FA contra RM',
      useTimer:'Encerrar por tempo',blocksMovement:'Imobilizar o alvo',
      'illusionPrison.release':'Encerrar quando o alvo for atacado',
      'illusionPrison.carry':'Permitir ao mestre deslocar o alvo preso'});
  }
  if(rule.peaceZone){
    Object.assign(mindLabels,{variantLabel:'Nome da modalidade',
      'peaceArea.radius':rule.peaceArea.ritual?'Raio máximo no ritual (m)':'Raio (m, zero protege só o evocador)',
      'peaceArea.price':'Materiais por metro (MO, anotação)',
      'peaceArea.roll':'Testar RM de quem atacar','peaceArea.force':'FA da RM (0 usa a FA da magia)',
      'peaceArea.perRound':'Usar o resultado durante toda a rodada',
      'peaceArea.breakAttack':'Desfazer se alguém protegido atacar',
      'peaceArea.breakSpell':'Desfazer se alguém protegido evocar uma magia'});
  }
  if(rule.behaviorControl){
    Object.assign(mindLabels,{limitRange:'Limitar alcance',resolution:'Resistência do alvo',variantLabel:'Nome da modalidade',
      unlimitedTargets:'Sem limite de ouvintes','confidence.skill':'Habilidade da pessoa citada','confidence.degrees':'Graus de facilidade (+) ou dificuldade (−)',
      repeatRM:'Repetir a RM até resistir',repeatEveryRounds:'Intervalo entre testes (rodadas)',repeatOutsideCombat:'Repetir RM fora do combate',
      'influenceSkill.group':'Grupo de habilidades','influenceSkill.value':'Ajuste nas habilidades do grupo',
      blocksSkills:'Impedir habilidades',blocksTraining:'Impedir técnicas de combate'});
    if(rule.behaviorControl==='confidence')delete mindLabels.recordSubject;
  }
  if(rule.emotionControl){
    Object.assign(mindLabels,{'potion.effect.seconds':'Duração após beber (segundos)',
      'potion.effect.degrees':'Graus de facilidade em Influência (0 a 6)',
      'potion.price':'Ingredientes por nível (M.P.)'});
    delete mindLabels.note;
  }
  if(rule.emotionalAura){
    Object.assign(mindLabels,{'emotionalAura.price':'Materiais do ritual (MO, anotação)',
      'emotionalAura.force':'FA para contrariar o sentimento','emotionalAura.test':'Oferecer teste de RM na ficha do evocador'});
  }
  if(rule.torment){
    Object.assign(mindLabels,{limitRange:'Limitar alcance',resolution:'Resistência do alvo',
      'torment.skill':'Ajuste nas habilidades da vítima','torment.combat':'Ajuste nos ataques da vítima',
      'torment.opposed':'Bônus do evocador em habilidades contra a vítima','torment.attack':'Bônus do evocador ao atacar a vítima'});
  }
  if(rule.spiritRules){
    Object.assign(mindLabels,{includeCaster:'Incluir o evocador',variantLabel:'Nome da modalidade',
      spiritMagnitude:'Passos na direção escolhida',breakOnAttack:'Encerrar ao sofrer ataque do grupo do evocador'});
    if(rule.instant){delete mindLabels.unit;delete mindLabels.duration}
    else mindLabels.resolution='Resistência do alvo';
  }
  if(rule.mindContact){
    delete mindLabels.maxTargets;
    Object.assign(mindLabels,{variantLabel:'Nome da modalidade',limitRange:'Limitar alcance',resolution:'Resistência do alvo',
      useTimer:'Encerrar por tempo em vez de manter o elo',
      'memoryLink.loss':'Perda de EH do evocador neste nível',
      'memoryLink.test':'Testar RF do evocador ao ficar sem EH',
      'memoryLink.force':'FA da RF (0 usa a FA da magia)',
      'seduction.skill':'Habilidade do evocador','seduction.reduction':'Redução de dificuldade em graus',
      'seduction.impossible':'Dificuldade para tarefa impossível',
      'seduction.breakOnAttack':'Encerrar quando o alvo for atacado',
      'seduction.freeze':'Impedir deslocamento','seduction.spells':'Impedir evocação',
      'seduction.weapons':'Impedir ataques','seduction.training':'Impedir técnicas'});
    if(rule.seduction?.kind==='skill')delete mindLabels.resolution;
  }
  if(rule.socialControl){
    Object.assign(mindLabels,{resolution:'Resistência',limitRange:'Limitar alcance',uses:'Pessoas a quem transmitir o boato',
      rollSkill:'Habilidade afetada',socialModifier:'Ajuste na habilidade',useTimer:'Usar prazo para encerrar o efeito'});
  }
  if(rule.dustControl){
    Object.assign(mindLabels,{dustMode:'Como se usa',limitRange:'Limitar alcance até os alvos',includeCaster:'Incluir o evocador',powerAnchor:'Permitir uma árvore como outro centro',
      resolution:'Resistência',powerLevel:'Nível do poder',useFixedForce:'Usar FA fixa em vez da FA da ficha',fixedForce:'Força de ataque fixa',powerLimit:'Limite de usos',
      powerUses:'Usos por período',blocksMovement:'Impedir deslocamento',asleep:'Aplicar sono',
      wakeByDamage:'Despertar ao sofrer dano',dustParalysis:'Aplicar paralisia'});
  }
  if(rule.sleepControl){
    Object.assign(mindLabels,{
      amountMin:'Duração mínima (rodadas)',amountMax:'Máximo com concentração (rodadas)',
      limitRange:'Limitar alcance',unlimitedTargets:'Sem limite de ouvintes',
      asleep:'Aplicar sono',perceptionModifier:'Ajuste de percepção',wakeByDamage:'Acordar ao sofrer dano',
      'dream.renew':'Permitir novas ordens','dream.harmSave':'Nova RM para ordem perigosa',
      'dream.rollRM':'Consultar RM inicial',
      'hibernation.eh':'EH ao concluir o descanso','hibernation.ef':'EF ao concluir o descanso',
      'hibernation.stun':'Atordoamento se acordar antes (rodadas)'
    });
    if(rule.song){delete mindLabels.duration;delete mindLabels.unit}
  }
  if(rule.musicCommand)Object.assign(mindLabels,{includeCaster:'Incluir o evocador',limitRange:'Limitar alcance',weakestFirst:'Priorizar os menores estágios',limitStages:'Limitar soma de estágios',spiritSteps:'Passos em direção à agressividade',askResistance:'Consultar RM'});
  if(rule.mindOptions){
    Object.assign(mindLabels,{
      limitRange:'Limitar alcance', 'mindOptions.comaHours':'Coma do alvo após tentar RM (h)',
      'mindOptions.fatigueHours':'Exaustão do evocador após tentativa de RM (h)',
      'mindOptions.loss':'Perda permanente de INT do alvo no 1 natural',
      'mindOptions.backlash':'Perda de INT do evocador no 20 natural',
      'mindOptions.days':'Duração da perda do evocador (dias)',
      'mindOptions.interval':'Intervalo entre perguntas (rodadas)',
      'mindOptions.penalty':'Penalidade ao zerar a EH', 'mindOptions.dayEnd':'Encerrar a penalidade no fim do dia',
      'mindOptions.hours':'Duração se não encerrar no fim do dia (h)', 'mindOptions.rollRM':'Consultar RM dos ouvintes'
    });
    if(rule.mindInvasion)delete mindLabels.maxTargets;
  }
  if(rule.possession||rule.enmity)delete mindLabels.maxTargets;
  const peaceLabels={...labels,variantLabel:'Estado diplomático',minTargets:'Mínimo de signatários',amountMin:'Mínimo de páginas',amountMax:'Máximo de páginas',
    'pacification.endOnDeath':'Encerrar com a morte do alvo','pacification.limit':rule.pacification?.kind==='peace'?'Máximo de alvos por evocação':'Máximo de vínculos simultâneos',
    'pacification.penalty':'Ajuste de ataque ao resistir','pacification.blocksAttacks':'Impedir ataques com armas ao ceder',
    'pacification.automatic':'Aplicação automática por RM','pacification.autoFail':'RM máxima para aplicação automática'};
  if(rule.pacification?.kind!=='treaty')delete peaceLabels.maxTargets;
  const bindingLabels={...labels,recordLimit:'Prisioneiros ativos por evocador'};
  Object.assign(bindingLabels,{
    'objectSpec.weight':'Peso de referência do objeto (kg)',stoneWeight:'Peso de referência da criatura (kg)',
    blocksMovement:'Impedir deslocamento',
    scenePointRange:'Alcance da teia (m)','terrainZone.radius':'Raio da teia (m)','terrainZone.escapeRank':'Dificuldade de Escapar','terrainZone.failureLimit':'Falhas seguidas para imobilizar (0 desativa)',
    'terrainZone.penalty':'Penalidade de ataque e habilidades','terrainZone.slow':'Redução de movimento (m)',
    'terrainZone.capacity':'Máximo de prisioneiros (0 = só penalidades)',
    'gleipnir.bind':'Prender um alvo marcado','gleipnir.skillAdjustment':'Ajuste ao bônus das habilidades do rito',
    'mysticRoots.count':'Quantidade de raízes','mysticRoots.ef':'EF de cada raiz',
    'mysticPrison.holdMovement':'Impedir deslocamento',blocksSpells:'Impedir evocação',
    blocksTraining:'Impedir técnicas',blocksWeaponAttacks:'Impedir ataques com armas',
    dailyResistance:'Conceder imunidade por um dia ao resistir'
  });
  Object.assign(bindingLabels,{'prisonShell.ef':'EF da prisão','prisonShell.defense':'Defesa da prisão','prisonShell.weight':'Peso adicional (kg)','prisonShell.stunRounds':'Atordoamento após falha na RF (rodadas)','prisonShell.fatigueHours':'Cansaço após a soltura (horas)','demonicPrison.gold':'Custo do ritual (MO)','demonicPrison.rageRounds':'Fúria após a soltura (rodadas)'});
  if(rule.terrainZone?.kind!=='web')delete bindingLabels['terrainZone.radius'];
  if(rule.objectSpec?.weight!==undefined&&rule.shape==='self'){delete bindingLabels.maxTargets;delete bindingLabels.range}
  if(rule.prisonShell||rule.demonicPrison)delete bindingLabels.maxTargets;
  const pairs=Object.entries(rule.mindControl?mindLabels:rule.bindingControl?bindingLabels:rule.peaceControl?peaceLabels:rule.commandControl?commandLabels:rule.fearControl?fearLabels:rule.sheetAdjustments?{...labels,...sheetLabels}:labels).filter(([key])=>read(rule,key)!=null);
  for(const [i,b] of (rule.bonuses??[]).entries())pairs.push(['bonus-'+i,'Bônus · '+({COMBAT:'colunas de ataque',EH:'EH temporária',EF:'EF temporária'}[b.attribute]??b.attribute)]);
  return pairs;
}
const value=(rule,key)=>key.startsWith('bonus-')?rule.bonuses[Number(key.slice(6))].value:read(rule,key);
function template(item,base){
  const data=structuredClone(item.getFlag(MODULE_ID,'curseTemplate')??base);
  if(!data?.levels)return null;
  data.sheetAdjustments=sheetSpells.includes(nameOf(item))||Object.values(data.levels).some(t=>t.potion?.effect?.kind==='sleep'||Object.values(t.variants??{}).some(v=>v.creatureRoster||v.necroTerror||v.powerKey==='phoenix-death-aura'));
  data.fearControl=Boolean(data.fearControl||fearSpells.includes(nameOf(item)));
  data.commandControl=Boolean(data.commandControl||commandSpells.includes(nameOf(item)));
  data.mindControl=Boolean(data.mindControl||mindSpells.includes(nameOf(item)));
  if(data.mindControl)for(const [level,tier] of Object.entries(data.levels)){
    const sense=data.senseMode??senseModes[nameOf(item)];
    if(sense)prepareSenseMode(data,tier,Number(level),sense,nameOf(item),item);
    if(nameOf(item)==='pocao das emocoes'||data.emotionControl){
      data.emotionControl=data.curseTiming=true;
      tier.preparationTime??=3600;
      delete tier.confirm;delete tier.recordSubject;delete tier.recordChars;delete tier.potion.recordLabel;
      const effect=tier.potion.effect;
      effect.degrees??=1;
      effect.note=effect.note.replace(/ Testes de Influência contra a vítima ganham um grau\.$/i,'');
    }
    if(artSpells.includes(nameOf(item))||data.artControl){
      data.artControl=data.curseTiming=true;
      prepareArt(tier,Number(level));
    }
    if(nameOf(item)==='serenidade'||data.serenityControl){
      data.serenityControl=data.curseTiming=true;
      delete data.confirm;
      const {ward,attack}=tier.variants,n=Number(level);
      for(const mode of [ward,attack]){
        mode.preparationTime??=30;
        delete mode.note;
        mode.serenity.edited=true;
      }
      ward.alliesOnly??=ward.targetFilter==='allies';
      for(const sense of ['hearing','vision','smell','touch','taste'])ward.serenity[sense]??=ward.serenity.senses.includes(sense);
      attack.duration??=10;attack.unit??='rounds';
      Object.assign(attack.serenity,{firstOnly:n===1,white:n<=2,steps:n>=6?1:0,cancelFailure:n>=8,critical:n>=10,
        focusEH:[4,8,10].includes(n),focusLimit:n===8?50:0,anyEF:n===10});
    }
    if(nameOf(item)==='prisao imaginaria'||data.prisonControl){
      data.curseTiming=data.prisonControl=true;
      delete data.confirm;
      data.note='A mesa decide quando a concentração acaba. Para interromper o efeito, encerre-o na ficha.';
      tier.preparationTime??=0;
      tier.limitRange??=true;
      tier.illusionPrison??={release:true,carry:true};
      tier.blocksMovement??=true;
      tier.blocksTraining??=false;tier.blocksSpells??=false;tier.blocksWeaponAttacks??=false;
      tier.useTimer??=false;tier.duration??=5;tier.unit??='rounds';
      tier.condition='Enquanto o evocador mantiver a concentração';
      tier.note='O alvo vivencia a prisão criada pela imaginação.';
    }
    if(nameOf(item)==='area de paz'||data.peaceZone){
      data.peaceZone=data.curseTiming=true;
      delete data.note;delete tier.confirm;
      tier.note='A mesa interpreta as ações realizadas na área.';
      for(const mode of Object.values(tier.variants??{'':tier})){
        const area=mode.peaceArea;
        mode.preparationTime??=area.ritual?Number(level)*3600:0;
        Object.assign(area,{edited:true,roll:true,perRound:true,force:0,breakAttack:true,breakSpell:true});
        if(area.ritual)area.price??=5;
      }
    }
    const behavior=data.behaviorControl??behaviorSpells[nameOf(item)];
    if(behavior){
      data.behaviorControl=behavior;
      data.curseTiming=true;
      delete data.confirm;
      tier.limitRange??=behavior!=='frenzy';
      tier.range??=data.range??1;
      tier.preparationTime??=behavior==='confidence'?150:behavior==='intrusion'?75:0;
      if(behavior==='confidence'){
        data.recordSubject='Pessoa citada (nome exato ou UUID da ficha)';
        data.recordOptional=true;
        tier.maxTargets??=1;
        for(const [key,mode] of Object.entries(tier.variants)){
          const steps=Number(level)<=2?1:Number(level)<=6?2:3;
          mode.confidence??={skill:'Persuasão',degrees:key==='exalt'?steps:-steps};
          mode.extraNote='Marque os ouvintes. Sem uma ficha identificada, a mesa aplica o ajuste.';
        }
      }else if(behavior==='intrusion'){
        for(const [key,mode] of Object.entries(tier.variants)){
          mode.repeatRM??=key==='intrusion';
          mode.repeatOutsideCombat??=true;
          mode.repeatEveryRounds??=1;
          mode.extraNote=key==='intrusion'?'A mesa decide as consequências da invasão.':'O alvo permite a entrada.';
        }
      }else if(behavior==='frenzy'){
        tier.touchFromEdge=true;
        tier.blocksTraining??=false;
        tier.blocksSkills??=tier.blocksTraining;
        tier.blocksSpells??=false;
        tier.influenceSkill??={group:'Influência',value:0};
        if(tier.influenceSkill.group==='influencia')tier.influenceSkill.group='Influência';
        tier.note=Number(level)<5?'Mania.':Number(level)<9?'Tique.':'Frenesi.';
      }
    }
    if(nameOf(item)==='aura emocional'||data.auraControl){
      data.auraControl=data.curseTiming=true;
      delete data.confirm;delete data.note;
      tier.note='A mesa decide quando alguém tenta contrariar a aura e quando sai da área.';
      tier.recordOptional=true;
      tier.preparationTime??=Number(level)*3600;
      tier.distance??=({1:1,3:5,5:10,7:15,9:20})[level];
      tier.emotionalAura??={price:({1:1,3:5,5:10,7:20,9:40})[level],force:Number(level),test:true};
    }
    if(nameOf(item)==='atormentar'||data.tormentControl){
      data.tormentControl=data.curseTiming=true;
      delete data.confirm;delete data.note;
      data.requireTargets=true;
      const rank=Math.ceil(Number(level)/2);
      tier.torment??={skill:-2*rank,combat:-2*rank,opposed:rank,attack:rank};
      tier.limitRange??=true;
      tier.preparationTime??=15;
      tier.note='A mesa julga a presença do evocador. Encerre o efeito na ficha quando deixar de valer.';
    }
    if(data.spiritRules){
      data.curseTiming=true;
      tier.preparationTime??=0;
      tier.includeCaster??=false;
      delete tier.confirm;
      if(tier.instant)tier.note='Revela os estados de espírito na área, sem alterá-los.';
      for(const mode of Object.values(tier.variants??{})){
        mode.spiritMagnitude??=Math.abs(mode.spiritShift);
        if(mode.spiritShift<0)mode.breakOnAttack??=true;
        mode.extraNote=mode.spiritShift<0?'Acalmar. A mesa interpreta a índole de cada alvo.':'Incitar. A mesa interpreta a índole de cada alvo.';
      }
    }
    if(contactSpells.includes(nameOf(item))||data.mindContact){
      data.mindContact=data.curseTiming=true;
      delete data.confirm;
      delete tier.confirm;
      tier.preparationTime??=0;
      tier.limitRange??=true;
      if(tier.variants?.paralysis?.seduction){
        for(const mode of Object.values(tier.variants)){
          const action=mode.seduction;
          action.editable=true;
          delete mode.recordSubject;
          delete action.compatibility;
          mode.range??=data.range??10;
          if(action.kind==='skill'){
            action.impossible??=action.reduction===5?5:7;
            mode.extraNote='Escolha a dificuldade antes da redução. A mesa interpreta o resultado.';
          }else{
            mode.resolution??='rm';
            if(action.kind==='paralysis'){
              Object.assign(action,{breakOnAttack:true,freeze:true,spells:true,weapons:true,training:true});
              mode.extraNote='O alvo fica paralisado durante o prazo escolhido.';
            }else mode.extraNote='A mesa decide a reação do alvo à influência.';
          }
        }
      }else{
        delete data.note;
        tier.range??=1;
        tier.touchFromEdge=true;
        tier.useTimer??=false;
        tier.duration??=1;
        tier.unit??='minutes';
        tier.variants??={
          normal:{variantLabel:'Lembrança comum',memoryLink:{}},
          painful:{variantLabel:'Lembrança dolorosa',memoryLink:{loss:5*Number(level),test:true,force:0}}
        };
      }
    }
    if(socialSpells.includes(nameOf(item))||data.socialControl){
      data.socialControl=true;
      data.curseTiming=true;
      tier.limitRange??=data.range!=null;
      tier.range??=data.range??1;
      const rumor=!!tier.uses;
      tier.preparationTime??=rumor?300:data.condition?0:30;
      if(data.condition){
        tier.useTimer??=false;
        tier.duration??=5;
        tier.unit??='minutes';
      }else{
        tier.rollSkill??='Persuasão';
        tier.socialModifier??=({1:-2,3:-2,5:-4,7:-6,8:-8,9:-10})[level]??0;
      }
    }
    if(dustPowers.includes(nameOf(item))||data.dustControl){
      data.dustControl=true;
      tier.dustMode??='area';
      tier.limitRange??=true;
      tier.maxTargets??=1;
      tier.range??=data.distance??5;
      tier.powerUses??=data.powerUses??1;
      tier.useFixedForce??=data.fixedForce!=null;
      tier.fixedForce??=data.fixedForce??data.powerLevel??1;
      tier.includeCaster??=data.includeCaster??false;
      tier.blocksMovement??=data.blocksMovement??data.conditionStatus==='paralysis';
      tier.blocksTraining??=data.blocksTraining??data.conditionStatus==='paralysis';
      tier.blocksWeaponAttacks??=data.blocksWeaponAttacks??false;
      tier.blocksSpells??=data.blocksSpells??false;
      if(data.asleep)tier.wakeByDamage??=false;
      if(data.conditionStatus==='paralysis')tier.dustParalysis??=true;
    }
    if(sleepSpells.includes(nameOf(item))||data.sleepControl){
      data.sleepControl=true;
      data.curseTiming=true;
      if(data.range!=null)tier.limitRange??=true;
      tier.preparationTime??=data.song?15:tier.dream?0:45;
      if(tier.dream){
        tier.dream.renew??=Number(level)>1;
        tier.dream.harmSave??=Number(level)<9;
        tier.dream.rollRM??=true;
        tier.dream.tableSleep=true;
      }else if(!data.song){
        const gain=(Number(level)+1)/2;
        tier.hibernation??={eh:gain*5,ef:gain,stun:2};
      }
    }
    if(musicAndCommand.includes(nameOf(item))||data.musicCommand){
      data.musicCommand=true;
      data.curseTiming=true;
      tier.askResistance??=true;
      if(data.range!=null)tier.limitRange??=true;
      if(tier.stageBudget!=null)tier.limitStages??=false;
      if(data.targetMode==='source-area'){
        tier.spiritSteps??=({1:3,3:4,5:5,7:6,10:7})[level];
        tier.note='A mesa interpreta a mudança de atitude, culpa e remorso.';
      }
      tier.preparationTime??=data.targetMode==='source-area'?30:data.weakestFirst?15:0;
      tier.confirm??='';
    }
    if(data.mindInvasion||data.realStory){
      data.curseTiming=true;
      tier.limitRange??=true;
      tier.preparationTime??=data.mindInvasion?15:0;
      tier.mindOptions??=data.mindInvasion
        ?{comaHours:24,fatigueHours:2,loss:1,backlash:1,days:30,interval:1}
        :{penalty:4,dayEnd:true,hours:24,rollRM:true};
      tier.confirm??='';
    }
    if(tier.sensoryLimit)tier.sensory??={distance:4,nausea:4,pain:25,hearing:4,perception:2};
    if(data.memoryEffect){tier.memoryStun??=0;tier.blocksSpells??=false;tier.blocksNonphysicalSkills??=false;}
    if(!tier.possession)continue;
    tier.possession.allowMagic??=tier.possession.mode!=='none';
    tier.possession.price??=Number(level)*5;
    if(tier.recordSubject?.startsWith('Escreva mesm'))delete tier.recordSubject;
  }
  data.peaceControl=Boolean(data.peaceControl||peaceSpells.includes(nameOf(item)));
  data.bindingControl=Boolean(data.bindingControl||bindingSpells.includes(nameOf(item)));
  if(nameOf(item)==='petrificacao'){
    data.confirm='';
    for(const [n,tier] of Object.entries(data.levels)){
      if(tier.variants)continue;
      const weight=({1:20,3:70,5:100,7:150,9:1000,10:2000})[n];
      if(weight===undefined)continue;
      const creature=!tier.manualOnly;
      tier.manualOnly=false;tier.allowManualObject=false;tier.note='';
      const object={recordSubject:'Nome do objeto',objectSpec:{weight},maxTargets:1};
      tier.variants={
        objeto:{...object,variantLabel:'Objeto sem aura',shape:'self',targetMode:'self',requireTargets:false,resolution:'none'},
        aura:{...object,variantLabel:'Objeto com aura · marcar o token do objeto',shape:'targets',targetMode:'targets',requireTargets:true,resolution:'rm',blocksMovement:true},
        ...(creature?{criatura:{variantLabel:'Criatura',stoneWeight:weight,blocksMovement:true,blocksWeaponAttacks:true,blocksTraining:true,blocksSpells:true,conditionStatus:'petrified'}}:{})
      };
    }
  }
  if(data.fearControl&&data.terror)data.terrorLoss??={minimum:60,percent:50,defeat:true};
  if(!data.mindControl&&!data.sheetAdjustments&&!data.fearControl&&!data.commandControl&&!data.peaceControl&&!data.bindingControl)data.curseTiming=true;
  for(const [n,tier] of Object.entries(data.levels))for(const mode of Object.values(tier.variants??{'':tier})){
    if(data.sheetAdjustments&&mode.powerKey==='phoenix-death-aura'&&mode.afterHit?.kind==='decay'){
      mode.livingOnly=false;
      mode.confirm='Marque as criaturas que a mesa decidiu atingir e aponte o centro do domo.';
    }
    if(nameOf(item)==='correntes de gleipnir')mode.gleipnir??={bind:false,...(Number(n)>=3?{skillAdjustment:0}:{})};
    if(nameOf(item)==='teia viscosa'){
      mode.terrainZone??={kind:'web',radius:({1:2,3:3,5:4,7:5,10:8})[n],slow:3,escapeRank:4,failureLimit:3,checks:[]};
      mode.recordOptional=true;
    }
    if(mode.mysticPrison)mode.mysticPrison.holdMovement??=true;
    if(data.bindingControl&&mode.prisonShell){
      mode.prisonShell.stunRounds??=3;
      mode.prisonShell.fatigueHours??=2;
    }
    if(data.bindingControl&&mode.demonicPrison){
      mode.demonicPrison.tableTarget=true;
      mode.demonicPrison.gold??=1;
      mode.demonicPrison.rageRounds??=20;
    }
    if(data.peaceControl&&mode.pacification?.kind==='diplomacy')mode.pacification.endOnDeath??=true;
    if(data.peaceControl&&mode.pacification?.kind==='peace'){
      mode.pacification.blocksAttacks??=Number(n)>1;
      mode.pacification.automatic??=mode.pacification.autoFail!=null;
      mode.pacification.autoFail??=0;
      mode.maxTargets=mode.pacification.limit;
    }
    if(data.commandControl&&tier.variants)mode.repeatRM??=false;
    if(data.curseTiming&&!mode.tattooTradition)mode.preparationTime??=preparationSeconds(item,Number(n),{...data,...tier,...mode});
    if(mode.potion?.effect?.drowsySeconds){
      mode.potion.effect.secondSave??=false;
      mode.potion.effect.suppressible??=false;
    }
    if(mode.bloodCurse)mode.bloodCurse.sacrifice??=1;
    const tattoo=mode.tattooTradition;
    if(tattoo){
      const permanent=tattoo.mode==='permanent'||tattoo.mode==='retouch'&&Number(n)!==9;
      const factor=(permanent?10:1)*(tattoo.mode==='retouch'?0.5:1);
      tattoo.seconds??=Number(n)*3600*factor;tattoo.price??=factor;
      tattoo.lifetime??=(Number(n)===9?30:permanent?361:7)*86400;
      if([1,5,7].includes(Number(n)))tattoo.bonus??=({1:2,3:1,5:3,7:1})[n];
    }
  }
  return data;
}
export function curseRule(item,base){
  if(['pseudomateria','imagem','ilusoes','pseudoconsciencia','ilusao completa'].includes(nameOf(item)))
    base=applyDamageEdits(base,item.getFlag(MODULE_ID,'damageCatalogueEdits'));
  const rule=template(item,base);if(!rule)return base;
  for(const row of item.getFlag(MODULE_ID,'curseEdits')??[]){
    const tier=rule.levels[row.level],mode=row.variant?tier?.variants?.[row.variant]:tier;
    if(!mode)continue;
    const merged={...rule,...tier,...mode};
    // Um ID personalizado salvo antes da escolha por divindade continua fixo.
    const prior=row.values.summonFx;
    if(mode.summonFx?.envoy!=null&&prior?.envoy==null&&prior?.forms!=null&&prior.forms.trim()!==mode.summonFx.forms)
      mode.summonFx.envoy='fixed';
    for(const [k] of fields(merged)){
      const v=row.values[k]??read(row.values,k);
      if(typeof v!==typeof value(merged,k))continue;
      if(k.startsWith('bonus-')){
        mode.bonuses??=structuredClone(merged.bonuses);mode.bonuses[Number(k.slice(6))].value=v;
      }else{
        const parent=k.split('.')[0];
        if(k.includes('.')&&mode[parent]==null)mode[parent]=structuredClone(merged[parent]);
        write(mode,k,v);
      }
    }
    if(mode.pacification?.kind==='peace')mode.maxTargets=mode.pacification.limit;
    if(mode.potion)mode.amountMin=mode.amountMax=mode.potion.quantity;
    if(mode.fixedBreath)mode.damage=mode.fixedBreath[100];
    if(mode.creatureRoster?.level&&mode.powerLevel)mode.creatureRoster.level=mode.powerLevel;
  }
  for(const tier of Object.values(rule.levels)){
    if(rule.emotionControl)tier.note=tier.potion.effect.note;
    if(tier.terrainZone?.kind==='shadow'){tier.terrainZone.radius=tier.distance;tier.scenePointRange=tier.range??rule.range}
    if(tier.gleipnir?.bind)Object.assign(tier,{targetMode:'targets',shape:'targets',maxTargets:1,blocksMovement:true});
  }
  if(rule.peaceControl)for(const tier of Object.values(rule.levels))for(const mode of Object.values(tier.variants??{})){
    if(mode.pacification?.kind==='diplomacy')mode.pacification.attitude=mode.variantLabel;
  }
  return rule;
}
function bindContactFields(root){
  for(const row of root.querySelectorAll('[data-curse-row]')){
    const field=k=>row.querySelector('[data-curse-field="'+k+'"]');
    const show=(k,visible)=>{const label=field(k)?.closest('label');if(label)label.hidden=!visible};
    const refresh=()=>{
      show('range',field('limitRange')?.checked);
      if(field('summonFx.envoy'))show('summonFx.forms',field('summonFx.envoy').value==='fixed');
      if(field('sightFx.inheritRange')){
        const own=!field('sightFx.inheritRange').checked;
        show('limitRange',own);show('range',own&&field('limitRange')?.checked);
        for(const k of ['duration','unit'])show(k,!field('sightFx.inheritTime')?.checked);
        show('sightFx.sumLimit',field('sightFx.checkSum')?.checked);
      }
      const checked=k=>field('sightFx.'+k)?.checked;
      if(field('sightFx.telepathy')){
        for(const k of ['speechRange','contactRM'])show('sightFx.'+k,checked('telepathy'));
        for(const k of ['eloquenceLevel','eloquenceBonus','eloquenceSkills'])show('sightFx.'+k,checked('eloquence'));
      }
      show('sightFx.fogAll',checked('fogDetect'));
      show('sightFx.fogReach',checked('fogDetect')&&!checked('fogAll'));
      show('sightFx.senseColumn',checked('senseZero'));
      show('sightFx.sensitivityZero',checked('sensitivity'));
      show('sightFx.sensitivityColumn',checked('sensitivity')&&checked('sensitivityZero'));
      for(const k of ['minorTask','minorColumn'])show('sightFx.'+k,checked('minorSkills'));
      show('sightFx.autonomy',field('sightFx.limitMind')?.checked);
      show('sightFx.focusMove',field('sightFx.moveFigure')?.checked);
      show('sightFx.fadeFar',field('limitRange')?.checked);
      show('sightFx.volumeImage',field('sightFx.imageSight')?.checked);
      show('sightFx.soundPower',field('sightFx.imageSound')?.checked);
      for(const k of ['intensity','smellRadius'])show('sightFx.'+k,field('sightFx.imageSmell')?.checked||field('sightFx.imageTaste')?.checked);
      for(const [toggle,key] of [['lessonBonus','bonusFirst'],['lessonExtra','bonusExtra'],['lessonRank','trainedRank'],['lessonStep','colorSteps']])
        show('sightFx.'+key,!!field('sightFx.'+toggle)?.checked);
      show('sightFx.pace',!field('endOnMovement')?.checked);
      show('sightFx.relativePace',!field('endOnMovement')?.checked);
      show('sightFx.newRM',!!field('sightFx.allowNew')?.checked);
      show('sightFx.splitMin',Number(field('sightFx.viewMin')?.value)>0);
      for(const k of ['meditate','projectFA'])show('sightFx.'+k,Number(field('sightFx.projectMin')?.value)>0);
      show('sightFx.languages',!field('sightFx.allLanguages')?.checked);
      show('sightFx.scope',!field('sightFx.vision')?.checked);
      show('sightFx.meters',!field('sightFx.vision')?.checked);
      show('sightFx.difficulty',!field('sightFx.any')?.checked);
      show('sightFx.cap',!field('sightFx.allLevels')?.checked);
      show('sightFx.properties',!field('sightFx.allPowers')?.checked);
      show('sightFx.kg',field('sightFx.touch')?.checked);
      show('skipRMUnstaged',field('rollMagic')?.checked);
      show('sightFx.uses',!field('sightFx.unlimited')?.checked);
      show('sightFx.full',field('sightFx.magic')?.checked);
      for(const [toggle,keys] of [['mission.test',['mission.force','mission.hours']],['rage.knock',['rage.other','rage.blunt']],
        ['furor.relief',['furor.perFA']],['furor.defense',['furor.perTotal']]]){
        if(field(toggle))for(const k of keys)show(k,field(toggle).checked);
      }
      if(field('assimilated.any')){
        const free=field('assimilated.any').valueAsNumber>0;
        show('assimilated.weapon',free);show('assimilated.untrained',free);
        show('assimilated.rank',free||['profissional','conhecimento','tecnica'].some(k=>field('assimilated.'+k).valueAsNumber>0));
      }
      if(field('weatherField.capacity')){
        show('weatherField.rank',field('weatherField.concentration').checked);
        for(const k of ['roll','hold','passive','blockMagic','blockAttack','blockTraining'])
          show('weatherField.'+k,field('weatherField.capacity').valueAsNumber>0);
      }
      if(field('assembly.limited')){
        show('assembly.limit',field('assembly.limited').checked);show('assembly.prioritize',field('assembly.limited').checked);
        show('duration',!field('instant').checked);show('unit',!field('instant').checked);
      }
      if(field('rope.constrain'))show('sharedResistance',field('rollMagic')?.checked);
      if(field('jewel.inventory'))show('jewel.capacity',field('jewel.inventory').checked);
      if(field('jewel.limited'))show('recordLimit',field('jewel.limited').checked);
      if(field('summonFx.leashed'))show('summonFx.leash',field('summonFx.leashed').checked);
      if(field('banishment.roll')){
        show('banishment.force',field('banishment.roll').checked);
        show('banishment.destroy',field('banishment.destroyEnabled')?.checked);
        for(const k of ['weak','medium','strong'])show('banishment.quotas.'+k+'.automatic',field('banishment.roll').checked);
      }
      if(field('predatorSight.roll'))show('predatorSight.force',field('predatorSight.roll').checked);
      if(field('odor.mixedRange')){
        show('odor.mixedRange',field('limitRange').checked);
        show('odor.animalRange',field('limitRange').checked&&field('odor.mixedRange').checked);
      }
      if(field('intimidatingRoar.test')){
        show('intimidatingRoar.choose',field('intimidatingRoar.test').checked);
        show('intimidatingRoar.difficulty',field('intimidatingRoar.test').checked&&!field('intimidatingRoar.choose').checked);
      }
      if(field('posture.morale')){
        show('posture.useStage',field('posture.morale').checked);
        show('posture.force',field('posture.morale').checked&&!field('posture.useStage').checked);
      }
      if(field('roarSuppression.enabled'))for(const k of ['rounds','all'])show('roarSuppression.'+k,field('roarSuppression.enabled').checked);
      if(field('serviceRules.test')){
        for(const [toggle,value] of [['test','force'],['bed','bedSeconds'],['death','deathSeconds']])
          show('serviceRules.'+value,field('serviceRules.'+toggle).checked);
      }
      if(field('demonSettings.limited'))show('demonSettings.limit',field('demonSettings.limited').checked);
      if(field('demonSettings.pair'))show('demonSettings.pair',field('rollMagic').checked);
      if(field('fusion.control'))show('fusion.difference',field('fusion.control').value==='stage');
      if(field('fusion.roll'))show('fusion.force',field('fusion.roll').checked);
      if(field('tetherEnabled'))show('tetherRange',field('tetherEnabled').checked);
      if(field('rollMagic')&&field('repeatRM')){
        show('repeatRM',field('rollMagic').checked);
        show('repeatEveryRounds',field('rollMagic').checked&&field('repeatRM').checked);
      }
      if(field('summonFx.leashed'))show('summonFx.leash',field('summonFx.leashed').checked);
      if(field('puppetRite.limited'))show('puppetRite.range',field('puppetRite.limited').checked);
      if(field('puppetRite.checkSkill'))for(const key of ['skill','easy','hard'])show('puppetRite.'+key,field('puppetRite.checkSkill').checked);
      if(field('gardenFx.gold'))for(const k of ['step','charge'])show('gardenFx.'+k,Number(field('gardenFx.gold').value)>0);
      if(field('arcaneClone.limited'))show('arcaneClone.range',field('arcaneClone.limited').checked);
      if(field('arcaneClone.limitPlacement'))show('arcaneClone.placement',field('arcaneClone.limitPlacement').checked);
      if(field('arcaneClone.mental'))for(const key of ['backlash','shock'])show('arcaneClone.'+key,field('arcaneClone.mental').checked);
      if(field('arcaneClone.shared'))show('arcaneClone.shared',field('arcaneClone.magic').checked);
      if(field('chronogenesis.single'))show('chronogenesis.replace',field('chronogenesis.single').checked);
      if(field('dreamFriend.timed')){
        for(const k of ['duration','unit'])show(k,field('dreamFriend.timed').checked);
        show('dreamFriend.distance',field('dreamFriend.limited').checked);
        show('dreamFriend.leash',field('dreamFriend.leashed').checked);
        if(field('dreamFriend.aura'))show('dreamFriend.maximum',!field('dreamFriend.aura').checked);
      }
      if(field('guideFx.limited'))show('guideFx.distance',field('guideFx.limited').checked);
      if(field('familiar.leashed'))show('familiar.leash',field('familiar.leashed').checked);
      if(field('imprintFx.permanent')){
        for(const k of ['duration','unit'])show(k,!field('imprintFx.permanent').checked);
        show('imprintFx.cooldown',!field('imprintFx.byLevel').checked);
        show('recordSubject',!field('imprintFx.spell').value.trim());
      }
      if(field('ultimateTree.area')){
        show('ultimateTree.radius',field('ultimateTree.area').checked);
        for(const k of ['minimum','divisor'])show('ultimateTree.'+k,field('ultimateTree.limit').checked);
      }
      if(field('armorFx.useModel')){
        const gen=!field('armorFx.useModel').checked;
        show('armorFx.model',!gen);
        for(const k of ['ef','eh','rm','defense','defenseValue','column','first','second','third'])show('armorFx.'+k,gen);
        ['first','second','third'].forEach((k,i)=>show('armorFx.name'+(i+1),gen&&field('armorFx.'+k).valueAsNumber>0));
      }
      if(field('riteFx.manual')){
        show('riteFx.models',!field('riteFx.manual').checked);
        show('riteFx.control',field('riteFx.limited').checked);
      }
      if(field('watchFx.sleep')){
        for(const k of ['wake','regen'])show('watchFx.'+k,field('watchFx.sleep').checked);
      }
      if(field('undoFx.roll')){
        const roll=field('undoFx.roll').checked;
        for(const k of ['rounds','force','disobey'])show('undoFx.'+k,roll);
        for(const k of ['movement','attacks','skills','magic'])show('undoFx.'+k,roll&&field('undoFx.rounds').valueAsNumber>0);
      }
      if(field('waterCreature.useModel')){
        const w='waterCreature.',generated=!field(w+'useModel').checked;
        show(w+'follow',field('limitRange').checked);
        show(w+'model',!generated);
        for(const k of ['height','weight','ef','vb','category','defense','reach','piercing','attack'])show(w+k,generated);
        const fight=generated&&field(w+'attack').checked;
        for(const k of ['byForce','d100','d75','d50','d25'])show(w+k,fight);
        show(w+'column',fight&&!field(w+'byForce').checked);
      }
      if(field('summonedBeast.useModel')){
        const b='summonedBeast.',generated=!field(b+'useModel').checked;
        show(b+'leash',field(b+'limited').checked);
        show(b+'model',!generated);
        for(const k of ['height','weight','ef','eh','vb','defense','defenseValue','hasRM','flight','light','attack'])show(b+k,generated);
        show(b+'rm',generated&&field(b+'hasRM').checked);
        for(const k of ['l','m','p','damage'])show(b+k,generated&&field(b+'attack').checked);
      }
      if(field('ganisFixed')){
        show('animalGroup.count',!field('ganisFixed').checked);
        show('summonFx.forms',field('ganisFixed').checked);
      }
      if(field('dragonFx.roll'))show('dragonFx.force',field('dragonFx.roll').checked);
      if(field('dragonFx.spawn'))show('dragonFx.form',field('dragonFx.spawn').checked);
      if(field('telekinesis.limit'))show('telekinesis.maxMass',field('telekinesis.limit').checked);
      if(field('decayFx.stun')){
        for(const k of ['roll','rounds'])show('decayFx.'+k,field('decayFx.stun').checked);
        show('fixedForce',field('useFixedForce').checked);
      }
      if(field('chimeraAcid.amount'))show('chimeraAcid.rounds',field('chimeraAcid.amount').valueAsNumber>0);
      if(field('illusion.range')&&!field('solid'))show('illusion.range',field('limitRange').checked);
      if(field('socialGlow.interval'))show('socialGlow.interval',field('rollMagic').checked);
      if(field('goldFx.limited'))for(const k of ['goldFx.limit','goldFx.strong'])show(k,field('goldFx.limited').checked);
      if(field('flee'))for(const k of ['duration','unit','withoutEH','note'])show('zeroEH.'+k,field('flee').checked);
      if(field('revenant.eh'))for(const k of ['eh','ef'])show('revenant.'+k+'Seconds',field('revenant.'+k).valueAsNumber>0);
      if(field('houndFx.fall')){
        for(const k of ['houndFx.percent','houndFx.rounds'])show(k,field('houndFx.fall').checked);
      }
      if(field('houndFx.hit'))show('houndFx.percent',field('houndFx.hit').checked);
      if(field('houndFx.lethal'))show('houndFx.delay',field('houndFx.lethal').checked);
      if(field('nilFx.auto'))show('nilFx.threshold',field('nilFx.auto').checked);
      if(field('nilFx.test'))show('nilFx.force',field('nilFx.test').checked);
      if(field('gripFx.dodge')){
        show('gripFx.dodgeRank',field('gripFx.dodge').checked);
        show('gripFx.escapeRank',field('gripFx.escape').checked);
      }
      if(field('venomFx.test')){
        show('venomFx.first',field('venomFx.test').checked);
        show('venomFx.second',field('venomFx.repeat').checked);
      }
      if(field('beastFx.rm')){
        const test=field('beastFx.rm').checked,special=field('beastFx.special')?.checked;
        show('beastFx.force',test);show('beastFx.loss',test);
        show('beastFx.marked',special);show('beastFx.lethal',special);
        show('beastFx.extra',special&&test);show('beastFx.drain',special&&test);
        show('beastFx.delay',special&&field('beastFx.lethal').checked);
      }
      if(field('wrathFx.rf'))show('wrathFx.perTurn',field('wrathFx.rf').checked);
      if(field('wildFrenzy.early'))show('wildFrenzy.grace',field('wildFrenzy.early').checked&&field('wildFrenzy.fatigue').checked);
      if(field('chrono.test')){
        show('chrono.force',field('chrono.test').checked);
        for(const k of ['medium','long','unknown'])show('chrono.'+k,field('chrono.byRace').checked);
      }
      if(field('memories.spells'))show('recordChars',field('memories.spells').checked);
      if(field('solid')){
        show('illusion.range',field('limitRange').checked);
        for(const k of ['matterLevel','matter.ef','matter.eh','matter.defense','matter.attack','matter.damage'])show('illusion.'+k,field('solid').checked);
        for(const k of ['mindLevel','mind.range'])show('illusion.'+k,field('independent').checked);
      }
      if(field('possession.test')){
        show('useFixedForce',field('possession.test').checked);
        show('fixedForce',field('possession.test').checked&&field('useFixedForce').checked);
        show('possession.stun',field('possession.test').checked);
      }
      if(field('auraSettings.glow')){
        const on=k=>field('auraSettings.'+k)?.checked;
        const reveal=(keys,visible)=>keys.forEach(k=>show('auraSettings.'+k,!!visible));
        reveal(['radius','roll','penalty','linger'],on('glow'));
        reveal(['force'],on('glow')&&on('roll'));
        reveal(['burst','viewer','burstSave','blindRounds'],on('flash'));
        reveal(['burstForce'],on('flash')&&field('auraSettings.burstSave').value!=='none');
        reveal(['gasRadius','gasRoll','gasLoss','gasLinger'],on('gas'));
        reveal(['gasForce'],on('gas')&&on('gasRoll'));
      }
      if(field('summonSpecters.roll')){
        for(const k of ['dice','faces','extra'])show('summonSpecters.'+k,field('summonSpecters.roll').checked);
        show('summonSpecters.count',!field('summonSpecters.roll').checked);
      }
      if(field('physicalImmune')){
        for(const k of ['vulnerable','heroic'])show('spectralTerror.'+k,field('rollMagic').checked);
      }
      if(field('powerLimit'))show('powerUses',field('powerLimit').value!=='none');
      if(field('useFixedForce')&&field('rollMagic')){
        show('useFixedForce',field('rollMagic').checked);
        show('fixedForce',field('rollMagic').checked&&field('useFixedForce').checked);
      }
      if(field('onHit.enabled')){
        const on=field('onHit.enabled').checked;
        for(const e of row.querySelectorAll('[data-curse-field^="onHit."]'))if(e!==field('onHit.enabled'))show(e.dataset.curseField,on);
        show('onHit.stage',on&&field('onHit.roll').checked);
        show('onHit.force',on&&field('onHit.roll').checked&&!field('onHit.stage')?.checked);
        for(const key of ['column','drain'])show('onHit.'+key,on&&field('onHit.grip')?.checked);
      }
      if(field('creatureGaze.roll')){
        show('creatureGaze.force',field('creatureGaze.roll').checked);
        show('creatureGaze.days',!field('creatureGaze.random').checked);
        show('creatureGaze.die',field('creatureGaze.random').checked);
        for(const k of ['penalty','slow'])show('creatureGaze.'+k,field('creatureGaze.rest').valueAsNumber>0);
      }
      if(field('animalGroup.wounds'))show('animalGroup.threshold',field('animalGroup.wounds').value==='half');
      if(field('loveMode'))show('maxTargets',field('loveMode').value!=='pair');
      if(field('linkSettings.limited'))show('animalGroup.cap',field('linkSettings.limited').checked);
      if(field('dailyResistance')&&field('rollMagic'))show('dailyResistance',field('rollMagic').checked);
      if(field('commandLink.limited')){
        for(const k of ['factor','capacity'])show('commandLink.'+k,field('commandLink.limited').checked);
        show('commandLink.waive',field('rollMagic').checked);
      }
      if(field('animalDomination.breakOnAttack'))show('animalDomination.together',field('animalDomination.breakOnAttack').checked);
      if(field('karmaInterference.tether'))show('karmaInterference.radius',field('karmaInterference.tether').checked);
      if(field('karmaInterference.steals')){
        show('karmaInterference.every',field('karmaInterference.steals').checked);
        for(const k of ['intellect','concentration'])show('karmaInterference.'+k,field('karmaInterference.check').checked);
      }
      if(field('inheritTime'))for(const k of ['duration','unit'])show(k,!field('inheritTime').checked);
      if(field('silenceArea.silent')){
        const silent=field('silenceArea.silent').checked;
        show('silenceArea.instantOnly',silent);
        show('silenceArea.hearing',!silent);
        show('silenceArea.vision',!field('silenceArea.blackout')?.checked);
      }
      if(field('soundField.roll')){
        for(const k of ['soundField.force','soundField.every'])show(k,field('soundField.roll').checked);
      }
      if(field('ominousArt.roll')){
        const rm=field('ominousArt.roll').checked;
        for(const k of ['ominousArt.force','ominousArt.decay'])show(k,rm);
        if(field('ominousArt.radius'))show('ominousArt.penalty',rm);
        const residual=field('ominousArt.residual')?.valueAsNumber>0;
        show('ominousArt.second',rm&&residual);
        for(const k of ['ominousArt.skills','ominousArt.combat'])show(k,residual);
      }
      if(field('ominousArt.untilDusk'))show('ominousArt.hours',!field('ominousArt.untilDusk').checked);
      if(field('serenity.firstOnly')){
        for(const k of ['duration','unit'])show(k,!field('serenity.firstOnly').checked);
        show('serenity.focusLimit',!field('serenity.anyEF').checked);
        show('serenity.white',Number(field('serenity.steps').value)===0);
      }
      if(field('blocksMovement'))show('illusionPrison.carry',field('blocksMovement').checked);
      if(field('illusionPrison.release'))show('resistanceBonus',field('resolution').value==='rm');
      if(field('peaceArea.roll')){
        for(const k of ['peaceArea.force','peaceArea.perRound'])show(k,field('peaceArea.roll').checked);
      }
      if(field('unlimitedTargets'))show('maxTargets',!field('unlimitedTargets').checked);
      if(field('repeatRM')&&field('resolution')){
        const resist=field('resolution').value==='rm';
        show('repeatRM',resist);
        for(const k of ['repeatOutsideCombat','repeatEveryRounds'])show(k,resist&&field('repeatRM').checked);
      }
      if(field('useTimer')){
        show('condition',!field('useTimer').checked);
        for(const k of ['unit','duration'])show(k,field('useTimer').checked);
      }
      const pain=field('memoryLink.loss')?.valueAsNumber>0;
      show('memoryLink.test',pain);
      show('memoryLink.force',pain&&field('memoryLink.test')?.checked);
    };
    row.addEventListener('input',refresh);row.addEventListener('change',refresh);refresh();
  }
}
function bindDustFields(root){
  for(const row of root.querySelectorAll('[data-curse-row]')){
    const input=k=>row.querySelector('[data-curse-field="'+k+'"]');
    const show=(k,visible)=>{const label=input(k)?.closest('label');if(label)label.hidden=!visible};
    const refresh=()=>{
      const area=input('dustMode').value==='area';
      for(const key of ['distance','includeCaster','powerAnchor'])show(key,area);
      for(const key of ['limitRange','maxTargets'])show(key,!area);
      show('range',!area&&input('limitRange').checked);
      show('powerUses',input('powerLimit').value!=='none');
      show('fixedForce',input('useFixedForce').checked);
    };
    if(!input('dustMode'))continue;
    row.addEventListener('change',refresh);
    refresh();
  }
}
export function cursePanel(item,base){
  const rule=curseRule(item,base);if(!rule)return null;
  const rows=[];
  let skillList='',skillChoices='';
  for(const [level,tier] of Object.entries(rule.levels))for(const [variant,mode] of Object.entries(tier.variants??{'':tier})){
    const merged={...rule,...tier,...mode};
    const controls=fields(merged).filter(([key])=>!(key==='damage'&&mode.fixedBreath)).map(([key,label])=>{
      const v=value(merged,key),attr='data-curse-field="'+key+'"';
      let control;
      if((rule.senseMode||rule.dustControl||rule.socialControl||rule.mindContact||rule.spiritRules||rule.tormentControl||rule.behaviorControl||rule.prisonControl)&&Object.hasOwn(dustOptions,key))control='<select '+attr+'>'+Object.entries(dustOptions[key]).map(([k,l])=>'<option value="'+k+'" '+(String(v)===k?'selected':'')+'>'+l+'</option>').join('')+'</select>';
      else if(key==='unit'||key==='zeroEH.unit')control='<select '+attr+'>'+Object.entries(rule.mindControl?{...units,weeks:'Semanas'}:units).map(([k,l])=>'<option value="'+k+'" '+(v===k?'selected':'')+'>'+l+'</option>').join('')+'</select>';
      else if(['sightFx.secondary','sightFx.third','sightFx.alternate','craftwork.skill','benchFx.skill','influenceSkill.name','skillDifficulty.name'].includes(key)){
        if(!skillList){
          skillList='tagmar-oficio-'+(globalThis.foundry?.utils?.randomID?.()??'fx');
          const names=new Set(['Carpintaria','Trabalho em Metal','Trabalhos Manuais']);
          for(const i of item.actor?.items??[])if(i.type==='Habilidade')names.add(i.name);
          for(const p of globalThis.game?.packs??[])if(p.visible&&p.documentName==='Item'){
            for(const i of p.index?.values?.()??[])if(i.type==='Habilidade')names.add(i.name);
          }
          skillChoices='<datalist id="'+skillList+'">'+[...names].filter(Boolean).sort((a,b)=>a.localeCompare(b,'pt-BR')).map(n=>'<option value="'+esc(n)+'"></option>').join('')+'</datalist>';
        }
        control='<input type="text" required list="'+skillList+'" '+attr+' value="'+esc(v)+'">'+skillChoices;
        skillChoices='';
      }
      else if(key==='craftwork.minimum'||key==='skillDifficulty.minimumColor')control='<select '+attr+'>'+['Verde · Falha','Branco · Rotineiro','Amarelo · Fácil','Laranja · Médio','Vermelho · Difícil','Azul · Muito Difícil','Azul escuro · Absurdo','Cinza · Impossível'].map((label,i)=>'<option value="'+i+'" '+(i===v?'selected':'')+'>'+label+'</option>').join('')+'</select>';
      else if(key==='sightFx.conversation')control='<select '+attr+'>'+Object.entries({message:'Mensagem',talk:'Conversa',meeting:'Reunião com convite'}).map(([id,label])=>'<option value="'+id+'" '+(id===v?'selected':'')+'>'+label+'</option>').join('')+'</select>';
      else if(['sightFx.danger','weatherField.rank','terrainZone.escapeRank','seduction.impossible','karmaInterference.intellect','karmaInterference.concentration'].includes(key))control='<select '+attr+'>'+['Rotineiro','Fácil','Médio','Difícil','Muito difícil','Absurdo','Impossível'].map((label,i)=>'<option value="'+(i+1)+'" '+(i+1===v?'selected':'')+'>'+label+'</option>').join('')+'</select>';
      else if(typeof v==='boolean')control='<input type="checkbox" '+attr+' '+(v?'checked':'')+'>';
      else if(typeof v==='number'){
        const signed=['sightFx.senseColumn','sightFx.sensitivityColumn','sightFx.minorColumn','sightFx.noTraining','summonedBeast.l','summonedBeast.m','summonedBeast.p','dragonFx.combat','dragonFx.skill','houndFx.combat','houndFx.skill','houndFx.paw','houndFx.bite','houndFx.advantage','venomFx.attack','venomFx.skill','wrathFx.morale','wrathFx.combat','wrathFx.skill','wrathFx.resistance','wrathFx.persuasion','onHit.column','morale','mission.column','mission.damage','mission.rf','mission.rm','rage.column','rage.damage','rage.vb','resistanceBonus','confidence.degrees','influenceSkill.value','torment.skill','torment.combat','socialModifier','perceptionModifier','combatModifier','skillModifier','pacification.penalty','gleipnir.skillAdjustment'].includes(key)||key.startsWith('wildBlessing.')&&key!=='wildBlessing.minutes'||key.startsWith('bonus-');
        const min=signed||key==='battleVision.initiative'||key==='defenseAdjustment'||key==='skillDifficulty.value'||key==='skillDifficulty.otherwise'?'':/^repeatEveryRounds$|^power(Uses|Level)$|^fixedForce$|^uses$|^recordWords$|^amount(Min|Max)$|^mindOptions\.(days|hours)$|duration|weapons|quantity|recordLimit|maxTargets|seconds|lifetime|^mysticRoots\./.test(key)?' min="1"':' min="0"';
        control='<input type="number" required '+attr+(key==='sensoryLimit'?' min="1" max="5"':min)+' step="'+(/sightFx\.scope|waterCreature\.weight|summonedBeast\.(height|weight|flight|light|leash)|price|range|distance|dragonFx\.radius|silenceArea\.(radius|alarm)/.test(key)?'any':'1')+'" value="'+v+'">';
      }else control='<textarea '+attr+'>'+esc(v)+'</textarea>';
      return '<label>'+label+control+'</label>';
    }).join('');
    rows.push({level,variant,html:'<details data-curse-row><summary>Nível '+esc(level)+(variant?' · '+esc(mode.variantLabel??variant):'')+'</summary>'+controls+'</details>'});
  }
  const control=rule.mindControl||rule.fearControl||rule.commandControl||rule.peaceControl||rule.bindingControl;
  const title=rule.senseMode==='eyes'?'Visão e percepção · '+esc(item.name):rule.senseMode==='music'?'Som e música · '+esc(item.name):rule.senseMode==='waterFey'?'Poderes · '+esc(item.name):['glow','deceive'].includes(rule.senseMode)?'Controle · '+esc(item.name):rule.senseMode==='goldDragon'?'Poderes · Dragão Imperial Dourado':rule.senseMode==='dune'?'Controle e dano · Pacificação':rule.senseMode==='sightBond'?'Percepção e comunicação · '+esc(item.name):rule.senseMode==='callCreature'?'Invocação e criação · '+esc(item.name):rule.senseMode==='shade'?'Controle e invocação · '+esc(item.name):rule.senseMode||rule.artControl||rule.emotionControl?'Controle · '+esc(item.name):rule.serenityControl?'Controle · Serenidade':rule.prisonControl?'Controle · Prisão Imaginária':rule.peaceZone?'Controle · Área de Paz':rule.behaviorControl?'Controle · '+({confidence:'Manipular Confiança',intrusion:'Manipulação Mental',frenzy:'Descontrole'})[rule.behaviorControl]:rule.auraControl?'Controle · Aura Emocional':rule.tormentControl?'Controle · Atormentar':rule.spiritRules?'Controle · Estado de espírito':rule.mindContact?'Controle · '+(rule.levels[1]?.variants?.paralysis?'Sedução':'Tocar a Memória'):rule.socialControl?'Controle · Influência social':rule.dustControl?'Controle · Pós e pólen':rule.sleepControl?'Controle · Sono e sonhos':rule.musicCommand?'Controle · Influência e domínio':rule.mindInvasion?'Controle · Invasão Mental':rule.realStory?'Controle · Narrativa Real':nameOf(item)==='distracao'?'Controle · Atenção':rule.enmity?'Controle · Inimizade':nameOf(item)==='espiral temporal'?'Controle · Espiral temporal':sensorySpells.includes(nameOf(item))?'Controle · Sentidos':
    ['empatia','esquecimento'].includes(nameOf(item))?'Controle · Memória e sentimentos':rule.mindControl?'Controle · Domínio e possessão':rule.bindingControl?'Controle · Aprisionamento':rule.peaceControl?'Controle · Pacificação e diplomacia':rule.commandControl?'Controle · Ordens e sugestões':rule.fearControl?'Controle · Medo e fuga':rule.sheetAdjustments?'Alterar valor na ficha':'Bênçãos, marcas e maldições';
  return {bind:rule.dustControl?bindDustFields:rule.mindContact||rule.tormentControl||rule.behaviorControl||rule.prisonControl||rule.peaceZone||rule.senseMode||rule.artControl||rule.serenityControl?bindContactFields:undefined,family:['eyes','music','sightBond'].includes(rule.senseMode)?'perception':rule.senseMode==='callCreature'?'summoning':control?'control':'enchantment',html:'<fieldset><legend>'+title+'</legend>'+rows.map(r=>r.html).join('')+'</fieldset>',collect(form){
    const edits=Array.from(form.querySelectorAll('[data-curse-row]'),(row,i)=>{
      const values={};for(const input of row.querySelectorAll('[data-curse-field]')){
        if(!input.checkValidity())throw Error('Confira o valor em '+row.querySelector('summary').textContent+'.');
        write(values,input.dataset.curseField,['sightFx.danger','skillDifficulty.minimumColor','sightFx.threshold','craftwork.minimum','weatherField.rank','terrainZone.escapeRank','seduction.impossible','karmaInterference.intellect','karmaInterference.concentration','gripFx.dodgeRank','gripFx.escapeRank','nilFx.escape','nilFx.strength','houndFx.escape'].includes(input.dataset.curseField)?Number(input.value):input.type==='number'?input.valueAsNumber:input.type==='checkbox'?input.checked:input.value);
      }
      if(rule.senseMode){
        if(values.variantLabel!=null&&!values.variantLabel.trim())throw Error('Informe o nome da modalidade.');
        const seconds=values.duration*({seconds:1,minutes:60,hours:3600,rounds:15,days:86400,weeks:604800})[values.unit];
        if(rule.senseMode==='waterFey'&&(values.waterFx?.step===0||values.fixedForce>1000||values.powerLevel>100||
          values.useTimer===false&&!values.condition?.trim()))throw Error('Confira a distância, o prazo, o nível e a FA.');
        if(['glow','deceive'].includes(rule.senseMode)&&(values.fixedForce>1000||values.socialGlow?.interval>31536000))
          throw Error('Confira a FA e o intervalo entre resistências.');
        if(rule.senseMode==='goldDragon'){
          const g=values.goldFx??{},w=values.gust;
          if(g.count>12||g.perception>6||g.skills>100||g.limit===0||g.strong===0||values.powerLevel>100||
            values.fixedForce>1000||values.ehLoss===0||w&&(!values.distance||!values.width||w.carry>w.knockdown||!w.long||!w.short))
            throw Error('Confira os poderes, os limites da ventania e os prazos do dragão.');
        }
        if(rule.senseMode==='dune'&&(values.powerLevel>100||values.peaceArea?.force>1000||values.peaceArea?.radius===0||
          values.sandFx?.delay>31536000||values.fixedForce>1000||values.damage>1000000||values.damage===0))
          throw Error('Confira o poder, o raio, a duração e o dano da Pacificação.');
        if(rule.senseMode==='sightBond'&&(values.tetherEnabled&&!values.tetherRange||values.fixedForce>1000))
          throw Error('Confira a distância do vínculo e a FA.');
        if(rule.senseMode==='ghost'&&values.illusion){
          const i=values.illusion;
          if(values.limitRange&&!i.range||values.solid&&(!i.matter.ef||!i.matterLevel)||values.independent&&(!i.mindLevel||!i.mind.range))
            throw Error('Confira os níveis dos efeitos, a EF da imagem e os alcances ativos.');
        }
        if(['morpher','symbiote'].includes(rule.senseMode)){
          if(values.morphFx&&values.morphFx.wait+seconds*(1+values.morphFx.fade/values.duration)>36100*86400)
            throw Error('A soma dos prazos ultrapassa o tempo máximo de transformação.');
          const f=values.fusion;
          if(f&&(f.difference===0||f.stage2>=f.stage3||f.force===0||f.minor>=f.major||f.minor===0))
            throw Error('Confira a diferença de estágios, a FA e os níveis de expulsão em ordem crescente.');
          if(values.powerLevel>100||values.fixedForce>1000||values.limitRange&&!values.range||values.tetherEnabled&&!values.tetherRange||
             values.powerLevel&&seconds>31536000)throw Error('Confira prazo, nível, distância e FA.');
        }
        if(values.puppetRite){
          const f=values.puppetRite;
          if(f.body===0||f.interval===0||f.discount>100||f.capacity===0||f.capacity>100||f.rounds===0||f.rounds>2102400||
            f.limited&&!f.range||f.checkSkill&&(!f.skill.trim()||f.easy>6||f.hard>6||!f.easy||!f.hard))
            throw Error('Confira a EF, a recuperação, os conectores, a quantidade (1 a 100), a duração e a fabricação.');
        }
        if(values.arcaneClone){
          const f=values.arcaneClone;
          if(f.count===0||f.count>20||f.percent>100||f.backlash>100||f.spellCap===0||f.rest>365||f.shock>2102400||
            f.limited&&!f.range||f.limitPlacement&&!f.placement||f.years>1000||f.spellCap>100)
            throw Error('Confira a EF, os prazos, o alcance e a quantidade de cópias (1 a 20).');
        }
        if(values.chronogenesis&&values.chronogenesis.percent>100)throw Error('O sacrifício de EF deve ficar entre 0 e 100%.');
        if(values.dreamFriend&&(values.dreamFriend.limited&&!values.dreamFriend.distance||values.dreamFriend.leashed&&!values.dreamFriend.leash))
          throw Error('Confira o alcance de convocação e a distância do vínculo.');
        if(values.guideFx){
          const g=values.guideFx;
          if(g.stage===0||g.ef===0||g.limited&&!g.distance||g.extra>7||g.attributes!=null&&
            (!/^\s*-?\d+(\s*,\s*-?\d+){6}\s*$/.test(g.attributes)||!['solo','voo','nado'].includes(g.movement.trim().toLowerCase()))||
            g.stages&&!/^\s*\d+(\s*,\s*\d+)*\s*$/.test(g.stages))throw Error('Confira os atributos, a locomoção, o alcance e os estágios do criado-guia.');
        }
        if(values.familiar&&(!values.familiar.ef||!values.familiar.size||values.familiar.leashed&&!values.familiar.leash||values.familiar.stun>2102400))
          throw Error('Confira EF, altura, distância e atordoamento do familiar.');
        if(values.deformedUndead&&(values.deformedUndead.bodies<2||values.deformedUndead.bodies>values.maxTargets))
          throw Error('Informe pelo menos dois corpos e mantenha a quantidade dentro do limite de alvos.');
        if(values.imprintFx&&(!values.imprintFx.level||values.imprintFx.level>100||values.imprintFx.cooldown>2102400))
          throw Error('Confira o nível gravado e o intervalo entre usos.');
        if(values.ultimateTree){
          const t=values.ultimateTree;
          if(!t.ef||!t.attributes||t.limit&&!t.divisor||t.area&&!t.radius)throw Error('Confira os multiplicadores, o raio e o divisor das árvores.');
        }
        if(values.armorFx){
          const f=values.armorFx;
          if(f.useModel&&!/^\S{1,512}$/.test(f.model.trim()))throw Error('Indique uma ficha por ID ou UUID.');
          if(!f.useModel&&['first','second','third'].some((k,i)=>f[k]&&!f['name'+(i+1)].trim()))throw Error('Dê um nome a cada ataque ativo.');
        }
        if(values.riteFx){
          const f=values.riteFx,ids=f.models.split(/[\n,;]+/).map(s=>s.trim()).filter(Boolean);
          if(!f.manual&&(!ids.length||ids.length>(f.count==null?1:20)||ids.some(id=>id.length>512||/\s/.test(id))))
            throw Error('Confira as fichas da animação. Use um ID ou UUID por linha.');
          if(f.count===0||f.count>100||f.limited&&!f.control||f.fall>2102400)throw Error('Confira a quantidade, a distância e o prazo da animação.');
        }
        if(values.watchFx){
          const f=values.watchFx;
          if(f.count<1||f.count>8||!f.ef||f.ef>100||f.eh>100||!f.opacity||f.opacity>100)
            throw Error('Escolha de 1 a 8 corpos e até 100% de EF, EH e opacidade. EF e opacidade devem ser positivas.');
        }
        if(values.reviveFx&&['heroism','skills','combat','techniques','spells'].some(k=>values.reviveFx[k]>100))
          throw Error('Indique de 0 a 100% para a EH e os níveis mantidos.');
        if(values.undoFx&&(values.undoFx.force>1000||values.undoFx.rounds>2102400))throw Error('Confira a FA e o prazo de paralisia.');
        if(values.waterCreature){
          const w=values.waterCreature;
          if(w.useModel){
            if(!/^\S{1,512}$/.test(w.model.trim()))throw Error('Indique uma ficha por ID ou UUID.');
          }else if(!w.ef||!w.height.trim()||w.piercing>100||w.attack&&!w.d100)throw Error('Confira EF, altura, redução e dano do Ser de Água.');
        }
        if(values.summonedBeast){
          const b=values.summonedBeast;
          if(b.limited&&!b.leash)throw Error('Indique a distância ou desmarque o limite da fera.');
          if(b.useModel){
            if(!/^\S{1,512}$/.test(b.model.trim()))throw Error('Indique uma ficha por ID ou UUID.');
          }else if(!b.ef||!b.height||b.attack&&!b.damage)throw Error('Confira a EF, a altura e o dano da fera.');
        }
        if(values.ganisFixed===false&&(!Number.isInteger(values.animalGroup?.count)||values.animalGroup.count<1||values.animalGroup.count>20))
          throw Error('Indique de 1 a 20 criaturas.');
        if(values.sightFx){
          const f=values.sightFx;
          if(f.sumLimit!=null&&(!f.allowFrame&&!f.allowMotion||f.checkSum&&!f.sumLimit))
            throw Error('Habilite Imagem ou Ilusões e confira o limite de níveis.');
          if(f.communication&&(!values.potion.label.trim()||values.potion.effect.seconds>31536000||
             f.eloquence&&(!f.eloquenceBonus||!f.eloquenceSkills.split(',').some(x=>x.trim()))))
            throw Error('Confira o nome, o tempo, as habilidades e o bônus da poção.');
          if(f.fogRadius===0||f.fogDetect&&!f.fogAll&&!f.fogReach)throw Error('Informe o raio e a distância de percepção da bruma.');
          if(f.restKarma>100)throw Error('O percentual de Karma deve ficar entre 0 e 100.');
          if(f.objectSide===0||f.veil&&values.maxTargets===0)throw Error('Confira o tamanho ou a quantidade de alvos.');
          if(f.bodyEF===0||f.edgeSize===0||f.imageSight&&!f.volumeImage)
            throw Error('Informe valores positivos para EF e tamanho da ilusão.');
          if(f.sleepSeconds!=null&&(!f.sleepSeconds||!f.awakeSeconds||f.sleepSeconds>31536000||f.awakeSeconds>31536000||
            !f.instructions||f.instructions>10||!(f.lessonBonus||f.lessonExtra||f.lessonDetail||f.lessonRank||f.lessonStep)||
            f.lessonStep&&(!f.colorSteps||f.colorSteps>6)||f.lessonRank&&(!f.trainedRank||f.trainedRank>100)))
            throw Error('Confira os tempos, a quantidade e os tipos de instrução do sonho.');
          if(f.storyWords===0||f.storyWords>500)throw Error('Informe de 1 a 500 palavras para a lenda.');
          if(f.copies===0)throw Error('Informe pelo menos uma réplica.');
          if(f.questions===0||f.fillMissing>100||f.pages===0||f.counterUses===0||f.techniques!=null&&!f.techniques.trim())
            throw Error('Confira as páginas, os usos disponíveis e as técnicas do nível.');
          if(f.question===0||f.question>500||f.melody===0||f.melody>16000||f.listeners===0||f.secondsDream===0||
            f.conversation!=null&&!['message','talk','meeting'].includes(f.conversation))
            throw Error('Confira a quantidade de palavras, o número de destinatários e a duração do contato.');
          if(f.drawMin===0||f.drawMax<f.drawMin||f.drawMax>525600||f.capture===0||f.capture>31536000)
            throw Error('Confira os tempos do desenho ou da captação.');
          if([f.memories,f.side,f.length,f.fast,f.writing,f.speakers,f.scroll,f.readings,f.sheets,f.width,f.height,f.cipher].includes(0)||!f.allLanguages&&f.languages===0)
            throw Error('Use quantidades positivas para a leitura, a escrita e a memória.');
          if(f.words!=null&&(!f.words||f.words>500)||f.images===0&&f.clip===0)
            throw Error('Confira a quantidade de palavras (1 a 500) ou informe imagens ou duração da cena.');
          if(f.charges===0||f.scope===0&&!f.vision||f.properties===0&&!f.allPowers||f.cap===0&&!f.allLevels)
            throw Error('Confira o alcance, os usos e o nível das propriedades.');
          if(f.revelations===0||values.insightTests===0||values.insightTests>100||f.years===0||f.horizon===0)throw Error('Confira a quantidade de testes (1 a 100) e o alcance da previsão.');
          if(f.senses===0||f.speed===0||f.swap===0||f.uses===0&&!f.unlimited||f.traits===0||f.outputs===0||f.eyes===0||f.meters===0&&f.outputs==null||f.normal===0||f.dim===0||f.minutes===0)
            throw Error('Confira o alcance, as quantidades e os multiplicadores de visão.');
        }
        if(values.bardDuet&&(values.bardDuet.levels>100||values.bardDuet.rest>10000))
          throw Error('Confira os níveis adicionais e o descanso do Dueto.');
        if(values.mysticDuet&&(!values.mysticDuet.divisor||values.mysticDuet.limited&&!values.mysticDuet.radius))
          throw Error('Confira o divisor do Karma e a distância do Dueto.');
        if(values.bardEncore){
          const b=values.bardEncore;
          if(!b.limit||b.limit>100||!b.rounds||b.rounds>1000||!b.uses||b.uses>100)
            throw Error('Confira o nível e as repetições (1 a 100) e o prazo do Bis (1 a 1000 rodadas).');
        }
        if(values.perception&&rule.senseMode==='music'&&(!values.perception.range||values.perception.range>100000))
          throw Error('Confira o raio de escuta em metros.');
        if(values.metalStrength){
          const f=values.metalStrength;
          if(!f.limit||!(f.abs||f.defense||f.weapon||f.ef||f.golemDamage)||values.limitRange&&!values.range)
            throw Error('Indique a quantidade de alvos e pelo menos um bônus. Confira o alcance.');
        }
        if(values.craftwork||values.benchFx){
          const f=values.craftwork??values.benchFx;
          if(f.divisor===0||f.speed===0||f.volumeMax===0||f.shift>7||f.skill!=null&&!f.skill.trim()||
             values.limitRange&&!values.range||values.useTimer===false&&!values.condition?.trim())
            throw Error('Confira a habilidade, o tempo, a redução de dificuldade (0 a 7), o alcance e o volume.');
        }
        if(values.magicalPlanting){
          const f=values.magicalPlanting;
          if(f.max===0||values.limitRange&&!values.range||f.delay&&f.delay*15>=seconds)
            throw Error('Confira a quantidade e o alcance. As sementes devem florescer antes do término.');
        }
        if(values.gardenFx||values.fertility){
          const f=values.gardenFx;
          if(f?.fresh===0||f?.step===0||f?.radius===0||f?.hectares===0||values.limitRange&&!values.range||
             values.useTimer===false&&!values.condition?.trim()||values.useTimer&&seconds>(f?.hectares?36100:365)*86400||
             values.useFixedForce&&!values.fixedForce)throw Error('Confira as medidas, o prazo e a força de ataque.');
        }
        if(values.provisionFx?.people===0)throw Error('Indique ao menos uma pessoa.');
        if(values.matrixFx){
          const f=values.matrixFx;
          if(f.percent>100||f.die<2||f.die>1000||f.collapse>f.die)throw Error('Confira a porcentagem, o dado de uso (2 a 1000 faces) e o limite de colapso.');
        }
        if(values.borrowedTools&&!values.useTimer&&!values.condition?.trim())throw Error('Indique quando os objetos desaparecem.');
        if(values.summonFx&&values.ganisFixed!==false){
          if(values.useTimer===false&&!values.condition?.trim())throw Error('Informe quando a criação permanente termina.');
          const ids=values.summonFx.forms.split(/[\n,;]+/).map(v=>v.trim()).filter(Boolean);
          const automatic=/^[0-5]$/.test(values.summonFx.envoy);
          if(!automatic&&(!ids.length||ids.length>20||ids.some(id=>id.length>512||/\s/.test(id))))throw Error('Indique de 1 a 20 fichas por ID ou UUID.');
          if(values.summonFx.leashed&&!values.summonFx.leash)throw Error('Defina a distância da invocação.');
        }
        if(rule.senseMode==='shade'&&(!values.distance&&values.areaMarked!=null||values.fixedForce>1000||values.banishment?.force>1000))
          throw Error('Confira o raio e a FA da magia.');
        if(rule.senseMode==='ghostDragon'){
          const f=values.dragonFx,t=values.telekinesis;
          if(f&&(f.radius===0||f.roll&&!f.force)||values.powerLevel>100||values.limitRange&&!values.range||values.fixedForce>1000||
            values.angle===0||values.angle>360||values.distance===0||values.decayFx?.stun&&!values.decayFx.rounds||
            t&&(t.limit&&!t.maxMass||t.speed===0)||values.useTimer===false&&!values.condition?.trim())
            throw Error('Confira os prazos, alcance, área, FA e ajustes de movimento.');
        }
        if(rule.senseMode==='chimera'){
          const a=values.chimeraAcid;
          if(a&&(a.amount&&!a.rounds||a.percent>100)||values.powerLevel>100||values.fixedForce>1000||values.limitRange&&!(values.range??values.illusion?.range)||
            values.distance===0||values.width===0||values.silenceArea?.radius===0||values.useTimer===false&&!values.condition?.trim()||
            seconds>31536000||values.fixedBreath?.[100]===0)throw Error('Confira alcance, duração, área, FA, danos e gatilho de corrosão.');
        }
        if(rule.senseMode==='revenant'){
          const p=values.revenant;
          if(p&&(p.eh&&p.ehSeconds<1||p.ef&&p.efSeconds<1)||values.powerLevel>100||values.fixedForce>1000||
             values.limitRange&&!values.range||values.protectionPool?.max===0||values.useTimer!==false&&seconds>31536000||
             values.recordChars>500||values.recordChars===0||values.useTimer===false&&!values.condition?.trim())
            throw Error('Confira intervalos, absorção, nível, FA, alcance, tamanho do lembrete e duração.');
        }
        if(values.houndFx){
          const h=values.houndFx;
          if(h.rounds===0||h.heads===0||h.delay===0||h.delay>31536000||h.perception>5||Math.abs(h.skill)>100||Math.abs(h.combat)>100||
             values.limitRange&&!values.range||values.useTimer&&seconds>31536000||values.fixedForce>1000||values.powerLevel>100)
            throw Error('Confira os prazos, os níveis e os ajustes do Cérberus.');
        }
        if(values.nilFx&&(values.nilFx.threshold>100||values.nilFx.force===0||values.nilFx.negative>100||values.nilFx.column>100))
          throw Error('Confira os ajustes da Fúria e a força do teste.');
        if(values.gripFx){
          const g=values.gripFx;
          if(!g.step||![g.dodgeRank,g.escapeRank].every(x=>x>=1&&x<=7))throw Error('Confira o peso e os graus de dificuldade.');
        }
        if(values.venomFx){
          const v=values.venomFx;
          if(!v.first||!v.second||!v.shock||!v.rounds||!v.paralysis||seconds>31536000||v.move>100||v.initiative>100||
             Math.abs(v.attack)>100||Math.abs(v.skill)>100)throw Error('Confira prazos, ajustes e forças do veneno.');
        }
        if(['fiend','frost'].includes(rule.senseMode)){
          if(values.angle<1||values.angle>360||values.distance<0.1||values.distance>10000||values.width<0.1||values.width>10000||
            values.beastFx?.force<1||values.beastFx?.delay<1||values.beastFx?.delay>31536000||values.limitRange&&!values.range||
            values.column>1000||values.fixedForce>1000||values.useTimer&&seconds>31536000)
            throw Error('Confira as medidas da área, a força, o alcance e o prazo do efeito.');
        }
        if(values.wrathFx?.rounds===0||values.wrathFx?.radius===0)throw Error('Use ao menos uma rodada ou um metro de raio.');
        if(values.killFrenzy){
          const k=values.killFrenzy;
          if(!k.duration||!k.rounds||!k.efHit&&!k.percent)throw Error('Informe os dois prazos e ao menos uma forma de ativar o bônus.');
        }
        if(values.wildFrenzy){
          const w=values.wildFrenzy;
          if(!w.self&&!w.companions&&!w.manual)throw Error('Escolha quem receberá Selvageria.');
          if(w.negative>15||w.grace>100)throw Error('Use até 15 pontos abaixo de zero e até 100% do prazo.');
        }
        if(values.chrono){
          for(const key of ['rounds','amount','freeSeconds','hostSeconds','points','spiritual','regen'])
            if(values.chrono[key]===0)throw Error('Confira os períodos, níveis e valores de EF do Cronoespectro.');
        }
        if(values.auraSettings){
          const a=values.auraSettings;
          if(a.glow&&(!a.radius||!a.penalty)||a.flash&&(!a.burst||!a.blindRounds)||a.gas&&(!a.gasRadius||!a.gasLoss))
            throw Error('Informe valores positivos para os raios, a penalidade, a cegueira e a perda de EF dos efeitos ativos.');
          if(a.penalty>100||a.blindRounds>1000||a.gasLinger>1000||a.linger>1000)throw Error('Use penalidade até 100 e duração até 1.000 rodadas.');
        }
        if(rule.senseMode==='specters'){
          const s=values.summonSpecters,t=values.spectralTerror;
          if(s&&(s.roll?(!s.dice||s.faces<2||s.dice*s.faces+s.extra>100):(!s.count||s.count>100)))
            throw Error('Escolha de 1 a 100 criaturas e dados de pelo menos duas faces.');
          if(s&&(!seconds||seconds>365*86400))throw Error('A convocação deve durar até 365 dias.');
          if(t&&values.rollMagic&&(!t.vulnerable||!t.heroic))throw Error('Use FA positiva para os dois grupos de EH.');
          if(values.distance===0)throw Error('Escolha um raio positivo.');
        }
        if(values.onHit?.enabled){
          const h=values.onHit;
          for(const key of ['repeat','hours','days','stun','ticks'])if(h[key]!=null&&(h[key]<1||h[key]>365))
            throw Error('Confira os intervalos, doses e durações do golpe (1 a 365).');
        }
        if(values.creatureGaze){
          const g=values.creatureGaze;
          if(g.slow>100||g.penalty>100||g.rest>365||(g.random?(g.die<2||g.die>365):(!g.days||g.days>365)))
            throw Error('Confira a duração (até 365 dias), o dado (2 a 365 faces) e os ajustes (até 100).');
        }
        if(values.animalGroup?.wounds==='half'&&(!values.animalGroup.threshold||values.animalGroup.threshold>=100))
          throw Error('Use um limite entre 1% e 99% de EF.');
        if(rule.senseMode==='love'&&values.distance!=null&&values.distance<=0)throw Error('Informe o raio da área.');
        if(values.linkSettings?.limited&&!values.animalGroup?.cap)throw Error('Informe um limite de elos maior que zero.');
        if(values.assimilated){
          const a=values.assimilated;
          if(a.profissional+a.conhecimento+a.tecnica+a.any>100)throw Error('Configure até 100 escolhas por ativação.');
        }
        if(values.influenceSkill&&!(values.influenceSkill.group??values.influenceSkill.name)?.trim())throw Error('Informe a habilidade ou o grupo.');
        if(Math.abs(values.combatModifier)>100||Math.abs(values.skillModifier)>100||values.skillPenalty>100||values.combatPenalty>100)throw Error('Use penalidades de até 100 colunas.');
        if(values.banishment?.quotas&&Object.values(values.banishment.quotas).some(q=>q.automatic>q.total))
          throw Error('A quantidade sem RM não pode superar o total do grupo.');
        if(values.weatherField&&(!Number.isSafeInteger(values.distance)||values.distance<1))
          throw Error('Informe um raio inteiro de pelo menos um metro.');
        if(values.assembly?.limited&&!values.assembly.limit)throw Error('Defina o máximo de participantes da convocação.');
        if(values.timeVault&&(!values.timeVault.capacity||!values.timeVault.radius||!values.timeVault.limit))
          throw Error('Informe raio, espaços e nível de referência da distorção.');
        if(values.rope&&(!values.rope.min||values.rope.min>values.rope.max||values.rope.max>1000000))
          throw Error('Confira os comprimentos mínimo e máximo do laço.');
        if(values.jewel){
          if(values.jewel.inventory&&!values.jewel.capacity)throw Error('Defina pelo menos um uso por gema.');
          if(!values.useTimer&&!values.condition?.trim())throw Error('Informe quando a preparação ou a prisão termina.');
        }
        if(values.predatorSight&&rule.senseMode==='predator'&&(values.predatorSight.angle>360||!values.predatorSight.rounds))
          throw Error('Informe a visão entre 0 e 360 graus e pelo menos uma rodada de efeito.');
        if(values.odor?.mixedRange&&values.limitRange&&!values.odor.animalRange)throw Error('Confira o alcance para animais.');
        if(values.intimidatingRoar){
          const r=values.intimidatingRoar;
          if(!r.radius||!r.animal.trim()||r.difficulty<1||r.difficulty>6||!values.useTimer&&!values.condition.trim())
            throw Error('Confira o som, raio, dificuldade de 1 a 6 e a condição de término do rugido.');
        }
        if(values.posture?.morale&&!values.posture.useStage&&!values.posture.force)throw Error('Preencha a FA do teste de Moral.');
        if(['vigorRoar','suppressRoar'].includes(rule.senseMode)&&(!values.distance||values.combatPenalty>100||values.skillPenalty>100||
          values.roarSuppression?.enabled&&!values.roarSuppression.rounds))
          throw Error('Use raio e rodadas positivos e penalidades de até 100 colunas.');
        if(values.serviceRules){
          const r=values.serviceRules;
          if(r.test&&!r.force||r.bed&&!r.bedSeconds||r.death&&!r.deathSeconds||r.bed&&r.death&&r.deathSeconds<=r.bedSeconds)
            throw Error('Use FA e prazos positivos. O prazo de morte deve ser maior que o de imobilização.');
        }
        if(values.demonSettings?.limited&&values.demonSettings.limit<(values.rollMagic&&values.demonSettings.pair?2:1))
          throw Error('Confira o limite de vínculos ativos para os alvos selecionados.');
        if(['plantBond','beastBond','training','favor','link','shadowLink','demonLink'].includes(rule.senseMode)&&!values.useTimer&&!values.condition?.trim())
          throw Error('Informe quando o efeito termina ou escolha uma duração.');
        if(values.commandLink){
          if(!values.useTimer&&!values.condition?.trim())throw Error('Informe quando o vínculo termina ou escolha uma duração.');
          if(values.commandLink.limited&&!(values.commandLink.capacity??values.commandLink.factor))throw Error('Informe a quantidade de vínculos ou desmarque o limite.');
        }
        if(values.karmaInterference?.every===0||values.karmaInterference?.radius===0)throw Error('Informe um intervalo de recuperação e um raio maiores que zero.');
        if(values.rage?.multiplier<1||values.mission?.test&&values.mission.force<1)throw Error('Multiplicador e FA devem ser pelo menos 1.');
        if(seconds>(values.sightFx?.storyWords||values.sightFx?.scroll||values.imprintFx||values.gardenFx?.hectares||rule.senseMode==='ghostDragon'&&rows[i].variant==='haunting'?36100*86400:rule.summonLong||rule.longDuration?1805*86400:31536000)||values.silenceArea?.radius===0||values.limitRange&&values.range===0)
          throw Error('Confira o raio, o alcance e o prazo deste efeito.');
      }
      if(rule.emotionControl&&(!values.potion.label.trim()||values.potion.effect.degrees>6||values.potion.effect.seconds>365*86400))
        throw Error('Informe o nome da poção, até seis graus e no máximo 365 dias de duração.');
      if(rule.artControl){
        const a=values.ominousArt,s=values.soundField;
        if(values.variantLabel!=null&&!values.variantLabel.trim())throw Error('Informe o nome da modalidade.');
        if(values.recordSubject!=null&&!values.recordSubject.trim())throw Error('Informe o nome do campo da obra.');
        const seconds=values.duration*({seconds:1,minutes:60,hours:3600,rounds:15,days:86400,weeks:604800})[values.unit];
        if(seconds>31536000||a?.days>365||a?.hours>8760||a?.rounds>2102400||a?.residual>2102400)
          throw Error('A duração máxima de um efeito é de 365 dias.');
        if(a?.recovery>100||a?.radius===0||a?.hours===0||a?.days===0||a?.rounds===0||s?.limit===0)
          throw Error('Use durações, raio da aura e limite de ouvintes positivos e recuperação de até 100%.');
      }
      if(rule.serenityControl){
        if(!values.variantLabel?.trim())throw Error('Informe o nome da modalidade.');
        if(values.distance===0||values.serenity?.steps>5)throw Error('Confira o raio e a melhoria de ataque, de zero a cinco graus.');
      }
      if(rule.prisonControl&&!values.useTimer&&!values.condition?.trim())throw Error('Descreva quando a concentração termina.');
      if(rule.peaceZone){
        if(values.peaceArea.price!=null&&values.peaceArea.radius<1)throw Error('Informe o raio máximo do ritual.');
        if(values.variantLabel!=null&&!values.variantLabel.trim())throw Error('Informe o nome da modalidade.');
      }
      if(rule.behaviorControl){
        if(values.variantLabel!=null&&!values.variantLabel.trim())throw Error('Informe o nome da modalidade.');
        if(values.confidence&&!values.confidence.skill.trim())throw Error('Escolha a habilidade da pessoa citada.');
        if(values.influenceSkill&&!values.influenceSkill.group.trim())throw Error('Informe o grupo de habilidades.');
      }
      if(rule.tormentControl&&Math.abs(values.torment.combat)>100)throw Error('O ajuste de ataque deve ficar entre −100 e 100.');
      if(rule.auraControl&&(!(values.distance>0)||!(values.emotionalAura.force>0)))throw Error('O raio e a FA devem ser maiores que zero.');
      if(rule.spiritRules){
        if(!(values.distance>0))throw Error('O raio de Modificar Espírito precisa ser maior que zero.');
        if(values.variantLabel!=null&&!values.variantLabel.trim())throw Error('Informe o nome da modalidade.');
      }
      if(rule.mindContact){
        if(!values.variantLabel?.trim())throw Error('Informe o nome da modalidade.');
        if(values.seduction?.skill!=null&&!values.seduction.skill.trim())throw Error('Informe a habilidade a testar.');
        if(values.useTimer===false&&!values.condition?.trim())throw Error('Descreva quando o elo termina ou ative o prazo.');
      }
      if(rule.socialControl){
        if(values.rollSkill!=null&&!values.rollSkill.trim())throw Error('Informe a habilidade que será afetada.');
        if(values.uses&&!values.recordSubject?.trim())throw Error('Informe o nome do campo para registrar o boato.');
        if(!values.useTimer&&values.condition!=null&&!values.condition.trim())throw Error('Descreva quando o efeito termina ou marque a opção de prazo.');
      }
      if(rule.song&&values.amountMin>values.amountMax)throw Error('A duração mínima não pode passar do máximo com concentração.');
      if(rule.realStory&&!values.recordSubject?.trim())throw Error('Informe o nome do campo para registrar a narrativa.');
      if(rule.peaceControl&&(values.amountMin>values.amountMax||values.minTargets>values.maxTargets||values.pacification?.limit<1||values.amountMin<1||values.minTargets<1))throw Error('Confira os limites de alvos e páginas.');
      return {level:rows[i].level,variant:rows[i].variant,values};
    });
    const changes={['flags.'+MODULE_ID+'.curseEdits']:edits};
    if(!item.getFlag(MODULE_ID,'curseTemplate'))changes['flags.'+MODULE_ID+'.curseTemplate']=control?{...structuredClone(base),senseMode:rule.senseMode??null,emotionControl:!!rule.emotionControl,artControl:!!rule.artControl,serenityControl:!!rule.serenityControl,prisonControl:!!rule.prisonControl,peaceZone:!!rule.peaceZone,behaviorControl:rule.behaviorControl??null,auraControl:!!rule.auraControl,tormentControl:!!rule.tormentControl,mindContact:!!rule.mindContact,socialControl:!!rule.socialControl,dustControl:!!rule.dustControl,sleepControl:!!rule.sleepControl,musicCommand:!!rule.musicCommand,mindControl:!!rule.mindControl,fearControl:rule.fearControl,commandControl:rule.commandControl,peaceControl:rule.peaceControl,bindingControl:rule.bindingControl}:structuredClone(base);
    return changes;
  }};
}
