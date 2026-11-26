import { desc, and, eq, isNull } from 'drizzle-orm';
import { db } from './drizzle';
import { activityLogs, peopleRoles, people, roles, teamMembers, teams } from './schema';
import type { PublicUser, User } from './schema';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth/session';
import { ACCOUNT_ROLE_ID, LEADER_ROLE_ID } from '@/lib/auth/constants';

export async function getUser(): Promise<User | null> {
  const sessionCookie = (await cookies()).get('session');
  if (!sessionCookie || !sessionCookie.value) {
    return null;
  }

  const sessionData = await verifyToken(sessionCookie.value);
  if (
    !sessionData ||
    !sessionData.user ||
    typeof sessionData.user.id !== 'number'
  ) {
    return null;
  }

  if (new Date(sessionData.expires) < new Date()) {
    return null;
  }

  const [user] = await db
    .select({
      id: peopleRoles.id,
      personId: people.id,
      name: people.name,
      email: people.email,
      passwordHash: people.passwordHash,
    })
    .from(peopleRoles)
    .innerJoin(people, eq(peopleRoles.peopleId, people.id))
    .innerJoin(roles, eq(peopleRoles.rolesId, roles.id))
    .where(and(
      eq(peopleRoles.id, sessionData.user.id),
      eq(peopleRoles.rolesId, ACCOUNT_ROLE_ID),
      isNull(peopleRoles.deletedAt),
      isNull(people.deletedAt),
      isNull(roles.deletedAt),
    ))
    .limit(1);

  if (!user || !user.passwordHash) {
    return null;
  }

  return { ...user, passwordHash: user.passwordHash };
}

export async function getPublicUser(): Promise<PublicUser | null> {
  const user = await getUser();
  return user ? { id: user.id, name: user.name, email: user.email } : null;
}

export async function getTeamByStripeCustomerId(customerId: string) {
  const result = await db
    .select()
    .from(teams)
    .where(eq(teams.stripeCustomerId, customerId))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}

export async function updateTeamSubscription(
  teamId: number,
  subscriptionData: {
    stripeSubscriptionId: string | null;
    stripeProductId: string | null;
    planName: string | null;
    subscriptionStatus: string;
  }
) {
  await db
    .update(teams)
    .set({
      ...subscriptionData,
      updatedAt: new Date()
    })
    .where(eq(teams.id, teamId));
}

export async function getUserWithTeam(userId: number) {
  const result = await db
    .select({
      user: peopleRoles,
      teamId: teamMembers.teamId
    })
    .from(peopleRoles)
    .leftJoin(teamMembers, eq(peopleRoles.id, teamMembers.peopleRolesId))
    .where(eq(peopleRoles.id, userId))
    .limit(1);

  return result[0];
}

export async function getActivityLogs() {
  const user = await getUser();
  if (!user) {
    throw new Error('User not authenticated');
  }

  return await db
    .select({
      id: activityLogs.id,
      action: activityLogs.action,
      timestamp: activityLogs.timestamp,
      ipAddress: activityLogs.ipAddress,
      userName: people.name
    })
    .from(activityLogs)
    .leftJoin(peopleRoles, eq(activityLogs.peopleRolesId, peopleRoles.id))
    .leftJoin(people, eq(peopleRoles.peopleId, people.id))
    .where(eq(activityLogs.peopleRolesId, user.id))
    .orderBy(desc(activityLogs.timestamp))
    .limit(10);
}

export async function getTeamForUser() {
  const user = await getUser();
  if (!user) {
    return null;
  }

  const result = await db.query.teamMembers.findFirst({
    where: eq(teamMembers.peopleRolesId, user.id),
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

  if (!result?.team) return null;
  const [leader] = await db.select({ id: peopleRoles.id })
    .from(peopleRoles)
    .innerJoin(roles, eq(roles.id, peopleRoles.rolesId))
    .where(and(
      eq(peopleRoles.peopleId, user.personId),
      eq(peopleRoles.rolesId, LEADER_ROLE_ID),
      isNull(peopleRoles.deletedAt),
      isNull(roles.deletedAt)
    ))
    .limit(1);
  return {
    ...result.team,
    isLeader: !!leader,
    teamMembers: result.team.teamMembers.map((member) => ({
      ...member,
      user: { id: member.user.id, name: member.user.person.name, email: member.user.person.email },
    })),
  };
}
