'use client';

import { Suspense, useActionState } from 'react';
import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import type { TeamDataWithMembers, PublicUser } from '@/lib/db/schema';
import { removeTeamMember, inviteTeamMember } from '@/app/(login)/actions';
import { useRevalidatingAction } from '@/hooks/use-revalidating-action';
import { useTeam } from '@/hooks/use-team';
import { useUser } from '@/hooks/use-user';
import { SectionErrorBoundary } from '@/components/errors/SectionErrorBoundary';
import { InviteForm } from '@/components/team/InviteForm';
import { SubscriptionCard } from '@/components/team/SubscriptionCard';
import type { ActionState } from '@/lib/auth/middleware';
import { customerPortalAction } from '@/lib/payments/actions';

function SubscriptionSkeleton() {
  const t = useTranslations('Team');
  return (
    <Card tone="plate" className="mb-10">
      <CardHeader>
        <CardTitle>{t('subscription')}</CardTitle>
      </CardHeader>
      <CardContent>
        {/* Text lines, and a button that is below them on mobile. */}
        <div className="flex flex-col sm:flex-row justify-between">
          <div className="mb-4 h-14 sm:mb-0" />
          <div className="h-10" />
        </div>
      </CardContent>
    </Card>
  );
}

function ManageSubscription() {
  const { data: teamData } = useTeam();
  return <SubscriptionCard teamData={teamData} portalAction={customerPortalAction} />;
}

function TeamMembersSkeleton() {
  const t = useTranslations('Team');
  return (
    <Card className="mb-8">
      <CardHeader>
        <CardTitle>{t('members')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex animate-pulse items-center gap-3 py-3">
          <div className="size-10 rounded-sm bg-muted" />
          <div className="h-4 w-32 rounded-sm bg-muted" />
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
  const initials = displayName.split(' ').slice(0, 2).map((word) => word[0]).join('');

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar className="size-10">
          {/* 
            This app doesn't save profile images, but here
            is how you'd show them:

            <AvatarImage
              src={member.user.image || ''}
              alt={displayName}
            />
          */}
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
        <p className="min-w-0 font-semibold break-words text-heading">{displayName}</p>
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
  const { data: teamData } = useTeam();
  const { data: user } = useUser();
  const isLeader = teamData?.isLeader;
  const [removeState, removeAction, isRemovePending] = useRevalidatingAction(
    removeTeamMember,
    '/api/team'
  );

  if (!teamData?.teamMembers?.length) {
    return (
      <MembersCard>
        <p className="text-body-copy">{t('noMembers')}</p>
      </MembersCard>
    );
  }

  return (
    <MembersCard>
      <ul className="divide-y divide-hairline border-y border-hairline">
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
      {!!removeState?.error && (
        <p className="text-danger mt-4">{removeState.error}</p>
      )}
      {!!removeState?.success && (
        <p className="text-success mt-4">{removeState.success}</p>
      )}
    </MembersCard>
  );
}

function InviteTeamMemberSkeleton() {
  const t = useTranslations('Team');
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('invite')}</CardTitle>
      </CardHeader>
      {/* The label and the input, with the button below them on mobile. */}
      <CardContent className="min-h-[7.125rem] sm:min-h-[3.875rem]" />
    </Card>
  );
}

function InviteTeamMember() {
  const { data: teamData } = useTeam();
  const [state, action, isPending] = useActionState<ActionState, FormData>(inviteTeamMember, {});

  return <InviteForm isLeader={!!teamData?.isLeader} state={state} action={action} isPending={isPending} />;
}

export default function TeamPage() {
  const t = useTranslations('Team');
  return (
    <section className="flex-1 p-4 lg:p-8">
      <h1 className="title-page mb-6 lg:mb-8">{t('title')}</h1>
      <SectionErrorBoundary title={t('subscription')}>
        <Suspense fallback={<SubscriptionSkeleton />}>
          <ManageSubscription />
        </Suspense>
      </SectionErrorBoundary>
      <SectionErrorBoundary title={t('members')}>
        <Suspense fallback={<TeamMembersSkeleton />}>
          <TeamMembers />
        </Suspense>
      </SectionErrorBoundary>
      <SectionErrorBoundary title={t('invite')}>
        <Suspense fallback={<InviteTeamMemberSkeleton />}>
          <InviteTeamMember />
        </Suspense>
      </SectionErrorBoundary>
    </section>
  );
}
