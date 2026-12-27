# Plan: enforce `.claude/rules/typescript/patterns.md` across the codebase

## Context

1. Basis
   1.1. The rule has three parts: API response format, custom hooks and the repository pattern.
   1.2. `docs/plans/patterns.md` already introduced the repositories and the envelope. `docs/plans/web-patterns.md` and `docs/plans/ts-coding-style.md` covered the neighbouring rules. What remains is narrow.
   1.3. `.claude/rules/README.md` says language-specific rules override common ones. Where `typescript/patterns.md` and `common/patterns.md` differ, this plan follows the TypeScript rule.
   1.4. The audit was read-only. Lint, tests and build have not been run.
   1.5. There is no `.js` or `.jsx` application source. Those extensions appear only in tests and config.

## Current state

### API response format

2. Complies
   2.1. `lib/api/response.ts` defines `ApiResponse<T>`, `apiSuccess`, `apiError` and `apiRoute`.
   2.2. All JSON routes use these helpers: `app/api/user/route.ts`, `app/api/team/route.ts` and `app/api/stripe/webhook/route.ts`.
   2.3. `lib/api/fetcher.ts` unwraps the envelope.
   2.4. `eslint.config.mjs:47-52,116-131` rejects raw JSON responses in `app/api/**` and route files.
3. Gaps
   3.1. `lib/api/response.ts` uses `error: null` and `data: null`. The rule declares `data?: T` and `error?: string`, so the current type is not assignable to it. `common/patterns.md` asks for nullable fields, so the two rules disagree.
   3.2. The type has no `meta`.
   3.3. In `app/api/stripe/webhook/route.ts`, `requireEnv` and `request.text()` are outside any `try`. A failure there returns the framework's 500, not the envelope.
4. Exempt
   4.1. `app/api/stripe/checkout/route.ts` only redirects the browser.
   4.2. `proxy.ts` only redirects or passes through, and its matcher excludes `/api`.
   4.3. Server Actions return form state (`ActionState`), not an API response.
5. Pagination
   5.1. No API route returns a list, so nothing needs `meta` today.
   5.2. Team members are nested inside the team object. The activity list is capped at 10 and is loaded by a Server Component, not an API route.

### Custom hooks

6. Existing hooks
   6.1. `useCarouselSelection`, `useAutoRotation` and `useCarousel` are in `components/welcome/dashboard-welcome-carousel.tsx:15-91`. The effects clean up their listeners and timer.
   6.2. `useFontScale` is in `src/font-scale/provider.tsx:24-30`.
   6.3. `useAccountForm` is in `app/(dashboard)/dashboard/general/page.tsx:68-75`.
   6.4. There is no `hooks/` folder, although `components.json` already maps the `@/hooks` alias.
7. Repeated logic (two or more callers)
   7.1. `useUser` and `useTeam`: `dashboard/general/page.tsx:59`, `dashboard/team/page.tsx:34,139,140,194`, `app/(dashboard)/layout.tsx:17`. The types disagree: only `layout.tsx` allows `null` for the user, but the server returns `null` when signed out or without a team.
   7.2. `useRevalidatingAction`: `dashboard/general/page.tsx:68-75`, `dashboard/team/page.tsx:142-149`. Same wrap, check `success`, then `mutate`.
   7.3. `usePreferenceSave`: `components/preferences/fontScaleSwitcher.tsx:13-33`, `languageSwitcher.tsx:11-26`. Same transition, error flag and `router.refresh()`.
   7.4. `usePasswordConfirmation`: `app/(login)/complete-sign-up/signup-form.tsx:16-17,46-47`, `dashboard/security/page.tsx:133-134,168`. Same two fields and validity check.
8. Not worth a hook (one caller or plain `useState`)
   8.1. The hash token reader (`signup-form.tsx:20-25`).
   8.2. Sidebar open state, password visibility and carousel pause, hover and focus flags.
   8.3. `useDebounce`: nothing needs it.

### Repository pattern

9. Complies
   9.1. `lib/db/repositories/` has one interface and factory per aggregate: account, activity, invitation, signup-verification and team.
   9.2. Business logic depends on the `Repositories` service (`lib/effect/services.ts`; live layer `lib/effect/auth-layers.ts`).
   9.3. No application code outside `lib/db` and `lib/effect` imports `drizzle-orm` or the database client. Lint enforces this.
