# Tagmar Efeitos Mágicos 1.6.3

## 1.6.3 — Enviados de Apelo e Proteção Celestial

As duas magias consultam a divindade da ficha e buscam os Enviados da categoria indicada no compêndio. Ao evocar, deixe o campo de divindade vazio para usar o deus da ficha ou escolha outro para aquela evocação. Se a ficha indicar apenas Maira, escolha o aspecto. Na ausência de uma ficha correspondente, a magia usa o Enviado genérico da categoria.

- **Apelo** permite ajustar a categoria por nível no FX ou usar fichas fixas por ID ou UUID. Os modelos personalizados salvos anteriormente continuam fixos. As invocações temporárias duram 30 rodadas por padrão. Os rituais dos níveis 4, 6 e 9 permanecem até a morte do sacerdote ou do Enviado.
- **Proteção Celestial** traz os Enviados dos tipos III, IV e V de acordo com o nível e os ajustes do FX. Ao encerrar a oração, os Enviados voltam ao seu plano.

Para cópias antigas com automação própria, abra **Atualizar magias** e revise apenas as cópias que deseja substituir. A instalação não altera as fichas existentes.

Testado com sacerdote de Ganis no Laboratório de Magias do Foundry VTT 14, nos sete níveis de Apelo e nos quatro de Proteção Celestial.

## 1.6.2 — Seleção em massa na prévia das magias

No Foundry VTT 14, entre como mestre e abra **Configurações → Tagmar Efeitos Mágicos → Atualizar magias**. A instalação não modifica as fichas. Não é preciso excluir pastas nem importar os compêndios novamente.

1. Use a busca e os filtros para definir quais fichas e magias aparecem. **Selecionar todas** marca as que têm atualização disponível no filtro, inclusive cópias repetidas, magias de nível zero e FX personalizados. Quando houver versões ambíguas, abra o nome da magia e escolha a versão do compêndio.
2. Escolha **Atualizar somente automações** para preservar texto e visual. Magias incompatíveis com esse modo são desmarcadas. Para substituir também os dados e o visual pelos do compêndio, escolha **Atualizar magias completas**. Os dois comandos afetam todas as marcadas, mesmo as que ficaram fora do filtro. Você pode ajustar cada linha antes de aplicar.
3. Confira **Revisar seleção** e clique em **Aplicar**. Níveis, custos e favoritos são preservados. **Desfazer último lote** usa o histórico deste navegador, para o mesmo mestre e mundo.

Guarde um backup do mundo antes de atualizar em massa. Se precisar mudar de modo depois de uma desmarcação, use **Selecionar todas** novamente para incluir as magias desejadas.

## 1.6.1 — Atualizar magias nas fichas

O mestre pode comparar as magias dos personagens e NPCs com as dos compêndios e escolher quais atualizar. A instalação por si só não altera as fichas.

1. Faça um backup do mundo. Na configuração do Foundry VTT 14, atualize **Tagmar Efeitos Mágicos** para **1.6.1**. Mantenha o sistema Tagmar XXX a partir da rc.81 ou Tagmar 3ER Oficial a partir da official.65.
2. Entre como mestre e abra **Configurações → Tagmar Efeitos Mágicos → Atualizar magias**. Filtre por ficha ou nome da magia. Clique no nome para comparar os textos e os níveis disponíveis.
3. Escolha **Só automação** para substituir as regras locais preservando texto e visual compatíveis, **Magia completa** para incluir os dados e o visual do compêndio ou **Manter como está** para preservar a cópia. A seleção automática ignora duplicatas, magias de nível zero e textos incompatíveis.
4. Confira **Revisar seleção** antes de aplicar. Nível aprendido, custo e favoritos são preservados. Revise com cuidado as magias com FX personalizados.

**Desfazer último lote** usa o histórico dos cinco últimos lotes, guardado no mesmo navegador e endereço do Foundry, por mestre e mundo. Limpar os dados do navegador apaga esse histórico. Se houver conflito com uma edição posterior, a ferramenta preserva a magia e informa a pendência.

## 1.5.4 — escolhas orientadas para Licantropia Lupina

A evocação de Licantropia Lupina agora usa um seletor para o estado inicial
(Calma ou Ameaça). A situação que pode provocar o frenesi e os vínculos afetivos
ficam em campos separados, disponíveis para a mestragem. As instruções da magia
também aparecem divididas por etapa. A regra de frenesi não muda.

## Prévia 1.5.3 — personalização visual por magia

O FX de cada magia agora oferece um painel simples para escolher a animação e
definir se ela será breve ou acompanhará a duração da magia. As opções antigas
de configuração ficam recolhidas em “Configuração avançada da magia e do FX”.
Ativar o visual também o vincula ao uso da magia. A escolha não altera a
automação das regras, como Karma, RM, dano ou condições.

Compatível com Tagmar XXX e Tagmar 3ER Oficial no Foundry VTT 14. Para receber as automações desta versão, atualize também o sistema da mesa.

