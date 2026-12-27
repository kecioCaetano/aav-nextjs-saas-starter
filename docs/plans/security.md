# Plan: enforce `.claude/rules/common/security.md` across the codebase

Explored at `7cf5ca3` by the code-explorer agent (static reading) plus `pnpm audit` and a git-history secret scan. No lint, test or build baseline was run.

## 1. Context

`common/security.md` requires eight checks before any commit, plus rules for secrets. The code already meets some of them, but several have real gaps, and almost nothing stops a future change from breaking them. This plan closes the gaps and adds automatic checks. It replaces `docs/plans/security-review.md`, of which only the input checks and lazy `requireEnv` shipped.

Decisions made:

1.1. Rate-limit counters live in Postgres.
1.2. Production runs on Vercel, so the client IP comes from the header Vercel sets.
1.3. Billing becomes Leader-only.
1.4. Safe dependency patches happen here; `next` 16 and `zod` 4 get their own PRs.

## 2. Compliance today

| Rule | State | Phase |
|---|---|---|
| No hardcoded secrets | No live secrets in the code; `.env` was never committed. The seed creates a known-password Leader on whatever database it is pointed at | 1 |
| Inputs validated | Zod nearly everywhere; missing length limits, email case and price checks | 2 |
| SQL injection | Compliant: no `sql.raw` or built strings. `drizzle-orm` itself has an advisory | 1, 7 |
| XSS | No unsafe HTML; no CSP or site-wide security headers | 5 |
| CSRF | Compliant: Next's Origin check, `SameSite=Lax`, signed webhook | 7 (guard only) |
| Authentication/authorization | No IDOR found. Members can manage billing; sessions cannot be revoked | 2, 3 |
| Rate limiting on all endpoints | Only a 60-second signup cooldown | 4 |
| Errors do not leak | Responses are generic; server logs contain whole error objects | 6 |
| Secrets validated at startup | Checked on first use only, some not at all | 6 |

No confirmed CRITICAL code issue. HIGH gaps, in order:

2.1. Any team member can open the Stripe portal, cancel, or start a checkout that overwrites the team's subscription (`lib/payments/actions.ts`, `app/api/stripe/checkout/route.ts`).
2.2. Sign-in attempts are unlimited (`app/(login)/actions.ts`).
2.3. A stolen session survives a password change, and `proxy.ts` renews it indefinitely.
2.4. Changing the account email needs no password (`account-effects.ts`, `updateAccountEffect`).
2.5. `lib/db/seed.ts` creates `test@test.com` / `admin123` as Leader with no environment guard.
2.6. No CSP, HSTS, frame or content-type headers (`next.config.ts`).
2.7. Two high Next.js denial-of-service advisories and one high `drizzle-orm` advisory.

## 3. Phase 0: documents only

3.1. Save this plan as `docs/plans/security.md` and remove the generated-name copy.
3.2. Delete `docs/plans/security-review.md` and fix the mention of it in `docs/plans/ts-coding-style.md`.
3.3. Open `docs/plans/security.md`, then **stop until you have read it and say to continue**.

## 4. Phase 1: dependencies and scripts

4.1. Upgrade `next` to `15.6.0-canary.61`, which fixes both high advisories without a major upgrade.
4.2. Upgrade `drizzle-orm` to `>=0.45.2`. Newer versions wrap driver errors in an error whose message contains the query and its parameters. Check every use of `DbError.cause` and `runOrThrow`, and ship 9.1 in the same PR so that emails and password hashes never reach the logs.
4.3. Patch transitive packages (`tar`, `shell-quote`, `sharp`, `postcss`, `nanoid`, `qs`) through updates or pnpm overrides. List any that cannot be fixed.
4.4. `lib/db/seed.ts`: refuse to run unless the database host is local.
4.5. `lib/db/setup.ts`: bind the Docker port to `127.0.0.1` and write `.env` with mode `0600`.

## 5. Phase 2: authorization and input

