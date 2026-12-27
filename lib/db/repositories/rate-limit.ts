import { inArray, lte, sql } from 'drizzle-orm';
import { rateLimits } from '../schema';
import type { Executor } from './executor';

const PURGE_BATCH = 100;

export type RateLimitWindow = { count: number; expiresAt: Date };

export interface RateLimitRepository {
  /** Counts one request atomically and returns its window; an expired window starts over. */
  hit(key: string, now: Date, windowMs: number): Promise<RateLimitWindow>;
  /** Removes a batch of expired windows. */
  deleteExpired(now: Date): Promise<void>;
}

export const makeRateLimitRepository = (executor: Executor): RateLimitRepository => ({
  hit: async (key, now, windowMs) => {
    const expired = lte(rateLimits.expiresAt, now);
    const [window] = await executor.insert(rateLimits)
      .values({ key, count: 1, expiresAt: new Date(now.getTime() + windowMs) })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
          expiresAt: sql`case when ${expired} then excluded.expires_at else ${rateLimits.expiresAt} end`
        }
      })
      .returning({ count: rateLimits.count, expiresAt: rateLimits.expiresAt });
    return window;
  },
  deleteExpired: async (now) => {
    // Skipping locked rows keeps concurrent purges from waiting on each other.
    const batch = executor.select({ key: rateLimits.key }).from(rateLimits)
      .where(lte(rateLimits.expiresAt, now))
      .limit(PURGE_BATCH)
      .for('update', { skipLocked: true });
    await executor.delete(rateLimits).where(inArray(rateLimits.key, batch));
  }
});
