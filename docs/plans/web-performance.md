# Enforce `.claude/rules/web/performance.md`

## 1. Context

1.1. The rule sets targets for load timings, JS and CSS size, loading order, images, fonts and animation. Nothing in the repository measures or guards most of them.

1.2. The code-explorer audit and a measurement of the last production build in the main checkout found these problems:
   1.2.1. **Password pages load over 1,000 kB of JS** (limit 300 kB). `lib/auth/password-strength.ts` imports the zxcvbn dictionaries statically, which makes one 844 kB chunk.
   1.2.2. **The landing page loads up to 181 kB of JS** (limit 150 kB). React and Next take 130 kB of it.
   1.2.3. **The fallback font is dropped.** The `body` rule in `styles/typography.css` replaces the font list from `next/font`, so text can shift when Manrope arrives.
   1.2.4. **Some content can shift after load:** carousel controls, team page placeholders, and the header's Sign Up button.
   1.2.5. **The hero images** use the deprecated `priority` and lack `fetchPriority="high"`.
   1.2.6. **The pricing page shows nothing until Stripe answers.**

1.3. Goal: fix these, and make lint, tests or CI fail when the rule is broken.

1.4. Decisions made by the user:
   1.4.1. Landing page: make the cheap cuts, lock the resulting size in CI, and record any remaining gap.
   1.4.2. Timings: only CLS blocks CI. LCP, FCP, TBT and approximate INP are printed.

1.5. Assumptions:
   1.5.1. Sizes are gzipped, with 1 kB = 1,024 bytes.
   1.5.2. "Compositor-friendly" keeps the meaning already in `tests/web-style.test.mjs`: color and shadow transitions are allowed, layout properties are not.
   1.5.3. The dashboard carousel's first image counts as hero media.

## 2. Coverage

| Rule section | Today | Phase |
|---|---|---|
| Core Web Vitals | Not measured; known shift risks | 1, 3 |
| JS budget | Password pages and landing page over; other pages 180–197 kB | 1, 2, 4 |
| CSS budget | About 10 kB on every page | 1 (guard) |
| Microsite budget | Not applicable | None |
| Loading strategy | Only zxcvbn breaks it; one small stylesheet, so no critical CSS to inline | 2 |
| Images | Dimensions and WebP comply; hero props do not | 3, 5 |
| Fonts | One family, Latin subset, `swap`, preloaded; fallback dropped | 3, 5 |
| Animation | Complies; the test does not scan every folder | 5 |
| Third-party scripts | None; already blocked by lint and the CSP | None |

## 3. Phase 0: Base

3.1. Run lint, tests and build for a baseline.

3.2. Commit this plan (`docs/plans/web-performance.md`).

## 4. Phase 1: Measure in a production build

4.1. Written first, so the later phases start from failing checks. The current E2E setup runs `next dev`, which cannot measure sizes.

4.2. Add `pnpm test:performance`. It reuses the isolated schema setup and cleanup in `tests/e2e/run.mjs`, then runs `next build` and `next start` through its own Playwright config:
   4.2.1. The server gets placeholder values that pass `lib/required-env.ts` (`https://` `BASE_URL`, a 32-character `AUTH_SECRET`, Stripe and Resend placeholders).
   4.2.2. Mailpit is rejected in production, so the spec inserts a Leader account and team in the test schema and signs in through the form.

4.3. Add `tests/performance/budgets.spec.mjs`:
   4.3.1. **Sizes, blocking:** open each route in a fresh browser context and add up the gzipped JS and CSS it loads. Limits: 150/30 kB for `/`, 300/50 kB for the rest.
   4.3.2. **CLS, blocking:** below 0.1 on each route, at mobile and desktop widths, including the late data on the team page.
   4.3.3. **LCP, FCP, TBT and approximate INP, printed only:** fixed CPU and network throttling. INP comes from typing in the password form and using the header controls.

4.4. `/pricing` needs a real Stripe key, so it is left out of the spec. It shares the landing page's layout.

4.5. Run the spec in the CI `browser` job. Until phase 4, only the known failures are expected.

## 5. Phase 2: Load the strength estimator on demand

5.1. `components/password/PasswordGuidance.tsx` loads `lib/auth/password-strength.ts` with `import()` when the password is first non-empty. It shows "Not rated" until then, and if the download fails.

