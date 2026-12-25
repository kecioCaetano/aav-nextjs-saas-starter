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
