import { Effect, Layer } from 'effect';
import { getTranslations } from 'next-intl/server';
import type { ActivityRepository } from '@/lib/db/repositories';
import type { ActivityType } from '@/lib/db/schema';
import { DbLive, RepositoriesLive } from '@/lib/effect/auth-layers';
import { runOrThrow } from '@/lib/effect/run';
import { Repositories, type Db } from '@/lib/effect/services';

/** Records a team activity entry; accounts without a team have no log. */
export async function logActivity(
  activity: ActivityRepository,
  teamId: number | null | undefined,
  userId: number,
  type: ActivityType
) {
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
) =>
  Effect.flatMap(Repositories, (repositories) =>
    repositories.use(({ activity }) => logActivity(activity, teamId, userId, type))
  );

/** Runs an action's Effect with the live database layers. */
export const run = <A, E>(effect: Effect.Effect<A, E, Db | Repositories>) =>
  runOrThrow(effect.pipe(Effect.provide(Layer.mergeAll(DbLive, RepositoriesLive))));

export const translations = Effect.promise(() => getTranslations('ActionMessages'));