## Prévia 1.5.2 — FX nos ataques

Na aba Combate, espadas ganham um corte, arcos disparam flechas e magias de
ataque usam um projétil e um impacto temáticos. Marque um alvo para a trajetória
do disparo e o impacto. Branco e falha crítica deixam o ataque passar ao lado.
A rolagem nativa, a munição e o fluxo de dano continuam a cargo do sistema.


## Prévia 1.5.2 — magias dos compêndios

Esta prévia inclui suporte ao Tagmar XXX e ao Tagmar 3ER Oficial no Foundry V14.
Os pacotes de compêndios adicionam configurações FX por magia. As fichas podem
ser usadas com o módulo desativado. Ative Sequencer e JB2A para animações e
Tagmar Calendário para contadores no tempo do jogo.

O aviso de duração aparece na ficha do evocador. Ele registra o prazo e não
aplica dano, bônus, resistência nem condição ao alvo. Magias instantâneas,
permanentes, variáveis ou condicionais mantêm a regra na configuração e podem
ser ajustadas na mesa. Um visual genérico é usado quando falta uma associação
temática segura.

Os itens já importados antes da atualização retêm sua configuração. As
pré-configurações acompanham as novas importações do compêndio.

## Bônus temporários nas magias

## Áreas persistentes e organização do FX

- Corrigida a identificação de entrada e saída da área: novo teste na entrada/reentrada, sem disparar RM ao sair.
- Invisibilidade passa para Animação — JB2A, preservando a configuração e o funcionamento sem dependência de uma animação escolhida.
- Preservados bônus temporários, duração, EH/EF e suas regras de expiração da versão 1.5.0.

Módulo exclusivo do Tagmar XXX. Compatibilidade: Foundry VTT 14.370.

- Em FX → Resolução e dano, escolha Dano ou Bônus temporários. As alternativas são exclusivas.
- Adicionar bônus permite várias linhas de atributos, recursos, defesa, resistências, velocidade e ajustes de combate/habilidades.
- EH e EF temporárias somam ao valor atual, preservando o máximo normal. O dano consome a reserva primeiro; cura não reabastece a reserva gasta.
- Ao expirar, resistir ou remover o efeito, somente o excesso acima do máximo normal é retirado. Exemplo: máximo 20, atual 26 → 20; atual 16 → 16. Reservas independentes ainda ativas conservam seu prazo.
- A mesma magia não acumula bônus a cada turno. Renovar substitui a reserva restante da mesma fonte.
- Nome, duração restante e saldos ficam na aba Efeitos. Testar continua mostrando somente o visual.
- Correção do recálculo de bônus em atores do Foundry V14, incluindo personagens por pontos, por sorteio e PNJs.

Atualize primeiro o sistema Tagmar XXX e depois o módulo Tagmar Efeitos Mágicos. Compatibilidade verificada: Foundry VTT 14.370. As configurações continuam sendo escolhidas pela mesa; nenhum compêndio é reconfigurado automaticamente. O módulo permanece exclusivo do XXX.

## Invisibilidade com duração

Em **FX → Animação — JB2A**, marque **Tornar o destinatário invisível** e informe a duração. A invisibilidade funciona mesmo sem JB2A ou sem animação ativada. Salve e use a magia. O Foundry aplica sua condição nativa de invisibilidade ao destinatário, conforme a resolução configurada; a aba **Efeitos** mostra a duração restante.

Expirar, desativar ou remover o efeito retira essa fonte da condição. Fontes independentes são preservadas. Compatível com a RM inicial/por turno e a permanência configurada em área.

A cena precisa de **Visão dos tokens**. Mestre, controle do próprio token e sentidos especiais seguem a visibilidade nativa. Não altera ocultação manual, permissões ou luz própria. Atacar não encerra a condição automaticamente. JB2A é opcional e **Testar** continua mostrando apenas visuais.

Exclusivo do Tagmar XXX. Nenhuma alteração de compêndios ou configuração automática de magias. Compatibilidade verificada com Foundry VTT **14.370**.

> Versão atual XXX/V14: **1.5.0**. Consulte [GUIA-XXX.md](GUIA-XXX.md) para instalar, configurar e usar. As instruções abaixo são as originais do módulo legado.

# Token Magic FX -> Efeitos Mágicos Tagmar

### Foundry VTT 14.370 — 05/11/2026

Compatibilidade verificada com Foundry VTT 14.370. O fim de uma transformação ou invocação fecha fichas temporárias e remove referências aos efeitos antigos antes que o Foundry tente gravá-los.

![](page/token-magic.gif)
## Módulo para sistema Tagmar RPG no Foundry Vtt
### Esse módulo depende do [Token Magic FX](https://foundryvtt.com/packages/tokenmagic) e do sistema [Tagmar RPG](https://foundryvtt.com/packages/tagmar) para funcionar.
Adiciona nos itens de Tecnicas de Combate e Magia, a possíbilidade de adicionar filtros FX que serão executados no token sempre que os mesmos são rolados. Para remover os filtros de efeitos basta usar a macro "00 - A - Delete filters on Selected" que vem no compêndio do módulo **Token Magic FX**, ou na ficha de Personagem foi adicionado um ícone ao lado das caixas de busca, nas abas de Combate e Magia.

