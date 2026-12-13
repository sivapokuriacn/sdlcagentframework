---
description: "Design a feature from its spec, with two or more alternatives. Writes docs/design/<feature>.md."
agent: architect
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-design. DO NOT EDIT. -->

Design this feature.

Feature: ${input:request:feature slug and a two-line goal}

If the feature above is empty, ask me for the feature slug first. The agent reads docs/specs/<feature>.md and the existing code, gives two or more alternatives with the cost accepted, and writes docs/design/<feature>.md. If the spec is missing, say so and stop.

After the agent finishes, read the file it wrote, summarise it, list the open questions, and stop for my approval. Do not start another stage.
