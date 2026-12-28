import { Data } from 'effect';
import type { z } from 'zod';

/** Email transport is misconfigured (missing key, bad port, unsupported transport). */
export class EmailConfigError extends Data.TaggedError('EmailConfigError')<{
  readonly message: string;
}> {}

/** The provider or SMTP server rejected or failed the delivery. */
export class EmailDeliveryError extends Data.TaggedError('EmailDeliveryError')<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export type EmailError = EmailConfigError | EmailDeliveryError;

/** The session cookie token is malformed, tampered with, expired, or has an unexpected payload. */
export class InvalidSessionError extends Data.TaggedError('InvalidSessionError')<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

/** A database query failed. `cause` holds the original driver error. */
export class DbError extends Data.TaggedError('DbError')<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

/** An operation that requires a signed-in user ran without one. */
export class UnauthenticatedError extends Data.TaggedError('UnauthenticatedError')<{
  readonly message: string;
}> {}

/** A Stripe API call failed. `cause` holds the original Stripe error. */
export class StripeError extends Data.TaggedError('StripeError')<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

/** Billing state in Stripe is not set up for the requested operation. */
export class BillingConfigError extends Data.TaggedError('BillingConfigError')<{
  readonly message: string;
}> {}

/** The signed-in user has no team membership. */
export class TeamNotFoundError extends Data.TaggedError('TeamNotFoundError')<{
  readonly message: string;
}> {}

/** Only a Leader may do this. */
export class LeaderRequiredError extends Data.TaggedError('LeaderRequiredError')<{
  readonly message: string;
}> {}

/** The client or account made too many requests. */
export class RateLimitedError extends Data.TaggedError('RateLimitedError')<{
  readonly message: string;
  readonly retryAfterMs: number;
}> {}

/** Submitted form data failed its Zod schema; `issue` is the first problem found. */
export class ValidationError extends Data.TaggedError('ValidationError')<{
  readonly message: string;
  readonly issue: z.core.$ZodIssue;
}> {}
