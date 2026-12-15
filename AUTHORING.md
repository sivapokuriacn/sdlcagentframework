# Authoring roles

## Add a role

1. Create `roles/<name>/role.json` and `roles/<name>/memories.json`. The name is lowercase kebab-case and must match the folder.
2. Add the name to `bundles.json` (at least `full`).
3. `node tools/compile.mjs <name>`. Fix any validation errors it prints. If the role is a stage agent, add a command for it (see Kinds of file and commands).
4. `node tools/verify.mjs --update`, then `npm test`.
5. If the role produces or reads a handoff file, add its row to the README handoff table and use the same path in its procedures.

## role.json

```json
{
  "name": "spec",
  "version": "1.0.0",
  "description": "One line, max 140 chars, written as when to delegate.",
  "tools": ["Read", "Grep", "Glob", "Write"],
  "requires": ["spec-driven-development"],
  "tokenBudget": 40
}
```

- `tools` is an explicit allowlist from: Read, Grep, Glob, Edit, Write, Bash, WebFetch, WebSearch, NotebookEdit, or a full `mcp__server__tool` name. Wildcards are rejected. Give a role only what it needs; read-only roles get no Edit or Write.
- `requires` lists skills that must exist at `skills/<name>/SKILL.md`. That folder is the single source for skills. Each target's zip copies them to its own skills folder.
- `tokenBudget` is advisory: the compiler warns if the output has more non-blank lines than this.
- `subagents` is optional: roles this one may start, for example `["spec", "planner"]`. Use it only on a role that runs as the main agent (a conductor). It cannot name itself, an unknown role or another role that has its own `subagents`. Do not also list an `Agent` tool; the compiler adds it.
- `model` is optional: sonnet, opus, haiku, fable, or inherit. It only reaches tools whose `target.json` lists `models` for it (Claude). A project can override it per role in `sdlc.config.json` under `models`.
- Bump `version` when behavior changes.

## memories.json

```json
{ "memories": [
  { "type": "anti-trait", "title": "Unique in file", "importance": 9, "content": "...", "tags": [], "phase": "build" }
] }
```

Types: `personality`, `anti-trait`, `skill`, `procedure`. `importance` is 1-10, default 8. `phase` (plan, build, review) is optional.

| Importance | Use |
|---|---|
| 10 | Safety or legal |
| 9 | Core behavior and anti-traits |
| 8 | Default |
| 7 | Situational |
| 5-6 | Niche |
| 1-4 | Trivia |

Every role needs at least one personality, one anti-trait, and one procedure (aim for 1-2). Titles are unique within a file.

## Admission

- Anti-traits are always emitted. The compiler aborts if one would be dropped.
- Entries tagged `always-include` are always emitted.
- Everything else is emitted only when `importance >= minImportance` (default 7, set with `--min-importance N`).
- Within each section entries sort by importance descending, then title.

## Writing good entries

- One idea per entry. Concrete and short; newlines collapse to spaces.
- Anti-traits say what never to do, and what to do instead when useful.
- Procedures name their input and output files by path and say who reads the output next.
- Keep it generic to the role. Project facts belong in CLAUDE.md.
- Never hard-code a skills path. Write `{{skills_dir}}/<skill>/SKILL.md`. Tag it `stack-<name>` or `domain-<name>` if it only applies when that module is chosen in `sdlc.config.json`. The compiler fills in each target's folder (`.claude/skills`, `.github/skills`). `{{agents_dir}}` and `{{agent_ext}}` work the same way for the agents folder and file extension.
- Tool names in `role.json` are Claude names. Each target maps them in `targets/<target>/target.json`. A tool with no mapping fails the build.

## Integrations

`tools/integrations.mjs` turns `config.integrations` into files. It is pure and never reads the environment or a token. To add a hook action, add it to `HOOK_ACTIONS` and a branch in `hookScript`, then test it in `tests/integrations.test.mjs` by running the script. A new connector type needs a list in `schema/config.schema.json`, a check in `validateIntegrations`, a builder, and a branch in the `integrations` kind in `tools/kinds.mjs`. Behavior contracts live in `evals/contracts.json` (see `evals/README.md`). Add one when a rule must not be broken by accident, and run `npm run eval`. CI templates come from `ciWorkflow` in `tools/integrations.mjs`; a new stack needs its job there and its name in `CI_STACKS`.

MCP tool grants live in `modules.json` under `mcpTools`: per server, each tool has an `access` (`read` or `write`), the options that switch it on (`when`) and the `roles` that may call it. `mcpGrants` in `tools/integrations.mjs` turns that and `integrations.mcp[].tools` into names, and `compileRole` adds them to each agent's `tools` line. A tool name that is wrong only means the agent cannot call it, so verify new ones against the live server. A tool supports hooks or triggers only when its `target.json` has `hooks` or `triggers`; without them the build warns and skips.


## Workflows

A workflow is `workflows/<name>.json`: `name` (same as the file), `mode` (`greenfield`, `brownfield` or `both`), `description` (max 140 characters), `slug` (what the files are named after, such as `feature` or `bug-id`), `useWhen` (one sentence), `before` (what must exist before you start), `doneWhen` (how you know it is finished), `example` (arguments for the command, such as `BUG-142 Login fails after a password reset`) and `steps`. A step has `id`, `agent`, `procedure`, `reads` (a list), `writes`, and optionally `when` (a condition the conductor asks the user about), `repeat`, `onFail` (the id of an earlier step to send findings back to when this review or test step fails, up to 3 rounds) and `pause` (always stop for the user, even with `--auto`). Use `{slug}` in a path where the slug goes. Every workflow also gets, from `sharedRules()` in `tools/compile.mjs`, a step 0 tool check, an intake of blocking decisions (`docs/intake/<slug>.md`), the `--auto` mode, the fix loop and the records (`docs/approvals/<slug>.md`, `docs/reviews/<slug>.md`). The conductor and reviewer are read-only, so the next step's agent saves those files.

