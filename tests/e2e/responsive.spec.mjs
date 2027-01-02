import { expect, test } from '@playwright/test';
import { english, signout, signup } from './helpers.mjs';

for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
  test(`auth controls and dashboard navigation remain usable at ${viewport.width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize(viewport);
    await english(context, baseURL);
    await page.goto('/sign-up');
    await page.getByLabel('Text size').focus();
    await page.keyboard.press('End');
    await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'extra-large');
    await page.getByLabel('Select language').focus();
    await expect(page.getByLabel('Select language')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Text size')).toBeFocused();
    await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
    await signup(page);
    if (viewport.width < 1024) {
      await page.getByRole('button', { name: 'Toggle sidebar' }).click();
    }
    await page.getByRole('link', { name: 'Security' }).click();
    await expect(page.getByRole('heading', { name: 'Security Settings' })).toBeVisible();
    await expect(page.getByLabel('Current Password')).toBeVisible();
    await signout(page);
  });
}

test('no page scrolls sideways at 320px with the largest text, in the longest language', async ({ page, context, baseURL }) => {
  await english(context, baseURL);
  await signup(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await context.addCookies([
    { name: 'locale', value: 'pt', url: baseURL },
    { name: 'font-scale', value: 'extra-large', url: baseURL }
  ]);
  const dashboard = ['', '/general', '/security', '/team', '/activity', '/admin/menus'].map((path) => `/dashboard${path}`);
  for (const path of ['/', '/sign-in', '/sign-up', '/complete-sign-up', '/not-a-page', ...dashboard]) {
    await page.goto(path, { waitUntil: 'networkidle' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect.soft(overflow, path).toBe(0);
    await expect.soft(page.getByRole('heading', { level: 1 }), path).toBeVisible();
  }
});
