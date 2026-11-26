'use server';

import { z } from 'zod';
import { and, eq, gt, isNotNull, isNull, lt, lte, sql } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { db } from '@/lib/db/drizzle';
import {
  User,
  people,
  peopleRoles,
  roles,
  teams,
  teamMembers,
  activityLogs,
  type NewActivityLog,
  ActivityType,
  invitations,
  signupVerifications
} from '@/lib/db/schema';
import { ACCOUNT_ROLE_ID, LEADER_ROLE_ID } from '@/lib/auth/constants';
import { setSession } from '@/lib/auth/session';
import { comparePasswords, hashPassword, newPasswordError } from '@/lib/auth/password';
import { PASSWORD_MAX_INPUT_LENGTH } from '@/lib/auth/password-policy';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { createCheckoutSession } from '@/lib/payments/stripe';
import { getUser, getUserWithTeam } from '@/lib/db/queries';
import { getTranslations } from 'next-intl/server';
import { sendEmail } from '@/lib/email/send';
import {
  validatedAction,
  validatedActionWithUser
} from '@/lib/auth/middleware';

async function logActivity(
  teamId: number | null | undefined,
  userId: number,
  type: ActivityType,
  ipAddress?: string,
  database: Pick<typeof db, 'insert'> = db
) {
  if (teamId === null || teamId === undefined) {
    return;
  }
  const newActivity: NewActivityLog = {
    teamId,
    peopleRolesId: userId,
    action: type,
    ipAddress: ipAddress || ''
  };
  await database.insert(activityLogs).values(newActivity);
}

const signInSchema = z.object({
  email: z.string().email().min(3).max(255),
  password: z.string().min(8).max(PASSWORD_MAX_INPUT_LENGTH)
});

export const signIn = validatedAction(signInSchema, async (data, formData) => {
  const { email, password } = data;
  const t = await getTranslations('ActionMessages');

  const userWithTeam = await db
    .select({
      user: {
        id: peopleRoles.id,
        personId: people.id,
        name: people.name,
        email: people.email,
        passwordHash: people.passwordHash
      },
      team: teams
    })
    .from(peopleRoles)
    .innerJoin(people, eq(peopleRoles.peopleId, people.id))
    .innerJoin(roles, eq(peopleRoles.rolesId, roles.id))
    .leftJoin(teamMembers, eq(peopleRoles.id, teamMembers.peopleRolesId))
    .leftJoin(teams, eq(teamMembers.teamId, teams.id))
    .where(and(
      eq(people.email, email),
      eq(peopleRoles.rolesId, ACCOUNT_ROLE_ID),
      isNull(people.deletedAt),
      isNull(peopleRoles.deletedAt),
      isNull(roles.deletedAt)
    ))
    .limit(1);

  if (userWithTeam.length === 0) {
    return {
      error: t('invalidCredentials'),
      email
    };
  }

  const { user: foundUser, team: foundTeam } = userWithTeam[0];

  const isPasswordValid = foundUser.passwordHash && await comparePasswords(
    password,
    foundUser.passwordHash
  );

  if (!isPasswordValid) {
    return {
      error: t('invalidCredentials'),
      email
    };
  }

  await Promise.all([
    setSession(foundUser),
    logActivity(foundTeam?.id, foundUser.id, ActivityType.SIGN_IN)
  ]);

  const redirectTo = formData.get('redirect') as string | null;
  if (redirectTo === 'checkout') {
    const priceId = formData.get('priceId') as string;
    return createCheckoutSession({ team: foundTeam, priceId });
  }

  redirect('/dashboard');
});

const signUpSchema = z.object({
  email: z.string().email().min(3).max(255),
  inviteId: z.string().optional(),
  redirect: z.string().optional(),
  priceId: z.string().max(255).optional()
});

class SignupUserAlreadyExists extends Error {}

function hashSignupToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export const signUp = validatedAction(signUpSchema, async (data) => {
  const { email, inviteId } = data;
  const t = await getTranslations('ActionMessages');

  const invitationId = inviteId ? Number(inviteId) : null;
  if (
    inviteId &&
    (!/^[1-9]\d*$/.test(inviteId) ||
      !Number.isSafeInteger(invitationId) ||
      Number(invitationId) > 2147483647)
  ) {
    return { error: t('invalidInvitation'), email };
  }

  const existingUser = await db
    .select()
    .from(people)
    .where(and(eq(people.email, email), isNotNull(people.passwordHash)))
    .limit(1);

  if (existingUser.length > 0) {
    return { success: t('signupEmailSent'), email };
  }

  if (!process.env.BASE_URL) {
    throw new Error('BASE_URL is not configured');
  }
  const baseUrl = new URL(process.env.BASE_URL);
  if (
    baseUrl.username || baseUrl.password ||
    (baseUrl.protocol !== 'https:' &&
      !(process.env.NODE_ENV !== 'production' &&
        baseUrl.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(baseUrl.hostname)))
  ) {
    throw new Error('BASE_URL must use HTTPS, except for local development');
  }

  const token = randomBytes(32).toString('hex');
  const now = new Date();
  const values = {
    email,
    tokenHash: hashSignupToken(token),
    invitationId,
    priceId: data.redirect === 'checkout' && data.priceId ? data.priceId : null,
    createdAt: now,
    expiresAt: new Date(now.getTime() + 60 * 60 * 1000)
  };
  await db.delete(signupVerifications).where(lt(signupVerifications.expiresAt, now));
  const [request] = await db.insert(signupVerifications).values(values)
    .onConflictDoUpdate({
      target: signupVerifications.email,
      set: values,
      setWhere: lte(signupVerifications.createdAt, new Date(now.getTime() - 60_000))
    }).returning({ email: signupVerifications.email });
  if (!request) return { success: t('signupEmailSent'), email };

  const url = new URL('/complete-sign-up', baseUrl);
  url.hash = token;
  try {
    await sendEmail({
      to: email,
      subject: t('signupEmailSubject'),
      text: t('signupEmailBody', { url: url.toString() })
    });
  } catch (error) {
    console.error('Signup verification email delivery failed:', error instanceof Error ? error.name : 'UnknownError');
    await db.delete(signupVerifications)
      .where(eq(signupVerifications.tokenHash, values.tokenHash));
    return { error: t('signupEmailFailed'), email };
  }
  return { success: t('signupEmailSent'), email };
});

const completeSignUpSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password: z.string().max(PASSWORD_MAX_INPUT_LENGTH),
  confirmPassword: z.string().max(PASSWORD_MAX_INPUT_LENGTH)
});

export const completeSignUp = validatedAction(completeSignUpSchema, async ({ token, password, confirmPassword }) => {
  const t = await getTranslations('ActionMessages');
  const tokenHash = hashSignupToken(token);
  const [pending] = await db.select({ email: signupVerifications.email })
    .from(signupVerifications)
    .where(and(
      eq(signupVerifications.tokenHash, tokenHash),
      gt(signupVerifications.expiresAt, new Date())
    )).limit(1);
  if (!pending) return { error: t('invalidSignupToken') };

  const passwordError = newPasswordError(password, confirmPassword, pending.email);
  if (passwordError) return { error: t(passwordError) };

  const passwordHash = await hashPassword(password);
  let result;
  try {
    result = await db.transaction(async (tx) => {
      const [verification] = await tx.delete(signupVerifications)
        .where(and(
          eq(signupVerifications.tokenHash, tokenHash),
          gt(signupVerifications.expiresAt, new Date())
        )).returning();
      if (!verification) return { invalidToken: true as const };
      const { email, invitationId, priceId } = verification;
      const [accountRole] = await tx.select().from(roles)
        .where(and(eq(roles.id, ACCOUNT_ROLE_ID), isNull(roles.deletedAt)))
        .limit(1);
      if (!accountRole) throw new Error('Account role not found or deleted');

      let invitation: typeof invitations.$inferSelect | undefined;
      if (invitationId !== null) {
        [invitation] = await tx
          .update(invitations)
          .set({ status: 'accepted' })
          .where(
            and(
              eq(invitations.id, invitationId),
              eq(invitations.email, email),
              eq(invitations.status, 'pending')
            )
          )
          .returning();

        if (!invitation) return { invalidInvitation: true as const };
      }

      const [person] = await tx
        .insert(people)
        .values({
          email,
          passwordHash,
          emailVerifiedAt: new Date()
        })
        .onConflictDoNothing()
        .returning();

      if (!person) throw new SignupUserAlreadyExists();
      const [personRole] = await tx.insert(peopleRoles).values({
        peopleId: person.id,
        rolesId: ACCOUNT_ROLE_ID
      }).returning();
      if (!personRole) throw new Error('Failed to assign account role');
      const createdUser: User = {
        id: personRole.id,
        personId: person.id,
        name: person.name,
        email: person.email,
        passwordHash
      };

      let createdTeam: typeof teams.$inferSelect;
      if (invitation) {
        const [team] = await tx
          .select()
          .from(teams)
          .where(eq(teams.id, invitation.teamId))
          .limit(1);
        if (!team) throw new Error('Invited team not found');
        createdTeam = team;
        await logActivity(team.id, createdUser.id, ActivityType.ACCEPT_INVITATION, undefined, tx);
      } else {
        const [leaderRole] = await tx.select({ id: roles.id }).from(roles)
          .where(and(eq(roles.id, LEADER_ROLE_ID), isNull(roles.deletedAt)))
          .limit(1);
        if (!leaderRole) throw new Error('Leader role not found or deleted');
        await tx.insert(peopleRoles).values({
          peopleId: person.id,
          rolesId: LEADER_ROLE_ID
        });
        const [team] = await tx
          .insert(teams)
          .values({ name: `${email}'s Team` })
          .returning();
        if (!team) throw new Error('Failed to create team');
        createdTeam = team;
        await logActivity(team.id, createdUser.id, ActivityType.CREATE_TEAM, undefined, tx);
      }

      await tx.insert(teamMembers).values({
        peopleRolesId: createdUser.id,
        teamId: createdTeam.id
      });
      await logActivity(createdTeam.id, createdUser.id, ActivityType.SIGN_UP, undefined, tx);
      return { createdUser, createdTeam, priceId };
    });
  } catch (error) {
    if (error instanceof SignupUserAlreadyExists) {
      return { error: t('createUserFailed') };
    }
    throw error;
  }

  if ('invalidToken' in result) {
    return { error: t('invalidSignupToken') };
  }
  if ('invalidInvitation' in result) {
    return { error: t('invalidInvitation') };
  }

  await setSession(result.createdUser);

  if (result.priceId) {
    await createCheckoutSession({ team: result.createdTeam, priceId: result.priceId });
  }

  redirect('/dashboard');
});

