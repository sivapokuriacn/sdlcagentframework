---
description: "Threat-model a feature design. Writes docs/security/<feature>.md."
agent: security-engineer
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-threats. DO NOT EDIT. -->

Threat-model this feature.

Feature: ${input:request:feature slug and a two-line goal}

If the feature above is empty, ask me for the feature slug first. The agent reads docs/design/<feature>.md and docs/specs/<feature>.md and writes docs/security/<feature>.md. If the design is missing, say so and stop.

After the agent finishes, read the file it wrote, summarise it, list the open questions, and stop for my approval. Do not start another stage.
