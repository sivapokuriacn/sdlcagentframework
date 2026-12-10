# Authoring roles

## Add a role

1. Create `roles/<name>/role.json` and `roles/<name>/memories.json`. The name is lowercase kebab-case and must match the folder.
2. Add the name to `bundles.json` (at least `full`).
3. `node tools/compile.mjs <name>`. Fix any validation errors it prints.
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
- `model` is optional: sonnet, opus, haiku, fable, or inherit.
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
- Never hard-code a skills path. Write `{{skills_dir}}/<skill>/SKILL.md`. Tag it `product-stack` if it only makes sense for a product project (Spring Boot, React, retail), so it can be left out with `--exclude-tag product-stack`. The compiler fills in each target's folder (`.claude/skills`, `.github/skills`).
- Tool names in `role.json` are Claude names. Each target maps them in `targets/<target>/target.json`. A tool with no mapping fails the build.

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
