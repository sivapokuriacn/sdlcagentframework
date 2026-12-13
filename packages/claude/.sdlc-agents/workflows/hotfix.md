# hotfix

Ship an urgent production fix with review, a security check when needed, and a rollback ready.

For: existing code. Slug: `<hotfix-id>`, used in every file name. Command: `/sdlc-hotfix <hotfix-id> <goal>`.

## Use it when

Production is affected and the fix cannot wait for a normal cycle.

## Before you start

- An incident or bug report with the impact and when it started.
- A way to roll back the current release, ready before the fix goes out.
- Someone who can approve the rollout.

## Steps

Each step stops for your approval. The agent for the next step reads the file the previous one wrote.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | engineer | Fix a bug | the incident or bug report | code, tests and docs/build/<hotfix-id>.md |  |
| 2 | reviewer | Review a change | the diff; docs/build/<hotfix-id>.md | a verdict in the reply |  |
| 3 | security-engineer | Security review of a change | the diff | docs/security/<hotfix-id>.md | only if the change touches authentication, data or user input |
| 4 | devops-engineer | Prepare a deployment | docs/build/<hotfix-id>.md | docs/deploy/<hotfix-id>.md, with the rollback steps ready |  |

## Done when

- The fix has a test and a review verdict.
- If the change touches authentication, data or user input, it also has a security review.
- docs/deploy/<hotfix-id>.md has the rollout and the rollback steps.
- You approved the rollout. The workflow prepares the rollout and rollback. Running the deployment is your decision.

## Example

`/sdlc-hotfix INC-77 Checkout fails for store orders`
