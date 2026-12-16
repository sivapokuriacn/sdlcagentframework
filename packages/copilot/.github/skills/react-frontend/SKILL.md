---
name: react-frontend
description: Conventions for the React and TypeScript frontend - stack, layout, state, security, accessibility and testing. Use when designing, implementing, testing or reviewing frontend code. Pair it with the ui-design skill for how screens should look.
---

# React frontend conventions

## Stack

| Concern | Choice |
|---|---|
| Language | TypeScript, `strict` on |
| Build | Vite, npm scripts |
| Routing | React Router |
| Server state | TanStack Query |
| Forms | React Hook Form with Zod schemas |
| Auth | OIDC authorization code flow with PKCE against the external identity provider |
| Tests | Vitest, React Testing Library, Playwright (end to end) |
| UI components and theme | The library named in `docs/reference/ui-guide.md` (see the `ui-design` skill) |
| Lint | ESLint and Prettier, run in CI |

Confirm current major versions in the official docs before bumping. Do not add libraries beyond this list without asking. The one exception is the UI component library chosen in `docs/reference/ui-guide.md`: install that one (and only that one) and record its version in `docs/build/<slug>.md`.

## Layout

```
src/
  app/            router, providers, auth setup
  features/<name>/   one folder per feature: components, hooks, api, tests
  shared/         ui components, api client, utilities
  api/generated/  typed client generated from the backend OpenAPI spec (do not hand-edit)
```

- Features do not import from each other's internals. Share through `shared/`.
- The API client is generated from the backend's OpenAPI file, so the types match the backend.

## Screens

Which screens exist comes from the stories and the screen design (`docs/design/ui-<slug>.md`). How they look comes from `docs/reference/ui-guide.md` and the `ui-design` skill. Do not build screens that no story asks for. Business-domain screens, if your domain skill lists some, are examples to read, not a scope to build.

## Rules

- **Every data screen has loading, empty, error and success states.** Error states show a message the user can act on, and a retry.
- **The backend owns business rules.** The UI may pre-validate for convenience but never decides stock, price, tax, or whether a status change is allowed. Show what the API returns.
- Show money and quantities exactly as the API returns them. Format with `Intl`. Do not do arithmetic on prices in the browser except for display of server-provided totals.
- Disable a submit button while the request runs. For actions that must not happen twice (orders, payments), send an idempotency key, one per attempt, so a double click cannot repeat it.
- Status labels come from a single mapping of backend statuses to text. An unknown status shows a safe fallback instead of crashing.
- Use TanStack Query for all server data. Invalidate the affected queries after a mutation. Do not copy server data into component state.
- Role-based UI: hide actions the user cannot do, but remember the backend enforces access. Never rely on hiding as security.

## Security

- Use the authorization code flow with PKCE. Keep tokens in memory, not `localStorage`. Refresh through the identity provider's silent or refresh flow.
- Attach the access token only to requests to the backend origin.
- Never render untrusted content with `dangerouslySetInnerHTML`.
- No secrets in the bundle. Only public configuration, such as the issuer URL and client id, goes in environment variables.
- Handle 401 by re-authenticating and 403 with a clear "not allowed" message.

## Accessibility and quality

- Semantic HTML first. All inputs have labels. Everything works by keyboard. Focus moves sensibly after route changes and errors.
- Meet WCAG 2.2 AA contrast. Do not use colour alone to show status.
- Responsive from phone to desktop. Store screens must work well on a tablet.
- Avoid unneeded re-renders and large bundles. Split routes with lazy loading.

## Testing

- Component tests with React Testing Library, querying by role and label, not by class or test id when avoidable.
- Mock the network at the boundary (for example with MSW), never mock the components under test.
- One test per acceptance criterion, named with the AC id.
- Playwright end-to-end flows: one per main user journey in the stories, plus the main failure path of each.
- Include tests for loading, error and unauthorized states.
- Tests must be deterministic. No fixed waits. A flaky test is a failure.

## Anti-patterns (reject in review)

- Business rules or price math in components.
- Unstyled controls or a second component library (see the `ui-design` skill).
- Tokens in `localStorage` or in URLs.
- Missing error or empty states.
- `any` types or `@ts-ignore` without a comment explaining why.
- Fetching in `useEffect` when TanStack Query should be used.
- Hand-edited generated API client.
- Unlabelled form fields.

## Checklist before handoff

- `npm run lint`, `npm run typecheck`, `npm test` and the Playwright flows pass.
- Every screen has all four states, sits in the app shell and uses the theme (see the `ui-design` skill), with screenshots saved.
- Generated API client matches the current OpenAPI file.
- Keyboard and screen-reader check done for new forms.
