# SDLC workflow cheat sheet

Pick the workflow that fits, then run its steps in order. Every agent reads the previous step's file and writes its own. Use a kebab-case slug (the feature, bug, release or spike name), the same in every file. Skip a step only on purpose. The workflows below are the ones chosen for this package. Each has its own file under `{{guide_dir}}/workflows/` with what you need before you start, every step's files, and when it is done, and each has a command, `/sdlc-<name>`, that runs it.

{{workflow_index}}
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
{{skills_list}}
