# bugfix

Fix a defect in shipped code: reproduce, find the cause, fix, review, check for regressions.

For: existing code. Slug: `<bug-id>`, used in every file name. Command: `/sdlc-bugfix <bug-id> <goal>`.

## Use it when

Shipped code does something wrong and you need a fix that a test proves.

## Before you start

- A bug report: what happened, what you expected, and how to trigger it.
- The bug's id or a short name, for example BUG-142, used in every file name.

## Before step 1

- Step 0, preflight (before step 1): read the project instructions file to see the stack. Start the devops-engineer agent to check, with real command output, that the tools the stack needs are installed (for example java -version, node --version, python3 --version, docker --version, git rev-parse --is-inside-work-tree). Agents cannot install tools or ask me anything mid-run, so you ask me: say plainly what is missing and what cannot be verified without it, and ask me to install it or approve an install. If there is no git repository, ask me before running git init.
- Intake (before step 1): ask me once, in one batch, for the decisions later steps depend on: the backend stack if the project instructions list more than one, the identity provider, the CI system, hosting, the rules for personal data, and, when there are screens, the UI component library, brand colours and font, and the design source (for example a Figma file), which the architect records in docs/reference/ui-guide.md. Ask only what applies to this workflow. In the same batch ask how to run: "approve after every step, or run all steps and stop only for blockers and major steps?" Skip that one question when the request contains --auto (run all) or --manual (approve every step). If I do not choose, approve every step. Each answer is a decision or "deferred, owner: <name>". Do not guess. Start the first step's agent and tell it to save my answers verbatim to docs/intake/<bug-id>.md before anything else. Every later agent reads that file. If it already exists, show it and ask whether it is still right.

## Steps

Each step stops for your approval unless you start with --auto. The agent for the next step reads the file the previous one wrote.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | qa-engineer | Reproduce a bug | the bug report | docs/test-reports/<bug-id>.md |  |
| 2 | engineer | Find the root cause | docs/test-reports/<bug-id>.md | docs/build/<bug-id>.md |  |
| 3 | engineer | Fix a bug | docs/test-reports/<bug-id>.md; docs/build/<bug-id>.md | code, tests and docs/build/<bug-id>.md |  |
| 4 | reviewer | Review a change | the diff; docs/test-reports/<bug-id>.md | docs/reviews/<bug-id>.md | if it fails, send the findings back to "fix", up to 3 rounds |
| 5 | ux-designer | Review screens against the design | docs/reference/ui-guide.md; docs/design/ui-foundation.md, when it exists; the screenshots listed in docs/build/<bug-id>.md | docs/design/ui-<bug-id>-review.md | only if the fix changes how a screen looks; if it fails, send the findings back to "fix", up to 3 rounds |
| 6 | qa-engineer | Validate a feature | docs/test-reports/<bug-id>.md; docs/build/<bug-id>.md | docs/test-reports/<bug-id>.md (regression result added) | if it fails, send the findings back to "fix", up to 3 rounds |
| 7 | devops-engineer | Prepare a deployment | docs/test-reports/<bug-id>.md; docs/build/<bug-id>.md | docs/deploy/<bug-id>.md | always stop for my approval, even with --auto |

## Hands-off, fix loops and records

- Run all steps (when I chose that, or the request contains --auto; remove the flag from the goal): do not stop after each step, and give a one-line progress report instead. Still stop and ask me when: a question only I can answer comes up, an output file is missing or a placeholder, the preflight found a missing tool, the round limit below is reached, a step is marked "always stop" (publish, deploy, rollout), or a step would merge or write through a connector (show it first and wait). When I chose approve every step, or the request contains --manual, stop after every step as above. Do not ask again during the run.
- Fix loop: when a step marked "if it fails" ends with REQUEST CHANGES, no-go or failing tests, start the named step's agent with the findings file and tell it to fix only those findings, then run the failed step again. Say the round number each time. After 3 rounds, or when a fix needs a decision only I can make, stop and ask me.
- Records: you cannot write files. To record each approval, start the next step's agent and tell it to append this line verbatim to docs/approvals/<bug-id>.md before anything else: "<step id>: approved by the user on <date>: <their words>". With --auto write "<step id>: continued under --auto, not approved by the user". After the last step ask the last agent to append the final line. Never record an approval I did not give. Tell each reviewer to begin its reply with "Verdict: APPROVE" or "Verdict: REQUEST CHANGES", and have the next agent save that reply verbatim to docs/reviews/<bug-id>.md.
- Your own tools: you are the conductor, not the engineer. Do not run commands, edit files or write scripts yourself, and never inspect files or test results with Bash, python, sed or a heredoc. Read files and test results with Read and Grep. If you need a command run (a build, a test, a version check), start the engineer, qa-engineer or devops-engineer agent to run it and report the real output.

## Done when

- A failing test reproduces the bug, then passes after the fix.
- docs/build/<bug-id>.md states the cause, the change and how to verify it.
- The reviewer approved the diff.
- The regression result is added to docs/test-reports/<bug-id>.md.

## Example

`/sdlc-bugfix BUG-142 Login fails after a password reset`
