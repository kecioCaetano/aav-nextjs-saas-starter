import { describe, expect, it, vi } from 'vitest';
import { Effect, Exit, Layer } from 'effect';

vi.mock('server-only', () => ({}));

import { EmailDeliveryError } from '../lib/effect/errors';
import { Email } from '../lib/effect/services';
import { sendEmailEffect } from '../lib/email/send';
import { runOrThrow } from '../lib/effect/run';

const message = { to: 'recipient@example.test', subject: 'Subject', text: 'Message' };

describe('Effect email service', () => {
  it('delegates to the provided Email layer without touching env or providers', async () => {
    const send = vi.fn(() => Effect.void);
    await Effect.runPromise(sendEmailEffect(message).pipe(Effect.provide(Layer.succeed(Email, { send }))));
    expect(send).toHaveBeenCalledWith(message);
  });

  it('surfaces typed delivery errors in the error channel', async () => {
    const failing = Layer.succeed(Email, {
      send: () => Effect.fail(new EmailDeliveryError({ message: 'boom' }))
    });
    const exit = await Effect.runPromiseExit(sendEmailEffect(message).pipe(Effect.provide(failing)));
    expect(Exit.isFailure(exit)).toBe(true);
  });

  it('runOrThrow rejects with the original typed error', async () => {
    const failing = Layer.succeed(Email, {
      send: () => Effect.fail(new EmailDeliveryError({ message: 'boom' }))
    });
    const error = await runOrThrow(sendEmailEffect(message).pipe(Effect.provide(failing))).catch((e) => e);
    expect(error).toBeInstanceOf(EmailDeliveryError);
    expect(error.message).toBe('boom');
  });
});
