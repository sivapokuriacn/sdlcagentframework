---
description: "Start a new project: brief, architecture baseline, threat model, walking skeleton, pipeline. Run once, before the first feature."
agent: sdlc-lead
---
<!-- Compiled by tools/compile.mjs from workflows/greenfield. DO NOT EDIT. -->

Run the greenfield workflow: Start a new project: brief, architecture baseline, threat model, walking skeleton, pipeline. Run once, before the first feature. It is for a new project.

Request: ${input:request:feature slug and a two-line goal}

If the request above is empty, ask me for the project name (kebab-case, used in every file name) and a two-line goal before you start.

Rules:
- Start each step's agent as a subagent. Give it the project name, the files to read, the file to write and my answers so far. It cannot see this chat.
- Do not do a step yourself.
- After each step read the file the agent wrote. If it is missing or still a placeholder, say so and stop.
- Summarise the result, list the open questions, and stop for my approval before the next step.
- Do not skip, reorder or merge steps unless I say so, and tell me when I do.
- Read .sdlc-agents/workflows/greenfield.md first. It says what must exist before you start and when the workflow is done.
- If I ask you to resume, list the files below for the name and continue from the first missing one.

Steps:
1. **brief**: product-manager, procedure "Write requirements doc". Reads: your idea and any evidence. Writes: docs/requirements/product-brief.md.
2. **baseline**: architect, procedure "Write a design ADR". Reads: docs/requirements/product-brief.md. Writes: docs/design/architecture-baseline.md.
3. **threats**: security-engineer, procedure "Threat model a design". Reads: docs/design/architecture-baseline.md; docs/requirements/product-brief.md. Writes: docs/security/baseline.md.
4. **context**: architect, procedure "Fill in the architecture context". Reads: docs/design/architecture-baseline.md. Writes: docs/reference/architecture-context.md.
5. **plan**: planner, procedure "Break an epic into stories". Reads: docs/design/architecture-baseline.md; docs/security/baseline.md. Writes: docs/stories/walking-skeleton.md.
6. **scaffold**: engineer, procedure "Scaffold a project". Reads: docs/stories/walking-skeleton.md; docs/design/architecture-baseline.md. Writes: code and docs/build/scaffold.md.
7. **pipeline**: devops-engineer, procedure "Set up a pipeline". Reads: docs/build/scaffold.md; docs/design/architecture-baseline.md. Writes: docs/deploy/pipeline.md.
8. **review**: reviewer, procedure "Review a change". Reads: the scaffold diff; docs/stories/walking-skeleton.md. Writes: a verdict in the reply.
9. **test**: qa-engineer, procedure "Validate a feature". Reads: docs/stories/walking-skeleton.md; docs/build/scaffold.md. Writes: docs/test-reports/walking-skeleton.md.
