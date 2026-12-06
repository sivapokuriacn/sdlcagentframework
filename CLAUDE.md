# SDLC agent framework

Roles are JSON data in `roles/<name>/`. A compiler turns them into Claude Code subagents in `.claude/agents/`.

- Never hand-edit `.claude/agents/*.md`. Edit `roles/<name>/*.json`, then run `npm run compile:all` and `node tools/verify.mjs --update`.
- Node 20, no dependencies. Do not add any without asking.
- `compileRole()` in `tools/compile.mjs` must stay pure: no clock, randomness, or environment reads.
- Tool allowlists are explicit. No wildcards.
- Run `npm test` and `npm run verify` before finishing.
- Handoff artifacts live under `docs/<stage>/<feature>.md`. See the table in README.md.
- Authoring rules are in AUTHORING.md.
