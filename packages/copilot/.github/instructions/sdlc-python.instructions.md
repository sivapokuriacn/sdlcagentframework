---
description: "Python backend rules, loaded only when Python files are in play."
applyTo: "**/*.py,**/pyproject.toml,**/migrations/**"
---
<!-- Compiled by tools/compile.mjs from rules/python. DO NOT EDIT. -->

# Python backend rules

Short form of the `python-backend` skill. Read the skill for the reasons and the layout.

- Modules talk through their `api` file or Kafka events. Never import another module's `internal` or read its tables.
- Routers are thin and return response models, never ORM objects. Validate with Pydantic. Errors are RFC 9457 problem details.
- The transaction boundary is the service function. No remote call inside a transaction.
- Money is `Decimal` with a currency, stored as `numeric`. Time is timezone-aware UTC, stored as `timestamptz`.
- No blocking calls inside `async def`. No mutable default arguments.
- Migrations are forward-only. Never edit one that has shipped.
- Write the event to the outbox in the same transaction as the state change. Never send to Kafka inside the business transaction.
- Consumers are idempotent. Retry with backoff, then a dead-letter topic.
- Bound parameters only in SQL. Never `eval`, `exec`, `pickle` or `yaml.load` on outside data.
- No secrets in the repo and no tokens or card data in logs. Enforce access in the service layer and check object ownership.
- No `# type: ignore` or `# noqa` without a reason. One test per acceptance criterion, named with its id. No sleeps.
