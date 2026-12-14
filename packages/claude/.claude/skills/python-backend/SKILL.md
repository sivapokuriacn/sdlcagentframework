---
name: python-backend
description: Conventions for a Python backend (FastAPI, SQLAlchemy, Alembic, PostgreSQL, Kafka, pytest) built as a modular monolith. Use when designing, implementing, testing, reviewing or security-checking Python backend code.
---

# Python backend conventions

## Stack

| Concern | Choice |
|---|---|
| Language | Python, a current supported release, pinned in `pyproject.toml` and in CI |
| Web | FastAPI with Pydantic v2 models |
| Persistence | SQLAlchemy 2.x (typed, `Session` per request) and Alembic migrations |
| Database | PostgreSQL |
| Messaging | Apache Kafka through one client library (for example `confluent-kafka`), wrapped in one module |
| Auth | OAuth2 resource server: validate JWTs from an external OIDC identity provider |
| Packaging | `pyproject.toml` with a lock file (uv or pip-tools). Dev tools in a `dev` extra |
| Quality | ruff (lint and format), mypy (strict on new code), import-linter for module boundaries |
| Tests | pytest, pytest-asyncio when async, Testcontainers (PostgreSQL, Kafka) |

Before bumping or relying on a version, check the official release notes. Do not add libraries beyond this list without asking.

## Layout

```
src/<package>/
  <module>/                  one package per module (orders, inventory, ...)
    api.py                   public: facade functions, DTOs, events. The only file other modules may import
    internal/                everything else: routers, services, models, repositories
  shared/                    ids, money, errors, security, settings (kept small)
migrations/                  Alembic versions, one chain
tests/                       mirrors src/, plus tests/integration
```

- Modules talk through their `api` file or Kafka events. Never import another module's `internal`.
- Add an import-linter contract so a boundary break fails the build.
- Each module's tables use a prefix or schema of the module name. No cross-module foreign keys or joins.

## API

- REST, JSON, versioned in the path (`/api/v1/...`). The OpenAPI file is generated from code and checked in CI.
- Routers are thin: validate, call one service function, map to a response model.
- Request and response models are separate from ORM models. Never return an ORM object.
- Validate every request with Pydantic and check business rules in the service.
- Errors use RFC 9457 problem details. Use 400 validation, 401/403 auth, 404 missing, 409 state conflict or version conflict, 422 business-rule rejection.
- Collections are paginated with a maximum page size.
- `POST` that creates an order or payment requires an `Idempotency-Key` header. Store the key with the result and return the original result on a repeat.

## Persistence

- The transaction boundary is the service function. Keep transactions short and never call a remote service inside one.
- Use a version column for optimistic locking on orders and inventory rows. Retry or return 409 on conflict.
- State changes go through one function that checks the state machine, writes the audit row and writes the outbox row in the same transaction.
- Money is `Decimal` with an explicit currency, stored as `numeric`. Never `float`.
- Time is timezone-aware UTC, stored as `timestamptz`. Never naive datetimes.
- Watch for N+1 queries. Use `selectinload` or `joinedload` on list endpoints.
- Migrations are forward-only and reviewed. Never edit a migration that has shipped.

## Async and blocking code

- Pick one model per service, sync or async, and keep to it. In async code never call blocking I/O (a sync database driver, `requests`, `time.sleep`) on the event loop.
- Background work needs its own session and its own transaction. Never reuse a request's session.

## Kafka and events

- **Transactional outbox**: write the event to an `outbox` table in the same transaction as the state change. A relay publishes it. Never publish to Kafka inside the business transaction.
- Topics: `<domain>.<aggregate>.<event>.v<n>`. Key by `order_id`.
- Envelope fields are defined in the `retail-order-management` skill.
- Consumers are idempotent: record processed `event_id` values. Handle duplicates and out-of-order delivery.
- Retry with backoff, then a dead-letter topic. Alert on dead-letter volume.
- Schemas are versioned and changes are backward compatible. Test with a contract or serialization test.

## Security

- The app is a resource server. It validates the JWT signature, issuer, audience and expiry against the identity provider's JWKS. It never issues tokens or stores passwords.
- Map IdP claims to permissions in one place. Enforce access in the service layer through a dependency, not only on routes.
- Object-level checks: a customer reads only their own orders. A store associate is limited to the `store_id` in their token.
- No secrets in the repo. Read them from environment or a secret manager through one settings class. Configure by environment.
- Never log tokens, card data or full personal data. Use structured logs with a correlation id.
- Never use `eval`, `exec`, `pickle` or `yaml.load` on data from outside. Build SQL with bound parameters only.
- Enable CORS only for the known frontend origin. Pin and audit dependencies in CI.

## Testing

- Unit tests for domain rules and the state machine, including every illegal transition.
- Integration tests with Testcontainers for repositories, migrations, the outbox relay and Kafka consumers.
- API tests for status codes, validation and security (401, 403, wrong-owner 404 or 403).
- One test per acceptance criterion, named with the AC id.
- A concurrency test for the oversell rule and the double-submit rule.
- Tests must be deterministic. No sleeps. Freeze time and seed randomness. A flaky test is a failure.

## Operations

- Health endpoints (liveness and readiness), metrics and tracing, with the admin endpoints locked down.
- Metrics for orders placed, state transitions, outbox lag, consumer lag, dead-letter count.
- Graceful shutdown. Configuration through environment.
- Build: `ruff check`, `ruff format --check`, `mypy`, `lint-imports` and `pytest` all pass in CI.

## Anti-patterns (reject in review)

- ORM object returned from a router.
- Business logic in a router or repository.
- Mutable default arguments, or module-level state shared between requests.
- Blocking calls inside `async def`.
- Kafka send inside the database transaction without an outbox.
- A module reading another module's tables or importing its `internal`.
- Floating-point money, or naive datetimes.
- A bare `except:` or `except Exception:` that continues.
- `# type: ignore` or `# noqa` without a comment saying why.
- Disabling security or validation to make a test pass.

## Checklist before handoff

- `ruff check`, `ruff format --check`, `mypy`, `lint-imports` and `pytest` pass.
- New migration exists and applies on an empty database.
- Every endpoint has validation, authorization and an error-case test.
- Every state change writes an audit row and an outbox event.
- OpenAPI file regenerated.
