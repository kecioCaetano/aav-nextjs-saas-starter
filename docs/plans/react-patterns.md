# Enforce the React patterns rules across the codebase

**Status:** Done (2026-12-29). Branch `ref/react-patterns`, worktree `.claude/worktrees/react-patterns`.

## Context

`.claude/rules/react/patterns.md` is mostly followed, but parts are violated and little is enforced. The most visible gap: there is no error boundary, so a database failure shows Next's default error screen. The goal is to fix the violations, clarify the rule where it conflicts with other project rules, and add guards. Working pages must look and behave as they do now; only failure screens change.

The code-explorer agent audited `app/`, `components/`, `hooks/`, `lib/` and `src/`. I checked its main claims, and dry-ran two proposed lint rules and the `forwardRef` part of a third against the code.

**Already compliant:** state location, `"use client"` use, client imports, forms, data fetching, composition, compound components, portals (none needed) and refs.

## Violations

| File | Problem | Rule section |
|---|---|---|
| All 7 `<Suspense>` boundaries and `dashboard/activity/loading.tsx` | No error boundary above them | Suspense + Error Boundaries |
| `lib/auth/session.ts`, `lib/auth/rate-limit.ts`, `lib/payments/stripe.ts`, `lib/effect/auth-layers.ts` | No `import 'server-only'` (nothing leaks today) | Server / Client boundary |
| `components/team/SubscriptionCard.tsx:5` | Imports its Server Action instead of receiving it | Container / Presentational |
| `app/(dashboard)/pricing/page.tsx:83` | Index used as key (harmless, static list) | Lists and Keys |

## Decisions

1. Yours
   1.1. Error screens at three levels: app, dashboard, and each card on the team page.
   1.2. `LanguageSwitcher` and `FontScaleSwitcher` stay as they are, as documented exceptions.
   1.3. Mark the four server modules.
2. Mine; change any before work starts
   2.1. **Use Next's `error.tsx` and `catchError`** (`next/error`, in the installed 16.5.3). The rule asks for a class or `react-error-boundary`, but classes are banned by `react/coding-style.md`, and the library would be a new dependency.
   2.2. **No `global-error.tsx`.** The root layout has no Suspense boundary, so the rule does not require it.
   2.3. **No form library.** Read literally, "cross-field validation" covers the password confirmation. Clarify that one match check is not a complex form.
   2.4. **Leave `lib/db/drizzle.ts` unmarked.** The seed script imports it outside Next, where the marker throws. ESLint already rejects importing it outside `lib/db` and `lib/effect`, and its only app importer, `auth-layers.ts`, gets the marker.
   2.5. **Keep the carousel dots' index key.** A dot's position is its identity, and the lint rule does not flag it.
3. Limit of 1.1: the three team cards read the same `/api/team` data, so if that fails, all three show an error. The page title and sidebar stay. Failing alone is possible only for an error inside one card, or for the members card when `/api/user` fails.

## Steps

4. Prepare
   4.1. Run `pnpm install` in the worktree, then `pnpm lint` and `pnpm test` for a baseline.
5. Clarify `.claude/rules/react/patterns.md`
   5.1. Record 2.1, 2.3 and 2.5, and the switcher exception (1.2).
   5.2. Add an "Enforcement" section, as in `react/hooks.md`, naming what stays in review: state location, controlled inputs, boundary placement, compound components and portals.
6. Add the guards and watch them fail
   6.1. `eslint.config.mjs`. A later block replaces a rule's options, so repeat the existing entries.
       6.1.1. `react/no-array-index-key` in the `reactFiles` block. Expected: 1 error, in pricing.
       6.1.2. Reject value imports of `actions` modules in `components/**`, with a following block that exempts the two switchers. Expected: 1 error, in `SubscriptionCard`.
       6.1.3. Reject `forwardRef`, and `apiFetcher` inside `useEffect`, through `hookSyntax`. Expected: 0 errors.
   6.2. New `tests/react-patterns.test.mjs`, following `tests/react-hooks.test.mjs`
       6.2.1. Rejected and allowed snippets for each lint rule above, including the exemption.
       6.2.2. Every file with `<Suspense` and every `loading.tsx` has an `error.tsx` in its folder or above. For a `layout.tsx`, the search starts one folder up, because `error.tsx` does not catch its own folder's layout.
       6.2.3. The four modules, `lib/email/send.ts` and `lib/effect/layers.ts` import `server-only`.
   6.3. New `tests/error-boundaries.test.tsx`: a child that throws shows the translated message and not the error's text; retry calls `retry`; a sibling section stays visible.
