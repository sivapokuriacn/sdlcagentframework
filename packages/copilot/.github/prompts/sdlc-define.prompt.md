---
description: "Define a feature: requirements for <feature> and a two-line goal. Writes docs/requirements/<feature>.md."
agent: product-manager
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-define. DO NOT EDIT. -->

Write the requirements for this feature.

Request: ${input:request:feature slug and a two-line goal}

If the request above is empty, ask me for the feature slug (kebab-case) and a two-line goal before you start. Tell the agent to write docs/requirements/<feature>.md and to ask me about gaps instead of guessing.

After the agent finishes, read the file it wrote, summarise it, list the open questions, and stop for my approval. Do not start another stage.
