// Durações e condições conferidas nas versões de cada magia disponíveis nos dois sistemas.
const round=(duration,note,other={})=>({duration,unit:'rounds',note,...other});
const minute=(duration,note,other={})=>({duration,unit:'minutes',note,...other});
const hour=(duration,note,other={})=>({duration,unit:'hours',note,...other});
const day=(duration,note,other={})=>({duration,unit:'days',note,...other});
const target=(range,maxTargets=1,resolution='rm')=>({targetMode:'targets',range,maxTargets,resolution});
const consent=(range,maxTargets=1)=>({...target(range,maxTargets,'none'),confirm:'Confirme que os participantes aceitam o contato.'});
const self={targetMode:'self',resolution:'none'};
const friendshipNote='O alvo pode aceitar um pedido que o prejudique, mas não que o mate.';
const friendshipDuty='O alvo pode deixar de cumprir seus deveres para ajudar o evocador.';
const drowsy='Sonolência. O alvo ainda reage a um ataque direto e pode despertar com barulho.';
const lightSleep='Sono leve. Barulho alto ou toque leve podem despertar o alvo.';
const heavySleep='Sono pesado. Pancada ou movimento brusco podem despertar o alvo.';
const water=(maxTargets)=>({targetMode:maxTargets?'self-and-targets':'self',maxTargets,resolution:'none',
  confirm:maxTargets?'Confirme que o sacerdote tocou as pernas dos alvos selecionados.':null});

