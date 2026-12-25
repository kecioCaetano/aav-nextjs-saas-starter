import { and, eq, isNull } from 'drizzle-orm';
import { Effect } from 'effect';
import { db } from './drizzle';
import { peopleRoles, people, roles, teamMembers } from './schema';
import type { TeamSubscription } from './repositories';
import type { PublicUser, User } from './schema';
import { ACCOUNT_ROLE_ID, LEADER_ROLE_ID } from '@/lib/auth/constants';
import { AuthLive, RepositoriesLive } from '@/lib/effect/auth-layers';
import { UnauthenticatedError } from '@/lib/effect/errors';
import { runOrThrow } from '@/lib/effect/run';
import { Db, Repositories, SessionStore } from '@/lib/effect/services';

const ACTIVITY_LOG_LIMIT = 10;

export const getUserEffect = Effect.gen(function* () {
  const sessions = yield* SessionStore;
  const database = yield* Db;

  const token = yield* sessions.readToken;
  if (!token) {
    return null;
  }

  const sessionData = yield* sessions.verify(token);
  if (
    !sessionData ||
    !sessionData.user ||
    typeof sessionData.user.id !== 'number'
  ) {
    return null;
  }

  if (new Date(sessionData.expires) < new Date()) {
    return null;
  }

  const [user] = yield* database.use((d) =>
    d
      .select({
        id: peopleRoles.id,
        personId: people.id,
        name: people.name,
        email: people.email,
        passwordHash: people.passwordHash,
      })
      .from(peopleRoles)
      .innerJoin(people, eq(peopleRoles.peopleId, people.id))
      .innerJoin(roles, eq(peopleRoles.rolesId, roles.id))
      .where(and(
        eq(peopleRoles.id, sessionData.user.id),
        eq(peopleRoles.rolesId, ACCOUNT_ROLE_ID),
        isNull(peopleRoles.deletedAt),
        isNull(people.deletedAt),
        isNull(roles.deletedAt),
      ))
      .limit(1)
  );

  if (!user || !user.passwordHash) {
    return null;
  }

  return { ...user, passwordHash: user.passwordHash } satisfies User;
});

export async function getUser(): Promise<User | null> {
  return runOrThrow(getUserEffect.pipe(Effect.provide(AuthLive)));
}

export async function getPublicUser(): Promise<PublicUser | null> {
  const user = await getUser();
  return user ? { id: user.id, name: user.name, email: user.email } : null;
}

export const getTeamByStripeCustomerIdEffect = (customerId: string) =>
  Effect.gen(function* () {
    const repositories = yield* Repositories;
    const found = yield* repositories.use(({ team }) => team.findByStripeCustomerId(customerId));
    return found ?? null;
  });

export async function getTeamByStripeCustomerId(customerId: string) {
  return runOrThrow(getTeamByStripeCustomerIdEffect(customerId).pipe(Effect.provide(RepositoriesLive)));
}

export const updateTeamSubscriptionEffect = (teamId: number, subscription: TeamSubscription) =>
  Effect.gen(function* () {
    const repositories = yield* Repositories;
    yield* repositories.use(({ team }) => team.updateSubscription(teamId, subscription));
  });

export async function updateTeamSubscription(
  teamId: number,
  subscriptionData: TeamSubscription
) {
  await runOrThrow(updateTeamSubscriptionEffect(teamId, subscriptionData).pipe(Effect.provide(RepositoriesLive)));
}

export async function getUserWithTeam(userId: number) {
  const result = await db
    .select({
      user: peopleRoles,
      teamId: teamMembers.teamId
    })
    .from(peopleRoles)
    .leftJoin(teamMembers, eq(peopleRoles.id, teamMembers.peopleRolesId))
    .where(eq(peopleRoles.id, userId))
    .limit(1);

  return result[0];
}

const getActivityLogsEffect = Effect.gen(function* () {
  const user = yield* getUserEffect;
  if (!user) {
    return yield* new UnauthenticatedError({ message: 'User not authenticated' });
  }

  const repositories = yield* Repositories;
  return yield* repositories.use(({ activity }) =>
    activity.findRecentByPersonRole(user.id, ACTIVITY_LOG_LIMIT)
  );
});

export async function getActivityLogs() {
  return runOrThrow(getActivityLogsEffect.pipe(Effect.provide(AuthLive)));
}

export const getTeamForUserEffect = Effect.gen(function* () {
  const user = yield* getUserEffect;
  if (!user) {
    return null;
  }

  const repositories = yield* Repositories;
  const result = yield* repositories.use(({ team }) => team.findForMember(user.id));

  if (!result?.team) return null;
  const database = yield* Db;
  const [leader] = yield* database.use((d) =>
    d
      .select({ id: peopleRoles.id })
      .from(peopleRoles)
      .innerJoin(roles, eq(roles.id, peopleRoles.rolesId))
      .where(and(
        eq(peopleRoles.peopleId, user.personId),
        eq(peopleRoles.rolesId, LEADER_ROLE_ID),
        isNull(peopleRoles.deletedAt),
        isNull(roles.deletedAt)
      ))
      .limit(1)
  );
  return {
    ...result.team,
    isLeader: !!leader,
    teamMembers: result.team.teamMembers.map((member) => ({
      ...member,
      user: { id: member.user.id, name: member.user.person.name, email: member.user.person.email },
    })),
  };
});

export async function getTeamForUser() {
  return runOrThrow(getTeamForUserEffect.pipe(Effect.provide(AuthLive)));
}
