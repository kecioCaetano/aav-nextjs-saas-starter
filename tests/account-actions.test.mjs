import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import { invitations } from '../lib/db/schema';
import {
  deleteAccount, inviteTeamMember, removeTeamMember, signIn, signUp,
  updateAccount, updatePassword
} from '../app/(login)/actions';

const mocks = vi.hoisted(() => {
  const limit = vi.fn();
  const where = vi.fn(() => ({ limit }));
  const leftJoin = vi.fn();
  const innerJoin = vi.fn();
  leftJoin.mockReturnValue({ leftJoin, innerJoin, where });
  innerJoin.mockReturnValue({ leftJoin, innerJoin, where });
  const from = vi.fn(() => ({ leftJoin, innerJoin, where }));
  const returning = vi.fn();
  const values = vi.fn(() => ({ returning }));
  const updateWhere = vi.fn(() => ({ returning }));
  const set = vi.fn(() => ({ where: updateWhere }));
  return {
    getUser: vi.fn(), getUserWithTeam: vi.fn(), comparePasswords: vi.fn(),
    hashPassword: vi.fn(), setSession: vi.fn(), redirect: vi.fn(),
    cookies: vi.fn(), createCheckoutSession: vi.fn(), getTranslations: vi.fn(),
    db: {
      select: vi.fn(() => ({ from })),
      insert: vi.fn(() => ({ values })),
      update: vi.fn(() => ({ set })),
      delete: vi.fn(() => ({ where: updateWhere })),
      transaction: vi.fn()
    },
    limit, where, values, returning, set, updateWhere
  };
});

vi.mock('@/lib/db/drizzle', () => ({ db: mocks.db }));
vi.mock('@/lib/db/queries', async () => {
  const { Effect } = await import('effect');
  return {
    getUser: mocks.getUser,
    getUserEffect: Effect.promise(() => mocks.getUser()),
    getUserWithTeam: mocks.getUserWithTeam,
    getTeamForUser: vi.fn(),
    getTeamForUserEffect: Effect.succeed(null)
  };
});
vi.mock('@/lib/auth/session', () => ({
  setSession: mocks.setSession
}));
vi.mock('@/lib/auth/password', async (importOriginal) => ({
  ...await importOriginal(),
  comparePasswords: mocks.comparePasswords,
  hashPassword: mocks.hashPassword
}));
vi.mock('@/lib/auth/rate-limit', async (importOriginal) => {
  const { Effect } = await import('effect');
  return {
    ...await importOriginal(),
    enforceRateLimit: () => Effect.void,
    isRateLimited: () => Effect.succeed(false)
  };
});
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('next/headers', () => ({ cookies: mocks.cookies }));
vi.mock('@/lib/payments/stripe', () => ({ createCheckoutSession: mocks.createCheckoutSession }));
vi.mock('@/lib/email/send', () => ({ sendEmail: vi.fn() }));
vi.mock('next-intl/server', () => ({
  getTranslations: mocks.getTranslations
}));

function form(values) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const user = { id: 1, personId: 5, email: 'owner@example.com', passwordHash: 'stored-hash' };
const passwordFields = {
  currentPassword: 'old-password',
  newPassword: 'new-safe-password-123',
  confirmPassword: 'new-safe-password-123'
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue(user);
  mocks.getUserWithTeam.mockResolvedValue({ user, teamId: 10 });
  mocks.getTranslations.mockResolvedValue((key) => key);
  mocks.comparePasswords.mockResolvedValue(true);
  mocks.hashPassword.mockResolvedValue('new-hash');
  mocks.limit.mockReset();
  mocks.limit.mockResolvedValue([]);
  mocks.returning.mockResolvedValue([user]);
  mocks.db.transaction.mockImplementation((callback) => callback(mocks.db));
  mocks.redirect.mockImplementation((path) => { throw new Error(`redirect:${path}`); });
});

