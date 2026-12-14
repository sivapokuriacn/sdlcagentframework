# SDLC agents for Claude Code

Package: `sdlc-agents-claude`. Works with Claude Code in a terminal, VS Code or IntelliJ.

## What is in this package
| Folder | Kind | On update |
|---|---|---|
| `.claude/agents/` | 9 role agents plus the `sdlc-lead` conductor and the `sdlc-router` planner | overwritten |
| `.claude/commands/` | `/sdlc-` stage commands | overwritten |
| `.claude/skills/` | skills the agents read on demand | overwritten |
| `.claude/sdlc/WORKFLOW.md`, `.claude/sdlc/workflows/*.md`, `.sdlc-agents/INSTALL.md`, `.sdlc-agents/MANIFEST.json` | guides and a SHA-256 per file | overwritten |
| `.claude/sdlc/evals/` (`run.mjs`, `contracts.json`) | the behavior checks for your installed agents | overwritten |
| `.claude/sdlc/connectors/` (`connect.mjs`, `CONNECTORS.md`, `rest/`, `lib/`) and `.claude/sdlc/hooks/` | the connector script, the generated guide, REST and search scripts, hook programs | overwritten, so run `connect.mjs` again after an update. **Exception:** `sdlc.connectors.json` (see Update) |
| `.sdlc-agents/starter/` | files for you to own (see below) | **never copied over your files** |

Starter files are copied into your project once, then they are yours to edit:
- `CLAUDE.md` project instructions with TODOs
- `.github/workflows/sdlc-ci-build.yml` a build, test and lint workflow for GitHub Actions, built from the stacks you chose, with a job that checks the agents. It deploys nothing and needs no secrets. Edit `integrations.ci` in `.claude/sdlc/connectors/sdlc.connectors.json` and run `connect.mjs` to change it, or delete the file to turn it off.
- `.claude/settings.sdlc-suggested.json` suggested permissions (Claude does not load it; merge what you want into `.claude/settings.json`)
- `.mcp.json.example` an example MCP config with every value TBD. Copy it to `.mcp.json` when your servers are approved (see `docs/reference/mcp-setup.md`)
- `docs/reference/` org knowledge placeholders (sources, integrations, architecture context, MCP setup)
- `docs/<stage>/README.md` for requirements, specs, design, security, stories, build, test-reports, deploy

## Install (first time)
1. Unzip into the root of your project.
2. Copy the starter files, **without overwriting anything that already exists**:
   - macOS / Linux: `cp -Rn .sdlc-agents/starter/. .`
   - Windows (PowerShell or cmd): `robocopy .sdlc-agents\starter . /E /XC /XN /XO`
3. If `CLAUDE.md` already existed, yours was kept (`node tools/install.mjs` prints a reminder). Open `.sdlc-agents/starter/CLAUDE.md` and merge the sections you are missing.
4. Fill in the TODOs in `CLAUDE.md`: project name, commands, identity provider, environments.
5. Connectors: open `.claude/sdlc/connectors/sdlc.connectors.json`, fill in any entry you need (URLs and the NAME of each token's environment variable, never a token), then run `node .claude/sdlc/connectors/connect.mjs --dry-run` and `node .claude/sdlc/connectors/connect.mjs`. Set each environment variable on your own machine. If `.claude/settings.json` already existed, the script merges the hooks into it and keeps your settings.
6. Commit `.claude/`, `docs/`, `CLAUDE.md` and `.claude/sdlc/connectors/sdlc.connectors.json` so the whole team shares them. Do not commit tokens.

## Use
Read `.claude/sdlc/WORKFLOW.md`. It lists each stage, which agent to use, what it reads and writes, and a starter prompt. Run the stages in order for each feature.

## Update
1. Download the newer zip and unzip it over the project. Only the framework files in the table above are overwritten. Starter files stay in `.sdlc-agents/starter/` and your project copies are never touched.
2. Check `version` in `.sdlc-agents/MANIFEST.json` and the framework release notes. If a new starter file was added, copy it by hand.
3. **Your connector file is in the folder an unzip overwrites.** `.claude/sdlc/connectors/sdlc.connectors.json` is shipped with the package, so unzipping a newer zip over the project replaces it with the maintainer's default. Commit it before you update, and restore it afterwards (`git checkout -- .claude/sdlc/connectors/sdlc.connectors.json`, or copy your saved version back). `node tools/install.mjs` keeps an existing copy for you.
4. Run `node .claude/sdlc/connectors/connect.mjs` again. An update replaces the generated connector scripts and guide with the maintainer's versions, and the script rebuilds them from your file.
5. Do not edit the framework files in your project. Raise changes against the framework repository.

## Rules
- Install only one target per project. Do not also unzip the Copilot package, because Copilot reads `.claude/agents` as well and would show duplicate agents.
- Fill in `docs/reference/*.md` before relying on org-specific skills.
- Agents that have Write may write only their own `docs/` file. That is an instruction, not enforcement. Use permissions or hooks for a hard guarantee.

## Quick check
1. In a new Claude Code session run `/list-agents`. All 11 agents, including `sdlc-lead` and `sdlc-router`, should be listed.
2. Type `/sdlc-` in a new session. The stage commands should appear. Run `/sdlc-agents bug fix` and check it lists the installed agents and an order. If the feature name does not reach the agent, tell us, because the argument placeholder is unverified.
3. Run `/sdlc-bugfix BUG-1 test` and check it starts `qa-engineer` first, then stops for your approval. If the agents are not started, check that the Agent tool is allowed in the session.
4. Ask the spec agent to write a spec for a tiny feature from a two-line requirement. It should read `.claude/skills/spec-driven-development/SKILL.md` and write `docs/specs/<feature>.md` with numbered requirements and Given/When/Then criteria.
5. Run `node .claude/sdlc/evals/run.mjs`. It checks the installed agents against the behavior contracts and should end with `0 failed`. Commit `.github/workflows/sdlc-ci-build.yml` and open a pull request to see the same check run as the `agent-checks` job in GitHub Actions.
