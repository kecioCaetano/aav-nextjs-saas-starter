// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, test, vi } from 'vitest';
import { ActivityList } from '@/components/activity/activity-list';
import { InviteForm } from '@/components/team/invite-form';
import { SubscriptionCard } from '@/components/team/subscription-card';
import messages from '@/messages/en.json';

vi.mock('@/lib/payments/actions', () => ({ customerPortalAction: vi.fn() }));
afterEach(cleanup);

const renderWithMessages = (ui) =>
  render(<NextIntlClientProvider locale="en" messages={messages}>{ui}</NextIntlClientProvider>);

test('shows the plan it is given', () => {
  renderWithMessages(<SubscriptionCard teamData={{ planName: 'Plus', subscriptionStatus: 'active' }} />);
  expect(screen.getByText(messages.Team.currentPlan.replace('{plan}', 'Plus'))).toBeInTheDocument();
  expect(screen.getByText(messages.Team.billedMonthly)).toBeInTheDocument();
});

test('offers billing only to the Leader', () => {
  const manage = { name: messages.Team.manageSubscription };
  renderWithMessages(<SubscriptionCard teamData={{ isLeader: false }} />);
  expect(screen.queryByRole('button', manage)).not.toBeInTheDocument();
  cleanup();
  renderWithMessages(<SubscriptionCard teamData={{ isLeader: true }} />);
  expect(screen.getByRole('button', manage)).toBeInTheDocument();
});

test('disables inviting for members who are not Leader', () => {
  renderWithMessages(<InviteForm isLeader={false} state={{}} action={vi.fn()} isPending={false} />);
  expect(screen.getByRole('button', { name: messages.Team.inviteMember })).toBeDisabled();
  expect(screen.getByText(messages.Team.ownerRequired)).toBeInTheDocument();
});

test('shows the empty state without activity', () => {
  render(<ActivityList logs={[]} locale="en" t={(key) => key} />);
  expect(screen.getByRole('heading', { name: 'empty' })).toBeInTheDocument();
});

test('lists each activity entry', () => {
  const logs = [{ id: 1, action: 'SIGN_IN', timestamp: new Date(), ipAddress: '', userName: 'A' }];
  render(<ActivityList logs={logs} locale="en" t={(key) => key} />);
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
});
