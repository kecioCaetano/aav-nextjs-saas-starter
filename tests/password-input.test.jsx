// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, test } from 'vitest';
import { PasswordInput } from '@/components/password/password-input';
import messages from '@/messages/en.json';

afterEach(cleanup);

test('toggles password visibility from the eye button', async () => {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <PasswordInput id="password" fieldLabel="Password" aria-label="Password" />
    </NextIntlClientProvider>
  );
  const input = screen.getByLabelText('Password', { selector: 'input' });
  expect(input).toHaveAttribute('type', 'password');

  await userEvent.click(screen.getByRole('button'));

  expect(input).toHaveAttribute('type', 'text');
});
