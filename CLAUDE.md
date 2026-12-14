# SDLC agent framework

Roles are JSON data in `roles/<name>/`. A compiler turns them into agents for each LLM tool. The generated per-tool output is in `packages/`. This repo has no agents of its own. Skills are sourced in `skills/`.

- Never hand-edit `packages/*` or `dist/*`. Edit `roles/<name>/*.json`, `skills/`, `shared/` or `targets/`, then run `npm run compile:all` (packages and zips) and `node tools/verify.mjs --update`.
- Node 20, no dependencies. Do not add any without asking.
- `compileRole()` in `tools/compile.mjs` must stay pure: no clock, randomness, or environment reads.
- Tool allowlists are explicit. No wildcards.
- Run `npm test` and `npm run verify` before finishing. `npm test` includes the behavior contracts in `evals/` (also `npm run eval`).
- Handoff artifacts live under `docs/<stage>/<feature>.md`. See the table in README.md.
- Authoring rules are in AUTHORING.md.
