import { Effect } from 'effect';
import type { RepositorySet, TeamSubscription } from './repositories';
import type { ActivityEntry } from './repositories/activity';
import type { PublicUser, Team, TeamDataWithMembers, User } from './schema';
import { AuthLive, RepositoriesLive } from '@/lib/effect/auth-layers';
import { UnauthenticatedError, type DbError } from '@/lib/effect/errors';
import { runOrThrow } from '@/lib/effect/run';
import { Repositories, SessionStore } from '@/lib/effect/services';

const ACTIVITY_LOG_LIMIT = 10;

type UserWithTeam = NonNullable<Awaited<ReturnType<RepositorySet['account']['findWithTeam']>>>;

export const getUserEffect = Effect.gen(function* () {
  const sessions = yield* SessionStore;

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

  const repositories = yield* Repositories;
  const personRoleId = sessionData.user.id;
  const user = yield* repositories.use(({ account }) => account.findSessionUser(personRoleId));

  if (!user || !user.passwordHash || user.sessionVersion !== sessionData.version) {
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

export const getTeamByStripeCustomerIdEffect = (
  customerId: string
): Effect.Effect<Team | null, DbError, Repositories> =>
  Effect.gen(function* () {
    const repositories = yield* Repositories;
    return yield* repositories.use(({ team }) => team.findByStripeCustomerId(customerId));
  });

export async function getTeamByStripeCustomerId(customerId: string): Promise<Team | null> {
  return runOrThrow(getTeamByStripeCustomerIdEffect(customerId).pipe(Effect.provide(RepositoriesLive)));
}

export const updateTeamSubscriptionEffect = (
  teamId: number,
  subscription: TeamSubscription
): Effect.Effect<void, DbError, Repositories> =>
  Effect.gen(function* () {
    const repositories = yield* Repositories;
    yield* repositories.use(({ team }) => team.updateSubscription(teamId, subscription));
  });

export async function updateTeamSubscription(
  teamId: number,
  subscriptionData: TeamSubscription
): Promise<void> {
  await runOrThrow(updateTeamSubscriptionEffect(teamId, subscriptionData).pipe(Effect.provide(RepositoriesLive)));
}

export async function getUserWithTeam(userId: number): Promise<UserWithTeam | null> {
  return runOrThrow(
    Effect.flatMap(Repositories, (repositories) =>
      repositories.use(({ account }) => account.findWithTeam(userId))
    ).pipe(Effect.provide(RepositoriesLive))
  );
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

export async function getActivityLogs(): Promise<ActivityEntry[]> {
  return runOrThrow(getActivityLogsEffect.pipe(Effect.provide(AuthLive)));
}

export const getTeamForUserEffect = Effect.gen(function* () {
  const user = yield* getUserEffect;
  if (!user) {
    return null;
  }

  const repositories = yield* Repositories;
  const [result, isLeader] = yield* Effect.all(
    [
      repositories.use(({ team }) => team.findForMember(user.id)),
      repositories.use(({ account }) => account.hasLeaderRole(user.personId))
    ],
    { concurrency: 'unbounded' }
  );

  if (!result?.team) return null;
  return {
    ...result.team,
    isLeader,
    teamMembers: result.team.teamMembers.map((member) => ({
      ...member,
      user: { id: member.user.id, name: member.user.person.name, email: member.user.person.email },
    })),
  };
});

export async function getTeamForUser(): Promise<TeamDataWithMembers | null> {
  return runOrThrow(getTeamForUserEffect.pipe(Effect.provide(AuthLive)));
}
