---
description: "Build a new feature from request to deployment, one stage at a time."
agent: sdlc-lead
---
<!-- Compiled by tools/compile.mjs from workflows/feature. DO NOT EDIT. -->

Run the feature workflow: Build a new feature from request to deployment, one stage at a time. It is for new or existing code.

Request: ${input:request:feature slug and a two-line goal}

If the request above is empty, ask me for the feature name (kebab-case, used in every file name) and a two-line goal before you start.

Rules:
- Start each step's agent as a subagent. Give it the feature name, the files to read, the file to write and my answers so far. It cannot see this chat.
- Do not do a step yourself.
- After each step read the file the agent wrote. If it is missing or still a placeholder, say so and stop.
- Summarise the result, list the open questions, and stop for my approval before the next step.
- Do not skip, reorder or merge steps unless I say so, and tell me when I do.
- Read .github/sdlc/workflows/feature.md first. It says what must exist before you start and when the workflow is done.
- If I ask you to resume, list the files below for the name and continue from the first missing one.

Steps:
1. **define**: product-manager, procedure "Write requirements doc". Reads: your request and evidence. Writes: docs/requirements/<feature>.md.
2. **specify**: spec, procedure "Write a spec". Reads: docs/requirements/<feature>.md. Writes: docs/specs/<feature>.md.
3. **design**: architect, procedure "Write a design ADR". Reads: docs/specs/<feature>.md; the existing code. Writes: docs/design/<feature>.md.
4. **threats**: security-engineer, procedure "Threat model a design". Reads: docs/design/<feature>.md; docs/specs/<feature>.md. Writes: docs/security/<feature>.md.
5. **plan**: planner, procedure "Break an epic into stories". Reads: docs/specs/<feature>.md; docs/design/<feature>.md; docs/security/<feature>.md. Writes: docs/stories/<feature>.md.
6. **publish**: planner, procedure "Publish stories to the tracker". Reads: docs/stories/<feature>.md. Writes: issues in the tracker and docs/stories/<feature>-issues.md. (only if you ask for the stories to be published)
7. **build**: engineer, procedure "Implement a story". Reads: one story in docs/stories/<feature>.md; docs/specs/<feature>.md. Writes: code, tests and docs/build/<feature>.md. (one story at a time)
8. **review**: reviewer, procedure "Review a change". Reads: the diff; the story; docs/specs/<feature>.md. Writes: a verdict in the reply. (after each story)
9. **security-review**: security-engineer, procedure "Security review of a change". Reads: the diff; docs/security/<feature>.md. Writes: findings appended to docs/security/<feature>.md. (only if the change touches authentication, data or user input)
10. **test**: qa-engineer, procedure "Validate a feature". Reads: docs/specs/<feature>.md; docs/stories/<feature>.md; docs/build/<feature>.md. Writes: docs/test-reports/<feature>.md.
11. **deploy**: devops-engineer, procedure "Prepare a deployment". Reads: docs/test-reports/<feature>.md; docs/build/<feature>.md. Writes: docs/deploy/<feature>.md.
