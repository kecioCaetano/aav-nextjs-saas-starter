import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Guards .claude/rules/react/hooks.md.
const eslint = new ESLint();

async function violations(code, filePath, ruleId) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((message) => message.ruleId === ruleId && message.severity === 2);
}

const hook = (body, parameters = '') =>
  `import { useEffect, useState } from "react"; export function useItem(${parameters}): void { ${body} }`;

describe('rejected hooks', () => {
  it.each([
    ['react-hooks/rules-of-hooks', 'hooks/use-item.ts', hook('if (isOn) { useState(0); }', 'isOn: boolean')],
    ['react-hooks/exhaustive-deps', 'hooks/use-item.ts', hook('useEffect(() => { log(id); }, []);', 'id: string')],
    ['react-hooks/set-state-in-effect', 'hooks/use-item.ts', hook('const [, setId] = useState(""); useEffect(() => { setId(id); }, [id]);', 'id: string')],
    ['react-hooks/refs', 'components/Item.tsx', 'import { useRef } from "react"; export function Item() { const count = useRef(0); return <p>{count.current}</p>; }'],
    ['no-restricted-syntax', 'hooks/use-item.ts', hook('useEffect(() => { window.addEventListener("hashchange", read); return () => window.removeEventListener("hashchange", read); }, []);')],
    ['no-restricted-syntax', 'app/Item.tsx', 'import * as React from "react"; export function Item() { React.useEffect(() => { document.addEventListener("visibilitychange", read); }, []); return <p />; }'],
    ['no-restricted-syntax', 'components/Item.tsx', 'import { useEffect } from "react"; export function Item() { useEffect(() => { read(window.matchMedia("print")); }, []); return <p />; }'],
    ['no-restricted-syntax', 'components/Item.tsx', 'import { useState } from "react"; export function Item() { const [isOpen, setIsOpen] = useState(false); return <button onClick={() => setIsOpen(!isOpen)} />; }']
  ])('%s in %s: %s', async (ruleId, filePath, code) => {
    expect(await violations(code, filePath, ruleId)).not.toHaveLength(0);
  }, 30_000);
});

describe('allowed hooks', () => {
  it.each([
    ['no-restricted-syntax', 'hooks/use-item.ts', hook('useEffect(() => { window.addEventListener("keydown", read); return () => window.removeEventListener("keydown", read); }, []);')],
    ['no-restricted-syntax', 'components/Item.tsx', 'import { useState } from "react"; export function Item() { const [isOpen, setIsOpen] = useState(false); return <button hidden={isOpen} onClick={() => setIsOpen((value) => !value)} />; }'],
    ['no-restricted-syntax', 'hooks/use-item.ts', 'import { useSyncExternalStore } from "react"; function subscribe(onChange: () => void) { window.addEventListener("online", onChange); return () => window.removeEventListener("online", onChange); } export const useOnline = (): boolean => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);']
  ])('%s in %s: %s', async (ruleId, filePath, code) => {
    expect(await violations(code, filePath, ruleId)).toHaveLength(0);
  }, 30_000);
});

it('gives a reason wherever a hooks rule is disabled', () => {
  const unexplained = ['app', 'components', 'hooks', 'src', 'lib'].flatMap((dir) =>
    readdirSync(dir, { recursive: true })
      .filter((name) => /\.tsx?$/.test(name))
      .flatMap((name) => readFileSync(join(dir, name), 'utf8').split('\n'))
      .filter((line) => /eslint-disable.*react-hooks\//.test(line) && !/ -- \S/.test(line)));
  expect(unexplained).toEqual([]);
});
