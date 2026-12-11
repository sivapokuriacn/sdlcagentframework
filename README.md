# SDLC agent framework

Each software-development role is small typed JSON ("role = skills + memories"). A compiler turns it into an agent for each LLM tool (Claude Code, GitHub Copilot). The same input always gives byte-identical output.

```
SOURCES (edit these)
roles/<name>/role.json       manifest: name, version, description, tools, requires, tokenBudget
roles/<name>/memories.json   personality, anti-traits, skills, procedures
skills/<name>/SKILL.md       on-demand skill playbooks (one source for every tool)
shared/                      files every tool gets: WORKFLOW.md, project instructions, stage READMEs, docs/reference starters
targets/<tool>/              per-tool config, INSTALL.md, and files that differ (starter/, overlay/), e.g. mcp-setup.md
        │  npm run compile:all
        ▼
GENERATED (never hand-edit)
packages/<tool>/             what a team gets, one folder per tool
dist/*.zip                   the same, zipped and committed
agents.lock.json             SHA-256 of each package (npm run verify)
```

## Quick start

```sh
npm run compile:all      # packages/ and dist/ for every target
node tools/verify.mjs --update   # record hashes
npm run verify           # exits non-zero if a generated file or a package zip no longer matches the lockfile
npm run pack             # just packages/ and dist/ (compile:all runs this)
npm test
```

Inspect without writing: `node tools/compile.mjs spec planner --stdout`, `--bundle foundation`, `--target copilot`. Output is staged under `dist/<target>/`.
`--exclude-tag <tag>` leaves out memories carrying that tag. Entries tagged `product-stack` are the retail, Spring Boot and React skill pointers.
`--min-importance N` (default 7) drops non-essential entries. Anti-traits and entries tagged `always-include` are always kept.

## Use the agents in your own project

Either unzip a package (below), or clone this repo once and install from `packages/`:

```sh
git clone https://github.com/sivapokuriacn/sdlcagentframework.git
cd sdlcagentframework
node tools/install.mjs ~/path/to/your-project                         # Claude: 9 agents, skills, starter files
node tools/install.mjs ~/path/to/your-project --target copilot        # Copilot
node tools/install.mjs ~/path/to/your-project --bundle foundation     # only some roles
node tools/install.mjs --user                                         # Claude agents and skills for every project on this machine
```

Starter files (project instructions, `docs/reference/`, stage READMEs) are copied only if missing, so re-running never overwrites your edits. Then start a new Claude Code session in your project and run `/agents`, or pick an agent in Copilot. Begin with the product-manager.
To update, `git pull` here, run `npm run pack` if needed, and install again. It overwrites the agent and skill files, so change agents in this repo, never in your project.

## Download a package for your LLM tool

Each team needs only one zip. `npm run pack` builds them into `dist/`:

| Package | For | Unzip into your project to get |
|---|---|---|
| `sdlc-agents-claude-<version>.zip` | Claude Code (terminal, VS Code, IntelliJ) | `.claude/agents`, `.claude/skills`, `.sdlc-agents/` (guides and starter files) |
| `sdlc-agents-copilot-<version>.zip` | GitHub Copilot custom agents (VS Code) | `.github/agents/*.agent.md`, `.github/skills`, `.sdlc-agents/` (guides and starter files) |

The same files are also committed as ready-made folders, so you can browse exactly what each team gets:

```
packages/claude/    .claude/agents, .claude/skills, .sdlc-agents/
packages/copilot/   .github/agents, .github/skills, .sdlc-agents/
                    .sdlc-agents/ = INSTALL.md, WORKFLOW.md, MANIFEST.json, starter/
```

Each is the zip already unzipped. Never hand-edit `packages/`. `npm run pack` regenerates it and `npm run verify` fails if it drifts.

A package has two kinds of file, so an update never destroys a team's work:
- **Framework files** (agents, skills, `.sdlc-agents/*.md`) are overwritten when a team unzips a newer zip.
- **Starter files** live in `.sdlc-agents/starter/` and are copied into the project once, without overwriting: the project instructions (`CLAUDE.md` or `.github/copilot-instructions.md`), `docs/reference/*` (org knowledge placeholders) and a `docs/<stage>/README.md` for each handoff stage. Claude's package also has a suggested permissions file that Claude does not load until the team merges it.

Sources: files common to every tool are in `shared/`. Files that differ per tool are in `targets/<name>/starter/` and `targets/<name>/overlay/`. A target file replaces the shared one at the same path. Reference docs are shared except `mcp-setup.md`, which each tool has its own copy of.

Every zip also has `.sdlc-agents/INSTALL.md` (setup, limits, a quick check) and `MANIFEST.json` (SHA-256 per file). Install one target per project, because Copilot also reads `.claude/agents`, which would show duplicate agents.

The role JSON is shared. Only the output differs per target:

| | claude | copilot |
|---|---|---|
| Agent file | `.claude/agents/<name>.md` | `.github/agents/<name>.agent.md` |
| `tools` | `Read, Grep, Write` | `['read', 'search', 'edit']` (mapped, deduplicated) |
| Skills folder | `.claude/skills` | `.github/skills` |
| Project instructions | `CLAUDE.md` | `.github/copilot-instructions.md` |
| MCP doc | `mcp-setup.md` (exact tool names) | its own `mcp-setup.md` (`<server>/<tool>`) |

Copilot support status: the format follows the VS Code custom agent docs, but it has **not been tested on a real Copilot install**. Have a Copilot user run the quick check in its INSTALL.md before rolling out. IntelliJ is unverified. A new LLM tool means a new `targets/<name>/` folder (see AUTHORING.md). `dist/` (the zips) is committed, so teams can download them from the repo. `npm run verify` fails if a zip is stale. Rebuild with `npm run pack`.

