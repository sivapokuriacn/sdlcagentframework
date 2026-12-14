---
description: "Assess an existing codebase before changing it: as-is survey, behavior, test and security baselines, debt backlog. Run once."
agent: sdlc-lead
---
<!-- Compiled by tools/compile.mjs from workflows/brownfield. DO NOT EDIT. -->

Run the brownfield workflow: Assess an existing codebase before changing it: as-is survey, behavior, test and security baselines, debt backlog. Run once. It is for existing code.

Request: ${input:request:feature slug and a two-line goal}

If the request above is empty, ask me for the system name (kebab-case, used in every file name) and a two-line goal before you start.

Rules:
- Start each step's agent as a subagent. Give it the system name, the files to read, the file to write and my answers so far. It cannot see this chat.
- Do not do a step yourself.
- After each step read the file the agent wrote. If it is missing or still a placeholder, say so and stop.
- Summarise the result, list the open questions, and stop for my approval before the next step.
- Do not skip, reorder or merge steps unless I say so, and tell me when I do.
- Read .github/sdlc/workflows/brownfield.md first. It says what must exist before you start and when the workflow is done.
- If I ask you to resume, list the files below for the name and continue from the first missing one.

Steps:
1. **survey**: architect, procedure "Survey existing code". Reads: the codebase. Writes: docs/design/as-is.md.
2. **context**: architect, procedure "Fill in the architecture context". Reads: docs/design/as-is.md. Writes: docs/reference/architecture-context.md.
3. **behavior**: spec, procedure "Document existing behavior". Reads: the code and tests of the critical areas you name. Writes: docs/specs/as-is-<area>.md. (once per critical area, two or three areas)
4. **tests**: qa-engineer, procedure "Assess the test baseline". Reads: the existing build and test commands. Writes: docs/test-reports/baseline.md.
5. **security**: security-engineer, procedure "Baseline an existing system". Reads: docs/design/as-is.md. Writes: docs/security/baseline.md.
6. **debt**: planner, procedure "Break an epic into stories". Reads: docs/design/as-is.md; docs/test-reports/baseline.md; docs/security/baseline.md. Writes: docs/stories/tech-debt.md.
