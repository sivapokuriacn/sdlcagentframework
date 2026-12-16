# SDLC workflow cheat sheet

Pick the workflow that fits, then run its steps in order. Every agent reads the previous step's file and writes its own. Use a kebab-case slug (the feature, bug, release or spike name), the same in every file. Skip a step only on purpose. The workflows below are the ones chosen for this package. Each has its own file under `.claude/sdlc/workflows/` with what you need before you start, every step's files, and when it is done, and each has a command, `/sdlc-<name>`, that runs it.

| Workflow | For | Use it when | Command |
|---|---|---|---|
| [greenfield](workflows/greenfield.md) | a new project | You are starting a product with no code yet and want a brief, an architecture baseline and a working skeleton before the first feature. | `/sdlc-greenfield` |
| [brownfield](workflows/brownfield.md) | existing code | You are adopting the framework on a codebase that already exists and has little or no written description. | `/sdlc-brownfield` |
| [feature](workflows/feature.md) | new or existing code | You are adding a new capability and want it specified, designed, built and tested in stages. | `/sdlc-feature` |
| [bugfix](workflows/bugfix.md) | existing code | Shipped code does something wrong and you need a fix that a test proves. | `/sdlc-bugfix` |
| [hotfix](workflows/hotfix.md) | existing code | Production is affected and the fix cannot wait for a normal cycle. | `/sdlc-hotfix` |
| [refactor](workflows/refactor.md) | existing code | You want to improve structure, naming or duplication without changing what the code does. | `/sdlc-refactor` |
| [spike](workflows/spike.md) | new or existing code | You need an answer to one question, with evidence, before deciding what to build. No production code is written. | `/sdlc-spike` |
| [release](workflows/release.md) | new or existing code | A set of merged changes is ready to go out and needs final checks and notes. | `/sdlc-release` |

## Commands
Each workflow has a command that runs all its steps. At the start it asks once whether to approve after every step or to run all steps and stop only for blockers, questions only you can answer, and major steps (publish, merge, deploy). Add `--auto` or `--manual` to the request to skip that question. Before step 1 it checks the tools the stack needs and asks you the decisions that block later steps, saved in `docs/intake/<slug>.md`. A review or test that fails sends the findings back to the engineer, up to 3 rounds. Approvals go in `docs/approvals/<slug>.md` and the review verdict in `docs/reviews/<slug>.md`: `/sdlc-greenfield`, `/sdlc-brownfield`, `/sdlc-feature`, `/sdlc-bugfix`, `/sdlc-hotfix`, `/sdlc-refactor`, `/sdlc-spike` and `/sdlc-release` (only the ones chosen for this package exist). To run one stage on its own, use `/sdlc-define`, `/sdlc-spec`, `/sdlc-design`, `/sdlc-threats`, `/sdlc-plan`, `/sdlc-build`, `/sdlc-review`, `/sdlc-test` and `/sdlc-deploy` start the agent for that stage with a feature name (for example `/sdlc-spec order-history`). `/sdlc-agents` starts the router, `/sdlc-status` shows where a slug stands, `/sdlc-pr-create` writes the pull request text and opens the pull request after you approve, `/sdlc-pr-review` reviews a pull request, `/sdlc-merge` merges one after your typed confirmation, and `/sdlc-connect` walks you through the connectors. Each one stops for your approval when the agent finishes.

## Not sure which agents to use?
Ask `sdlc-router`: "List the agents and the order for <a new project, existing code, feature, bug, hotfix, refactor, spike or release>." It reads the installed agents, shows a table, and runs nothing.

## Run it with the conductor
Instead of starting each agent yourself, start the session as `sdlc-lead` (Claude: `claude --agent sdlc-lead`; Copilot: pick `sdlc-lead` in the agent picker) and say "Run feature <name>: <two-line goal>". It starts each stage's agent, reads the file it wrote, and stops for your approval before the next stage. You can still run any single agent directly.

## Habits that make it work
- Give one story at a time to the engineer. Review before the next story.
- Answer the open questions the agents raise. They are told not to guess.
- Keep the files in git. They are the history of why the feature looks the way it does.
- Agents never see each other's chat. If it is not in a file, the next agent does not know it.
- Treat "done" as: tests ran and you saw the real output.

## Skills the agents use
- `spec-driven-development`: how requirements become specs and stories.
- `org-engineering-standards`: placeholder until your org standards are filled in.
- `ui-design`: Screen design and visual rules: component library, theme, app shell, page patterns, states, visual checks.
- `retail-order-management`: order lifecycle, rules and events for online and store channels.
- `spring-boot-backend`: Java 25, Spring Boot, Gradle, PostgreSQL, Kafka modular monolith.
- `react-frontend`: React and TypeScript conventions.
- `python-backend`: Python, FastAPI, SQLAlchemy, PostgreSQL, Kafka modular monolith.
