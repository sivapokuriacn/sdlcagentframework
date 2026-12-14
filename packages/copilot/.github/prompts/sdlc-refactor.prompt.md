---
description: "Improve code structure without changing behavior: impact, safety net, small steps, review after each."
agent: sdlc-lead
---
<!-- Compiled by tools/compile.mjs from workflows/refactor. DO NOT EDIT. -->

Run the refactor workflow: Improve code structure without changing behavior: impact, safety net, small steps, review after each. It is for existing code.

Request: ${input:request:feature slug and a two-line goal}

If the request above is empty, ask me for the refactor name (kebab-case, used in every file name) and a two-line goal before you start.

Rules:
- Start each step's agent as a subagent. Give it the refactor name, the files to read, the file to write and my answers so far. It cannot see this chat.
- Do not do a step yourself.
- After each step read the file the agent wrote. If it is missing or still a placeholder, say so and stop.
- Summarise the result, list the open questions, and stop for my approval before the next step.
- Do not skip, reorder or merge steps unless I say so, and tell me when I do.
- Read .github/sdlc/workflows/refactor.md first. It says what must exist before you start and when the workflow is done.
- If I ask you to resume, list the files below for the name and continue from the first missing one.

Steps:
1. **impact**: architect, procedure "Assess the impact of a change". Reads: the code area to change. Writes: docs/design/<refactor>-impact.md.
2. **safety**: qa-engineer, procedure "Add a safety net". Reads: docs/design/<refactor>-impact.md; docs/specs/as-is-<area>.md if it exists. Writes: docs/test-reports/<refactor>.md.
3. **design**: architect, procedure "Write a design ADR". Reads: docs/design/<refactor>-impact.md. Writes: docs/design/<refactor>.md. (only if the structure of the code changes)
4. **refactor**: engineer, procedure "Refactor without changing behavior". Reads: docs/test-reports/<refactor>.md; docs/design/<refactor>-impact.md. Writes: code and docs/build/<refactor>.md. (in small steps)
5. **review**: reviewer, procedure "Review a change". Reads: the diff; docs/test-reports/<refactor>.md. Writes: a verdict in the reply. (after each step)
6. **verify**: qa-engineer, procedure "Validate a feature". Reads: docs/test-reports/<refactor>.md; docs/build/<refactor>.md. Writes: docs/test-reports/<refactor>.md (final result added).
