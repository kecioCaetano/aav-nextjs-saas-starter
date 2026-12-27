import { describe, expect, it } from 'vitest';
import { makeRepositories } from '../lib/db/repositories';

/** Any chain of query builder calls that resolves to no rows. */
function noRows() {
  return new Proxy({}, {
    get: (_, key) => key === 'then' ? (resolve) => resolve([]) : () => noRows()
  });
}

const executor = {
  select: noRows,
  insert: noRows,
  update: noRows,
  delete: noRows,
  query: { teamMembers: { findFirst: async () => undefined } }
};

const { account, invitation, signupVerification, team } = makeRepositories(executor);
const now = new Date();

describe('a repository miss is null', () => {
  it.each([
    ['account.findSessionUser', () => account.findSessionUser(1)],
    ['account.findForSignIn', () => account.findForSignIn('a@example.test')],
    ['account.findWithTeam', () => account.findWithTeam(1)],
    ['account.create', () => account.create('a@example.test', 'hash')],
    ['account.addRole', () => account.addRole(1, 1)],
    ['account.findActiveRole', () => account.findActiveRole(1)],
    ['invitation.findPending', () => invitation.findPending(1, 'a@example.test')],
    ['invitation.accept', () => invitation.accept(1, 'a@example.test')],
    ['signupVerification.findValid', () => signupVerification.findValid('hash', now)],
    ['signupVerification.consume', () => signupVerification.consume('hash', now)],
    ['team.findById', () => team.findById(1)],
    ['team.lockById', () => team.lockById(1)],
    ['team.create', () => team.create('Team')],
    ['team.findByStripeCustomerId', () => team.findByStripeCustomerId('cus_1')],
    ['team.findForMember', () => team.findForMember(1)],
    ['team.findMembership', () => team.findMembership(1)],
    ['team.lockMembership', () => team.lockMembership(1, 1)]
  ])('%s', async (_, lookup) => {
    expect(await lookup()).toBeNull();
  });
});
