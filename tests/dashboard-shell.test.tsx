// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, test, vi } from 'vitest';
import { DashboardShell } from '@/app/(dashboard)/dashboard/DashboardShell';
import messages from '@/messages/en.json';

vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard', useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/app/(login)/actions', () => ({ signOut: vi.fn() }));
afterEach(cleanup);

test('opens the sidebar, then closes it again', async () => {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <DashboardShell>content</DashboardShell>
    </NextIntlClientProvider>
  );
  const toggle = screen.getByRole('button', { name: messages.Menu.toggleSidebar });
  const sidebar = screen.getByRole('complementary');
  expect(sidebar).toHaveClass('hidden');

  await userEvent.click(toggle);
  expect(sidebar).not.toHaveClass('hidden');

  await userEvent.click(toggle);
  expect(sidebar).toHaveClass('hidden');
});

test('closes the open sidebar with Escape', async () => {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <DashboardShell>content</DashboardShell>
    </NextIntlClientProvider>
  );
  await userEvent.click(screen.getByRole('button', { name: messages.Menu.toggleSidebar }));
  await userEvent.keyboard('{Escape}');
  expect(screen.getByRole('complementary')).toHaveClass('hidden');
});
