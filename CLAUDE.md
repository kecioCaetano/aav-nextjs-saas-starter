# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Product decisions, feature status, and known gaps are maintained in `AGENTS.md` (imported below). Keep it accurate when behavior changes. `todo.md` and `schema.md` are user-maintained planning notes; don't rewrite them unless asked.

@AGENTS.md

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

## Commands

Use pnpm. `pnpm lint` runs ESLint (Next + react-hooks rules; pre-existing issues are warnings; file size, function length, nesting depth, `console`, data access outside the repositories, raw JSON in API routes and the TypeScript style rules (`any`, `React.FC`, parameter mutation, missing return types on `.ts` exports, inline component props types, cast `formData` values) are errors, see `eslint.config.mjs`); `pnpm build` is the type check.

```bash
pnpm dev                                   # Next.js dev server (Turbopack)
pnpm build                                 # production build + type checking
pnpm test                                  # Vitest (everything except tests/e2e)
pnpm test -- tests/session.test.mjs        # one test file
pnpm test -- -t "test name"                # one test by name
pnpm test:performance                      # page sizes and layout shift in a production build
pnpm db:generate && pnpm db:migrate        # after editing lib/db/schema/
pnpm db:seed                               # seeds test@test.com / admin123; refuses non-local databases
```

- PostgreSQL integration tests (e.g. `tests/account-db.test.mjs`, `tests/account-migration.test.mjs`) run only when `TEST_DATABASE_URL` points at a dedicated database whose user can create/drop schemas. They migrate a uniquely named schema and drop it afterwards.
- Browser tests: install Chromium once (`pnpm exec playwright install chromium`), start Mailpit with `mailpit --listen 127.0.0.1:31180 --smtp 127.0.0.1:31125`, then `TEST_DATABASE_URL=... pnpm test:e2e [--grep "sign up"]`. `tests/e2e/run.mjs` creates a schema, applies all migrations, and starts an isolated Next server on port 3199 (`E2E_PORT` to change). Don't run `playwright` directly; the config requires the runner's `E2E_DATABASE_URL`.
- `TEST_DATABASE_URL=... pnpm test:performance` uses the same runner with `playwright.performance.config.mjs`, which builds and starts the app for production. It needs no Mailpit. Don't run it at the same time as `pnpm test:e2e`: both write to `test-results`.
- Never point test commands at production data.

## Architecture

