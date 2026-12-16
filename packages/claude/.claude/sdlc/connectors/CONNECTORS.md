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

Setup: run `/sdlc-connect`. Config file: `.mcp.json`, written once a server has its url and token variable.

## Which agents can call which MCP tools

| Agent | Tools (write tools in bold) |
|---|---|
| architect | **mcp__atlassian__createConfluenceContent**, mcp__atlassian__discover, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getConfluenceContent, mcp__atlassian__listConfluenceContent, mcp__atlassian__searchConfluence, **mcp__atlassian__updateConfluenceContent**, **mcp__google-drive__create_file**, mcp__google-drive__get_file_metadata, mcp__google-drive__list_recent_files, mcp__google-drive__read_file_content, mcp__google-drive__search_files, **mcp__google-drive__update_file** |
| devops-engineer | **mcp__atlassian__createConfluenceContent**, mcp__atlassian__discover, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getConfluenceContent, mcp__atlassian__listConfluenceContent, mcp__atlassian__searchConfluence, **mcp__atlassian__updateConfluenceContent**, mcp__azure-devops__pipelines_build, mcp__azure-devops__pipelines_build_log, mcp__azure-devops__pipelines_run, mcp__azure-devops__repo_pull_request, mcp__azure-devops__repo_pull_request_thread, **mcp__azure-devops__repo_pull_request_thread_write**, mcp__azure-devops__repo_repository, mcp__github__actions_get, mcp__github__actions_list, **mcp__github__add_issue_comment**, **mcp__github__create_pull_request**, mcp__github__get_job_logs, mcp__github__list_pull_requests, mcp__github__pull_request_read, mcp__gitlab__get_job, mcp__gitlab__get_merge_request, mcp__gitlab__get_pipeline, mcp__gitlab__list_merge_requests, mcp__gitlab__list_pipelines, **mcp__gitlab__save_merge_request**, **mcp__gitlab__save_note**, **mcp__google-drive__create_file**, mcp__google-drive__get_file_metadata, mcp__google-drive__list_recent_files, mcp__google-drive__read_file_content, mcp__google-drive__search_files, **mcp__google-drive__update_file** |
| engineer | **mcp__atlassian__createJiraIssue**, mcp__atlassian__discover, **mcp__atlassian__editJiraIssue**, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getJiraIssue, mcp__atlassian__listJiraProjects, mcp__atlassian__searchJiraIssuesUsingJql, mcp__github__issue_read, **mcp__github__issue_write**, mcp__github__list_issues, mcp__github__search_issues, **mcp__github__sub_issue_write** |
| planner | **mcp__atlassian__createJiraIssue**, mcp__atlassian__discover, **mcp__atlassian__editJiraIssue**, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getJiraIssue, mcp__atlassian__listJiraProjects, mcp__atlassian__searchJiraIssuesUsingJql, mcp__github__issue_read, **mcp__github__issue_write**, mcp__github__list_issues, mcp__github__search_issues, **mcp__github__sub_issue_write** |
| product-manager | **mcp__atlassian__createConfluenceContent**, **mcp__atlassian__createJiraIssue**, mcp__atlassian__discover, **mcp__atlassian__editJiraIssue**, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getConfluenceContent, mcp__atlassian__getJiraIssue, mcp__atlassian__listConfluenceContent, mcp__atlassian__listJiraProjects, mcp__atlassian__searchConfluence, mcp__atlassian__searchJiraIssuesUsingJql, **mcp__atlassian__updateConfluenceContent**, mcp__github__issue_read, **mcp__github__issue_write**, mcp__github__list_issues, mcp__github__search_issues, **mcp__github__sub_issue_write**, **mcp__google-drive__create_file**, mcp__google-drive__get_file_metadata, mcp__google-drive__list_recent_files, mcp__google-drive__read_file_content, mcp__google-drive__search_files, **mcp__google-drive__update_file** |
| qa-engineer | **mcp__atlassian__createJiraIssue**, mcp__atlassian__discover, **mcp__atlassian__editJiraIssue**, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getJiraIssue, mcp__atlassian__listJiraProjects, mcp__atlassian__searchJiraIssuesUsingJql, mcp__github__issue_read, **mcp__github__issue_write**, mcp__github__list_issues, mcp__github__search_issues, **mcp__github__sub_issue_write** |
| reviewer | mcp__azure-devops__pipelines_build, mcp__azure-devops__pipelines_build_log, mcp__azure-devops__pipelines_run, mcp__azure-devops__repo_pull_request, mcp__azure-devops__repo_pull_request_thread, **mcp__azure-devops__repo_pull_request_thread_write**, mcp__azure-devops__repo_repository, mcp__github__actions_get, mcp__github__actions_list, **mcp__github__add_issue_comment**, mcp__github__get_job_logs, mcp__github__list_pull_requests, mcp__github__pull_request_read, mcp__gitlab__get_job, mcp__gitlab__get_merge_request, mcp__gitlab__get_pipeline, mcp__gitlab__list_merge_requests, mcp__gitlab__list_pipelines, **mcp__gitlab__save_note** |
| security-engineer | mcp__azure-devops__pipelines_build, mcp__azure-devops__pipelines_build_log, mcp__azure-devops__pipelines_run, mcp__azure-devops__repo_pull_request, mcp__azure-devops__repo_pull_request_thread, **mcp__azure-devops__repo_pull_request_thread_write**, mcp__azure-devops__repo_repository, mcp__github__actions_get, mcp__github__actions_list, **mcp__github__add_issue_comment**, mcp__github__get_job_logs, mcp__github__list_pull_requests, mcp__github__pull_request_read, mcp__gitlab__get_job, mcp__gitlab__get_merge_request, mcp__gitlab__get_pipeline, mcp__gitlab__list_merge_requests, mcp__gitlab__list_pipelines, **mcp__gitlab__save_note** |
| spec | **mcp__atlassian__createConfluenceContent**, **mcp__atlassian__createJiraIssue**, mcp__atlassian__discover, **mcp__atlassian__editJiraIssue**, mcp__atlassian__executeRead, **mcp__atlassian__executeWrite**, mcp__atlassian__getConfluenceContent, mcp__atlassian__getJiraIssue, mcp__atlassian__listConfluenceContent, mcp__atlassian__listJiraProjects, mcp__atlassian__searchConfluence, mcp__atlassian__searchJiraIssuesUsingJql, **mcp__atlassian__updateConfluenceContent**, mcp__github__issue_read, **mcp__github__issue_write**, mcp__github__list_issues, mcp__github__search_issues, **mcp__github__sub_issue_write**, **mcp__google-drive__create_file**, mcp__google-drive__get_file_metadata, mcp__google-drive__list_recent_files, mcp__google-drive__read_file_content, mcp__google-drive__search_files, **mcp__google-drive__update_file** |
| ux-designer | mcp__atlassian__discover, mcp__atlassian__executeRead, mcp__atlassian__getConfluenceContent, mcp__atlassian__listConfluenceContent, mcp__atlassian__searchConfluence, mcp__google-drive__get_file_metadata, mcp__google-drive__list_recent_files, mcp__google-drive__read_file_content, mcp__google-drive__search_files |

