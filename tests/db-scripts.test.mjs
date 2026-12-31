import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { assertLocalDatabase } from '../lib/db/local-database';

describe('seed guard', () => {
  it.each([['localhost'], ['127.0.0.1'], ['::1'], ['/var/run/postgresql']])('allows %s', (host) => {
    expect(() => assertLocalDatabase([host])).not.toThrow();
  });

  it.each([[['db.example.com']], [['localhost', 'db.example.com']], [['localhost.example.com']], [[]]])(
    'refuses %j', (hosts) => {
      expect(() => assertLocalDatabase(hosts)).toThrow('local database');
    }
  );

  it('runs before the seed writes anything', () => {
    const seed = readFileSync('lib/db/seed.ts', 'utf8');
    expect(seed.indexOf('assertLocalDatabase(client.options.host)')).toBeGreaterThan(-1);
    expect(seed.indexOf('assertLocalDatabase(client.options.host)')).toBeLessThan(seed.indexOf('.insert('));
  });
});

describe('script failures', () => {
  it.each(['seed', 'setup'])('%s logs its final error without the message', (script) => {
    const lastCatch = readFileSync(`lib/db/${script}.ts`, 'utf8').split('.catch(').at(-1);
    expect(lastCatch).toMatch(/^\(error: unknown\) => (\{\s*)?logError\(/);
  });
});

describe('setup script', () => {
  const setup = readFileSync('lib/db/setup.ts', 'utf8');

  it('publishes the development database on the loopback interface only', () => {
    expect(setup).toContain('"127.0.0.1:54322:5432"');
  });

  it('keeps .env readable by its owner only', () => {
    expect(setup).toContain('mode: 0o600');
    expect(setup).toContain('chmod(envPath, 0o600)');
  });
});
