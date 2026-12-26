import { expect, test } from '@playwright/test';
import { english, signup, uniqueEmail } from './helpers.mjs';

test.beforeEach(async ({ context, baseURL }) => english(context, baseURL));

test('keeps the saved name and email in the account form', async ({ page }) => {
  await signup(page);
  await page.goto('/dashboard/general');
  const name = page.getByLabel('Name', { exact: true });
  const email = page.getByLabel('Email', { exact: true });
  const newEmail = uniqueEmail();
  await name.fill('Saved Name');
  await email.fill(newEmail);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText('Account updated successfully.')).toBeVisible();

  await expect(name).toHaveValue('Saved Name');
  await expect(email).toHaveValue(newEmail);
});
