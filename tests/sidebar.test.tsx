// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, test, vi } from 'vitest';
import { Sidebar } from '@/components/dashboard/Sidebar';
import messages from '@/messages/en.json';

vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard/team' }));
afterEach(cleanup);

test('marks the current page and reports navigation', async () => {
  const onNavigate = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <Sidebar isOpen onNavigate={onNavigate} onSignOut={vi.fn()} />
    </NextIntlClientProvider>
  );
  const current = screen.getByRole('link', { name: messages.Menu.team });
  expect(current).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: messages.Menu.general })).not.toHaveAttribute('aria-current');

  current.addEventListener('click', (event) => event.preventDefault());
  await userEvent.click(current);

  expect(onNavigate).toHaveBeenCalledOnce();
});
