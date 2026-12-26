import { Effect } from 'effect';
import { ActivityType, type User } from '@/lib/db/schema';
import { comparePasswords, hashPassword, newPasswordError } from '@/lib/auth/password';
import { getUserWithTeam } from '@/lib/db/queries';
import type { RepositorySet } from '@/lib/db/repositories';
import { Repositories } from '@/lib/effect/services';
import type { ActionState } from '@/lib/auth/middleware';
import { logActivity, logActivityEffect, translations, type ActionEffect } from './action-support';
import type { UpdateAccountInput, UpdatePasswordInput } from './schemas';

export const updatePasswordEffect = (
  user: User,
  data: UpdatePasswordInput
): ActionEffect<ActionState> =>
  Effect.gen(function* () {
    const { currentPassword, newPassword, confirmPassword } = data;
    const t = yield* translations;
    const repositories = yield* Repositories;

    const isPasswordValid = yield* Effect.promise(() =>
      comparePasswords(currentPassword, user.passwordHash)
    );
    if (!isPasswordValid) {
      return { error: t('incorrectCurrentPassword') };
    }

    if (currentPassword === newPassword) {
      return { error: t('passwordUnchanged') };
    }

    const passwordError = newPasswordError(newPassword, confirmPassword, user.email);
    if (passwordError) return { error: t(passwordError) };

    const newPasswordHash = yield* Effect.promise(() => hashPassword(newPassword));
    const userWithTeam = yield* Effect.promise(() => getUserWithTeam(user.id));

    yield* Effect.all([
      repositories.use(({ account }) => account.updatePassword(user.personId, newPasswordHash)),
      logActivityEffect(userWithTeam?.teamId, user.id, ActivityType.UPDATE_PASSWORD)
    ]);

    return { success: t('passwordUpdated') };
  });

async function softDeleteAccount(
  { account, activity, team }: RepositorySet,
  user: User,
  teamId: number | null | undefined
) {
  await logActivity(activity, teamId, user.id, ActivityType.DELETE_ACCOUNT);
  await account.softDelete(user.personId);

  if (teamId) {
    await team.removeMemberByPersonRole(user.id, teamId);
  }
}

export const deleteAccountEffect = (
  user: User,
  password: string
): ActionEffect<{ error: string; deleted?: undefined } | { deleted: true; error?: undefined }> =>
  Effect.gen(function* () {
    const t = yield* translations;
    const repositories = yield* Repositories;

    const isPasswordValid = yield* Effect.promise(() =>
      comparePasswords(password, user.passwordHash)
    );
    if (!isPasswordValid) {
      return { error: t('deleteIncorrectPassword') };
    }

    const userWithTeam = yield* Effect.promise(() => getUserWithTeam(user.id));
    yield* repositories.transaction((scoped) => softDeleteAccount(scoped, user, userWithTeam?.teamId));

    return { deleted: true as const };
  });

export const updateAccountEffect = (user: User, data: UpdateAccountInput): ActionEffect<ActionState> =>
  Effect.gen(function* () {
    const { name, email } = data;
    const t = yield* translations;
    const repositories = yield* Repositories;
    const userWithTeam = yield* Effect.promise(() => getUserWithTeam(user.id));

    yield* repositories.transaction(async ({ account, activity }) => {
      await account.updateProfile(user.personId, { name, email });
      await logActivity(activity, userWithTeam?.teamId, user.id, ActivityType.UPDATE_ACCOUNT);
    });

    return { success: t('accountUpdated') };
  });
