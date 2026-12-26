'use client';

import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import { useActionState, type ReactNode } from 'react';
import type { TeamDataWithMembers, PublicUser } from '@/lib/db/schema';
import { removeTeamMember, inviteTeamMember } from '@/app/(login)/actions';
import useSWR from 'swr';
import { apiFetcher } from '@/lib/api/fetcher';
import { Suspense } from 'react';
import { InviteForm } from '@/components/team/invite-form';
import { SubscriptionCard } from '@/components/team/subscription-card';
import { useTranslations } from 'next-intl';
import type { ActionState } from '@/lib/auth/middleware';

function SubscriptionSkeleton() {
  const t = useTranslations('Team');
  return (
    <Card className="mb-8 h-[140px]">
      <CardHeader>
        <CardTitle>{t('subscription')}</CardTitle>
      </CardHeader>
    </Card>
  );
}

function ManageSubscription() {
  const { data: teamData } = useSWR<TeamDataWithMembers>('/api/team', apiFetcher);
  return <SubscriptionCard teamData={teamData} />;
}

function TeamMembersSkeleton() {
  const t = useTranslations('Team');
  return (
    <Card className="mb-8 h-[140px]">
      <CardHeader>
        <CardTitle>{t('members')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="animate-pulse space-y-4 mt-1">
          <div className="flex items-center space-x-4">
            <div className="size-8 rounded-full bg-gray-200 dark:bg-muted"></div>
            <div className="space-y-2">
              <div className="h-4 w-32 bg-gray-200 dark:bg-muted rounded"></div>
              <div className="h-3 w-14 bg-gray-200 dark:bg-muted rounded"></div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

type TeamMember = TeamDataWithMembers['teamMembers'][number];

function getUserDisplayName(user: PublicUser, unknownLabel: string) {
  return user.name || user.email || unknownLabel;
}

type MembersCardProps = { children: ReactNode };

function MembersCard({ children }: MembersCardProps) {
  const t = useTranslations('Team');
  return (
    <Card className="mb-8">
      <CardHeader>
        <CardTitle>{t('members')}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

type MemberRowProps = {
  member: TeamMember;
  canRemove: boolean;
  removeAction: (formData: FormData) => void;
  isRemovePending: boolean;
};

function MemberRow({
  member,
  canRemove,
  removeAction,
  isRemovePending
}: MemberRowProps) {
  const t = useTranslations('Team');
  const displayName = getUserDisplayName(member.user, t('unknownUser'));

  return (
    <li className="flex items-center justify-between">
      <div className="flex items-center space-x-4">
        <Avatar>
          {/* 
            This app doesn't save profile images, but here
            is how you'd show them:

            <AvatarImage
              src={member.user.image || ''}
              alt={displayName}
            />
          */}
          <AvatarFallback>
            {displayName
              .split(' ')
              .map((n) => n[0])
              .join('')}
          </AvatarFallback>
        </Avatar>
        <div>
          <p className="font-medium">{displayName}</p>
        </div>
      </div>
      {canRemove ? (
        <form action={removeAction}>
          <input type="hidden" name="memberId" value={member.id} />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={isRemovePending}
          >
            {isRemovePending ? t('removing') : t('remove')}
          </Button>
        </form>
      ) : null}
    </li>
  );
}

function TeamMembers() {
  const t = useTranslations('Team');
  const { data: teamData, mutate: refreshTeam } = useSWR<TeamDataWithMembers>('/api/team', apiFetcher);
  const { data: user } = useSWR<PublicUser>('/api/user', apiFetcher);
  const isLeader = teamData?.isLeader;
  const [removeState, removeAction, isRemovePending] = useActionState<
    ActionState,
    FormData
  >(async (state, formData) => {
    const result = await removeTeamMember(state, formData);
    if ('success' in result && result.success) await refreshTeam();
    return result;
  }, {});

  if (!teamData?.teamMembers?.length) {
    return (
      <MembersCard>
        <p className="text-muted-foreground">{t('noMembers')}</p>
      </MembersCard>
    );
  }

  return (
    <MembersCard>
      <ul className="space-y-4">
        {teamData.teamMembers.map((member) => (
          <MemberRow
            key={member.id}
            member={member}
            canRemove={!!isLeader && member.peopleRolesId !== user?.id}
            removeAction={removeAction}
            isRemovePending={isRemovePending}
          />
        ))}
      </ul>
      {removeState?.error && (
        <p className="text-danger mt-4">{removeState.error}</p>
      )}
      {removeState?.success && (
        <p className="text-success mt-4">{removeState.success}</p>
      )}
    </MembersCard>
  );
}

function InviteTeamMemberSkeleton() {
  const t = useTranslations('Team');
  return (
    <Card className="h-[260px]">
      <CardHeader>
        <CardTitle>{t('invite')}</CardTitle>
      </CardHeader>
    </Card>
  );
}

function InviteTeamMember() {
  const { data: teamData } = useSWR<TeamDataWithMembers>('/api/team', apiFetcher);
  const [state, action, isPending] = useActionState<ActionState, FormData>(inviteTeamMember, {});

  return <InviteForm isLeader={!!teamData?.isLeader} state={state} action={action} isPending={isPending} />;
}

export default function TeamPage() {
  const t = useTranslations('Team');
  return (
    <section className="flex-1 p-4 lg:p-8">
      <h1 className="text-lg lg:text-2xl font-medium mb-6">{t('title')}</h1>
      <Suspense fallback={<SubscriptionSkeleton />}>
        <ManageSubscription />
      </Suspense>
      <Suspense fallback={<TeamMembersSkeleton />}>
        <TeamMembers />
      </Suspense>
      <Suspense fallback={<InviteTeamMemberSkeleton />}>
        <InviteTeamMember />
      </Suspense>
    </section>
  );
}
