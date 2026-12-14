# MCP connector setup (GitHub Copilot)

Status: PLACEHOLDER. No connectors are configured yet.
Purpose: connect Confluence and SharePoint to Copilot in VS Code, then wire roles to use them safely. This replaces the Claude version of this file in the Copilot package. Verify each step against the current VS Code and GitHub Copilot docs, because MCP support changes quickly.

## 0. Before you start
- Get IT or security approval for each connector. Ask which MCP server is approved, what scopes it needs, and who grants access.
- Decide scope: read-only access to specific spaces or libraries, never the whole tenant.
- Confirm the sources and owners in `docs/reference/sources.md`, and record each connection in `docs/reference/integrations.md`.
- Check whether your organisation allows MCP servers in Copilot (an admin policy may control this).

## 1. Connect
**The quick way.** One file, `.github/sdlc/connectors/sdlc.connectors.json`, holds every connector. You edit it and run one script.
1. Open that file. Under `integrations`, add or change an entry in the list for its type: `mcp`, `rest`, `rag`, `hooks` or `triggers`. Copy a shape from the `$examples-copy-from-here` block and replace the example values. Put only a URL and the NAME of the environment variable that holds the token. Never put a token in the file. Use `options` for the tracker, knowledge source and host you picked. Edit only `integrations` and `options`: the `$` blocks are ignored.
2. Run `node .github/sdlc/connectors/connect.mjs --dry-run` to see what it would write, then `node .github/sdlc/connectors/connect.mjs`. It needs Node 20 and is safe to run again. It keeps your own servers, settings and hooks.
3. Set each environment variable it lists as NOT SET, on your machine, for example `export ATLASSIAN_TOKEN=...`. Never in a file.
4. Reload VS Code, start each server from the MCP server list, enter the token when it asks, and confirm it shows as running and lists its tools.
5. Fill in the table below and `docs/reference/integrations.md`. Or run `/sdlc-connect` and let the agent walk you through steps 1 to 4. `.github/sdlc/connectors/CONNECTORS.md` lists what is configured now.

| Connector | Server name | Config location | Auth method | Approved by | Date |
|---|---|---|---|---|---|
| Confluence + Jira | atlassian | project | TBD | TBD | TBD |
| Azure DevOps | azure-devops | project | TBD | TBD | TBD |
| Bitbucket | bitbucket | project | TBD | TBD | TBD |
| GitHub issues + GitHub | github | project | TBD | TBD | TBD |
| GitLab | gitlab | project | TBD | TBD | TBD |
| Google Drive | google-drive | project | TBD | TBD | TBD |
| SharePoint (Microsoft 365) | sharepoint | project | TBD | TBD | TBD |

## 2. Record the tool names
Copilot agents reference MCP tools as `<server name>/<tool>`, or `<server name>/*` for every tool on a server. The docs do not state whether a single tool can be named, so test it.

| Purpose | Name used in the agent `tools` list | Read-only? | Roles |
|---|---|---|---|
| Confluence search | TBD | yes | product-manager, spec, architect |
| Confluence get page | TBD | yes | product-manager, spec, architect, devops-engineer |
| SharePoint search | TBD | yes | product-manager, devops-engineer |
| SharePoint get file | TBD | yes | product-manager, devops-engineer |

`<server>/*` also grants write tools if the server has any. Prefer a per-tool name, or a server configured read-only.

## 3. Wire the roles
This is automatic. When you run `node .github/sdlc/connectors/connect.mjs`, it adds the exact tool names to each agent's `tools` line, for the connectors you selected. `.github/sdlc/connectors/CONNECTORS.md` lists which agent can call which tool, with write tools in bold. The defaults grant read and write tools to the roles that work with that connector. To change who gets what:
- Set `"access": "read"` on an entry under `integrations.mcp` to remove that server's write tools from every agent.
- List a server's tools under `integrations.mcp[].tools`, each with `name`, `access` (`read` or `write`) and `roles`. Use the exact names shown in the VS Code server list. Servers with no tools listed (SharePoint, Google Drive, GitLab, Bitbucket and Azure DevOps by default) give no agent anything until you list them.
- The default tool names for GitHub and Atlassian are not verified against live servers. If a name is wrong the agent simply cannot call that tool, so correct it in `integrations.mcp[].tools`.
After a framework update, run the script again, because an update replaces the agent files.

## 4. Test the connection
- Ask the product-manager to summarise one known page and quote its URL and a sentence from it.
- Ask it to read a page it should not have access to. It must say it cannot read it and must not guess.
- Check that roles that should not have the connector (reviewer, engineer if not needed) do not list it.

## 5. Operating rules
- Review connector permissions quarterly and remove access that is no longer needed.
- Never send repository code or personal data to an external service through a connector without approval.
- If a connector is unavailable, fall back to files exported into `docs/reference/` and note the date.