5.2. Keep the loading logic in a hook next to the component, since only it uses it. Follow the hook rules (no state set synchronously in an effect).

5.3. `password-strength.ts` does not change, so its tests stay valid. In `tests/password-forms.test.tsx`, first add cases for the loading and failed states.

5.4. Lint: reject static imports of `@zxcvbn-ts/*` and `lib/auth/password-strength` in client code. Exempt `password-strength.ts`, `lib/auth/password.ts` (server) and tests.

## 6. Phase 3: Layout shift, hero images and slow pricing

6.1. **Font:** delete the `body` `font-family` rule in `styles/typography.css`.

6.2. **Carousel** (`components/welcome/DashboardWelcomeCarousel.tsx`): use the real slide count (3) before Embla starts, and keep the pause button's space with `invisible` while it is unavailable.

6.3. **Team page** (`app/(dashboard)/dashboard/team/page.tsx`): replace the fixed-height placeholders with the same structure as the loaded cards. The number of members is unknown in advance, so a large team still grows; the CLS check decides whether more is needed.

6.4. **Header** (`app/(dashboard)/layout.tsx`): give the fallback the Sign Up button's size. The label's width depends on the language, so render the button itself as `invisible`.

6.5. **Hero images** (`WelcomeContent.tsx`, `DashboardWelcomeCarousel.tsx`): replace `priority` with `preload`, `loading="eager"` and `fetchPriority="high"`.

6.6. **Pricing:** add `app/(dashboard)/pricing/loading.tsx` with placeholder cards, so the page appears before Stripe answers.

## 7. Phase 4: Landing page size

7.1. Turn on next-intl's `messages.precompile` in `next.config.ts`. It compiles the translations at build time and drops the message parser from the browser (the i18n chunk is 11.8 kB). It is an experimental option, so keep it only if all three languages, plurals and signup emails still work.

7.2. Make `app/(dashboard)/layout.tsx` a Server Component and move `UserLink` to its own client file. I expect a small saving, because the switchers, `next/image` and `next/link` still load.

7.3. Measure after each step, and undo a step that saves nothing.

7.4. If `/` is still above 150 kB, set its limit in the spec to the measured size plus 2 kB, with a comment that gives the 150 kB target. SWR (3.9 kB) and tailwind-merge (about 9 kB) stay.

## 8. Phase 5: Static guards

8.1. **ESLint** (`eslint.config.mjs`, in the `.tsx` block beside `unlimitedInput`): reject the `priority` prop on images, `<img>`, and `scroll` or `resize` listeners.

8.2. **Vitest** (new `tests/web-performance.test.mjs`, in the style of `web-style.test.mjs` and `react-patterns.test.mjs`):
   8.2.1. The lint rules above reject bad snippets and accept good ones.
   8.2.2. No `font-family` in `styles/`; `next/font` only in `app/layout.tsx`, with at most two families.
   8.2.3. Files in `public/` stay under a size limit set just above today's largest.
   8.2.4. No `will-change` left on permanently, and no `@keyframes` on layout properties.

8.3. Extend the transition check in `web-style.test.mjs` to `src/`, `hooks/` and `styles/`.

## 9. Phase 6: Documentation

9.1. `CLAUDE.md`: the new command, the budgets, and the on-demand estimator.

9.2. `AGENTS.md`: the landing page gap if one remains, and the timings that are only reported.

## 10. Verification

10.1. After each phase: `pnpm lint`, `pnpm test` and `pnpm build`, then one commit.

10.2. After phases 2 to 4: `pnpm test:performance` against the local `saas_test` database, never the remote one in `.env`. Compare sizes and CLS with the baseline.

10.3. At the end: the full `pnpm test:e2e` with Mailpit. It covers the strength meter, carousel, languages, signup emails and Content Security Policy.

10.4. Check each new guard by breaking its rule once and seeing it fail.

10.5. By hand, on a slow connection: type a password before the estimator arrives, and watch the header, carousel and team page load.

## 11. Unused files and exclusions

11.1. Remove the unused files `public/images/goldenJunk.svg`, `components/ui/dropdown-menu.tsx` and `components/ui/radio-group.tsx`, in their own commit during phase 5. Before deleting, search again for references to them.

11.2. The logos stay lazy: loading them eagerly would download both theme versions.
