import { makeActivityRepository, type ActivityRepository } from './activity';
import type { Executor } from './executor';
import { makeTeamRepository, type TeamRepository } from './team';

export type { ActivityRepository } from './activity';
export type { Executor } from './executor';
export type { TeamRepository, TeamSubscription } from './team';

export interface RepositorySet {
  activity: ActivityRepository;
  team: TeamRepository;
}

export const makeRepositories = (executor: Executor): RepositorySet => ({
  activity: makeActivityRepository(executor),
  team: makeTeamRepository(executor)
});
