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
- `requires` lists skills that must exist at `.claude/skills/<name>/SKILL.md`.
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
