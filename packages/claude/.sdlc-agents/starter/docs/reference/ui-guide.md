# UI guide

Status: PLACEHOLDER. Owner: TBD.
Purpose: the visual and interaction decisions every screen must follow. The architect designs screens from it, the engineer builds from it, the reviewer and QA check against it. Agents never invent a TBD value: they ask you at intake, or use the safe default in the `ui-design` skill and record it here.

## How to fill this in
- Keep each answer short and concrete (a name, a hex value, a link). Say "none" where something does not apply.
- Link the source (design system site, Figma file) for every section. Where the source and this file disagree, the source wins.
- Update the "Last reviewed" date whenever the brand or design system changes.

## 1. Product feel
- Who uses it and where (staff on tablets, customers on phones, analysts at desks): TBD
- Density: compact (data heavy) or comfortable (consumer): TBD
- Tone of the text: TBD (for example plain and friendly, formal, terse)

## 2. Component library
- Library and major version: TBD (for example MUI, Ant Design, shadcn/ui with Tailwind, Carbon, Fluent UI, or our own design system)
- Where it comes from and any internal package registry: TBD
- Components we must never hand-build (table, date picker, dialog, navigation): TBD
- Icons: TBD

## 3. Brand and theme
| Token | Value |
|---|---|
| Primary colour | TBD |
| Secondary colour | TBD |
| Success, warning, error | TBD |
| Background and surface | TBD |
| Text colour and muted text | TBD |
| Font family and where to load it | TBD |
| Base font size and type scale | TBD |
| Corner radius | TBD |
| Spacing unit | TBD |
| Dark mode | TBD (required, optional, none) |
- Logo file and the minimum size and clear space: TBD
- Product name as shown in the header: TBD

## 4. App shell and navigation
- Layout: TBD (for example top bar plus left sidebar, top bar only)
- Navigation items by role: TBD
- Header contents (search, notifications, user menu): TBD
- Breadcrumbs or page titles: TBD

## 5. Standard patterns
- Tables (paging, sorting, filters, row actions): TBD
- Forms (validation timing, required marks, save and cancel placement): TBD
- Confirmations for destructive actions: TBD
- Notifications and toasts: TBD
- Empty states and first-run guidance: TBD

## 6. Design source and reference screens
- Design tool and file: TBD (for example a Figma link, or `none`)
- 2 to 3 existing screens or mockups the new screens should imitate: TBD (link or path)
- Screens that must not change: TBD

## 7. Accessibility and languages
- Target level: WCAG 2.2 AA unless stated: TBD
- Languages and locale rules (dates, currency, right-to-left): TBD

Last reviewed: never
