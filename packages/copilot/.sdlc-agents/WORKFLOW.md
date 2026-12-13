# SDLC workflow cheat sheet

Pick the workflow that fits, then run its steps in order. Every agent reads the previous step's file and writes its own. Use a kebab-case slug (the feature, bug, release or spike name), the same in every file. Skip a step only on purpose. The workflows below are the ones chosen for this package, and each has a command, `/sdlc-<name>`, that runs it.

### greenfield

Start a new project: brief, architecture baseline, threat model, walking skeleton, pipeline. Run once, before the first feature. For a new project. File names use the slug `<project>`.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | product-manager | Write requirements doc | your idea and any evidence | docs/requirements/product-brief.md |  |
| 2 | architect | Write a design ADR | docs/requirements/product-brief.md | docs/design/architecture-baseline.md |  |
| 3 | security-engineer | Threat model a design | docs/design/architecture-baseline.md; docs/requirements/product-brief.md | docs/security/baseline.md |  |
| 4 | architect | Fill in the architecture context | docs/design/architecture-baseline.md | docs/reference/architecture-context.md |  |
| 5 | planner | Break an epic into stories | docs/design/architecture-baseline.md; docs/security/baseline.md | docs/stories/walking-skeleton.md |  |
| 6 | engineer | Scaffold a project | docs/stories/walking-skeleton.md; docs/design/architecture-baseline.md | code and docs/build/scaffold.md |  |
| 7 | devops-engineer | Set up a pipeline | docs/build/scaffold.md; docs/design/architecture-baseline.md | docs/deploy/pipeline.md |  |
| 8 | reviewer | Review a change | the scaffold diff; docs/stories/walking-skeleton.md | a verdict in the reply |  |
| 9 | qa-engineer | Validate a feature | docs/stories/walking-skeleton.md; docs/build/scaffold.md | docs/test-reports/walking-skeleton.md |  |

### brownfield

Assess an existing codebase before changing it: as-is survey, behavior, test and security baselines, debt backlog. Run once. For existing code. File names use the slug `<system>`.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | architect | Survey existing code | the codebase | docs/design/as-is.md |  |
| 2 | architect | Fill in the architecture context | docs/design/as-is.md | docs/reference/architecture-context.md |  |
| 3 | spec | Document existing behavior | the code and tests of the critical areas you name | docs/specs/as-is-<area>.md | once per critical area, two or three areas |
| 4 | qa-engineer | Assess the test baseline | the existing build and test commands | docs/test-reports/baseline.md |  |
| 5 | security-engineer | Baseline an existing system | docs/design/as-is.md | docs/security/baseline.md |  |
| 6 | planner | Break an epic into stories | docs/design/as-is.md; docs/test-reports/baseline.md; docs/security/baseline.md | docs/stories/tech-debt.md |  |

### feature

Build a new feature from request to deployment, one stage at a time. For new or existing code. File names use the slug `<feature>`.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | product-manager | Write requirements doc | your request and evidence | docs/requirements/<feature>.md |  |
| 2 | spec | Write a spec | docs/requirements/<feature>.md | docs/specs/<feature>.md |  |
| 3 | architect | Write a design ADR | docs/specs/<feature>.md; the existing code | docs/design/<feature>.md |  |
| 4 | security-engineer | Threat model a design | docs/design/<feature>.md; docs/specs/<feature>.md | docs/security/<feature>.md |  |
| 5 | planner | Break an epic into stories | docs/specs/<feature>.md; docs/design/<feature>.md; docs/security/<feature>.md | docs/stories/<feature>.md |  |
| 6 | planner | Publish stories to GitHub | docs/stories/<feature>.md | issues in the tracker and docs/stories/<feature>-issues.md | only if you ask for the stories to be published |
| 7 | engineer | Implement a story | one story in docs/stories/<feature>.md; docs/specs/<feature>.md | code, tests and docs/build/<feature>.md | one story at a time |
| 8 | reviewer | Review a change | the diff; the story; docs/specs/<feature>.md | a verdict in the reply | after each story |
| 9 | security-engineer | Security review of a change | the diff; docs/security/<feature>.md | findings appended to docs/security/<feature>.md | only if the change touches authentication, data or user input |
| 10 | qa-engineer | Validate a feature | docs/specs/<feature>.md; docs/stories/<feature>.md; docs/build/<feature>.md | docs/test-reports/<feature>.md |  |
| 11 | devops-engineer | Prepare a deployment | docs/test-reports/<feature>.md; docs/build/<feature>.md | docs/deploy/<feature>.md |  |

### bugfix

Fix a defect in shipped code: reproduce, find the cause, fix, review, check for regressions. For existing code. File names use the slug `<bug-id>`.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | qa-engineer | Reproduce a bug | the bug report | docs/test-reports/<bug-id>.md |  |
| 2 | engineer | Find the root cause | docs/test-reports/<bug-id>.md | docs/build/<bug-id>.md |  |
| 3 | engineer | Fix a bug | docs/test-reports/<bug-id>.md; docs/build/<bug-id>.md | code, tests and docs/build/<bug-id>.md |  |
| 4 | reviewer | Review a change | the diff; docs/test-reports/<bug-id>.md | a verdict in the reply |  |
| 5 | qa-engineer | Validate a feature | docs/test-reports/<bug-id>.md; docs/build/<bug-id>.md | docs/test-reports/<bug-id>.md (regression result added) |  |

