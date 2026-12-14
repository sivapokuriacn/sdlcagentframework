# SDLC agents for GitHub Copilot

Package: `sdlc-agents-copilot`. Built for Copilot custom agents in VS Code. IntelliJ is not verified (see Known limits).

## What is in this package
| Folder | Kind | On update |
|---|---|---|
| `.github/agents/` | 9 role agents plus the `sdlc-lead` conductor and the `sdlc-router` planner | overwritten |
| `.github/prompts/` | `/sdlc-` stage prompts | overwritten |
| `.github/skills/` | skills the agents read on demand | overwritten |
| `.github/sdlc/WORKFLOW.md`, `.github/sdlc/workflows/*.md`, `.sdlc-agents/INSTALL.md`, `.sdlc-agents/MANIFEST.json` | guides and a SHA-256 per file | overwritten |
| `.github/sdlc/evals/` (`run.mjs`, `contracts.json`) | the behavior checks for your installed agents | overwritten |
| `.github/sdlc/connectors/` (`connect.mjs`, `CONNECTORS.md`, `rest/`, `lib/`) and `.github/sdlc/hooks/` | the connector script, the generated guide, REST and search scripts, hook programs | overwritten, so run `connect.mjs` again after an update. **Exception:** `sdlc.connectors.json` (see Update) |
| `.sdlc-agents/starter/` | files for you to own (see below) | **never copied over your files** |

Starter files are copied into your project once, then they are yours to edit:
- `.github/copilot-instructions.md` project instructions with TODOs
- `.vscode/mcp.json.example` an example MCP config with every value TBD. Copy it to `.vscode/mcp.json` when your servers are approved (see `docs/reference/mcp-setup.md`)
- `.github/workflows/sdlc-ci-build.yml` a build, test and lint workflow for GitHub Actions, built from the stacks you chose, with a job that checks the agents. It deploys nothing and needs no secrets. Edit `integrations.ci` in `.github/sdlc/connectors/sdlc.connectors.json` and run `connect.mjs` to change it, or delete the file to turn it off.
- `docs/reference/` org knowledge placeholders (sources, integrations, architecture context, MCP setup)
- `docs/<stage>/README.md` for requirements, specs, design, security, stories, build, test-reports, deploy

## Install (first time)
1. Unzip into the root of your project.
2. Copy the starter files, **without overwriting anything that already exists**:
   - macOS / Linux: `cp -Rn .sdlc-agents/starter/. .`
   - Windows (PowerShell or cmd): `robocopy .sdlc-agents\starter . /E /XC /XN /XO`
3. If `.github/copilot-instructions.md` already existed, yours was kept. Open `.sdlc-agents/starter/.github/copilot-instructions.md` and merge the sections you are missing.
4. Fill in the TODOs in `.github/copilot-instructions.md`: project name, commands, identity provider, environments.
5. Connectors: open `.github/sdlc/connectors/sdlc.connectors.json`, fill in any entry you need (URLs and the NAME of each token's environment variable, never a token), then run `node .github/sdlc/connectors/connect.mjs --dry-run` and `node .github/sdlc/connectors/connect.mjs`. Copilot reads the MCP file `.vscode/mcp.json`, and VS Code asks for each token when the server starts. Hooks and triggers are not available for Copilot yet.
6. Commit `.github/`, `docs/`, `.github/copilot-instructions.md` and `.github/sdlc/connectors/sdlc.connectors.json` so the whole team shares them. Do not commit tokens.

## Use
Read `.github/sdlc/WORKFLOW.md`. It lists each stage, which agent to use, what it reads and writes, and a starter prompt. Run the stages in order for each feature.

## Update
1. Download the newer zip and unzip it over the project. Only the framework files in the table above are overwritten. Starter files stay in `.sdlc-agents/starter/` and your project copies are never touched.
2. Check `version` in `.sdlc-agents/MANIFEST.json` and the framework release notes. If a new starter file was added, copy it by hand.
3. **Your connector file is in the folder an unzip overwrites.** `.github/sdlc/connectors/sdlc.connectors.json` is shipped with the package, so unzipping a newer zip over the project replaces it with the maintainer's default. Commit it before you update, and restore it afterwards (`git checkout -- .github/sdlc/connectors/sdlc.connectors.json`, or copy your saved version back). `node tools/install.mjs` keeps an existing copy for you.
4. Run `node .github/sdlc/connectors/connect.mjs` again. An update replaces the generated connector scripts and guide with the maintainer's versions, and the script rebuilds them from your file.
5. Do not edit the framework files in your project. Raise changes against the framework repository.

## Rules
- Install only one target per project. Do not also unzip the Claude package, because Copilot reads `.claude/agents` and would show duplicate agents.
- Fill in `docs/reference/*.md` before relying on org-specific skills. Its `mcp-setup.md` is the Copilot version.
- Copilot has no automatic chain between agents here. Run each stage yourself, in order. The files on disk carry the handoff.

## Known limits (read before rolling out)
- **Not tested on a real Copilot install.** The format follows the VS Code custom agent docs. Run the quick check before rolling out.
- **Tool names are mapped, not identical.** Read -> read, Grep/Glob -> search, Edit/Write -> edit, Bash -> execute, WebFetch/WebSearch -> web. Edit and Write both become `edit`, so a doc-writing role can edit any file. "Write only your own docs file" is an instruction only.
- **Read-only roles.** The reviewer gets read, search and execute, with no edit. `execute` can still change files, so its instructions say to run read-only commands only.
- **MCP tools.** `mcp__server__tool` is written as `server/tool`. The VS Code docs document `<server>/*` and do not state a per-tool form, so test it before relying on it.
- **Skills and instructions.** Confirm in your VS Code version that `.github/skills` and `.github/copilot-instructions.md` are read.
- **Behavior differs by model.** Run the quick check on the model your team uses.
- **IntelliJ.** Not verified for this package.

## Quick check
1. Open the project in VS Code with GitHub Copilot Chat. The 9 role agents `sdlc-lead` and `sdlc-router` should appear in the agent picker.
2. Type `/sdlc-` in Copilot Chat. The stage prompts should appear. Run `/sdlc-agents bug fix` and check it lists the installed agents and an order. Check that `/sdlc-spec` opens as the `spec` agent and asks for the feature name. The `agent:` line and the input prompt are unverified.
3. Run `/sdlc-bugfix BUG-1 test` and check it opens as `sdlc-lead`, starts `qa-engineer` first, then stops for your approval.
4. Pick `reviewer` and ask it to edit a file. It should refuse or have no edit tool.
5. Pick `spec` and give it a two-line requirement. It should read `.github/skills/spec-driven-development/SKILL.md` and write `docs/specs/<feature>.md`.
6. Run `planner` on that spec. It should write `docs/stories/<feature>.md` that cites the spec's requirement IDs.
7. Run `node .github/sdlc/evals/run.mjs`. It checks the installed agents against the behavior contracts and should end with `0 failed`. Commit `.github/workflows/sdlc-ci-build.yml` and open a pull request to see the same check run as the `agent-checks` job in GitHub Actions.
