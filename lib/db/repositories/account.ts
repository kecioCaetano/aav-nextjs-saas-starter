import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { ACCOUNT_ROLE_ID, LEADER_ROLE_ID } from '@/lib/auth/constants';
import { people, peopleRoles, roles, teamMembers, teams, type Team, type User } from '../schema';
import type { Executor } from './executor';
import { sameEmail } from './same-email';

export type Person = typeof people.$inferSelect;
export type PersonRole = typeof peopleRoles.$inferSelect;
export type Role = typeof roles.$inferSelect;
export type AccountRow = Omit<User, 'passwordHash'> & { passwordHash: string | null };

export type ProfileFields = { name: string; email: string };

export interface AccountRepository {
  /** The active account behind a session's person-role id. */
  findSessionUser(peopleRolesId: number): Promise<AccountRow | null>;
  findForSignIn(email: string): Promise<{ user: AccountRow; team: Team | null } | null>;
  findWithTeam(peopleRolesId: number): Promise<{ user: PersonRole; teamId: number | null } | null>;
  existsWithPassword(email: string): Promise<boolean>;
  /** Creates a verified person; null when the email is already taken. */
  create(email: string, passwordHash: string): Promise<Person | null>;
  addRole(personId: number, roleId: number): Promise<PersonRole | null>;
  findActiveRole(roleId: number): Promise<Role | null>;
  hasLeaderRole(personId: number): Promise<boolean>;
  /** `hasLeaderRole` with a share lock; only meaningful inside a transaction. */
  lockLeaderRole(personId: number): Promise<boolean>;
  /** Also ends every session; returns the version for new ones, or null when there is no such person. */
  updatePassword(personId: number, passwordHash: string): Promise<number | null>;
  /** Changing the address clears its verification. */
  updateProfile(personId: number, profile: ProfileFields): Promise<void>;
  softDelete(personId: number): Promise<void>;
}

const accountColumns = {
  id: peopleRoles.id,
  personId: people.id,
  name: people.name,
  email: people.email,
  passwordHash: people.passwordHash,
  sessionVersion: people.sessionVersion
};

/** Filters shared by every lookup of a usable account. */
const activeAccount = () => [
  eq(peopleRoles.rolesId, ACCOUNT_ROLE_ID),
  isNull(peopleRoles.deletedAt),
  isNull(people.deletedAt),
  isNull(roles.deletedAt)
];

const leaderRoleQuery = (executor: Executor, personId: number) =>
  executor.select({ id: peopleRoles.id })
    .from(peopleRoles)
    .innerJoin(roles, eq(roles.id, peopleRoles.rolesId))
    .where(and(
      eq(peopleRoles.peopleId, personId),
      eq(peopleRoles.rolesId, LEADER_ROLE_ID),
      isNull(peopleRoles.deletedAt),
      isNull(roles.deletedAt)
    ))
    .limit(1);

const accountLookups = (executor: Executor) => ({
  findSessionUser: async (peopleRolesId: number) => {
    const [user] = await executor.select(accountColumns)
      .from(peopleRoles)
      .innerJoin(people, eq(peopleRoles.peopleId, people.id))
      .innerJoin(roles, eq(peopleRoles.rolesId, roles.id))
      .where(and(eq(peopleRoles.id, peopleRolesId), ...activeAccount()))
      .limit(1);
    return user ?? null;
  },
  findForSignIn: async (email: string) => {
    const [account] = await executor.select({ user: accountColumns, team: teams })
      .from(peopleRoles)
      .innerJoin(people, eq(peopleRoles.peopleId, people.id))
      .innerJoin(roles, eq(peopleRoles.rolesId, roles.id))
      .leftJoin(teamMembers, eq(peopleRoles.id, teamMembers.peopleRolesId))
      .leftJoin(teams, eq(teamMembers.teamId, teams.id))
      .where(and(sameEmail(people.email, email), isNotNull(people.passwordHash), ...activeAccount()))
      .limit(1);
    return account ?? null;
  },
  findWithTeam: async (peopleRolesId: number) => {
    const [result] = await executor.select({ user: peopleRoles, teamId: teamMembers.teamId })
      .from(peopleRoles)
      .leftJoin(teamMembers, eq(peopleRoles.id, teamMembers.peopleRolesId))
      .where(eq(peopleRoles.id, peopleRolesId))
      .limit(1);
    return result ?? null;
  },
  existsWithPassword: async (email: string) => {
    const rows = await executor.select().from(people)
      .where(and(sameEmail(people.email, email), isNotNull(people.passwordHash)))
      .limit(1);
    return rows.length > 0;
  }
});

const roleQueries = (executor: Executor) => ({
  addRole: async (personId: number, roleId: number) => {
    const [personRole] = await executor.insert(peopleRoles)
      .values({ peopleId: personId, rolesId: roleId })
      .returning();
    return personRole ?? null;
  },
  findActiveRole: async (roleId: number) => {
    const [role] = await executor.select().from(roles)
      .where(and(eq(roles.id, roleId), isNull(roles.deletedAt)))
      .limit(1);
    return role ?? null;
  },
  hasLeaderRole: async (personId: number) => {
    const [leader] = await leaderRoleQuery(executor, personId);
    return !!leader;
  },
  lockLeaderRole: async (personId: number) => {
    const [leader] = await leaderRoleQuery(executor, personId).for('share');
    return !!leader;
  }
});

const accountWrites = (executor: Executor) => ({
  create: async (email: string, passwordHash: string) => {
    const [person] = await executor.insert(people)
      .values({ email, passwordHash, emailVerifiedAt: new Date() })
      .onConflictDoNothing()
      .returning();
    return person ?? null;
  },
  updatePassword: async (personId: number, passwordHash: string) => {
    const [person] = await executor.update(people)
      .set({ passwordHash, sessionVersion: sql`${people.sessionVersion} + 1` })
      .where(eq(people.id, personId))
      .returning({ sessionVersion: people.sessionVersion });
    return person?.sessionVersion ?? null;
  },
  updateProfile: async (personId: number, { name, email }: ProfileFields) => {
    await executor.update(people).set({
      name,
      email,
      emailVerifiedAt: sql`case when lower(${people.email}) = lower(${email}) then ${people.emailVerifiedAt} else null end`
    }).where(eq(people.id, personId));
  },
  softDelete: async (personId: number) => {
    await executor.update(people)
      .set({
        deletedAt: sql`CURRENT_TIMESTAMP`,
        // Ensure email uniqueness; the suffix needs up to 19 of the column's 255 characters.
        email: sql`CONCAT(LEFT(email, 236), '-', id, '-deleted')`
      })
      .where(eq(people.id, personId));
  }
});

export const makeAccountRepository = (executor: Executor): AccountRepository => ({
  ...accountLookups(executor),
  ...roleQueries(executor),
  ...accountWrites(executor)
});
