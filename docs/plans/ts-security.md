# Enforce `.claude/rules/typescript/security.md`

## 1. Context

1.1. The rule has three parts: never hardcode secrets, read them from environment variables, and throw a clear error when a required one is missing.

1.2. The code mostly complies: no live secret was found in tracked files, and no provider key of yours in git history. There is one violation, and several ways to break the rule without any check noticing.

1.3. Goal: fix the violation, and make lint or tests fail when someone breaks the rule.

1.4. Decisions made by the user:
   1.4.1. Secret detection is a Vitest scan, with no new dependency.
   1.4.2. Fast-forward the branch to `origin/main` first.
   1.4.3. Include four extras: ignoring `.env.*`, rejecting blank values, `.env.example`, and safe script error logs.

## 2. Gaps

| Rule | Gap | Evidence | Phase |
|---|---|---|---|
| Clear error when missing | `process.env.POSTGRES_URL!` | `drizzle.config.ts:8`; every root config is exempt from lint | 1 |
| Clear error when missing | Whitespace counts as a value; 32 spaces pass as `AUTH_SECRET` | `lib/env.ts:15`, `lib/required-env.ts` | 1 |
| Environment variables only | `import { env } from 'node:process'`, `import * as p from 'process'` and `globalThis.process.env` pass lint | Confirmed by running ESLint | 2 |
| No hardcoded secrets | Nothing in the repo detects one. GitHub push protection is on, but does not cover generic secrets | ESLint accepted a fake `sk-proj-…` key | 3 |
| No hardcoded secrets | `.env.production`, `.env.test` and `.env.bak` are not ignored, and the repository is public | `.gitignore:32,44` | 4 |
| Supporting | No `.env.example`; scripts print whole error objects | `lib/db/seed.ts`, `lib/db/setup.ts` | 4, 5 |

## 3. Phase 0: Base

3.1. `git merge --ff-only origin/main`; run `pnpm install --frozen-lockfile` only if the lockfile changed.

3.2. Commit this plan (`docs/plans/ts-security.md`).

3.3. Run lint, tests and build for a baseline.

## 4. Phase 1: Clear errors for missing settings

4.1. `drizzle.config.ts`: use `requireEnv('POSTGRES_URL')`, imported by relative path from `./lib/env`.
   4.1.1. Side effect: `pnpm db:generate` will also need `POSTGRES_URL`. drizzle-kit bundles `dotenv`; confirm that it loads `.env` before the config.

4.2. `eslint.config.mjs`: replace the `*.config.{ts,mjs}` exemption with `next.config.ts` and `playwright.config.mjs`, the only two that still need it.

4.3. `requireEnv`: treat a whitespace-only value as missing. Return other values unchanged, so existing secrets keep working.

4.4. `lib/required-env.ts`: measure the length of `AUTH_SECRET` without surrounding whitespace.

4.5. Tests: `requireEnv` in a new `tests/env.test.mjs`; the 32-space case in `tests/required-env.test.mjs`.

## 5. Phase 2: Close the lint bypasses

5.1. Add failing snippets to the lint table in `tests/security-style.test.mjs`, then change the security block of `eslint.config.mjs`:
   5.1.1. Core `no-restricted-imports` for `process` and `node:process`. It is a separate rule from the `@typescript-eslint` one already configured, so neither replaces the other.
   5.1.2. `globalThis.process` and `global.process`, added beside `directEnv` in `no-restricted-properties`.

5.2. Add a case proving that `drizzle.config.ts` may no longer read `process.env`.

## 6. Phase 3: Secret scan

6.1. New `tests/secrets.test.mjs`, reading the files listed by `git ls-files` (text files, without the lockfile):
   6.1.1. All files: Stripe, Resend, OpenAI, Anthropic, GitHub and AWS key shapes, private key blocks, and PostgreSQL URLs with a password.
   6.1.2. Source files outside `tests/`: a string literal of 8 or more characters assigned to a name containing `secret`, `password`, `token` or `apiKey`.

6.2. Accepted without listing: database URLs on `localhost`, `127.0.0.1` or a reserved `.test` host, and documentation placeholders (`user:password@`).

6.3. A short allow-list, each entry with its reason: the demo password in `lib/db/seed.ts` (local databases only) and the two placeholders in `playwright.config.mjs`. The test also fails on an entry that is no longer needed.

6.4. A failure reports the file, line and kind, **never the value**, because CI logs are public.

6.5. The scanner's own test samples are built by joining strings, so they trigger neither the scan nor GitHub push protection.

## 7. Phase 4: Environment files

7.1. `.gitignore`: replace `.env` and `.env*.local` with `.env*` and `!.env.example`.

7.2. `.env.example`: the six required settings, plus `EMAIL_TRANSPORT` and `MAILPIT_SMTP_PORT` for local mail. Secrets stay blank, so a forgotten one gives a clear error.

7.3. Test: `.env.example` lists every setting that `assertProductionEnv({})` reports as missing.

7.4. `README.md`: one line pointing to `.env.example`.

## 8. Phase 5: Script error logs

8.1. `lib/db/seed.ts`: use `logError` (`lib/log.ts`) in the final catch. It hides messages, so the "refuses non-local databases" explanation must be printed separately and stay visible.

8.2. `lib/db/setup.ts`: use `logError` in the final catch, which can receive Stripe CLI output. The two Docker catches stay: they hold no secret, and their output explains the failure.

## 9. Phase 6: Documentation

9.1. `CLAUDE.md`: extend the Settings note with the new guards, `.env.example` and the scan's allow-list.

9.2. `AGENTS.md`: update the operations notes. The rule file itself stays unchanged.

## 10. Not included

10.1. `const p = process; p.env`: also passes lint, but only deliberate evasion looks like that.

10.2. Gitleaks, pre-commit hooks and scanning git history in CI.

10.3. A check on `NEXT_PUBLIC_` names: none are used.

10.4. Checking `EMAIL_TRANSPORT` at startup: it is not a secret.

10.5. `lib/env.ts` says builds need no runtime secrets, yet CI gives the build a Stripe key. This is unrelated to the rule.

## 11. Verification

11.1. For each guard, see its test fail first, then pass.

11.2. Run `pnpm lint`, `pnpm test` with `TEST_DATABASE_URL` set to the local `saas_test`, and `pnpm build`.

11.3. Run `drizzle-kit check` with and without `POSTGRES_URL`: it works with it, and names the variable without it. Never run `db:migrate` or `db:seed` with the copied `.env`, which points at a remote database.

11.4. Run the seed with a made-up non-local address: it still explains the refusal, and prints no address.

11.5. Stage a temporary file with a fake key: the scan fails without printing it. Then remove the file.

11.6. `git check-ignore` matches `.env.production` and `.env.bak`, but not `.env.example`.

11.7. One commit per phase on `ref/ts-security`, then push, open one draft pull request, and confirm that CI passes.

11.8. The project rules call for a security review of changes like these. The security-reviewer agent is parked, so I will ask before using it.
