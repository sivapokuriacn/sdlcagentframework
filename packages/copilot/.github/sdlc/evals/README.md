# Behavior contracts

`contracts.json` lists rules about what each agent may do and must be told. They run in two places:

- **In the framework repo:** `node tools/eval.mjs` (also part of `npm test`, and of the repo's CI) checks every contract on the real contents of both built packages and fails the build if one breaks.
- **In a project that uses the agents:** the package ships the same contracts and a runner, `<guide>/evals/run.mjs` (`.claude/sdlc/evals/run.mjs` or `.github/sdlc/evals/run.mjs`). Run `node .claude/sdlc/evals/run.mjs` from anywhere in the project to check the agents you installed. It exits 1 on a failure, so the project's CI workflow runs it as the `agent-checks` job. It also scans the agents, the guide folder, the connector config, the MCP files, the settings file and the workflows for a private key or a token, and never prints what it finds. A project that installed only some agents is checked on those. `--strict` turns warnings into failures, and `--extra <file>` adds your own contracts in the same format. A contract that depends on the project instructions only warns in a project, because a team may keep its own `CLAUDE.md`.

They catch what a build test cannot:

- a reviewer that can edit files, or an agent with Bash and no rule about Bash
- a connector write tool with no "ask first" rule in the project instructions
- a wildcard tool, or a token in a shipped file

Each contract has an `id`, a `check`, a `why`, and optionally `agents` (`"all"`, a list, `{ "withTool": "Bash" }` or `{ "except": [...] }`) and `targets` (`["claude"]` when only one tool can be checked).

| Check | Fails when |
|---|---|
| `tool-absent`, `tool-present` | the agent has (or lacks) a named tool |
| `tools-only` | the agent's built-in tools are not exactly the list (MCP tools and subagents are ignored) |
| `only-agents-may-have` | an agent outside `allowed` has the tool |
| `no-wildcard` | any tool name contains `*` or `?` |
| `text-present`, `text-absent` | the agent file does or does not say the text |
| `bash-has-rule` | the agent has Bash and no behavioral constraint mentions it |
| `mcp-write-needs-approval-rule` | the agent has a listed connector write tool and the project instructions lack the approval rule |
| `instructions-contain` | the project instructions lack the text |
| `no-secrets` | any shipped file or `sdlc.config.json` contains a private key or a token |

Add a contract when a rule matters enough that nobody should break it by accident, and say why.

## What these are not

They read the built files. They do not run a model, so they prove an agent is **allowed** and **told** to behave a certain way, not that it does. Live evals, where a real model works through a scripted task and a check scores the result, are not built. They would need an API key and cost money on every run, and the way each tool takes a scripted task (for example Claude Code's non-interactive mode) has not been verified. If you want them, each scenario would be a task, the agent to use, and a pass or fail check on the files it writes.
