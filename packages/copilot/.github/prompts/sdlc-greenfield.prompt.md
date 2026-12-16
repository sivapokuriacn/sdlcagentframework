---
description: "Start a new project: brief, architecture baseline, threat model, spec, walking skeleton, review, tests, pipeline. Run once."
agent: sdlc-lead
---
<!-- Compiled by tools/compile.mjs from workflows/greenfield. DO NOT EDIT. -->

Run the greenfield workflow: Start a new project: brief, architecture baseline, threat model, spec, walking skeleton, review, tests, pipeline. Run once. It is for a new project.

Request: ${input:request:feature slug and a two-line goal}

If the request above is empty, ask me for the project name (kebab-case, used in every file name) and a two-line goal before you start.

Rules:
- Start each step's agent as a subagent. Give it the project name, the files to read, the file to write and my answers so far. It cannot see this chat.
- Do not do a step yourself.
- After each step read the file the agent wrote. If it is missing or still a placeholder, say so and stop.
- Step 0, preflight (before step 1): read the project instructions file to see the stack. Start the devops-engineer agent to check, with real command output, that the tools the stack needs are installed (for example java -version, node --version, python3 --version, docker --version, git rev-parse --is-inside-work-tree). Agents cannot install tools or ask me anything mid-run, so you ask me: say plainly what is missing and what cannot be verified without it, and ask me to install it or approve an install. If there is no git repository, ask me before running git init.
- Intake (before step 1): ask me once, in one batch, for the decisions later steps depend on: the backend stack if the project instructions list more than one, the identity provider, the CI system, hosting, the rules for personal data, and, when there are screens, the UI component library, brand colours and font, and the design source (for example a Figma file), which the architect records in docs/reference/ui-guide.md. Ask only what applies to this workflow. In the same batch ask how to run: "approve after every step, or run all steps and stop only for blockers and major steps?" Skip that one question when the request contains --auto (run all) or --manual (approve every step). If I do not choose, approve every step. Each answer is a decision or "deferred, owner: <name>". Do not guess. Start the first step's agent and tell it to save my answers verbatim to docs/intake/<project>.md before anything else. Every later agent reads that file. If it already exists, show it and ask whether it is still right.
- Summarise the result, list the open questions, and stop for my approval before the next step.
- Run all steps (when I chose that, or the request contains --auto; remove the flag from the goal): do not stop after each step, and give a one-line progress report instead. Still stop and ask me when: a question only I can answer comes up, an output file is missing or a placeholder, the preflight found a missing tool, the round limit below is reached, a step is marked "always stop" (publish, deploy, rollout), or a step would merge or write through a connector (show it first and wait). When I chose approve every step, or the request contains --manual, stop after every step as above. Do not ask again during the run.
- Fix loop: when a step marked "if it fails" ends with REQUEST CHANGES, no-go or failing tests, start the named step's agent with the findings file and tell it to fix only those findings, then run the failed step again. Say the round number each time. After 3 rounds, or when a fix needs a decision only I can make, stop and ask me.
- Records: you cannot write files. To record each approval, start the next step's agent and tell it to append this line verbatim to docs/approvals/<project>.md before anything else: "<step id>: approved by the user on <date>: <their words>". With --auto write "<step id>: continued under --auto, not approved by the user". After the last step ask the last agent to append the final line. Never record an approval I did not give. Tell each reviewer to begin its reply with "Verdict: APPROVE" or "Verdict: REQUEST CHANGES", and have the next agent save that reply verbatim to docs/reviews/<project>.md.
- Your own tools: you are the conductor, not the engineer. Do not run commands, edit files or write scripts yourself, and never inspect files or test results with Bash, python, sed or a heredoc. Read files and test results with Read and Grep. If you need a command run (a build, a test, a version check), start the engineer, qa-engineer or devops-engineer agent to run it and report the real output.
- Do not skip, reorder or merge steps unless I say so, and tell me when I do.
- Read .github/sdlc/workflows/greenfield.md first. It says what must exist before you start and when the workflow is done.
- If I ask you to resume, list the files below for the name and continue from the first missing one.

Steps:
1. **brief**: product-manager, procedure "Write requirements doc". Reads: your idea and any evidence. Writes: docs/requirements/product-brief.md.
2. **baseline**: architect, procedure "Write a design ADR". Reads: docs/requirements/product-brief.md. Writes: docs/design/architecture-baseline.md.
3. **threats**: security-engineer, procedure "Threat model a design". Reads: docs/design/architecture-baseline.md; docs/requirements/product-brief.md. Writes: docs/security/baseline.md.
4. **context**: architect, procedure "Fill in the architecture context". Reads: docs/design/architecture-baseline.md. Writes: docs/reference/architecture-context.md.
5. **specify**: spec, procedure "Write a spec". Reads: docs/requirements/product-brief.md; docs/design/architecture-baseline.md. Writes: docs/specs/walking-skeleton.md.
6. **plan**: planner, procedure "Break an epic into stories". Reads: docs/specs/walking-skeleton.md; docs/design/architecture-baseline.md; docs/security/baseline.md. Writes: docs/stories/walking-skeleton.md.
7. **ui**: ux-designer, procedure "Design the screens". Reads: docs/reference/ui-guide.md; docs/design/architecture-baseline.md; docs/stories/walking-skeleton.md. Writes: docs/design/ui-foundation.md. (only if the project has a web frontend)
8. **scaffold**: engineer, procedure "Scaffold a project". Reads: docs/stories/walking-skeleton.md; docs/design/architecture-baseline.md; docs/design/ui-foundation.md, when it exists. Writes: code and docs/build/scaffold.md.
9. **review**: reviewer, procedure "Review a change". Reads: the scaffold diff; docs/stories/walking-skeleton.md; docs/specs/walking-skeleton.md. Writes: docs/reviews/<project>.md. (if it fails, send the findings back to "scaffold", up to 3 rounds)
10. **ui-review**: ux-designer, procedure "Review screens against the design". Reads: docs/reference/ui-guide.md; docs/design/ui-foundation.md; the screenshots listed in docs/build/scaffold.md. Writes: docs/design/ui-foundation-review.md. (only if the project has a web frontend; if it fails, send the findings back to "scaffold", up to 3 rounds)
11. **test**: qa-engineer, procedure "Validate a feature". Reads: docs/stories/walking-skeleton.md; docs/build/scaffold.md. Writes: docs/test-reports/walking-skeleton.md. (if it fails, send the findings back to "scaffold", up to 3 rounds)
12. **pipeline**: devops-engineer, procedure "Set up a pipeline". Reads: docs/build/scaffold.md; docs/test-reports/walking-skeleton.md; docs/design/architecture-baseline.md. Writes: docs/deploy/pipeline.md.
13. **deploy**: devops-engineer, procedure "Prepare a deployment". Reads: docs/deploy/pipeline.md; docs/test-reports/walking-skeleton.md; docs/build/scaffold.md. Writes: docs/deploy/first-deployment.md. (always stop for my approval, even with --auto)
