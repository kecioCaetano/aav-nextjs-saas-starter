import {
  Settings,
  LogOut,
  UserPlus,
  Lock,
  UserCog,
  AlertCircle,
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
    <div className="flex flex-col items-center justify-center text-center py-12">
      <AlertCircle className="h-12 w-12 text-brand-500 mb-4" />
      <h3 className="text-lg font-semibold text-heading mb-2">
        {title}
      </h3>
      <p className="text-sm text-hint max-w-sm">
        {description}
      </p>
    </div>
  );
}

type Translate = (key: string, values?: Record<string, string>) => string;
type ActivityLog = Awaited<ReturnType<typeof getActivityLogs>>[number];
type ActivityItemProps = { log: ActivityLog; locale: string; t: Translate };

function ActivityItem({ log, locale, t }: ActivityItemProps) {
  const Icon = iconMap[log.action as ActivityType] || Settings;
  const action = Object.values(ActivityType).find(value => value === log.action);
  const formattedAction = action ? t(`actions.${action}`) : t('unknownAction');

  return (
    <li className="flex items-center space-x-4">
      <div className="bg-brand-100 rounded-full p-2">
        <Icon className="w-5 h-5 text-brand-600" />
      </div>
      <div className="flex-1">
        <p className="text-sm font-medium text-heading">
          {formattedAction}
          {!!log.ipAddress && t('fromIp', { ip: log.ipAddress })}
        </p>
        <p className="text-xs text-hint">
          {getRelativeTime(new Date(log.timestamp), locale)}
        </p>
      </div>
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
    <ul className="space-y-4">
      {logs.map((log) => (
        <ActivityItem key={log.id} log={log} locale={locale} t={t} />
      ))}
    </ul>
  ) : (
    <EmptyActivity title={t('empty')} description={t('emptyDescription')} />
  );
}
