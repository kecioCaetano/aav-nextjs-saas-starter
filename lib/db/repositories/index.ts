import { makeActivityRepository, type ActivityRepository } from './activity';
import type { Executor } from './executor';

export type { ActivityRepository } from './activity';
export type { Executor } from './executor';

export interface RepositorySet {
  activity: ActivityRepository;
}

export const makeRepositories = (executor: Executor): RepositorySet => ({
  activity: makeActivityRepository(executor)
});
