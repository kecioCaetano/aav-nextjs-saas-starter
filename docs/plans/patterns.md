# Plan: enforce `.claude/rules/common/patterns.md` across the codebase

Explored at `289a76d`, following the code-explorer method. Nothing was run: no lint, test or build baseline yet.

## 1. Compliance today

| Rule | State | Action |
|---|---|---|
| Skeleton projects | Applies to new functionality only | None; it cannot be checked by a linter |
| Repository pattern | Business logic builds Drizzle queries directly | Phases 1 and 3 |
| API envelope | No JSON route uses it | Phases 2 and 3 |

### Files that break the repository rule
| File | Direct access |
|---|---|
| `app/(login)/auth-effects.ts` | Sign-in join, signup verification, account/role/team creation, invitation acceptance |
| `app/(login)/account-effects.ts` | Password and profile updates, soft delete, membership delete |
| `app/(login)/team-effects.ts` | Row locks, Leader check, member removal, invitations |
| `app/(login)/action-support.ts` | Activity insert |
| `app/api/stripe/checkout/route.ts` | Membership select, team billing update; bypasses `Db` too |

`lib/db/queries.ts` is already inside the data layer, but mixes session logic with queries. `getUserWithTeam` there uses `db` directly instead of the `Db` service. `lib/payments/stripe.ts` and all pages already go through `queries.ts`.

Exempt: `lib/db/seed.ts`, `lib/db/setup.ts` (scripts), tests, and vehicle/quote/order tables (no application code).

### Routes and the envelope
| Route | Returns | Action |
|---|---|---|
| `api/user`, `api/team` | Raw value or `null` | Envelope |
| `api/stripe/webhook` | `{ error }` 400, `{ received: true }` | Envelope, same statuses |
| `api/stripe/checkout` | Redirects only | Exempt |
| Server Actions | `{ error }` / `{ success: string }` | Exempt: form state, not an API |

## 2. Phase 1: repositories

### Design
1. `lib/db/repositories/`, one file per aggregate: an interface plus `make…Repository(executor)`.
2. `executor` is `Pick<typeof db, 'select' | 'insert' | 'update' | 'delete' | 'query'>`, which should accept both `db` and a transaction. `logActivity` already uses this technique with `'insert'`.
3. A `Repositories` Effect service with `use(repos => …)` and `transaction(repos => …)`, live layer in `lib/effect/auth-layers.ts`. It keeps `DbError` and `runOrThrow`.
4. Only methods that have a caller. No `findAll` or unused CRUD.
5. Repositories return rows or `undefined`. Translations, domain errors and outcome codes (`'ownerRequired'`, …) stay in the Effects.
6. When nothing uses `Db` any more, remove it. Until then `run` in `action-support.ts` provides both services.

### Methods
| Repository | Methods |
|---|---|
| `activity` | `create`, `findRecentByPersonRole` |
| `team` | `findById`, `lockById`, `create`, `findForMember`, `findMembership`, `lockMembership`, `addMember`, `removeMember`, `removeMemberByPersonRole`, `hasMemberWithEmail`, `findByStripeCustomerId`, `updateSubscription` |
| `signupVerification` | `deleteExpired`, `upsertIfCooledDown`, `findValid`, `consume`, `deleteByTokenHash` |
| `invitation` | `findPending`, `create`, `accept` |
| `account` | `findSessionUser`, `findForSignIn`, `existsWithPassword`, `create`, `addRole`, `findActiveRole`, `hasLeaderRole`, `lockLeaderRole`, `updatePassword`, `updateProfile`, `softDelete` |

### Order, one commit each
1. Service, layer, `activity`
2. `team`, including the checkout route
3. `signupVerification`
4. `invitation`
5. `account`, then remove `Db`

`queries.ts` keeps its exported names and signatures, so its callers do not change.

### Behavior that is easy to break
- **Checkout update:** it also writes `stripeCustomerId`; the current `SubscriptionData` type does not have that field. Add it as optional, and never write it from the webhook path. Swapping in today's `updateTeamSubscription` would silently lose the customer ID and break later webhooks.
- **Leader check:** `team-effects.ts` uses `FOR SHARE`, `queries.ts` takes no lock. Hence two methods.
- **Lock order:** membership `FOR UPDATE`, Leader role `FOR SHARE`, team `FOR UPDATE`.
- **Signup:** token deletion stays in the account-creation transaction. `SignupUserAlreadyExists` must be thrown inside the transaction callback so it rolls back and still arrives as `DbError.cause`.
- **Invalid invitation:** this path *returns*, so the transaction commits and the token stays consumed. Keep it.
- **Filters:** keep `deletedAt` conditions exactly as they are, including `getUserWithTeam` and `existsWithPassword`, which have none.
- **Password change:** the update and its activity row are not atomic today. Do not change that here.

