---
description: "Review a pull request against its spec and stories. Posts a verdict comment only after you approve."
agent: reviewer
---
<!-- Compiled by tools/compile.mjs from commands/sdlc-pr-review. DO NOT EDIT. -->

Review this pull request.

Pull request number: ${input:request:feature slug and a two-line goal}

If the number above is empty, ask me for it first. The agent reads the PR and its diff, compares it to the spec, stories and test report, and replies with findings, a verdict and a merge-readiness checklist. It posts a comment on the pull request only after I approve the exact text. It never approves, requests changes or merges through the CLI.

After the agent finishes, summarise the verdict and the blocking items, and stop.
