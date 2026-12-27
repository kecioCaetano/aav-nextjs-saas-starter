import { and, eq } from 'drizzle-orm';
import { invitations, type Invitation, type NewInvitation } from '../schema';
import type { Executor } from './executor';
import { sameEmail } from './same-email';

export interface InvitationRepository {
  findPending(teamId: number, email: string): Promise<Invitation | null>;
  create(invitation: NewInvitation): Promise<void>;
  /** Claims a pending invitation addressed to `email`; null when there is none. */
  accept(invitationId: number, email: string): Promise<Invitation | null>;
}

export const makeInvitationRepository = (executor: Executor): InvitationRepository => ({
  findPending: async (teamId, email) => {
    const [invitation] = await executor.select().from(invitations)
      .where(and(
        sameEmail(invitations.email, email),
        eq(invitations.teamId, teamId),
        eq(invitations.status, 'pending')
      ))
      .limit(1);
    return invitation ?? null;
  },
  create: async (invitation) => {
    await executor.insert(invitations).values(invitation);
  },
  accept: async (invitationId, email) => {
    const [invitation] = await executor.update(invitations)
      .set({ status: 'accepted' })
      .where(and(
        eq(invitations.id, invitationId),
        sameEmail(invitations.email, email),
        eq(invitations.status, 'pending')
      ))
      .returning();
    return invitation ?? null;
  }
});