7. Add the error boundaries
   7.1. `components/errors/ErrorNotice.tsx`: presentational; translated title, description and a retry button (`type="button"`), with `role="alert"`. Never renders `error.message`.
   7.2. `components/errors/SectionErrorBoundary.tsx`: `"use client"`, `catchError` around `ErrorNotice` inside the existing `Card`.
   7.3. `app/error.tsx` (full page, styled like `app/not-found.tsx`) and `app/(dashboard)/dashboard/error.tsx` (inside the shell). Both use `retry`, which fetches again; `reset` would only re-render the failed data.
   7.4. `dashboard/team/page.tsx`: wrap each of the three Suspense boundaries.
   7.5. Add an `ErrorPage` namespace to `messages/en.json`, `pt.json` and `es.json`.
8. Mark the server modules
   8.1. Add `import 'server-only'` to the four files.
   8.2. `vitest.config.mjs`: alias `server-only` to the package's own `empty.js`. Remove the two `vi.mock('server-only')` calls this replaces (`tests/email-send.test.mjs`, `tests/effect-email.test.mjs`).
   8.3. `lib/db/seed.ts`: create its own `Stripe` client with `requireEnv('STRIPE_SECRET_KEY')` and the same `apiVersion`, instead of importing `lib/payments/stripe`. Running it with `--conditions=react-server` does not work: `next/navigation` fails to load.
9. Fix the small violations
   9.1. `SubscriptionCard`: take a `portalAction` prop, passed by `ManageSubscription` in `dashboard/team/page.tsx`. Update `tests/team-and-activity.test.tsx` and drop its mock.
   9.2. Pricing: `key={feature}`, after checking that each plan's features are unique.
10. Document
    10.1. `CLAUDE.md`: the error boundaries, the `server-only` list and Vitest alias, and the switcher exception to "containers (in `app/`)".
    10.2. `AGENTS.md`: failure screens, if a feature row needs it. Set this plan's status to done.

## Verification

11. Automated: `pnpm lint`, `pnpm test` and `pnpm build`. The build also proves that `proxy.ts` accepts the marked `session.ts`.
12. Marker check: temporarily import `lib/auth/session` in a client file, confirm that `pnpm build` rejects it, then revert.
13. Browser, with the local `saas_test` database and Mailpit
    13.1. New `tests/e2e/error-boundaries.spec.mjs`: sign in, rename `team_members` in the isolated schema, and open the team page. Expect the sidebar, the title and three error cards. Restore the table in `finally`, press retry on each card, and expect the content back. The suite runs one test at a time, so this cannot disturb others.
    13.2. Run the full `pnpm test:e2e`.
14. Seed: load `lib/db/seed.ts`'s imports with `tsx` without running it against Stripe, because a real run creates products in the Stripe account. The local-database guard test must still pass.
15. Review the diff, then commit as `refactor: enforce the React patterns rules` and push the branch. Open a PR only when you ask.

## Risks

16. Next treats some thrown values specially (`redirect`, `notFound`). `error.tsx` and `catchError` pass these through, so sign-in redirects should be unaffected; the existing e2e tests cover them.
17. `catchError` may need a router mock in jsdom. If it does, mock only the router context, not `catchError`.

## Noticed, not included

18. `app/(dashboard)/dashboard/team/page.tsx:7` has an unused `AvatarImage` import, mentioned only in a comment.
19. The mobile sidebar button has no `aria-expanded`, and the drawer does not close on Escape.
20. `.claude/skills/backend-patterns` carries the frontend skill's description.
