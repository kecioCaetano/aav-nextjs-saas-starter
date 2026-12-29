# Enforce the React hooks rules across the codebase

**Status:** Done (2026-12-29). Branch `ref/react-hooks`, worktree `.claude/worktrees/react-hooks`.

## Context

`.claude/rules/react/hooks.md` is mostly followed, but little of it is enforced: `exhaustive-deps` and `set-state-in-effect` are warnings, and `pnpm lint` passes with warnings, so CI would not block a violation. The goal is to fix the violations, clarify the rule where it is ambiguous, and add guards. Behavior and appearance must not change.

The code-explorer agent audited every hook in `app/`, `components/`, `hooks/`, `src/` and `lib/`. The proposed lint rules were dry-run against the code.

**Already compliant:** rules of hooks, dependency arrays, cleanup, refs, stale closures, initial state, React 19 form hooks, and no `eslint-disable` comments.

## Violations

| File | Problem | Rule section |
|---|---|---|
| `app/(login)/complete-sign-up/CompleteSignupForm.tsx:18-27` | URL hash copied into state by an effect | `useSyncExternalStore` |
| `components/welcome/DashboardWelcomeCarousel.tsx:43-58` | Reduced motion and page visibility copied into state by an effect | `useSyncExternalStore` |
| `components/welcome/DashboardWelcomeCarousel.tsx:17-39` | Embla's selected slide copied into state by an effect (current lint warning) | `useSyncExternalStore` |
| `app/(dashboard)/dashboard/security/page.tsx:142-147` | Effect clears the password fields after a successful submit | `useEffect`, when not to use |
| `app/(dashboard)/dashboard/DashboardShell.tsx:42` | `setIsSidebarOpen(!isSidebarOpen)` | functional updater |
| `components/password/PasswordGuidance.tsx:32` | `useMemo` on a cheap calculation | `useMemo`, when worth it |

## Decisions to confirm

1. My recommendations; change any before work starts
   1.1. **Remove the `useMemo`.** The agent suggested keeping it, without a measurement. I measured 0.2–2.2 ms per estimate on this machine, too little to justify it. Slower phones will take longer.
   1.2. **Keep `isPaused`, `isHovered` and `isFocused` as three `useState` calls.** They change independently. Clarify that "3+ related values" means values that change together.
   1.3. **Keep `useCarouselSelection` and `useAutoRotation`**, although each has one caller. They have clear purposes, and inlining them would exceed the 50-line function limit. `CLAUDE.md` already allows single-use hooks beside their component.
   1.4. **No optimistic updates.** `useOptimistic` would change the user experience.
   1.5. **No new dependencies.**

## Steps

2. Fix the rule file, `.claude/rules/react/hooks.md`
   2.1. Record 1.2 and 1.3, which resolve its "clear purpose" versus "single caller" contradiction.
   2.2. Set `exhaustive-deps` and `set-state-in-effect` to `error` in its lint section, and drop the "treat warnings as errors" line.
   2.3. Name `useActionState` only; `useFormState` is its deprecated name.
   2.4. Add an "Enforcement" section, as in `react/coding-style.md`.
   2.5. Verify: nothing contradicts `CLAUDE.md` or `react/coding-style.md`.
3. Add the missing behavior tests, which must pass on the current code
   3.1. `tests/password-forms.test.tsx`: a malformed token shows `invalidLink` and keeps submit disabled; a hash change after mount is picked up.
   3.2. `tests/carousel.test.tsx`: give the Embla mock working `on`/`off`. Cover a `select` event moving the current dot, rotation after 10 seconds, no rotation while the page is hidden or the carousel is hovered or focused, and a live change to reduced motion. Use fake timers.
   3.3. New `tests/dashboard-shell.test.tsx`: the toggle opens, then closes, the sidebar.
