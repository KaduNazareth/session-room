<p align="center">
  <img src="docs/images/banner.png" alt="session-room: sessões que conversam entre si e uma equipe de agentes que segue ordens" width="900">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/vers%C3%A3o-0.4.0-6f42c1" alt="Versão 0.4.0">
  <img src="https://img.shields.io/badge/testes-30%20passando-2ea44f" alt="30 testes passando">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licen%C3%A7a-MIT-orange" alt="Licença MIT"></a>
  <img src="https://img.shields.io/badge/para-Claude%20Code-d97757" alt="Para Claude Code">
  <img src="https://img.shields.io/badge/testado%20no-Windows%2011-0078d4" alt="Testado no Windows 11">
  <a href="https://github.com/KaduNazareth/session-room/stargazers"><img src="https://img.shields.io/github/stars/KaduNazareth/session-room?style=social" alt="Estrelas"></a>
</p>

<p align="center"><a href="README.md">English</a> · <b>Português</b></p>

Um painel lateral para o [Claude Code](https://code.claude.com) com dois trabalhos.

**Sessões.** O Claude Code já permite que uma sessão mande mensagem para outra. O `session-room` mostra quais sessões estão ao alcance deixa você **ler o que elas dizem umas às outras** e decidir quais podem conversar, colocando-as numa **sala**.

**Equipe.** Monte uma equipe pequena de agentes com hierarquia, dê a cada um uma função, uma versão exata de modelo e um nível de esforço, mande ordens a um líder e leia os resultados no mesmo painel. Cada agente ganha um robô em pixel art que muda com a função, com o modelo e com o que ele está fazendo. Cada sessão também ganha o seu.

É um [mod](https://code.claude.com/docs/en/plugins/mods/overview): roda dentro do Claude Code, desenha o painel e intercepta as mensagens que circulam entre sessões e agentes. Sem servidor, sem conta, sem chamadas de rede.

<p align="center"><img src="docs/images/robots.png" alt="Cada função em cada modelo: o formato segue o trabalho, a cor e o acessório seguem o modelo" width="860"></p>

<p align="center"><sub>Os seis robôs do banner são uma ilustração. Os de cima são os robôs que o mod realmente desenha.</sub></p>

## Índice

[Conversas](#conversas) · [A sala](#a-sala) · [A equipe](#a-equipe) · [Ordens e resultados](#ordens-e-resultados) · [Modo líder](#modo-líder) · [Instalação](#instalação) · [Comandos](#comandos) · [Como funciona](#como-funciona) · [Limites, sem enfeite](#limites-sem-enfeite) · [Desenvolver e testar](#desenvolver-e-testar)

## Conversas

<p align="center"><img src="docs/images/conversations.png" alt="A aba Sessões com a lista de conversas, e uma delas aberta com as mensagens" width="860"></p>

A lista **Conversas**, na aba **Sessões**, mostra toda conversa entre sessões que têm o mod, inclusive aquelas de que esta sessão não participa. A mais recente vem primeiro, e um `●` marca o que chegou desde a última vez que você olhou.

- **Ver** abre a conversa: quem disse o quê, quando, e o que não foi entregue. Mensagens longas se abrem com **Ver tudo**. Uma mensagem que chega enquanto você lê espera no botão **Mostrar novas**, para o texto não sair do lugar.
- **Escrever** manda uma mensagem sua para qualquer um dos lados, ou para qualquer sessão pelo botão **Conversar** na linha dela. Ela sai como mensagem desta sessão e obedece à sala.
- **Apagar histórico** apaga as conversas guardadas, depois de perguntar uma vez.
- No terminal, `/sessoes conversas Nome` imprime a mesma coisa.

Cada sessão guarda suas últimas 40 mensagens, com até 1.500 caracteres cada. Sessões paradas há 7 dias saem do histórico.

Cada sessão também tem um robô próprio, escolhido pela própria sessão, então continua o mesmo quando ela reinicia, para você reconhecê-la de relance. O formato do robô de uma sessão não quer dizer nada: só o do agente segue a função.

<p align="center"><sub>A imagem é o painel do próprio mod com conversas inventadas, desenhado fora do app. No Claude Code, cores e espaços seguem o seu tema.</sub></p>

## A sala

<p align="center"><img src="docs/images/room.png" alt="Três sessões dentro de uma sala tracejada conversam entre si, e uma quarta, fora dela, é recusada" width="860"></p>

A aba **Sessões** lista as sessões do Claude Code na sua máquina que esta sessão consegue alcançar, em dois grupos: **Sala**, no topo, e **Fora da sala**. **Pôr na sala** move a sessão para o cartão da sala, e **Tirar da sala** a devolve.

- **Sala desligada** (o padrão): nada muda. Toda sessão pode mandar mensagem para qualquer outra, como o Claude Code permite.
- **Sala ligada**: uma sessão só pode mandar mensagem para outra que também esteja na sala. Uma mensagem para qualquer outra é recusada, e o modelo que tentou recebe o motivo.
- Uma mensagem recusada aparece em **Conversas** como não entregue.

A sala é guardada uma vez e vale para todas as sessões que carregaram o mod. Cada sessão aparece com o título que tem no Claude Code: ao renomeá-la, o painel acompanha em segundos, inclusive nas conversas antigas. Uma sessão com o mod continua na sala quando reinicia.

## A equipe

<p align="center"><img src="docs/images/hierarchy.png" alt="Um líder no topo, três agentes abaixo dele e mais dois sob o primeiro" width="860"></p>

A aba **Equipe** monta uma árvore de agentes. Escolha o chefe com **Selecionar**, aperte **Novo agente**, preencha o formulário e aperte **Criar agente**.

| Campo | O que faz |
|---|---|
| Nome | O nome do agente. Opcional. O Claude Code só aceita letras, números, `_` e `-`, então `Força 1` vira `Forca-1`. Nome vazio usa a função. Nome repetido ganha `-2`. |
| Função | O papel. Define as instruções com que o agente começa e o formato do robô. |
| Modelo, Versão | A família do modelo e a versão exata. |
| Esforço | O nível de esforço, ou o padrão do modelo. |
| Escopo | Um escopo fixo opcional. Vazio significa que o agente segue só as ordens do chefe. |

### Funções

| Função | Palavra no comando | Robô | Instrução em uma linha |
|---|---|---|---|
| Líder | `lider`, `lead` | capa e estrela no peito | coordenar, delegar e juntar os resultados |
| Pesquisador | `pesquisador`, `research` | drone flutuante, uma lente grande | investigar e resumir com precisão |
| Construtor | `construtor`, `build` | capacete, esteiras, faixas de segurança | implementar o que foi pedido |
| Revisor | `revisor`, `review` | cabeça de tela, gravata-borboleta, checklist | revisar o trabalho dos outros e apontar problemas concretos |
| Redator | `redator`, `write` | caderno com um lápis | escrever textos claros e diretos |
| Testador | `testador`, `test` | frasco de líquido borbulhante | testar, tentar quebrar e reportar o que falhou |

### Modelos, versões e esforço

A lista vem da relação de modelos publicada pela API do Claude, conferida em 23/12/2026.

| Família | Versões | Acessório no robô |
|---|---|---|
| Fable | 5.2, 5.1, 5.0 | halo |
| Opus | 5.6, 5.5, 5.0 | coroa |
| Sonnet | 5.6, 5.5, 5.0 | óculos |
| Haiku | 5.5 | boné |

Os olhos seguem o estado: piscam enquanto o agente trabalha, sorriem quando ele termina e fecham quando ele sai.

O esforço é `low`, `medium`, `high`, `xhigh` ou `max`. Um modelo pode limitá-lo.

A chamada de criar agente que o Claude Code oferece a um mod só aceita os apelidos `sonnet`, `opus`, `haiku` e `fable`, e não define esforço. Já a definição de um tipo de agente aceita o id exato do modelo e o esforço. Por isso o `session-room` registra um tipo de agente por modelo e esforço, e cria o agente a partir dele. Se isso for recusado, o agente ainda nasce no tipo comum, e o painel avisa que a versão e o esforço **não** foram aplicados, com o motivo.

### A regra

Uma chave escolhe quem pode mandar mensagem a quem dentro da equipe:

- **Hierarquia**: o agente fala só com o chefe e com os subordinados.
- **Livre**: qualquer agente fala com qualquer agente.

A regra vale para toda mensagem que um agente envia. A que a quebra é recusada, e o agente é avisado de com quem pode falar.

## Ordens e resultados

Selecione um agente, escreva no campo **Ordem** e aperte **Enviar ordem**. O agente recebe, delega partes aos subordinados com `SendMessage` e reporta o resultado completo ao chefe. O líder reporta à sessão principal, e o relatório aparece em **Resultados**, ao lado do feed **Conversa da equipe**, que mostra quem falou com quem.

Também dá pra usar o comando: `/equipe ordem Nome | o que ele deve fazer`.

## Modo líder

Ligue **Líder** e a sessão em que você está digitando vira a líder. A cada turno ela recebe, no prompt do sistema, quem são os agentes, pra que serve cada um e como comandá-los. Quando você pede algo que dá pra dividir, ela delega ao agente certo, confere o que volta e entrega o resultado já junto.

O texto que ela recebe lista nomes, funções, modelos, esforços e escopos, e nada que mude a cada turno, então o cache do prompt não é invalidado toda vez. Ele manda a sessão resolver sozinha as tarefas simples, porque cada agente gasta tokens seus.

Você pode entregar ao líder um agente que já existe com **Passar ao líder**, ou com `/equipe mover Nome |`.

## Instalação

No prompt de uma sessão de terminal:

```
/plugin install session-room --marketplace KaduNazareth/session-room
```

Responda `y` para adicionar o marketplace e escolha um escopo. Em um shell:

```bash
claude plugin install session-room --marketplace KaduNazareth/session-room
```

No app desktop, onde o `/plugin` não roda: clique em **+** ao lado da caixa de texto, depois em **Plugins**, **Add marketplace** com `KaduNazareth/session-room`, e então **Add plugin**.

Depois, abra uma sessão nova ou rode `/reload-plugins`. Abra o painel com `/equipe` ou `/sessoes`.

**Requisitos**

- Claude Code 2.1.287 ou mais novo, a versão que introduziu os mods.
- Para a sala, a troca de mensagens entre sessões: 2.1.224 ou mais novo no macOS e no Linux, 2.1.234 ou mais novo no Windows nativo. Leia antes [Cross-session messaging](https://code.claude.com/docs/en/cross-session-messaging).
- O mod só vê e comanda sessões da mesma máquina e do mesmo usuário.

Para remover: `claude plugin uninstall session-room`.

## Comandos

| Comando | O que faz |
|---|---|
| `/equipe` | Abre a aba Equipe e imprime a árvore |
| `/equipe criar Nome \| função \| modelo \| chefe \| escopo` | Cria um agente. `modelo` aceita palavras como `fable 5.2 high`, `opus`, `sonnet 5` ou `haiku low`. Deixe `chefe` vazio para a sessão principal |
| `/equipe ordem Nome \| texto` | Manda uma ordem a um agente |
| `/equipe mover Nome \| chefe` | Dá um novo chefe a um agente. Chefe vazio é a sessão principal. Ciclos são recusados |
| `/equipe remover Nome` | Tira um agente e todos sob ele da árvore |
| `/equipe regra livre` ou `hierarquia` | Define a regra da equipe |
| `/equipe lider ligar` ou `desligar` | Liga ou desliga o modo líder |
| `/equipe info` | Mostra a versão em execução, a superfície em que o painel foi desenhado e se os robôs aparecem |
| `/sessoes` | Abre a aba Sessões |
| `/sessoes ligar`, `desligar` | Liga ou desliga a sala |
| `/sessoes add Nome`, `rm Nome`, `limpar` | Adiciona, remove ou esvazia as sessões da sala |
| `/sessoes conversas`, `conversas Nome` | Lista as conversas entre sessões, ou imprime as daquela sessão |
| `/sessoes apagar` | Apaga na hora as conversas guardadas, sem perguntar |

Atalhos do painel: `e` e `t` trocam de aba, `l` líder, `o` enviar ordem, `n` novo agente, `c` criar, `s` sala, `r` atualizar, `v` voltar de uma conversa.

## Como funciona

| Gancho | O que faz |
|---|---|
| `ui.render` | Desenha o painel. Os robôs são SVG nas superfícies desktop, editor e celular, e um rosto em texto no terminal |
| `session.send` | Confere toda mensagem que sai de uma sessão ou de um agente contra a sala e a regra da equipe, e recusa as que as quebram. Se a própria checagem falhar com a sala ligada, a mensagem é recusada, nunca liberada |
| `session.receive` | Guarda mensagens que chegam de outras sessões. O nome do remetente é o que a mensagem declara: serve para um histórico, não para uma trava, então nunca bloqueia |
| `prompt.compose` | Acrescenta a lista de agentes ao prompt do sistema da sessão principal quando o modo líder está ligado |
| `command.run` | Atende `/equipe` e `/sessoes` |

Tudo fica no armazenamento JSON do próprio plugin, na sua máquina. A sala é compartilhada por todas as sessões. Uma equipe pertence à sessão que a criou. As conversas entre sessões ficam em texto puro, até 1.500 caracteres por mensagem, onde toda sessão com o mod consegue lê-las. A conversa da equipe guarda até 800. Tudo fica na sua máquina.

Não faz nenhuma requisição de rede e não tem telemetria. Lê a lista de sessões alcançáveis do jeito que o próprio Claude Code a imprime e cria agentes com a chamada de criação do próprio Claude Code.

## Limites, sem enfeite

- **Usado de verdade no Windows 11, nativo, na aba Code do app desktop.** A suíte de testes também desenha o painel na superfície de terminal, mas ninguém o usou lá na mão. macOS e Linux deveriam funcionar, já que tudo passa pela API de mods, mas não foram testados.
- **O esforço foi verificado em testes, ainda não numa execução ao vivo longa.** A versão exata do modelo foi confirmada pelo registro da conversa de um agente. O caminho do esforço é coberto pela suíte e pelo plano de reserva que avisa quando ele não foi aplicado.
- **A lista de modelos é uma tabela fixa** em `hooks/avatar.ts` (`CATALOG`). Quando sair um modelo novo, acrescente-o ali.
- **Uma conversa só aparece se um dos lados tiver o mod.** Duas sessões sem ele, ou ainda numa versão antiga, não deixam rastro. Quando só quem recebe tem o mod, o nome mostrado é o que a mensagem declara.
- **A posição da rolagem não foi conferida na mão no app desktop.** O kit de testes não executa a chamada de rolagem de um mod. O resto do painel é coberto por testes e imagens.
- **A sala bloqueia o que uma sessão envia.** Quem recebe não consegue identificar o remetente, então uma sessão sem o mod não é obrigada a respeitar a sala. Com a sala ligada, um endereço do app desktop (`local_…`) que o mod não consiga ligar a uma sessão é recusado: abra essa sessão uma vez com esta versão para ela ser reconhecida. Uma mensagem enviada por outra ferramenta, como as ferramentas de sessão do próprio app, pode não passar pela sala.
- **Remover um agente o tira da árvore.** Não interrompe um que esteja trabalhando. Ele termina sozinho.
- **Um agente gasta tokens** a cada vez que recebe algo. Um agente parado não gasta nada.
- **Os agentes são subagentes da sessão que os criou.** Não são sessões novas do app desktop.

## Desenvolver e testar

```
session-room/
├── .claude-plugin/        plugin.json e marketplace.json
├── hooks/
│   ├── register.tsx       os ganchos e o painel
│   ├── people.ts          quem é cada sessão, mesmo após reiniciar ou mudar de nome
│   ├── talks.ts           conversas entre sessões
│   ├── team.ts            hierarquia, regras, prompts
│   ├── avatar.ts          funções, catálogo de modelos, rostos
│   └── sprites.ts         os robôs em pixel art, desenhados em SVG
├── types/index.d.ts       o contrato de estado do plugin
├── tests/                 a suíte de QA (30 testes)
└── docs/images/           as imagens deste README
```

```bash
claude plugin validate .
claude plugin test .
```

Para testar uma mudança sem instalar: `claude --plugin-dir .`

As imagens em `docs/images` são geradas pelo próprio código dos robôs do mod, menos o banner e o cartão social. Você pode trocar qualquer uma por arte sua, com o mesmo nome de arquivo.

## Licença

[MIT](LICENSE)
