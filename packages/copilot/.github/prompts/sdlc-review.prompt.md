---
description: "Review the current diff against a story and its spec. Gives a verdict."
agent: reviewer
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-review. DO NOT EDIT. -->

Review the current diff.

Feature and story: ${input:request:feature slug and a two-line goal}

If the feature slug or the story ID above is missing, ask me for both. The agent reads the diff first, then the story in docs/stories/<feature>.md and the spec, and gives a verdict of APPROVE or REQUEST CHANGES with findings. It makes no edits.

Stop for my decision after the verdict.
