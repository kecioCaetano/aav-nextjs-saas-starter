import { Data } from 'effect';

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