- **Routes:** `app/(login)` holds public auth pages (sign-in, sign-up, complete-sign-up) and `app/(login)/actions.ts`, where all account/team Server Actions live (validation, authorization, activity logging, transactional writes). `app/(dashboard)` holds marketing, pricing, and `/dashboard/*` pages. `app/api/user` and `app/api/team` back SWR and answer with the `ApiResponse` envelope (`lib/api/response.ts`, unwrapped by `apiFetcher` in `lib/api/fetcher.ts`); a response carries `data` or `error`, never both, and gains `meta` only with the first paginated endpoint; the root layout supplies SWR fallbacks for those keys, so client code reads them with `useUser` / `useTeam` (`hooks/`) and invalidates using them.
- **Sessions:** `proxy.ts` (the Next.js middleware) redirects unauthenticated `/dashboard` requests and re-signs the `session` cookie on GET. `lib/auth/session.ts` signs/verifies JWTs; The token carries the account's `session_version` (raised by a password change, which ends every session) and its sign-in time (30-day limit). Only `getUser` checks the version, so `app/(dashboard)/dashboard/layout.tsx` calls it and redirects. `lib/db/queries.ts` (`getUser`, `getTeamForUser`) resolves the current person-role and team from the cookie. Use these rather than re-implementing session lookup.
- **Effect:** `lib/effect` holds typed errors (`errors.ts`), services (`services.ts`: `Email`, `Repositories`, `SessionStore`, `StripeClient`), live layers (`layers.ts` for email, `auth-layers.ts` for DB/session; Stripe's layer lives in `lib/payments/stripe.ts`), and `runOrThrow` (`run.ts`). Business logic is written as Effects (`getUserEffect`, `sendEmailEffect`, `handleSubscriptionChangeEffect`) and the existing Promise functions (`getUser`, `sendEmail`, ...) are thin wrappers that provide layers and call `runOrThrow`, so callers and error messages are unchanged. `runOrThrow` unwraps `DbError`/`StripeError` to the original driver/SDK error. Call `redirect()` outside Effects. Test Effects by providing `Layer.succeed(Service, ...)` stubs (see `tests/effect-*.test.mjs`). Server Actions in `app/(login)/actions.ts` run their bodies as Effects (`auth-effects.ts`, `account-effects.ts`, `team-effects.ts`) through the `run` helper in `action-support.ts` (provides `RepositoriesLive`); inline callbacks passed to the wrappers must stay `async` (Next rejects non-async Server Actions); multi-statement writes use `Repositories.transaction`, and `setSession`/`redirect`/`cookies()` stay outside the Effect. `lib/auth/middleware.ts` builds its wrappers from `parseFormEffect`, `requireUserEffect` and `requireTeamEffect` (failing with `ValidationError`, `UnauthenticatedError`, `TeamNotFoundError`); tests that import it mock `getUserEffect`/`getTeamForUserEffect` from `@/lib/db/queries`.
- **Endpoints:** every Server Action and route must be listed in `tests/security-style.test.mjs` with its access level, whether it takes input (`validated` or `none`) and its rate limit; the test fails on an unlisted one, and on a non-GET route without a signature check, because routes skip Next's Origin check.
- **Settings:** read required ones with `requireEnv` and others with `optionalEnv` (`lib/env.ts`); ESLint rejects `process.env` elsewhere, including through `globalThis` or an import of `node:process` (only `next.config.ts`, `playwright.config.mjs` and `instrumentation.ts` are exempt), along with `sql.raw`, `.unsafe`, unescaped HTML and `eval`. `instrumentation.ts` checks them all when a production server starts (`lib/required-env.ts`), so add new required settings to that schema and to `.env.example`; a failed check makes every request answer 500 and logs the names, never the values.
- **Browser exposure** (`.claude/rules/react/security.md`): ESLint rejects `localStorage` and `sessionStorage`, and `target="_blank"` without `rel="noreferrer"`. Tests reject `NEXT_PUBLIC_` names, an `env` block or browser source maps in `next.config.ts`, and dependency version ranges (`pnpm add` writes exact versions).
- **Hardcoded secrets:** `tests/secrets.test.mjs` scans every file git would accept for provider keys, private keys, database passwords and, in app code, texts assigned to names like `apiKey` or `password`. List a harmless literal in its `HARMLESS` table with the reason; never add a real secret.
- **Logging:** ESLint rejects `console` outside `lib/log.ts`. Log caught errors with `logError`, which leaves out messages because they can hold emails, tokens or query parameters. `lib/effect/auth-layers.ts` unwraps `DrizzleQueryError` for the same reason.
- **Data access:** all queries live in `lib/db/repositories` (one file per aggregate). Business logic calls them through the `Repositories` service (`use`, `transaction`); ESLint rejects `drizzle-orm`, the database client, repository values and schema tables outside `lib/db` and `lib/effect`. A lookup that finds nothing returns `null` (ESLint rejects `undefined` in repository interfaces). Each aggregate has its own interface; there is deliberately no generic `Repository<T>`, and `lib/db/seed.ts` inserts directly.
- **Security headers:** `lib/security-headers.ts`, applied to every response by `next.config.ts`. `proxy.ts` gives each page view a script nonce, which Next adds to its own scripts; an inline script of ours needs it from the `x-nonce` request header, as in `app/layout.tsx`, and pages must stay rendered per request. The Content Security Policy allows only this site, so a new external script, image, font, API or form target must be added there; `tests/e2e/security-headers.spec.mjs` fails on anything a page has blocked (CI runs it, and also fails if the build prerenders a page). `tests/security-headers.test.mjs` pins the exact headers. ESLint rejects `<script>`, `<iframe>`, `<link>` and similar elements, `next/script` and HTML-parsing APIs (`.claude/rules/web/security.md`).
- **Form limits:** every visible input needs `maxLength` (ESLint), using the same constant as its Zod schema (`lib/auth/constants.ts`, `lib/auth/password-policy.ts`).
- **Rate limits:** policies are in `RATE_LIMITS` (`lib/auth/rate-limit.ts`), counted in the `rate_limits` table. The wrappers and `apiRoute` take a policy as their first argument; other endpoints call `enforceRateLimit` or `isRateLimited`. The client address is read only on Vercel (`VERCEL=1`), because elsewhere the header can be forged; per-address rules are skipped otherwise. Never limit valid Stripe events.
- **Server Action wrappers** (`lib/auth/middleware.ts`): `validatedAction`, `validatedActionWithUser`, and `withTeam`. Zod errors are translated through the `Validation` message namespace; actions return `{ error }` / `{ success }` state for forms.
- **Passwords:** policy in `lib/auth/password-policy.ts` (server-authoritative), hashing in `lib/auth/password.ts` (Argon2id, legacy bcrypt verify), on-device zxcvbn estimate in `lib/auth/password-strength.ts`, whose dictionaries are over 800 kB, so `usePasswordStrength` downloads it with `import()` after the first character (ESLint rejects static imports).
- **Email addresses:** validated with `emailSchema` (lowercased) and looked up with `sameEmail` (`lib/db/repositories/same-email.ts`), never `eq`, because older rows may contain capitals.
- **Email:** `lib/email/send.ts` uses Resend, or Mailpit SMTP when `EMAIL_TRANSPORT=mailpit` (rejected in production).
- **Billing:** only Leaders manage billing; the check is inside `createCheckoutSession` and `createCustomerPortalSession`, because sign-in and signup also start checkouts. Checkout accepts only the prices from `getOfferedPlans` and always sets the trial in `lib/payments/trial.ts`, which the pricing page shows. Stripe server actions in `lib/payments`, checkout completion in `app/api/stripe/checkout/route.ts`, webhooks in `app/api/stripe/webhook/route.ts`; team subscription columns are the local billing state.
- **i18n/preferences:** `src/i18n` (cookie-based locale; supported locales and default in `src/i18n/routing.ts`) and `src/font-scale` (validated cookie, exposed as `data-font-scale` on the root layout). Every message key must exist in all of `messages/en.json`, `pt.json`, `es.json` — `tests/localization.test.mjs` checks this.
- **Frontend:** components live in feature folders under `components/` (`ui/` holds primitives). Stylesheets live in `styles/` (`global.css` entry, `tokens.css`, `typography.css`); use the tokens for `brand` (actions only), `plate` (dark steel surfaces), roles (`text-heading`, `text-body-copy`, `border-hairline`, ...) and status; `tests/web-style.test.mjs` rejects Tailwind palette classes in `app/` and `components/`. Keep colors in `tokens.css` as hex, because `tests/design-tokens.test.mjs` checks the contrast of each pair in both themes.
- **Visual direction** (`.claude/rules/web/design-quality.md`): Swiss/industrial. Headings use the condensed face through `title-hero`, `title-page` and `title-section` (`styles/typography.css`), small labels use `eyebrow`, and anything focusable outside `components/ui/` takes `focus-ring`. Don't restyle a primitive per page: use the `Button` variants and the `Card` tones (`default`, `plate`, `danger`). Account pages share `app/(login)/AuthFrame.tsx`. `tests/e2e/accessibility.spec.mjs` runs axe (WCAG AA) on every page except pricing (which needs Stripe) in both themes, also in CI; add new pages to its lists. axe skips text over the `plate-hatch` texture, which the token contrast test covers.
- **React style** (`.claude/rules/react/coding-style.md`): component files are PascalCase and use a named export of the same name, except `components/ui/` and Next.js route files; ESLint and `tests/react-style.test.mjs` check it.
- **Hooks** (`.claude/rules/typescript/patterns.md`): stateful logic with two or more callers lives in `hooks/` (`useUser`, `useTeam`, `useRevalidatingAction`, `usePreferenceSave`, `usePasswordConfirmation`); single-use hooks stay next to their component. ESLint rejects reading `/api/user` or `/api/team` with `useSWR` directly, and importing `useUser` / `useTeam` in `components/**`.
- **Hook rules** (`.claude/rules/react/hooks.md`): read browser stores (URL hash, media queries, page visibility) and other emitters with `useSyncExternalStore`, not state plus an effect; react to an action's result inside the action passed to `useActionState`, not in an effect. ESLint and `tests/react-hooks.test.mjs` check what they can, and disabling a `react-hooks` rule needs a reason.
- **Component patterns** (`.claude/rules/web/patterns.md`, `.claude/rules/react/patterns.md`): containers (in `app/`) load data and pass it, with any Server Action, to presentational components; the two preference switchers are the exception and save by themselves. ESLint rejects `swr`, Server Actions and `@/lib/db/queries` values in `components/**`, and raw `fetch` in `components/**`, `src/**` and `app/**/*.tsx`. Widgets with shared state use context (`components/dashboard`). After a mutating action, `mutate` the affected SWR key (`useRevalidatingAction`) instead of copying server data into action state; at sign-out, write `null` to `/api/team` so the server fallback is not reused. Await independent loads together (`Promise.all`, `Effect.all` with `concurrency: 'unbounded'`).
- **Performance** (`.claude/rules/web/performance.md`): `tests/performance` fails when a page downloads too much JS or CSS (gzipped) or shifts (CLS 0.1 or more), and prints LCP, FCP, TBT and an approximate INP; add new pages to its route list. Hero images take `preload loading="eager" fetchPriority="high"`. `<Suspense>` fallbacks keep the size of what replaces them. Fonts are set only in `app/layout.tsx`, never with `font-family` in `styles/`. `tests/web-performance.test.mjs` checks these and the size of files in `public/`. `next.config.ts` precompiles messages, so `t.raw` is not available.
- **Error screens:** `app/error.tsx` covers every page, `app/(dashboard)/dashboard/error.tsx` keeps the sidebar, and `SectionErrorBoundary` (`components/errors`) isolates one card. Every `<Suspense>` needs an `error.tsx` above it.
- **Server-only modules:** `lib/auth/session.ts`, `lib/auth/rate-limit.ts`, `lib/payments/stripe.ts`, `lib/effect/layers.ts`, `lib/effect/auth-layers.ts` and `lib/email/send.ts` import `server-only`, which throws outside Next. Vitest aliases it to an empty file; scripts run with `tsx` (`lib/db/seed.ts`) must not import them.
- **`@/*`** maps to the repository root.

## Database and migrations

- `lib/db/schema/` is canonical, split by domain: `identity.ts` (people/roles/systems/menus/addresses), `vehicles.ts`, `quotes-orders.ts`, `saas.ts` (teams/invitations/activity, relations, `ActivityType`); import everything from `@/lib/db/schema`. Many tables use `tb_*` names and there are SQL views (`vw_*`) created in hand-written migrations.
- Migrations in `lib/db/migrations` are applied in `meta/_journal.json` order. Hand-written SQL migrations must be registered in the journal, separate statements with `--> statement-breakpoint`, and qualify objects as `"public".` — the test harness (`tests/migrate-schema.mjs`) rewrites `"public".` to the isolated test schema. Keep migrations additive.
- Preserve team scoping at the query level for membership/invitation operations; Leader-only operations lock team/membership rows inside a transaction before mutating, and activity entries use the `ActivityType` values (an `as const` object; TypeScript enums are rejected by `erasableSyntaxOnly`).

## Tests

- Unit tests are ESM `.mjs` files in `tests/` using Vitest with the `@/` alias; they mock database and framework boundaries.
- Component tests are `tests/*.test.tsx` (type-checked by `pnpm build`) using React Testing Library; start them with `// @vitest-environment jsdom`, import `@testing-library/jest-dom/vitest` and call `cleanup` after each test. Async Server Components are covered by E2E, not Vitest.
- E2E specs are `tests/e2e/*.spec.mjs`; use `tests/e2e/helpers.mjs` and force the `locale` cookie to `en` when asserting visible text.
