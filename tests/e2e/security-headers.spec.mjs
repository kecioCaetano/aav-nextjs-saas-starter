import { expect, test } from '@playwright/test';
import { english, signup } from './helpers.mjs';

test.beforeEach(async ({ context, baseURL }) => english(context, baseURL));

/**
 * Collects everything the Content Security Policy blocks, across navigations.
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<string[]>}
 */
async function recordViolations(page) {
  const violations = [];
  await page.exposeFunction('reportViolation', (violation) => violations.push(violation));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      window.reportViolation(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  return violations;
}

test('every page works within the content security policy', async ({ page }) => {
  const violations = await recordViolations(page);
  for (const path of ['/', '/sign-in', '/sign-up', '/complete-sign-up', '/not-a-page']) {
    await page.goto(path, { waitUntil: 'networkidle' });
  }
  await signup(page);
  for (const path of ['', '/general', '/security', '/team', '/activity', '/welcome', '/admin/menus']) {
    await page.goto(`/dashboard${path}`, { waitUntil: 'networkidle' });
  }
  expect(violations).toEqual([]);
});

test('blocks inline scripts that the server did not mark', async ({ page }) => {
  const violations = await recordViolations(page);
  await page.goto('/sign-in');
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.injected = true';
    document.body.append(script);
    const image = document.createElement('div');
    image.innerHTML = '<img src="/missing.png" onerror="window.injected = true">';
    document.body.append(image);
  });
  await expect.poll(() => violations).toEqual(['script-src-elem inline', 'script-src-attr inline']);
  expect(await page.evaluate(() => window.injected)).toBeUndefined();
});

test('forms can reach Stripe but no other site', async ({ page }) => {
  const violations = await recordViolations(page);
  const reached = [];
  await page.route(/stripe\.com|attacker\.test/, (route) => {
    reached.push(new URL(route.request().url()).host);
    return route.fulfill({ body: 'reached' });
  });
  const submitTo = async (action) => {
    await page.goto('/sign-in');
    await page.evaluate((url) => {
      const form = document.createElement('form');
      form.action = url;
      document.body.append(form);
      form.submit();
    }, action);
  };

  for (const host of ['https://checkout.stripe.com/', 'https://billing.stripe.com/']) {
    await submitTo(host);
    await expect(page).toHaveURL(new RegExp(`^${host}`));
  }
  expect(violations).toEqual([]);

  await submitTo('https://attacker.test/');
  await expect.poll(() => violations).toEqual([expect.stringContaining('form-action https://attacker.test')]);
  expect(reached).toEqual(['checkout.stripe.com', 'billing.stripe.com']);
});

test('sends the security headers, and stricter ones where the signup token is', async ({ request }) => {
  const home = (await request.get('/')).headers();
  expect(home).toMatchObject({
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'permissions-policy': 'camera=(), microphone=(), geolocation=()'
  });
  expect(home['content-security-policy']).toContain("frame-ancestors 'none'");
  expect((await request.get('/api/user')).headers()['x-content-type-options']).toBe('nosniff');

  const redirect = await request.get('/dashboard', { maxRedirects: 0 });
  expect(redirect.status()).toBe(307);
  expect(redirect.headers()).toMatchObject({
    'content-security-policy': expect.stringContaining("default-src 'self'"),
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'permissions-policy': 'camera=(), microphone=(), geolocation=()'
  });

  const signupPage = (await request.get('/complete-sign-up')).headers();
  expect(signupPage['referrer-policy']).toBe('no-referrer');
  const withoutNonce = (headers) => headers['content-security-policy'].replace(/'nonce-[^']+'/, 'nonce');
  expect(withoutNonce(signupPage)).toBe(withoutNonce(home));
});
