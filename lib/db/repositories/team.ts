import { and, eq } from 'drizzle-orm';
import { people, peopleRoles, teamMembers, teams, type Team, type TeamMember } from '../schema';
import type { Executor } from './executor';
import { sameEmail } from './same-email';

export type TeamSubscription = {
  /** Only checkout sets this; webhooks find the team by it and leave it unchanged. */
  stripeCustomerId?: string;
  stripeSubscriptionId: string | null;
  stripeProductId: string | null;
  planName: string | null;
  subscriptionStatus: string;
};

const queryTeamForMember = (executor: Executor, peopleRolesId: number) =>
  executor.query.teamMembers.findFirst({
    where: eq(teamMembers.peopleRolesId, peopleRolesId),
    with: {
      team: {
        with: {
          teamMembers: {
            with: {
              user: {
                with: { person: { columns: { name: true, email: true } } }
              }
            }
          }
        }
      }
    }
  });

type MembershipWithTeam = NonNullable<Awaited<ReturnType<typeof queryTeamForMember>>>;

export interface TeamRepository {
  findById(teamId: number): Promise<Team | null>;
  /** Row lock (`FOR UPDATE`); only meaningful inside a transaction. */
  lockById(teamId: number): Promise<Team | null>;
  create(name: string): Promise<Team | null>;
  findByStripeCustomerId(customerId: string): Promise<Team | null>;
  updateSubscription(teamId: number, subscription: TeamSubscription): Promise<void>;
  /** The person-role's membership with its team and all members. */
  findForMember(peopleRolesId: number): Promise<MembershipWithTeam | null>;
  findMembership(peopleRolesId: number): Promise<{ teamId: number } | null>;
  /** Row lock (`FOR UPDATE`); only meaningful inside a transaction. */
  lockMembership(peopleRolesId: number, teamId: number): Promise<TeamMember | null>;
  addMember(peopleRolesId: number, teamId: number): Promise<void>;
  /** Removes a membership of this team; false when the team has no such member. */
  removeMember(memberId: number, teamId: number): Promise<boolean>;
  removeMemberByPersonRole(peopleRolesId: number, teamId: number): Promise<void>;
  hasMemberWithEmail(teamId: number, email: string): Promise<boolean>;
}

const teamRows = (executor: Executor) => ({
  findById: async (teamId: number) => {
    const [team] = await executor.select().from(teams).where(eq(teams.id, teamId)).limit(1);
    return team ?? null;
  },
  lockById: async (teamId: number) => {
    const [team] = await executor.select().from(teams).where(eq(teams.id, teamId)).limit(1).for('update');
    return team ?? null;
  },
  create: async (name: string) => {
    const [team] = await executor.insert(teams).values({ name }).returning();
    return team ?? null;
  },
  findByStripeCustomerId: async (customerId: string) => {
    const [team] = await executor.select().from(teams)
      .where(eq(teams.stripeCustomerId, customerId))
      .limit(1);
    return team ?? null;
  },
  updateSubscription: async (teamId: number, subscription: TeamSubscription) => {
    await executor.update(teams)
      .set({ ...subscription, updatedAt: new Date() })
      .where(eq(teams.id, teamId));
  }
});

const membershipRows = (executor: Executor) => ({
  findForMember: async (peopleRolesId: number) => await queryTeamForMember(executor, peopleRolesId) ?? null,
  findMembership: async (peopleRolesId: number) => {
    const [membership] = await executor.select({ teamId: teamMembers.teamId })
      .from(teamMembers)
      .where(eq(teamMembers.peopleRolesId, peopleRolesId))
      .limit(1);
    return membership ?? null;
  },
  lockMembership: async (peopleRolesId: number, teamId: number) => {
    const [membership] = await executor.select().from(teamMembers)
      .where(and(eq(teamMembers.peopleRolesId, peopleRolesId), eq(teamMembers.teamId, teamId)))
      .limit(1)
      .for('update');
    return membership ?? null;
  },
  addMember: async (peopleRolesId: number, teamId: number) => {
    await executor.insert(teamMembers).values({ peopleRolesId, teamId });
  },
  removeMember: async (memberId: number, teamId: number) => {
    const [removed] = await executor.delete(teamMembers)
      .where(and(eq(teamMembers.id, memberId), eq(teamMembers.teamId, teamId)))
      .returning({ id: teamMembers.id });
    return !!removed;
  },
  removeMemberByPersonRole: async (peopleRolesId: number, teamId: number) => {
    await executor.delete(teamMembers)
      .where(and(eq(teamMembers.peopleRolesId, peopleRolesId), eq(teamMembers.teamId, teamId)));
  },
  hasMemberWithEmail: async (teamId: number, email: string) => {
    const rows = await executor.select().from(people)
      .innerJoin(peopleRoles, eq(peopleRoles.peopleId, people.id))
      .leftJoin(teamMembers, eq(peopleRoles.id, teamMembers.peopleRolesId))
      .where(and(sameEmail(people.email, email), eq(teamMembers.teamId, teamId)))
      .limit(1);
    return rows.length > 0;
  }
});

export const makeTeamRepository = (executor: Executor): TeamRepository => ({
  ...teamRows(executor),
  ...membershipRows(executor)
});
