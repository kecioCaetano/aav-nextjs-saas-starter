# Apply React coding-style rules across the codebase

**Status:** Done (2026-12-28). Branch `ref/react-coding-style`.

## Context

`.claude/rules/react/coding-style.md` is only partly followed and mostly not checked. The goal is to fix the violations, amend the rule where it conflicts with the project, and add lint rules and tests so the code stays compliant. Behavior and appearance must not change.

An audit covered 43 `.tsx` files, 5 hooks and 7 component tests. Violation counts marked "lint" come from dry runs of the ESLint rule; the others come from reading the code.

**Already compliant:** `.tsx`/`.ts` extensions in source, hook names, `type` props, destructured props, implicit return types, `"use client"` on line 1, rules of hooks, no derived-state duplication, no class components.

## Decisions

1. Owner's decisions
   1.1. **File names:** PascalCase, except `components/ui/` (shadcn), Next.js route files, and hooks, which stay kebab-case.
   1.2. **Layout:** keep feature folders and tests in `tests/`; fix the rule file to say so.
   1.3. **Component tests:** convert `.test.jsx` to `.test.tsx`.
   1.4. **Booleans:** rename our own props, state and variables; keep `disabled`, `asChild` and `inset`, which mirror HTML, Radix and shadcn.
2. Assumptions (change any of these before work starts)
   2.1. **Exports:** named. The rule says "default export" but its example uses a named one, and only 2 components use defaults. Route files keep the default export Next.js requires.
   2.2. **Ternaries:** a short one-line ternary in JSX is allowed; nested and multi-line ones are extracted.
   2.3. **Type imports:** separate `import type` statements become mandatory in React files.
   2.4. **No new dependencies:** the plugins needed already come with `eslint-config-next`.

## Steps

3. Fix the rule file, `.claude/rules/react/coding-style.md`
   3.1. **File Layout per Component:** replace the one-folder-per-component example with feature folders (`components/team/InviteForm.tsx`), tests in `tests/`, and no `index.ts`. Reference `web/coding-style.md`.
   3.2. **Naming:** require named exports, and list the file-name exceptions from 1.1 and the boolean exceptions from 1.4.
   3.3. **File Extensions:** say component tests are `tests/*.test.tsx`.
   3.4. **Hooks Discipline:** allow one-line hooks that are the single access point to shared server state (`useUser`, `useTeam`), as `CLAUDE.md` requires.
   3.5. **JSX and Imports:** record 2.2 and 2.3.
   3.6. Verify: no statement in the file contradicts `CLAUDE.md`, `web/coding-style.md` or the code.
4. Write the guards first, and watch them fail
   4.1. Add these to `eslint.config.mjs`, as errors, for React files:

   | Rule | Violations now |
   |---|---|
   | `react/self-closing-comp` | 3 (lint) |
   | `react/jsx-no-leaked-render` (`ternary`, `coerce`) | 17 (lint) |
   | `react/boolean-prop-naming`, allowing the names in 1.4 | `pending` and `dashboard` props |
   | `no-nested-ternary` | 5 (lint) |
   | `import/order`, React first, `@/**` as internal | 31 (lint) |
   | `@typescript-eslint/consistent-type-imports` and `import/consistent-type-specifier-style` (`prefer-top-level`) | 14 (lint) |
   | `react/jsx-filename-extension` (`.tsx`) | 7 (lint) |
   | `react/destructuring-assignment` | 0 (lint) |
   | `import/no-default-export`, except route files | 2 |
   | `no-restricted-syntax`: React class components | 0 |
   | `no-restricted-syntax`: block-body arrow functions inside JSX | 2 |

   4.2. A later config block replaces a rule's options, so add the two new selectors to the existing `.tsx` block beside `sourceSyntax`, `inlineProps` and `directServerRead`.
   4.3. Add `tests/react-style.test.mjs`, following `tests/typescript-style.test.mjs` (rejected and allowed snippets) and `tests/web-style.test.mjs` (file scans). The scans check:
       4.3.1. component files are PascalCase and export a component of the same name;
       4.3.2. `"use client"` is on line 1;
       4.3.3. `"use server"` files import no client module;
       4.3.4. each `XContext` has an `XProvider` and a `useX`.
5. Apply the automatic fixes
   5.1. Run `eslint --fix` for self-closing tags, import order and type imports only, then read the diff.
   5.2. Keep the stylesheet import in `app/layout.tsx` where it is.
   5.3. Merge the two `react` imports in `app/(dashboard)/dashboard/team/page.tsx`.
