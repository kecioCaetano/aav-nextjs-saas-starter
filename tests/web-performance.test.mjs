import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Guards .claude/rules/web/performance.md. Page sizes and layout shift are in tests/performance.
const eslint = new ESLint();
const imports = '@typescript-eslint/no-restricted-imports';

async function violations(code, filePath, ruleId) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((message) => message.ruleId === ruleId && message.severity === 2);
}

const estimator = 'import { estimatePasswordStrength } from "@/lib/auth/password-strength";';

describe('rejected patterns', () => {
  it.each([
    [imports, 'components/Item.tsx', estimator],
    [imports, 'components/preferences/LanguageSwitcher.tsx', estimator],
    [imports, 'app/Item.tsx', 'import { ZxcvbnFactory } from "@zxcvbn-ts/core";'],
    [imports, 'hooks/use-item.ts', 'import { dictionary } from "@zxcvbn-ts/language-en";']
  ])('%s in %s: %s', async (ruleId, filePath, code) => {
    expect(await violations(code, filePath, ruleId)).not.toHaveLength(0);
  }, 30_000);
});

describe('allowed patterns', () => {
  it.each([
    [imports, 'components/Item.tsx', 'import type { Score } from "@zxcvbn-ts/core"; const load = () => import("@/lib/auth/password-strength");'],
    [imports, 'lib/auth/password.ts', 'import { dictionary } from "@zxcvbn-ts/language-common";']
  ])('%s in %s: %s', async (ruleId, filePath, code) => {
    expect(await violations(code, filePath, ruleId)).toHaveLength(0);
  }, 30_000);
});
