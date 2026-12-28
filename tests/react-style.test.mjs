import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, normalize } from 'node:path';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Guards .claude/rules/react/coding-style.md.
const eslint = new ESLint();

async function violations(code, filePath, ruleId) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((message) => message.ruleId === ruleId && message.severity === 2);
}

describe('rejected React', () => {
  it.each([
    ['react/self-closing-comp', 'components/Item.tsx', 'export const Item = () => <div></div>;'],
    ['react/jsx-no-leaked-render', 'app/Item.tsx', 'type P = { count: number }; export const Item = ({ count }: P) => <p>{count && <b />}</p>;'],
    ['react/boolean-prop-naming', 'components/Item.tsx', 'type P = { open: boolean }; export function Item({ open }: P) { return <p hidden={open} />; }'],
    ['react/destructuring-assignment', 'components/Item.tsx', 'type P = { id: string }; export function Item(props: P) { return <p>{props.id}</p>; }'],
    ['react/jsx-filename-extension', 'tests/item.test.jsx', 'export const item = <p />;'],
    ['no-nested-ternary', 'components/Item.tsx', 'export const pick = (a: number) => a > 1 ? "x" : a > 0 ? "y" : "z";'],
    ['import/order', 'components/Item.tsx', 'import Link from "next/link"; import { useId } from "react"; export const Item = () => <Link href="/">{useId()}</Link>;'],
    ['@typescript-eslint/consistent-type-imports', 'components/Item.tsx', 'import { ReactNode } from "react"; export const node: ReactNode = null;'],
    ['import/consistent-type-specifier-style', 'hooks/use-item.ts', 'import { useId, type ReactNode } from "react"; export const useItem = (): ReactNode => useId();'],
    ['import/no-default-export', 'components/Item.tsx', 'export default function Item() { return <p />; }'],
    ['no-restricted-syntax', 'components/Item.tsx', 'import { Component } from "react"; export class Item extends Component { render() { return <p />; } }'],
    ['no-restricted-syntax', 'app/Item.tsx', 'import * as React from "react"; export class Item extends React.PureComponent { render() { return <p />; } }'],
    ['no-restricted-syntax', 'components/Item.tsx', 'export const Item = () => <button onClick={() => { a(); b(); }} />;']
  ])('%s in %s: %s', async (ruleId, filePath, code) => {
    expect(await violations(code, filePath, ruleId)).not.toHaveLength(0);
  }, 30_000);
});

describe('allowed React', () => {
  it.each([
    ['react/jsx-no-leaked-render', 'components/Item.tsx', 'type P = { text?: string }; export const Item = ({ text }: P) => <p>{!!text && <b>{text}</b>}</p>;'],
    ['react/boolean-prop-naming', 'components/Item.tsx', 'type P = { isOpen: boolean; disabled: boolean }; export function Item({ isOpen, disabled }: P) { return <button hidden={isOpen} disabled={disabled} />; }'],
    ['import/no-default-export', 'app/item/page.tsx', 'export default function Page() { return <p />; }'],
    ['no-restricted-syntax', 'components/Item.tsx', 'export const Item = () => <button onClick={() => go()} />;']
  ])('%s in %s: %s', async (ruleId, filePath, code) => {
    expect(await violations(code, filePath, ruleId)).toHaveLength(0);
  }, 30_000);
});

const files = (dir) =>
  readdirSync(dir, { recursive: true })
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => join(dir, name));
const source = (path) => readFileSync(path, 'utf8');

const sources = ['app', 'components', 'hooks', 'src'].flatMap(files);
const isRouteFile = (path) => /^app.*\/(page|layout|loading|error|not-found)\.tsx$/.test(path);
const isUiPrimitive = (path) => path.startsWith(join('components', 'ui'));
const componentFiles = sources.filter((path) => path.endsWith('.tsx') && !isRouteFile(path) && !isUiPrimitive(path));
const firstLineIs = (path, directive) => new RegExp(`^['"]${directive}['"]`).test(source(path));

function resolveImport(from, specifier) {
  const base = specifier.startsWith('@/') ? specifier.slice(2) : join(dirname(from), specifier);
  return ['.ts', '.tsx'].map((extension) => normalize(base) + extension).find(existsSync);
}

describe('React files', () => {
  it('names each component file after the component it exports', () => {
    const misnamed = componentFiles.filter((path) => {
      const name = basename(path, '.tsx');
      return !/^[A-Z][A-Za-z0-9]*$/.test(name) || !new RegExp(`^export (function|const) ${name}\\b`, 'm').test(source(path));
    });
    expect(misnamed).toEqual([]);
  });

  it('puts "use client" on the first line', () => {
    const misplaced = sources.filter((path) => /^\s*['"]use client['"]/m.test(source(path)) && !firstLineIs(path, 'use client'));
    expect(misplaced).toEqual([]);
  });

  it('keeps client modules out of Server Action files', () => {
    const imports = sources
      .filter((path) => firstLineIs(path, 'use server'))
      .flatMap((path) => [...source(path).matchAll(/from ['"]((?:@\/|\.)[^'"]+)['"]/g)].map(([, name]) => resolveImport(path, name)))
      .filter(Boolean);
    expect(imports).not.toHaveLength(0);
    expect(imports.filter((path) => firstLineIs(path, 'use client'))).toEqual([]);
  });

  it('gives each context a provider and a hook of the same name', () => {
    const contexts = componentFiles.flatMap((path) =>
      [...source(path).matchAll(/const (\w+) = createContext/g)].map(([, name]) => ({ path, name })));
    expect(contexts).not.toHaveLength(0);
    const incomplete = contexts.filter(({ path, name }) => {
      const domain = name.replace(/Context$/, '');
      return domain === name || !['Provider', ''].every((suffix) =>
        new RegExp(`(function|const) ${suffix ? domain + suffix : `use${domain}`}\\b`).test(source(path)));
    });
    expect(incomplete).toEqual([]);
  });
});
