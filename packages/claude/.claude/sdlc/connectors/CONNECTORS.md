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

## Which agents can call which MCP tools

| Agent | Tools (write tools in bold) |
|---|---|
| architect | **mcp__atlassian__createConfluenceContent**, mcp__atlassian__discover, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getConfluenceContent, mcp__atlassian__listConfluenceContent, mcp__atlassian__searchConfluence, **mcp__atlassian__updateConfluenceContent** |
| devops-engineer | **mcp__atlassian__createConfluenceContent**, mcp__atlassian__discover, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getConfluenceContent, mcp__atlassian__listConfluenceContent, mcp__atlassian__searchConfluence, **mcp__atlassian__updateConfluenceContent**, mcp__github__actions_get, mcp__github__actions_list, **mcp__github__add_issue_comment**, **mcp__github__create_pull_request**, mcp__github__get_job_logs, mcp__github__list_pull_requests, mcp__github__pull_request_read |
| engineer | **mcp__atlassian__createJiraIssue**, mcp__atlassian__discover, **mcp__atlassian__editJiraIssue**, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getJiraIssue, mcp__atlassian__listJiraProjects, mcp__atlassian__searchJiraIssuesUsingJql, mcp__github__issue_read, **mcp__github__issue_write**, mcp__github__list_issues, mcp__github__search_issues, **mcp__github__sub_issue_write** |
| planner | **mcp__atlassian__createJiraIssue**, mcp__atlassian__discover, **mcp__atlassian__editJiraIssue**, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getJiraIssue, mcp__atlassian__listJiraProjects, mcp__atlassian__searchJiraIssuesUsingJql, mcp__github__issue_read, **mcp__github__issue_write**, mcp__github__list_issues, mcp__github__search_issues, **mcp__github__sub_issue_write** |
| product-manager | **mcp__atlassian__createConfluenceContent**, **mcp__atlassian__createJiraIssue**, mcp__atlassian__discover, **mcp__atlassian__editJiraIssue**, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getConfluenceContent, mcp__atlassian__getJiraIssue, mcp__atlassian__listConfluenceContent, mcp__atlassian__listJiraProjects, mcp__atlassian__searchConfluence, mcp__atlassian__searchJiraIssuesUsingJql, **mcp__atlassian__updateConfluenceContent**, mcp__github__issue_read, **mcp__github__issue_write**, mcp__github__list_issues, mcp__github__search_issues, **mcp__github__sub_issue_write** |
| qa-engineer | **mcp__atlassian__createJiraIssue**, mcp__atlassian__discover, **mcp__atlassian__editJiraIssue**, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getJiraIssue, mcp__atlassian__listJiraProjects, mcp__atlassian__searchJiraIssuesUsingJql, mcp__github__issue_read, **mcp__github__issue_write**, mcp__github__list_issues, mcp__github__search_issues, **mcp__github__sub_issue_write** |
| reviewer | mcp__github__actions_get, mcp__github__actions_list, **mcp__github__add_issue_comment**, mcp__github__get_job_logs, mcp__github__list_pull_requests, mcp__github__pull_request_read |
| security-engineer | mcp__github__actions_get, mcp__github__actions_list, **mcp__github__add_issue_comment**, mcp__github__get_job_logs, mcp__github__list_pull_requests, mcp__github__pull_request_read |
| spec | **mcp__atlassian__createConfluenceContent**, **mcp__atlassian__createJiraIssue**, mcp__atlassian__discover, **mcp__atlassian__editJiraIssue**, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getConfluenceContent, mcp__atlassian__getJiraIssue, mcp__atlassian__listConfluenceContent, mcp__atlassian__listJiraProjects, mcp__atlassian__searchConfluence, mcp__atlassian__searchJiraIssuesUsingJql, **mcp__atlassian__updateConfluenceContent**, mcp__github__issue_read, **mcp__github__issue_write**, mcp__github__list_issues, mcp__github__search_issues, **mcp__github__sub_issue_write** |

These names are added to each agent's `tools` line when you run `connect.mjs`. Agents must show what they will write and wait for your approval first. To change who gets what, list the tools under `integrations.mcp[].tools` with their `roles`, or set `"access": "read"` on a server to remove its write tools. Tool names are unverified: check them in `/mcp` or the VS Code server list.

## REST and search APIs

None.

## Hooks

- `block-secrets`: blocks writes or commands that contain a private key, a token or an .env file (PreToolUse)
- `block-dangerous-git`: blocks force-push, pushes to main or master, --no-verify and git reset --hard (PreToolUse)

## Event triggers

None.

## CI workflows

- `sdlc-ci-build` builds and tests spring-boot and react on push and pull-request to main: `.github/workflows/sdlc-ci-build.yml`. It deploys nothing and needs no secrets.
