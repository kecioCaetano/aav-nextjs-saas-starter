// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import type { ReactElement } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import DashboardError from '@/app/(dashboard)/dashboard/error';
import ErrorPage from '@/app/error';
import { SectionErrorBoundary } from '@/components/errors/SectionErrorBoundary';
import messages from '@/messages/en.json';

const text = messages.ErrorPage;
let isBroken = true;

function Section() {
  if (isBroken) throw new Error('internal detail');
  return <p>loaded</p>;
}

const renderWithMessages = (ui: ReactElement) =>
  render(<NextIntlClientProvider locale="en" messages={messages}>{ui}</NextIntlClientProvider>);

beforeEach(() => {
  isBroken = true;
  // React reports each caught error.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test.each([['app', ErrorPage], ['dashboard', DashboardError]])('the %s error screen explains the failure and retries', (_name, Screen) => {
  const retry = vi.fn();
  renderWithMessages(<Screen retry={retry} />);
  expect(screen.getByRole('heading', { name: text.title })).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent(text.description);
  fireEvent.click(screen.getByRole('button', { name: text.retry }));
  expect(retry).toHaveBeenCalledOnce();
});

test('a failed section leaves the others visible and hides the error details', () => {
  renderWithMessages(
    <>
      <SectionErrorBoundary title="Members"><Section /></SectionErrorBoundary>
      <p>other section</p>
    </>
  );
  expect(screen.getByText('Members')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent(text.description);
  expect(screen.getByText('other section')).toBeInTheDocument();
  expect(screen.queryByText(/internal detail/)).not.toBeInTheDocument();
});

test('a failed section recovers after a retry', async () => {
  renderWithMessages(<SectionErrorBoundary title="Members"><Section /></SectionErrorBoundary>);
  isBroken = false;
  fireEvent.click(screen.getByRole('button', { name: text.retry }));
  expect(await screen.findByText('loaded')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
