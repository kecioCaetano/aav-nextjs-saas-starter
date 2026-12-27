import { and, eq, gt, lt, lte } from 'drizzle-orm';
import { signupVerifications } from '../schema';
import type { Executor } from './executor';

export type SignupVerification = typeof signupVerifications.$inferSelect;
export type NewSignupVerification = typeof signupVerifications.$inferInsert;

export interface SignupVerificationRepository {
  deleteExpired(now: Date): Promise<void>;
  /** Stores or replaces the pending request; false while the existing one is newer than `cooledBefore`. */
  upsertIfCooledDown(values: NewSignupVerification, cooledBefore: Date): Promise<boolean>;
  findValid(tokenHash: string, now: Date): Promise<{ email: string } | null>;
  /** Deletes and returns an unexpired request, so its token works once. */
  consume(tokenHash: string, now: Date): Promise<SignupVerification | null>;
  deleteByTokenHash(tokenHash: string): Promise<void>;
}

const unexpired = (tokenHash: string, now: Date) =>
  and(eq(signupVerifications.tokenHash, tokenHash), gt(signupVerifications.expiresAt, now));

export const makeSignupVerificationRepository = (executor: Executor): SignupVerificationRepository => ({
  deleteExpired: async (now) => {
    await executor.delete(signupVerifications).where(lt(signupVerifications.expiresAt, now));
  },
  upsertIfCooledDown: async (values, cooledBefore) => {
    const [request] = await executor.insert(signupVerifications).values(values)
      .onConflictDoUpdate({
        target: signupVerifications.email,
        set: values,
        setWhere: lte(signupVerifications.createdAt, cooledBefore)
      }).returning({ email: signupVerifications.email });
    return !!request;
  },
  findValid: async (tokenHash, now) => {
    const [pending] = await executor.select({ email: signupVerifications.email })
      .from(signupVerifications)
      .where(unexpired(tokenHash, now))
      .limit(1);
    return pending ?? null;
  },
  consume: async (tokenHash, now) => {
    const [verification] = await executor.delete(signupVerifications)
      .where(unexpired(tokenHash, now))
      .returning();
    return verification ?? null;
  },
  deleteByTokenHash: async (tokenHash) => {
    await executor.delete(signupVerifications).where(eq(signupVerifications.tokenHash, tokenHash));
  }
});