6. Rename the 18 component files with `git mv`, and update imports and tests
   6.1. Pattern: the file takes the component's name, such as `components/team/invite-form.tsx` → `InviteForm.tsx` and `components/preferences/modeToggle.tsx` → `ModeToggle.tsx`.
   6.2. Names that change by more than case:
       6.2.1. `app/(login)/complete-sign-up/signup-form.tsx` → `CompleteSignupForm.tsx`
       6.2.2. `src/font-scale/provider.tsx` → `FontScaleProvider.tsx`
   6.3. Make `FontScaleSwitcher` and `LanguageSwitcher` named exports.
   6.4. Some renames change only letter case, so a macOS or Windows checkout may need a fresh switch of branch.
7. Rename booleans
   7.1. `pending` → `isPending` in `Login.tsx`, `CompleteSignupForm.tsx` and `SubmitButton.tsx`.
   7.2. Delete the `dashboard` prop of `WelcomeContent.tsx`, which nothing passed, instead of renaming it.
   7.3. Carousel: `isPaused`, `isHovered`, `isFocused`, `isSuspended`, `isPageVisible`, `hasReducedMotion`, and `showPause` → `canPause`.
   7.4. `visible` → `isVisible` in `PasswordInput.tsx`; `isLengthValid` and `hasMatch` in `PasswordGuidance.tsx`.
8. Complete the two contexts
   8.1. `Sidebar.tsx`: add `NavigateProvider` and `useNavigate`.
   8.2. `DashboardWelcomeCarousel.tsx`: add `CarouselProvider`; `useCarousel` exists.
9. Clean up JSX
   9.1. Make the 17 `&&` conditions explicit booleans, such as `{!!state.error && ...}`. Most test strings.
   9.2. Extract nested ternaries in `SubscriptionCard.tsx`, `Login.tsx` and `pricing/page.tsx`.
   9.3. Extract multi-line logic to a const, function or small component: the `onBlur` in the carousel, the `map` callback in `ActivityList.tsx`, member initials in `team/page.tsx`, the repeated error check in `CompleteSignupForm.tsx`, the meter in `PasswordGuidance.tsx`, and multi-line class ternaries in `Sidebar.tsx`, `DashboardShell.tsx`, `WelcomeContent.tsx` and the carousel.
   9.4. Remove wrapper `div`s only where layout stays the same. Candidates: `SubscriptionCard.tsx`, `DashboardShell.tsx`, `team/page.tsx` and `Login.tsx`.
   9.5. Keep functions within the 50-line lint limit.
10. Remove `"use client"` from `SubscriptionCard.tsx`, `InviteForm.tsx` and `PasswordGuidance.tsx`
    10.1. They use no state, effects, refs or browser APIs, and only client files import them. Keep the directive on Radix wrappers and context providers.
11. Convert the 7 component tests to `.test.tsx`
    11.1. Type mocks and helpers without `any`. `pnpm build` will now type-check them.
12. Update the docs
    12.1. `CLAUDE.md`: component test extension, file naming, named exports, and the new guard test.
    12.2. `AGENTS.md`: the lint summary under "Operations and validation".

## Verification

13. Before step 4, record a baseline: test results, plus light and dark screenshots of the affected pages.
14. After each step, run `pnpm lint` and the related tests.
15. At the end:
    15.1. `pnpm lint` (0 errors), `pnpm test` and `pnpm build`.
    15.2. `pnpm test:e2e`, with `TEST_DATABASE_URL` on the local `saas_test` database and Mailpit running; never the `.env` database.
    15.3. Compare screenshots with the baseline for sign-in, sign-up, home, welcome, team, general, security and activity. Pricing needs Stripe credentials.
    15.4. Review the diff for unintended behavior changes.

## Enforced by review only

16. ESLint and tests cannot judge these reliably: boolean state and variable names (needs typed linting), needless wrappers, one-line hooks, whether `"use client"` is needed, whether multi-line logic should be extracted, and server-only re-exports.

## Not included

17. Found during the audit, left alone unless you ask:
    17.1. Nothing imports `components/ui/dropdown-menu.tsx` or `radio-group.tsx`.
    17.2. `security/page.tsx` resets password state in an effect, which is a `hooks.md` matter and already a lint warning.

## Results

18. As measured on 2026-12-28:
    18.1. `pnpm lint` (0 errors, 3 earlier warnings), `pnpm test` (440 passed, with the local database), `pnpm build`, and `pnpm test:e2e` (24 passed).
    18.2. The DOM and element boxes of 14 page states, in light and dark, were compared before and after. The differences were the removed wrapper elements, the `display` value of one hidden label, and the width of random test emails.
    18.3. The pricing page was not compared (needs Stripe).
