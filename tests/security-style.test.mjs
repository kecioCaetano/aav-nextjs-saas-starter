import { readdirSync, readFileSync } from 'node:fs';
import { ESLint } from 'eslint';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { RATE_LIMITS } from '../lib/auth/rate-limit';

// Guards .claude/rules/common/security.md: every endpoint declares who may call it and its limit.

/**
 * A new Server Action or route fails this test until it is listed here.
 * `access`: public, user (signed in), team (signed in with a team) or signature.
 * `changesState` is only for GET routes; those skip Next's Origin check, so avoid them.
 */
const ENDPOINTS = {
  'app/(login)/actions.ts signIn': { access: 'public', limit: 'signIn' },
  'app/(login)/actions.ts signUp': { access: 'public', limit: 'signUp' },
  'app/(login)/actions.ts completeSignUp': { access: 'public', limit: 'completeSignUp' },
  // Clears the caller's own cookie, whether or not its session is still valid.
  'app/(login)/actions.ts signOut': { access: 'public', limit: 'signOut' },
  'app/(login)/actions.ts updatePassword': { access: 'user', limit: 'updatePassword' },
  'app/(login)/actions.ts deleteAccount': { access: 'user', limit: 'deleteAccount' },
  'app/(login)/actions.ts updateAccount': { access: 'user', limit: 'updateAccount' },
  'app/(login)/actions.ts removeTeamMember': { access: 'user', limit: 'removeTeamMember' },
  'app/(login)/actions.ts inviteTeamMember': { access: 'user', limit: 'inviteTeamMember' },
  'lib/payments/actions.ts checkoutAction': { access: 'team', limit: 'checkout' },
  'lib/payments/actions.ts customerPortalAction': { access: 'team', limit: 'customerPortal' },
  'src/i18n/actions.ts setLocale': { access: 'public', limit: 'setLocale' },
  'src/font-scale/actions.ts setFontScale': { access: 'public', limit: 'setFontScale' },
  // Both answer null when signed out, and only ever the caller's own data.
  'app/api/user/route.ts GET': { access: 'public', limit: 'readUser' },
  'app/api/team/route.ts GET': { access: 'public', limit: 'readTeam' },
  // Stripe redirects the browser here; the session must belong to the signed-in user.
  'app/api/stripe/checkout/route.ts GET': { access: 'user', limit: 'checkoutReturn', changesState: true },
  'app/api/stripe/webhook/route.ts POST': { access: 'signature', limit: 'webhookFailure' }
};

