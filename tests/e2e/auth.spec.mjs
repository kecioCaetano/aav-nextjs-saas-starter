import { expect, test } from '@playwright/test';
import { completeSignupFromEmail, english, password, signout, signup, submitAuth, uniqueEmail } from './helpers.mjs';

test.beforeEach(async ({ context, baseURL }) => english(context, baseURL));

test('sign up, sign out and sign back in', async ({ page }) => {
  const email = await signup(page);
  await expect(page.locator('header [data-slot="dropdown-menu-trigger"]')).toHaveCount(0);
  await expect(page.locator('header').getByRole('link', { name: 'Dashboard', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await signout(page);
  await page.goto('/sign-in');
  await submitAuth(page, email, password, 'signin');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('link', { name: 'Welcome' })).toHaveAttribute('aria-current', 'page');
});

test('signup explains and enforces password requirements before account creation', async ({ page }) => {
  const email = uniqueEmail();
  await page.goto('/sign-up');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Sign up', exact: true }).click();
  await completeSignupFromEmail(page, email, password, async (formPage) => {
    await formPage.setViewportSize({ width: 375, height: 812 });
    await expect(formPage.getByRole('link', { name: 'Proller' })).toHaveAttribute('href', '/');
    await expect(formPage.getByLabel('Select language')).toBeVisible();
    await expect(formPage.getByLabel('Text size')).toBeVisible();
    await formPage.getByLabel('Password', { exact: true }).fill('short');
    await formPage.getByLabel('Confirm password', { exact: true }).fill('short');
    await formPage.getByLabel('Select language').selectOption('pt');
    await expect(formPage.getByRole('heading', { name: 'Conclua seu cadastro' })).toBeVisible();
    await expect(formPage.getByLabel('Senha', { exact: true })).toHaveValue('short');
    await expect(formPage.getByLabel('Confirmar senha', { exact: true })).toHaveValue('short');
    await formPage.getByLabel('Tamanho do texto').selectOption('extra-large');
    await expect(formPage.locator('html')).toHaveAttribute('data-font-scale', 'extra-large');
    expect(await formPage.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await formPage.getByLabel('Selecione o idioma').selectOption('en');
    await expect(formPage.getByRole('heading', { name: 'Complete your sign up' })).toBeVisible();
    await formPage.getByLabel('Text size').selectOption('normal');
    await expect(formPage.locator('html')).toHaveAttribute('data-font-scale', 'normal');
    await formPage.getByLabel('Password', { exact: true }).clear();
    await formPage.getByLabel('Confirm password', { exact: true }).clear();
    const submit = formPage.getByRole('button', { name: 'Create account', exact: true });
    const rules = formPage.locator('#signup-password-rules');
    const meter = rules.getByRole('meter', { name: 'Password strength' });
    await expect(meter).toHaveAttribute('aria-valuetext', 'Not rated');
    await formPage.getByLabel('Password', { exact: true }).fill('password');
    await expect(meter).toHaveAttribute('aria-valuetext', 'Very weak');
    await formPage.getByLabel('Password', { exact: true }).clear();
    await formPage.getByLabel('Password', { exact: true }).pressSequentially('correct horse battery staple');
    await expect(meter).toHaveAttribute('aria-valuetext', 'Very strong');
    await formPage.getByLabel('Password', { exact: true }).fill('a'.repeat(129));
    await expect(meter).toHaveAttribute('aria-valuetext', 'Not rated');
    await formPage.getByLabel('Password', { exact: true }).clear();
    await expect(meter).toHaveAttribute('aria-valuetext', 'Not rated');
    await expect(rules).toContainText('15 to 128 characters');
    await formPage.getByLabel('Password', { exact: true }).fill('short');
    await formPage.getByLabel('Confirm password', { exact: true }).fill('short');
    const passwordInput = formPage.getByLabel('Password', { exact: true });
    const confirmationInput = formPage.getByLabel('Confirm password', { exact: true });
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await expect(confirmationInput).toHaveAttribute('type', 'password');
    const showPassword = formPage.getByRole('button', { name: 'Show Password', exact: true });
    await expect(showPassword).toHaveAttribute('aria-controls', 'password');
    await expect(showPassword.locator('svg.lucide-eye')).toBeVisible();
    await expect(showPassword).toHaveText('');
    await showPassword.click();
    await expect(passwordInput).toHaveAttribute('type', 'text');
    await expect(confirmationInput).toHaveAttribute('type', 'password');
    await expect(passwordInput).toHaveValue('short');
    await passwordInput.press('End');
    await passwordInput.pressSequentially('!');
    await expect(passwordInput).toHaveValue('short!');
    const hidePassword = formPage.getByRole('button', { name: 'Hide Password', exact: true });
    await expect(hidePassword.locator('svg.lucide-eye-off')).toBeVisible();
    await hidePassword.click();
    await expect(passwordInput).toHaveAttribute('type', 'password');
    const showConfirmation = formPage.getByRole('button', { name: 'Show Confirm password', exact: true });
    await showConfirmation.focus();
    await formPage.keyboard.press('Space');
    await expect(confirmationInput).toHaveAttribute('type', 'text');
    await expect(confirmationInput).toHaveValue('short');
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await formPage.getByRole('button', { name: 'Hide Confirm password', exact: true }).click();
    await expect(confirmationInput).toHaveAttribute('type', 'password');
    await expect(submit).toBeDisabled();
    await formPage.getByLabel('Password', { exact: true }).fill(password);
    await expect(submit).toBeDisabled();
    await expect(rules).toContainText('Passwords must match');
    await formPage.getByLabel('Password', { exact: true }).fill('password123456789');
    await formPage.getByLabel('Confirm password', { exact: true }).fill('password123456789');
    await submit.click();
    await expect(formPage.locator('form').getByRole('alert')).toContainText('common or easily guessed');
  });
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('sign out is translated in the Settings menu', async ({ page }) => {
  await signup(page);
  await page.getByLabel('Select language').selectOption('pt');
  await expect(page.getByRole('button', { name: 'Sair', exact: true })).toBeVisible();
  await page.getByLabel('Selecione o idioma').selectOption('es');
  await expect(page.getByRole('button', { name: 'Cerrar sesión', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('invalid credentials show an error without signing in', async ({ page }) => {
  await page.goto('/sign-in');
  await submitAuth(page, uniqueEmail(), 'incorrect-password', 'signin');
  await expect(page.getByText('Invalid email or password. Please try again.')).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in$/);
});

test('redirects an unauthenticated visitor from the dashboard', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/sign-in/);
});
