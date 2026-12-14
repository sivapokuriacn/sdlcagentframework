---
description: "Spring Boot backend rules, loaded only when Java, Gradle or migration files are in play."
applyTo: "**/src/main/java/**,**/src/test/java/**,**/src/main/resources/db/migration/**,**/*.gradle.kts"
---
<!-- Compiled by tools/compile.mjs from rules/spring-boot. DO NOT EDIT. -->

# Spring Boot backend rules

Short form of the `spring-boot-backend` skill. Read the skill for the reasons and the layout.

- Modules talk through `api` types or Kafka events. Never import another module's `internal` package or read its tables.
- Controllers are thin and return DTOs, never entities. Validate with `@Valid`. Errors are RFC 9457 `ProblemDetail`.
- The transaction boundary is the service method. No remote call inside a transaction.
- Money is `BigDecimal` with a currency, stored as `numeric`. Time is `Instant`, stored as `timestamptz`.
- Migrations are forward-only. Never edit one that has shipped.
- Write the event to the outbox in the same transaction as the state change. Never send to Kafka inside the business transaction.
- Consumers are idempotent. Retry with backoff, then a dead-letter topic.
- Constructor injection only. Enforce access with `@PreAuthorize` at the service layer and check object ownership.
- No secrets in the repo and no tokens or card data in logs.
- One test per acceptance criterion, named with its id. No sleeps. `./gradlew build` must pass.
