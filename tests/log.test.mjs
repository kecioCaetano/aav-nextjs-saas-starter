import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DrizzleQueryError } from 'drizzle-orm/errors';
import { logError } from '../lib/log';
import { requireEnv } from '../lib/env';

let consoleError;
beforeEach(() => { consoleError = vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

const logged = () => JSON.stringify(consoleError.mock.calls);

describe('logError', () => {
  it('reports the driver code of a failed query without its parameters', () => {
    const driver = Object.assign(new Error('duplicate key'), {
      name: 'PostgresError', code: '23505', detail: 'Key (email)=(a@example.com) already exists.'
    });
    logError('Save failed.', new DrizzleQueryError('insert into people', ['a@example.com', '$argon2id$hash'], driver));
    expect(consoleError).toHaveBeenCalledWith('Save failed.', expect.objectContaining({ name: 'PostgresError', code: '23505' }));
    expect(logged()).not.toMatch(/example\.com|argon2id|insert into/);
  });

  it('omits the message but keeps where the error was thrown', () => {
    logError('Failed.', new Error('token=secret\n    at fake secret'));
    expect(logged()).not.toContain('secret');
    expect(consoleError.mock.calls[0][1].at).toContain('log.test.mjs');
  });

  it('names the missing setting', () => {
    vi.stubEnv('AUTH_SECRET', '');
    try { requireEnv('AUTH_SECRET'); } catch (error) { logError('Failed.', error); }
    expect(consoleError.mock.calls[0][1]).toMatchObject({ name: 'MissingEnvError', code: 'AUTH_SECRET' });
  });

  it('does not print thrown values that are not errors', () => {
    logError('Failed.', 'secret');
    expect(logged()).not.toContain('secret');
  });
});