10. Differences from the rule's example
    10.1. Misses are `undefined`, not `null`, in 16 declared signatures:
    10.1.1. `team.ts:33,35,36,37,41,43`
    10.1.2. `account.ts:15,16,17,20,21,22`
    10.1.3. `invitation.ts:6,9`
    10.1.4. `signup-verification.ts:12,14`
    10.2. `team.findForMember` infers the same from Drizzle, and `getUserWithTeam` (`lib/db/queries.ts:84`) passes `undefined` on.
    10.3. There is no generic `Repository<T>`. Only `team.findById` matches the CRUD names, there is no `findAll`, `update` or `delete`, IDs are numbers and nothing takes filters.
    10.4. `activity.create` and `invitation.create` return `void`. `account.create` and `team.create` take positional arguments, not a DTO.
11. Data access outside repositories
    11.1. `lib/db/seed.ts:48-80` inserts with `db` directly. It is a CLI script inside the data layer.
    11.2. Database tests and e2e specs use SQL to arrange and verify state.

## Phases

Each phase is one commit and ends with `pnpm lint`, `pnpm test` and `pnpm build` passing. Each adds its own enforcement.

### Phase 0: baseline

12. Record the current state
    12.1. Run `pnpm lint`, `pnpm test`, `pnpm build`, and `pnpm test:e2e` against the local `saas_test` database with Mailpit running.
    12.2. The build needs a Stripe test-mode key, because `/pricing` is prerendered from Stripe.
    12.3. Verify: results are noted, so later failures can be attributed.

### Phase 1: envelope shape

13. Update the tests first
    13.1. In `tests/api-routes.test.mjs`, make `ok` equal `{ success, data }` and `failed` equal `{ success, error }`. They should fail.
14. Change `lib/api/response.ts`
    14.1. Use a union that stays strict but fits the rule's interface:

    ```ts
    export type ApiResponse<T> =
      | { success: true; data: T; error?: never }
      | { success: false; data?: never; error: string };
    ```

    14.2. Drop `error: null` from `apiSuccess` and `data: null` from `apiError`. `apiFetcher` needs no change.
    14.3. Signed-out responses stay 200 with `data: null`, since `null` is part of `T` there.
15. Wrap the webhook setup
    15.1. Put `requireEnv` and `request.text()` in their own `try` that returns `apiError(..., 500)`. Keep it separate from the signature check, so a configuration error does not become a 400.
    15.2. Update the missing-secret test in `tests/billing-boundaries.test.mjs`: the response is a generic 500, and the server log names the setting.
16. Verify: `pnpm lint && pnpm test && pnpm build`. Lint already guards raw responses, and the exact-match tests guard the shape.

### Phase 2: repository misses return `null`

17. Write the test first
    17.1. Add `tests/repositories.test.mjs`: build each repository over a stub executor that returns no rows, and expect `null`.
18. Change the repositories
    18.1. Change the signatures in item 10.1 to `| null` and return `?? null`.
    18.2. Give `findForMember` an explicit `Promise<... | null>` type and return `?? null`.
    18.3. Make `getUserWithTeam` return `| null`.
19. Tidy the callers
    19.1. Remove the then redundant `found ?? null` at `lib/db/queries.ts:61`.
    19.2. The callers read test truthiness or use `?.`, so no logic change is expected. The build confirms it.
    19.3. Keep method names, arguments and locking unchanged.
20. Enforce
    20.1. In `eslint.config.mjs`, add a block for `lib/db/repositories/**` with `no-restricted-syntax` on `TSInterfaceDeclaration TSUndefinedKeyword`.
    20.2. Add allowed and rejected snippets to `tests/patterns-lint.test.mjs`.
21. Verify: `pnpm lint && pnpm test && pnpm build`, plus `TEST_DATABASE_URL=<local saas_test> pnpm test` so sign-up, invitation and locking paths run on PostgreSQL.

### Phase 3: data hooks

22. Pin behaviour first
    22.1. `tests/e2e/account-settings.spec.mjs` covers the account form, and `tests/e2e/account-team.spec.mjs` covers member removal. Confirm both pass.
