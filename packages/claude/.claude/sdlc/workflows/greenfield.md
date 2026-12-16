# greenfield

Start a new project: brief, architecture baseline, threat model, spec, walking skeleton, review, tests, pipeline. Run once.

For: a new project. Slug: `<project>`, used in every file name. Command: `/sdlc-greenfield <project> <goal>`.

## Use it when

You are starting a product with no code yet and want a brief, an architecture baseline and a working skeleton before the first feature.

## Before you start

- An idea, a few lines on the users and the problem, and any evidence you have.
- A stack in mind. The stack skills installed with the agents show what the scaffold can follow.
- A name for the project.

## Before step 1

- Step 0, preflight (before step 1): read the project instructions file to see the stack. Start the devops-engineer agent to check, with real command output, that the tools the stack needs are installed (for example java -version, node --version, python3 --version, docker --version, git rev-parse --is-inside-work-tree). Agents cannot install tools or ask me anything mid-run, so you ask me: say plainly what is missing and what cannot be verified without it, and ask me to install it or approve an install. If there is no git repository, ask me before running git init.
- Intake (before step 1): ask me once, in one batch, for the decisions later steps depend on: the backend stack if the project instructions list more than one, the identity provider, the CI system, hosting, the rules for personal data, and, when there are screens, the UI component library, brand colours and font, and the design source (for example a Figma file), which the architect records in docs/reference/ui-guide.md. Ask only what applies to this workflow. In the same batch ask how to run: "approve after every step, or run all steps and stop only for blockers and major steps?" Skip that one question when the request contains --auto (run all) or --manual (approve every step). If I do not choose, approve every step. Each answer is a decision or "deferred, owner: <name>". Do not guess. Start the first step's agent and tell it to save my answers verbatim to docs/intake/<project>.md before anything else. Every later agent reads that file. If it already exists, show it and ask whether it is still right.

## Steps

Each step stops for your approval unless you start with --auto. The agent for the next step reads the file the previous one wrote.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | product-manager | Write requirements doc | your idea and any evidence | docs/requirements/product-brief.md |  |
| 2 | architect | Write a design ADR | docs/requirements/product-brief.md | docs/design/architecture-baseline.md |  |
| 3 | security-engineer | Threat model a design | docs/design/architecture-baseline.md; docs/requirements/product-brief.md | docs/security/baseline.md |  |
| 4 | architect | Fill in the architecture context | docs/design/architecture-baseline.md | docs/reference/architecture-context.md |  |
| 5 | spec | Write a spec | docs/requirements/product-brief.md; docs/design/architecture-baseline.md | docs/specs/walking-skeleton.md |  |
| 6 | planner | Break an epic into stories | docs/specs/walking-skeleton.md; docs/design/architecture-baseline.md; docs/security/baseline.md | docs/stories/walking-skeleton.md |  |
| 7 | ux-designer | Design the screens | docs/reference/ui-guide.md; docs/design/architecture-baseline.md; docs/stories/walking-skeleton.md | docs/design/ui-foundation.md | only if the project has a web frontend |
| 8 | engineer | Scaffold a project | docs/stories/walking-skeleton.md; docs/design/architecture-baseline.md; docs/design/ui-foundation.md, when it exists | code and docs/build/scaffold.md |  |
| 9 | reviewer | Review a change | the scaffold diff; docs/stories/walking-skeleton.md; docs/specs/walking-skeleton.md | docs/reviews/<project>.md | if it fails, send the findings back to "scaffold", up to 3 rounds |
| 10 | ux-designer | Review screens against the design | docs/reference/ui-guide.md; docs/design/ui-foundation.md; the screenshots listed in docs/build/scaffold.md | docs/design/ui-foundation-review.md | only if the project has a web frontend; if it fails, send the findings back to "scaffold", up to 3 rounds |
| 11 | qa-engineer | Validate a feature | docs/stories/walking-skeleton.md; docs/build/scaffold.md | docs/test-reports/walking-skeleton.md | if it fails, send the findings back to "scaffold", up to 3 rounds |
| 12 | devops-engineer | Set up a pipeline | docs/build/scaffold.md; docs/test-reports/walking-skeleton.md; docs/design/architecture-baseline.md | docs/deploy/pipeline.md |  |
| 13 | devops-engineer | Prepare a deployment | docs/deploy/pipeline.md; docs/test-reports/walking-skeleton.md; docs/build/scaffold.md | docs/deploy/first-deployment.md | always stop for my approval, even with --auto |

## Hands-off, fix loops and records

- Run all steps (when I chose that, or the request contains --auto; remove the flag from the goal): do not stop after each step, and give a one-line progress report instead. Still stop and ask me when: a question only I can answer comes up, an output file is missing or a placeholder, the preflight found a missing tool, the round limit below is reached, a step is marked "always stop" (publish, deploy, rollout), or a step would merge or write through a connector (show it first and wait). When I chose approve every step, or the request contains --manual, stop after every step as above. Do not ask again during the run.
- Fix loop: when a step marked "if it fails" ends with REQUEST CHANGES, no-go or failing tests, start the named step's agent with the findings file and tell it to fix only those findings, then run the failed step again. Say the round number each time. After 3 rounds, or when a fix needs a decision only I can make, stop and ask me.
- Records: you cannot write files. To record each approval, start the next step's agent and tell it to append this line verbatim to docs/approvals/<project>.md before anything else: "<step id>: approved by the user on <date>: <their words>". With --auto write "<step id>: continued under --auto, not approved by the user". After the last step ask the last agent to append the final line. Never record an approval I did not give. Tell each reviewer to begin its reply with "Verdict: APPROVE" or "Verdict: REQUEST CHANGES", and have the next agent save that reply verbatim to docs/reviews/<project>.md.
- Your own tools: you are the conductor, not the engineer. Do not run commands, edit files or write scripts yourself, and never inspect files or test results with Bash, python, sed or a heredoc. Read files and test results with Read and Grep. If you need a command run (a build, a test, a version check), start the engineer, qa-engineer or devops-engineer agent to run it and report the real output.

## Done when

- docs/requirements/product-brief.md and docs/design/architecture-baseline.md exist and you approved them (recorded in docs/approvals/<project>.md).
- docs/reference/architecture-context.md is filled in from the baseline, with TBD where nothing is decided.
- docs/specs/walking-skeleton.md exists and the story and the review check against it.
- The walking skeleton builds, runs and has one passing test, shown with real output.
- docs/reviews/<project>.md starts with "Verdict: APPROVE" and the test report has no open blocking defect.
- docs/deploy/pipeline.md describes the pipeline and where secrets come from. It was written after the code built and was reviewed.

## Example

`/sdlc-greenfield orders-platform A retail order management system for online and store channels`