describe('account actions', () => {
  it.each([updateAccount, updatePassword, deleteAccount, inviteTeamMember, removeTeamMember])(
    'rejects unauthenticated access to protected actions',
    async (action) => {
      mocks.getUser.mockResolvedValue(null);
      await expect(action({}, form({}))).rejects.toThrow('User is not authenticated');
      expect(mocks.db.select).not.toHaveBeenCalled();
      expect(mocks.db.update).not.toHaveBeenCalled();
      expect(mocks.db.insert).not.toHaveBeenCalled();
      expect(mocks.db.delete).not.toHaveBeenCalled();
    }
  );

  it('rejects invalid sign-in input before querying', async () => {
    expect(await signIn({}, form({ email: 'invalid', password: 'password' })))
      .toEqual({ error: 'email' });
    expect(mocks.db.select).not.toHaveBeenCalled();
  });

  it('rejects unknown sign-in email without establishing a session', async () => {
    expect(await signIn({}, form({ email: 'user@example.com', password: 'password' })))
      .toEqual({ error: 'invalidCredentials', email: 'user@example.com' });
    // Hashing anyway keeps the response time the same as for a known address.
    expect(mocks.comparePasswords).toHaveBeenCalledWith('password', expect.stringContaining('$argon2id$'));
    expect(mocks.setSession).not.toHaveBeenCalled();
  });

  it('rejects a wrong sign-in password without establishing a session', async () => {
    mocks.limit.mockResolvedValue([{ user, team: null }]);
    mocks.comparePasswords.mockResolvedValue(false);
    expect(await signIn({}, form({ email: user.email, password: 'wrong-password' })))
      .toMatchObject({ error: 'invalidCredentials' });
    expect(mocks.setSession).not.toHaveBeenCalled();
  });

  it('creates a session and redirects after valid sign-in', async () => {
    mocks.limit.mockResolvedValue([{ user, team: null }]);
    await expect(signIn({}, form({ email: user.email, password: 'valid-password' })))
      .rejects.toThrow('redirect:/dashboard');
    expect(mocks.comparePasswords).toHaveBeenCalledWith('valid-password', user.passwordHash);
    expect(mocks.setSession).toHaveBeenCalledWith(user);
  });

  it.each([
    ['incorrect current password', false, passwordFields, 'incorrectCurrentPassword'],
    ['unchanged password', true, { ...passwordFields, newPassword: 'old-password', confirmPassword: 'old-password' }, 'passwordUnchanged'],
    ['mismatched confirmation', true, { ...passwordFields, confirmPassword: 'different-password' }, 'passwordMismatch']
  ])('rejects %s without updating', async (_, valid, fields, error) => {
    mocks.comparePasswords.mockResolvedValue(valid);
    expect(await updatePassword({}, form(fields))).toMatchObject({ error });
    expect(mocks.hashPassword).not.toHaveBeenCalled();
    expect(mocks.db.update).not.toHaveBeenCalled();
  });

  it('hashes and saves a valid new password', async () => {
    mocks.getUserWithTeam.mockResolvedValue({ user, teamId: null });
    mocks.returning.mockResolvedValue([{ sessionVersion: 2 }]);
    expect(await updatePassword({}, form(passwordFields))).toEqual({ success: 'passwordUpdated' });
    expect(mocks.hashPassword).toHaveBeenCalledWith('new-safe-password-123');
    expect(mocks.set).toHaveBeenCalledWith(expect.objectContaining({ passwordHash: 'new-hash' }));
    expect(mocks.setSession).toHaveBeenCalledWith({ id: user.id, sessionVersion: 2 });
    expect(new PgDialect().sqlToQuery(mocks.updateWhere.mock.calls[0][0]).params)
      .toEqual([user.personId]);
  });

  it('rejects account deletion with the wrong password', async () => {
    mocks.comparePasswords.mockResolvedValue(false);
    expect(await deleteAccount({}, form({ password: 'wrong-password' })))
      .toMatchObject({ error: 'deleteIncorrectPassword' });
    expect(mocks.db.update).not.toHaveBeenCalled();
    expect(mocks.db.delete).not.toHaveBeenCalled();
    expect(mocks.cookies).not.toHaveBeenCalled();
  });

  it('updates account details and logs activity in a transaction', async () => {
    const data = { name: 'Updated Name', email: 'updated@example.com' };
    expect(await updateAccount({}, form({ ...data, currentPassword: 'old-password' })))
      .toEqual({ success: 'accountUpdated' });
    expect(mocks.db.transaction).toHaveBeenCalledOnce();
    expect(mocks.set).toHaveBeenCalledWith(expect.objectContaining(data));
    expect(mocks.db.insert).toHaveBeenCalledOnce();
  });

  it('changes the name without a password', async () => {
    expect(await updateAccount({}, form({ name: 'New Name', email: 'Owner@Example.com' })))
      .toEqual({ success: 'accountUpdated' });
    expect(mocks.comparePasswords).not.toHaveBeenCalled();
  });

  it('refuses to change the email without the current password', async () => {
    const data = { name: 'Name', email: 'updated@example.com' };
    expect(await updateAccount({}, form(data))).toEqual({ error: 'emailPasswordRequired' });
    mocks.comparePasswords.mockResolvedValue(false);
    expect(await updateAccount({}, form({ ...data, currentPassword: 'wrong-password' })))
      .toEqual({ error: 'incorrectCurrentPassword' });
    expect(mocks.db.update).not.toHaveBeenCalled();
  });

  it.each([signIn, signUp, updateAccount, inviteTeamMember])('refuses an email longer than its column', async (action) => {
    const email = `${'a'.repeat(250)}@example.com`;
    expect(await action({}, form({ email, name: 'Name', password: 'valid-password' }))).toEqual({ error: 'tooLong' });
  });

  it('refuses oversized redirect and invitation parameters', async () => {
    const long = 'x'.repeat(256);
    expect(await signUp({}, form({ email: 'new@example.com', redirect: long }))).toEqual({ error: 'tooLong' });
    expect(await signUp({}, form({ email: 'new@example.com', inviteId: long }))).toEqual({ error: 'tooLong' });
  });

  it('deletes the account and logs activity in a transaction', async () => {
    const deleteCookie = vi.fn();
    mocks.cookies.mockResolvedValue({ delete: deleteCookie });
    await expect(deleteAccount({}, form({ password: 'valid-password' })))
      .rejects.toThrow('redirect:/sign-in');
    expect(mocks.db.transaction).toHaveBeenCalledOnce();
    expect(mocks.db.update).toHaveBeenCalledOnce();
    expect(mocks.db.delete).toHaveBeenCalledOnce();
    expect(mocks.db.insert).toHaveBeenCalledOnce();
    expect(deleteCookie).toHaveBeenCalledWith('session');
  });

  it.each(['abc', '1abc', '0', '-1', '2147483648'])(
    'rejects malformed invitation ID %s before starting a transaction', async (inviteId) => {
      expect(await signUp({}, form({
        email: 'new@example.com', password: 'new-password', inviteId
      }))).toMatchObject({ error: 'invalidInvitation' });
      expect(mocks.db.transaction).not.toHaveBeenCalled();
      expect(mocks.db.insert).not.toHaveBeenCalled();
    }
  );
});

