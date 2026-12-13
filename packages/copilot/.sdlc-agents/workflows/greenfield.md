# greenfield

Start a new project: brief, architecture baseline, threat model, walking skeleton, pipeline. Run once, before the first feature.

For: a new project. Slug: `<project>`, used in every file name. Command: `/sdlc-greenfield <project> <goal>`.

## Use it when

You are starting a product with no code yet and want a brief, an architecture baseline and a working skeleton before the first feature.

## Before you start

- An idea, a few lines on the users and the problem, and any evidence you have.
- A stack in mind. The stack skills installed with the agents show what the scaffold can follow.
- A name for the project.

## Steps

Each step stops for your approval. The agent for the next step reads the file the previous one wrote.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | product-manager | Write requirements doc | your idea and any evidence | docs/requirements/product-brief.md |  |
| 2 | architect | Write a design ADR | docs/requirements/product-brief.md | docs/design/architecture-baseline.md |  |
| 3 | security-engineer | Threat model a design | docs/design/architecture-baseline.md; docs/requirements/product-brief.md | docs/security/baseline.md |  |
| 4 | architect | Fill in the architecture context | docs/design/architecture-baseline.md | docs/reference/architecture-context.md |  |
| 5 | planner | Break an epic into stories | docs/design/architecture-baseline.md; docs/security/baseline.md | docs/stories/walking-skeleton.md |  |
| 6 | engineer | Scaffold a project | docs/stories/walking-skeleton.md; docs/design/architecture-baseline.md | code and docs/build/scaffold.md |  |
| 7 | devops-engineer | Set up a pipeline | docs/build/scaffold.md; docs/design/architecture-baseline.md | docs/deploy/pipeline.md |  |
| 8 | reviewer | Review a change | the scaffold diff; docs/stories/walking-skeleton.md | a verdict in the reply |  |
| 9 | qa-engineer | Validate a feature | docs/stories/walking-skeleton.md; docs/build/scaffold.md | docs/test-reports/walking-skeleton.md |  |

## Done when

- docs/requirements/product-brief.md and docs/design/architecture-baseline.md exist and you approved them.
- docs/reference/architecture-context.md is filled in from the baseline, with TBD where nothing is decided.
- The walking skeleton builds, runs and has one passing test, shown with real output.
- docs/deploy/pipeline.md describes the pipeline and where secrets come from.

## Example

`/sdlc-greenfield orders-platform A retail order management system for online and store channels`
