import { Effect } from 'effect';
import { ActivityType, type User } from '@/lib/db/schema';
import { getUserWithTeam } from '@/lib/db/queries';
import type { RepositorySet } from '@/lib/db/repositories';
import { Repositories } from '@/lib/effect/services';
import type { ActionState } from '@/lib/auth/middleware';
import { logActivity, translations, type ActionEffect } from './action-support';

/** Locks the caller's membership row and returns it only if the caller is a Leader. */
async function lockLeaderMembership({ account, team }: RepositorySet, user: User, teamId: number) {
  const membership = await team.lockMembership(user.id, teamId);
  return membership && await account.lockLeaderRole(user.personId) ? membership : undefined;
}

async function removeMember(repositories: RepositorySet, user: User, teamId: number, memberId: number) {
  const membership = await lockLeaderMembership(repositories, user, teamId);
  if (!membership) return 'ownerRequired' as const;
  if (membership.id === memberId) return 'cannotRemoveSelf' as const;

  const removed = await repositories.team.removeMember(memberId, teamId);
  if (!removed) return 'memberNotFound' as const;

  await logActivity(repositories.activity, teamId, user.id, ActivityType.REMOVE_TEAM_MEMBER);
  return 'memberRemoved' as const;
}

export const removeTeamMemberEffect = (user: User, memberId: number): ActionEffect<ActionState> =>
  Effect.gen(function* () {
    const t = yield* translations;
    const repositories = yield* Repositories;
    const userWithTeam = yield* Effect.promise(() => getUserWithTeam(user.id));

    if (!userWithTeam?.teamId) {
      return { error: t('noTeam') };
    }

    const teamId = userWithTeam.teamId;
    // Membership and Leader rows are locked inside the transaction before mutating.
    const outcome = yield* repositories.transaction((scoped) => removeMember(scoped, user, teamId, memberId));

    return outcome === 'memberRemoved'
      ? { success: t(outcome) }
      : { error: t(outcome) };
  });

async function createInvitation(repositories: RepositorySet, user: User, teamId: number, email: string) {
  if (!await lockLeaderMembership(repositories, user, teamId)) return 'inviteOwnerRequired' as const;
  const { team, invitation, activity } = repositories;

  // Serialize invitation checks for the team, including requests by different owners.
  if (!await team.lockById(teamId)) throw new Error('Team not found');

  if (await team.hasMemberWithEmail(teamId, email)) return 'alreadyMember' as const;
  if (await invitation.findPending(teamId, email)) return 'invitationExists' as const;

  await invitation.create({ teamId, email, invitedBy: user.id, status: 'pending' });

  await logActivity(activity, teamId, user.id, ActivityType.INVITE_TEAM_MEMBER);
  return 'invitationSent' as const;
}

export const inviteTeamMemberEffect = (user: User, email: string): ActionEffect<ActionState> =>
  Effect.gen(function* () {
    const t = yield* translations;
    const repositories = yield* Repositories;
    const userWithTeam = yield* Effect.promise(() => getUserWithTeam(user.id));

    if (!userWithTeam?.teamId) {
      return { error: t('noTeam') };
    }

    const teamId = userWithTeam.teamId;
    const outcome = yield* repositories.transaction((scoped) => createInvitation(scoped, user, teamId, email));

    // TODO: Send invitation email and include ?inviteId={id} to sign-up URL
    // await sendInvitationEmail(email, userWithTeam.team.name)

    return outcome === 'invitationSent'
      ? { success: t(outcome) }
      : { error: t(outcome) };
  });
