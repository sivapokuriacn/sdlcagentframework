---
description: "Show a slug's files, approvals, review verdict, Done-when checklist and next step. Reads only."
agent: sdlc-router
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-status. DO NOT EDIT. -->

Show where this work stands.

Slug: ${input:request:feature slug and a two-line goal}

If the slug above is empty, list every slug you find under docs/ with its workflow, last finished step and next step.

For a slug, read the workflow file for it under the guide folder (workflows/<name>.md) and check these files, reading them rather than only listing them:
- every step's output file, with whether it exists and is not a placeholder;
- docs/intake/<slug>.md: which decisions are settled and which are deferred, with their owners;
- docs/approvals/<slug>.md: which steps the user approved, and which only continued under --auto;
- docs/design/ui-<slug>-review.md (or ui-foundation-review.md): its verdict line, when the workflow has a screen review;
- docs/reviews/<slug>.md: the first line, "Verdict: APPROVE" or "Verdict: REQUEST CHANGES", and any open blocking items.

Then show the 'Done when' list from the workflow file as a checklist: ticked only where a file proves it, unticked otherwise with the reason. The agent reads files and changes nothing. Show me its table and the command to run next.