const PROOF_OF_ACCESS = {
  public: /^/,
  user: /\bvalidatedActionWithUser\(|\bgetUser\(\)/,
  team: /\bwithTeam\(/,
  signature: /\bconstructEvent\(/
};

/** The policy is an argument of a call that enforces it. */
const enforces = (limit) =>
  new RegExp(`\\b(validatedAction|validatedActionWithUser|withTeam|apiRoute|enforceRateLimit|isRateLimited)\\(\\s*RATE_LIMITS\\.${limit}\\b`);

const WRITES = /\b(update|create|insert|upsert|delete|remove|add|accept|consume|softDelete)[A-Z]?\w*\(|\.transaction\(|\bsetSession\(/;

const sourceFiles = ['app', 'components', 'hooks', 'lib', 'src'].flatMap((directory) =>
  readdirSync(directory, { recursive: true })
    .filter((name) => /\.[jt]sx?$/.test(name))
    .map((name) => `${directory}/${name}`)
);

const isServerDirective = (statement) =>
  ts.isExpressionStatement(statement) && ts.isStringLiteral(statement.expression) &&
  statement.expression.text === 'use server';

const isExported = (statement) =>
  ts.canHaveModifiers(statement) &&
  !!ts.getModifiers(statement)?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword);

/** Runtime exports as [name, source text]; forms this test cannot follow are reported by name. */
function exportsOf(file) {
  return file.statements.flatMap((statement) => {
    if (ts.isExportDeclaration(statement) && !statement.isTypeOnly) return [['(re-export)', '']];
    if (ts.isExportAssignment(statement)) return [['default', statement.getText(file)]];
    if (!isExported(statement)) return [];
    if (ts.isFunctionDeclaration(statement)) return [[statement.name?.text ?? 'default', statement.getText(file)]];
    if (ts.isVariableStatement(statement)) {
      return statement.declarationList.declarations.map((item) => [item.name.getText(file), item.getText(file)]);
    }
    return [];
  });
}

const parsed = sourceFiles.map((path) => {
  const text = readFileSync(path, 'utf8');
  return { path, text, file: ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true) };
});
const isRoute = (path) => /(^|\/)route\.[jt]sx?$/.test(path);
const HTTP_METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', '(re-export)', 'default'];

const endpoints = new Map(parsed.flatMap(({ path, text, file }) => {
  if (isRoute(path)) {
    // Helpers are part of a route, so the whole file is searched.
    return exportsOf(file).filter(([name]) => HTTP_METHODS.includes(name)).map(([name]) => [`${path} ${name}`, text]);
  }
  return file.statements.some(isServerDirective)
    ? exportsOf(file).map(([name, source]) => [`${path} ${name}`, source])
    : [];
}));

describe('endpoint inventory', () => {
  it('lists every Server Action and route, and nothing else', () => {
    expect([...endpoints.keys()].sort()).toEqual(Object.keys(ENDPOINTS).sort());
  });

  it.each(Object.entries(ENDPOINTS))('%s applies its access check and rate limit', (endpoint, { access, limit }) => {
    const source = endpoints.get(endpoint);
    expect(source).toMatch(PROOF_OF_ACCESS[access]);
    expect(source).toMatch(enforces(limit));
  });

  it('gives every endpoint its own limit', () => {
    expect(Object.values(ENDPOINTS).map(({ limit }) => limit).sort()).toEqual(Object.keys(RATE_LIMITS).sort());
  });

  it('declares Server Actions only at the top of a file, where the inventory finds them', () => {
    const nested = parsed.filter(({ text, file }) =>
      /['"]use server['"]/.test(text) && !file.statements.some(isServerDirective));
    expect(nested.map(({ path }) => path)).toEqual([]);
  });

  it('takes other methods in routes only with a signature, since routes skip the Origin check', () => {
    const others = Object.entries(ENDPOINTS).filter(([name]) => /route\.[jt]sx? (?!GET$)/.test(name));
    expect(others.filter(([, { access }]) => access !== 'signature')).toEqual([]);
  });

  it('changes state in a GET route only where declared', () => {
    const writing = [...endpoints].filter(([name, source]) => name.endsWith(' GET') && WRITES.test(source));
    const declared = Object.entries(ENDPOINTS).filter(([, { changesState }]) => changesState);
    expect(writing.map(([name]) => name)).toEqual(declared.map(([name]) => name));
  });
});

describe('lint rules for security', () => {
  const eslint = new ESLint();
  const errors = async (code, filePath) => {
    const [result] = await eslint.lintText(code, { filePath });
    return result.messages.filter(({ severity }) => severity === 2).map(({ ruleId }) => ruleId);
  };

  it.each([
    ['no-restricted-properties', 'lib/example.ts', 'export const key = process.env.STRIPE_SECRET_KEY;'],
    ['no-restricted-properties', 'app/api/example/route.ts', "export const key = process.env['STRIPE_SECRET_KEY'];"],
    ['no-restricted-properties', 'lib/example.ts', 'const { env } = process; export const key = env.STRIPE_SECRET_KEY;'],
    ['no-restricted-properties', 'drizzle.config.ts', 'export const url = process.env.POSTGRES_URL;'],
    ['no-restricted-properties', 'lib/example.ts', 'export const key = globalThis.process.env.STRIPE_SECRET_KEY;'],
    ['no-restricted-properties', 'lib/example.ts', 'export const key = global.process.env.STRIPE_SECRET_KEY;'],
    ['no-restricted-imports', 'lib/example.ts', "import { env } from 'node:process'; export const key = env.STRIPE_SECRET_KEY;"],
    ['no-restricted-imports', 'components/example.tsx', "import * as runtime from 'process'; export const key = runtime.env.STRIPE_SECRET_KEY;"],
    ['no-restricted-properties', 'lib/db/repositories/example.ts', 'export const order = (name: string): unknown => sql.raw(name);'],
    ['no-restricted-properties', 'lib/db/example.ts', 'export const run = (text: string): unknown => client.unsafe(text);'],
    ['no-restricted-properties', 'components/example.tsx', 'export const show = (node: Element, text: string) => { node.innerHTML = text; };'],
    ['no-restricted-properties', 'components/example.tsx', 'export const show = (html: string) => { document.write(html); };'],
    ['no-restricted-properties', 'components/example.tsx', 'export const show = (html: string) => { document.writeln(html); };'],
    ['no-restricted-properties', 'components/example.tsx', 'export const show = (range: Range, html: string) => range.createContextualFragment(html);'],
    ['no-restricted-properties', 'lib/example.ts', "export const read = (html: string): Document => new DOMParser().parseFromString(html, 'text/html');"],
    ['no-restricted-properties', 'components/example.tsx', 'export const show = (node: Element, html: string) => { node.setHTMLUnsafe(html); };'],
    ['no-restricted-properties', 'components/example.tsx', 'export const show = (node: HTMLIFrameElement, html: string) => { node.srcdoc = html; };'],
    ['react/no-danger', 'components/example.tsx', 'export const Item = () => <Card dangerouslySetInnerHTML={{ __html: "" }} />;'],
    ['no-script-url', 'components/example.tsx', "export const Item = () => <a href={'javascript:run()'}>Run</a>;"],
    ['no-restricted-syntax', 'components/example.tsx', 'const props = { dangerouslySetInnerHTML: { __html: "" } }; export const Item = () => <p {...props} />;'],
    ['no-restricted-syntax', 'components/example.tsx', 'export const Item = () => <Frame srcDoc="text" />;'],
    ['no-restricted-syntax', 'app/example.tsx', 'export const Item = () => <script />;'],
    ['no-restricted-syntax', 'app/example.tsx', 'export const Item = () => <iframe />;'],
    ['no-restricted-syntax', 'app/example.tsx', 'export const Item = () => <object />;'],
    ['no-restricted-syntax', 'app/example.tsx', 'export const Item = () => <embed />;'],
    ['no-restricted-syntax', 'app/example.tsx', 'export const Item = () => <link />;'],
    ['no-restricted-syntax', 'app/example.tsx', 'export const Item = () => <base />;'],
    ['no-restricted-syntax', 'app/example.tsx', `import Script from 'next/script'; export const Item = () => <Script src="/a.js" />;`],
    ['no-restricted-syntax', 'app/example.tsx', `import { GoogleAnalytics } from '@next/third-parties/google'; export const Item = () => <GoogleAnalytics gaId="x" />;`],
    ['no-restricted-syntax', 'hooks/use-example.ts', "export const load = (): Element => document.createElement('script');"],
    ['no-restricted-syntax', 'app/example.tsx', 'export const Field = () => <input name="nickname" />;'],
    ['no-restricted-syntax', 'components/example.tsx', 'export const Field = () => <Input name="nickname" type="text" required />;'],
    ['no-restricted-syntax', 'components/example.tsx', 'export const Field = () => <PasswordInput name="secret" />;'],
    ['react/no-danger', 'components/example.tsx', 'export const Item = () => <p dangerouslySetInnerHTML={{ __html: "" }} />;'],
    ['no-eval', 'lib/example.ts', 'export const run = (code: string): unknown => eval(code);'],
    ['no-new-func', 'lib/example.ts', 'export const run = (code: string): unknown => new Function(code);'],
    ['no-console', 'app/example.ts', "try { run(); } catch (error) { console.error('Failed', error); }"],
    ['no-console', 'hooks/use-example.ts', "try { run(); } catch (error) { console.warn(error); }"]
  ])('%s rejects, in %s: %s', async (ruleId, filePath, code) => {
    expect(await errors(code, filePath)).toContain(ruleId);
  }, 30_000);

  it.each([
    'export const Field = () => <input type="hidden" name="id" />;',
    'export const Field = () => <Input name="nickname" maxLength={100} />;',
    // A wrapper; its callers set the limit.
    'type FieldProps = { name: string }; export const Field = ({ ...props }: FieldProps) => <Input {...props} />;'
  ])('accepts %s', async (code) => {
    expect(await errors(code, 'components/example.tsx')).not.toContain('no-restricted-syntax');
  }, 30_000);

  it('lets lib/env read the environment', async () => {
    expect(await errors('export const read = (name: string): string | undefined => process.env[name];', 'lib/env.ts'))
      .toEqual([]);
  }, 30_000);
});

describe('stylesheets', () => {
  it('load nothing from other sites', () => {
    const stylesheets = ['app', 'components', 'src', 'styles'].flatMap((directory) =>
      readdirSync(directory, { recursive: true })
        .filter((name) => /\.(css|scss|sass|less)$/.test(name))
        .map((name) => `${directory}/${name}`));
    expect(stylesheets).toContain('styles/global.css');
    const external = /(@import\s+|url\(\s*)['"]?\s*(https?:)?\/\//i;
    expect(stylesheets.filter((path) => external.test(readFileSync(path, 'utf8')))).toEqual([]);
  });
});
