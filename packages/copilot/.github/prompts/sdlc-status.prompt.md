---
description: "Show which handoff files exist for a slug, the next step and its agent. Reads only."
agent: sdlc-router
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-status. DO NOT EDIT. -->

Show where this work stands.

Slug: ${input:request:feature slug and a two-line goal}

If the slug above is empty, list every slug you find under docs/ with its workflow, last finished step and next step. The agent reads files and changes nothing. Show me its table and the command to run next.