## 3. Phase 2: API envelope (separate PR)

1. `lib/api/response.ts`:
   ```ts
   export type ApiResponse<T> =
     | { success: true; data: T; error: null }
     | { success: false; data: null; error: string };
   ```
   This fits `common/patterns.md` (nullable fields). `typescript/patterns.md` shows optional fields instead; the discriminated union is stricter. No `meta`: nothing is paginated.
2. `api/user`, `api/team`: signed out stays 200 with `data: null`. Unexpected errors are logged and return a generic 500.
3. Webhook: signature failure stays 400. A failure in `handleSubscriptionChange` must still give a 5xx, otherwise Stripe stops retrying.
4. One client fetcher that unwraps `data` and throws on failure, replacing the copies in `app/(dashboard)/layout.tsx`, `dashboard/general/page.tsx` and `dashboard/team/page.tsx`.
5. SWR fallbacks in `app/layout.tsx` stay unwrapped, so the cache shape and `mutate` calls do not change.

Routes and fetcher must ship together: either alone breaks the dashboard.

## 4. Phase 3: enforcement

This is what keeps the code compliant after the refactor. Add to `eslint.config.mjs`, as errors:

1. **Data access.** For `app/**`, `components/**`, `src/**`, `lib/**`, except `lib/db/**` and `lib/effect/**`, use `@typescript-eslint/no-restricted-imports` to ban:
   - `drizzle-orm` and its subpaths
   - `@/lib/db/drizzle`
   - `@/lib/db/repositories/*`, except type imports (use the service)
   - `@/lib/db/schema`, except type imports and `ActivityType`
2. **Envelope.** For `app/api/**/route.ts`, use `no-restricted-syntax` to ban direct `Response.json` and `NextResponse.json`, so JSON goes through `lib/api/response.ts`. Redirects are unaffected.
3. **Proof.** `tests/patterns-lint.test.mjs` runs ESLint's API on short snippets: each banned form fails, each allowed form passes.

Add rule 1 at the end of phase 1 and rule 2 at the end of phase 2, so lint never needs a violation list.

**Limits:**
- Lint does not catch relative imports into `lib/db` unless those patterns are added; include them.
- It cannot judge query quality or the skeleton-project rule. Those stay in code review.
- The repository has no CI workflow or git hooks, so lint runs only when someone runs it. A CI job for `pnpm lint && pnpm test && pnpm build` would make this binding. It is not included here; see the decisions below.

## 5. Tests and verification

1. Record a baseline: `pnpm lint`, `pnpm test`, `pnpm build`.
2. Write first, against current behavior: checkout update including `stripeCustomerId`, both GET routes, webhook statuses. Then the fetcher.
3. Most `db` mocks sit at `@/lib/db/drizzle`, below the repositories, so they should keep working. `tests/checkout-identity.test.mjs` also mocks `@/lib/db/queries` with only `getUser`, and `auth-middleware.test.mjs` mocks `auth-layers`; check both.
4. Tests that provide a `Db` stub (`effect-user`, `effect-stripe`) move to `Repositories`.
5. Run `tests/account-db.test.mjs` with `TEST_DATABASE_URL` on a dedicated database after every phase 1 commit. Without that variable the PostgreSQL tests are skipped, and mocks cannot verify locks or rollback.
6. After each commit: `pnpm lint && pnpm test && pnpm build`. After each phase: `pnpm test:e2e`.
7. Security review per PR: signup, invitations, Leader checks and billing are touched.
8. Update `AGENTS.md` and the Architecture section of `CLAUDE.md`.

## 6. Decisions for the user

1. **Add CI?** Recommended; otherwise enforcement depends on people running lint.
2. **`Repositories` service or plain factories over the existing `Db`?** The service is recommended: it matches the rule's "depend on the abstract interface". Factories need less code but leave raw database access in reach of business logic.
