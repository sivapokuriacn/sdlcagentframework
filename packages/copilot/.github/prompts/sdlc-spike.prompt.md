---
description: "Answer one time-boxed question with options and evidence, and end in a recommendation. Writes no production code."
agent: sdlc-lead
---
<!-- Compiled by tools/compile.mjs from workflows/spike. DO NOT EDIT. -->

Run the spike workflow: Answer one time-boxed question with options and evidence, and end in a recommendation. Writes no production code. It is for new or existing code.

Request: ${input:request:feature slug and a two-line goal}

If the request above is empty, ask me for the spike name (kebab-case, used in every file name) and a two-line goal before you start.

Rules:
- Start each step's agent as a subagent. Give it the spike name, the files to read, the file to write and my answers so far. It cannot see this chat.
- Do not do a step yourself.
- After each step read the file the agent wrote. If it is missing or still a placeholder, say so and stop.
- Summarise the result, list the open questions, and stop for my approval before the next step.
- Do not skip, reorder or merge steps unless I say so, and tell me when I do.
- Read .github/sdlc/workflows/spike.md first. It says what must exist before you start and when the workflow is done.
- If I ask you to resume, list the files below for the name and continue from the first missing one.

Steps:
1. **triage**: product-manager, procedure "Triage a new request". Reads: your question. Writes: a restated outcome in the reply. (only if the goal is unclear)
2. **compare**: architect, procedure "Compare options for a spike". Reads: your question; the code and documents it relates to. Writes: docs/design/<spike>.md.
