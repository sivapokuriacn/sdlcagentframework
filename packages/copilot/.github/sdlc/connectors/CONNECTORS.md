# Connectors

Generated from `integrations` and the option lists in `sdlc.config.json`. Agents use these in the way shown here. Secrets are never stored in a file: each connector names the environment variable that holds its token.

## Change a connector

Edit `.github/sdlc/connectors/sdlc.connectors.json`: add or change an entry under `integrations`, using a shape from the `$examples-copy-from-here` block. Put only URLs and the NAME of the environment variable that holds each token.

```
node .github/sdlc/connectors/connect.mjs --dry-run   # shows what it would write
node .github/sdlc/connectors/connect.mjs             # writes it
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

Setup: run `/sdlc-connect`. Config file: `.vscode/mcp.json.example`.

## Which agents can call which MCP tools

| Agent | Tools (write tools in bold) |
|---|---|
| architect | **atlassian/createConfluenceContent**, atlassian/discover, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getConfluenceContent, atlassian/listConfluenceContent, atlassian/searchConfluence, **atlassian/updateConfluenceContent** |
| devops-engineer | **atlassian/createConfluenceContent**, atlassian/discover, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getConfluenceContent, atlassian/listConfluenceContent, atlassian/searchConfluence, **atlassian/updateConfluenceContent**, github/actions_get, github/actions_list, **github/add_issue_comment**, **github/create_pull_request**, github/get_job_logs, github/list_pull_requests, github/pull_request_read |
| engineer | **atlassian/createJiraIssue**, atlassian/discover, **atlassian/editJiraIssue**, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getJiraIssue, atlassian/listJiraProjects, atlassian/searchJiraIssuesUsingJql, github/issue_read, **github/issue_write**, github/list_issues, github/search_issues, **github/sub_issue_write** |
| planner | **atlassian/createJiraIssue**, atlassian/discover, **atlassian/editJiraIssue**, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getJiraIssue, atlassian/listJiraProjects, atlassian/searchJiraIssuesUsingJql, github/issue_read, **github/issue_write**, github/list_issues, github/search_issues, **github/sub_issue_write** |
| product-manager | **atlassian/createConfluenceContent**, **atlassian/createJiraIssue**, atlassian/discover, **atlassian/editJiraIssue**, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getConfluenceContent, atlassian/getJiraIssue, atlassian/listConfluenceContent, atlassian/listJiraProjects, atlassian/searchConfluence, atlassian/searchJiraIssuesUsingJql, **atlassian/updateConfluenceContent**, github/issue_read, **github/issue_write**, github/list_issues, github/search_issues, **github/sub_issue_write** |
| qa-engineer | **atlassian/createJiraIssue**, atlassian/discover, **atlassian/editJiraIssue**, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getJiraIssue, atlassian/listJiraProjects, atlassian/searchJiraIssuesUsingJql, github/issue_read, **github/issue_write**, github/list_issues, github/search_issues, **github/sub_issue_write** |
| reviewer | github/actions_get, github/actions_list, **github/add_issue_comment**, github/get_job_logs, github/list_pull_requests, github/pull_request_read |
| security-engineer | github/actions_get, github/actions_list, **github/add_issue_comment**, github/get_job_logs, github/list_pull_requests, github/pull_request_read |
| spec | **atlassian/createConfluenceContent**, **atlassian/createJiraIssue**, atlassian/discover, **atlassian/editJiraIssue**, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getConfluenceContent, atlassian/getJiraIssue, atlassian/listConfluenceContent, atlassian/listJiraProjects, atlassian/searchConfluence, atlassian/searchJiraIssuesUsingJql, **atlassian/updateConfluenceContent**, github/issue_read, **github/issue_write**, github/list_issues, github/search_issues, **github/sub_issue_write** |

These names are added to each agent's `tools` line when you run `connect.mjs`. Agents must show what they will write and wait for your approval first. To change who gets what, list the tools under `integrations.mcp[].tools` with their `roles`, or set `"access": "read"` on a server to remove its write tools. Tool names are unverified: check them in `/mcp` or the VS Code server list.

## REST and search APIs

None.

## Hooks

None.

## Event triggers

None.

## CI workflows

- `sdlc-ci-build` builds and tests spring-boot and react on push and pull-request to main: `.github/workflows/sdlc-ci-build.yml`. It deploys nothing and needs no secrets.
