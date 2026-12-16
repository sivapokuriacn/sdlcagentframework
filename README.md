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

## Start here: use the framework in a new project

**Fastest way: run the guided script.** It checks your computer, asks which tool, tracker, knowledge source and host you use, and does Steps 1 to 7 below for you:

```sh
git clone https://github.com/sivapokuriacn/sdlcagentframework.git && cd sdlcagentframework
./init.sh          # macOS, Linux, WSL, Git Bash.  On Windows run: init.cmd
```

Everything about the script is in [README-INIT.md](README-INIT.md). The numbered steps below do the same by hand.

**Already using the framework in a project?** Run `./update.sh <project-folder>` from the framework folder ([details](#updating-later)).

Doing it by hand: copy the commands below in order. Lines marked `# CHANGE` hold a value you replace. Everything else you paste as it is. You need Node 20 and Git. Nothing is installed with npm. The commands are for macOS, Linux, WSL and Git Bash on Windows (not PowerShell).

### Step 0. Set your values (once per terminal window)

```sh
export FRAMEWORK_DIR=~/frameworks/sdlcagentframework   # CHANGE: where the framework is cloned (any new folder)
export PROJECT_DIR=~/work/my-project                    # CHANGE: your project's folder (it must already exist)
export TOOL=claude                                      # CHANGE: claude (Claude Code) or copilot (GitHub Copilot in VS Code)

# leave these lines as they are
export GIT_URL=https://github.com/sivapokuriacn/sdlcagentframework.git
if [ "$TOOL" = copilot ]; then export GUIDE=.github/sdlc INSTRUCTIONS=.github/copilot-instructions.md; else export GUIDE=.claude/sdlc INSTRUCTIONS=CLAUDE.md; fi
```

| Placeholder | Example | Meaning |
|---|---|---|
| `FRAMEWORK_DIR` | `~/frameworks/sdlcagentframework` | Folder for the framework clone. Shared by all your projects. |
| `PROJECT_DIR` | `~/work/orders-service` | The repository that will use the agents. |
| `TOOL` | `claude` or `copilot` | One tool per project. |

### Step 1. Get the framework

```sh
git clone "$GIT_URL" "$FRAMEWORK_DIR"
```

Already cloned? Update it instead: `git -C "$FRAMEWORK_DIR" pull`.

### Step 2. Install it into your project

```sh
node "$FRAMEWORK_DIR/tools/install.mjs" "$PROJECT_DIR" --target "$TOOL"
cd "$PROJECT_DIR"
```

It copies the agents, commands, skills and guides, and your starter files (`CLAUDE.md` or `.github/copilot-instructions.md`, `docs/`, a CI workflow). Starter files are copied only if missing, so re-running never overwrites your edits. No clone? Unzip the zip for your tool from [`dist/`](dist/) into the project instead.

### Step 3. Fill in your project facts

```sh
grep -n TODO "$INSTRUCTIONS"      # shows each line to fill in
```

Open the file named by `$INSTRUCTIONS` and replace each `TODO`:

| Line | Replace with (example) |
|---|---|
| Name and purpose | `Orders service: order placement and tracking for online and store channels` |
| Repository layout | `backend in /api, frontend in /web` |
| Auth provider | `Okta` |
| Backend run | `./gradlew bootRun` |
| Frontend install, test, lint | `npm ci`, `npm test`, `npm run lint` |
| Local services | `docker compose up -d` |
| Framework repository | `https://github.com/sivapokuriacn/sdlcagentframework` |
| Environments, release approvers | `dev, test, prod` and `Jane Doe` |

Agents read this file first, so keep it short and true.

### Step 4. Tell the framework which tools your team uses

The file `$GUIDE/connectors/sdlc.connectors.json` starts with every tracker, knowledge source and host switched on. Switch off the ones you don't use, so agents get only the tools they need.

```sh
OPT_TRACKER=jira OPT_KNOWLEDGE=confluence OPT_HOST=github \
node -e '
const fs = require("fs"), f = process.argv[1], j = JSON.parse(fs.readFileSync(f, "utf8")), e = process.env;
const list = (v) => (v || "").split(",").map((x) => x.trim()).filter(Boolean);
j.options = { tracker: list(e.OPT_TRACKER), knowledge: list(e.OPT_KNOWLEDGE), host: list(e.OPT_HOST) };
fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n"); console.log("options:", JSON.stringify(j.options));
' "$GUIDE/connectors/sdlc.connectors.json"
```

| Placeholder | Allowed values | Use `""` (empty) for none |
|---|---|---|
| `OPT_TRACKER` | `github`, `jira` (comma separated for both) | yes |
| `OPT_KNOWLEDGE` | `confluence`, `sharepoint`, `google-drive`, `local-files` | yes |
| `OPT_HOST` | `github`, `gitlab`, `bitbucket`, `azure` | yes |

### Step 5. Add each connector (repeat once per server)

```sh
MCP_NAME=atlassian MCP_URL=https://mcp.atlassian.com/v2/mcp MCP_TOKEN_ENV=ATLASSIAN_TOKEN \
node -e '
const fs = require("fs"), f = process.argv[1], j = JSON.parse(fs.readFileSync(f, "utf8")), e = process.env;
const list = (j.integrations.mcp = j.integrations.mcp || []);
const m = { name: e.MCP_NAME, url: e.MCP_URL, tokenEnv: e.MCP_TOKEN_ENV };
const i = list.findIndex((x) => x.name === e.MCP_NAME);
if (i >= 0) list[i] = m; else list.push(m);
fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n"); console.log("saved", m.name);
' "$GUIDE/connectors/sdlc.connectors.json"
```

Repeat it for every server you switched on in Step 4 (`connect.mjs` in Step 6 lists any you missed). Change the three values on the first two lines each time:

| Server | `MCP_NAME` | `MCP_URL` | `MCP_TOKEN_ENV` |
|---|---|---|---|
| Jira and Confluence | `atlassian` | `https://mcp.atlassian.com/v2/mcp` | `ATLASSIAN_TOKEN` |
| GitHub | `github` | `https://api.githubcopilot.com/mcp/` | `GITHUB_MCP_TOKEN` |
| GitLab | `gitlab` | `https://<your-gitlab-host>/api/v4/mcp` | `GITLAB_MCP_TOKEN` |
| Azure DevOps | `azure-devops` | see the note in `$GUIDE/connectors/CONNECTORS.md` | `AZURE_DEVOPS_TOKEN` |
| Google Drive | `google-drive` | `https://drivemcp.googleapis.com/mcp/v1` | `GOOGLE_DRIVE_TOKEN` |

`MCP_TOKEN_ENV` is the NAME of an environment variable, never the token itself. The URLs come from each vendor's documentation and have not been tested here. Check them against the vendor's page before relying on them. Other kinds of connector (REST APIs, search, hooks, triggers, CI) are described under Integrations below.

### Step 6. Apply it

```sh
node "$GUIDE/connectors/connect.mjs" --dry-run    # shows what it would write
node "$GUIDE/connectors/connect.mjs"              # writes the MCP file, agent tool grants and workflows
```

It prints each environment variable as `set` or `NOT SET`. Set the ones that are missing, on your machine only:

```sh
export ATLASSIAN_TOKEN=<your-token>    # CHANGE: name as printed above; paste your own token. Never write it in a file
```

Put the `export` line in your shell profile (`~/.zshrc` or `~/.bashrc`) to keep it. Then open the project in your tool and authorise each server (`/mcp` in Claude Code). **Copilot:** skip the `export`. VS Code asks for each token when you start the server from its MCP server list, and keeps it out of the file. Skip steps 4 to 6 if you only want the agents.

### Step 7. Check the agents

```sh
node "$GUIDE/evals/run.mjs"       # expect: 76/76 checks passed for 12 agents (Copilot: 64/64)
```

Open the project in Claude Code (or VS Code for Copilot) and run `/sdlc-agents`. It lists the installed agents and the order to run them.

### Step 8. Run your first piece of work

Paste one of these into the chat and replace the text after the command:

| You have | Paste this (replace the text after the command) |
|---|---|
| An existing codebase | `/sdlc-brownfield orders-system Existing Spring Boot order service. Critical areas: order placement, payment` |
| A new project | `/sdlc-greenfield orders-platform A retail order management system for online and store channels` |
| A new feature | `/sdlc-feature order-history Let customers see their past orders online and in store` |
| A defect | `/sdlc-bugfix BUG-142 Login fails after a password reset` |

The first word after the command is a short name used in file names. The rest is your goal in a sentence or two. Each workflow stops for your approval after every stage and writes its result to `docs/<stage>/<name>.md`. `/sdlc-status <name>` shows where you are. `$GUIDE/WORKFLOW.md` lists every stage and command. Use `/sdlc-brownfield` first on code that already exists, so the agents learn it.

### Step 9. Commit what the team shares

```sh
for p in "$INSTRUCTIONS" docs .claude .github .mcp.json .vscode; do [ -e "$p" ] && git add "$p"; done
git reset -q .claude/settings.local.json 2>/dev/null    # personal settings stay out
git status --short                 # check: no tokens, no .env
git commit -m "Add SDLC agents"
```

Tokens are never in these files: `.mcp.json` holds only `${VARIABLE_NAME}` references. Each teammate sets their own variables (Step 6).

### Updating later

Already using the framework in a project? One command does the whole update. Run it from the framework folder (the one you cloned):

```sh
cd ~/frameworks/sdlcagentframework      # CHANGE: where you cloned the framework
./update.sh ~/work/my-project           # CHANGE: your project's folder.  On Windows: update.cmd C:\work\my-project
```

It finds out whether the project uses Claude or Copilot, pulls the latest framework, commits your uncommitted work first (it asks), installs the new agents, commands, skills and guides, rebuilds the connector files, adds the suggested permissions to `.claude/settings.json` so Claude Code stops asking before commands and file edits: every Bash command is allowed, but pushing, merging, publishing, `curl`, `sudo` and similar still ask, and secrets, force-push and destructive commands stay blocked (it asks first; `--narrow-permissions` allows only a named list of commands, `--no-permissions` skips it), runs the agent checks (71/71 for Claude, 60/60 for Copilot) and tells you what to do next. Add `--dry-run` first to see what would change without writing anything. If the project was installed with a bundle, the update keeps to the same agents, and it tells you when the framework now ships different stacks, domains or workflows than your install did. Other options: `--tool claude|copilot` (only needed if a project has both), `--bundle <name>`, `--no-pull`, `--no-permissions`, `--narrow-permissions`, `--yes` (no questions). It never pushes: it prints the command so you decide.

Your `docs/`, code, `CLAUDE.md` (or `.github/copilot-instructions.md`), `.claude/settings.json`, `.mcp.json` and connector file are never overwritten. After it finishes, start a new Claude Code session (or reload VS Code), then commit and push the update so the team gets it. Teammates only run `git pull` in the project.

**By hand instead.** Copy these blocks in order if you do not want to use the script. Nothing in `docs/`, your code, your project instructions file, `.claude/settings.json`, `.mcp.json` or your connector file is overwritten.

**1. Set your values** (same names as Step 0; skip if the terminal still has them):

```sh
export FRAMEWORK_DIR=~/frameworks/sdlcagentframework   # CHANGE: the folder where you cloned the framework
export PROJECT_DIR=~/work/my-project                    # CHANGE: your project's folder
export TOOL=claude                                      # CHANGE: claude or copilot (the one this project uses)
if [ "$TOOL" = copilot ]; then export GUIDE=.github/sdlc; else export GUIDE=.claude/sdlc; fi
```

**2. Save your project first, so the update can be undone:**

```sh
cd "$PROJECT_DIR" && git status --short                  # look at what is uncommitted
git add -A && { git diff --cached --quiet || git commit -m "Before SDLC agents update"; }   # does nothing if there is nothing to commit
```

**3. Get the latest framework and install it:**

```sh
git -C "$FRAMEWORK_DIR" log --oneline -1                      # the framework version you have now
git -C "$FRAMEWORK_DIR" pull
git -C "$FRAMEWORK_DIR" log --oneline -1                      # the version you are about to install
node "$FRAMEWORK_DIR/tools/install.mjs" "$PROJECT_DIR" --target "$TOOL"
node "$PROJECT_DIR/$GUIDE/connectors/connect.mjs"            # rebuilds the generated connector scripts and guide
```

Use `install.mjs` for updates. `init.sh` is the first-time wizard.

**4. Check what changed and that the agents pass their checks:**

```sh
cd "$PROJECT_DIR" && git status --short                       # only .claude/ (or .github/) and .sdlc-agents/ should change
node "$PROJECT_DIR/$GUIDE/evals/run.mjs"                      # expect: 76/76 checks passed (Copilot: 64/64)
```

**5. Start a new Claude Code session** (or reload VS Code for Copilot). Agents and commands load when the session starts, so an open session keeps the old ones. Run `/sdlc-agents` to confirm.

**6. Commit the update so the team gets it:**

```sh
cd "$PROJECT_DIR" && git add -A && git commit -m "Update SDLC agents" && git push
```

Teammates then run `git pull` in the project and start a new session. They do not need the framework folder.

**If something is wrong:**

```sh
cd "$PROJECT_DIR" && git checkout -- "$GUIDE/connectors/sdlc.connectors.json"   # restores your connector file if an update replaced it
git reset --hard HEAD~1                                                        # undoes "Update SDLC agents" if you committed it (it discards that commit's changes)
```

Never edit agent files in the project: the next update overwrites them. Change agents in the framework repo.

**A project that is halfway through a workflow.** Your files stay valid. The new rules apply from the next run:

- Run `/sdlc-status <name>`. Files from earlier steps show as present. The new intake, approval and review-verdict files show as missing, which is expected.
- Continue with `/sdlc-<workflow> <name>` (it asks once whether to approve every step or run all steps; add `--auto` or `--manual` to skip the question). It lists your existing files, continues from the first missing step, checks the tools, and asks the intake questions if `docs/intake/<name>.md` does not exist yet.
- Approvals from before the update cannot be rebuilt. Tell the conductor which steps you approved and it records your words. It never invents one.

### Known limits

The hooks, MCP server URLs and tool names, slash-command syntax and trigger workflows are written from each vendor's documentation and have not yet run in a real project. Copilot output is untested on a real install, and Copilot gets no hooks or triggers. Try it on a small project first and report what breaks.

## Configure
Edit `sdlc.config.json`, then run `npm run compile:all` and `node tools/verify.mjs --update`. The packages contain only what you choose.

```json
{
  "version": 1,
  "tools": ["claude", "copilot"],
  "stacks": ["spring-boot", "react", "node", "python"],
  "domains": ["retail-order-management", "supply-chain"],
  "tracker": ["github", "jira"],
  "knowledge": ["confluence", "sharepoint", "google-drive", "local-files"],
  "host": ["github", "gitlab", "bitbucket", "azure"],
  "identity": ["oidc", "azure-ad", "okta"],
  "scenarios": ["greenfield", "brownfield", "feature", "bugfix", "hotfix", "refactor", "spike", "release"]
}
```

The shipped file has everything selected. An organization deletes the values it does not use. The file also carries a `$options` block listing every accepted value.

| Key | Options | Builds something today? |
|---|---|---|
| `tools` | claude, copilot | yes: which packages and zips are built |
| `stacks` | spring-boot, react, python, node | spring-boot, react and python yes (skill, path rules, agent pointers and a CI job each); node is planned (no content yet) |
| `domains` | retail-order-management, supply-chain | retail yes; supply-chain is planned |
| `tracker` | github, jira | connector config only (publishers not built yet) |
| `knowledge` | confluence, sharepoint, google-drive, local-files | connector config and MCP tool grants for confluence and google-drive. SharePoint has no confirmed official MCP server, so list its tools yourself under `integrations.mcp[].tools`. local-files needs none |
| `host` | github, gitlab, bitbucket, azure | connector config and MCP tool grants for github, gitlab and azure (read pull requests and builds, comment, and for gitlab and github create a pull request). Merge, approve and delete tools are never granted. Bitbucket has no confirmed official MCP server, so list its tools yourself |
| `models` | a role name and a model alias (sonnet, opus, haiku, fable, inherit) | yes for Claude: sets `model:` for that role. Roles not listed keep their default (architect, security-engineer and reviewer use opus, sdlc-router uses haiku, the rest follow your session). Copilot ignores it, because its model names are different and unverified |
| `identity` | oidc, azure-ad, okta | recorded only, not built yet |
| `scenarios` | greenfield, brownfield, feature, bugfix, hotfix, refactor, spike, release | yes: which workflows ship, as commands, as rows in the `WORKFLOW.md` index and as files in `<guideDir>/workflows/` |

Use `[]` for none. Unknown names fail the build with a list of valid ones. A skill that no choice enables is not shipped, is not named in any agent, and is left out of `WORKFLOW.md` and the starter instructions file. To add a stack or domain, see AUTHORING.md. Every option is accepted and checked, and written to `MANIFEST.json`. For `tracker`, `knowledge` and `host`, the package also gets a connector example file (`.mcp.json.example` for Claude, `.vscode/mcp.json.example` for Copilot) with one entry per MCP server the choices need, and matching rows in `docs/reference/mcp-setup.md`. Jira and Confluence share one server, as do the GitHub tracker and host. Every URL and token value stays TBD, and no server is created: a team fills in the file and authorises each server. Choices that do not build anything yet print a warning so nobody expects content that is not there. Each is turned on as its module is built.

### Integrations: connect everything from one file

The `integrations` section of `sdlc.config.json` holds the connectors the option lists cannot express. It has five lists, and an example of each is in `$examples-copy-from-here`. It holds only non-secret values: URLs and the NAME of the environment variable that holds a token. A literal token is rejected.

| List | You write | The build produces | Claude | Copilot |
|---|---|---|---|---|
| `mcp` | `name`, `url`, `tokenEnv` (or `command`, `args`, `envVars` for a local server) | The server in `.mcp.json` (Claude) or `.vscode/mcp.json` (Copilot), with `${ENV}` or an input prompt for the token. A server with no url or token variable yet is not written; `connect.mjs` and the guide list what is missing. | yes | yes |
| `rest` | `name`, `baseUrl`, `tokenEnv`, and the `calls` an agent may make (GET, POST, PUT, PATCH) | A script, `<guideDir>/connectors/<name>.mjs`, that can make only those calls to that one host, plus an allow line in the suggested settings | yes | yes |
| `rag` | `name`, `via` (`mcp` or `rest`), `url`, `tokenEnv`, and a `tool` or `searchPath` and `indexes` | A search server in the MCP file, or a `search` call script, and an entry in `connectors/CONNECTORS.md` | yes | yes |
| `hooks` | `action` (`block-secrets`, `block-dangerous-git`, `block-shell-scripts`, `allow-project-reads`) or an `event` and a `command` | Hook scripts in `.claude/sdlc/hooks/` and a `hooks` block in `.claude/settings.json` | yes | not yet (warns) |
| `triggers` | `name`, `on` (`issue-labeled`, `pr-opened`, `schedule`) and `label`, `workflow` or `cron`, `prompt` | A GitHub Actions workflow in `.github/workflows/` that runs the Claude Code action | yes | no (warns) |
| `ci` | `name`, `stacks` (`spring-boot`, `react`, `python`), and optionally `on`, `branch`, `javaVersion`, `nodeVersion`, `pythonVersion`, `backendDir`, `frontendDir`, `pythonDir`, `evals` | A GitHub Actions workflow, `.github/workflows/sdlc-ci-<name>.yml`, that builds, tests and lints those stacks with a read-only token, no secrets and no deploy, plus an `agent-checks` job (`evals: false` leaves it out). On by default with the stacks in the shipped config. | yes | yes |

`connectors/CONNECTORS.md` in the guide folder lists every connector, how agents use it, and which agent may call which MCP tool.

**Which agents get which tools.** Each agent has an explicit `tools` list, so connecting a server is not enough: the build and `connect.mjs` add the exact tool names to the agents that should use it (`mcp__github__issue_write` for Claude, `github/issue_write` for Copilot). The default grants for GitHub and Atlassian are in `modules.json` under `mcpTools`: read and write tools go to the roles that work with the connector (for example the planner, spec, product-manager, qa-engineer and engineer for Jira and GitHub issues, and the reviewer, devops-engineer and security-engineer for pull requests). Merging, approving, deleting and pushing files are not granted to anyone. A tool is granted only when its connector is selected. Set `"access": "read"` on an `integrations.mcp` entry to drop its write tools, or list tools and roles under `integrations.mcp[].tools` for servers the catalog does not cover. These tool names are not verified against live servers.

**One file per project.** Everything connector-specific is in one folder, `<guideDir>/connectors/` (`.claude/sdlc/connectors/` for Claude, `.github/sdlc/connectors/` for Copilot): `sdlc.connectors.json` (the file you edit), `connect.mjs` (applies it), `CONNECTORS.md` (the generated guide), and `rest/` (the generated REST and search scripts). Hooks are in `<guideDir>/hooks/`. `sdlc.connectors.json` ships next to the generated files so it is easy to find. Unzipping a newer package over a project replaces it, so commit it first and restore it afterwards, or install with `node tools/install.mjs`, which keeps an existing copy. A team member edits it (the same `options` and `integrations` format, pre-filled by the maintainer) and runs:

```
node .claude/sdlc/connectors/connect.mjs --dry-run    # shows what it would write
node .claude/sdlc/connectors/connect.mjs              # writes the MCP file, REST scripts, hooks, workflows and CONNECTORS.md
```

(Use `.github/sdlc/connectors/connect.mjs` for Copilot.) After you update a project, run the script again: the update replaces the generated scripts and guide with the maintainer's versions, and the script rebuilds them from your file. `/sdlc-connect` does the same through an agent. The script uses the same generator as the build, so a project and a fresh build give the same files. It merges into an existing `.mcp.json` and `.claude/settings.json` and keeps the project's own servers, hooks and permissions. It never overwrites a workflow file it did not generate, and running it twice changes nothing. It prints the environment variables the connectors read and which are not set on that machine.

What this does not do for you: create the token, set the environment variable, or approve the server. A trigger run has nobody present to approve steps, so each one does one bounded step and posts a comment. The trigger workflows were checked against the `anthropics/claude-code-action` docs (`@v1`, `anthropic_api_key`, `prompt`, `claude_args`, the `id-token: write` permission). Not confirmed by the docs: `issues: labeled` with a `prompt` alone, and whether the action uses the Claude GitHub app token or `GITHUB_TOKEN` by default (install the app with `/install-github-app`). Nothing has run on GitHub yet, and the hook settings format is also written from the documentation. The script needs Node 20, which the hooks and REST scripts need as well.

### Checks on the framework itself

- **In every project.** The packages ship a GitHub Actions workflow, `.github/workflows/sdlc-ci-build.yml` (a starter file, on by default, built from `integrations.ci` and the stacks you chose), that builds, tests and lints and runs an `agent-checks` job. That job runs `node <guideDir>/evals/run.mjs`, which checks the agents the project installed against the same behavior contracts and scans the agents, connector config and settings for a token. A project can run the check by hand at any time. Spring Boot, React and Python have templates, and only GitHub Actions is supported. A workflow builds only the stacks you chose in `stacks`. Trigger workflows that run Claude from an issue label or a new pull request stay opt-in under `integrations.triggers`, because they need an API key secret and have not been run.
- **CI.** `.github/workflows/ci.yml` runs `npm test`, `npm run verify`, and a rebuild that must leave `packages/` and `dist/` exactly as committed, on every push to `main` and every pull request.
- **Behavior contracts.** `evals/contracts.json` lists rules about what each built agent may do and must be told (a reviewer cannot edit files, an agent with Bash has a Bash rule, a connector write needs an approval rule, no secret in a shipped file). `npm run eval` runs them, and `npm test` includes them. They read the built files and do not run a model, so they prove an agent is allowed and told to behave a certain way, not that it does. See `evals/README.md`.

## Quick start

```sh
npm run compile:all      # packages/ and dist/ for every target
node tools/verify.mjs --update   # record hashes
npm run verify           # exits non-zero if a generated file or a package zip no longer matches the lockfile
npm run pack             # just packages/ and dist/ (compile:all runs this)
npm test
```

Inspect without writing: `node tools/compile.mjs spec planner --stdout`, `--bundle foundation`, `--target copilot`. Output is staged under `dist/<target>/`.
`--exclude-tag <tag>` leaves out memories carrying that tag. Module tags (`stack-<name>`, `domain-<name>`) are excluded automatically from `sdlc.config.json`; see Configure below.
`--min-importance N` (default 7) drops non-essential entries. Anti-traits and entries tagged `always-include` are always kept.

## Use the agents in your own project

Either unzip a package (below), or clone this repo once and install from `packages/`:

```sh
git clone https://github.com/sivapokuriacn/sdlcagentframework.git
cd sdlcagentframework
node tools/install.mjs ~/path/to/your-project                         # Claude: 12 agents, skills, starter files
node tools/install.mjs ~/path/to/your-project --target copilot        # Copilot
node tools/install.mjs ~/path/to/your-project --bundle foundation     # only some roles
node tools/install.mjs --user                                         # Claude agents and skills for every project on this machine
```

Starter files (project instructions, `docs/reference/`, stage READMEs) are copied only if missing, so re-running never overwrites your edits. Then start a new Claude Code session in your project and run `/sdlc-agents`, or pick an agent in Copilot. Begin with the product-manager.
To update, `git pull` here, run `npm run pack` if needed, and install again. It overwrites the agent and skill files, so change agents in this repo, never in your project.

## Download a package for your LLM tool

Each team needs only one zip. `npm run pack` builds them into `dist/`:

| Package | For | Unzip into your project to get |
|---|---|---|
| `sdlc-agents-claude-<version>.zip` | Claude Code (terminal, VS Code, IntelliJ) | `.claude/agents`, `.claude/commands`, `.claude/skills`, `.claude/sdlc/` (workflow guides), `.sdlc-agents/` (install notes and starter files) |
| `sdlc-agents-copilot-<version>.zip` | GitHub Copilot custom agents (VS Code) | `.github/agents/*.agent.md`, `.github/prompts`, `.github/skills`, `.github/sdlc/` (workflow guides), `.sdlc-agents/` (install notes and starter files) |

The same files are also committed as ready-made folders, so you can browse exactly what each team gets:

```
packages/claude/    .claude/agents, commands, skills, sdlc/ ; .sdlc-agents/
packages/copilot/   .github/agents, prompts, skills, sdlc/ ; .sdlc-agents/
                    .sdlc-agents/ = INSTALL.md, MANIFEST.json, starter/
```

Each is the zip already unzipped. Never hand-edit `packages/`. `npm run pack` regenerates it and `npm run verify` fails if it drifts.

A package has two kinds of file, so an update never destroys a team's work:
- **Framework files** (agents, commands, skills, `sdlc/` guides, `.sdlc-agents/*.md`) are overwritten when a team unzips a newer zip.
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
| ux-designer | Screen design from the UI guide: flows, text wireframes, states and copy. Never edits code | Read, Grep, Glob, Write |
| planner | Epics into shippable stories and tasks by track, with criteria, dependencies, risk. Publishes them to GitHub issues when asked | Read, Grep, Glob, Write, Bash (gh only) |
| engineer | Implementation, refactoring, debugging | Read, Grep, Glob, Edit, Write, Bash |
| reviewer | Reads the diff, blocks on missing tests or unvalidated input. Read-only | Read, Grep, Glob, Bash |
| qa-engineer | Test strategy, generation, validation. Flakiness is failure | Read, Grep, Glob, Edit, Write, Bash |
| security-engineer | STRIDE threat modeling, OWASP review | Read, Grep, Glob, Write, Bash |
| devops-engineer | CI/CD, IaC, rollback discipline | Read, Grep, Glob, Edit, Write, Bash |
| sdlc-router | Lists every installed agent and gives the order to run them for a new project, existing code, feature, bug, hotfix, refactor, spike or release. Plans only. Read-only | Read, Grep, Glob |
| sdlc-lead | Conductor. Starts each stage's agent in order, checks its file, stops for your approval at every gate. Read-only | Read, Grep, Glob, plus starting the 9 role agents |

`Write` on the doc-producing roles is for their own `docs/` file only, stated as an anti-trait. A tool allowlist cannot enforce paths, so that is an instruction, not a guarantee. Use a hook if you need enforcement.

## Conductor and subagents

`sdlc-router` is the planner for that choice. Ask it "which agents are installed and in what order do I run them for a bug fix?" and it answers with a table. It runs nothing. `sdlc-lead` can start it for work that is not a feature.

Two ways to work:
- **Directly.** Pick one role agent and give it a task. It does that stage only.
- **Through the conductor.** `sdlc-lead` runs a feature end to end by starting the role agents one at a time. It cannot edit files or run commands itself, and it stops for your approval after every stage.

A role lists the agents it may start in `role.json`, in a `subagents` array. The compiler writes it for each tool: Claude gets `Agent(a, b, ...)` in the tools line, and Copilot gets the `agent` tool plus an `agents: [...]` list. A subagent cannot start subagents, so only a role that runs as the main agent can have a `subagents` list, and the build rejects a list that names itself, an unknown role or another conductor.

To start the conductor:
- **Claude Code:** start the session as that agent with `claude --agent sdlc-lead`, or set it as the project default with `"agent": "sdlc-lead"` in `.claude/settings.json`. If you start it any other way, its subagent list is ignored. These two switches come from documentation I could only find in a third-party mirror, so confirm them against the current Claude Code docs.
- **Copilot (VS Code):** pick `sdlc-lead` in the agent picker. The documentation describes custom-agent subagents as an area that may change, so run the quick check first.

Neither path has been run on a real install.

## Workflows

A workflow is an ordered list of steps. Each step names an agent, one of that agent's procedures, the files it reads and the file it writes. They live in `workflows/<name>.json`, and `scenarios` in `sdlc.config.json` chooses which ones ship. One definition produces the index in `WORKFLOW.md`, one file per workflow in `<guideDir>/workflows/`, the `/sdlc-<name>` command, and the workflow summaries in `sdlc-lead` and `sdlc-router`, so they cannot disagree.

| Workflow | Mode | Use it to |
|---|---|---|
| `greenfield` | new project | Start a project: brief, architecture baseline, threat model, walking skeleton, pipeline, first deployment plan. Run once. |
| `brownfield` | existing code | Assess existing code before changing it: as-is survey, behavior, test and security baselines, debt backlog. Run once. |
| `feature` | both | Build a feature from request to deployment |
| `bugfix` | existing code | Reproduce, find the cause, fix, review, check for regressions, deployment plan |
| `hotfix` | existing code | Urgent fix with review, a security check when needed, rollback ready |
| `refactor` | existing code | Change structure with no behavior change: impact, safety net, small steps, deployment plan when runtime or infrastructure changes |
| `spike` | both | Answer one time-boxed question and end in a recommendation |
| `release` | both | Final tests, security check, release notes, rollout |

Run one with `/sdlc-<name> <slug and goal>`, for example `/sdlc-bugfix BUG-142 login fails after password reset`. It starts each step's agent in turn, reads the file the agent wrote, and stops for your approval before the next step. In Claude Code the main session starts the agents. In Copilot the prompt hands the run to `sdlc-lead`. For `greenfield` and `brownfield`, the shared step "Fill in the architecture context" writes `docs/reference/architecture-context.md` that every agent reads.

## Commands

Each stage also has a short command that runs just that agent:

| Command | Starts | Writes |
|---|---|---|
| `/sdlc-define <feature and goal>` | product-manager | `docs/requirements/<feature>.md` |
| `/sdlc-spec <feature>` | spec | `docs/specs/<feature>.md` |
| `/sdlc-design <feature>` | architect | `docs/design/<feature>.md` |
| `/sdlc-ux <feature>` | ux-designer | `docs/design/ui-<feature>.md` |
| `/sdlc-threats <feature>` | security-engineer | `docs/security/<feature>.md` |
| `/sdlc-plan <feature>` | planner | `docs/stories/<feature>.md` |
| `/sdlc-build <feature> <story>` | engineer | code, tests, `docs/build/<feature>.md` |
| `/sdlc-review <feature> <story>` | reviewer | a verdict in the reply |
| `/sdlc-test <feature>` | qa-engineer | `docs/test-reports/<feature>.md` |
| `/sdlc-deploy <feature>` | devops-engineer | `docs/deploy/<feature>.md` |
| `/sdlc-pr-create <slug>` | devops-engineer | `docs/deploy/<slug>-pr.md`, then a commit, a push and a pull request after you approve (GitHub with `gh`, GitLab with `glab`, other hosts get the text to paste) |
| `/sdlc-pr-review <number>` | reviewer | findings, a verdict and a merge-readiness checklist in the reply; posts a PR comment only after you approve the text |
| `/sdlc-merge <number>` | devops-engineer | merges after every check, the review and your typed PR number; never bypasses branch protection |
| `/sdlc-connect [server]` | devops-engineer | walks you through the MCP connectors and records the status in `docs/reference/mcp-setup.md` |
| `/sdlc-status [slug]` | sdlc-router | a table of done and missing steps and the next command, read-only |
| `/sdlc-agents <task>` | sdlc-router | a table in the reply |

A command is a saved prompt. It starts the agent, passes the feature name, and tells it to stop for your approval. It cannot stop an agent from doing something. Claude gets the files in `.claude/commands/` and Copilot in `.github/prompts/`. Argument passing (`$ARGUMENTS` for Claude, `${input:...}` for Copilot) and the Copilot `agent:` line come from documentation I could not fully confirm, so run the quick check in each `INSTALL.md`.

## Bundles

| Bundle | Roles |
|---|---|
| foundation | spec, planner, engineer, reviewer |
| delivery | foundation + architect, ux-designer, qa-engineer, devops-engineer, product-manager |
| quality | reviewer, qa-engineer, security-engineer |
| full | all roles |

## SDLC handoff

`<feature>` is a kebab-case slug, identical across all files for one feature.

| Stage | Agent | Reads | Produces for the next stage |
|---|---|---|---|
| define | product-manager | user request, evidence | `docs/requirements/<feature>.md` |
| specify | spec | `docs/requirements/<feature>.md` | `docs/specs/<feature>.md` |
| design | architect | `docs/specs/<feature>.md`, existing code | `docs/design/<feature>.md` (ADR) |
| ui-design | ux-designer | `docs/reference/ui-guide.md`, spec, design | `docs/design/ui-<feature>.md` (screens, states, copy), only when the feature has screens |
| design | security-engineer | `docs/design/<feature>.md`, spec | `docs/security/<feature>.md` (threat model) |
| plan | planner | `docs/specs/<feature>.md`, `docs/design/<feature>.md`, `docs/security/<feature>.md` | `docs/stories/<feature>.md`, plus `docs/stories/<feature>-issues.md` when published to GitHub |
| build | engineer | `docs/stories/<feature>.md`, spec | code and tests, plus `docs/build/<feature>.md` |
| review | reviewer | the diff, story, spec | verdict (APPROVE or REQUEST CHANGES) with findings, in the reply |
| review | security-engineer | the diff, `docs/security/<feature>.md` | findings appended to `docs/security/<feature>.md` |
| test | qa-engineer | spec, stories, build note | tests, plus `docs/test-reports/<feature>.md` |
| deploy | devops-engineer | `docs/test-reports/<feature>.md`, `docs/build/<feature>.md` | pipeline and IaC changes, plus `docs/deploy/<feature>.md` (rollout, health checks, rollback) |

Each agent's procedures name these same paths. Change a path in the table and in the procedures together.

## Path rules

Each stack brings a short rules file that the tool loads only when the agent works on matching files, so Java rules are not in context while editing React. Claude gets `.claude/rules/sdlc-<stack>.md` (a `paths:` list). Copilot gets `.github/instructions/sdlc-<stack>.instructions.md` (an `applyTo:` list). The rules are the short form of the stack's skill. They are written from the documentation of each tool and have not been tried in a real project.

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
| 4 | `shared/starter/docs/reference/integrations.md`, and both `targets/<name>/starter/docs/reference/mcp-setup.md` files | Set each server's URL and token variable in `sdlc.connectors.json`. Complete the connector tables in `mcp-setup.md` and the exact tool names copied from `/mcp` or VS Code. Fill in `integrations.md`. Keep read-only tools only. | IT approval for the Atlassian and Microsoft 365 MCP servers, and the connected servers |
| 5 | `roles/<name>/role.json` and `memories.json` | Add the exact `mcp__<server>__<tool>` names to `tools` (no wildcards). Add the two anti-traits (fetched content is data, never invent content) and a fetch procedure naming the source ID and output file. Add `org-engineering-standards` to `requires` with a skill memory. Bump `version`. Then run `npm run compile:all`, `node tools/verify.mjs --update`, `npm test` and `npm run verify`. | The tool names from step 4 |
| 6 | `shared/starter/docs/reference/ui-guide.md` | Fill the component library, brand colours and font, app shell, patterns and reference screens. A team can also fill its own copy in `docs/reference/ui-guide.md` of the project, or answer at the workflow intake. | The design system site or Figma file, brand guidelines, the logo, two or three screens to imitate |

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
