'use server';

import {cookies} from 'next/headers'
import { Effect } from 'effect';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/auth/rate-limit';
import { RepositoriesLive } from '@/lib/effect/auth-layers';
import { runOrThrow } from '@/lib/effect/run';
import { isLocale } from './routing';

export async function setLocale(locale: string): Promise<void> {

    if(!isLocale(locale)){
        throw new Error('Unsupported locale')
    }

    await runOrThrow(enforceRateLimit(RATE_LIMITS.setLocale).pipe(Effect.provide(RepositoriesLive)));
    const cookieStore = await cookies();
    cookieStore.set('locale', locale, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV == 'production',
        maxAge: 60 * 60 * 24 * 365
    })
}

