# SDLC agent framework

Each software-development role is small typed JSON ("role = skills + memories"). A compiler turns it into a Claude Code subagent. The same input always gives byte-identical output.

```
roles/<name>/role.json       manifest: name, version, description, tools, requires, tokenBudget
roles/<name>/memories.json   source of truth: personality, anti-traits, skills, procedures
        │  node tools/compile.mjs
        ▼
.claude/agents/<name>.md     generated, do not hand-edit
agents.lock.json             SHA-256 per generated file (node tools/verify.mjs)
```

## Quick start

```sh
npm run compile:all      # compile every role
node tools/verify.mjs --update   # record hashes
npm run verify           # exits non-zero if a generated file was edited or is missing
npm test
```

Compile some roles: `node tools/compile.mjs spec planner`, a bundle: `node tools/compile.mjs --bundle foundation`, or print without writing: `--stdout`.
`--min-importance N` (default 7) drops non-essential entries. Anti-traits and entries tagged `always-include` are always kept.

## Use the agents in your own project

Clone this repo once, then install into any project:

```sh
git clone https://github.com/sivapokuriacn/sdlcagentframework.git
cd sdlcagentframework
node tools/install.mjs ~/path/to/your-project            # all 9 agents + the skill
node tools/install.mjs ~/path/to/your-project --bundle foundation   # only some roles
node tools/install.mjs --user                            # every project on this machine
```

Then start a new Claude Code session in your project and run `/agents`. Begin with the product-manager.
To update, `git pull` here and run the install command again. It overwrites the agent files, so change agents in this repo, never in your project.

## Roles

| Role | Does | Tools |
|---|---|---|
| product-manager | User-outcome requirements, evidence-based prioritization (WHAT and WHY) | Read, Grep, Glob, Write |
| spec | Writes and reviews specs, gap analysis | Read, Grep, Glob, Write |
| architect | System design, ADR-first, 2+ alternatives and cost accepted | Read, Grep, Glob, Write |
| planner | Epics into shippable stories by track, with criteria, dependencies, risk | Read, Grep, Glob, Write |
| engineer | Implementation, refactoring, debugging | Read, Grep, Glob, Edit, Write, Bash |
| reviewer | Reads the diff, blocks on missing tests or unvalidated input. Read-only | Read, Grep, Glob, Bash |
| qa-engineer | Test strategy, generation, validation. Flakiness is failure | Read, Grep, Glob, Edit, Write, Bash |
| security-engineer | STRIDE threat modeling, OWASP review | Read, Grep, Glob, Write, Bash |
| devops-engineer | CI/CD, IaC, rollback discipline | Read, Grep, Glob, Edit, Write, Bash |

`Write` on the doc-producing roles is for their own `docs/` file only, stated as an anti-trait. A tool allowlist cannot enforce paths, so that is an instruction, not a guarantee. Use a hook if you need enforcement.

## Bundles

| Bundle | Roles |
|---|---|
| foundation | spec, planner, engineer, reviewer |
| delivery | foundation + architect, qa-engineer, devops-engineer, product-manager |
| quality | reviewer, qa-engineer, security-engineer |
| full | all roles |

## SDLC handoff

`<feature>` is a kebab-case slug, identical across all files for one feature.

| Stage | Agent | Reads | Produces for the next stage |
|---|---|---|---|
| define | product-manager | user request, evidence | `docs/requirements/<feature>.md` |
| specify | spec | `docs/requirements/<feature>.md` | `docs/specs/<feature>.md` |
| design | architect | `docs/specs/<feature>.md`, existing code | `docs/design/<feature>.md` (ADR) |
| design | security-engineer | `docs/design/<feature>.md`, spec | `docs/security/<feature>.md` (threat model) |
| plan | planner | `docs/specs/<feature>.md`, `docs/design/<feature>.md`, `docs/security/<feature>.md` | `docs/stories/<feature>.md` |
| build | engineer | `docs/stories/<feature>.md`, spec | code and tests, plus `docs/build/<feature>.md` |
| review | reviewer | the diff, story, spec | verdict (APPROVE or REQUEST CHANGES) with findings, in the reply |
| review | security-engineer | the diff, `docs/security/<feature>.md` | findings appended to `docs/security/<feature>.md` |
| test | qa-engineer | spec, stories, build note | tests, plus `docs/test-reports/<feature>.md` |
| deploy | devops-engineer | `docs/test-reports/<feature>.md`, `docs/build/<feature>.md` | pipeline and IaC changes, plus `docs/deploy/<feature>.md` (rollout, health checks, rollback) |

Each agent's procedures name these same paths. Change a path in the table and in the procedures together.

The on-demand skill `.claude/skills/spec-driven-development/SKILL.md` teaches the spec-to-stories workflow. The spec role's skill memory points to it by name and path.

## Notes on Claude Code behavior

- Subagent files need only `name` and `description`. `tools` is a comma-separated allowlist. If it is omitted, the agent inherits every tool.
- Subagents do not automatically inherit skills from the main session. That is why the spec role's memory tells it to Read the skill file directly.
- The compiler emits only `name`, `description`, `tools` and an optional `model`.

See AUTHORING.md to add or change a role.
