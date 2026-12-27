import { makeAccountRepository, type AccountRepository } from './account';
import { makeActivityRepository, type ActivityRepository } from './activity';
import type { Executor } from './executor';
import { makeInvitationRepository, type InvitationRepository } from './invitation';
import { makeRateLimitRepository, type RateLimitRepository } from './rate-limit';
import { makeSignupVerificationRepository, type SignupVerificationRepository } from './signup-verification';
import { makeTeamRepository, type TeamRepository } from './team';

export type { AccountRepository } from './account';
export type { ActivityRepository } from './activity';
export type { Executor } from './executor';
export type { InvitationRepository } from './invitation';
export type { RateLimitRepository } from './rate-limit';
export type { NewSignupVerification, SignupVerificationRepository } from './signup-verification';
export type { TeamRepository, TeamSubscription } from './team';

export interface RepositorySet {
  account: AccountRepository;
  activity: ActivityRepository;
  team: TeamRepository;
  invitation: InvitationRepository;
  signupVerification: SignupVerificationRepository;
  rateLimit: RateLimitRepository;
}

export const makeRepositories = (executor: Executor): RepositorySet => ({
  account: makeAccountRepository(executor),
  activity: makeActivityRepository(executor),
  team: makeTeamRepository(executor),
  invitation: makeInvitationRepository(executor),
  signupVerification: makeSignupVerificationRepository(executor),
  rateLimit: makeRateLimitRepository(executor)
});
