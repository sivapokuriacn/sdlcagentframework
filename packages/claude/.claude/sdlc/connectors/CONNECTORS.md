# Connectors

Generated from `integrations` and the option lists in `sdlc.config.json`. Agents use these in the way shown here. Secrets are never stored in a file: each connector names the environment variable that holds its token.

## Change a connector

Edit `.claude/sdlc/connectors/sdlc.connectors.json`: add or change an entry under `integrations`, using a shape from the `$examples-copy-from-here` block. Put only URLs and the NAME of the environment variable that holds each token.

```
node .claude/sdlc/connectors/connect.mjs --dry-run   # shows what it would write
node .claude/sdlc/connectors/connect.mjs             # writes it
```

Then set each environment variable it lists as NOT SET, on your machine, and authorise each server in the tool. Or run `/sdlc-connect` and let the agent walk you through it. This file is rewritten each time, so do not edit it.

## MCP servers

| Server | Used for | Connection | Token |
|---|---|---|---|
| atlassian | Confluence + Jira | TBD | TBD |
| azure-devops | Azure DevOps | TBD | TBD |
| bitbucket | Bitbucket | TBD | TBD |
| github | GitHub issues + GitHub | TBD | TBD |
| gitlab | GitLab | TBD | TBD |
| google-drive | Google Drive | TBD | TBD |
| sharepoint | SharePoint (Microsoft 365) | TBD | TBD |

Setup: run `/sdlc-connect`. Config file: `.mcp.json.example`.

## REST and search APIs

None.

## Hooks

- `block-secrets`: blocks writes or commands that contain a private key, a token or an .env file (PreToolUse)
- `block-dangerous-git`: blocks force-push, pushes to main or master, --no-verify and git reset --hard (PreToolUse)

## Event triggers

None.
