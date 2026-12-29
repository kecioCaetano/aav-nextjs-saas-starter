import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { InvalidSessionError } from '@/lib/effect/errors';
import { SESSION_DURATION_MS, SESSION_MAX_AGE_MS } from '@/lib/auth/constants';
import type { User } from '@/lib/db/schema';
import { requireEnv } from '@/lib/env';

const sessionKey = (): Uint8Array => new TextEncoder().encode(requireEnv('AUTH_SECRET'));

export type SessionData = {
  identity: 'people-role';
  user: { id: number };
  /** Must match the account's `sessionVersion`. */
  version: number;
  /** Sign-in time in milliseconds; renewals keep it. */
  startedAt: number;
  expires: string;
};

const isPositiveInteger = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) > 0;

export async function signToken(payload: SessionData): Promise<string> {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1 day from now')
    .sign(sessionKey());
}

export async function verifyToken(input: string): Promise<SessionData> {
  const { payload } = await jwtVerify(input, sessionKey(), {
    algorithms: ['HS256'],
  });
  if (
    payload.identity !== 'people-role' ||
    typeof payload.user !== 'object' ||
    payload.user === null ||
    !('id' in payload.user) ||
    !isPositiveInteger(payload.user.id) ||
    !isPositiveInteger(payload.version) ||
    !isPositiveInteger(payload.startedAt) ||
    typeof payload.expires !== 'string'
  ) {
    throw new InvalidSessionError({ message: 'Invalid session payload' });
  }
  const { version, startedAt, expires } = payload;
  if (Date.now() - startedAt >= SESSION_MAX_AGE_MS) {
    throw new InvalidSessionError({ message: 'Session is too old' });
  }
  return { identity: 'people-role', user: { id: payload.user.id }, version, startedAt, expires };
}

export async function getSession(): Promise<SessionData | null> {
  const session = (await cookies()).get('session')?.value;
  if (!session) return null;
  return await verifyToken(session);
}

export async function setSession(user: Pick<User, 'id' | 'sessionVersion'>): Promise<void> {
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  const session: SessionData = {
    identity: 'people-role',
    user: { id: user.id },
    version: user.sessionVersion,
    startedAt: Date.now(),
    expires: expiresAt.toISOString(),
  };
  const encryptedSession = await signToken(session);
  (await cookies()).set('session', encryptedSession, {
    expires: expiresAt,
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
  });
}
