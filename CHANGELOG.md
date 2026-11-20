# Changelog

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