describe('team invitations', () => {
  const invite = { email: 'member@example.com' };

  function allowOwner() {
    mocks.limit.mockReturnValueOnce({ for: vi.fn().mockResolvedValue([{ id: 1 }]) });
    mocks.limit.mockReturnValueOnce({ for: vi.fn().mockResolvedValue([{ id: 4 }]) });
    mocks.limit.mockReturnValueOnce({ for: vi.fn().mockResolvedValue([{ id: 10 }]) });
  }

  it('rejects users without a team', async () => {
    mocks.getUserWithTeam.mockResolvedValue({ user, teamId: null });
    expect(await inviteTeamMember({}, form(invite))).toEqual({ error: 'noTeam' });
    expect(mocks.db.select).not.toHaveBeenCalled();
    expect(mocks.db.insert).not.toHaveBeenCalled();
  });

  it('rejects existing members', async () => {
    allowOwner();
    mocks.limit.mockResolvedValueOnce([{ user }]);
    expect(await inviteTeamMember({}, form(invite))).toEqual({ error: 'alreadyMember' });
    expect(mocks.db.insert).not.toHaveBeenCalled();
    const query = new PgDialect().sqlToQuery(mocks.where.mock.calls[3][0]);
    expect(query.params).toEqual([invite.email, 10]);
  });

  it('rejects an existing pending invitation scoped to the current team', async () => {
    allowOwner();
    mocks.limit.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 2 }]);
    expect(await inviteTeamMember({}, form(invite))).toEqual({ error: 'invitationExists' });
    expect(mocks.db.insert).not.toHaveBeenCalled();
    const query = new PgDialect().sqlToQuery(mocks.where.mock.calls[4][0]);
    expect(query.params).toEqual([invite.email, 10, 'pending']);
  });

  it('creates an invitation for the current team when no duplicate exists', async () => {
    allowOwner();
    expect(await inviteTeamMember({}, form(invite))).toEqual({ success: 'invitationSent' });
    expect(mocks.db.transaction).toHaveBeenCalledOnce();
    expect(mocks.db.insert).toHaveBeenCalledWith(invitations);
    expect(mocks.values).toHaveBeenCalledWith({
      ...invite, teamId: 10, invitedBy: 1, status: 'pending'
    });
    expect(mocks.values).toHaveBeenCalledWith(expect.objectContaining({
      teamId: 10, peopleRolesId: 1, action: 'INVITE_TEAM_MEMBER'
    }));
  });

  it('rejects invitations when the actor has no active leader role', async () => {
    mocks.limit.mockReturnValueOnce({ for: vi.fn().mockResolvedValue([{ id: 1 }]) });
    const forShare = vi.fn().mockResolvedValue([]);
    mocks.limit.mockReturnValueOnce({ for: forShare });
    expect(await inviteTeamMember({}, form(invite))).toEqual({ error: 'inviteOwnerRequired' });
    expect(forShare).toHaveBeenCalledWith('share');
    expect(mocks.db.insert).not.toHaveBeenCalled();
  });

  it('rejects invitations without a current membership', async () => {
    mocks.limit.mockReturnValueOnce({ for: vi.fn().mockResolvedValue([]) });
    expect(await inviteTeamMember({}, form(invite))).toEqual({ error: 'inviteOwnerRequired' });
    expect(mocks.db.insert).not.toHaveBeenCalled();
  });

  it('accepts a FormData member ID and scopes the deletion to the team', async () => {
    const forUpdate = vi.fn().mockResolvedValue([{ id: 1 }]);
    mocks.limit.mockReturnValueOnce({ for: forUpdate });
    mocks.limit.mockReturnValueOnce({ for: vi.fn().mockResolvedValue([{ id: 4 }]) });
    expect(await removeTeamMember({}, form({ memberId: '2' }))).toEqual({ success: 'memberRemoved' });
    expect(forUpdate).toHaveBeenCalledWith('update');
    expect(mocks.db.transaction).toHaveBeenCalledOnce();
    expect(new PgDialect().sqlToQuery(mocks.updateWhere.mock.calls[0][0]).params)
      .toEqual([2, 10]);
    expect(mocks.values).toHaveBeenCalledWith(expect.objectContaining({
      teamId: 10, peopleRolesId: 1, action: 'REMOVE_TEAM_MEMBER'
    }));
  });

  it.each(['', '0', '-1', '1.5', '2abc', ' 2', '2147483648', '9007199254740992'])(
    'rejects invalid member ID %j before a transaction', async (memberId) => {
      expect(await removeTeamMember({}, form({ memberId }))).toEqual({ error: 'invalid' });
      expect(mocks.db.transaction).not.toHaveBeenCalled();
      expect(mocks.db.delete).not.toHaveBeenCalled();
    }
  );

  it('requires a team before removing a member', async () => {
    mocks.getUserWithTeam.mockResolvedValue({ user, teamId: null });
    expect(await removeTeamMember({}, form({ memberId: '2' }))).toEqual({ error: 'noTeam' });
    expect(mocks.db.transaction).not.toHaveBeenCalled();
  });

  it('does not remove a member when the actor is not a leader', async () => {
    mocks.limit.mockReturnValueOnce({ for: vi.fn().mockResolvedValue([{ id: 1 }]) });
    mocks.limit.mockReturnValueOnce({ for: vi.fn().mockResolvedValue([]) });
    expect(await removeTeamMember({}, form({ memberId: '2' }))).toEqual({ error: 'ownerRequired' });
    expect(mocks.db.delete).not.toHaveBeenCalled();
    expect(mocks.db.insert).not.toHaveBeenCalled();
  });

  it('reports an unknown member without logging a removal', async () => {
    mocks.limit.mockReturnValueOnce({ for: vi.fn().mockResolvedValue([{ id: 1 }]) });
    mocks.limit.mockReturnValueOnce({ for: vi.fn().mockResolvedValue([{ id: 4 }]) });
    mocks.returning.mockResolvedValueOnce([]);
    expect(await removeTeamMember({}, form({ memberId: '2' }))).toEqual({ error: 'memberNotFound' });
    expect(mocks.db.insert).not.toHaveBeenCalled();
  });

});

describe('sign-in checkout parameters', () => {
  const credentials = { email: user.email, password: 'valid-password', redirect: 'checkout' };

  beforeEach(() => {
    mocks.limit.mockResolvedValue([{ user, team: { id: 10 } }]);
  });

  it('rejects an oversized price before signing in', async () => {
    expect(await signIn({}, form({ ...credentials, priceId: 'p'.repeat(256) }))).toEqual({ error: 'tooLong' });
    expect(mocks.setSession).not.toHaveBeenCalled();
  });

  it('goes to the dashboard when checkout has no price', async () => {
    await expect(signIn({}, form(credentials))).rejects.toThrow('redirect:/dashboard');
    expect(mocks.createCheckoutSession).not.toHaveBeenCalled();
  });
});
