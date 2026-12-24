# Plan: comply with `.claude/rules/common/patterns.md`

Intended final location: `.claude/docs/plans/patterns_agent.md`.

## Context
`patterns.md` asks for three things. The goal is to apply them to the existing code without changing behavior.

| Rule | State today | Action |
|---|---|---|
| Skeleton Projects | Process rule for new functionality | No code change. A refactor adds no functionality. |
| Repository Pattern | Drizzle queries are spread over actions, queries, a route and billing | Refactor |
| API Response Format | `/api/user` and `/api/team` return raw values; the webhook returns ad hoc shapes | Refactor |

## Step 0: choose the base branch
This exploration ran on `ref/proj-patterns` (from `main`). `ref/coding-style` is 16 commits ahead of `main` and is not merged: it splits `app/(login)/actions.ts` into `auth-effects.ts`, `account-effects.ts` and `team-effects.ts`, and `lib/db/schema.ts` into `lib/db/schema/`. **Merge `ref/coding-style` into `main`, then rebase `ref/proj-patterns` before any code change.** Otherwise the two refactors conflict heavily. File names below use the post-merge layout.

## Where data access lives now
- `lib/db/queries.ts`: session user, team, activity log, subscription updates.
- Login actions (`*-effects.ts` after merge): sign-in join, signup verification, account creation, account updates, membership, invitations, activity inserts.
- `app/api/stripe/checkout/route.ts`: direct `db` select and update on team tables.
- `lib/payments/stripe.ts`: goes through query Effects already.
- `lib/db/seed.ts`, `setup.ts`: scripts, exempt.

## Phase 1: repositories
1. New `lib/db/repositories/`, one file per aggregate: `account.ts` (people, person-roles, roles), `team.ts` (teams, members, subscription), `invitation.ts`, `signup-verification.ts`, `activity.ts`.
2. Each file exports a TypeScript interface and `make…Repository(executor)`, where `executor` is `db` or a `DbTransaction`.
3. One Effect service, `Repositories`, in `lib/effect/services.ts`, with the live layer beside `DbLive` in `auth-layers.ts`:
   - `use(f: (repos) => Promise<A>)`
   - `transaction(f: (repos) => Promise<A>)`

   This keeps multi-repository writes atomic and lets tests stub with `Layer.succeed`. Reuse `DbError` and `runOrThrow` so error messages do not change.
4. Define only operations that have a caller, with names that follow the rule where they fit (`findById`, `create`, `update`, `delete`). Do not add unused `findAll`/CRUD methods (conflicts with YAGNI in `coding-style.md`).
5. Domain operations stay named for what they guarantee: `lockMembership` (`FOR UPDATE`), `hasLeaderRole` (`FOR SHARE`), `consumeToken`, `upsertIfCooledDown`, `softDelete`.

Migrate one aggregate per commit, in this order: activity, team (including the checkout route), signup verification, invitation, account. Then move `queries.ts` onto the repositories, keeping its exported signatures.

**Must be preserved:** team scoping in every membership/invitation query, lock order (membership, Leader row, team), single-use token deletion inside the signup transaction, `deletedAt` filters.

Vehicle, quote and order tables have no application code, so they get no repositories.

## Phase 2: API envelope
1. New `lib/api/response.ts`:
   ```ts
   type ApiResponse<T> =
     | { success: true; data: T; error: null }
     | { success: false; data: null; error: string };
   ```
   No `meta` field: no endpoint is paginated.
2. `app/api/user/route.ts` and `app/api/team/route.ts` return the envelope. A signed-out request stays 200 with `data: null`. Unexpected failures return 500 with a generic message.
3. One shared client fetcher that unwraps `data` and throws on `success: false`. It replaces the three copies in `app/(dashboard)/layout.tsx`, `dashboard/general/page.tsx` and `dashboard/team/page.tsx`.
4. SWR fallbacks in `app/layout.tsx` stay unwrapped (`getPublicUser()`, `getTeamForUser()`), so the cache shape and components are unchanged. Check `mutate('/api/user')` in `dashboard/layout.tsx`.
5. `app/api/stripe/webhook/route.ts`: use the envelope, keep the status codes (Stripe reads only the status).
6. Unchanged: the checkout route (redirects only) and Server Actions' `ActionState` (form state, not an API).

Ship phases 1 and 2 as separate PRs.

## Tests and verification
- Before refactoring, record a baseline of `pnpm lint`, `pnpm test`, `pnpm build`.
- Add tests first for the gaps being touched: checkout route update, both API envelopes, the client fetcher.
- Add PostgreSQL integration tests for locking and team-scoped repository methods (`TEST_DATABASE_URL`, dedicated database).
- Update tests that mock `db` (notably `tests/account-actions.test.mjs`, `tests/checkout-identity.test.mjs`) to stub `Repositories`.
- After each aggregate: `pnpm test && pnpm build && pnpm lint`.
- End of each phase: `pnpm test:e2e` with Mailpit.
- Update `AGENTS.md` and the Architecture section of `CLAUDE.md`.

## Risks
- Sign-up, invitations, Leader checks and billing are security-sensitive: run a security review on each PR.
- Line-level details of the post-merge `*-effects.ts` files were not inspected; the query inventory comes from `main`'s `actions.ts`. Re-check it after Step 0.
