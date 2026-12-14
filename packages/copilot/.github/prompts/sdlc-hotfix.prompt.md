---
description: "Ship an urgent production fix with review, a security check when needed, and a rollback ready."
agent: sdlc-lead
---
<!-- Compiled by tools/compile.mjs from workflows/hotfix. DO NOT EDIT. -->

Run the hotfix workflow: Ship an urgent production fix with review, a security check when needed, and a rollback ready. It is for existing code.

Request: ${input:request:feature slug and a two-line goal}

If the request above is empty, ask me for the hotfix-id name (kebab-case, used in every file name) and a two-line goal before you start.

Rules:
- Start each step's agent as a subagent. Give it the hotfix-id name, the files to read, the file to write and my answers so far. It cannot see this chat.
- Do not do a step yourself.
- After each step read the file the agent wrote. If it is missing or still a placeholder, say so and stop.
- Summarise the result, list the open questions, and stop for my approval before the next step.
- Do not skip, reorder or merge steps unless I say so, and tell me when I do.
- Read .github/sdlc/workflows/hotfix.md first. It says what must exist before you start and when the workflow is done.
- If I ask you to resume, list the files below for the name and continue from the first missing one.

Steps:
1. **fix**: engineer, procedure "Fix a bug". Reads: the incident or bug report. Writes: code, tests and docs/build/<hotfix-id>.md.
2. **review**: reviewer, procedure "Review a change". Reads: the diff; docs/build/<hotfix-id>.md. Writes: a verdict in the reply.
3. **security**: security-engineer, procedure "Security review of a change". Reads: the diff. Writes: docs/security/<hotfix-id>.md. (only if the change touches authentication, data or user input)
4. **rollout**: devops-engineer, procedure "Prepare a deployment". Reads: docs/build/<hotfix-id>.md. Writes: docs/deploy/<hotfix-id>.md, with the rollback steps ready.
