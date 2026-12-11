import { Context, Effect } from 'effect';
import type { EmailError } from './errors';

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
};

export class Email extends Context.Service<
  Email,
  { readonly send: (message: EmailMessage) => Effect.Effect<void, EmailError> }
>()('aav/effect/Email') {}
