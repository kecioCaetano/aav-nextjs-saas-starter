import { Effect } from 'effect';
import { createHash, randomBytes } from 'node:crypto';
import {
  ActivityType,
  type Invitation,
  type Team,
  type User
} from '@/lib/db/schema';
import {
  ACCOUNT_ROLE_ID,
  LEADER_ROLE_ID,
  MAX_INT4,
  SIGNUP_COOLDOWN_MS,
  SIGNUP_TOKEN_TTL_MS
} from '@/lib/auth/constants';
import { setSession } from '@/lib/auth/session';
import { isProduction, requireEnv } from '@/lib/env';
import { logError } from '@/lib/log';
import { comparePasswords, DECOY_PASSWORD_HASH, hashPassword, newPasswordError } from '@/lib/auth/password';
import { sendEmail } from '@/lib/email/send';
import type { NewSignupVerification, RepositorySet } from '@/lib/db/repositories';
import { Repositories, type EmailMessage } from '@/lib/effect/services';
import type { ActionState } from '@/lib/auth/middleware';
import { logActivity, logActivityEffect, translations, type ActionEffect } from './action-support';
import type { CompleteSignUpInput, SignInInput, SignUpInput } from './schemas';

const TEAM_NAME_MAX_LENGTH = 100;

class SignupUserAlreadyExists extends Error {}

function hashSignupToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

const findAccountWithTeam = (email: string) =>
  Effect.flatMap(Repositories, (repositories) =>
    repositories.use(({ account }) => account.findForSignIn(email))
  );

type SignInOutcome =
  | { state: ActionState; signedInTeam?: undefined }
  | { signedInTeam: Team | null; state?: undefined };

export const signInEffect = ({ email, password }: SignInInput): ActionEffect<SignInOutcome> =>
  Effect.gen(function* () {
    const t = yield* translations;
    const found = yield* findAccountWithTeam(email);
    // Unknown addresses take as long as wrong passwords, so timing does not reveal accounts.
    const isPasswordValid = yield* Effect.promise(() =>
      comparePasswords(password, found?.user.passwordHash ?? DECOY_PASSWORD_HASH)
    );
    if (!found?.user.passwordHash || !isPasswordValid) return { state: { error: t('invalidCredentials'), email } };

    const { user: foundUser, team: foundTeam } = found;
    yield* Effect.all(
      [
        Effect.promise(async () => setSession(foundUser)),
        logActivityEffect(foundTeam?.id, foundUser.id, ActivityType.SIGN_IN)
      ],
      { concurrency: 'unbounded' }
    );

    return { signedInTeam: foundTeam };
  });

function isValidInvitationId(inviteId: string) {
  return /^[1-9]\d*$/.test(inviteId) && Number.isSafeInteger(Number(inviteId)) && Number(inviteId) <= MAX_INT4;
}

function getSignupBaseUrl() {
  const baseUrl = new URL(requireEnv('BASE_URL'));
  const isLocalDevelopment =
    !isProduction() &&
    baseUrl.protocol === 'http:' &&
    ['localhost', '127.0.0.1'].includes(baseUrl.hostname);
  if (baseUrl.username || baseUrl.password || (baseUrl.protocol !== 'https:' && !isLocalDevelopment)) {
    throw new Error('BASE_URL must use HTTPS, except for local development');
  }
  return baseUrl;
}

/** Stores the pending verification; false while the per-address cooldown blocks a replacement. */
const storeVerificationRequest = (values: NewSignupVerification, now: Date) =>
  Effect.gen(function* () {
    const repositories = yield* Repositories;
    yield* repositories.use(({ signupVerification }) => signupVerification.deleteExpired(now));
    return yield* repositories.use(({ signupVerification }) =>
      signupVerification.upsertIfCooledDown(values, new Date(now.getTime() - SIGNUP_COOLDOWN_MS))
    );
  });

const discardVerificationRequest = (tokenHash: string) =>
  Effect.flatMap(Repositories, (repositories) =>
    repositories.use(({ signupVerification }) => signupVerification.deleteByTokenHash(tokenHash))
  );

/** Sends the signup email; delivery failures are logged and reported as `false`. */
const sendSignupEmail = (message: EmailMessage) =>
  Effect.tryPromise({
    try: () => sendEmail(message),
    catch: (cause) => cause
  }).pipe(
    Effect.as(true),
    Effect.catch((error) =>
      Effect.sync(() => logError('Signup email delivery failed:', error)).pipe(Effect.as(false))
    )
  );

type Translate = Effect.Success<typeof translations>;

function verificationMessage(t: Translate, baseUrl: URL, token: string) {
  const url = new URL('/complete-sign-up', baseUrl);
  url.hash = token;
  return { subject: t('signupEmailSubject'), text: t('signupEmailBody', { url: url.toString() }) };
}

function accountExistsMessage(t: Translate, baseUrl: URL) {
  const url = new URL('/sign-in', baseUrl);
  return { subject: t('accountExistsEmailSubject'), text: t('accountExistsEmailBody', { url: url.toString() }) };
}

/**
 * Existing accounts take the same steps as new addresses, so neither the answer nor its timing
 * reveals them. Their stored token is never sent, so it cannot be used.
 */