export async function signOut() {
  const user = await getUser();
  if (!user) throw new Error('User is not authenticated');
  const userWithTeam = await getUserWithTeam(user.id);
  await logActivity(userWithTeam?.teamId, user.id, ActivityType.SIGN_OUT);
  (await cookies()).delete('session');
}

const updatePasswordSchema = z.object({
  currentPassword: z.string().min(8).max(PASSWORD_MAX_INPUT_LENGTH),
  newPassword: z.string().max(PASSWORD_MAX_INPUT_LENGTH),
  confirmPassword: z.string().max(PASSWORD_MAX_INPUT_LENGTH)
});

export const updatePassword = validatedActionWithUser(
  updatePasswordSchema,
  async (data, _, user) => {
    const { currentPassword, newPassword, confirmPassword } = data;
    const t = await getTranslations('ActionMessages');

    const isPasswordValid = await comparePasswords(
      currentPassword,
      user.passwordHash
    );

    if (!isPasswordValid) {
      return { error: t('incorrectCurrentPassword') };
    }

    if (currentPassword === newPassword) {
      return { error: t('passwordUnchanged') };
    }

    const passwordError = newPasswordError(newPassword, confirmPassword, user.email);
    if (passwordError) return { error: t(passwordError) };

    const newPasswordHash = await hashPassword(newPassword);
    const userWithTeam = await getUserWithTeam(user.id);

    await Promise.all([
      db
        .update(people)
        .set({ passwordHash: newPasswordHash })
        .where(eq(people.id, user.personId)),
      logActivity(userWithTeam?.teamId, user.id, ActivityType.UPDATE_PASSWORD)
    ]);

    return {
      success: t('passwordUpdated')
    };
  }
);

const deleteAccountSchema = z.object({
  password: z.string().min(8).max(PASSWORD_MAX_INPUT_LENGTH)
});

export const deleteAccount = validatedActionWithUser(
  deleteAccountSchema,
  async (data, _, user) => {
    const { password } = data;
    const t = await getTranslations('ActionMessages');

    const isPasswordValid = await comparePasswords(password, user.passwordHash);
    if (!isPasswordValid) {
      return { error: t('deleteIncorrectPassword') };
    }

    const userWithTeam = await getUserWithTeam(user.id);

    await db.transaction(async (tx) => {
      await logActivity(
        userWithTeam?.teamId,
        user.id,
        ActivityType.DELETE_ACCOUNT,
        undefined,
        tx
      );

      await tx
        .update(people)
        .set({
          deletedAt: sql`CURRENT_TIMESTAMP`,
          email: sql`CONCAT(email, '-', id, '-deleted')` // Ensure email uniqueness
        })
        .where(eq(people.id, user.personId));

      if (userWithTeam?.teamId) {
        await tx
          .delete(teamMembers)
          .where(
            and(
              eq(teamMembers.peopleRolesId, user.id),
              eq(teamMembers.teamId, userWithTeam.teamId)
            )
          );
      }
    });

    (await cookies()).delete('session');
    redirect('/sign-in');
  }
);

const updateAccountSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  email: z.string().email('Invalid email address')
});

