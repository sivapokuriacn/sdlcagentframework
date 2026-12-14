---
description: "Fix a defect in shipped code: reproduce, find the cause, fix, review, check for regressions."
agent: sdlc-lead
---
<!-- Compiled by tools/compile.mjs from workflows/bugfix. DO NOT EDIT. -->

Run the bugfix workflow: Fix a defect in shipped code: reproduce, find the cause, fix, review, check for regressions. It is for existing code.

Request: ${input:request:feature slug and a two-line goal}

If the request above is empty, ask me for the bug-id name (kebab-case, used in every file name) and a two-line goal before you start.

Rules:
- Start each step's agent as a subagent. Give it the bug-id name, the files to read, the file to write and my answers so far. It cannot see this chat.
- Do not do a step yourself.
- After each step read the file the agent wrote. If it is missing or still a placeholder, say so and stop.
- Summarise the result, list the open questions, and stop for my approval before the next step.
- Do not skip, reorder or merge steps unless I say so, and tell me when I do.
- Read .github/sdlc/workflows/bugfix.md first. It says what must exist before you start and when the workflow is done.
- If I ask you to resume, list the files below for the name and continue from the first missing one.

Steps:
1. **reproduce**: qa-engineer, procedure "Reproduce a bug". Reads: the bug report. Writes: docs/test-reports/<bug-id>.md.
2. **cause**: engineer, procedure "Find the root cause". Reads: docs/test-reports/<bug-id>.md. Writes: docs/build/<bug-id>.md.
3. **fix**: engineer, procedure "Fix a bug". Reads: docs/test-reports/<bug-id>.md; docs/build/<bug-id>.md. Writes: code, tests and docs/build/<bug-id>.md.
4. **review**: reviewer, procedure "Review a change". Reads: the diff; docs/test-reports/<bug-id>.md. Writes: a verdict in the reply.
5. **regression**: qa-engineer, procedure "Validate a feature". Reads: docs/test-reports/<bug-id>.md; docs/build/<bug-id>.md. Writes: docs/test-reports/<bug-id>.md (regression result added).
