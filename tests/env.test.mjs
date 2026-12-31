import { afterEach, describe, expect, it, vi } from 'vitest';
import { requireEnv } from '../lib/env';

afterEach(() => vi.unstubAllEnvs());

describe('requireEnv', () => {
  it.each([['absent', undefined], ['empty', ''], ['blank', ' \t ']])('names a setting that is %s', (_, value) => {
    vi.stubEnv('AUTH_SECRET', value);
    expect(() => requireEnv('AUTH_SECRET')).toThrow('AUTH_SECRET is not configured');
  });

  it('returns the value unchanged', () => {
    vi.stubEnv('AUTH_SECRET', ' padded-value ');
    expect(requireEnv('AUTH_SECRET')).toBe(' padded-value ');
  });
});

describe('drizzle.config', () => {
  it('names a missing database address', async () => {
    vi.stubEnv('POSTGRES_URL', undefined);
    await expect(import('../drizzle.config')).rejects.toThrow('POSTGRES_URL is not configured');
  });
});
