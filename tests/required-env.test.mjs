import { afterEach, describe, expect, it, vi } from 'vitest';
import { register } from '../instrumentation';
import { assertProductionEnv } from '../lib/required-env';

const valid = {
  POSTGRES_URL: 'postgresql://user:db-password@db.example.test/app',
  AUTH_SECRET: 'a'.repeat(32),
  BASE_URL: 'https://app.example.test',
  STRIPE_SECRET_KEY: 'sk_test_unit',
  STRIPE_WEBHOOK_SECRET: 'whsec_unit',
  RESEND_API_KEY: 're_unit'
};

afterEach(() => vi.unstubAllEnvs());

describe('production settings', () => {
  it('accepts a complete configuration', () => {
    expect(() => assertProductionEnv(valid)).not.toThrow();
  });

  it.each(Object.keys(valid))('names a missing or blank %s', (name) => {
    expect(() => assertProductionEnv({ ...valid, [name]: undefined })).toThrow(`${name} is missing`);
    expect(() => assertProductionEnv({ ...valid, [name]: ' ' })).toThrow(`${name} is missing`);
    expect(() => assertProductionEnv({ ...valid, [name]: ' '.repeat(32) })).toThrow(`${name} is missing`);
  });

  it.each([
    ['AUTH_SECRET', 'short-secret'],
    ['AUTH_SECRET', `short-secret${' '.repeat(32)}`],
    ['BASE_URL', 'http://app.example.test'],
    ['BASE_URL', 'app.example.test'],
    ['POSTGRES_URL', 'mysql://user:db-password@db.example.test/app']
  ])('rejects %s=%s without repeating it', (name, value) => {
    let message;
    try { assertProductionEnv({ ...valid, [name]: value }); } catch (error) { message = error.message; }
    expect(message).toContain(`${name} must`);
    expect(message).not.toContain(value);
  });

  it('reports every problem at once', () => {
    expect(() => assertProductionEnv({ ...valid, AUTH_SECRET: 'short', RESEND_API_KEY: undefined }))
      .toThrow(/AUTH_SECRET must.*RESEND_API_KEY is missing/);
  });
});

describe('server start', () => {
  const start = (environment, runtime) => {
    vi.stubEnv('NODE_ENV', environment);
    vi.stubEnv('NEXT_RUNTIME', runtime);
    vi.stubEnv('AUTH_SECRET', 'short');
    return register();
  };

  it('fails in production with an invalid configuration', async () => {
    await expect(start('production', 'nodejs')).rejects.toThrow('AUTH_SECRET');
  });

  it('does not check development servers', async () => {
    await expect(start('development', 'nodejs')).resolves.toBeUndefined();
  });
});
