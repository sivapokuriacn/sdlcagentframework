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

Setup: run `/sdlc-connect`. Config file: `.vscode/mcp.json`, written once a server has its url and token variable.

## Which agents can call which MCP tools

| Agent | Tools (write tools in bold) |
|---|---|
| architect | **atlassian/createConfluenceContent**, atlassian/discover, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getConfluenceContent, atlassian/listConfluenceContent, atlassian/searchConfluence, **atlassian/updateConfluenceContent**, **google-drive/create_file**, google-drive/get_file_metadata, google-drive/list_recent_files, google-drive/read_file_content, google-drive/search_files, **google-drive/update_file** |
| devops-engineer | **atlassian/createConfluenceContent**, atlassian/discover, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getConfluenceContent, atlassian/listConfluenceContent, atlassian/searchConfluence, **atlassian/updateConfluenceContent**, azure-devops/pipelines_build, azure-devops/pipelines_build_log, azure-devops/pipelines_run, azure-devops/repo_pull_request, azure-devops/repo_pull_request_thread, **azure-devops/repo_pull_request_thread_write**, azure-devops/repo_repository, github/actions_get, github/actions_list, **github/add_issue_comment**, **github/create_pull_request**, github/get_job_logs, github/list_pull_requests, github/pull_request_read, gitlab/get_job, gitlab/get_merge_request, gitlab/get_pipeline, gitlab/list_merge_requests, gitlab/list_pipelines, **gitlab/save_merge_request**, **gitlab/save_note**, **google-drive/create_file**, google-drive/get_file_metadata, google-drive/list_recent_files, google-drive/read_file_content, google-drive/search_files, **google-drive/update_file** |
| engineer | **atlassian/createJiraIssue**, atlassian/discover, **atlassian/editJiraIssue**, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getJiraIssue, atlassian/listJiraProjects, atlassian/searchJiraIssuesUsingJql, github/issue_read, **github/issue_write**, github/list_issues, github/search_issues, **github/sub_issue_write** |
| planner | **atlassian/createJiraIssue**, atlassian/discover, **atlassian/editJiraIssue**, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getJiraIssue, atlassian/listJiraProjects, atlassian/searchJiraIssuesUsingJql, github/issue_read, **github/issue_write**, github/list_issues, github/search_issues, **github/sub_issue_write** |
| product-manager | **atlassian/createConfluenceContent**, **atlassian/createJiraIssue**, atlassian/discover, **atlassian/editJiraIssue**, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getConfluenceContent, atlassian/getJiraIssue, atlassian/listConfluenceContent, atlassian/listJiraProjects, atlassian/searchConfluence, atlassian/searchJiraIssuesUsingJql, **atlassian/updateConfluenceContent**, github/issue_read, **github/issue_write**, github/list_issues, github/search_issues, **github/sub_issue_write**, **google-drive/create_file**, google-drive/get_file_metadata, google-drive/list_recent_files, google-drive/read_file_content, google-drive/search_files, **google-drive/update_file** |
| qa-engineer | **atlassian/createJiraIssue**, atlassian/discover, **atlassian/editJiraIssue**, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getJiraIssue, atlassian/listJiraProjects, atlassian/searchJiraIssuesUsingJql, github/issue_read, **github/issue_write**, github/list_issues, github/search_issues, **github/sub_issue_write** |
| reviewer | azure-devops/pipelines_build, azure-devops/pipelines_build_log, azure-devops/pipelines_run, azure-devops/repo_pull_request, azure-devops/repo_pull_request_thread, **azure-devops/repo_pull_request_thread_write**, azure-devops/repo_repository, github/actions_get, github/actions_list, **github/add_issue_comment**, github/get_job_logs, github/list_pull_requests, github/pull_request_read, gitlab/get_job, gitlab/get_merge_request, gitlab/get_pipeline, gitlab/list_merge_requests, gitlab/list_pipelines, **gitlab/save_note** |
| security-engineer | azure-devops/pipelines_build, azure-devops/pipelines_build_log, azure-devops/pipelines_run, azure-devops/repo_pull_request, azure-devops/repo_pull_request_thread, **azure-devops/repo_pull_request_thread_write**, azure-devops/repo_repository, github/actions_get, github/actions_list, **github/add_issue_comment**, github/get_job_logs, github/list_pull_requests, github/pull_request_read, gitlab/get_job, gitlab/get_merge_request, gitlab/get_pipeline, gitlab/list_merge_requests, gitlab/list_pipelines, **gitlab/save_note** |
| spec | **atlassian/createConfluenceContent**, **atlassian/createJiraIssue**, atlassian/discover, **atlassian/editJiraIssue**, atlassian/executeRead, **atlassian/executeWrite**, atlassian/getConfluenceContent, atlassian/getJiraIssue, atlassian/listConfluenceContent, atlassian/listJiraProjects, atlassian/searchConfluence, atlassian/searchJiraIssuesUsingJql, **atlassian/updateConfluenceContent**, github/issue_read, **github/issue_write**, github/list_issues, github/search_issues, **github/sub_issue_write**, **google-drive/create_file**, google-drive/get_file_metadata, google-drive/list_recent_files, google-drive/read_file_content, google-drive/search_files, **google-drive/update_file** |
| ux-designer | atlassian/discover, atlassian/executeRead, atlassian/getConfluenceContent, atlassian/listConfluenceContent, atlassian/searchConfluence, google-drive/get_file_metadata, google-drive/list_recent_files, google-drive/read_file_content, google-drive/search_files |

These names are added to each agent's `tools` line when you run `connect.mjs`. Agents must show what they will write and wait for your approval first. To change who gets what, list the tools under `integrations.mcp[].tools` with their `roles`, or set `"access": "read"` on a server to remove its write tools. Tool names are unverified: check them in `/mcp` or the VS Code server list.

### Notes on each server

- **azure-devops**: From the Azure DevOps MCP docs; not run. Remote: https://mcp.dev.azure.com/<organization> (Microsoft Entra sign-in). The Microsoft docs say Claude Code should use the local server instead: npx -y @azure-devops/mcp <organization>. Many tools take an action argument. Not granted on purpose: repo_pull_request_write (its actions include vote and complete, which approve and merge), repo_file_write, repo_create_branch, pipelines_write. So a pull request is created with the az CLI or by hand, not through MCP.
- **gitlab**: Remote server at https://<your-gitlab-host>/api/v4/mcp (HTTP). Sign in with OAuth (the mcp scope) or a fine-grained personal access token with the MCP Execute permission; an admin or top-level group owner must allow MCP first. Tool names are from the GitLab docs and were not run. Not granted on purpose: accept_merge_request (merges), save_merge_request_review (can approve), apply_suggestion, add_commit, delete_pipeline.
- **google-drive**: Google's remote Drive MCP server: https://drivemcp.googleapis.com/mcp/v1 (Google OAuth; enable the MCP service in a Google Cloud project and create an OAuth client for an AI agent). Tool names are from Google's reference pages; not run. Google Docs has a separate server (docsmcp.googleapis.com) that is not wired here. Not granted on purpose: share_file, trash_file, copy_file, add_comment_reply, resolve_comment_thread, upload_file_revision, request_access.

## REST and search APIs

None.

## Hooks

None.

## Event triggers

None.

## CI workflows

- `sdlc-ci-build` builds and tests spring-boot and python and react on push and pull-request to main: `.github/workflows/sdlc-ci-build.yml`. It deploys nothing and needs no secrets.
