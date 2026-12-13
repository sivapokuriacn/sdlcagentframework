---
description: "Test a feature against its acceptance criteria. Writes docs/test-reports/<feature>.md."
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-test. DO NOT EDIT. -->

Use the `qa-engineer` agent for this task.

Test this feature.

Feature: $ARGUMENTS

If the feature above is empty, ask me for the feature slug first. The agent reads the spec, the stories and docs/build/<feature>.md, runs the tests, and writes docs/test-reports/<feature>.md with the real results.

After the agent finishes, read the file it wrote, summarise it, list the open questions, and stop for my approval. Do not start another stage.
