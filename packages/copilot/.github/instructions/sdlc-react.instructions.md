---
description: "React and TypeScript frontend rules, loaded only when frontend files are in play."
applyTo: "**/*.tsx,**/*.ts,**/src/**/*.css"
---
<!-- Compiled by tools/compile.mjs from rules/react. DO NOT EDIT. -->

# React frontend rules

Short form of the `react-frontend` skill. Read the skill for the reasons and the layout.

- Every data screen has loading, empty, error and success states.
- The backend owns business rules. No price, tax, stock or status logic in components.
- Use TanStack Query for server data. Do not fetch in `useEffect` or copy server data into state.
- Keep tokens in memory, never in `localStorage` or URLs. Send them only to the backend origin.
- Never use `dangerouslySetInnerHTML` on untrusted content.
- Do not hand-edit `src/api/generated/`. Regenerate it from the OpenAPI file.
- No `any` and no `@ts-ignore` without a comment saying why.
- Labels on every input, semantic HTML, keyboard support, and never colour alone for status.
- Disable submit while submitting and send one `Idempotency-Key` per checkout attempt.
- One test per acceptance criterion, named with its id. Query by role and label. No fixed waits.
- Screens follow `docs/reference/ui-guide.md` and the `ui-design` skill: one component library, theme tokens instead of literal colours or sizes, every route in the app shell, no unstyled controls.
- Save a screenshot of each new screen and state and list the paths in the build notes.
