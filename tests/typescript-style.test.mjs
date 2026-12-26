import { readFile } from 'node:fs/promises';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Guards the lint rules that enforce .claude/rules/typescript/coding-style.md.
const eslint = new ESLint();

async function violations(code, filePath, ruleId) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((message) => message.ruleId === ruleId && message.severity === 2);
}

describe('rejected TypeScript', () => {
  it.each([
    ['@typescript-eslint/no-explicit-any', 'lib/example.ts', 'export const read = (value: any): void => value;'],
    ['@typescript-eslint/explicit-module-boundary-types', 'lib/example.ts', 'export const one = () => 1;'],
    ['@typescript-eslint/no-restricted-types', 'components/example.tsx', 'export const Item: React.FC = () => null;'],
    ['no-param-reassign', 'lib/example.ts', 'export function rename(user: { name: string }): void { user.name = "a"; }'],
    ['no-var', 'lib/example.ts', 'var count = 1;'],
    ['prefer-const', 'lib/example.ts', 'let count = 1; export const value = count;'],
    ['no-restricted-syntax', 'app/example.ts', 'export const read = (formData: FormData): string => formData.get("id") as string;'],
    ['no-restricted-syntax', 'app/api/example/route.ts', 'export const read = (formData: FormData): string => formData.get("id") as string;'],
    ['no-restricted-syntax', 'components/example.tsx', 'export function Item({ id }: { id: string }) { return <p>{id}</p>; }'],
    ['no-restricted-syntax', 'app/example.tsx', 'export const Item = ({ id }: Base & { id: string }) => <p>{id}</p>;']
  ])('%s in %s: %s', async (ruleId, filePath, code) => {
    expect(await violations(code, filePath, ruleId)).not.toHaveLength(0);
  }, 30_000);
});

describe('allowed TypeScript', () => {
  it.each([
    ['@typescript-eslint/explicit-module-boundary-types', 'lib/example.ts', 'export const one = (): number => 1;'],
    ['@typescript-eslint/explicit-module-boundary-types', 'components/example.tsx', 'export function Item() { return <p />; }'],
    ['no-restricted-syntax', 'components/example.tsx', 'type ItemProps = { id: string }; export function Item({ id }: ItemProps) { return <p>{id}</p>; }']
  ])('%s in %s: %s', async (ruleId, filePath, code) => {
    expect(await violations(code, filePath, ruleId)).toHaveLength(0);
  }, 30_000);

  it('keeps TypeScript enums out through the compiler', async () => {
    const tsconfig = await readFile(new URL('../tsconfig.json', import.meta.url), 'utf8');
    expect(tsconfig).toMatch(/"erasableSyntaxOnly": true/);
  });
});
