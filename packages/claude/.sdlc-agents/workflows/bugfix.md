# bugfix

Fix a defect in shipped code: reproduce, find the cause, fix, review, check for regressions.

For: existing code. Slug: `<bug-id>`, used in every file name. Command: `/sdlc-bugfix <bug-id> <goal>`.

## Use it when

Shipped code does something wrong and you need a fix that a test proves.

## Before you start

- A bug report: what happened, what you expected, and how to trigger it.
- The bug's id or a short name, for example BUG-142, used in every file name.

## Steps

Each step stops for your approval. The agent for the next step reads the file the previous one wrote.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | qa-engineer | Reproduce a bug | the bug report | docs/test-reports/<bug-id>.md |  |
| 2 | engineer | Find the root cause | docs/test-reports/<bug-id>.md | docs/build/<bug-id>.md |  |
| 3 | engineer | Fix a bug | docs/test-reports/<bug-id>.md; docs/build/<bug-id>.md | code, tests and docs/build/<bug-id>.md |  |
| 4 | reviewer | Review a change | the diff; docs/test-reports/<bug-id>.md | a verdict in the reply |  |
| 5 | qa-engineer | Validate a feature | docs/test-reports/<bug-id>.md; docs/build/<bug-id>.md | docs/test-reports/<bug-id>.md (regression result added) |  |

## Done when

- A failing test reproduces the bug, then passes after the fix.
- docs/build/<bug-id>.md states the cause, the change and how to verify it.
- The reviewer approved the diff.
- The regression result is added to docs/test-reports/<bug-id>.md.

## Example

`/sdlc-bugfix BUG-142 Login fails after a password reset`
