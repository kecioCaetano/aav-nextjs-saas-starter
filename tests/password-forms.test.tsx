// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import type { ReactElement } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SecurityPage from '@/app/(dashboard)/dashboard/security/page';
import { CompleteSignupForm } from '@/app/(login)/complete-sign-up/CompleteSignupForm';
import type { ActionState } from '@/lib/auth/middleware';
import messages from '@/messages/en.json';

const mocks = vi.hoisted(() => ({ completeSignUp: vi.fn(), deleteAccount: vi.fn(), updatePassword: vi.fn() }));
vi.mock('@/app/(login)/actions', () => mocks);

const valid = 'a-long-enough-password';

beforeEach(() => {
  vi.resetAllMocks();
  window.location.hash = 'a'.repeat(64);
});
afterEach(cleanup);

const renderForm = (form: ReactElement) =>
  render(<NextIntlClientProvider locale="en" messages={messages}>{form}</NextIntlClientProvider>);
const field = (id: string) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`No field with id ${id}`);
  return element;
};

describe.each([
  ['signup', <CompleteSignupForm key="signup" />, 'password', messages.SignupVerification.submit],
  ['change password', <SecurityPage key="security" />, 'new-password', messages.Security.updatePassword]
])('%s form', (_, form, passwordId, submitLabel) => {
  it.each([
    ['enables submit for a valid matching pair', valid, valid, true],
    ['keeps submit disabled for a mismatch', valid, `${valid}!`, false],
    ['keeps submit disabled for a short password', 'short', 'short', false]
  ])('%s', async (_name, password, confirmation, enabled) => {
    renderForm(form);
    const submit = screen.getByRole('button', { name: submitLabel });
    expect(submit).toBeDisabled();

    await userEvent.type(field(passwordId), password);
    await userEvent.type(field('confirm-password'), confirmation);

    if (enabled) expect(submit).toBeEnabled();
    else expect(submit).toBeDisabled();
  });
});

describe('signup link', () => {
  const submit = () => screen.getByRole('button', { name: messages.SignupVerification.submit });

  it('rejects a malformed token', async () => {
    window.location.hash = 'not-a-token';
    renderForm(<CompleteSignupForm />);
    expect(screen.getByRole('alert')).toHaveTextContent(messages.SignupVerification.invalidLink);

    await userEvent.type(field('password'), valid);
    await userEvent.type(field('confirm-password'), valid);
    expect(submit()).toBeDisabled();
  });

  it('follows a hash change after mount', async () => {
    window.location.hash = 'not-a-token';
    renderForm(<CompleteSignupForm />);
    await userEvent.type(field('password'), valid);
    await userEvent.type(field('confirm-password'), valid);

    window.location.hash = 'b'.repeat(64);

    await waitFor(() => expect(submit()).toBeEnabled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('change password result', () => {
  async function submitChange(result: ActionState) {
    mocks.updatePassword.mockResolvedValue(result);
    renderForm(<SecurityPage />);
    await userEvent.type(field('current-password'), 'current-password');
    await userEvent.type(field('new-password'), valid);
    await userEvent.type(field('confirm-password'), valid);
    await userEvent.click(screen.getByRole('button', { name: messages.Security.updatePassword }));
  }

  it('clears the new password fields on success', async () => {
    await submitChange({ success: 'Password updated' });
    expect(await screen.findByText('Password updated')).toBeInTheDocument();
    await waitFor(() => expect(field('new-password')).toHaveValue(''));
    expect(field('confirm-password')).toHaveValue('');
  });

  it('keeps the new password fields on failure', async () => {
    await submitChange({ error: 'Wrong password' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong password');
    expect(field('new-password')).toHaveValue(valid);
    expect(field('confirm-password')).toHaveValue(valid);
  });
});
