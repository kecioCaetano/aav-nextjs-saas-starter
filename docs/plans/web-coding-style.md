# Apply web coding-style rules across the codebase

**Status:** Done (2026-12-25). Branch `ref/coding-style-web`, commit `c6ad55e`, [PR #5](https://github.com/kecioCaetano/aav-nextjs-saas-starter/pull/5) (open at the time of writing).

This record was written after the work, from the session's commands, the commit and the PR description.

## Context

`.claude/rules/web/coding-style.md` asks for feature-based file organization, design tokens as CSS custom properties, compositor-friendly animation, semantic HTML and consistent naming.

## Steps

1. **Baseline:** run the e2e tests against a throwaway local PostgreSQL (`.env` points to a remote database) and screenshot 10 pages in light and dark.
2. **File organization:** group components into `components/{welcome,preferences,password}/`; move CSS to `styles/{global,tokens,typography}.css`.
3. **Tokens:** remove duplicate definitions; replace repeated colors with `brand-*`, role (`text-heading`, `border-hairline`, ...) and status tokens of the same values.
4. **Motion:** remove `transition-all`; animate the password meter with `transform` instead of `width`.
5. **Semantics:** add `main`, `header` and labelled `nav`/`section` elements; make the sign-in/sign-up title an `h1`; add a screen-reader-only `h1` on pricing, with new keys in en/pt/es.
6. **Guard:** add `tests/web-style.test.mjs`.
7. **Docs:** update `AGENTS.md` and `CLAUDE.md`.

## Verification

As reported in PR #5:

- `pnpm lint` (0 errors), `pnpm test` (216 passed), `pnpm build`, `pnpm test:e2e` (16 passed).
- Computed colors, fonts and element boxes compared before and after on 10 pages, light and dark. The only differences were random test emails and the password meter's clipped bar.

## Visible differences

- The active carousel dot changes width instantly.

## Not covered

- The pricing page was not compared visually (needs Stripe).
