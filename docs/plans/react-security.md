# Enforce `.claude/rules/react/security.md`

## 1. Context

1.1. The rule covers eleven React security topics. Earlier work on the common, TypeScript and web security rules already enforces most of them.

1.2. The code-explorer audit found no exploitable violation. Two points don't follow the rule: dependency versions are ranges, and the reason for `style-src 'unsafe-inline'` is not documented. Some other topics comply today, but nothing would fail if someone broke them.

1.3. Goal: fix those two points, and make lint or tests fail when the rule is broken.

1.4. Decisions made by the user:
   1.4.1. Pin every dependency to an exact version.
   1.4.2. Keep sending the Stripe IDs in `/api/team`; they are identifiers, not secrets.

## 2. Coverage

| Rule section | Today | Phase |
|---|---|---|
| `dangerouslySetInnerHTML` | No usage. Lint misses a quoted key and an assignment | 1 |
| Unsafe URL schemes | No user-supplied URL reaches a link or redirect; `no-script-url` and the CSP are in place | None |
| `target="_blank"` | No usage, but `eslint-config-next` turns the lint rule off | 1 |
| Server Action validation | All endpoints comply. The inventory test checks access and rate limits, not input validation | 2 |
| Env var exposure | No public prefix. Nothing stops an `env` block in `next.config.ts`, which is exempt from the env lint rule | 2 |
| Authentication | Cookie flags and Origin check are tested. Nothing rejects `localStorage` / `sessionStorage` | 1 |
| CSP | Meets the minimum, pinned by tests. The `unsafe-inline` styles tradeoff is unexplained | 4 |
| Prototype pollution | Untrusted input goes through Zod | 2 (input check) |
| SSR template injection | No hand-built HTML; emails are plain text | None |
| Third-party components | CI has a frozen lockfile and `pnpm audit`; 41 of 49 versions are ranges | 3 |
| Source maps | Off by default, not pinned by a test | 2 |

## 3. Phase 0: Base

3.1. Run `pnpm install --frozen-lockfile` (the worktree has no `node_modules`), then lint and tests for a baseline.

3.2. Commit this plan (`docs/plans/react-security.md`).

## 4. Phase 1: Lint rules (`eslint.config.mjs`)

4.1. Add the failing cases to the `lint rules for security` table in `tests/security-style.test.mjs` first, then the rules.

4.2. `target="_blank"`: enable `react/jsx-no-target-blank` with `{ allowReferrer: false, forms: true }`, and set the top-level `settings.linkComponents: ['Link']` so that `next/link` is covered.
   4.2.1. It accepts `rel="noreferrer"` alone, because that implies `noopener`.
   4.2.2. Test `<a>` and `<Link>` without `rel` (rejected) and with `rel="noopener noreferrer"` (accepted).

4.3. Web storage: reject `localStorage` and `sessionStorage`.
   4.3.1. Bare names: `no-restricted-globals`. Repeat the entries in the existing `fetch` block, because a later block replaces a rule's options.
   4.3.2. `window.` and `globalThis.` forms: add them to `unsafeProperties`, which feeds `no-restricted-properties`.
   4.3.3. Test one file inside the `fetch` block (`components/`) and one outside it (`lib/`).

4.4. `dangerouslySetInnerHTML`: extend the existing `Property` selector to quoted keys, and add the name to `unsafeProperties` for assignments.

## 5. Phase 2: Guard tests

5.1. `tests/security-style.test.mjs`: give each `ENDPOINTS` entry an `input` field.
   5.1.1. `validated`: the source must contain a recognised check: `validatedAction(`, `validatedActionWithUser(`, `.safeParse(`, `isLocale(`, `isFontScale(`, `constructEvent(`, or the `session_id` format check in the checkout route.
   5.1.2. `none` (`signOut`, `customerPortalAction`, `GET /api/user`, `GET /api/team`): the source must not read form data, query parameters or a request body.
   5.1.3. Limit: like the existing access check, this matches text. It proves that a check is present, not that it covers every field.

5.2. `tests/security-headers.test.mjs`: assert that `nextConfig.env` is undefined and `nextConfig.productionBrowserSourceMaps` is falsy.

5.3. `tests/security-style.test.mjs`: assert that app sources and `.env.example` contain no `NEXT_PUBLIC_` name. A future public setting then needs a deliberate change to this test.

5.4. The code already complies, so prove each new guard by breaking it temporarily (for example, removing a `safeParse`) and seeing it fail.

## 6. Phase 3: Exact versions

6.1. `package.json`: replace each `^` range with the version now resolved in `pnpm-lock.yaml`. No package is upgraded.

6.2. `pnpm-workspace.yaml`: add `saveExact: true`, so `pnpm add` keeps writing exact versions. Leave the two `overrides` as ranges: they are minimum versions for security fixes.

6.3. Run `pnpm install --lockfile-only`. The lockfile diff must change only `specifier` lines (and no resolved version).

6.4. Add a test to `tests/security-style.test.mjs` that rejects any dependency that is not an exact version. Write it first and see it fail.

## 7. Phase 4: Documentation

7.1. `lib/security-headers.ts` and `AGENTS.md`: state why inline styles are allowed. Find out what needs them first (likely `style` attributes from Radix and the carousel), rather than guessing.

7.2. `CLAUDE.md`: add the storage, `target="_blank"`, endpoint `input` and exact-version rules to the existing entries.

## 8. Not included

8.1. A lint rule for dynamic `href` values or `redirect()`: every current value is a literal, an encoded query, a validated setting or a Stripe URL. A rule would only produce noise.

8.2. `.claude/rules/react/security.md` line 60 says React does not block `javascript:` URLs at runtime. The audit found that the installed React 19 does. I would leave your rule file unchanged unless you want it corrected.

## 9. Verification

9.1. `pnpm lint`, `pnpm test` and `pnpm build` pass, compared with the baseline. The build needs a `.env` in the worktree; without one, CI covers it.

9.2. `pnpm install --frozen-lockfile` and `pnpm audit --prod --audit-level high` pass, as in CI.

9.3. `pnpm test:e2e security-headers` passes against the local `saas_test` database, never the one in `.env`.

9.4. One commit per phase on `ref/react-security`. No push or pull request until you ask.