4. Add the guards and watch them fail
   4.1. In `eslint.config.mjs`, set `react-hooks/exhaustive-deps` and `react-hooks/set-state-in-effect` to `error`, replacing the "existing code" exception.
   4.2. Add `no-restricted-syntax` selectors that reject:
       4.2.1. `hashchange`, `popstate`, `visibilitychange`, `online`, `offline` or `storage` listeners inside `useEffect`;
       4.2.2. `matchMedia` inside `useEffect`;
       4.2.3. `setX(!x)` toggles.
   4.3. A later config block replaces a rule's options, so add the selectors to the existing `.tsx` block and to a new `hooks/**/*.ts` block that repeats `sourceSyntax`.
   4.4. Add `tests/react-hooks.test.mjs`, following `tests/react-style.test.mjs`: rejected and allowed snippets, plus a scan requiring a reason (`-- why`) on any `eslint-disable` of a `react-hooks` rule.
   4.5. Expected failures: 5 lint errors, in `DashboardShell` (1), `CompleteSignupForm` (1) and the carousel (3). The security page and the `useMemo` are not detectable by lint.
5. Fix the code
   5.1. **`CompleteSignupForm.tsx`:** a module-level `subscribeToHash`, and `useSyncExternalStore` with a server value of `null`. This keeps the current server render.
   5.2. **Carousel, `useAutoRotation`:** two `useSyncExternalStore` reads with module-level subscribe functions. Server values stay as today: reduced motion `true`, page visible `false`. The timer effect is unchanged.
   5.3. **Carousel, `useCarouselSelection`:** read the selected index and the slide count through `useSyncExternalStore`, sharing one `select`/`reInit` subscription. Keep that subscribe function in `useCallback`, because its identity controls resubscription.
   5.4. **`security/page.tsx`:** wrap `updatePassword` inside `useActionState`, as `hooks/use-revalidating-action.ts` does, and clear both fields on success. Use `startTransition` after the `await`, so the fields clear together with the success message. Keep the component within 50 lines.
   5.5. **`DashboardShell.tsx`:** `setIsSidebarOpen((isOpen) => !isOpen)`.
   5.6. **`PasswordGuidance.tsx`:** call `estimatePasswordStrength(password)` directly.
6. Update the docs
   6.1. `CLAUDE.md`: the new hook rules and `tests/react-hooks.test.mjs`, under "Hooks".
   6.2. `AGENTS.md`: the lint summary under "Operations and validation".
   6.3. Record the results in this plan.

## Verification

7. Checks
   7.1. After each step: `pnpm lint` and the related tests.
   7.2. At the end: `pnpm lint` (0 errors, and only the 2 warnings unrelated to hooks), `pnpm test` and `pnpm build`.
   7.3. `pnpm test:e2e` with Mailpit and `TEST_DATABASE_URL` on the local `saas_test` database, never the `.env` one. It covers the signup link, carousel rotation and reduced motion.
   7.4. In the browser: no hydration warnings on `/complete-sign-up` and `/dashboard`, and the password fields clear after a change.
   7.5. Review the final diff for unintended behavior changes.

## Enforced by review only

8. Lint cannot reliably judge these: derived state or resets hidden behind a custom hook's setters, whether memoization is justified, when to extract a hook or use `useReducer`, and other non-functional updates such as `setCount(count + 1)`.

## Not included

9. Two lint warnings unrelated to hooks: the unused `AvatarImage` import in `team/page.tsx`, and the anonymous export in `postcss.config.mjs`.

## Results

10. As measured on 2026-12-29:
    10.1. `pnpm lint` (0 errors, the 2 unrelated warnings), `pnpm test` (461 passed, with the local database), `pnpm build`, and `pnpm test:e2e` (24 passed).
    10.2. The new behavior tests passed on the old code and on the new code. The guards reported the 5 expected errors before the fixes.
    10.3. A temporary browser test found no hydration errors on the signup, welcome and security pages, and confirmed that the password fields clear after a change.
