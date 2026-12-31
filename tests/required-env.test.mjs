import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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

describe('.env.example', () => {
  const example = Object.fromEntries(
    readFileSync('.env.example', 'utf8').split('\n').filter((line) => /^\w+=/.test(line)).map((line) => line.split('=', 2))
  );

  it('lists every required setting', () => {
    expect(Object.keys(example)).toEqual(expect.arrayContaining(Object.keys(valid)));
  });

  it('leaves secrets blank, so a forgotten one is reported by name', () => {
    const secrets = Object.entries(example).filter(([name]) => /SECRET|KEY/.test(name));
    expect(secrets.filter(([, value]) => value)).toEqual([]);
  });

  it('is the only environment file git accepts', () => {
    const files = ['.env', '.env.local', '.env.production', '.env.test', '.env.bak', '.env.example'];
    // --no-index applies the ignore rules to tracked files too.
    const ignored = execFileSync('git', ['check-ignore', '--no-index', ...files], { encoding: 'utf8' });
    expect(ignored.trim().split('\n')).toEqual(files.slice(0, -1));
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