These names are added to each agent's `tools` line when you run `connect.mjs`. Agents must show what they will write and wait for your approval first. To change who gets what, list the tools under `integrations.mcp[].tools` with their `roles`, or set `"access": "read"` on a server to remove its write tools. Tool names are unverified: check them in `/mcp` or the VS Code server list.

### Notes on each server

- **azure-devops**: From the Azure DevOps MCP docs; not run. Remote: https://mcp.dev.azure.com/<organization> (Microsoft Entra sign-in). The Microsoft docs say Claude Code should use the local server instead: npx -y @azure-devops/mcp <organization>. Many tools take an action argument. Not granted on purpose: repo_pull_request_write (its actions include vote and complete, which approve and merge), repo_file_write, repo_create_branch, pipelines_write. So a pull request is created with the az CLI or by hand, not through MCP.
- **gitlab**: Remote server at https://<your-gitlab-host>/api/v4/mcp (HTTP). Sign in with OAuth (the mcp scope) or a fine-grained personal access token with the MCP Execute permission; an admin or top-level group owner must allow MCP first. Tool names are from the GitLab docs and were not run. Not granted on purpose: accept_merge_request (merges), save_merge_request_review (can approve), apply_suggestion, add_commit, delete_pipeline.
- **google-drive**: Google's remote Drive MCP server: https://drivemcp.googleapis.com/mcp/v1 (Google OAuth; enable the MCP service in a Google Cloud project and create an OAuth client for an AI agent). Tool names are from Google's reference pages; not run. Google Docs has a separate server (docsmcp.googleapis.com) that is not wired here. Not granted on purpose: share_file, trash_file, copy_file, add_comment_reply, resolve_comment_thread, upload_file_revision, request_access.

## REST and search APIs

None.

## Hooks

- `block-secrets`: blocks writes or commands that contain a private key, a token or an .env file (PreToolUse)
- `block-dangerous-git`: blocks force-push, pushes to main or master, --no-verify and git reset --hard (PreToolUse)
- `block-shell-scripts`: blocks python, node or perl scripts piped in or run inline, and sed -i, so files are read and edited with the Read, Grep, Edit and Write tools (PreToolUse)
- `allow-project-reads`: approves reading files inside the project without a prompt, except secrets files; deny rules still apply (PreToolUse)

## Event triggers

None.

## CI workflows

- `sdlc-ci-build` builds and tests spring-boot and python and react on push and pull-request to main: `.github/workflows/sdlc-ci-build.yml`. It deploys nothing and needs no secrets.
