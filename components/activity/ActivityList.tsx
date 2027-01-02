import {
  Settings,
  LogOut,
  UserPlus,
  Lock,
  UserCog,
  History,
  UserMinus,
  Mail,
  CheckCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ActivityType } from '@/lib/db/schema';
import type { getActivityLogs } from '@/lib/db/queries';

const iconMap: Record<ActivityType, LucideIcon> = {
  [ActivityType.SIGN_UP]: UserPlus,
  [ActivityType.SIGN_IN]: UserCog,
  [ActivityType.SIGN_OUT]: LogOut,
  [ActivityType.UPDATE_PASSWORD]: Lock,
  [ActivityType.DELETE_ACCOUNT]: UserMinus,
  [ActivityType.UPDATE_ACCOUNT]: Settings,
  [ActivityType.CREATE_TEAM]: UserPlus,
  [ActivityType.REMOVE_TEAM_MEMBER]: UserMinus,
  [ActivityType.INVITE_TEAM_MEMBER]: Mail,
  [ActivityType.ACCEPT_INVITATION]: CheckCircle,
};

const toneMap: Partial<Record<ActivityType, string>> = {
  [ActivityType.SIGN_UP]: 'text-success',
  [ActivityType.CREATE_TEAM]: 'text-success',
  [ActivityType.ACCEPT_INVITATION]: 'text-success',
  [ActivityType.UPDATE_PASSWORD]: 'text-warning',
  [ActivityType.DELETE_ACCOUNT]: 'text-danger',
  [ActivityType.REMOVE_TEAM_MEMBER]: 'text-danger',
};

function getRelativeTime(date: Date, locale: string) {
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

  if (diffInSeconds < 60) return formatter.format(0, 'second');
  if (diffInSeconds < 3600)
    return formatter.format(-Math.floor(diffInSeconds / 60), 'minute');
  if (diffInSeconds < 86400)
    return formatter.format(-Math.floor(diffInSeconds / 3600), 'hour');
  if (diffInSeconds < 604800)
    return formatter.format(-Math.floor(diffInSeconds / 86400), 'day');
  return date.toLocaleDateString(locale);
}

type EmptyActivityProps = { title: string; description: string };

function EmptyActivity({ title, description }: EmptyActivityProps) {
  return (
    <div className="py-6">
      <History className="mb-3 size-6 text-hint" />
      <h3 className="title-section mb-1">
        {title}
      </h3>
      <p className="max-w-sm text-sm text-body-copy">
        {description}
      </p>
    </div>
  );
}

type Translate = (key: string, values?: Record<string, string>) => string;
export type ActivityLog = Awaited<ReturnType<typeof getActivityLogs>>[number];
type ActivityItemProps = { log: ActivityLog; locale: string; t: Translate };

function ActivityItem({ log, locale, t }: ActivityItemProps) {
  const Icon = iconMap[log.action as ActivityType] || Settings;
  const tone = toneMap[log.action as ActivityType] ?? 'text-hint';
  const action = Object.values(ActivityType).find(value => value === log.action);
  const formattedAction = action ? t(`actions.${action}`) : t('unknownAction');

  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
      <Icon className={`size-4 self-center ${tone}`} />
      <p className="text-sm font-semibold break-words text-heading">
        {formattedAction}
        {!!log.ipAddress && t('fromIp', { ip: log.ipAddress })}
      </p>
      <p className="col-start-2 text-sm tabular-nums text-hint sm:col-start-3">
        {getRelativeTime(new Date(log.timestamp), locale)}
      </p>
    </li>
  );
}

type ActivityListProps = {
  logs: ActivityLog[];
  locale: string;
  t: Translate;
};

export function ActivityList({
  logs,
  locale,
  t
}: ActivityListProps) {
  return logs.length > 0 ? (
    <ul className="divide-y divide-hairline border-y border-hairline">
      {logs.map((log) => (
        <ActivityItem key={log.id} log={log} locale={locale} t={t} />
      ))}
    </ul>
  ) : (
    <EmptyActivity title={t('empty')} description={t('emptyDescription')} />
  );
}
