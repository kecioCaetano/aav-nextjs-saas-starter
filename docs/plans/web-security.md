# Enforce `.claude/rules/web/security.md`

## 1. Context

1.1. The code already follows most of the rule file, but several rules have no check that would catch a later regression. For example, deleting `Permissions-Policy` passes every test, and the browser spec that catches CSP violations never runs in CI.

1.2. Goal: every applicable rule is met, and an automated check in CI fails when someone breaks it.

1.3. Decisions made by the user:
   1.3.1. HSTS: add `includeSubDomains`, not `preload`.
   1.3.2. CI: run the security-headers browser spec only.
   1.3.3. No honeypot: the rate limits and signup cooldown are the light anti-abuse control.
   1.3.4. Dependency audit: unchanged (each push and pull request, plus weekly Dependabot).

## 2. Current state

| Rule | Code | Gap to close |
|---|---|---|
| Nonce-based CSP | Met | Tests check only parts of the policy; page coverage and dynamic rendering are unguarded |
| XSS prevention | Met, no HTML sinks found | Lint misses `document.write`, `srcDoc`, `DOMParser`, `javascript:` URLs and `dangerouslySetInnerHTML` on components |
| Third-party scripts | None used | Nothing rejects a new external script, iframe or stylesheet before runtime |
| Headers | HSTS lacks `includeSubDomains` | Only HSTS has an exact unit test |
| CSRF | Met (Next's Origin check, `SameSite=Lax`) | Nothing rejects `allowedOrigins`, or a cookie-authenticated POST route |
| Rate limiting | Met | The test accepts any mention of a policy, even an unused one |
| Client and server validation | Three inputs lack `maxLength` | No parity check |

The latest CI build on `main` renders every page per request, so nonces work in production today.

## 3. Phase 1: Headers and CSP

3.1. `tests/security-headers.test.mjs`, written first:
   3.1.1. Compare the whole `securityHeaders('production')` list, including the exact policy string, with the expected value. This replaces the narrower HSTS value check.
   3.1.2. Load `next.config.ts` and assert that `headers()` applies that list to `/:path*`, that `/complete-sign-up` keeps its stricter values, and that `serverActions.allowedOrigins` is unset.
   3.1.3. Assert that the `proxy.ts` matcher covers page paths and skips only `api`, `_next/static`, `_next/image` and `favicon.ico`.
   3.1.4. Assert that the session cookie refreshed by `proxy()` is `HttpOnly`, `Secure` and `SameSite=Lax`.

3.2. `lib/security-headers.ts`: change HSTS to `max-age=31536000; includeSubDomains`.

3.3. `tests/e2e/security-headers.spec.mjs`: check `Permissions-Policy` on `/`, and all headers on the signed-out `/dashboard` redirect (`maxRedirects: 0`).

## 4. Phase 2: XSS and third-party content

4.1. Add one failing snippet per case to the lint table in `tests/security-style.test.mjs`, then change `eslint.config.mjs`:
   4.1.1. Extend `unsafeProperties` with `document.write`, `document.writeln`, `createContextualFragment`, `parseFromString`, `setHTMLUnsafe` and `srcdoc`.
   4.1.2. Set `react/no-danger` to cover components (`customComponentNames: ['*']`) and enable `no-script-url`.
   4.1.3. Add to the shared `sourceSyntax`: a `dangerouslySetInnerHTML` object key, the `srcDoc` prop, the JSX elements `script`, `iframe`, `object`, `embed`, `link` and `base`, and imports of `next/script` and `@next/third-parties`.

4.2. New selectors must go in `sourceSyntax`, because a later ESLint block replaces a rule's options instead of adding to them.

4.3. In `tests/security-style.test.mjs`, reject `@import` or `url()` pointing at `http:`, `https:` or `//` in any CSS file.

4.4. The lint message tells the author what an external script needs: async loading, SRI and a CSP entry.

## 5. Phase 3: Forms

5.1. Add a selector to the `.tsx` block of `eslint.config.mjs` requiring `maxLength` on `input`, `Input` and `PasswordInput`, except hidden inputs and wrappers that spread props. Test it first; it should then fail on exactly the three fields below.

5.2. Add `EMAIL_MAX_LENGTH` (255) and `NAME_MAX_LENGTH` (100) to `lib/auth/constants.ts`. Use them in `app/(login)/schemas.ts` and in these inputs:
   5.2.1. Name and email in `app/(dashboard)/dashboard/general/page.tsx`.
   5.2.2. Invite email in `components/team/InviteForm.tsx`.
   5.2.3. Email in `app/(login)/Login.tsx`, replacing the literal 255.

5.3. Tighten the endpoint inventory in `tests/security-style.test.mjs`:
   5.3.1. The policy must be passed to a wrapper, `apiRoute`, `enforceRateLimit` or `isRateLimited`, not just mentioned.
   5.3.2. Every non-GET route must have `access: 'signature'`, because route handlers get no Origin check.

## 6. Phase 4: CI

6.1. `.github/workflows/ci.yml`, after the build: fail if `.next/prerender-manifest.json` lists any page besides Next's own `/_global-error` and the favicon. A prerendered page would have scripts without a nonce. Also correct the outdated comment saying `/pricing` is prerendered.

6.2. Add a separate `browser` job so it runs beside the existing one:
   6.2.1. PostgreSQL and Mailpit services, with Mailpit on ports 31180 (HTTP) and 31125 (SMTP).
   6.2.2. `pnpm exec playwright install --with-deps chromium`, then `pnpm test:e2e security-headers`.

## 7. Phase 5: Documentation

7.1. `AGENTS.md`: update the HSTS entry, and record that signup deliberately has no honeypot.

7.2. `CLAUDE.md`: add the new guards to the security, endpoint and command notes, briefly.

7.3. `.claude/rules/web/security.md` stays unchanged.

## 8. Not included

8.1. `preload`, a honeypot, a scheduled audit, SRI tooling and an HTML sanitizer.

8.2. `style-src 'unsafe-inline'`: the rule allows it.

8.3. `/pricing` in the browser spec: it needs a real Stripe key, and the browser tests use a placeholder.

8.4. Trimming blank names on the server: a behaviour change unrelated to these rules.

## 9. Before deploying

9.1. **Confirm that every subdomain of the production host serves HTTPS.** With `includeSubDomains`, a browser that has visited the app refuses plain HTTP on all of them for a year, and removing the setting later does not reach those browsers until they visit again.

9.2. `.claude/rules/common/code-review.md` calls for a security review of changes like these. The security-reviewer agent is parked, so I will ask before using it.

## 10. Verification

10.1. For each new check, see it fail first, then pass.

10.2. Run `pnpm lint`, `pnpm test` and `pnpm build`; the build's route table must show every page as dynamic (`ƒ`).

10.3. Run `pnpm test:e2e security-headers` against the local `saas_test` database with Mailpit. Never use the database in `.env`, which is remote.

10.4. Start the production build with `NODE_ENV=production` against `saas_test`, and check with `curl -I` that `/`, `/api/user` and `/dashboard` send every header.

10.5. Commit by phase on `ref/web-security`, push, open one draft pull request, and confirm that both CI jobs pass.
