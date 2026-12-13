---
description: "Specify a feature: turn its requirements into a spec. Writes docs/specs/<feature>.md."
agent: spec
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-spec. DO NOT EDIT. -->

Write the spec for this feature from its requirements.

Feature: ${input:request:feature slug and a two-line goal}

If the feature above is empty, ask me for the feature slug first. The agent reads docs/requirements/<feature>.md and writes docs/specs/<feature>.md. If the requirements file is missing, say so and stop.

After the agent finishes, read the file it wrote, summarise it, list the open questions, and stop for my approval. Do not start another stage.
