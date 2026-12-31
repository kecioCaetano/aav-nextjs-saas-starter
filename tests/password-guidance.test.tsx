// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PasswordGuidance } from '@/components/password/PasswordGuidance';
import messages from '@/messages/en.json';

const mocks = vi.hoisted(() => ({ load: vi.fn(), logError: vi.fn() }));
vi.mock('@/lib/log', () => ({ logError: mocks.logError }));

const { strengthNotRated, strength4 } = messages.PasswordPolicy;
const guidance = (password: string) => (
  <NextIntlClientProvider locale="en" messages={messages}>
    <PasswordGuidance id="rules" password={password} confirmation="" />
  </NextIntlClientProvider>
);
const meter = () => screen.getByRole('meter');

beforeEach(() => {
  vi.resetAllMocks();
  vi.resetModules();
  // Registered again for each test; a mocked module is otherwise loaded only once.
  vi.doMock('@/lib/auth/password-strength', () => mocks.load());
});
afterEach(cleanup);

it('loads the estimator only once a password is typed', async () => {
  mocks.load.mockReturnValue({ estimatePasswordStrength: () => 4 });
  const { rerender } = render(guidance(''));
  expect(meter()).toHaveAttribute('aria-valuetext', strengthNotRated);
  expect(mocks.load).not.toHaveBeenCalled();

  rerender(guidance('a-long-enough-password'));

  expect(meter()).toHaveAttribute('aria-valuetext', strengthNotRated);
  await waitFor(() => expect(meter()).toHaveAttribute('aria-valuetext', strength4));
});

it('stays unrated when the estimator cannot be downloaded', async () => {
  mocks.load.mockImplementation(() => { throw new Error('offline'); });
  render(guidance('a-long-enough-password'));

  await waitFor(() => expect(mocks.logError).toHaveBeenCalled());
  expect(meter()).toHaveAttribute('aria-valuetext', strengthNotRated);
});
