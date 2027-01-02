# Apply web design-quality rules across the codebase

**Status:** Steps 0-6 and 8 done (2027-01-01) on branch `ref/web-design-quality`. Step 7 has the new look and the 14-day trial; the recommended plan, features, currency and header link are still open. Step 9 is done.

## Approved direction

- **Style:** Swiss/industrial: strong grid, heavy rules, square surfaces, 2px control corners.
- **Type:** Barlow Condensed 600 for headings, whose shapes come from road signs and license plates; Manrope for text.
- **Color:** steel neutrals; orange only for actions, `#c2410c` with white text in light mode and `#f97316` with dark text in dark mode; a dark steel "plate" with the logo's diagonal as texture.
- **Logo:** lettering redrawn as outlined shapes with the same cut corners as the P.
- **References:** license plates and road signs, equipment data plates, Swiss grid posters. Chosen by Claude from general knowledge; no specific works were collected.

## Context

`.claude/rules/web/design-quality.md` bans generic template-looking UI and asks every meaningful surface to show at least four of ten listed qualities. It also requires a style direction, palette, typefaces and references before frontend code is written.

The findings come from a read-only code survey by the code-explorer agent. Nothing was rendered, so items marked (screenshot) need a visual check. Contrast ratios are estimates.

## Survey findings

_As found before the work._ The UI is mostly stock shadcn gray with orange added, while the product is specific: junk yard and auto recycling management. No surface clearly reaches four qualities.

### Whole app

| Area | Finding |
|---|---|
| States | No `active:` state and no `motion-reduce` / `motion-safe` class anywhere. |
| Type | Manrope only (`app/layout.tsx`). The logo lettering is SVG text in Arial. |
| Dark mode | `--card` equals `--background` (`styles/tokens.css:48-51`), so cards have no depth. |
| Contrast | White on `brand-500` is about 2.9:1 and on `brand-600` about 3.6:1; small text needs 4.5:1. `text-success` is about 2.2:1 and `text-danger` about 3.7:1. |
| Tokens | No shadow, spacing or motion tokens. `--chart-*` and `--sidebar-*` are unused. |
| Primitives | `card`, `label` and `avatar` are stock; `button` and `input` nearly so; `accordion` is customized. |

### By surface

| Surface | Qualities | Main gaps |
|---|---|---|
| Landing (`components/welcome/WelcomeContent.tsx`) | 2-3 | Generic "Get started" button; the story band disappears in dark mode (`:138`); photos may be cropped badly (screenshot). |
| Marketing header (`app/(dashboard)/layout.tsx`) | 0 | Black "Sign Up" against orange hero buttons; no link to pricing or sign-in; no footer. |
| Dashboard home (`DashboardWelcomeCarousel.tsx`) | about 4 | Repeats the marketing story; 10px dots (`:246`); the only `h1` is hidden on other slides. |
| Shell and sidebar (`DashboardShell.tsx`, `Sidebar.tsx`) | 0-1 | Faint active item; the mobile drawer transition probably never runs; no backdrop or Escape to close. |
| Sign-in and sign-up (`app/(login)/Login.tsx`) | 1 | Generic auth template; conflicting focus rings; raw `text-green-600` (`:118`). |
| Complete sign-up (`app/(login)/complete-sign-up/`) | 0-1 | Title and button don't match sign-in. |
| Pricing (`app/(dashboard)/pricing/`) | 1 | Two identical columns; no recommended plan; starter feature text; hardcoded `$`; no link leads here. |
| Team (`dashboard/team/page.tsx`, `components/team/`) | 1 | Three identical cards; roles and plan status have no visual treatment. |
| General and security | 1 | "Delete account" looks like any other card; stray `bold` class (`security/page.tsx:238`). |
| Activity (`components/activity/ActivityList.tsx`) | 1 | Same orange bubble for every event; no dark variant; no date grouping. |
| Errors and 404 | - | Generic, but structure and accessibility are sound. |
| Preference controls (`components/preferences/`) | - | Separate neutral palette, blue focus rings, emoji flags. |
| Password widgets (`components/password/`) | - | Raw palette classes; orange means "Weak" but is also the action color. |
| Admin menus | - | Heading only; needs an honest empty state. |
| Email | - | Plain text; nothing to design. |

## Decisions needed

