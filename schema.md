Define it in schema.ts.
Generate a migration:
Review the generated SQL in migrations/, then apply it to the database configured by POSTGRES_URL:

Define the rules. Decide whether menus are global or company-specific, which users can see each item, and what read_only means for the destination page. Decide how to handle a child whose parent is not accessible.

Prepare the menu data. Use tb_menus for the hierarchy (menu_id is the parent) and tb_companies_users_menus for user assignments. Add fields or a convention for display order, icons, and translation keys—the current table does not define them. These tables are in schema.ts.

Seed existing navigation. Insert Welcome, Settings and its children, Admin, and Menus, preserving their current URLs and hierarchy. Assign access to the appropriate users or companies. Keep Sign out as an action rather than an ordinary database URL.

Create an authenticated menu query. In queries.ts, get the current user from the session and query only their allowed menus in the selected company. Exclude deleted memberships, assignments, and menus; build a consistently ordered tree from the parent IDs.

Replace the hard-coded sidebar. Load the tree on the server or through an authenticated API, then render links and accordions dynamically in layout.tsx. Preserve active-page highlighting, mobile behavior, translations, and icon handling.

Enforce permissions independently of the menu. Hiding a link is not authorization. Check access again in pages, API routes, and server actions; enforce read-only restrictions on mutations.

Build menu administration. Add CRUD and assignment management to the existing Menus page. Validate URLs, parent relationships, cycles, and deletion behavior. Refresh the menu after changes.

Test and roll out. Cover different users and companies, deleted assignments, nested menus, permissions, localization, and mobile navigation. Seed and verify the data before replacing the static menu, so users do not lose access during rollout.
