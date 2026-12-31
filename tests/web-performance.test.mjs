import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Guards .claude/rules/web/performance.md. Page sizes and layout shift are in tests/performance.
const eslint = new ESLint();
const imports = '@typescript-eslint/no-restricted-imports';
const syntax = 'no-restricted-syntax';
const img = '@next/next/no-img-element';

async function violations(code, filePath, ruleId) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((message) => message.ruleId === ruleId && message.severity === 2);
}

const image = (props) =>
  `import Image from "next/image"; export function Photo() { return <Image src="/a.png" alt="" width={1} height={1} ${props} />; }`;
const listener = (event) => `export function watch(run: () => void): void { window.addEventListener("${event}", run); }`;
const estimator = 'import { estimatePasswordStrength } from "@/lib/auth/password-strength";';

describe('rejected patterns', () => {
  it.each([
    [imports, 'components/Item.tsx', estimator],
    [imports, 'components/preferences/LanguageSwitcher.tsx', estimator],
    [imports, 'app/Item.tsx', 'import { ZxcvbnFactory } from "@zxcvbn-ts/core";'],
    [imports, 'hooks/use-item.ts', 'import { dictionary } from "@zxcvbn-ts/language-en";'],
    [syntax, 'components/Photo.tsx', image('priority')],
    [syntax, 'app/Photo.tsx', image('priority={true}')],
    [img, 'components/Photo.tsx', 'export function Photo() { return <img src="/a.png" alt="" />; }'],
    [syntax, 'hooks/use-item.ts', listener('scroll')],
    [syntax, 'components/Item.tsx', listener('resize')]
  ])('%s in %s: %s', async (ruleId, filePath, code) => {
    expect(await violations(code, filePath, ruleId)).not.toHaveLength(0);
  }, 30_000);
});

describe('allowed patterns', () => {
  it.each([
    [imports, 'components/Item.tsx', 'import type { Score } from "@zxcvbn-ts/core"; const load = () => import("@/lib/auth/password-strength");'],
    [imports, 'lib/auth/password.ts', 'import { dictionary } from "@zxcvbn-ts/language-common";'],
    [syntax, 'components/Photo.tsx', image('preload loading="eager" fetchPriority="high"')],
    [syntax, 'hooks/use-item.ts', listener('keydown')]
  ])('%s in %s: %s', async (ruleId, filePath, code) => {
    expect(await violations(code, filePath, ruleId)).toHaveLength(0);
  }, 30_000);
});

const files = (dir, pattern) =>
  readdirSync(dir, { recursive: true }).filter((name) => pattern.test(name)).map((name) => join(dir, name));
const offenders = (paths, pattern) => paths.filter((path) => pattern.test(readFileSync(path, 'utf8')));
const MAX_ASSET_BYTES = 50 * 1024;

describe('assets and styles', () => {
  const styles = files('styles', /\.css$/);
  const sources = ['app', 'components', 'hooks', 'src'].flatMap((dir) => files(dir, /\.tsx?$/));

  it('loads at most two font families, in the root layout', () => {
    expect(offenders(sources, /from ['"]next\/font/)).toEqual(['app/layout.tsx']);
    const [, families] = readFileSync('app/layout.tsx', 'utf8').match(/import \{([^}]+)\} from ["']next\/font/);
    expect(families.split(',').length).toBeLessThanOrEqual(2);
  });

  it('leaves the font list to next/font, whose fallback has the size of the real font', () => {
    expect(offenders(styles, /font-family|@font-face/)).toEqual([]);
  });

  it('keeps no permanent will-change', () => {
    expect(offenders([...styles, ...sources], /will-change/)).toEqual([]);
  });

  it('animates no layout property in keyframes', () => {
    expect(offenders(styles, /@keyframes[^{]*\{([^{}]*\{[^}]*\})*[^{}]*\{[^}]*\b(width|height|top|left|margin|padding|font-size)\b/)).toEqual([]);
  });

  it('serves no large file from public/', () => {
    const assets = files('public', /\.\w+$/);
    expect(assets).not.toEqual([]);
    expect(assets.filter((path) => statSync(path).size > MAX_ASSET_BYTES)).toEqual([]);
  });
});