### Billing
5.1. Put the Leader check inside `createCheckoutSession` and `createCustomerPortalSession` (`lib/payments/stripe.ts`), reusing `account.hasLeaderRole`. Checking only `withTeam` would miss sign-in and signup, which also start checkouts.
5.2. A non-Leader is redirected to `/dashboard`; signup by an invited member still succeeds.
5.3. Repeat the check in `GET /api/stripe/checkout` before saving, and send failures to an existing page. `/error` does not exist today.
5.4. Hide the "manage subscription" button for non-Leaders in `subscription-card.tsx`, using the existing `isLeader`.
5.5. Accept only prices returned by the existing `getStripePrices`, so hidden or old prices cannot be bought.

### Input
5.6. One shared `emailSchema` in `app/(login)/schemas.ts`: trimmed, lowercased, 255 characters at most. Bound `redirect` and `inviteId`.
5.7. Look accounts and invitations up by `lower(email)`, with a migration adding a unique index on `lower(email)` for accounts. The index fails if duplicates exist, so run a duplicate query first.
5.8. Truncate the generated team name to its 100-character column.
5.9. Changing the email requires the current password. An address already in use returns a translated error instead of throwing.

## 6. Phase 3: sessions

6.1. Migration: `session_version integer not null default 1` on `tb_people`.
6.2. Put the version in the JWT; `getUserEffect` rejects a mismatch. `findSessionUser` already loads the row, so this adds no query.
6.3. A password change increments the version and issues a new cookie to the current browser, signing out all others.
6.4. Add a session start time to the JWT and stop renewing after 30 days.
6.5. Sign-in runs a dummy Argon2 check for unknown emails, so timing does not reveal which accounts exist.
6.6. Check that a rejected but correctly signed cookie leads to sign-in without a redirect loop: `proxy.ts` has no database access and will still accept it.

**Effect on users:** everyone must sign in once after this deploys.

## 7. Phase 4: rate limiting

