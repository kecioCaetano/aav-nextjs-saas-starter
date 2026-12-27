import 'server-only';

import { Effect, Layer } from 'effect';
import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { isProduction, optionalEnv } from '@/lib/env';
import { EmailConfigError, EmailDeliveryError } from './errors';
import { Email } from './services';

const FROM = 'signin@contact.prollersolution.online';

const messageOf = (cause: unknown, fallback: string) =>
  cause instanceof Error ? cause.message : fallback;

export const MailpitEmailLive = Layer.effect(
  Email,
  Effect.gen(function* () {
    if (isProduction()) {
      return yield* new EmailConfigError({
        message: 'Mailpit transport is not available in production'
      });
    }

    const portText = optionalEnv('MAILPIT_SMTP_PORT') ?? '1025';
    const port = Number(portText);
    if (!/^\d+$/.test(portText) || port < 1 || port > 65535) {
      return yield* new EmailConfigError({
        message: 'MAILPIT_SMTP_PORT must be a valid TCP port'
      });
    }

    return Email.of({
      send: (message) =>
        Effect.tryPromise({
          try: () =>
            nodemailer
              .createTransport({ host: '127.0.0.1', port, secure: false, ignoreTLS: true })
              .sendMail({ from: FROM, ...message }),
          catch: (cause) =>
            new EmailDeliveryError({ message: messageOf(cause, 'SMTP delivery failed'), cause })
        }).pipe(Effect.asVoid)
    });
  })
);

export const ResendEmailLive = Layer.effect(
  Email,
  Effect.gen(function* () {
    const apiKey = optionalEnv('RESEND_API_KEY');
    if (!apiKey) {
      return yield* new EmailConfigError({ message: 'RESEND_API_KEY is not configured' });
    }

    return Email.of({
      send: (message) =>
        Effect.gen(function* () {
          const { error } = yield* Effect.tryPromise({
            try: () => new Resend(apiKey).emails.send({ from: FROM, ...message }),
            catch: (cause) =>
              new EmailDeliveryError({ message: messageOf(cause, 'Email delivery failed'), cause })
          });
          if (error) {
            return yield* new EmailDeliveryError({
              message: `Email delivery failed: ${error.name}`,
              cause: error
            });
          }
        })
    });
  })
);

/** Picks the transport from the environment each time the layer is built. */
export const EmailLive = Layer.unwrap(
  Effect.sync(() => {
    const transport = optionalEnv('EMAIL_TRANSPORT') ?? 'resend';
    if (transport === 'mailpit') return MailpitEmailLive;
    if (transport === 'resend') return ResendEmailLive;
    return Layer.effect(
      Email,
      Effect.fail(new EmailConfigError({ message: 'Unsupported email transport' }))
    );
  })
);
