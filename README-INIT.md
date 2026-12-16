# Guided setup (init scripts)

Run one script, answer a few questions, and your project has the SDLC agents, your connectors and a passing check. Use it instead of the manual steps in [README.md](README.md). It does the same things and asks before it writes anything.

## 1. Get the framework

```sh
git clone https://github.com/sivapokuriacn/sdlcagentframework.git
cd sdlcagentframework
```

No Git yet? Download the repository as a zip from GitHub, unzip it, and open a terminal in that folder. The script will tell you what to install.

## 2. Run the script for your system

| Your system | Command | Replace |
|---|---|---|
| macOS, Linux, WSL, Git Bash | `./init.sh` | nothing |
| Windows (Command Prompt or PowerShell) | `init.cmd` | nothing |
| Any system with Node 20+ | `node tools/init.mjs` | nothing |

All three do the same. `init.sh` and `init.cmd` are small launchers that check Node and then start `tools/init.mjs`. If `./init.sh` says "permission denied", run `chmod +x init.sh` once.

## 3. What it asks

The script prints a numbered list for each question. Answer with a number or a name. Separate several with commas. Press Enter for none. Text in `[brackets]` is the default that Enter accepts.

| Question | Example answer | Notes |
|---|---|---|
| Project folder | `~/work/orders-service` | The repository that will use the agents. It is created if you say yes. |
| Tool | `1` or `claude` | `claude` for Claude Code, `copilot` for GitHub Copilot in VS Code. One tool per project. |
| tracker | `2` or `jira` | Where stories and bugs live: `github`, `jira`. |
| knowledge | `1` or `confluence` | Where documents live: `confluence`, `sharepoint`, `google-drive`, `local-files`. |
| host | `1,2` or `github,gitlab` | Where code and pull requests live: `github`, `gitlab`, `bitbucket`, `azure`. |
| URL for each server | Enter | The suggested URL for Jira, Confluence, GitHub and Google Drive. GitLab, Azure DevOps, SharePoint and Bitbucket have no default: type your URL, or press Enter to add it later. |

It then prints a **Plan** and asks `Install and apply this? [Y/n]`. Nothing is written before you say yes.

## 4. What it does, in order

1. **Checks your computer.** It shows the Node version (20 or newer is needed) and whether Git is installed. A missing Git is reported with the install command for your system, and the script asks before running it.
2. **Installs the agents** into your project. Files you already have (`CLAUDE.md`, `docs/`, settings) are kept.
3. **Saves your choices** in `<guide>/connectors/sdlc.connectors.json` (`.claude/sdlc/...` for Claude, `.github/sdlc/...` for Copilot). Only URLs and the NAMES of token variables go in the file, never a token.
4. **Shows what the connectors would change**, asks, then applies them: the MCP file (`.mcp.json` or `.vscode/mcp.json`), each agent's tool list, and the CI workflow.
5. **Runs the agent checks.** You should see `76/76 checks passed` for Claude or `64/64` for Copilot.
6. **Prints what is left for you.**

## 5. What is left for you

1. **Set each token variable** that the script printed as `NOT SET`, on your machine only. Replace `<your-token>` with your own token:

   ```sh
   export ATLASSIAN_TOKEN=<your-token>          # macOS, Linux, WSL, Git Bash
   ```
   On Windows (open a new terminal afterwards):

   ```bat
   setx ATLASSIAN_TOKEN "<your-token>"
   ```

   Put the `export` line in `~/.zshrc` or `~/.bashrc` to keep it. For Copilot, VS Code asks for each token when you start the server, so no variable is needed.
2. **Fill in the project facts.** Open `CLAUDE.md` (or `.github/copilot-instructions.md`) and replace each `TODO`. Find them with `grep -n TODO CLAUDE.md`.
3. **Open the project in your tool** and run `/sdlc-agents`. In Claude Code, authorise each server with `/mcp`.
4. **Start work.** For example `/sdlc-feature order-history Let customers see their past orders online and in store`.
5. **Commit the shared files** and never a token.

## Skip the questions

Every question has a flag. Use them to repeat a setup or script it. `--yes` accepts every default and every confirmation. `--dry-run` prints the plan and writes nothing.

