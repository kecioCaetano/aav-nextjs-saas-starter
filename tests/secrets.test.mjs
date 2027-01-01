import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Guards .claude/rules/typescript/security.md: no secret is written in the repository.

const PROVIDER_SECRETS = {
  'Stripe key': /\b[srp]k_(live|test)_[A-Za-z0-9]{16,}/,
  'Stripe webhook secret': /\bwhsec_[A-Za-z0-9]{16,}/,
  'Resend key': /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{16,}/,
  'OpenAI or Anthropic key': /\bsk-(proj|ant)-[\w-]{16,}/,
  'GitHub token': /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{20,})/,
  'AWS key': /\b(AKIA|ASIA)[0-9A-Z]{16}\b/,
  'private key': /-----BEGIN [A-Z ]*PRIVATE KEY/
};

// Local databases, reserved .test hosts and the user:password placeholder are not secrets.
const DATABASE_PASSWORD =
  /\bpostgres(ql)?:\/\/(?!user:password@)[^:/\s'"`]+:[^@\s'"`]+@(?!(localhost|127\.0\.0\.1|[\w.-]+\.test)([:/\s'"`]|$))/;

/** A text assigned to, or used as the fallback of, something named like a secret. */
const NAMED_SECRET =
  /(\w*(?:secret|password|token|api_?key)\w*)['"]?\)?\s*(?::\s*string\s*)?(?:[:=]|\?\?|\|\|)\s*(['"`])((?:(?!\2).){8,})\2/gi;

/** Literals that protect nothing, by file and name. Remove an entry once its literal is gone. */
const HARMLESS = {
  'lib/db/seed.ts password': 'the documented demo account; the seed refuses non-local databases',
  'playwright.config.mjs AUTH_SECRET': 'signs sessions of the isolated browser-test server',
  'playwright.config.mjs STRIPE_SECRET_KEY': 'a placeholder; browser tests never call Stripe',
  'playwright.performance.config.mjs AUTH_SECRET': 'signs sessions of the isolated performance-test server',
  'playwright.performance.config.mjs STRIPE_SECRET_KEY': 'a placeholder; performance tests never call Stripe',
  'playwright.performance.config.mjs STRIPE_WEBHOOK_SECRET': 'a placeholder; performance tests receive no webhooks',
  'playwright.performance.config.mjs RESEND_API_KEY': 'a placeholder; performance tests send no email'
};

const isAppSource = (path) => /\.[cm]?[jt]sx?$/.test(path) && !path.startsWith('tests/');

function namedSecrets(line) {
  return [...line.matchAll(NAMED_SECRET)]
    // Skips constants such as UPDATE_PASSWORD: 'UPDATE_PASSWORD', and texts built from variables.
    .filter(([, name, , value]) => value !== name && !value.includes('${'))
    .map(([, name]) => name);
}

/** Findings as { path, line, kind }. The text itself is left out, because CI logs are public. */
function findSecrets(path, text) {
  return text.split('\n').flatMap((content, index) => {
    const kinds = Object.entries({ ...PROVIDER_SECRETS, 'database password': DATABASE_PASSWORD })
      .filter(([, pattern]) => pattern.test(content))
      .map(([kind]) => kind);
    const names = isAppSource(path) ? namedSecrets(content) : [];
    return [...kinds, ...names].map((kind) => ({ path, line: index + 1, kind }));
  });
}

/** Tracked files, and new ones that are not ignored. */
const repositoryFiles = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\0')
  // A trailing slash is another checkout, such as a worktree.
  .filter((path) => path && !path.endsWith('/') && path !== 'pnpm-lock.yaml' && existsSync(path));

describe('repository', () => {
  const findings = repositoryFiles.flatMap((path) => {
    const text = readFileSync(path, 'utf8');
    return text.includes('\0') ? [] : findSecrets(path, text);
  });
  const entry = ({ path, kind }) => `${path} ${kind}`;

  it('contains no secret; read them with requireEnv (lib/env)', () => {
    expect(repositoryFiles).toContain('lib/env.ts');
    const unexpected = findings.filter((finding) => !Object.hasOwn(HARMLESS, entry(finding)));
    expect(unexpected.map(({ path, line, kind }) => `${path}:${line} ${kind}`)).toEqual([]);
  });

  it('still contains every literal listed as harmless', () => {
    const found = new Set(findings.map(entry));
    expect(Object.keys(HARMLESS).filter((name) => !found.has(name))).toEqual([]);
  });
});

describe('findSecrets', () => {
  // Joined here so that neither this scan nor GitHub's push protection reports the samples.
  const sample = (...parts) => parts.join('');
  const random = 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6';

  it.each([
    ['Stripe key', sample('sk_', 'live_', random)],
    ['Stripe key', sample('rk_', 'test_', random)],
    ['Stripe webhook secret', sample('whsec', '_', random)],
    ['Resend key', sample('re_', 'a1B2c3D4', '_', random)],
    ['OpenAI or Anthropic key', sample('sk-', 'proj-', random)],
    ['GitHub token', sample('ghp', '_', random)],
    ['AWS key', sample('AKIA', 'ABCDEFGHIJKLMNOP')],
    ['private key', sample('-----BEGIN ', 'RSA PRIVATE KEY-----')],
    ['database password', sample('postgres://', 'app:', random, '@db.example.com/app')],
    ['database password', sample('postgresql://', 'app:', random, '@localhost.example.com/app')]
  ])('finds a %s in any file, without repeating it', (kind, text) => {
    expect(findSecrets('README.md', `first line\nvalue: ${text}`)).toEqual([{ path: 'README.md', line: 2, kind }]);
  });

  it.each([
    ['apiKey', "const apiKey = 'long-enough-text';"],
    ['authSecret', "const authSecret: string = 'long-enough-text';"],
    ['AUTH_SECRET', "const config = { 'AUTH_SECRET': \"long-enough-text\" };"],
    ['AUTH_SECRET', "const key = optionalEnv('AUTH_SECRET') ?? 'long-enough-text';"],
    ['AUTH_SECRET', "const key = process.env.AUTH_SECRET || 'long-enough-text';"]
  ])('finds %s in app code: %s', (kind, text) => {
    expect(findSecrets('lib/example.ts', text)).toEqual([{ path: 'lib/example.ts', line: 1, kind }]);
  });

  it.each([
    "const apiKey = requireEnv('RESEND_API_KEY');",
    "const secrets = { UPDATE_PASSWORD: 'UPDATE_PASSWORD' };",
    'const tokenUrl = `/complete-sign-up?token=${token}`;',
    '<PasswordInput name="password" autoComplete="current-password" />',
    "const url = 'postgres://postgres:postgres@localhost:54322/postgres';",
    "const url = 'postgres://user:password@db.example.com/app';"
  ])('accepts %s', (text) => {
    expect(findSecrets('lib/example.tsx', text)).toEqual([]);
  });
});
