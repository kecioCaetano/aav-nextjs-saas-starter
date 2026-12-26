# Plan: enforce the TypeScript coding style across the codebase

## Context

`.claude/rules/typescript/coding-style.md` (which extends `common/coding-style.md`) is only partly enforced: lint covers `console.log` and size limits, while `any` is just a warning. CI runs lint, test and build, so turning rules into lint errors makes them stick. The findings below come from a read-only `code-explorer` audit; nothing was run, so counts are from reading and searching.

## Current state

| Rule | Violations in source | Enforcement |
|---|---|---|
| Return types on exports | 39 in `.ts`, 69 in `.tsx` (parameters: 0) | ESLint for `.ts` |
| Named props types | 35 components | ESLint selector |
| `enum` | 1 (`ActivityType`) | `erasableSyntaxOnly` |
| Repeated inline shapes | about 6 groups (estimate) | Review |
| `interface` vs `type` | 13 object aliases | Review |
| `any`, `React.FC`, untyped callbacks, `console.log`, mutation of shared data | 0 | ESLint |
| Zod boundaries and `z.infer` | 4 gaps, 5 hand-written input types | Partly ESLint, rest review |
| JSDoc in JS | 0 in source, 7 test helpers | Review |

## Decisions (recommended defaults)

1. Component return types stay implicit: `react/coding-style.md` is more specific and wins. The return-type rule applies to `**/*.ts` only.
2. `interface` vs `type` stays review-only: the React rule prefers `type` for closed props, and `SessionData` must stay a `type` for `SignJWT`.
3. `ActivityType` becomes an `as const` object with a same-named type; the column is plain `text`.
4. The four inline props types in `components/ui` get names; `React.ComponentProps<...>` usages stay.
5. No logging library is added; `console.error` and `console.warn` stay allowed.

## Phases

Each phase ends with `pnpm lint`, `pnpm test` and `pnpm build` passing, and grows a new `tests/typescript-style.test.mjs` (same approach as `tests/patterns-lint.test.mjs`: lint allowed and rejected snippets).

0. **Baseline:** run lint, test, build and e2e against the local `saas_test` database.
1. **Lock in what passes** (`eslint.config.mjs`):
   - `no-explicit-any` and `prefer-const`: `warn` to `error`.
   - Ban `React.FC` with `@typescript-eslint/no-restricted-types`.
   - `no-param-reassign` (`props: true`) and `no-var`.
   - Type the `.catch` in `lib/db/seed.ts:86` as `unknown`; fix the five `catch (error)` blocks in `lib/db/setup.ts` that drop the error. Optionally enforce the former with `use-unknown-in-catch-callback-variable` (needs typed linting, `projectService`).
2. **Name repeated shapes:**
   - Reuse `ActionState` (`lib/auth/middleware.ts`) in the security, general and team pages and `invite-form.tsx`.
   - Reuse `EmailMessage` (`lib/effect/services.ts`) in `auth-effects.ts`, and `PublicUser` in `lib/db/schema/saas.ts`.
   - Name the `'signin' | 'signup'` union in `login.tsx`.
   - Move the action schemas to a new `app/(login)/schemas.ts` (no `'use server'`) and derive the five input types with `z.infer`.
3. **Close Zod gaps** (tests first, behaviour changes):
   - `redirect`/`priceId` in `app/(login)/actions.ts`, `priceId` in `lib/payments/actions.ts`, `session_id` in the checkout route.
   - Environment variables: check lazily, not at import (CI has no `STRIPE_WEBHOOK_SECRET`).
   - Keep the Zod issue codes `translateValidationError` relies on. Coordinate with `docs/plans/security-review.md`, which covers the last two items.
   - Ban `formData.get(...) as ...` with `no-restricted-syntax`.
4. **Return types on the 39 `.ts` exports**, then enable `@typescript-eslint/explicit-module-boundary-types` as an error for `**/*.ts`.
   - Main files: `lib/db/queries.ts` (7), `lib/payments/stripe.ts` (5), the `app/(login)/*-effects.ts` files, `lib/auth/session.ts`, `lib/auth/middleware.ts`.
   - Effect exports: use named result types. Sign-in, sign-up and delete-account outcomes must stay narrowable (`?: undefined` members).
   - Watch the 50-line limit on `signUpEffect`.
5. **Named props for the 35 components** (`login.tsx`, security and team pages, `components/dashboard/sidebar.tsx`, ...), then add a `no-restricted-syntax` selector for inline type literals in component parameters.
   - A later flat-config block replaces a rule's options: any new block must repeat `restrictedDynamicImports` (and `rawResponses` where it applies).
6. **Replace the enum** in `lib/db/schema/saas.ts`, set `erasableSyntaxOnly: true` in `tsconfig.json`, update the `CLAUDE.md` sentence naming the enum. No migration needed.
7. **Docs:** update `CLAUDE.md` (lint rules list); `AGENTS.md` only if behaviour changed. Add JSDoc to the helpers in `tests/e2e/helpers.mjs` and `tests/migrate-schema.mjs`.

## Review-only items

`interface` vs `type`, repeated shapes, component return types, JSDoc, immutable updates and full boundary coverage.

## Separate issue (not part of this work)

`lib/payments/stripe.ts:183` casts `plan?.product` to `Stripe.Product` and reads `.name`. Webhooks normally send `product` as an ID string, so the stored plan name would likely be empty or stale after a plan change. Not reproduced; fix on its own with a test.

## Verification

- `pnpm lint`, `pnpm test`, `pnpm build` after each phase.
- `TEST_DATABASE_URL=<local saas_test> pnpm test:e2e` after phases 3, 5 and 6 (Mailpit running).
- `tests/typescript-style.test.mjs` proves each new rule rejects a violating snippet and accepts a valid one.
