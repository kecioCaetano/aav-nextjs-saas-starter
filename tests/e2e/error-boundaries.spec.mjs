import { expect, test } from '@playwright/test';
import postgres from 'postgres';
import { english, signup } from './helpers.mjs';

test.beforeEach(async ({ context, baseURL }) => english(context, baseURL));

test('keeps the dashboard usable when the team cannot be loaded, and recovers on retry', async ({ page }) => {
  const email = await signup(page);
  const sql = postgres(process.env.E2E_DATABASE_URL, { max: 1 });
  const retry = page.getByRole('button', { name: 'Try again', exact: true });
  try {
    await sql`ALTER TABLE team_members RENAME TO team_members_offline`;
    try {
      await page.goto('/dashboard/team');
      await expect(retry).toHaveCount(3);
      await expect(page.getByRole('heading', { name: 'Team Settings' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Security', exact: true })).toBeVisible();
    } finally {
      await sql`ALTER TABLE team_members_offline RENAME TO team_members`;
    }
  } finally {
    await sql.end();
  }

  // The cards fail and recover separately, in page order.
  await retry.first().click();
  await expect(page.getByText('Current Plan: Free')).toBeVisible();
  await expect(retry).toHaveCount(2);
  await retry.first().click();
  await expect(page.getByRole('listitem').filter({ hasText: email })).toBeVisible();
  await expect(retry).toHaveCount(1);
  await retry.click();
  await expect(page.getByRole('button', { name: 'Invite Member' })).toBeEnabled();
  await expect(retry).toHaveCount(0);
});
