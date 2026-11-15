# Copilot Instructions

## Commands

Use pnpm. There is no lint script configured.

```bash
pnpm dev                         # Next.js development server (Turbopack)
pnpm build                       # production build and Next.js type checking
pnpm test                        # all Vitest tests except tests/e2e
pnpm test -- tests/session.test.mjs  # one Vitest file
pnpm test -- -t "test name"      # one Vitest test by name
```

Database migrations are managed by Drizzle. Update `lib/db/schema.ts`, then generate and apply a migration:

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

`pnpm test` runs mock-based unit tests by default. When `TEST_DATABASE_URL` is set to a dedicated database where the user can create schemas, it also runs the PostgreSQL integration tests. Browser tests require Chromium once (`pnpm exec playwright install chromium`) and a dedicated database:

```bash
TEST_DATABASE_URL='postgres://user:password@localhost:5432/test_database' pnpm test:e2e
TEST_DATABASE_URL='postgres://user:password@localhost:5432/test_database' pnpm test:e2e --grep "sign up"
```

The E2E runner creates a unique schema, applies the baseline migration, starts an isolated server on port 3199 by default, then cleans up. Set `E2E_PORT` to change the port; never point `TEST_DATABASE_URL` at a production database.

## Architecture

- This is a Next.js App Router application. Route groups separate public login pages (`app/(login)`) and the dashboard/marketing surface (`app/(dashboard)`). `proxy.ts` refreshes the signed `session` cookie on GET requests and redirects unauthenticated `/dashboard` requests.
- `lib/auth/session.ts` owns password hashing and one-day JWT session cookies. Database reads derive the current user from that cookie in `lib/db/queries.ts`; server actions requiring authentication must use `validatedActionWithUser` or `withTeam` from `lib/auth/middleware.ts`.
- `lib/db/schema.ts` is the canonical Drizzle schema for both the core vehicle/quote/order domain and the SaaS user/team/billing domain. `lib/db/queries.ts` contains session-aware queries; use it rather than reimplementing session lookup in routes or actions.
- Account and team mutations live in `app/(login)/actions.ts`, where validation, authorization, activity logging, and related writes are coordinated. Changes that combine entity updates with activity logs or membership/invitation state should remain transactional.
- Stripe server actions are in `lib/payments`, checkout completion is handled by `app/api/stripe/checkout/route.ts`, and subscription changes are verified and processed in `app/api/stripe/webhook/route.ts`. Team subscription fields are the local billing state.
- The root layout supplies SWR fallbacks for `/api/user` and `/api/team`, theme support, internationalization, and font-scale state. Client code should use those API keys consistently when reading or invalidating current-user/team data.

## Repository Conventions

- Define form schemas with Zod and wrap server actions with `validatedAction` or `validatedActionWithUser`. These wrappers translate validation errors through the `Validation` message namespace; actions return `{ error }` or `{ success }` states for UI forms.
- Localization is cookie-selected rather than URL-prefixed. Supported locales and the default live in `src/i18n/routing.ts`; every interface message key must stay aligned across `messages/en.json`, `messages/pt.json`, and `messages/es.json`.
- Font scale is also a validated cookie preference (`src/font-scale`). Supported values are `normal`, `large`, and `extra-large`, and the root layout exposes the selected value as `data-font-scale`.
- Preserve team scoping at the query level for membership and invitation operations. Owner-only operations lock the membership/team rows inside a transaction before mutating, and activity changes use the `ActivityType` enum.
- Unit tests are ESM `.mjs` files under `tests/`, use Vitest with the `@/` alias, and mock database/framework boundaries. Browser tests are ESM Playwright specs under `tests/e2e/`; use their helpers and force the `locale` cookie to `en` when asserting visible text.
- The `@/*` TypeScript alias maps to the repository root. The Next.js config enables the `next-intl` plugin and uses environment-provided build output and tsconfig paths only for the isolated Playwright server.
