import { makeActivityRepository, type ActivityRepository } from './activity';
import type { Executor } from './executor';
import { makeInvitationRepository, type InvitationRepository } from './invitation';
import { makeSignupVerificationRepository, type SignupVerificationRepository } from './signup-verification';
import { makeTeamRepository, type TeamRepository } from './team';

export type { ActivityRepository } from './activity';
export type { Executor } from './executor';
export type { InvitationRepository } from './invitation';
export type { NewSignupVerification, SignupVerificationRepository } from './signup-verification';
export type { TeamRepository, TeamSubscription } from './team';

export interface RepositorySet {
  activity: ActivityRepository;
  team: TeamRepository;
  invitation: InvitationRepository;
  signupVerification: SignupVerificationRepository;
}

export const makeRepositories = (executor: Executor): RepositorySet => ({
  activity: makeActivityRepository(executor),
  team: makeTeamRepository(executor),
  invitation: makeInvitationRepository(executor),
  signupVerification: makeSignupVerificationRepository(executor)
});
