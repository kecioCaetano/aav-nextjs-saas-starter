import { Effect } from 'effect';
import { ActivityType, type User } from '@/lib/db/schema';
import { comparePasswords, hashPassword, newPasswordError } from '@/lib/auth/password';
import { getUserWithTeam } from '@/lib/db/queries';
import type { RepositorySet } from '@/lib/db/repositories';
import type { DbError } from '@/lib/effect/errors';
import { Repositories } from '@/lib/effect/services';
import type { ActionState } from '@/lib/auth/middleware';
import { logActivity, logActivityEffect, translations, type ActionEffect } from './action-support';
import type { UpdateAccountInput, UpdatePasswordInput } from './schemas';

/** PostgreSQL's code for a duplicate key. */
const UNIQUE_VIOLATION = '23505';

type PasswordChange =
  | { error: string }
  | { success: string; sessionVersion: number };

export const updatePasswordEffect = (
  user: User,
  data: UpdatePasswordInput
): ActionEffect<PasswordChange> =>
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

    const [sessionVersion] = yield* Effect.all([
      repositories.use(({ account }) => account.updatePassword(user.personId, newPasswordHash)),
      logActivityEffect(userWithTeam?.teamId, user.id, ActivityType.UPDATE_PASSWORD)
    ]);

    if (sessionVersion === null) return yield* Effect.die(new Error('Account not found'));
    return { success: t('passwordUpdated'), sessionVersion };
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

/** Why this address change is refused, or null; the address is what signs in to the account. */
const emailChangeError = (user: User, { email, currentPassword }: UpdateAccountInput) =>
  Effect.promise(async () => {
    if (email === user.email.toLowerCase()) return null;
    if (!currentPassword) return 'emailPasswordRequired' as const;
    return await comparePasswords(currentPassword, user.passwordHash)
      ? null
      : 'incorrectCurrentPassword' as const;
  });

const isEmailTaken = ({ cause }: DbError) =>
  cause instanceof Error && 'code' in cause && cause.code === UNIQUE_VIOLATION;

export const updateAccountEffect = (user: User, data: UpdateAccountInput): ActionEffect<ActionState> =>
  Effect.gen(function* () {
    const { name, email } = data;
    const t = yield* translations;
    const repositories = yield* Repositories;

    const refusal = yield* emailChangeError(user, data);
    if (refusal) return { error: t(refusal) };

    const userWithTeam = yield* Effect.promise(() => getUserWithTeam(user.id));

    return yield* repositories.transaction(async ({ account, activity }) => {
      await account.updateProfile(user.personId, { name, email });
      await logActivity(activity, userWithTeam?.teamId, user.id, ActivityType.UPDATE_ACCOUNT);
      return { success: t('accountUpdated') };
    }).pipe(
      Effect.catchTag('DbError', (error) =>
        isEmailTaken(error) ? Effect.succeed({ error: t('emailUnavailable') }) : Effect.fail(error)
      )
    );
  });
