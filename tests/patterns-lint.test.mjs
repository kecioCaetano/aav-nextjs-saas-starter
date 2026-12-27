import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Guards the lint rules that enforce .claude/rules/common/patterns.md.
const eslint = new ESLint();

async function violations(code, filePath, ruleId) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((message) => message.ruleId === ruleId);
}

const dataAccess = (code, filePath = 'app/example.ts') =>
  violations(code, filePath, '@typescript-eslint/no-restricted-imports');

describe('data access goes through the repositories', () => {
  it.each([
    "import { eq } from 'drizzle-orm';",
    "import { PgDialect } from 'drizzle-orm/pg-core';",
    "import { db } from '@/lib/db/drizzle';",
    "import { db } from '../lib/db/drizzle';",
    "import { makeRepositories } from '@/lib/db/repositories';",
    "import { makeTeamRepository } from '@/lib/db/repositories/team';",
    "import { teams } from '@/lib/db/schema';",
    "import { ActivityType, teams } from '@/lib/db/schema';",
    "import { teams } from '../lib/db/schema/saas';"
  ])('rejects %s', async (code) => {
    expect(await dataAccess(code)).not.toHaveLength(0);
  }, 30_000);

  it.each([
    "import type { Team } from '@/lib/db/schema';",
    "import { ActivityType } from '@/lib/db/schema';",
    "import type { RepositorySet } from '@/lib/db/repositories';",
    "import { getUser } from '@/lib/db/queries';"
  ])('allows %s', async (code) => {
    expect(await dataAccess(code)).toHaveLength(0);
  }, 30_000);

  it('leaves the data layer itself unrestricted', async () => {
    const code = "import { db } from '@/lib/db/drizzle';";
    expect(await dataAccess(code, 'lib/db/queries.ts')).toHaveLength(0);
    expect(await dataAccess(code, 'lib/effect/auth-layers.ts')).toHaveLength(0);
  }, 30_000);
});

describe('API routes answer with the envelope', () => {
  const route = 'app/api/example/route.ts';
  const envelope = (code) => violations(code, route, 'no-restricted-syntax');

  it.each([
    'export const GET = () => Response.json({ id: 1 });',
    'export const GET = () => NextResponse.json({ id: 1 });'
  ])('rejects %s', async (code) => {
    expect(await envelope(code)).not.toHaveLength(0);
  }, 30_000);

  it.each([
    'export const GET = () => apiSuccess({ id: 1 });',
    "export const GET = () => NextResponse.redirect(new URL('https://example.test'));"
  ])('allows %s', async (code) => {
    expect(await envelope(code)).toHaveLength(0);
  }, 30_000);
});

describe('lint bypasses stay closed', () => {
  const syntax = (code, filePath) => violations(code, filePath, 'no-restricted-syntax');

  it('covers files outside the source folders', async () => {
    const code = "import { db } from './lib/db/drizzle';";
    expect(await dataAccess(code, 'proxy.ts')).not.toHaveLength(0);
  }, 30_000);

  it('covers imports written with a file extension', async () => {
    expect(await dataAccess("import { db } from '@/lib/db/drizzle.ts';")).not.toHaveLength(0);
  }, 30_000);

  it.each([
    "export const load = () => import('@/lib/db/drizzle');",
    'export const load = () => import(`@/lib/db/repositories`);',
    "export const orm = require('drizzle-orm');",
    "export const load = () => import('../lib/db/schema');"
  ])('rejects %s', async (code) => {
    expect(await syntax(code, 'app/example.ts')).not.toHaveLength(0);
    expect(await syntax(code, 'app/api/example/route.ts')).not.toHaveLength(0);
  }, 30_000);

  it('allows other dynamic imports', async () => {
    const code = "export const load = () => import('@/lib/db/queries');";
    expect(await syntax(code, 'app/example.ts')).toHaveLength(0);
  }, 30_000);

  it.each([
    ['app/api/example/route.ts', 'export const GET = () => new Response(JSON.stringify({ id: 1 }));'],
    ['app/api/example/route.ts', 'export const GET = (body) => new NextResponse(body);'],
    ['app/api/example/route.js', 'export const GET = () => Response.json({ id: 1 });'],
    ['app/api/example/helpers.ts', 'export const reply = () => Response.json({ id: 1 });'],
    ['app/feed/route.ts', 'export const GET = () => Response.json({ id: 1 });']
  ])('rejects a raw response in %s: %s', async (filePath, code) => {
    expect(await syntax(code, filePath)).not.toHaveLength(0);
  }, 30_000);

  it('allows a response without a body', async () => {
    const code = 'export const DELETE = () => new Response(null, { status: 204 });';
    expect(await syntax(code, 'app/api/example/route.ts')).toHaveLength(0);
  }, 30_000);
});

describe('client code loads server state through SWR', () => {
  const rawFetch = (filePath) =>
    violations("export const load = () => fetch('/api/user');", filePath, 'no-restricted-globals');

  it.each(['components/example.tsx', 'app/example.tsx', 'src/example.ts', 'hooks/use-example.ts'])('rejects fetch in %s', async (filePath) => {
    expect(await rawFetch(filePath)).not.toHaveLength(0);
  }, 30_000);

  const directRead = (code, filePath = 'app/example.tsx') => violations(code, filePath, 'no-restricted-syntax');

  it.each([
    "export const useExample = () => useSWR('/api/user', apiFetcher);",
    "export const useExample = () => useSWR<Team>('/api/team', apiFetcher);"
  ])('rejects %s outside the data hooks', async (code) => {
    expect(await directRead(code)).not.toHaveLength(0);
    expect(await directRead(code, 'hooks/use-example.ts')).toHaveLength(0);
  }, 30_000);

  it('allows other SWR keys', async () => {
    expect(await directRead("export const useExample = () => useSWR('/api/other', apiFetcher);")).toHaveLength(0);
  }, 30_000);

  it('allows fetch in the fetcher', async () => {
    expect(await rawFetch('lib/api/fetcher.ts')).toHaveLength(0);
  }, 30_000);
});

describe('shared components get data through props', () => {
  const inComponent = (code) => dataAccess(code, 'components/example.tsx');

  it.each([
    "import useSWR from 'swr';",
    "import { useUser } from '@/hooks/use-user';",
    "import { useTeam } from '../hooks/use-team';",
    "import { getUser } from '@/lib/db/queries';",
    "import { eq } from 'drizzle-orm';"
  ])('rejects %s', async (code) => {
    expect(await inComponent(code)).not.toHaveLength(0);
  }, 30_000);

  it('allows query types', async () => {
    expect(await inComponent("import type { getUser } from '@/lib/db/queries';")).toHaveLength(0);
  }, 30_000);
});

describe('repository interfaces report a miss as null', () => {
  const misses = (code, filePath = 'lib/db/repositories/example.ts') =>
    violations(code, filePath, 'no-restricted-syntax');

  it('rejects undefined', async () => {
    const code = 'export interface ExampleRepository { findById(id: number): Promise<string | undefined>; }';
    expect(await misses(code)).not.toHaveLength(0);
  }, 30_000);

  it('allows null and optional fields', async () => {
    const code = 'export interface ExampleRepository { findById(id?: number): Promise<string | null>; }';
    expect(await misses(code)).toHaveLength(0);
  }, 30_000);
});
