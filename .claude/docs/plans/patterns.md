# Refactor plan: comply with `.claude/rules/common/patterns.md`

**First step after approval:** copy this plan to `.claude/docs/plans/patterns.md` (the requested deliverable). No code changes are part of that step. `patterns_agent.md` stays as it is.

## Context
The goal is to bring existing code in line with `patterns.md` without changing behavior.

| Rule | State today | Action |
|---|---|---|
| Skeleton Projects | Process rule for new functionality | None. A refactor adds no functionality. |
| Repository Pattern | Drizzle queries are written inline in action Effects, `queries.ts` and the checkout route | Phase 1 |
| API Response Format | `/api/user` and `/api/team` return raw values; the webhook returns ad hoc shapes | Phase 2 |

## Phase 0: base branch
`ref/coding-style` is 16 commits ahead of `main` and rewrites the files this plan touches. Merge it into `main`, then rebase `ref/proj-patterns`. All paths below are the post-merge layout. Record a baseline of `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm test:e2e`.

## Phase 1: repositories

### Design
- New `lib/db/repositories/`: one file per aggregate, each exporting a TypeScript interface and `make…Repository(executor)`, where `executor` is `db` or `DbTransaction` (`lib/effect/services.ts`).
- One `Repositories` Effect service in `lib/effect/services.ts`, live layer in `lib/effect/auth-layers.ts`, with `use(repos => …)` and `transaction(repos => …)`, so writes across repositories stay atomic. Errors stay `DbError`, unwrapped by `runOrThrow` (`lib/effect/run.ts`).
- Only operations with a caller. Use `findById`/`create`/`update`/`delete` names where they fit; no unused CRUD methods.

### Operations, taken from the current queries
| Repository | Operations | Current source |
|---|---|---|
| `account` | `findSignInAccount`, `findById` (session user), `existsWithPassword`, `create` (person and account role), `addRole`, `findActiveRole`, `hasLeaderRole`, `update`, `softDelete` | `queries.ts`, `auth-effects.ts`, `account-effects.ts`, `team-effects.ts` |
| `team` | `findById`, `findForMember`, `findMembership`, `lockById`, `lockMembership`, `create`, `addMember`, `removeMember`, `hasMemberWithEmail`, `findByStripeCustomerId`, `updateSubscription` | `queries.ts`, the three effects files, checkout route |
| `invitation` | `findPending`, `create`, `accept` | `auth-effects.ts`, `team-effects.ts` |
| `signup-verification` | `deleteExpired`, `upsertIfCooledDown`, `findValid`, `consume`, `deleteByTokenHash` | `auth-effects.ts` |
| `activity` | `create`, `findRecentByPersonRole` | `action-support.ts`, `queries.ts` |

### Order (one commit each)
1. Service, layer and `activity`. `logActivity` (`app/(login)/action-support.ts`) calls it.
2. `team`, including `app/api/stripe/checkout/route.ts`, which also gets `updateSubscription` in place of its direct update.
3. `signup-verification`.
4. `invitation`.
5. `account`.

`lib/db/queries.ts` keeps its exported functions and Effects but reads through the repositories, so callers are untouched. `lib/db/seed.ts` and `setup.ts` are scripts and stay direct. Vehicle, quote and order tables have no application code, so they get no repositories.

### Must be preserved
- Team scoping in every membership and invitation query.
- Lock order: membership (`FOR UPDATE`), Leader role (`FOR SHARE`), team (`FOR UPDATE`).
- Single-use token deletion inside the signup transaction; rollback on `SignupUserAlreadyExists`.
- `deletedAt` filters exactly as now, including queries that have none (`getUserWithTeam`).

## Phase 2: API response envelope (separate PR)
1. New `lib/api/response.ts`: `ApiResponse<T>` as `{ success: true, data: T, error: null } | { success: false, data: null, error: string }`. No `meta`, nothing is paginated.
2. `app/api/user/route.ts`, `app/api/team/route.ts`: return the envelope. Signed out stays 200 with `data: null`; unexpected failure is 500 with a generic message.
3. One client fetcher that unwraps `data` and throws on failure, replacing the three copies in `app/(dashboard)/layout.tsx`, `dashboard/general/page.tsx`, `dashboard/team/page.tsx`.
4. SWR fallbacks in `app/layout.tsx` stay unwrapped, so the cache shape and `mutate('/api/user')` are unaffected.
5. `app/api/stripe/webhook/route.ts`: envelope, same status codes.
6. Unchanged: checkout route (redirects only) and Server Action `{ error }` / `{ success }` state (form state, not an API).

## Verification
- Add tests before changing: checkout subscription update, both GET routes, webhook responses, client fetcher.
- PostgreSQL integration tests (`TEST_DATABASE_URL`, dedicated database) for locks, team scoping and rollback; `tests/account-db.test.mjs` must pass unchanged in behavior.
- Update mocks of `db` to stub `Repositories`: `tests/account-actions.test.mjs`, `checkout-identity.test.mjs`, `user-session.test.mjs`, `effect-user.test.mjs`, `effect-stripe.test.mjs`.
- After each commit: `pnpm test && pnpm build && pnpm lint`. End of each phase: `pnpm test:e2e` with Mailpit.
- Update `AGENTS.md` and the Architecture section of `CLAUDE.md`.
- Security review of each PR: sign-up, invitations, Leader checks and billing are touched.
