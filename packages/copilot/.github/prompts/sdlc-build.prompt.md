---
description: "Implement one story of a feature with tests. Writes code and docs/build/<feature>.md."
agent: engineer
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-build. DO NOT EDIT. -->

Implement one story.

Feature and story: ${input:request:feature slug and a two-line goal}

If the feature slug or the story ID above is missing, ask me for both before you start. Give the agent exactly one story from docs/stories/<feature>.md and its spec. Tests must run, and I need to see the real output.

After the agent finishes, read the file it wrote, summarise it, list the open questions, and stop for my approval. Do not start another stage. Suggest the review step next.
