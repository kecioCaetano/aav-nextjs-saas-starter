# Enforce `.claude/rules/web/patterns.md` across the codebase

## Context

1. `tests/web-style.test.mjs` guards only `web/coding-style.md`; nothing guards `web/patterns.md`.
2. A `code-explorer` audit (read-only, nothing run) found gaps in compound components, the container/presentational split, server-state handling and parallel loading.
3. Goal: the code complies with the rules, and regressions are caught where a test or lint rule can do it.

## Already compliant or not applicable

4. Complies: slots/headless behaviour, pure presentational components, SWR for server state, form state (`useActionState`), URL state, stale-while-revalidate, no parent-child waterfalls, `next/link` prefetching.
5. Not applicable: client-state library (only local `useState`), optimistic updates (none exist; add none).

## Test library setup (first)

6. `pnpm add -D @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom jsdom`
    6.1. Versions: choose ones that support the installed Node version and Vitest 3 (the latest `jsdom` may need a newer Node).
    6.2. Async Server Components (e.g. activity and pricing pages): Vitest does not support them, so per the Next.js testing guide they stay on Playwright e2e; component tests cover the synchronous components they render.
7. Component tests are `tests/*.test.jsx` with `// @vitest-environment jsdom`; existing tests stay on Node. Set the automatic JSX runtime in `vitest.config.mjs` if needed (`tsconfig.json` may preserve JSX), and import `@testing-library/jest-dom/vitest` and call `cleanup` in each component test.
8. Prove it with one test of the existing `EmptyActivity` or another presentational component; update the Tests section of `CLAUDE.md`. Verify: `pnpm lint && pnpm test && pnpm build`.

## Phases

9. Phase 0: baseline.
   9.1. Record `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm test:e2e` (throwaway PostgreSQL; `.env` may point to a remote database).
   9.2. In the build output, check whether `/pricing` is dynamic (`app/layout.tsx` calls `cookies()`, which would defeat `revalidate = 3600`). Report only; caching Stripe prices is a separate decision.
10. Phase 1: parallel loading (test first).
   10.1. `app/(dashboard)/dashboard/activity/page.tsx:61-63`: `Promise.all`, as in `pricing/page.tsx`.
   10.2. `lib/db/queries.ts:107-110`: `Effect.all([...], { concurrency: 'unbounded' })` for `findForMember` and `hasLeaderRole`. The Leader query then also runs for users without a team.
   10.3. Guard: test in the style of `tests/effect-user.test.mjs` with deferred stubs; both calls start before either resolves.
11. Phase 2: server state (failing e2e first).
   11.1. `dashboard/general/page.tsx`: wrap the action and `await mutate()` on success (as `dashboard/team/page.tsx:179-183`); drop `name` from the returned state (`app/(login)/account-effects.ts:86`) and `ActionState`; `defaultValue={nameValue}`. Update `tests/account-actions.test.mjs`.
   11.2. Reproduce first: the email field likely shows the old address after saving.
   11.3. `components/welcome/dashboard-welcome-carousel.tsx`: derive `snapCount` from `emblaApi?.scrollSnapList().length ?? 0` instead of storing it.
   11.4. Guard: e2e case for name and email; `no-restricted-globals` for `fetch` in client folders (except `lib/api/fetcher.ts`), with snippets in `tests/patterns-lint.test.mjs`.
12. Phase 3: compound components, no behaviour change.
    12.1. Carousel: one `CarouselContext` in the same file (model: `src/font-scale/provider.tsx`) read by `Slide`, `SlideDots` and the controls.
    12.2. Sidebar (`app/(dashboard)/dashboard/layout.tsx`): `NavLink` calls `usePathname()`; a small context supplies `onNavigate`; remove `isActive`.
    12.3. Guard: component tests for carousel dots/pause and sidebar navigation, written and passing before the refactor, plus existing `carousel.spec.mjs` and `responsive.spec.mjs`; the pattern itself stays a review item.
13. Phase 4: container/presentational split, three cases (model: `AccountFormWithData` / `AccountForm`).
    13.1. `dashboard/team/page.tsx`: extract `SubscriptionCard` from `ManageSubscription` and `InviteForm` from `InviteTeamMember`.
    13.2. `dashboard/activity/page.tsx`: extract `ActivityList`.
    13.3. Guard: `no-restricted-imports` for `swr` and `@/lib/db/queries` in `components/**`, repeating the existing `restrictedImports` (a later block replaces the options). It does not cover splits inside `app/`.
    13.4. Component tests for the three extracted presentational components (props in, roles and text out).
    13.5. Compare team and activity screenshots before and after.
14. Phase 5: related bugs outside the rules (failing e2e first).
    14.1. `app/(login)/login.tsx:86-88`: build the mode-switch link with `URLSearchParams`; fixes `/sign-up&priceId=x`, encodes values, keeps `inviteId`.
    14.2. `lib/payments/stripe.ts:70`: `encodeURIComponent(priceId)`.
    14.3. Sign-out in `dashboard/layout.tsx`: also `mutate('/api/team', null, { revalidate: false })` so the previous team is never shown.
15. Phase 6: docs.
    15.1. `CLAUDE.md` Architecture: context, SWR invalidation and guard conventions.
    15.2. `AGENTS.md`: only the behaviour changes from phases 2 and 5.

## Verification

16. After every phase: `pnpm lint && pnpm test && pnpm build`; e2e for phases 2-5.
17. The only new dependencies are the dev packages in item 6. Async Server Components and layout or scroll behaviour stay on e2e; the pricing page needs Stripe credentials for a visual check.
