# brownfield

Assess an existing codebase before changing it: as-is survey, behavior, test and security baselines, debt backlog. Run once.

For: existing code. Slug: `<system>`, used in every file name. Command: `/sdlc-brownfield <system> <goal>`.

## Use it when

You are adopting the framework on a codebase that already exists and has little or no written description.

## Before you start

- The code checked out and building on your machine.
- The names of two or three critical areas, for example order placement and payment, for the behavior step.
- The build and test commands, if you know them.

## Steps

Each step stops for your approval. The agent for the next step reads the file the previous one wrote.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | architect | Survey existing code | the codebase | docs/design/as-is.md |  |
| 2 | architect | Fill in the architecture context | docs/design/as-is.md | docs/reference/architecture-context.md |  |
| 3 | spec | Document existing behavior | the code and tests of the critical areas you name | docs/specs/as-is-<area>.md | once per critical area, two or three areas |
| 4 | qa-engineer | Assess the test baseline | the existing build and test commands | docs/test-reports/baseline.md |  |
| 5 | security-engineer | Baseline an existing system | docs/design/as-is.md | docs/security/baseline.md |  |
| 6 | planner | Break an epic into stories | docs/design/as-is.md; docs/test-reports/baseline.md; docs/security/baseline.md | docs/stories/tech-debt.md |  |

## Done when

- docs/design/as-is.md describes the modules, entry points, data stores and integrations, and lists what could not be determined.
- docs/reference/architecture-context.md is filled in from it, with TBD where the sources are silent.
- docs/specs/as-is-<area>.md exists for each critical area.
- docs/test-reports/baseline.md shows which tests pass, fail and are flaky.
- docs/security/baseline.md and docs/stories/tech-debt.md exist and you have read them.

## Example

`/sdlc-brownfield orders-system Existing Spring Boot order service. Critical areas: order placement, payment`
