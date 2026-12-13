---
description: "Prepare rollout and rollback for a feature. Writes docs/deploy/<feature>.md."
agent: devops-engineer
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-deploy. DO NOT EDIT. -->

Prepare the rollout and the rollback for this feature.

Feature: ${input:request:feature slug and a two-line goal}

If the feature above is empty, ask me for the feature slug first. The agent reads docs/test-reports/<feature>.md and docs/build/<feature>.md and writes docs/deploy/<feature>.md. It deploys nothing without my explicit approval.

After the agent finishes, read the file it wrote, summarise it, list the open questions, and stop for my approval. Do not start another stage.
