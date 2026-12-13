---
description: "Break a feature into stories and tasks by track. Writes docs/stories/<feature>.md."
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-plan. DO NOT EDIT. -->

Use the `planner` agent for this task.

Break this feature into stories.

Feature: $ARGUMENTS

If the feature above is empty, ask me for the feature slug first. The agent reads the spec, design and security files for the feature and writes docs/stories/<feature>.md with a task checklist per story. Do not publish anything to an issue tracker unless I ask.

After the agent finishes, read the file it wrote, summarise it, list the open questions, and stop for my approval. Do not start another stage.
