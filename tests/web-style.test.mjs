import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Guards .claude/rules/web/coding-style.md.
const files = (dir, extension) =>
  readdirSync(dir, { recursive: true })
    .filter((name) => name.endsWith(extension))
    .map((name) => join(dir, name));

const components = ['app', 'components'].flatMap((dir) => files(dir, '.tsx'));
const offenders = (paths, pattern) =>
  paths.filter((path) => pattern.test(readFileSync(path, 'utf8')));

describe('web coding style', () => {
  it('colors come from the tokens, not from the Tailwind palette', () => {
    const palette = /-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b|(bg|text|border)-(white|black)\b/;
    expect(offenders(components, palette)).toEqual([]);
  });

  it('transitions name compositor-friendly or paint properties', () => {
    const paths = [...['app', 'components', 'src'].flatMap((dir) => files(dir, '.tsx')), ...files('hooks', '.ts'), ...files('styles', '.css')];
    expect(offenders(paths, /transition-all|transition-\[[^\]]*(width|height|top|left|margin|padding|font-size)|transition(-property)?:[^;]*\b(all|width|height|top|left|margin|padding|font-size)\b/)).toEqual([]);
  });

  it('keeps stylesheets in styles/', () => {
    expect(['app', 'components'].flatMap((dir) => files(dir, '.css'))).toEqual([]);
  });

  it('declares each token once per theme', () => {
    const css = readFileSync('styles/tokens.css', 'utf8');
    for (const [block] of css.matchAll(/^[^\n{]+\{[^}]*\}/gm)) {
      const names = block.match(/--[\w-]+(?=:)/g);
      expect(names).toEqual([...new Set(names)]);
    }
  });
});
