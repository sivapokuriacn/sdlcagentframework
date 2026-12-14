# MCP connector setup

Status: PLACEHOLDER. No connectors are configured yet.
Purpose: a runbook for connecting Confluence and SharePoint to Claude Code, then wiring roles to use them safely. Complete it in order. Record the real values as you go.

## 0. Before you start
- Get IT or security approval for each connector. Ask: which MCP server is approved, what scopes it needs, and who can grant access.
- Decide scope: read-only access to specific spaces or libraries, never the whole tenant.
- Confirm the sources and owners in `docs/reference/sources.md`, and record each connection in `docs/reference/integrations.md`.

## 1. Connect
**The quick way.** One file, `.claude/sdlc/connectors/sdlc.connectors.json`, holds every connector. You edit it and run one script.
1. Open that file. Under `integrations`, add or change an entry in the list for its type: `mcp`, `rest`, `rag`, `hooks` or `triggers`. Copy a shape from the `$examples-copy-from-here` block and replace the example values. Put only a URL and the NAME of the environment variable that holds the token. Never put a token in the file. Use `options` for the tracker, knowledge source and host you picked. Edit only `integrations` and `options`: the `$` blocks are ignored.
2. Run `node .claude/sdlc/connectors/connect.mjs --dry-run` to see what it would write, then `node .claude/sdlc/connectors/connect.mjs`. It needs Node 20 and is safe to run again. It keeps your own servers, settings and hooks.
3. Set each environment variable it lists as NOT SET, on your machine, for example `export ATLASSIAN_TOKEN=...`. Never in a file.
4. Restart Claude Code, run `/mcp`, authorise each server, and confirm it shows as connected.
5. Fill in the table below and `docs/reference/integrations.md`. Or run `/sdlc-connect` and let the agent walk you through steps 1 to 4. `.claude/sdlc/connectors/CONNECTORS.md` lists what is configured now.

| Connector | Server name | Scope (project or user) | Auth method | Approved by | Date |
|---|---|---|---|---|---|
| Confluence + Jira | atlassian | project | TBD | TBD | TBD |
| Azure DevOps | azure-devops | project | TBD | TBD | TBD |
| Bitbucket | bitbucket | project | TBD | TBD | TBD |
| GitHub issues + GitHub | github | project | TBD | TBD | TBD |
| GitLab | gitlab | project | TBD | TBD | TBD |
| Google Drive | google-drive | project | TBD | TBD | TBD |
| SharePoint (Microsoft 365) | sharepoint | project | TBD | TBD | TBD |

## 2. Record the exact tool names
Run `/mcp`, open each server, and copy the names. They look like `mcp__<server>__<tool>`.

| Purpose | Exact tool name | Read-only? | Roles that get it |
|---|---|---|---|
| Confluence search | TBD | yes | product-manager, spec, architect |
| Confluence get page | TBD | yes | product-manager, spec, architect, devops-engineer |
| Confluence get child pages | TBD | yes | architect |
| SharePoint search | TBD | yes | product-manager, devops-engineer |
| SharePoint get file | TBD | yes | product-manager, devops-engineer |

Only read-only tools go in this table. Do not add create, update or delete tools.

## 3. Wire the roles
This is automatic. When you run `node .claude/sdlc/connectors/connect.mjs`, it adds the exact tool names to each agent's `tools` line, for the connectors you selected. `.claude/sdlc/connectors/CONNECTORS.md` lists which agent can call which tool, with write tools in bold. The defaults grant read and write tools to the roles that work with that connector. To change who gets what:
- Set `"access": "read"` on an entry under `integrations.mcp` to remove that server's write tools from every agent.
- List a server's tools under `integrations.mcp[].tools`, each with `name`, `access` (`read` or `write`) and `roles`. Use the exact names shown in `/mcp`. Servers with no tools listed (SharePoint, Google Drive, GitLab, Bitbucket and Azure DevOps by default) give no agent anything until you list them.
- The default tool names for GitHub and Atlassian are not verified against live servers. If a name is wrong the agent simply cannot call that tool, so correct it in `integrations.mcp[].tools`.
After a framework update, run the script again, because an update replaces the agent files.

## 4. Example procedure text (adapt, then add to memories.json)
"Pull requirements: search Confluence for the page named in the request (source SRC-3). Write docs/requirements/<feature>.md with numbered requirements R1, R2... and the page URL and read date at the top. Copy only what the page says. List gaps as open questions. Next: spec reads the file."

## 5. Test the connection
- Ask the product-manager to summarise one known page and quote the URL and a sentence from it.
- Ask it to read a page it should not have access to. It must report that it cannot read it and must not guess.
- Check that no connector tool is available to roles that should not have it (reviewer, engineer if not needed).

## 6. Operating rules
- Review connector permissions quarterly.
- Remove access for people and roles that no longer need it.
- Never send repository code or personal data to an external service through a connector without approval.
- If a connector is unavailable, fall back to files exported into `docs/reference/` and note the date.
