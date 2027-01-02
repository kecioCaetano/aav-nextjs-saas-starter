# System Architecture, Decisions, and Feature Status

This document describes the current implementation in the repository, the product and architecture decisions that led to it, and known gaps. “Implemented” means the behavior exists in the code; a database table or placeholder page alone does not mean a user-facing feature is complete.

## Architecture at a glance

- **Web application:** Next.js App Router with server-rendered pages, client components where interaction is needed, and Server Actions for most form mutations.
- **Data access:** Queries live in repositories (`lib/db/repositories`), reached through the `Repositories` Effect service. JSON API routes answer with an envelope: `{ success: true, data }` or `{ success: false, error }`. ESLint enforces both.
- **Database:** PostgreSQL accessed through Drizzle ORM. `lib/db/schema/` (re-exported from `index.ts`) is the canonical schema; changes should be made through additive migrations.
- **Authentication and authorization:** Signed JWT session cookie, with the current account and team resolved from PostgreSQL. Zod schemas and shared action wrappers validate form submissions and require an authenticated user or team where appropriate.
- **UI and preferences:** Tailwind/shadcn-style components in feature folders, restyled to a Swiss/industrial direction (steel neutrals, condensed headings, orange only for actions) through design tokens in `styles/`, `next-intl` translations, cookie-selected locale and font scale, and persisted light/dark/system theme.
- **External services:** Resend for production email, Mailpit for local/test SMTP capture, and Stripe for subscriptions and the billing portal.
- **Testing:** Vitest unit tests, optional PostgreSQL integration tests, Playwright browser tests using an isolated schema and Mailpit (including axe accessibility checks in both themes), and Playwright size and layout-shift checks against a production build.

## Decisions that shape the current system

### Identity and tenants

- The account identity is stored in `tb_people`; an account is active for login through an active role-1 record in `tb_people_roles`. The session identifies that person-role record, rather than a legacy `users` row.
- The application’s SaaS tenant boundary is a **team**. Team membership connects a person-role to a team. Earlier company tables and company-based associations were removed; a company-scoped tenant or permission model is not currently present.
- Role 1 is the account/member role. Role 4 is **Leader**, a system-level role rather than a role attached to an individual team.
- New team creators receive both role 1 and Leader role 4. Invitees receive role 1 only. A Leader may manage team members and invitations for a team they belong to; team scoping and database transactions protect those operations.
- These fixed roles are not a general-purpose role/permission editor.

### Signup and verification

- Signup is an **email-verification-first, password-based** flow. Submitting an email creates a pending signup-verification record, not an account.
- Verification uses a random 256-bit token; only its SHA-256 hash is stored. The link expires after one hour and can only be used once. Reading/opening the link does not create an account; submitting the password form consumes the token.
- A new password is selected after opening the link. Successful completion atomically creates the person, account role, team membership, activity records, and either a new team or membership in the invited team. It then creates a session and redirects to the dashboard.
- A new signup request for the same address is limited to one per minute. A later request replaces the previous pending token. An existing account gets the same response, limit and work as a new address, so neither the answer nor its timing reveals it; its email says the account exists and links to sign-in.
- Signup email subject/body use the locale selected at request time (English, Portuguese, or Spanish; Portuguese is the default).
- The chosen email sender is `signin@contact.prollersolution.online`. Production uses Resend; `EMAIL_TRANSPORT=mailpit` routes local/test mail to Mailpit and is rejected in production.

### Passwords and sessions

- New signup and password-change passwords must be 15–128 Unicode code points after NFC normalization. Spaces, Unicode, and password managers are allowed; no upper/lowercase/digit/symbol mixture is required.
- The server checks a local common-password dictionary plus predictable patterns and values derived from the account email. The list is finite and is not a live check against every breach corpus.
- New password hashes use Argon2id. Existing bcrypt hashes remain verifiable for compatibility until changed.
- The browser shows an on-device zxcvbn-ts strength estimate. It is advisory and does not decide server acceptance; no password or password-derived data is sent to the estimator service.
- Sessions are HS256-signed JWTs in HTTP-only, secure, SameSite=Lax cookies, with a one-day expiration that is refreshed on eligible GET requests for up to 30 days after sign-in. Changing the password signs out every other browser.

### Billing and interface

- Stripe subscriptions belong to a team, and only Leaders can start a checkout or open the billing portal. Every plan has a 14-day free trial. Checkout, the customer portal, and subscription webhooks synchronize local billing fields on the team.
- Locale selection is stored in a cookie, not encoded into the URL. Text scale (`normal`, `large`, `extra-large`) is also cookie-backed. Every interface key is maintained in `messages/en.json`, `messages/pt.json`, and `messages/es.json`.
- Switching between sign-in and sign-up keeps the `redirect`, `priceId` and `inviteId` query parameters. Signing out drops the cached team data in that tab.
- The auth/signup header is shared: it contains the logo, language selector, and font-scale selector. Password and confirmation fields use independent eye-icon visibility toggles.

## Features available now

