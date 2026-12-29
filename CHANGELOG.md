# Changelog

## 0.4.0

- New: the `Sala` card lists who is in the room. `Pôr na sala` moves a session into it and `Tirar da sala` moves it back to `Fora da sala`.
- New: titles follow Claude Code. Renaming a session renames it in the room, in old conversations and in `/sessoes`, within seconds.
- New: a message that arrives while a conversation is open waits behind `Mostrar novas`.
- Fix: with the room on, a message addressed by the desktop app's own address (`local_…`) skipped the room and was left out of the history. It is now checked and recorded, and an address that cannot be matched is refused.
- Fix: a session left the room when it restarted, because its code changes. It now stays.
- Fix: the pane redrew itself up to four seconds after every click and at the end of every turn, even with nothing new. It now redraws only on a change.
- Fix: `Ver`, `Ver tudo`, `Mostrar mais antigas` and `Voltar` say where the pane should land, instead of leaving it to the app.

## 0.3.0

- New: read the conversations between sessions. The Sessões tab lists them all, including the ones this session is not in, and opens each one with its full messages. It replaces the Atividade list and its 70 character excerpts.
- New: write to a session from the pane, in an open conversation or with `Conversar` on a session's row. The room applies to it.
- New: robots redrawn on a finer grid, with one silhouette per role, an outline, a screen face, and eyes that follow the state. Sessions get robots of their own. The animation stops for people who ask for reduced motion.
- New: Opus 5.6 and Sonnet 5.6. A new agent now starts on Sonnet 5.6.
- New commands: `/sessoes conversas [Name]` and `/sessoes apagar`.
- Changed: messages between sessions are now stored whole, up to 1,500 characters, on your machine. Sessions quiet for 7 days are dropped.
- Fix: a message that went out could be sent twice if saving its log line failed.
- Fix: the name of a session that writes to this one is read from the message's own envelope, and messages from the team's agents no longer count as another session's.
- Fix: `/equipe` and `/sessoes` failed where there is no pane to open, as under `claude -p`.

## 0.2.3

- The rule selector no longer runs past the edge of its card: the options are `Hierarquia` and `Livre`, and the explanation sits on a line below.
- Shorter labels where the pane is narrow: `Novo agente`, `Criar agente`, `Enviar ordem`. The new agent's boss is named on its own line inside the form.
- Agent rows wrap onto a second line instead of spilling out of the card.

## 0.2.2

- Each section of the pane is a bordered card with its own spacing.
- New command `/equipe info`: shows the running version, the surface the pane was drawn on, whether robots are drawn, the tab, the number of agents and whether this session leads.

## 0.2.1

- Section titles are small and dim. An agent row has two lines: the name, then role, model, effort and state. The selected row has a rounded border. The main actions are primary buttons.

## 0.2.0

- First installed version of the redesigned pane. The new agent form hides behind a button, rows are compact, results and the team conversation are capped.
- Fix: pressing Enter in a form field ignored the text just typed and created an agent with an empty name and scope. Enter in `Nome` now only confirms the name, and Enter in `Escopo` creates the agent with what was typed. The order field had the same defect.
- Fix: a role typed without its accent (`lider`) was not recognised. Roles now match with or without accents, and by their English names.
- Fix: the send hook threw when a message carried no origin. It now reads the origin defensively, and with the room on a failed check refuses the message.

## 0.1.0

- Sessions tab: reachable sessions, a room, an activity list.
- Team tab: agents with a role, a hierarchy, the rule, orders, results and pixel robots.
- Exact model versions and effort through registered agent types.
- Leader mode: the main session is told who its agents are.
- Commands `/sessoes` and `/equipe`.
