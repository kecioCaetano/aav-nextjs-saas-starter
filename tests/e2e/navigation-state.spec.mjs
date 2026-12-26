import { expect, test } from '@playwright/test';
import { english, password, signout, signup } from './helpers.mjs';

test.beforeEach(async ({ context, baseURL }) => english(context, baseURL));

test('keeps the query parameters when switching between sign in and sign up', async ({ page }) => {
  await page.goto('/sign-in?priceId=price_1');
  await expect(page.locator('main a[href^="/sign-up"]'))
    .toHaveAttribute('href', '/sign-up?priceId=price_1');

  await page.goto('/sign-up?redirect=checkout&priceId=price_1&inviteId=7');
  await expect(page.locator('main a[href^="/sign-in"]'))
    .toHaveAttribute('href', '/sign-in?redirect=checkout&priceId=price_1&inviteId=7');
});

test('never shows the previous team after switching accounts in one tab', async ({ page, browser, baseURL }) => {
  const otherContext = await browser.newContext({ baseURL });
  await english(otherContext, baseURL);
  const nextAccount = await signup(await otherContext.newPage());
  await otherContext.close();

  const previousAccount = await signup(page);
  await page.getByRole('link', { name: 'Team', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: previousAccount })).toBeVisible();
  await signout(page);

  // Client-side navigation only, so the SWR cache survives. Team reloads are held back.
  await page.route('**/api/team', () => {});
  await page.getByRole('link', { name: 'Sign Up', exact: true }).click();
  await page.locator('main a[href^="/sign-in"]').click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.getByLabel('Email', { exact: true }).fill(nextAccount);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole('link', { name: 'Team', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Team Settings' })).toBeVisible();
  await expect(page.getByText(previousAccount)).toHaveCount(0);
});