23. Add `hooks/use-user.ts` and `hooks/use-team.ts`
    23.1. Type the data as `PublicUser | null` and `TeamDataWithMembers | null`, and return the whole SWR response so `mutate` keeps working.
    23.2. Replace the six call sites. Widen the `teamData` prop types in `components/team/` if the build requires it.
    23.3. Keep the SWR keys, so the fallbacks in `app/layout.tsx` and the sign-out `mutate` calls still match.
24. Add `hooks/use-revalidating-action.ts`
    24.1. It takes the action and the SWR key. Use it in the general and team pages, replacing `useAccountForm`.
25. Enforce
    25.1. Add `hooks/**` to the raw `fetch` ban.
    25.2. Ban imports of `use-user` and `use-team` in `components/**`. Without this, the existing `swr` ban can be bypassed through the hooks.
    25.3. Reject `useSWR('/api/user' | '/api/team', ...)` in `app/**/*.tsx`, `components/**` and `src/**`. Later flat-config blocks replace rule options, so repeat the existing selectors.
    25.4. Add snippets to `tests/patterns-lint.test.mjs`.
26. Verify: `pnpm lint && pnpm test && pnpm build && pnpm test:e2e`.

### Phase 4: UI hooks

27. Write component tests first, against the current code
    27.1. Switchers: the control is disabled while pending, and an error appears when the action fails.
    27.2. Password forms: submit is enabled only for a valid, matching pair, and the change-password fields clear on success.
28. Add `hooks/use-preference-save.ts`
    28.1. It returns `{ isPending, hasError, save }`, where `save` runs the update, refreshes the router and catches failures.
    28.2. The font scale switcher drops its own value check: `setFontScale` already rejects unsupported values, and the hook shows the error. Both switchers now log the same message.
29. Add `hooks/use-password-confirmation.ts`
    29.1. It returns both values, both setters and `isValid`.
    29.2. The reset effect stays in the security page.
30. Verify: `pnpm lint && pnpm test && pnpm build && pnpm test:e2e`.

### Phase 5: docs

31. Update `CLAUDE.md`
    31.1. Say where shared hooks live, that `/api/user` and `/api/team` are read through them, and that repository misses are `null`.
    31.2. Record the decisions in items 44-49, so the rule's example is not later applied literally.
32. Update `AGENTS.md` only if its envelope wording needs it.
33. Verify: every path and name in the new text exists.

## Enforcement

34. Automatic (CI runs lint, test and build)
    34.1. Already in place: data access limits and raw JSON responses.
    34.2. Added here: envelope shape (tests), no `undefined` in repository interfaces (lint and `tsc`), no direct SWR reads of the two keys (lint).
35. Review only
    35.1. Whether repeated logic deserves a new hook, and whether effects clean up correctly. `react-hooks` lint helps but does not prove cleanup.
    35.2. Method naming, DTO shapes and whether a new list endpoint needs `meta`.
    35.3. PostgreSQL and e2e tests, which the CI workflow does not run.

## Risks

36. Envelope: an external consumer that expects `error: null` would break. The only reader in this repository is `apiFetcher`. Stripe acts on the status code.
37. `null` change: a `=== undefined` check or a test stub could be missed. The type check and PostgreSQL tests are the safeguard.
38. Hooks: a changed SWR key or a lost `mutate` would show stale data. The e2e tests in item 22.1 cover two paths, not sign-out in full.
39. Security-sensitive paths (sign-up, password change, membership) are touched, so request a security review.

## Out of scope

40. A generic `Repository<T>`, new CRUD methods, string IDs, filters and pagination.
41. Moving `lib/db/seed.ts` or test SQL onto the repositories.
42. Changing `ActionState`, redirect routes or `proxy.ts`.
43. `useDebounce`, moving the carousel hooks and showing SWR load errors in the UI.

## Decisions

Accepted by the user.

44. No generic `Repository<T>`. No aggregate fits it, so most methods would have no caller. The per-aggregate interfaces already give a consistent boundary that can be stubbed.
45. Repository misses become `null` (phase 2).
46. The envelope moves to optional fields (phase 1). The TypeScript rule takes precedence over `common/patterns.md`.
47. No `meta` for now. Add it with the first paginated endpoint.
48. All four hook groups in item 7 are extracted (phases 3 and 4).
49. The seed script keeps its direct inserts. Using the repositories would change behaviour, since `account.create` sets `emailVerifiedAt` and ignores email conflicts.
