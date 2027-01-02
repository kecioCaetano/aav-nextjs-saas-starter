// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, test, vi } from 'vitest';
import { DashboardHome } from '@/components/dashboard/DashboardHome';
import type { TeamDataWithMembers } from '@/lib/db/schema';
import messages from '@/messages/en.json';

const member = (id: number) => ({
  id, teamId: 1, peopleRolesId: id, joinedAt: new Date(), user: { id, name: null, email: `member-${id}@example.test` }
});
const team = (isLeader: boolean): TeamDataWithMembers => ({
  id: 1,
  name: 'Team',
  createdAt: new Date(),
  updatedAt: new Date(),
  stripeCustomerId: null,
  stripeSubscriptionId: null,
  stripeProductId: null,
  planName: 'Plus',
  subscriptionStatus: 'active',
  teamMembers: [member(1), member(2), member(3)],
  isLeader
});
const logs = Array.from({ length: 10 }, (_, id) => ({
  id, action: 'SIGN_IN', timestamp: new Date(), ipAddress: null, userName: null
}));

function renderHome(isLeader: boolean, name: string | null = 'Ana') {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <DashboardHome name={name} team={team(isLeader)} logs={logs} portalAction={vi.fn()} />
    </NextIntlClientProvider>
  );
}

afterEach(cleanup);

test('summarizes the plan, the members and the latest activity', () => {
  renderHome(true);
  expect(screen.getByRole('heading', { level: 1, name: 'Welcome, Ana' })).toBeInTheDocument();
  expect(screen.getByText('Current Plan: Plus')).toBeInTheDocument();
  expect(screen.getByText('3')).toBeInTheDocument();
  expect(screen.getAllByRole('listitem')).toHaveLength(5);
  expect(screen.getByRole('link', { name: messages.Home.manageTeam })).toHaveAttribute('href', '/dashboard/team');
});

test('offers other members no management', () => {
  renderHome(false, null);
  expect(screen.getByRole('heading', { level: 1, name: messages.Home.greetingWithoutName })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: messages.Home.viewTeam })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: messages.Team.manageSubscription })).not.toBeInTheDocument();
});