| Area | Current behavior | Status / limits |
|---|---|---|
| Dashboard home | Greeting, team plan, member count and the user's latest 5 activity entries | Available |
| Public pages | Marketing home page, pricing page, sign-in, signup, and signup completion pages | Available |
| Sign-in | Email/password authentication against active account-role records; creates a session and logs sign-in | Available; does not require `emailVerifiedAt` |
| Signup verification | Sends a one-hour, single-use verification link; account and team are created only after the user chooses and confirms a password | Available |
| Password UX | Password requirements, confirmation matching, local strength meter, and independent show/hide eye controls on signup and password change | Available; strength estimate is guidance only |
| Password security | Server-side length/Unicode validation and local common-password checks; Argon2id for new hashes and legacy bcrypt verification | Available; sign-in attempts are rate limited |
| Account settings | Update name/email, change password, delete own account after password confirmation; the account form reloads the saved values | Available; email changes need the current password, happen immediately and clear the verification timestamp rather than verifying the new address first |
| Team settings | View current team plan and members; Leaders can invite and remove team members | Available with caveat: invitation rows and signup acceptance exist, but the invitation action does not send an invitation email yet |
| Roles | Role 1 account/member and system-wide role 4 Leader; new creators receive both, invitees receive role 1 | Available as fixed roles; no role-management UI |
| Activity | Records key sign-in, sign-out, signup, account/password changes, team creation, invitations, invitation acceptance, member removal; activity screen shows the current user’s latest 10 entries | Available |
| Billing | Stripe pricing, subscription checkout, customer portal, webhook processing, and team subscription state | Available when Stripe credentials/products/prices and webhook configuration are set |
| Error screens | A failed page shows a translated message with a retry button; dashboard failures keep the sidebar, and team-page cards fail separately | Available |
| Localization | English, Portuguese, Spanish; locale can be changed from the shared auth header and dashboard | Available |
| Accessibility/preferences | Font-size selector and persisted light/dark/system theme | Available |
| Vehicle/quote/order domain | PostgreSQL schema and views exist for people/addresses, makes/models/trims/conditions, vehicles, quotes/photos, orders, and order vehicles | Data-model foundation only; current app does not expose a complete CRUD workflow or corresponding dashboard pages/API |
| Menu administration | Menu table includes system association and display/translation metadata; an Admin → Menus route says the feature is not available yet | Placeholder only; no menu-management interface, company-scoped permissions, or menu authorization engine is implemented |

## Known pending work and limitations

### Authentication and account verification

- Require verified email for sign-in and for access through already-issued sessions. The current login and `getUser()` path do not enforce this.
- Replace immediate email changes with a verify-new-address flow that retains the current address until confirmation.
- Rate limits per client address need Vercel's system environment variables (`VERCEL=1`); without them only the per-account limits and the signup cooldown apply. Page views are not limited in the app. Signup deliberately has no honeypot or CAPTCHA; its rate limit and cooldown are the anti-abuse controls.
- Implement forgot-password/reset flow if self-service recovery is required.
- Consider a recovery policy, a way to sign out all devices without changing the password, and multi-factor authentication if required by the product; neither is currently implemented.

### Email and invitations

- Send invitation emails with the team/inviter context and a signup URL carrying the invitation ID. The current invitation Server Action writes a pending invitation and activity record but has a TODO instead of sending.
- Add durable email delivery/retry handling (for example, an outbox/worker or suitable scheduled infrastructure). Current delivery is a direct Resend/SMTP request with no automatic retries.
- The code uses a fixed sender address. Confirm the sender domain and `RESEND_API_KEY` are configured in deployment; do not use production credentials in tests.

### Authorization and domain completion

- Implement the menu-management UI and a real authorization model before treating menu rows as access control. The current Admin → Menus page only says that the feature is not available yet.
- Decide whether teams are the final tenant boundary or whether companies are needed. The current schema/migrations removed company tables; “company permissions” cannot be configured today.
- Build the operational UI and API for the vehicle, quote, order, address, and reference-data schema if those are product requirements.
- Revisit broad role/permission administration only after defining the needed scopes and inheritance rules; current role 1/Leader behavior is deliberately simple and fixed.

### Operations and validation

- The Content Security Policy blocks inline scripts that lack the page's nonce, but still allows inline styles (`style-src 'unsafe-inline'`), because `next/image`, Radix and `next-themes` write them and a nonce cannot cover `style` attributes. Injected markup could therefore restyle a page, but not run code.
- HSTS covers this host and its subdomains (`includeSubDomains`), so every subdomain must serve HTTPS; browsers remember this for a year. `preload` is deliberately left out because it is hard to undo.
- Set production environment variables for PostgreSQL, `AUTH_SECRET`, `BASE_URL`, Resend, and Stripe. A production server with a missing or invalid one answers every request with 500 and logs its name. `.env.example` lists the settings; git ignores every other `.env*` file. Never point test commands at production data.
- The landing page downloads about 163 kB of JavaScript, above its 150 kB target; React and Next alone take 130 kB. CI holds it at 165 kB. Going lower means removing SWR, next-themes or tailwind-merge from public pages.
- Load timings are measured on every CI run but only layout shift can fail it, because shared machines vary in speed. The pricing page is not measured, because it needs a Stripe account.
- Translations are compiled at build time with next-intl's experimental `precompile` option; check it when upgrading next-intl.
- Email delivery failures are shown to the user and logged without token contents, but there is no queue or retry.
- Dependencies have exact versions in `package.json`; Dependabot proposes upgrades. The `overrides` in `pnpm-workspace.yaml` stay ranges, as minimum versions for security fixes.
- Use `pnpm lint` for ESLint (`eslint.config.mjs`; `max-lines` 800, `max-lines-per-function` 50, `max-depth` 4, `no-console`, the security rules and the TypeScript, React style and React hooks rules are errors), `pnpm build` for production compilation/type-checking, `pnpm test` for Vitest, `pnpm test:e2e` with a dedicated test database and Mailpit for browser coverage, and `pnpm test:performance` with that database for page sizes.
- `todo.md` is separate user-maintained planning material; this architecture summary does not replace or rewrite it.