```sh
./init.sh --project ~/work/orders-service --tool claude --tracker jira --knowledge confluence --host github --yes
```

Change these values for your project:

| Part | Replace with |
|---|---|
| `~/work/orders-service` | your project folder |
| `claude` | `claude` or `copilot` |
| `jira` | `github`, `jira`, or `""` for none |
| `confluence` | `confluence`, `sharepoint`, `google-drive`, `local-files`, or `""` |
| `github` | `github`, `gitlab`, `bitbucket`, `azure`, or `""` |

A server with no default URL needs its own flag, named after the server, for example `--url-gitlab https://git.mycompany.com/api/v4/mcp`. Add one for each such server you chose.

On Windows use `init.cmd` instead of `./init.sh`, with the same flags on one line.

| Flag | Meaning |
|---|---|
| `--project <folder>` | Project to install into. |
| `--tool claude\|copilot` | Which tool. |
| `--tracker`, `--knowledge`, `--host` | Comma-separated options, or `""` for none. |
| `--url-<server>` | URL for one server, for example `--url-gitlab`, `--url-azure-devops`. |
| `--yes` | Accept defaults and confirmations. |
| `--dry-run` | Show the plan, write nothing. |
| `--install-missing` | Install a missing Git without asking (needs your system's package manager). |

## If something goes wrong

| You see | Do this |
|---|---|
| `Node is not installed` or `needs Node 20 or newer` | Let the launcher install it when it offers (Homebrew on macOS, winget on Windows), or install it from https://nodejs.org/en/download. On Windows open a **new** terminal afterwards. |
| `Git ... MISSING` | Optional. Install it with the command shown (`brew install git`, `winget install --id Git.Git -e`, `sudo apt-get install -y git`), or from https://git-scm.com/downloads. |
| `"x" is not one of ...` | You typed something not in the list. Use a number or one of the names shown. |
| `no URL yet for: gitlab` | Add the URL under `"integrations.mcp"` in `sdlc.connectors.json`, then run `node <guide>/connectors/connect.mjs` in the project. |
| `Warning: ... still uses an example URL` | The URL has `example.com` in it. Replace it with the real one and run `connect.mjs` again. |
| `ATLASSIAN_TOKEN  NOT SET` | Expected until you set the variable (section 5). |

Running the script again on the same project is safe: your edits are kept, and choices you give again replace the old ones by server name.

## What it never does

It never stores or prints a token, never edits files outside the project folder you name, and never installs software without asking first (except with `--install-missing`). The install commands it offers come from the system's own package manager, and the script shows each one before running it.

## Notes and limits

- The suggested URLs come from the vendors' documentation and have not been tested here. Check them before relying on them.
- `init.cmd`, `update.cmd` and the Windows install commands (`winget`) have not been run on Windows. `init.sh`, `update.sh` and the scripts behind them have been run on macOS only.
- The agents, MCP names, hooks and trigger workflows are still untested in a real project (see the limits in README.md).
- Python and a `.py` launcher are not needed: Node 20 is the only requirement, and the wizard is the same code on every system.

## Updating a project later

`update.sh` (or `update.cmd` on Windows) brings a project that already uses the framework up to the latest version. Run it from the framework folder: `./update.sh ~/work/my-project`. It pulls the framework, commits your uncommitted work first (it asks), installs the new files, rebuilds the connector files and runs the agent checks. `--dry-run` shows what would change and writes nothing. It never pushes and never overwrites your `docs/`, code, project instructions file, settings or connector file. Details and the by-hand steps are in the main [README](README.md#updating-later).

Both `init.sh` and `update.sh` also offer to merge the suggested permissions (`.sdlc-agents/starter/.claude/settings.sdlc-suggested.json`) into `.claude/settings.json`. By default every Bash command is allowed and file edits in the project are accepted without a prompt (`acceptEdits` mode), but `git push`, `gh pr merge`, `npm publish`, `terraform apply`, `kubectl apply`, `curl`, `wget`, `ssh` and `sudo` still ask, and secrets, force-push, `reset --hard` and `rm -rf` stay blocked by the deny list and the three safety hooks. Pass `--narrow-permissions` to allow only a named list of routine commands instead, or `--no-permissions` to leave the file alone. Commit `.claude/settings.json` so the team shares it.
