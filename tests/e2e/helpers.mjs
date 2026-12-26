import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import postgres from 'postgres';

export const password = 'original-password-123';
/** @returns {string} */
export const uniqueEmail = () => `e2e-${randomUUID().replaceAll('-', '').slice(0, 20)}@example.test`;

/**
 * Forces the English locale so tests can assert visible text.
 * @param {import('@playwright/test').BrowserContext} context
 * @param {string} baseURL
 */
export async function english(context, baseURL) {
  await context.addCookies([{ name: 'locale', value: 'en', url: baseURL }]);
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} email
 * @param {string} secret
 * @param {'signin' | 'signup'} mode
 */
export async function submitAuth(page, email, secret, mode) {
  await page.getByLabel('Email', { exact: true }).fill(email);
  if (mode === 'signin') await page.getByLabel('Password', { exact: true }).fill(secret);
  await page.getByRole('button', { name: mode === 'signup' ? 'Sign up' : 'Sign in', exact: true }).click();
  if (mode === 'signup') await completeSignupFromEmail(page, email, secret);
}

/**
 * Follows the verification link captured by Mailpit and finishes the account.
 * @param {import('@playwright/test').Page} page
 * @param {string} email
 * @param {string} secret
 * @param {(page: import('@playwright/test').Page) => Promise<void>} [inspectForm]
 */
export async function completeSignupFromEmail(page, email, secret, inspectForm) {
  await expect(page.getByRole('status')).toContainText('verification link');
  const mailpit = process.env.E2E_MAILPIT_URL || 'http://127.0.0.1:31180';
  let link;
  await expect.poll(async () => {
    const search = new URL('/api/v1/search', mailpit);
    search.searchParams.set('query', `to:${email}`);
    const response = await fetch(search);
    if (!response.ok) throw new Error(`Mailpit search failed: ${response.status}`);
    const result = await response.json();
    if (!result.messages?.length) return false;
    const messageResponse = await fetch(new URL(`/api/v1/message/${result.messages[0].ID}`, mailpit));
    if (!messageResponse.ok) throw new Error(`Mailpit message read failed: ${messageResponse.status}`);
    const message = await messageResponse.json();
    link = message.Text.match(/https?:\/\/\S+\/complete-sign-up#[a-f0-9]{64}/)?.[0];
    return !!link;
  }).toBe(true);
  await page.goto(link);
  await page.reload();
  const sql = postgres(process.env.E2E_DATABASE_URL, { max: 1 });
  try {
    const [account] = await sql`SELECT count(*)::int AS count FROM tb_people WHERE email = ${email}`;
    expect(account.count).toBe(0);
  } finally {
    await sql.end();
  }
  if (inspectForm) await inspectForm(page);
  await page.getByLabel('Password', { exact: true }).fill(secret);
  await page.getByLabel('Confirm password', { exact: true }).fill(secret);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} [email]
 * @returns {Promise<string>} The registered address.
 */
export async function signup(page, email = uniqueEmail()) {
  await page.goto('/sign-up');
  await submitAuth(page, email, password, 'signup');
  await expect(page).toHaveURL(/\/dashboard$/);
  if (!(await page.getByRole('button', { name: 'Toggle sidebar' }).isVisible())) {
    await expect(page.getByRole('link', { name: 'Welcome' })).toHaveAttribute('aria-current', 'page');
  }
  return email;
}

/** @param {import('@playwright/test').Page} page */
export async function signout(page) {
  const toggleSidebar = page.getByRole('button', { name: 'Toggle sidebar' });
  if (await toggleSidebar.isVisible()) await toggleSidebar.click();
  const settings = page.getByRole('button', { name: 'Settings', exact: true });
  if (await settings.getAttribute('aria-expanded') === 'false') await settings.click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
}
