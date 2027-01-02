import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { english, signup } from './helpers.mjs';

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const publicPages = ['/', '/sign-in', '/sign-up', '/complete-sign-up', '/not-a-page'];
const dashboardPages = ['', '/general', '/security', '/team', '/activity', '/admin/menus'].map((path) => `/dashboard${path}`);

/** @param {import('@playwright/test').Page} page */
async function expectAccessible(page, name) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
  const found = violations.flatMap(({ id, nodes }) => nodes.map(({ target, failureSummary }) => `${id} ${target}: ${failureSummary}`));
  expect.soft(found, name).toEqual([]);
}

for (const colorScheme of ['light', 'dark']) {
  test(`every page meets WCAG AA in the ${colorScheme} theme`, async ({ page, context, baseURL }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await english(context, baseURL);
    const check = async (path) => {
      await page.goto(path, { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${colorScheme}\\b`));
      await expectAccessible(page, path);
    };
    for (const path of publicPages) await check(path);
    await signup(page);
    for (const path of dashboardPages) await check(path);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Toggle sidebar' }).click();
    await expect(page.getByRole('link', { name: 'Welcome' })).toBeVisible();
    await expectAccessible(page, 'open mobile menu');
  });
}