The build checks that each `agent` is a role, that the agent has a procedure with that exact title, and that every `docs/<folder>/` is a known folder. To add a workflow:
1. Add any missing procedure to the role's `memories.json`. If it writes a new file, loosen that role's "write only" rule by exactly that path.
2. Write `workflows/<name>.json` and add the name to `scenarios` in `modules.json` options, in `sdlc.config.json` and in its `$options`.
3. `npm run compile:all`, `node tools/verify.mjs --update`, `npm test`.

The index in `WORKFLOW.md`, the per-workflow files in the target's `guideDir` (`.claude/sdlc/workflows/`, `.github/sdlc/workflows/`), the command `/sdlc-<name>` and the summaries in `sdlc-lead` and `sdlc-router` are all generated. Do not write the sequence anywhere else by hand.

## Kinds of file and commands

A package is made of kinds: agents, commands, skills, starter files, connector examples, the workflow doc, the overlay and the install guide. Each kind is one handler in `tools/kinds.mjs`, run in order by `tools/pack.mjs`. A tool supports a kind when its `target.json` has that kind's settings, and a tool without them skips the kind and the build prints a note.

Commands live in `commands/`, two files each:
- `commands/sdlc-<name>.json`: `name` (same as the file), `description` (max 140 characters), `agent` (a role) and an optional `only` list of tools.
- `commands/sdlc-<name>.md`: the prompt. `{{args}}` becomes the tool's argument placeholder and `{{agent}}` the agent's name. Tell the agent which file to read and write, and to stop for approval.

`target.json` settings for commands: `commandsDir`, `commandExt`, `commandFormat` (`claude` or `copilot`, which decides the frontmatter), `commandArgs` and an optional `commandIntro` (a line added before the body, used where the command must name the agent in text).

To add a kind: write a handler in `tools/kinds.mjs`, add it to `KINDS`, add its settings to each `target.json`, and add tests.

## Targets

One role source, one package per LLM tool. Each target lives in `targets/<name>/`:

```
target.json     agentsDir, agentExt, skillsDir, toolsFormat (csv|array), toolMap, mcpFormat, models
INSTALL.md      shipped inside the zip as .sdlc-agents/INSTALL.md
overlay/        optional framework files that add to or replace shared ones, laid out as in the zip (overwritten on update)
starter/        optional starter files for this target (copied once into a project, never overwritten)
```

Shared sources live in `shared/`: `shared/WORKFLOW.md`, `shared/project-instructions.md` (written to the target's `instructionsFile`) and `shared/starter/**` (stage READMEs and `docs/reference/` placeholders, shipped as starter files). Both targets ship their own `docs/reference/mcp-setup.md` from `targets/<name>/starter/`, because MCP setup differs per tool. Put a doc in `shared/` when it is the same for every tool, and in `targets/<name>/starter/` only when it differs.

- To give one target its own version of a skill or doc, put it under `overlay/` at the output path, for example `targets/copilot/overlay/.github/skills/react-frontend/SKILL.md`. To give one target its own version of a starter doc, put it under `targets/<name>/starter/`, for example `targets/copilot/starter/docs/reference/mcp-setup.md`.
- To add a target, create `targets/<name>/target.json` and `INSTALL.md`, then run `npm run pack`, `node tools/verify.mjs --update`, `npm test`.
- Do not claim a target is supported until a person has run its INSTALL.md quick check.

## Modules (stacks and domains)

`sdlc.config.json` chooses `tools`, `stacks` and `domains`. `modules.json` is the catalog of what can be chosen.

To add a stack or domain, for example `python`:
1. Write `skills/python-backend/SKILL.md`.
2. Add it to `modules.json` under `stacks.python.skills` with a one-line summary (this appears in `WORKFLOW.md`).
3. In each role that should point at it, add a `skill` memory tagged `stack-python` that says to read `{{skills_dir}}/python-backend/SKILL.md`. Do not tag an anti-trait (the compiler aborts).
4. In `shared/project-instructions.md`, wrap stack-specific lines in `<!-- if:stack-python -->` and `<!-- endif -->` on their own lines.
5. `npm run compile:all`, `node tools/verify.mjs --update`, `npm test`. Tests fail if a skill folder is not in the catalog or a `stack-*`/`domain-*` tag has no module.

A stack can also list `allow` lines (for example `Bash(pytest:*)`) in `modules.json`. They go into the suggested permissions file in the Claude starter, which also carries a fixed list of deny rules for secrets and destructive git commands.

Path rules: write `rules/<name>.json` (`name`, `description`, `paths` globs) and `rules/<name>.md`, then list the name under `stacks.<stack>.rules` in `modules.json`. It is built only when that stack is chosen. `target.json` needs `rulesDir`, `rulesExt` and `rulesFormat` (`claude-paths` or `copilot-applyTo`); a tool without them skips the rules with a note. Keep a rule short and put the reasons in the skill.

Core skills (needed by every project) go under `core` in `modules.json`. Do not require a stack or domain skill from a role that must work without it: list it in `requires` only if disabling that module would not break the role, because disabled skills are skipped by the check.
