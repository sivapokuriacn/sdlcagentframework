# feature

Build a new feature from request to deployment, one stage at a time.

For: new or existing code. Slug: `<feature>`, used in every file name. Command: `/sdlc-feature <feature> <goal>`.

## Use it when

You are adding a new capability and want it specified, designed, built and tested in stages.

## Before you start

- A request in your own words, and any evidence for it.
- docs/reference/architecture-context.md and sources.md filled in, or be ready to answer questions about them. If the project has neither, run greenfield or brownfield first.
- A short name for the feature, used in every file name.

## Before step 1

- Step 0, preflight (before step 1): read the project instructions file to see the stack. Start the devops-engineer agent to check, with real command output, that the tools the stack needs are installed (for example java -version, node --version, python3 --version, docker --version, git rev-parse --is-inside-work-tree). Agents cannot install tools or ask me anything mid-run, so you ask me: say plainly what is missing and what cannot be verified without it, and ask me to install it or approve an install. If there is no git repository, ask me before running git init.
- Intake (before step 1): ask me once, in one batch, for the decisions later steps depend on: the backend stack if the project instructions list more than one, the identity provider, the CI system, hosting, the rules for personal data, and, when there are screens, the UI component library, brand colours and font, and the design source (for example a Figma file), which the architect records in docs/reference/ui-guide.md. Ask only what applies to this workflow. In the same batch ask how to run: "approve after every step, or run all steps and stop only for blockers and major steps?" Skip that one question when the request contains --auto (run all) or --manual (approve every step). If I do not choose, approve every step. Each answer is a decision or "deferred, owner: <name>". Do not guess. Start the first step's agent and tell it to save my answers verbatim to docs/intake/<feature>.md before anything else. Every later agent reads that file. If it already exists, show it and ask whether it is still right.

## Steps

Each step stops for your approval unless you start with --auto. The agent for the next step reads the file the previous one wrote.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | product-manager | Write requirements doc | your request and evidence | docs/requirements/<feature>.md |  |
| 2 | spec | Write a spec | docs/requirements/<feature>.md | docs/specs/<feature>.md |  |
| 3 | architect | Write a design ADR | docs/specs/<feature>.md; the existing code | docs/design/<feature>.md |  |
| 4 | ux-designer | Design the screens | docs/reference/ui-guide.md; docs/specs/<feature>.md; docs/design/<feature>.md | docs/design/ui-<feature>.md | only if the feature adds or changes screens |
| 5 | security-engineer | Threat model a design | docs/design/<feature>.md; docs/specs/<feature>.md | docs/security/<feature>.md |  |
| 6 | planner | Break an epic into stories | docs/specs/<feature>.md; docs/design/<feature>.md; docs/security/<feature>.md | docs/stories/<feature>.md |  |
| 7 | planner | Publish stories to the tracker | docs/stories/<feature>.md | issues in the tracker and docs/stories/<feature>-issues.md | only if you ask for the stories to be published; always stop for my approval, even with --auto |
| 8 | engineer | Implement a story | one story in docs/stories/<feature>.md; docs/specs/<feature>.md; docs/design/ui-<feature>.md, when it exists | code, tests and docs/build/<feature>.md | one story at a time |
| 9 | reviewer | Review a change | the diff; the story; docs/specs/<feature>.md; docs/design/ui-<feature>.md and the screenshots in docs/build/<feature>.md, when screens changed | docs/reviews/<feature>.md | after each story; if it fails, send the findings back to "build", up to 3 rounds |
| 10 | ux-designer | Review screens against the design | docs/reference/ui-guide.md; docs/design/ui-<feature>.md; the screenshots listed in docs/build/<feature>.md | docs/design/ui-<feature>-review.md | only if the feature adds or changes screens; if it fails, send the findings back to "build", up to 3 rounds |
| 11 | security-engineer | Security review of a change | the diff; docs/security/<feature>.md | findings appended to docs/security/<feature>.md | only if the change touches authentication, data or user input; if it fails, send the findings back to "build", up to 3 rounds |
| 12 | qa-engineer | Validate a feature | docs/specs/<feature>.md; docs/stories/<feature>.md; docs/build/<feature>.md | docs/test-reports/<feature>.md | if it fails, send the findings back to "build", up to 3 rounds |
| 13 | devops-engineer | Prepare a deployment | docs/test-reports/<feature>.md; docs/build/<feature>.md | docs/deploy/<feature>.md | always stop for my approval, even with --auto |

## Hands-off, fix loops and records

- Run all steps (when I chose that, or the request contains --auto; remove the flag from the goal): do not stop after each step, and give a one-line progress report instead. Still stop and ask me when: a question only I can answer comes up, an output file is missing or a placeholder, the preflight found a missing tool, the round limit below is reached, a step is marked "always stop" (publish, deploy, rollout), or a step would merge or write through a connector (show it first and wait). When I chose approve every step, or the request contains --manual, stop after every step as above. Do not ask again during the run.
- Fix loop: when a step marked "if it fails" ends with REQUEST CHANGES, no-go or failing tests, start the named step's agent with the findings file and tell it to fix only those findings, then run the failed step again. Say the round number each time. After 3 rounds, or when a fix needs a decision only I can make, stop and ask me.
- Records: you cannot write files. To record each approval, start the next step's agent and tell it to append this line verbatim to docs/approvals/<feature>.md before anything else: "<step id>: approved by the user on <date>: <their words>". With --auto write "<step id>: continued under --auto, not approved by the user". After the last step ask the last agent to append the final line. Never record an approval I did not give. Tell each reviewer to begin its reply with "Verdict: APPROVE" or "Verdict: REQUEST CHANGES", and have the next agent save that reply verbatim to docs/reviews/<feature>.md.
- Your own tools: you are the conductor, not the engineer. Do not run commands, edit files or write scripts yourself, and never inspect files or test results with Bash, python, sed or a heredoc. Read files and test results with Read and Grep. If you need a command run (a build, a test, a version check), start the engineer, qa-engineer or devops-engineer agent to run it and report the real output.

## Done when

- Every stage's file exists for the slug and you approved it.
- Every story is built and reviewed, and the tests ran with real output.
- docs/test-reports/<feature>.md shows the acceptance criteria covered.
- docs/deploy/<feature>.md has rollout and rollback steps.

## Example

`/sdlc-feature order-history Let customers see their past orders online and in store`