export const signUpEffect = (data: SignUpInput): ActionEffect<ActionState> =>
  Effect.gen(function* () {
    const { email, inviteId } = data;
    const t = yield* translations;
    const repositories = yield* Repositories;

    if (inviteId && !isValidInvitationId(inviteId)) {
      return { error: t('invalidInvitation'), email };
    }

    const exists = yield* repositories.use(({ account }) => account.existsWithPassword(email));

    const baseUrl = getSignupBaseUrl();
    const token = randomBytes(32).toString('hex');
    const now = new Date();
    const values = {
      email,
      tokenHash: hashSignupToken(token),
      invitationId: inviteId ? Number(inviteId) : null,
      priceId: data.redirect === 'checkout' && data.priceId ? data.priceId : null,
      createdAt: now,
      expiresAt: new Date(now.getTime() + SIGNUP_TOKEN_TTL_MS)
    };
    if (!(yield* storeVerificationRequest(values, now))) {
      return { success: t('signupEmailSent'), email };
    }

    const delivered = yield* sendSignupEmail({
      to: email,
      ...(exists ? accountExistsMessage(t, baseUrl) : verificationMessage(t, baseUrl, token))
    });
    if (!delivered) {
      yield* discardVerificationRequest(values.tokenHash);
      return { error: t('signupEmailFailed'), email };
    }
    return { success: t('signupEmailSent'), email };
  });

async function assertAccountRoleExists({ account }: RepositorySet) {
  if (!await account.findActiveRole(ACCOUNT_ROLE_ID)) throw new Error('Account role not found or deleted');
}

async function createAccountUser({ account }: RepositorySet, email: string, passwordHash: string): Promise<User> {
  const person = await account.create(email, passwordHash);
  if (!person) throw new SignupUserAlreadyExists();

  const personRole = await account.addRole(person.id, ACCOUNT_ROLE_ID);
  if (!personRole) throw new Error('Failed to assign account role');
  return {
    id: personRole.id,
    personId: person.id,
    name: person.name,
    email: person.email,
    passwordHash,
    sessionVersion: person.sessionVersion
  };
}

async function joinInvitedTeam(repositories: RepositorySet, invitation: Invitation, user: User): Promise<Team> {
  const team = await repositories.team.findById(invitation.teamId);
  if (!team) throw new Error('Invited team not found');
  await logActivity(repositories.activity, team.id, user.id, ActivityType.ACCEPT_INVITATION);
  return team;
}

/** Fits the generated name in the `teams.name` column. */
function teamNameFor(email: string) {
  const suffix = "'s Team";
  return email.slice(0, TEAM_NAME_MAX_LENGTH - suffix.length) + suffix;
}

async function createLeaderTeam(repositories: RepositorySet, user: User): Promise<Team> {
  if (!await repositories.account.findActiveRole(LEADER_ROLE_ID)) {
    throw new Error('Leader role not found or deleted');
  }
  await repositories.account.addRole(user.personId, LEADER_ROLE_ID);
  const team = await repositories.team.create(teamNameFor(user.email));
  if (!team) throw new Error('Failed to create team');
  await logActivity(repositories.activity, team.id, user.id, ActivityType.CREATE_TEAM);
  return team;
}

/** Creates the account, role, team membership and activity rows atomically. */
async function createAccountFromVerification(
  repositories: RepositorySet,
  tokenHash: string,
  passwordHash: string
) {
  const verification = await repositories.signupVerification.consume(tokenHash, new Date());
  if (!verification) return { invalidToken: true as const };
  const { email, invitationId, priceId } = verification;
  await assertAccountRoleExists(repositories);

  const invitation = invitationId === null
    ? undefined
    : await repositories.invitation.accept(invitationId, email);
  if (invitationId !== null && !invitation) return { invalidInvitation: true as const };

  const createdUser = await createAccountUser(repositories, email, passwordHash);
  const createdTeam = invitation
    ? await joinInvitedTeam(repositories, invitation, createdUser)
    : await createLeaderTeam(repositories, createdUser);

  await repositories.team.addMember(createdUser.id, createdTeam.id);
  await logActivity(repositories.activity, createdTeam.id, createdUser.id, ActivityType.SIGN_UP);
  return { createdUser, createdTeam, priceId };
}

type CreatedAccount = { createdUser: User; createdTeam: Team; priceId: string | null };

type CompleteSignUpOutcome =
  | { state: ActionState; created?: undefined }
  | { created: CreatedAccount; state?: undefined };

export const completeSignUpEffect = ({
  token,
  password,
  confirmPassword
}: CompleteSignUpInput): ActionEffect<CompleteSignUpOutcome> =>
  Effect.gen(function* () {
    const t = yield* translations;
    const tokenHash = hashSignupToken(token);

    const repositories = yield* Repositories;
    const pending = yield* repositories.use(({ signupVerification }) =>
      signupVerification.findValid(tokenHash, new Date())
    );
    if (!pending) return { state: { error: t('invalidSignupToken') } };

    const passwordError = newPasswordError(password, confirmPassword, pending.email);
    if (passwordError) return { state: { error: t(passwordError) } };

    const passwordHash = yield* Effect.promise(() => hashPassword(password));
    const created = yield* repositories
      .transaction((scoped) => createAccountFromVerification(scoped, tokenHash, passwordHash))
      .pipe(
        Effect.catchTag('DbError', (error) =>
          error.cause instanceof SignupUserAlreadyExists
            ? Effect.succeed({ alreadyExists: true as const })
            : Effect.fail(error)
        )
      );

    if ('alreadyExists' in created) return { state: { error: t('createUserFailed') } };
    if ('invalidToken' in created) return { state: { error: t('invalidSignupToken') } };
    if ('invalidInvitation' in created) return { state: { error: t('invalidInvitation') } };
    return { created };
  });