1. **Style direction.** Recommended: Swiss/industrial (strong grid, condensed headings, steel neutrals, orange only for actions), with archive-style touches on the landing page. Alternatives: editorial heritage, or neo-brutalist yard signage. Also needed: a small set of references.
2. **Brand.** Darker orange on buttons for contrast, a heading typeface, and redrawn logo lettering.
3. **Dashboard home.** Recommended: replace the carousel with a working home page that uses only data available today.
4. **Pricing.** Header link, recommended plan, real features and currency. The page shows Stripe's trial length or 7 days, but checkout sets 14 (`lib/payments/stripe.ts:76`): which is right?
5. **Landing page.** Copy in the three languages, and the rights to the three photos and to the Proler name and story.
6. **Tooling.** Add axe (accessibility checker) as a dev dependency; whether CI should run the full e2e suite.
7. **Scope.** Whether to replace the emoji flags and native selects, and whether the Admin menu placeholder stays visible to everyone.

### Answers (2027-01-01)

- Decision 3: the carousel is replaced by a home page with the plan, member count and recent activity.
- Decision 4: the trial is 14 days. The rest is open.
- Decision 5: the photos and story stay. The interface does not say "junk yard".
- Decision 6: axe checks every page except pricing in both themes, also in CI. The full e2e suite still runs only locally.
- No security-reviewer agent for step 5.

## Steps

Step 1 needs no decisions. Step 2 and later need decisions 1 and 2.

0. **Direction and baseline.** Record the approved direction, palette, typefaces and references here. Take baseline screenshots.
1. **Consistency fixes.** Replace raw palette classes; fix dark mode gaps, conflicting focus styles, the stray class, dot targets and the mobile drawer. Extend `tests/web-style.test.mjs` to ban raw palette classes. Files: preference controls, `ActivityList.tsx`, `PasswordGuidance.tsx`, `security/page.tsx`, `Login.tsx`, `DashboardWelcomeCarousel.tsx`, `Sidebar.tsx`, `tokens.css`. Risk: the sidebar test expects the `hidden` class.
2. **Foundations.** Color, type, radius, shadow and motion tokens, a reduced-motion default, and a contrast test for both themes. Files: `styles/`, `app/layout.tsx`, logo SVGs. Risk: every page changes at once; new font metrics can overflow at 125% text.
3. **Primitives.** Brand button variant, designed hover, focus and active states, card surfaces, accordion motion. Remove per-page overrides in the same step. Files: `components/ui/` and its users.
4. **Shells.** Marketing and auth headers, dashboard shell, sidebar, preference controls. Risk: e2e specs rely on native selects, tab order and the logo link name.
5. **Auth flows.** Sign-in, sign-up, complete sign-up, password components. Keep labels and behavior. Ask the user for the security-reviewer agent.
6. **Dashboard pages.** Team, general, security, activity, admin menus, errors, 404. Loading skeletons must keep the size of what replaces them.
7. **Pricing.** Needs Stripe test credentials; CI and the performance budgets don't cover it. Depends on decision 4.
8. **Landing page and dashboard home.** Depends on decisions 3 and 5.
9. **Cleanup and enforcement.** Remove the unused `HomePage` messages, add the remaining guards, update `AGENTS.md` and `CLAUDE.md`. Leave `todo.md` and `schema.md` alone.

## Constraints

- Landing page: JS budget 165 kB with about 163 kB used, so no motion library; CSS budget 30 kB. Layout shift stays below 0.1.
- At most two `next/font` families, set only in `app/layout.tsx`. Files in `public/` are at most 50 kB each.
- The Content Security Policy blocks external fonts, images and scripts.
- Every message key must exist in English, Portuguese and Spanish.
- Component and e2e tests check exact labels, roles and headings.

## Enforcement

**Automated:** raw palette classes, token contrast in both themes, focus and active states on button and input, 24px targets, a visible `h1` per page, no horizontal overflow at 320px with extra-large text, reduced motion, and axe if approved.

**Reviewed by eye:** hierarchy, rhythm, typography, image crops, and whether it looks specific to the product in both themes. Use screenshots at 320, 768, 1024 and 1440, light and dark, including empty, error and loading states.

**Not recommended:** counting qualities by class name, requiring `hover:` on every element, or pixel-diff gates. They are brittle or easy to satisfy without better design.

## Verification

Each step passes `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm test:e2e` and `pnpm test:performance` (the last two never at the same time), plus a screenshot review. CI runs only the security-headers and accessibility e2e specs, so the rest run locally against `saas_test`, never the database in `.env`.
