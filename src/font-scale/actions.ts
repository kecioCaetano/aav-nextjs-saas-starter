'use server';

import { cookies } from 'next/headers';
import { Effect } from 'effect';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/auth/rate-limit';
import { RepositoriesLive } from '@/lib/effect/auth-layers';
import { runOrThrow } from '@/lib/effect/run';
import { isProduction } from '@/lib/env';
import { isFontScale } from './config';

export async function setFontScale(value: string): Promise<void> {
  if (!isFontScale(value)) {
    throw new Error('Unsupported font scale');
  }

  await runOrThrow(enforceRateLimit(RATE_LIMITS.setFontScale).pipe(Effect.provide(RepositoriesLive)));
  const cookieStore = await cookies();
  cookieStore.set('font-scale', value, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction(),
    maxAge: 60 * 60 * 24 * 365
  });
}
