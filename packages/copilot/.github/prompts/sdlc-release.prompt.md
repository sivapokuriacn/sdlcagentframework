---
description: "Ship what is merged: final tests, security check, release notes, rollout and rollback steps."
agent: sdlc-lead
---
<!-- Compiled by tools/compile.mjs from workflows/release. DO NOT EDIT. -->

Run the release workflow: Ship what is merged: final tests, security check, release notes, rollout and rollback steps. It is for new or existing code.

Request: ${input:request:feature slug and a two-line goal}

If the request above is empty, ask me for the release name (kebab-case, used in every file name) and a two-line goal before you start.

Rules:
- Start each step's agent as a subagent. Give it the release name, the files to read, the file to write and my answers so far. It cannot see this chat.
- Do not do a step yourself.
- After each step read the file the agent wrote. If it is missing or still a placeholder, say so and stop.
- Summarise the result, list the open questions, and stop for my approval before the next step.
- Do not skip, reorder or merge steps unless I say so, and tell me when I do.
- Read .sdlc-agents/workflows/release.md first. It says what must exist before you start and when the workflow is done.
- If I ask you to resume, list the files below for the name and continue from the first missing one.

Steps:
1. **validate**: qa-engineer, procedure "Validate a feature". Reads: the stories and test reports in the release. Writes: docs/test-reports/<release>.md.
2. **security**: security-engineer, procedure "Security review of a change". Reads: the diff since the last release. Writes: docs/security/<release>.md.
3. **dependencies**: security-engineer, procedure "Review dependencies". Reads: the build files. Writes: docs/security/<release>.md. (only if dependencies changed since the last release)
4. **notes**: devops-engineer, procedure "Write release notes". Reads: stories, build notes and test reports; the git log since the last release. Writes: docs/deploy/<release>-notes.md.
5. **deploy**: devops-engineer, procedure "Prepare a deployment". Reads: docs/test-reports/<release>.md; docs/deploy/<release>-notes.md. Writes: docs/deploy/<release>.md.