export const reviewedSpells=new Map(Object.entries({
  'Chuva de Flechas':{...self,levels:{
    1:round(3,'Um disparo adicional de arco por rodada.'),
    3:round(3,'Dois disparos adicionais de arco por rodada.'),
    5:round(6,'Dois disparos adicionais de arco por rodada, com +5 colunas e +5 de dano.',{attackAugment:{bowOnly:true,column:5,damage:5}}),
    7:round(6,'Três disparos adicionais de arco por rodada.'),
    9:round(9,'Três disparos adicionais de arco por rodada, com +10 colunas e +10 de dano.',{attackAugment:{bowOnly:true,column:10,damage:10}})
  },note:'Resolva os disparos pela aba Combate. Para alvos múltiplos, respeite o alcance do arco e o cone de 90°.'},
  'Amizade':{...target(20),levels:{
    1:{condition:'Até o favor ser feito',note:'Pode atender a um pequeno favor razoável.'},
    2:hour(1,'O alvo considera o evocador amigo. O favor deve respeitar sua índole e seus deveres e não pode prejudicá-lo muito.'),
    4:hour(1,friendshipNote),
    6:day(7,friendshipNote),
    8:day(7,friendshipDuty),
    10:day(30,friendshipDuty)
  }},
  'Sono':{...target(20),levels:{
    1:round(2,drowsy),2:round(5,drowsy),3:round(10,lightSleep,{asleep:true}),
    5:minute(10,lightSleep,{asleep:true}),6:round(10,drowsy,{maxTargets:3}),
    7:round(10,heavySleep,{asleep:true}),9:hour(1,heavySleep,{asleep:true})
  }},
  'Contatos Mentais':{levels:{
    1:round(1,'Transmite pensamentos a um receptor voluntário.',consent(20)),
    3:round(5,'Comunicação mental voluntária entre os participantes.',consent(10,null)),
    5:round(10,'Comunicação mental voluntária entre os participantes.',consent(50,null)),
    7:round(5,'Leitura da mente do alvo.',target(20)),
    9:round(5,'Leitura mental e uma sugestão que não exponha o alvo a perigo evidente.',target(20))
  }},
  'Levitação':{...self,confirm:'Evocação de uma rodada. Registre o efeito após concluir a evocação.',levels:{
    1:round(10,'Até 1 m acima da superfície, com concentração.'),
    3:minute(10,'Altura livre, com concentração.'),
    5:minute(10,'Altura livre, sem concentração.')
  },note:'Movimento vertical de até 10 m por rodada e até 50 kg adicionais.'},
  'Deslocamento Natural':{...self,levels:{
    1:minute(10,'Ignora penalidades de terreno natural pouco acidentado, inclusive ladeiras de até 20° durante a marcha.'),
    3:hour(2,'Ignora penalidades de terreno natural pouco acidentado, inclusive ladeiras de até 20° durante a marcha.'),
    5:hour(2,'Ignora penalidades de terreno natural muito acidentado e ladeiras de até 40° durante a marcha.'),
    7:hour(6,'Ignora penalidades de terreno natural muito acidentado, inclusive neve muito fofa e ladeiras de até 40° durante a marcha.'),
    9:hour(12,'Ignora penalidades de terreno natural de acesso quase impossível e ladeiras de até 60° durante a marcha.')
  },note:'Vale a pé, inclusive para lutar durante o deslocamento. Ainda deixa rastros.'},
  'Atuação':{...self,confirm:'Evocação de uma rodada. Registre após concluir a evocação e escolher o personagem imitado.',levels:{
    1:minute(10,'Imita pessoa observada de mesma raça, gênero e porte parecido.'),
    3:minute(15,'Dispensa porte parecido e concede uma habilidade da pessoa imitada, limitada ao Estágio do evocador.'),
    5:minute(30,'Dispensa a restrição de gênero. Concede uma habilidade, uma técnica de combate e uma arma da pessoa imitada.'),
    7:minute(30,'Dispensa a restrição de raça. Concede duas habilidades, uma técnica e substitui temporariamente um Atributo pelo da pessoa imitada.'),
    9:minute(30,'Também informa fatos públicos e pessoas importantes da vida da pessoa imitada, que não precisa ter sido observada.')
  },note:'Pessoas que conhecem quem está sendo imitado podem tentar descobrir o disfarce por RM. A mesa aplica as escolhas de ficha e o limite por Estágio.'},
  'Autossuficiência':{...self,confirm:'Confirme que o ritual foi concluído e o custo de uma moeda de prata por dia foi pago.',levels:{
    1:day(1),3:day(3),5:day(5),7:day(7),9:day(21),10:day(30)
  },note:'Dispensa alimentação, bebida e excreções enquanto o ritual estiver ativo.'},
  'Bioproteção':{...self,levels:{
    1:minute(10,'Protege até 4 pontos de dano.'),3:minute(20,'Protege até 8 pontos de dano.'),
    5:minute(30,'Protege até 12 pontos de dano.'),7:hour(1,'Protege até 16 pontos de dano.'),
    9:hour(3,'Protege até 20 pontos de dano.'),10:hour(6,'Protege até 24 pontos de dano.')
  },note:'Apenas armas naturais físicas. A mesa reduz o dano de cada golpe e encerra o efeito quando o golpe supera a proteção.'},
  'Captação da Verdade':{...target(30),levels:{
    1:hour(1,'−2 em Persuasão ao mentir.'),3:hour(3,'−4 em Persuasão ao mentir.'),
    5:hour(2,'Aumenta em um nível a dificuldade de Persuasão.'),7:hour(12,'−6 em Persuasão ao mentir.'),
    9:hour(5,'Aumenta em dois níveis a dificuldade de Persuasão.')
  },note:'Somente o sacerdote percebe a verdade. A mesa decide quando o teste procura sustentar uma mentira.'},
  'Desatenção':{...target(5),confirm:'Confirme que há outras pessoas presenciando ou participando do combate.',levels:{
    1:round(2),3:round(3),5:round(5),7:round(5,undefined,{maxTargets:2}),9:round(10,undefined,{maxTargets:3})
  },note:'O alvo esquece o sacerdote e se distrai com outras pessoas ou acontecimentos. Encerre o efeito se o sacerdote atacar o alvo.'},
  'Caminhar nas Águas':{levels:{
    1:minute(1,'Água doce. −2 na movimentação.',water(0)),
    3:minute(2,'Água salgada. −2 na movimentação.',water(0)),
    5:minute(3,'Água doce ou salgada. −2 na movimentação.',water(0)),
    7:minute(5,'Água doce ou salgada. −1 na movimentação.',water(1)),
    8:minute(15,'Água doce ou salgada. Pode caminhar normalmente. Correr encerra o efeito.',water(2)),
    9:minute(30,'Pode caminhar ou correr sobre água doce ou salgada.',water(0)),
    10:hour(2,'Pode caminhar ou correr sobre água doce ou salgada.',water(5))
  }}
}));

const language = { ...self, confirm:'Confirme que a rodada de evocação terminou e indique à mesa que língua você está usando.' };
const originalLanguage = {...language,note:'Pode ler se já souber ler em outra língua. A magia não concede escrita nem aprendizado permanente.',levels:{
  1:hour(1,'Total 1 na língua escolhida.'),2:hour(1,'Total 7 na língua escolhida.'),
  4:hour(1,'Total 13 na língua escolhida.'),6:hour(1,'Conhecimento ilimitado da língua escolhida.')
}};
const expandedLanguage = {...language,levels:{
  1:hour(1,'Lê ou escreve em uma língua comum na região.'),
  3:hour(3,'Lê, escreve, compreende e fala uma língua comum na região, conforme os sons e gestos que conseguir reproduzir.'),
  5:hour(6,'Compreende várias línguas usadas em Tagmar.'),
  7:hour(12,'Inclui línguas de outros planos e permite reproduzir sons e gestos que seriam impossíveis naturalmente.'),
  9:day(1,'Inclui línguas mortas.')
}};

export function reviewedVariant(name,description) {
  if (name==='linguagem') {
    if (/concede total 13/i.test(description)) return originalLanguage;
    if (/conhecimento coletivo dos falantes/i.test(description)) return expandedLanguage;
  }
  return null;
}
