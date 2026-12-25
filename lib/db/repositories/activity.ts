import { desc, eq } from 'drizzle-orm';
import { activityLogs, people, peopleRoles, type NewActivityLog } from '../schema';
import type { Executor } from './executor';

export type ActivityEntry = {
  id: number;
  action: string;
  timestamp: Date;
  ipAddress: string | null;
  userName: string | null;
};

export interface ActivityRepository {
  create(activity: NewActivityLog): Promise<void>;
  findRecentByPersonRole(peopleRolesId: number, limit: number): Promise<ActivityEntry[]>;
}

export const makeActivityRepository = (executor: Executor): ActivityRepository => ({
  create: async (activity) => {
    await executor.insert(activityLogs).values(activity);
  },
  findRecentByPersonRole: (peopleRolesId, limit) =>
    executor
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
      .where(eq(activityLogs.peopleRolesId, peopleRolesId))
      .orderBy(desc(activityLogs.timestamp))
      .limit(limit)
});
