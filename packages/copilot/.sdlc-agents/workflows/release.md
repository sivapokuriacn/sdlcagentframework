# release

Ship what is merged: final tests, security check, release notes, rollout and rollback steps.

For: new or existing code. Slug: `<release>`, used in every file name. Command: `/sdlc-release <release> <goal>`.

## Use it when

A set of merged changes is ready to go out and needs final checks and notes.

## Before you start

- The merged stories with their build notes and test reports.
- The previous release's tag or version, so the git log can be compared.
- A release name, for example v1.4.0.

## Steps

Each step stops for your approval. The agent for the next step reads the file the previous one wrote.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | qa-engineer | Validate a feature | the stories and test reports in the release | docs/test-reports/<release>.md |  |
| 2 | security-engineer | Security review of a change | the diff since the last release | docs/security/<release>.md |  |
| 3 | security-engineer | Review dependencies | the build files | docs/security/<release>.md | only if dependencies changed since the last release |
| 4 | devops-engineer | Write release notes | stories, build notes and test reports; the git log since the last release | docs/deploy/<release>-notes.md |  |
| 5 | devops-engineer | Prepare a deployment | docs/test-reports/<release>.md; docs/deploy/<release>-notes.md | docs/deploy/<release>.md |  |

## Done when

- docs/test-reports/<release>.md shows the final run.
- docs/security/<release>.md has the review of the changes, and a dependency review if dependencies changed.
- docs/deploy/<release>-notes.md lists user-visible changes, known issues and upgrade steps.
- docs/deploy/<release>.md has the rollout and rollback steps and you approved it.

## Example

`/sdlc-release v1.4.0 Order history and store returns`
