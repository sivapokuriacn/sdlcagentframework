# refactor

Improve code structure without changing behavior: impact, safety net, small steps, review after each.

For: existing code. Slug: `<refactor>`, used in every file name. Command: `/sdlc-refactor <refactor> <goal>`.

## Use it when

You want to improve structure, naming or duplication without changing what the code does.

## Before you start

- The area to change, named as precisely as you can.
- Existing tests you can run, or time to add a safety net first.
- Agreement that no behavior changes in this work.

## Steps

Each step stops for your approval. The agent for the next step reads the file the previous one wrote.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | architect | Assess the impact of a change | the code area to change | docs/design/<refactor>-impact.md |  |
| 2 | qa-engineer | Add a safety net | docs/design/<refactor>-impact.md; docs/specs/as-is-<area>.md if it exists | docs/test-reports/<refactor>.md |  |
| 3 | architect | Write a design ADR | docs/design/<refactor>-impact.md | docs/design/<refactor>.md | only if the structure of the code changes |
| 4 | engineer | Refactor without changing behavior | docs/test-reports/<refactor>.md; docs/design/<refactor>-impact.md | code and docs/build/<refactor>.md | in small steps |
| 5 | reviewer | Review a change | the diff; docs/test-reports/<refactor>.md | a verdict in the reply | after each step |
| 6 | qa-engineer | Validate a feature | docs/test-reports/<refactor>.md; docs/build/<refactor>.md | docs/test-reports/<refactor>.md (final result added) |  |

## Done when

- docs/design/<refactor>-impact.md lists what the change touches.
- The safety-net tests passed before, after every step and at the end.
- The reviewer approved each step's diff.
- docs/build/<refactor>.md lists each step and its test result.

## Example

`/sdlc-refactor order-service-split Split OrderService into pricing and fulfilment`
