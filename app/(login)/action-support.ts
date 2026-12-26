import { Effect } from 'effect';
import { getTranslations } from 'next-intl/server';
import type { ActivityRepository } from '@/lib/db/repositories';
import type { ActivityType } from '@/lib/db/schema';
import type { DbError } from '@/lib/effect/errors';
import { RepositoriesLive } from '@/lib/effect/auth-layers';
import { runOrThrow } from '@/lib/effect/run';
import { Repositories } from '@/lib/effect/services';

/** Records a team activity entry; accounts without a team have no log. */
export async function logActivity(
  activity: ActivityRepository,
  teamId: number | null | undefined,
  userId: number,
  type: ActivityType
): Promise<void> {
  if (teamId === null || teamId === undefined) {
    return;
  }
  await activity.create({ teamId, peopleRolesId: userId, action: type, ipAddress: '' });
}

/** `logActivity` outside a transaction. */
export const logActivityEffect = (
  teamId: number | null | undefined,
  userId: number,
  type: ActivityType
): Effect.Effect<void, DbError, Repositories> =>
  Effect.flatMap(Repositories, (repositories) =>
    repositories.use(({ activity }) => logActivity(activity, teamId, userId, type))
  );

/** Runs an action's Effect with the live database layers. */
/** What an account or team action produces before `run` provides the layers. */
export type ActionEffect<A> = Effect.Effect<A, DbError, Repositories>;

export const run = <A, E>(effect: Effect.Effect<A, E, Repositories>): Promise<A> =>
  runOrThrow(effect.pipe(Effect.provide(RepositoriesLive)));

export const translations = Effect.promise(() => getTranslations('ActionMessages'));