### hotfix

Ship an urgent production fix with review, a security check when needed, and a rollback ready. For existing code. File names use the slug `<hotfix-id>`.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | engineer | Fix a bug | the incident or bug report | code, tests and docs/build/<hotfix-id>.md |  |
| 2 | reviewer | Review a change | the diff; docs/build/<hotfix-id>.md | a verdict in the reply |  |
| 3 | security-engineer | Security review of a change | the diff | docs/security/<hotfix-id>.md | only if the change touches authentication, data or user input |
| 4 | devops-engineer | Prepare a deployment | docs/build/<hotfix-id>.md | docs/deploy/<hotfix-id>.md, with the rollback steps ready |  |

### refactor

Improve code structure without changing behavior: impact, safety net, small steps, review after each. For existing code. File names use the slug `<refactor>`.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | architect | Assess the impact of a change | the code area to change | docs/design/<refactor>-impact.md |  |
| 2 | qa-engineer | Add a safety net | docs/design/<refactor>-impact.md; docs/specs/as-is-<area>.md if it exists | docs/test-reports/<refactor>.md |  |
| 3 | architect | Write a design ADR | docs/design/<refactor>-impact.md | docs/design/<refactor>.md | only if the structure of the code changes |
| 4 | engineer | Refactor without changing behavior | docs/test-reports/<refactor>.md; docs/design/<refactor>-impact.md | code and docs/build/<refactor>.md | in small steps |
| 5 | reviewer | Review a change | the diff; docs/test-reports/<refactor>.md | a verdict in the reply | after each step |
| 6 | qa-engineer | Validate a feature | docs/test-reports/<refactor>.md; docs/build/<refactor>.md | docs/test-reports/<refactor>.md (final result added) |  |

### spike

Answer one time-boxed question with options and evidence, and end in a recommendation. Writes no production code. For new or existing code. File names use the slug `<spike>`.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | product-manager | Triage a new request | your question | a restated outcome in the reply | only if the goal is unclear |
| 2 | architect | Compare options for a spike | your question; the code and documents it relates to | docs/design/<spike>.md |  |

### release

Ship what is merged: final tests, security check, release notes, rollout and rollback steps. For new or existing code. File names use the slug `<release>`.

| # | Agent | Procedure | Reads | Writes | Notes |
|---|---|---|---|---|---|
| 1 | qa-engineer | Validate a feature | the stories and test reports in the release | docs/test-reports/<release>.md |  |
| 2 | security-engineer | Security review of a change | the diff since the last release | docs/security/<release>.md |  |
| 3 | security-engineer | Review dependencies | the build files | docs/security/<release>.md | only if dependencies changed since the last release |
| 4 | devops-engineer | Write release notes | stories, build notes and test reports; the git log since the last release | docs/deploy/<release>-notes.md |  |
| 5 | devops-engineer | Prepare a deployment | docs/test-reports/<release>.md; docs/deploy/<release>-notes.md | docs/deploy/<release>.md |  |

## Commands
Each workflow has a command that runs all its steps and stops for your approval after each one: `/sdlc-greenfield`, `/sdlc-brownfield`, `/sdlc-feature`, `/sdlc-bugfix`, `/sdlc-hotfix`, `/sdlc-refactor`, `/sdlc-spike` and `/sdlc-release` (only the ones chosen for this package exist). To run one stage on its own, use `/sdlc-define`, `/sdlc-spec`, `/sdlc-design`, `/sdlc-threats`, `/sdlc-plan`, `/sdlc-build`, `/sdlc-review`, `/sdlc-test` and `/sdlc-deploy` start the agent for that stage with a feature name (for example `/sdlc-spec order-history`). `/sdlc-agents` starts the router. Each one stops for your approval when the agent finishes.

## Not sure which agents to use?
Ask `sdlc-router`: "List the agents and the order for <feature, bug, hotfix, refactor, spike or release>." It reads the installed agents, shows a table, and runs nothing.

## Run it with the conductor
Instead of starting each agent yourself, start the session as `sdlc-lead` (Claude: `claude --agent sdlc-lead`; Copilot: pick `sdlc-lead` in the agent picker) and say "Run feature <name>: <two-line goal>". It starts each stage's agent, reads the file it wrote, and stops for your approval before the next stage. You can still run any single agent directly.

## Habits that make it work
- Give one story at a time to the engineer. Review before the next story.
- Answer the open questions the agents raise. They are told not to guess.
- Keep the files in git. They are the history of why the feature looks the way it does.
- Agents never see each other's chat. If it is not in a file, the next agent does not know it.
- Treat "done" as: tests ran and you saw the real output.

## Skills the agents use
- `spec-driven-development`: how requirements become specs and stories.
- `org-engineering-standards`: placeholder until your org standards are filled in.
- `retail-order-management`: order lifecycle, rules and events for online and store channels.
- `spring-boot-backend`: Java 25, Spring Boot, Gradle, PostgreSQL, Kafka modular monolith.
- `react-frontend`: React and TypeScript conventions.