export const updateAccount = validatedActionWithUser(
  updateAccountSchema,
  async (data, _, user) => {
    const { name, email } = data;
    const t = await getTranslations('ActionMessages');
    const userWithTeam = await getUserWithTeam(user.id);

    await db.transaction(async (tx) => {
      await tx.update(people).set({
        name,
        email,
        emailVerifiedAt: sql`case when ${people.email} = ${email} then ${people.emailVerifiedAt} else null end`
      }).where(eq(people.id, user.personId));
      await logActivity(
        userWithTeam?.teamId,
        user.id,
        ActivityType.UPDATE_ACCOUNT,
        undefined,
        tx
      );
    });

    return { name, success: t('accountUpdated') };
  }
);

const removeTeamMemberSchema = z.object({
  memberId: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .refine((id) => Number.isSafeInteger(id) && id <= 2147483647)
});

async function hasLeaderRole(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], personId: number) {
  const [leader] = await tx.select({ id: peopleRoles.id })
    .from(peopleRoles)
    .innerJoin(roles, eq(roles.id, peopleRoles.rolesId))
    .where(and(
      eq(peopleRoles.peopleId, personId),
      eq(peopleRoles.rolesId, LEADER_ROLE_ID),
      isNull(peopleRoles.deletedAt),
      isNull(roles.deletedAt)
    ))
    .limit(1)
    .for('share');
  return !!leader;
}

export const removeTeamMember = validatedActionWithUser(
  removeTeamMemberSchema,
  async (data, _, user) => {
    const { memberId } = data;
    const t = await getTranslations('ActionMessages');
    const userWithTeam = await getUserWithTeam(user.id);

    if (!userWithTeam?.teamId) {
      return { error: t('noTeam') };
    }

    const teamId = userWithTeam.teamId;
    const outcome = await db.transaction(async (tx) => {
      const [membership] = await tx
        .select()
        .from(teamMembers)
        .where(and(eq(teamMembers.peopleRolesId, user.id), eq(teamMembers.teamId, teamId)))
        .limit(1)
        .for('update');

      if (!membership || !await hasLeaderRole(tx, user.personId)) return 'ownerRequired' as const;
      if (membership.id === memberId) return 'cannotRemoveSelf' as const;

      const [removed] = await tx
        .delete(teamMembers)
        .where(and(eq(teamMembers.id, memberId), eq(teamMembers.teamId, teamId)))
        .returning({ id: teamMembers.id });

      if (!removed) return 'memberNotFound' as const;

      await logActivity(teamId, user.id, ActivityType.REMOVE_TEAM_MEMBER, undefined, tx);
      return 'memberRemoved' as const;
    });

    return outcome === 'memberRemoved'
      ? { success: t(outcome) }
      : { error: t(outcome) };
  }
);

const inviteTeamMemberSchema = z.object({
  email: z.string().email('Invalid email address')
});

export const inviteTeamMember = validatedActionWithUser(
  inviteTeamMemberSchema,
  async (data, _, user) => {
    const { email } = data;
    const t = await getTranslations('ActionMessages');
    const userWithTeam = await getUserWithTeam(user.id);

    if (!userWithTeam?.teamId) {
      return { error: t('noTeam') };
    }

    const teamId = userWithTeam.teamId;
    const outcome = await db.transaction(async (tx) => {
      const [membership] = await tx
        .select()
        .from(teamMembers)
        .where(and(eq(teamMembers.peopleRolesId, user.id), eq(teamMembers.teamId, teamId)))
        .limit(1)
        .for('update');

      if (!membership || !await hasLeaderRole(tx, user.personId)) return 'inviteOwnerRequired' as const;

      // Serialize invitation checks for the team, including requests by different owners.
      const [team] = await tx.select().from(teams).where(eq(teams.id, teamId)).limit(1).for('update');
      if (!team) throw new Error('Team not found');

      const existingMember = await tx
        .select()
        .from(people)
        .innerJoin(peopleRoles, eq(peopleRoles.peopleId, people.id))
        .leftJoin(teamMembers, eq(peopleRoles.id, teamMembers.peopleRolesId))
        .where(and(eq(people.email, email), eq(teamMembers.teamId, teamId)))
        .limit(1);

      if (existingMember.length > 0) return 'alreadyMember' as const;

      const existingInvitation = await tx
        .select()
        .from(invitations)
        .where(
          and(
            eq(invitations.email, email),
            eq(invitations.teamId, teamId),
            eq(invitations.status, 'pending')
          )
        )
        .limit(1);

      if (existingInvitation.length > 0) return 'invitationExists' as const;

      await tx.insert(invitations).values({
        teamId,
        email,
        invitedBy: user.id,
        status: 'pending'
      });

      await logActivity(teamId, user.id, ActivityType.INVITE_TEAM_MEMBER, undefined, tx);
      return 'invitationSent' as const;
    });

    // TODO: Send invitation email and include ?inviteId={id} to sign-up URL
    // await sendInvitationEmail(email, userWithTeam.team.name)

    return outcome === 'invitationSent'
      ? { success: t(outcome) }
      : { error: t(outcome) };
  }
);
