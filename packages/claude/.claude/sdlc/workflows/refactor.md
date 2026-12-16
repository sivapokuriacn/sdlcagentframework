# refactor

Improve code structure without changing behavior: impact, safety net, small steps, review after each.

For: existing code. Slug: `<refactor>`, used in every file name. Command: `/sdlc-refactor <refactor> <goal>`.

## Use it when

You want to improve structure, naming or duplication without changing what the code does.

## Before you start

- The area to change, named as precisely as you can.
- Existing tests you can run, or time to add a safety net first.
- Agreement that no behavior changes in this work.

## Before step 1

- Step 0, preflight (before step 1): read the project instructions file to see the stack. Start the devops-engineer agent to check, with real command output, that the tools the stack needs are installed (for example java -version, node --version, python3 --version, docker --version, git rev-parse --is-inside-work-tree). Agents cannot install tools or ask me anything mid-run, so you ask me: say plainly what is missing and what cannot be verified without it, and ask me to install it or approve an install. If there is no git repository, ask me before running git init.
- Intake (before step 1): ask me once, in one batch, for the decisions later steps depend on: the backend stack if the project instructions list more than one, the identity provider, the CI system, hosting, the rules for personal data, and, when there are screens, the UI component library, brand colours and font, and the design source (for example a Figma file), which the architect records in docs/reference/ui-guide.md. Ask only what applies to this workflow. In the same batch ask how to run: "approve after every step, or run all steps and stop only for blockers and major steps?" Skip that one question when the request contains --auto (run all) or --manual (approve every step). If I do not choose, approve every step. Each answer is a decision or "deferred, owner: <name>". Do not guess. Start the first step's agent and tell it to save my answers verbatim to docs/intake/<refactor>.md before anything else. Every later agent reads that file. If it already exists, show it and ask whether it is still right.

## Steps

Each step stops for your approval unless you start with --auto. The agent for the next step reads the file the previous one wrote.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | architect | Assess the impact of a change | the code area to change | docs/design/<refactor>-impact.md |  |
| 2 | qa-engineer | Add a safety net | docs/design/<refactor>-impact.md; docs/specs/as-is-<area>.md if it exists | docs/test-reports/<refactor>.md |  |
| 3 | architect | Write a design ADR | docs/design/<refactor>-impact.md | docs/design/<refactor>.md | only if the structure of the code changes |
| 4 | engineer | Refactor without changing behavior | docs/test-reports/<refactor>.md; docs/design/<refactor>-impact.md | code and docs/build/<refactor>.md | in small steps |
| 5 | reviewer | Review a change | the diff; docs/test-reports/<refactor>.md | docs/reviews/<refactor>.md | after each step; if it fails, send the findings back to "refactor", up to 3 rounds |
| 6 | qa-engineer | Validate a feature | docs/test-reports/<refactor>.md; docs/build/<refactor>.md | docs/test-reports/<refactor>.md (final result added) | if it fails, send the findings back to "refactor", up to 3 rounds |
| 7 | devops-engineer | Prepare a deployment | docs/test-reports/<refactor>.md; docs/build/<refactor>.md | docs/deploy/<refactor>.md | only if the refactor changes runtime behaviour, configuration or infrastructure; always stop for my approval, even with --auto |

## Hands-off, fix loops and records

- Run all steps (when I chose that, or the request contains --auto; remove the flag from the goal): do not stop after each step, and give a one-line progress report instead. Still stop and ask me when: a question only I can answer comes up, an output file is missing or a placeholder, the preflight found a missing tool, the round limit below is reached, a step is marked "always stop" (publish, deploy, rollout), or a step would merge or write through a connector (show it first and wait). When I chose approve every step, or the request contains --manual, stop after every step as above. Do not ask again during the run.
- Fix loop: when a step marked "if it fails" ends with REQUEST CHANGES, no-go or failing tests, start the named step's agent with the findings file and tell it to fix only those findings, then run the failed step again. Say the round number each time. After 3 rounds, or when a fix needs a decision only I can make, stop and ask me.
- Records: you cannot write files. To record each approval, start the next step's agent and tell it to append this line verbatim to docs/approvals/<refactor>.md before anything else: "<step id>: approved by the user on <date>: <their words>". With --auto write "<step id>: continued under --auto, not approved by the user". After the last step ask the last agent to append the final line. Never record an approval I did not give. Tell each reviewer to begin its reply with "Verdict: APPROVE" or "Verdict: REQUEST CHANGES", and have the next agent save that reply verbatim to docs/reviews/<refactor>.md.
- Your own tools: you are the conductor, not the engineer. Do not run commands, edit files or write scripts yourself, and never inspect files or test results with Bash, python, sed or a heredoc. Read files and test results with Read and Grep. If you need a command run (a build, a test, a version check), start the engineer, qa-engineer or devops-engineer agent to run it and report the real output.

## Done when

- docs/design/<refactor>-impact.md lists what the change touches.
- The safety-net tests passed before, after every step and at the end.
- The reviewer approved each step's diff.
- docs/build/<refactor>.md lists each step and its test result.

## Example

`/sdlc-refactor order-service-split Split OrderService into pricing and fulfilment`
