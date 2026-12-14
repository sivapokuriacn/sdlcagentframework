# feature

Build a new feature from request to deployment, one stage at a time.

For: new or existing code. Slug: `<feature>`, used in every file name. Command: `/sdlc-feature <feature> <goal>`.

## Use it when

You are adding a new capability and want it specified, designed, built and tested in stages.

## Before you start

- A request in your own words, and any evidence for it.
- docs/reference/architecture-context.md and sources.md filled in, or be ready to answer questions about them. If the project has neither, run greenfield or brownfield first.
- A short name for the feature, used in every file name.

## Steps

Each step stops for your approval. The agent for the next step reads the file the previous one wrote.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | product-manager | Write requirements doc | your request and evidence | docs/requirements/<feature>.md |  |
| 2 | spec | Write a spec | docs/requirements/<feature>.md | docs/specs/<feature>.md |  |
| 3 | architect | Write a design ADR | docs/specs/<feature>.md; the existing code | docs/design/<feature>.md |  |
| 4 | security-engineer | Threat model a design | docs/design/<feature>.md; docs/specs/<feature>.md | docs/security/<feature>.md |  |
| 5 | planner | Break an epic into stories | docs/specs/<feature>.md; docs/design/<feature>.md; docs/security/<feature>.md | docs/stories/<feature>.md |  |
| 6 | planner | Publish stories to the tracker | docs/stories/<feature>.md | issues in the tracker and docs/stories/<feature>-issues.md | only if you ask for the stories to be published |
| 7 | engineer | Implement a story | one story in docs/stories/<feature>.md; docs/specs/<feature>.md | code, tests and docs/build/<feature>.md | one story at a time |
| 8 | reviewer | Review a change | the diff; the story; docs/specs/<feature>.md | a verdict in the reply | after each story |
| 9 | security-engineer | Security review of a change | the diff; docs/security/<feature>.md | findings appended to docs/security/<feature>.md | only if the change touches authentication, data or user input |
| 10 | qa-engineer | Validate a feature | docs/specs/<feature>.md; docs/stories/<feature>.md; docs/build/<feature>.md | docs/test-reports/<feature>.md |  |
| 11 | devops-engineer | Prepare a deployment | docs/test-reports/<feature>.md; docs/build/<feature>.md | docs/deploy/<feature>.md |  |

## Done when

- Every stage's file exists for the slug and you approved it.
- Every story is built and reviewed, and the tests ran with real output.
- docs/test-reports/<feature>.md shows the acceptance criteria covered.
- docs/deploy/<feature>.md has rollout and rollback steps.

## Example

`/sdlc-feature order-history Let customers see their past orders online and in store`
