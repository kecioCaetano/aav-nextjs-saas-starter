import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Guards .claude/rules/react/patterns.md.
const eslint = new ESLint();
const imports = '@typescript-eslint/no-restricted-imports';
const syntax = 'no-restricted-syntax';

async function violations(code, filePath, ruleId) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((message) => message.ruleId === ruleId && message.severity === 2);
}

const list = (key) =>
  `type ListProps = { items: string[] }; export function List({ items }: ListProps) { return <ul>{items.map((item, index) => <li key={${key}}>{item}</li>)}</ul>; }`;
const setLocale = 'import { setLocale } from "@/src/i18n/actions";';
const switchers = ['LanguageSwitcher', 'FontScaleSwitcher'].map((name) => `components/preferences/${name}.tsx`);

describe('rejected patterns', () => {
  it.each([
    ['react/no-array-index-key', 'components/List.tsx', list('index')],
    [imports, 'components/Item.tsx', setLocale],
    [imports, 'components/Item.tsx', 'import { signOut } from "../app/(login)/actions";'],
    ...switchers.map((path) => [imports, path, 'import { useUser } from "@/hooks/use-user";']),
    [syntax, 'components/Item.tsx', 'import { forwardRef } from "react";'],
    [syntax, 'components/ui/item.tsx', 'import * as React from "react"; export const Item = React.forwardRef(render);'],
    [syntax, 'hooks/use-item.ts', 'import { useEffect } from "react"; export function useItem(): void { useEffect(() => { apiFetcher("/api/item").then(read); }, []); }']
  ])('%s in %s: %s', async (ruleId, filePath, code) => {
    expect(await violations(code, filePath, ruleId)).not.toHaveLength(0);
  }, 30_000);
});

describe('allowed patterns', () => {
  it.each([
    ['react/no-array-index-key', 'components/List.tsx', list('item')],
    [imports, 'components/Item.tsx', 'import type { setLocale } from "@/src/i18n/actions";'],
    [imports, 'app/Item.tsx', setLocale],
    ...switchers.map((path) => [imports, path, setLocale]),
    [syntax, 'components/Item.tsx', 'import type { Ref } from "react"; type ItemProps = { ref?: Ref<HTMLInputElement> }; export function Item({ ref }: ItemProps) { return <input ref={ref} maxLength={100} />; }']
  ])('%s in %s: %s', async (ruleId, filePath, code) => {
    expect(await violations(code, filePath, ruleId)).toHaveLength(0);
  }, 30_000);
});

/** Whether an error.tsx catches errors from this file. It does not catch its own folder's layout. */
function hasErrorBoundary(path) {
  const start = path.endsWith('/layout.tsx') ? dirname(dirname(path)) : dirname(path);
  for (let dir = start; dir !== '.'; dir = dirname(dir)) {
    if (existsSync(join(dir, 'error.tsx'))) return true;
  }
  return false;
}

it('puts an error boundary above every Suspense boundary', () => {
  const suspending = readdirSync('app', { recursive: true })
    .map((name) => join('app', name))
    .filter((path) => path.endsWith('/loading.tsx') || (path.endsWith('.tsx') && readFileSync(path, 'utf8').includes('<Suspense')));
  expect(suspending).not.toHaveLength(0);
  expect(suspending.filter((path) => !hasErrorBoundary(path))).toEqual([]);
});

it.each([
  'lib/auth/rate-limit.ts',
  'lib/auth/session.ts',
  'lib/effect/auth-layers.ts',
  'lib/effect/layers.ts',
  'lib/email/send.ts',
  'lib/payments/stripe.ts'
])('keeps %s out of client bundles', (path) => {
  expect(readFileSync(path, 'utf8')).toMatch(/^import ['"]server-only['"];$/m);
});
