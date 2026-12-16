---
description: "Design the screens of a feature from its spec and the UI guide. Writes docs/design/ui-<feature>.md."
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-ux. DO NOT EDIT. -->

Use the `ux-designer` agent for this task.

Design the screens of this feature.

Feature: $ARGUMENTS

If the feature above is empty, ask me for the feature slug first. The agent reads docs/reference/ui-guide.md, docs/specs/<feature>.md and docs/design/<feature>.md if it exists, lists any TBD fields of the UI guide that block the design, and writes docs/design/ui-<feature>.md: the flow, then each screen with a text wireframe, components, states and copy. If the spec is missing, say so and stop.

After the agent finishes, read the file it wrote, summarise it, list the open questions, and stop for my approval. Do not start another stage.