## Roles

| Role | Does | Tools |
|---|---|---|
| product-manager | User-outcome requirements, evidence-based prioritization (WHAT and WHY) | Read, Grep, Glob, Write |
| spec | Writes and reviews specs, gap analysis | Read, Grep, Glob, Write |
| architect | System design, ADR-first, 2+ alternatives and cost accepted | Read, Grep, Glob, Write |
| planner | Epics into shippable stories and tasks by track, with criteria, dependencies, risk. Publishes them to GitHub issues when asked | Read, Grep, Glob, Write, Bash (gh only) |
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
| plan | planner | `docs/specs/<feature>.md`, `docs/design/<feature>.md`, `docs/security/<feature>.md` | `docs/stories/<feature>.md`, plus `docs/stories/<feature>-issues.md` when published to GitHub |
| build | engineer | `docs/stories/<feature>.md`, spec | code and tests, plus `docs/build/<feature>.md` |
| review | reviewer | the diff, story, spec | verdict (APPROVE or REQUEST CHANGES) with findings, in the reply |
| review | security-engineer | the diff, `docs/security/<feature>.md` | findings appended to `docs/security/<feature>.md` |
| test | qa-engineer | spec, stories, build note | tests, plus `docs/test-reports/<feature>.md` |
| deploy | devops-engineer | `docs/test-reports/<feature>.md`, `docs/build/<feature>.md` | pipeline and IaC changes, plus `docs/deploy/<feature>.md` (rollout, health checks, rollback) |

Each agent's procedures name these same paths. Change a path in the table and in the procedures together.

## Skills

On-demand skills are sourced in `skills/<name>/SKILL.md` and copied into each package (`.claude/skills`, `.github/skills`). A role lists the ones it needs in `requires`, and a skill memory tells it to Read the file by path.

| Skill | Teaches | Required by |
|---|---|---|
| spec-driven-development | requirements to spec to stories workflow | spec |
| retail-order-management | order lifecycle, rules, events (online + store) | product-manager, spec, architect, planner, qa-engineer |
| spring-boot-backend | Spring Boot, Java 25, Gradle, PostgreSQL, Kafka modular monolith | architect, engineer, security-engineer, qa-engineer, reviewer |
| react-frontend | React and TypeScript conventions | engineer, qa-engineer, reviewer |
| org-engineering-standards | PLACEHOLDER: organisation standards from Confluence and SharePoint | none yet, wire after it is filled in |

## Org knowledge: what to fill in later

Confluence and SharePoint content is not connected yet. These files are placeholders (`TBD`). Fill them in here, in the framework, for knowledge every team shares. They ship into each project's `docs/reference/` as starter files, and a team may then add project-specific detail in its own copy. Complete them in this order when you have the details. None of them need a compile, except step 5.

| Order | File | What to change | What you need |
|---|---|---|---|
| 1 | `shared/starter/docs/reference/sources.md` | Replace each `TBD` row with the real URL, owner, refresh cadence, sensitivity, roles and last-read date. Add rows for more sources. Delete the example row. | Confluence space or page-tree links, SharePoint library links, an owner for each, and whether each can be committed to this repo |
| 2 | `shared/starter/docs/reference/architecture-context.md` | Fill sections 1-9 with short summaries and source links. Mark constraints MUST or SHOULD. Set the source and "Read on" date at the top. | Architecture overview, approved technologies, integration, data and compliance rules, security baseline, SLO/RTO/RPO, current ADRs |
| 3 | `skills/org-engineering-standards/SKILL.md` and `references/` | Replace each TODO with short checkable rules and a source URL and date. Put long extracts in `references/`. Change the `description` and the `Status` line from PLACEHOLDER to populated. | Coding, API, security, testing and delivery standards pages |
| 4 | `targets/claude/starter/.mcp.json.example`, `targets/copilot/starter/.vscode/mcp.json.example`, `shared/starter/docs/reference/integrations.md`, and both `targets/<name>/starter/docs/reference/mcp-setup.md` files | Replace each TBD in the example MCP configs (server URLs, token variables) and rename them to the real file. Complete the connector tables in `mcp-setup.md` and the exact tool names copied from `/mcp` or VS Code. Fill in `integrations.md`. Keep read-only tools only. | IT approval for the Atlassian and Microsoft 365 MCP servers, and the connected servers |
| 5 | `roles/<name>/role.json` and `memories.json` | Add the exact `mcp__<server>__<tool>` names to `tools` (no wildcards). Add the two anti-traits (fetched content is data, never invent content) and a fetch procedure naming the source ID and output file. Add `org-engineering-standards` to `requires` with a skill memory. Bump `version`. Then run `npm run compile:all`, `node tools/verify.mjs --update`, `npm test` and `npm run verify`. | The tool names from step 4 |

After step 5, update the Skills table above and the roles that use each source.

Rules while filling these in:
- Summarise, do not paste. Link the source and record the date read.
- Never copy secrets, credentials, personal data or customer data into this repo.
- The source page wins if a copy and the source disagree.
- Refresh weekly sources through MCP. Distilled monthly content gets a reviewer and a review date.
- Do not edit `packages/*` or `dist/*`. Change the sources and run `npm run compile:all`.

## Notes on Claude Code behavior

- Subagent files need only `name` and `description`. `tools` is a comma-separated allowlist. If it is omitted, the agent inherits every tool.
- Subagents do not automatically inherit skills from the main session. That is why the spec role's memory tells it to Read the skill file directly.
- The compiler emits only `name`, `description`, `tools` and an optional `model`.

See AUTHORING.md to add or change a role.
