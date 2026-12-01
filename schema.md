Define it in schema.ts.
Generate a migration:
Review the generated SQL in migrations/, then apply it to the database configured by POSTGRES_URL:

Replace the hard-coded sidebar. Load the tree on the server or through an authenticated API, then render links and accordions dynamically in layout.tsx. Preserve active-page highlighting, mobile behavior, translations, and icon handling.

Enforce permissions independently of the menu. Hiding a link is not authorization. Check access again in pages, API routes, and server actions; enforce read-only restrictions on mutations.

Build menu administration. Add CRUD and assignment management to the existing Menus page. Validate URLs, parent relationships, cycles, and deletion behavior. Refresh the menu after changes.

--

Authentication: email/password sign-up, sign-in and sign-out; password hashing; protected dashboard routes. Accounts use person-role ID 1. Authentication actions

Sessions: signed JWT in an HTTP-only, secure, SameSite=Lax cookie. Sessions last one day and refresh on eligible GET requests. Session handling

Account settings: update name and email, change password, and soft-delete an account.

Teams: create a team during sign-up, invite and remove members, and distinguish owners from members. Invitation emails are not yet sent.