### Design
7.1. Table `rate_limits` (`key` primary key, `count`, indexed `expires_at`) and `lib/db/repositories/rate-limit.ts`, using the same atomic `onConflictDoUpdate` as `signup-verification.ts`. Expired rows are removed as part of normal use.
7.2. `lib/auth/rate-limit.ts` holds the policies and an Effect that fails with a new `RateLimitedError`. Keys are HMACs, so the table stores no emails or IPs.
7.3. The policy is a **required argument** of `validatedAction`, `validatedActionWithUser`, `withTeam` and `apiRoute`. Forgetting it is a type error.
7.4. The IP comes from `x-vercel-forwarded-for` (confirm in Vercel's documentation first). If it is absent, skip the IP limit but keep the account limit, so that all visitors never share one bucket.
7.5. Forms show a translated message (`en`, `pt`, `es`); API routes return 429 with `Retry-After` in the existing envelope.

### Starting limits
| Endpoint | Limit |
|---|---|
| `signIn` | 10 per 15 min per IP + email; 50 per 15 min per IP; 100 per hour per email |
| `signUp` | 10 per hour per IP, plus the existing cooldown |
| `completeSignUp` | 20 per hour per IP |
| `updatePassword`, `deleteAccount`, `updateAccount` | 10 per 15 min per user, separately |
| `inviteTeamMember`, `removeTeamMember` | 30 per hour per user |
| Checkout and portal actions, checkout return route | 20 per hour per user |
| `signOut`, `setLocale`, `setFontScale` | 60 per minute per IP |
| `GET /api/user`, `GET /api/team` | 120 per minute per IP |
| Stripe webhook | 30 **failed signatures** per minute per IP; valid events are never limited, or billing updates would be lost |

The per-email sign-in limit is deliberately loose: a strict one would let anyone lock a user out. Page views are not limited in the app; use Vercel's firewall for those.

## 8. Phase 5: headers

8.1. Add site-wide headers in `next.config.ts`: `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and HSTS in production. Keep the stricter `/complete-sign-up` entry winning.
8.2. Add a CSP: `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, and `form-action` limited to this site and Stripe's checkout and portal hosts.
8.3. Enforce it directly: the app loads nothing from other sites, browser tests fail on any violation, and there is no endpoint that could collect report-only results.
8.4. **Known deviation:** `web/security.md` asks for nonces, but those need dynamic rendering and the app uses `ppr: true`. Scripts keep `'unsafe-inline'`, so this CSP is only a partial defence against XSS. Revisit with `next` 16.

## 9. Phase 6: logs and startup

9.1. `lib/log.ts`: `logError(context, error)` writes only the error name and code. Use it in `lib/api/response.ts`, both Stripe routes and `proxy.ts`.
9.2. Extend `lib/env.ts` with a Zod schema for `POSTGRES_URL`, `AUTH_SECRET` (at least 32 characters), `BASE_URL` (HTTPS in production), both Stripe secrets and `RESEND_API_KEY`. Errors name the variable, never its value.
9.3. `instrumentation.ts` runs the check when a production server starts, not during `next build`. Next keeps the process running after a failure, but every request answers 500.
9.4. Replace `process.env.X!` and unchecked `BASE_URL` in `lib/payments/stripe.ts` with `requireEnv`.

## 10. Phase 7: keep it enforced

| Rule | Automatic check |
|---|---|
| Secrets | ESLint rejects `process.env` outside `lib/env.ts` and listed config files |
| SQL | ESLint rejects `sql.raw` and `.unsafe` |
| XSS | ESLint rejects `dangerouslySetInnerHTML`, `innerHTML` and `eval` |
| Auth and rate limits | New `tests/security-style.test.mjs` finds every `'use server'` export and `route.ts`, and fails if one is missing from a table of access level and limit |
| CSRF | The same test rejects state-changing `GET` routes other than the Stripe return route |
| Errors | ESLint rejects passing a caught error to `console.error` |
| Dependencies | `dependabot.yml`; CI fails on critical advisories, then on high once `zod` 4 lands |
| Database tests | CI gets a Postgres service, so `account-db` tests stop being skipped |

In `eslint.config.mjs` a later block replaces a rule's options, so new selectors go into the shared `sourceSyntax`. Update `CLAUDE.md` and `AGENTS.md` in each phase.

## 11. Phase 8: major upgrades, one PR each

11.1. `zod` 4: affects `translateValidationError` in `lib/auth/middleware.ts`, which reads version 3 issue fields.
11.2. `next` 16: `ppr` and `clientSegmentCache` settings change; revisit nonces.

## 12. Not included

12.1. Confirming a new email address by link, requiring verified email at sign-in, password reset and MFA. Until the first exists, a user can still claim an unregistered address.
12.2. Invitation emails, expiry and revocation.
12.3. The checkout trial is 14 days in code but 7 in the seed and pricing fallback: a product decision.
12.4. `tb_people.ssn` is a plain-text column. No code uses it; encrypt or drop it before any does.

## 13. Actions only you can take

13.1. Check the remote database for a `test@test.com` account, and delete it or change its password if present.
13.2. Confirm the production `AUTH_SECRET` has at least 32 characters before phase 6.
13.3. Enable GitHub secret scanning and push protection; the repository is public.
13.4. Run `pnpm db:migrate` on the remote database for phases 2, 3 and 4 before deploying each one.
13.5. The Stripe test keys in the 2024 history come from the original template's author, so there is nothing of yours to rotate.

## 14. Delivery and verification

14.1. One PR per phase, in order. Tests come first: write the failing test, then the fix.
14.2. Every phase: `pnpm lint`, `pnpm test` with `TEST_DATABASE_URL` set to the local `saas_test`, `pnpm build`, and `pnpm test:e2e` with Mailpit. Never use the remote `.env` database.
14.3. Phase 1: compare `pnpm audit --prod` with today's 55 advisories (2 critical, 38 high); seeding a non-local host is refused.
14.4. Phase 2: a non-Leader is refused by both billing actions, sign-in with `redirect=checkout`, and the return route; `A@x.com` and `a@x.com` are one account.
14.5. Phase 3: change the password in one browser and confirm a second one is signed out.
14.6. Phase 4: the 11th sign-in attempt is refused, parallel attempts cannot exceed the limit, and valid webhooks always pass.
14.7. Phase 5: `curl -I` shows the headers; sign-in, theme switching and Stripe redirects work with no CSP violations.
14.8. Phase 6: a production start without `AUTH_SECRET` fails and names it; logs from a forced database error contain no email.
14.9. Phase 7: add one violation of each kind and confirm that lint or tests fail.
