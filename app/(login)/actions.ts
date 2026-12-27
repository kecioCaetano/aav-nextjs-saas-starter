'use server';

import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { setSession } from '@/lib/auth/session';
import { createCheckoutSession } from '@/lib/payments/stripe';
import { getUser, getUserWithTeam } from '@/lib/db/queries';
import { ActivityType } from '@/lib/db/schema';
import {
  validatedAction,
  validatedActionWithUser,
  type ActionState
} from '@/lib/auth/middleware';
import { isRateLimited, RATE_LIMITS } from '@/lib/auth/rate-limit';
import { logActivityEffect, run } from './action-support';
import { completeSignUpEffect, signInEffect, signUpEffect } from './auth-effects';
import { deleteAccountEffect, updateAccountEffect, updatePasswordEffect } from './account-effects';
import { inviteTeamMemberEffect, removeTeamMemberEffect } from './team-effects';
import {
  signInSchema,
  signUpSchema,
  completeSignUpSchema,
  updatePasswordSchema,
  deleteAccountSchema,
  updateAccountSchema,
  removeTeamMemberSchema,
  inviteTeamMemberSchema
} from './schemas';

export const signIn = validatedAction(RATE_LIMITS.signIn, signInSchema, async (data) => {
  const outcome = await run(signInEffect(data));
  if (outcome.state) return outcome.state;

  if (data.redirect === 'checkout' && data.priceId) {
    return createCheckoutSession({ team: outcome.signedInTeam, priceId: data.priceId });
  }

  redirect('/dashboard');
});

export const signUp = validatedAction(RATE_LIMITS.signUp, signUpSchema, async (data) => run(signUpEffect(data)));

export const completeSignUp = validatedAction(RATE_LIMITS.completeSignUp, completeSignUpSchema, async (data) => {
  const result = await run(completeSignUpEffect(data));
  if (result.state) return result.state;
  const { createdUser, createdTeam, priceId } = result.created;

  await setSession(createdUser);

  if (priceId) {
    await createCheckoutSession({ team: createdTeam, priceId });
  }

  redirect('/dashboard');
});

export async function signOut(): Promise<void> {
  const user = await getUser();
  // The cookie always goes: a revoked session or a rate limit must not keep anyone signed in.
  if (user && !await run(isRateLimited(RATE_LIMITS.signOut))) {
    const userWithTeam = await getUserWithTeam(user.id);
    await run(logActivityEffect(userWithTeam?.teamId, user.id, ActivityType.SIGN_OUT));
  }
  (await cookies()).delete('session');
}

export const updatePassword = validatedActionWithUser(
  RATE_LIMITS.updatePassword,
  updatePasswordSchema,
  async (data, _, user): Promise<ActionState> => {
    const outcome = await run(updatePasswordEffect(user, data));
    if ('error' in outcome) return outcome;

    // The change ended every session, so this browser needs a new one.
    await setSession({ id: user.id, sessionVersion: outcome.sessionVersion });
    return { success: outcome.success };
  }
);

export const deleteAccount = validatedActionWithUser(
  RATE_LIMITS.deleteAccount,
  deleteAccountSchema,
  async (data, _, user) => {
    const outcome = await run(deleteAccountEffect(user, data.password));
    if ('error' in outcome) return outcome;

    (await cookies()).delete('session');
    redirect('/sign-in');
  }
);

export const updateAccount = validatedActionWithUser(
  RATE_LIMITS.updateAccount,
  updateAccountSchema,
  async (data, _, user) => run(updateAccountEffect(user, data))
);

export const removeTeamMember = validatedActionWithUser(
  RATE_LIMITS.removeTeamMember,
  removeTeamMemberSchema,
  async (data, _, user) => run(removeTeamMemberEffect(user, data.memberId))
);

export const inviteTeamMember = validatedActionWithUser(
  RATE_LIMITS.inviteTeamMember,
  inviteTeamMemberSchema,
  async (data, _, user) => run(inviteTeamMemberEffect(user, data.email))
);
