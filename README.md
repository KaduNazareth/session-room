<p align="center">
  <img src="docs/images/banner.png" alt="session-room: sessions that talk to each other, and a team of agents that follows orders" width="900">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.4.0-6f42c1" alt="Version 0.4.0">
  <img src="https://img.shields.io/badge/tests-30%20passing-2ea44f" alt="30 tests passing">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-orange" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/for-Claude%20Code-d97757" alt="For Claude Code">
  <img src="https://img.shields.io/badge/tested%20on-Windows%2011-0078d4" alt="Tested on Windows 11">
  <a href="https://github.com/KaduNazareth/session-room/stargazers"><img src="https://img.shields.io/github/stars/KaduNazareth/session-room?style=social" alt="Stars"></a>
</p>

<p align="center"><b>English</b> · <a href="README.pt-BR.md">Português</a></p>

A side pane for [Claude Code](https://code.claude.com) with two jobs.

**Sessions.** Claude Code can already let one session message another. `session-room` shows you which sessions are reachable, lets you **read what they say to each other**, and lets you decide which of them may talk, by putting them in a **room**.

**Team.** Build a small team of agents with a hierarchy, give each one a role, an exact model version and an effort level, send orders to a leader, and read the results in the same pane. Every agent gets a pixel robot that changes with its role, its model and what it is doing. Every session gets one too.

It is a [mod](https://code.claude.com/docs/en/plugins/mods/overview): it runs inside Claude Code, draws the pane, and hooks the messages that move between sessions and agents. No server, no account, no network calls.

> The interface and the slash commands are in Brazilian Portuguese for now. The README explains every label.

<p align="center"><img src="docs/images/robots.png" alt="Every role on every model: the shape follows the job, the colour and the accessory follow the model" width="860"></p>

<p align="center"><sub>The six robots in the banner are an illustration. The ones above are the robots the mod really draws.</sub></p>

## Contents

[Conversations](#conversations) · [The room](#the-room) · [The team](#the-team) · [Orders and results](#orders-and-results) · [Leader mode](#leader-mode) · [Install](#install) · [Commands](#commands) · [How it works](#how-it-works) · [Honest limits](#honest-limits) · [Develop and test](#develop-and-test)

## Conversations

<p align="center"><img src="docs/images/conversations.png" alt="The Sessions tab with a list of conversations, and one of them open with its messages" width="860"></p>

The **Conversas** list in the **Sessões** tab shows every conversation between sessions that have the mod, including the ones this session takes no part in. The latest comes first, and a `●` marks what is new since you last looked.

- **Ver** opens a conversation: who said what, when, and what was not delivered. Long messages unfold with **Ver tudo**. A message that arrives while you read waits behind **Mostrar novas**, so the text does not move under you.
- **Escrever** sends a message of your own to either side, or to any session with **Conversar** on its row. It goes out as this session's message and obeys the room.
- **Apagar histórico** deletes the stored conversations, after asking once.
- In a terminal, `/sessoes conversas Name` prints the same thing.

Each session keeps its last 40 messages, up to 1,500 characters each. Sessions quiet for 7 days are dropped.

Each session also has its own robot, picked from the session itself, so it stays the same after a restart and you can tell them apart at a glance. The shape of a session's robot means nothing: only an agent's shape follows its role.

<p align="center"><sub>The picture is the mod's own pane with made-up conversations, drawn outside the app. Colours and spacing in Claude Code follow your theme.</sub></p>

## The room

<p align="center"><img src="docs/images/room.png" alt="Three sessions inside a dashed room talk to each other, a fourth outside it is refused" width="860"></p>

The **Sessions** tab lists the Claude Code sessions on your machine that this session can reach, in two groups: **Sala** (the room), at the top, and **Fora da sala** (outside it). **Pôr na sala** moves a session into the room's card and **Tirar da sala** moves it back.

- **Room off** (the default): nothing changes. Every session can message every other, as Claude Code allows.
- **Room on**: a session can only message a session that is also in the room. A message to anyone else is refused, and the model that tried is told why.
- A refused message shows up in **Conversas** as not delivered.

The room is stored once and shared by every session that has the mod loaded. A session is shown under the title it has in Claude Code: rename it and the pane, old conversations included, follows within seconds. A session that has the mod stays in the room when it restarts.

## The team

<p align="center"><img src="docs/images/hierarchy.png" alt="One leader at the top, three agents below it and two more under the first" width="860"></p>

The **Equipe** (team) tab builds a tree of agents. Pick a parent with **Selecionar**, press **Novo agente**, fill in the form and press **Criar agente**.

| Field | What it does |
|---|---|
| Nome | The agent's name. Optional. Claude Code only accepts letters, digits, `_` and `-`, so `Força 1` becomes `Forca-1`. An empty name uses the role. A repeated name gets `-2`. |
| Função | The role. It sets the instructions the agent starts with and the shape of its robot. |
| Modelo, Versão | The model family and the exact version. |
| Esforço | The effort level, or the model's own default. |
| Escopo | An optional fixed scope. Empty means the agent follows only its boss's orders. |

### Roles

| Role | Command word | Robot | Instruction in one line |
|---|---|---|---|
| Líder | `lider`, `lead` | cape and a star on the chest | coordinate, delegate, join the results |
| Pesquisador | `pesquisador`, `research` | hovering drone, one big lens | investigate and summarise with precision |
| Construtor | `construtor`, `build` | hard hat, treads, hazard stripes | implement what was asked |
| Revisor | `revisor`, `review` | screen head, bow tie, checklist | review other people's work and name concrete problems |
| Redator | `redator`, `write` | notebook with a pencil | write clear, direct text |
| Testador | `testador`, `test` | flask of bubbling liquid | test, try to break it, report what failed |

### Models, versions and effort

The list comes from the Claude API's published model list, checked on 2026-12-23.

| Family | Versions | Accessory on the robot |
|---|---|---|
| Fable | 5.2, 5.1, 5.0 | halo |
| Opus | 5.6, 5.5, 5.0 | crown |
| Sonnet | 5.6, 5.5, 5.0 | glasses |
| Haiku | 5.5 | cap |

The eyes follow the state: they blink while the agent works, smile when it is done and close when it is gone.

Effort is `low`, `medium`, `high`, `xhigh` or `max`. A model may cap it.

The spawn call Claude Code gives a mod only takes the aliases `sonnet`, `opus`, `haiku` and `fable`, and sets no effort. An agent type's definition does take an exact model id and an effort. So `session-room` registers one agent type per model and effort, and creates the agent from it. If that is refused, the agent still starts on the plain type and the pane tells you that the version and effort were **not** applied, with the reason.

### The rule

A switch picks who may message whom inside the team:

- **Hierarquia** (hierarchy): an agent talks only to its boss and its subordinates.
- **Livre** (free): any agent talks to any agent.

The rule is enforced on every message an agent sends. A message that breaks it is refused, and the agent is told who it may talk to.

## Orders and results

Select an agent, write in the **Ordem** (order) box and press **Enviar ordem** (send order). The agent receives it, delegates parts to its subordinates with `SendMessage`, and reports the full result to its boss. A leader reports to the main session, and the report shows up under **Resultados** (results), next to the **Conversa da equipe** (team conversation) feed of who messaged whom.

You can also use the command: `/equipe ordem Name | what it should do`.

## Leader mode

Turn on **Líder** and the session you are typing in becomes the leader. On every turn it is told, in its system prompt, who its agents are, what each one is for, and how to command them. When you ask for something that can be split, it delegates to the right agent, checks what comes back, and hands you the joined result.

The text it receives lists names, roles, models, efforts and scopes, and nothing that changes every turn, so the prompt cache is not voided each time. It tells the session to do simple tasks itself, because every agent spends your tokens.

You can hand an agent that already exists to the leader with **Passar ao líder**, or with `/equipe mover Name |`.

## Install

At the prompt of a terminal session:

```
/plugin install session-room --marketplace KaduNazareth/session-room
```

Answer `y` to add the marketplace, then choose a scope. From a shell:

```bash
claude plugin install session-room --marketplace KaduNazareth/session-room
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `KaduNazareth/session-room`, then **Add plugin**.

Then start a new session, or run `/reload-plugins`. Open the pane with `/equipe` or `/sessoes`.

**Requirements**

- Claude Code 2.1.287 or newer, the release that introduced mods.
- For the room, cross-session messaging: 2.1.224 or newer on macOS and Linux, 2.1.234 or newer on native Windows. Read [Cross-session messaging](https://code.claude.com/docs/en/cross-session-messaging) first.
- The mod can only see and command sessions on the same machine and under the same user.

To remove it: `claude plugin uninstall session-room`.

## Commands

| Command | What it does |
|---|---|
| `/equipe` | Opens the Equipe tab and prints the tree |
| `/equipe criar Name \| role \| model \| boss \| scope` | Creates an agent. `model` takes words such as `fable 5.2 high`, `opus`, `sonnet 5` or `haiku low`. Leave `boss` empty for the main session |
| `/equipe ordem Name \| text` | Sends an order to an agent |
| `/equipe mover Name \| boss` | Gives an agent a new boss. An empty boss means the main session. Cycles are refused |
| `/equipe remover Name` | Takes an agent and everyone under it out of the tree |
| `/equipe regra livre` or `hierarquia` | Sets the team rule |
| `/equipe lider ligar` or `desligar` | Turns leader mode on or off |
| `/equipe info` | Shows the running version, the surface the pane was drawn on, and whether robots are drawn |
| `/sessoes` | Opens the Sessões tab |
| `/sessoes ligar`, `desligar` | Turns the room on or off |
| `/sessoes add Name`, `rm Name`, `limpar` | Adds, removes or clears the sessions in the room |
| `/sessoes conversas`, `conversas Name` | Lists the conversations between sessions, or prints the ones with that session |
| `/sessoes apagar` | Deletes the stored conversations at once, without asking |

Pane shortcuts: `e` and `t` switch tabs, `l` leader, `o` send order, `n` new agent, `c` create, `s` room, `r` refresh, `v` back from a conversation.

## How it works

| Hook | What it does |
|---|---|
| `ui.render` | Draws the pane. Robots are SVG on the desktop, editor and phone surfaces, and a text face in a terminal |
| `session.send` | Checks every message that leaves a session or an agent against the room and the team rule, and refuses the ones that break them. If the check itself fails while the room is on, the message is refused, never let through |
| `session.receive` | Keeps messages that arrive from other sessions. The sender's name is what the message claims, good enough for a history and not for a guard, so it never blocks |
| `prompt.compose` | Adds the roster to the main session's system prompt when leader mode is on |
| `command.run` | Handles `/equipe` and `/sessoes` |

Everything is kept in the plugin's own JSON store on your machine. The room is shared by all sessions. A team belongs to the session that made it. Conversations between sessions are kept as plain text, up to 1,500 characters a message, where every session with the mod can read them. The team conversation keeps up to 800. All of it stays on your machine.

It makes no network request and has no telemetry. It reads the list of reachable sessions the way Claude Code itself prints it, and creates agents with Claude Code's own spawn call.

## Honest limits

- **Used for real on Windows 11, native, in the desktop app's Code tab.** The test suite also draws the pane on the terminal surface, but nobody has used it there by hand. macOS and Linux should work, since everything goes through the mod API, but they are untested.
- **Effort was verified in tests, not yet in a long live run.** The exact model version was confirmed from an agent's own conversation record. The effort path is covered by the test suite and by the fallback that tells you when it was not applied.
- **The model list is a fixed table** in `hooks/avatar.ts` (`CATALOG`). When a new model ships, add it there.
- **A conversation is seen only if one side has the mod.** Two sessions without it, or sessions still on an older version, leave no trace. When only the receiver has it, the name shown is the one the message claims.
- **Where the pane scrolls to was not checked by hand in the desktop app.** The test kit cannot run a mod's scroll call. Everything else in the pane is covered by tests and pictures.
- **The room blocks what a session sends.** The receiving side cannot identify the sender, so a session without the mod is not held to the room. With the room on, an address of the desktop app (`local_…`) that the mod cannot match to a session is refused: open that session once with this version so it can be recognised. A message sent through some other tool, such as the desktop app's own session tools, may not pass through the room.
- **Removing an agent takes it out of the tree.** It does not stop one that is working. It finishes on its own.
- **An agent costs tokens** every time it receives something. An idle agent costs nothing.
- **Agents are subagents of the session that made them.** They are not new sessions in the desktop app.
- **The interface is in Brazilian Portuguese.** Translations are welcome.

## Develop and test

```
session-room/
├── .claude-plugin/        plugin.json and marketplace.json
├── hooks/
│   ├── register.tsx       the hooks and the pane
│   ├── people.ts          who each session is, across restarts and new names
│   ├── talks.ts           conversations between sessions
│   ├── team.ts            hierarchy, rules, prompts
│   ├── avatar.ts          roles, the model catalogue, faces
│   └── sprites.ts         the pixel robots, drawn as SVG
├── types/index.d.ts       the plugin's state contract
├── tests/                 the QA suite (30 tests)
└── docs/images/           the pictures in this README
```

```bash
claude plugin validate .
claude plugin test .
```

Try a change without installing: `claude --plugin-dir .`

The pictures in `docs/images` are generated from the mod's own robot code, except the banner and the social card. You can replace any of them with your own artwork under the same file name.

## License

[MIT](LICENSE)
