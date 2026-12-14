---
description: "Write the PR description, then commit, push and open the pull request after you approve."
agent: devops-engineer
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-pr-create. DO NOT EDIT. -->

Open a pull request for this work.

Slug: ${input:request:feature slug and a two-line goal}

If the slug above is empty, ask me for it first. The agent writes docs/deploy/<slug>-pr.md, then shows me the files, commit message, branch and PR text. It commits, pushes and opens the pull request only after I say yes. It never merges, never force-pushes and never pushes to main.

After the agent finishes, give me the pull request link and stop.
