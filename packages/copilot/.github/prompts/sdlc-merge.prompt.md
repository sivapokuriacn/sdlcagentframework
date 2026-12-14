---
description: "Merge a pull request after checks, review and your typed confirmation. Never bypasses branch protection."
agent: devops-engineer
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-merge. DO NOT EDIT. -->

Merge this pull request.

Pull request number: ${input:request:feature slug and a two-line goal}

If the number above is empty, ask me for it first. The agent checks that the PR is open, not a draft, free of conflicts, green on every check and approved by the reviewer. It shows me a summary and asks me to type the PR number before it merges. It never uses --admin, never bypasses branch protection and never deploys.

If anything is red, pending or unknown, it stops and tells me what to fix. After it finishes, report the result and stop.