#### Instalação:
Copiar o link (https://raw.githubusercontent.com/marcoswalker/tagmar-token-fx/master/module.json) e colar na caixa manifest ao instalar módulo no Foundry Vtt. Lembrando que as dependências devem ser instaladas. Depois é só ativar os dois módulos dentro do mundo.

#### Agradecimento (Thanks)
Muito obrigado ao **SecretFire** por desenvolver o **Token Magic FX**.
Many thanks to **SecretFire** for developing the **Token Magic FX**.

#### Criar novos Pressets
Para criar novos pressets bastar preencher a variável "params" e trocar o nome do presset dentro da variável "presetDef" em "name". Depois basta executar apenas uma vez como um macro.
~~~javascript
let params = [];
 
 
let presetDef =
{
    name: "Nome do Presset",
    library: "tmfx-template"
};
TokenMagic.addPreset(presetDef, params);
~~~


#### Deletar Pressets existentes
Para deletar um presset basta mudar o "Nome do Presset" e executar apenas uma vez como uma macro.
~~~javascript
TokenMagic.deletePreset({name:"Nome do Presset",library:"tmfx-template"});
~~~

#### Presset para Metamorphose
Escolha entre os nove tipos e preencha o número referente em "transitionType", mude o endereço da imagem em "targetImagePath", escolha um ID (nome único, sem acento, sem espaço) em "polymorphFilterId" e mude "name" dentro de "presetDef". Basta executar apenas uma vez a macro que fica cadastrado nos Pressets.
~~~javascript
// There is 9 types of metamorphose
// 1 - Simple transition
// 2 - Dreamy
// 3 - Twist
// 4 - Water drop
// 5 - TV Noise
// 6 - Morphing
// 7 - Take off/Put on you disguise!
// 8 - Wind
// 9 - Hologram
 
let transitionType = 6; // Escolhe o tipo de transição aqui, referente aos números de cima
 
let targetImagePath = "icons/svg/mystery-man.svg"; // Troca o endereço da imagem aqui.
 
let polymorphFilterId = "transformaMystery"; // Escolhe um nome ID( único, sem espaços, sem acentos )
 
let params =
[{
    filterType: "polymorph",
    filterId: polymorphFilterId,
    type: transitionType,
    padding: 70,
    magnify: 1,
    imagePath: targetImagePath,
    animated:
    {
        progress:
        {
            active: true,
            animType: "halfCosOscillation",
            val1: 0,
            val2: 100,
            loops: 1,
            loopDuration: 1000
        }
    }
}];
 
let presetDef =
{
    name: "Transforma Mystery Man", // Troca o nome aqui ( nome apresentável )
    library: "tmfx-template"
};
TokenMagic.addPreset(presetDef, params);
~~~


## Bônus temporários por magia

Em **Resolução e dano → Resultado**, escolha **Dano** ou **Bônus temporários**. As alternativas são exclusivas. No modo Bônus, clique em **Adicionar bônus**, escolha o atributo/recurso e informe o valor. É possível adicionar, editar e remover várias linhas na mesma magia.

- **EH e EF temporárias:** somam à quantidade atual sem elevar o máximo normal. Dano que atinge esse recurso consome primeiro a reserva. Cura não reabastece a reserva consumida. Expirar, resistir ou remover o efeito retira somente o excesso acima do máximo normal. Pontos que cabem nesse máximo permanecem. Outras reservas ainda ativas conservam seu próprio prazo.
- **INT, AUR, CAR, FOR, FIS, AGI e PER:** usam os efeitos nativos da ficha. Os valores seguem a mesma interpretação dos itens Efeito, não representam novos pontos comprados.
- **Absorção máxima, defesa, Karma máximo, VB, RF e RM:** ajustes durante o prazo da magia; aumentar um máximo não preenche o recurso atual.
- **Combate e habilidades:** ajustes em colunas, com valores positivos ou negativos.

Defina o prazo em **Duração / aviso na ficha**, salve e use o item. O botão **Testar** continua sendo apenas uma prévia visual. A aba **Efeitos** mostra o nome, o tempo restante e os saldos de EH/EF. Ao encerrar, com máximo 20 e atual 26, fica 20; com atual 16, continua 16. Remover o aviso encerra os bônus ligados àquela magia, preservando efeitos independentes.

Repetir a RM não acumula ajustes nem reabastece EH/EF. Um novo uso da mesma magia renova o prazo e substitui a reserva restante; outras magias permanecem independentes. Esta prévia inclui pequenos ajustes no sistema XXX para preservar as reservas ao recalcular a ficha. Não altera o sistema Oficial nem os compêndios.

