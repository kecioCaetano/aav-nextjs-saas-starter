import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buttonVariants } from '@/components/ui/button';

// Guards .claude/rules/web/design-quality.md where a machine can judge it.
const css = readFileSync('styles/tokens.css', 'utf8');

function readTheme(selector) {
  const [, block] = css.match(new RegExp(`^${selector} \\{([^}]*)\\}`, 'm'));
  return Object.fromEntries([...block.matchAll(/--([\w-]+): (#[\da-f]{6});/g)].map(([, name, hex]) => [name, hex]));
}

function luminance(hex) {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first, second) {
  const [dark, light] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

const TEXT = 4.5;
const CONTROL_EDGE = 3;
const pairs = [
  ...['heading', 'label', 'body-copy', 'hint', 'danger', 'success', 'warning']
    .flatMap((text) => ['background', 'card'].map((surface) => [text, surface, TEXT])),
  ...['brand', 'brand-hover', 'brand-active'].map((surface) => ['brand-foreground', surface, TEXT]),
  ...['danger', 'danger-hover', 'danger-active'].map((surface) => ['danger-foreground', surface, TEXT]),
  ['accent-foreground', 'accent', TEXT],
  ['plate-foreground', 'plate', TEXT],
  ['plate-muted', 'plate', TEXT],
  ['plate-muted', 'plate-line', TEXT],
  ...['field-border', 'ring', 'brand'].flatMap((edge) => ['background', 'card'].map((surface) => [edge, surface, CONTROL_EDGE]))
];

describe.each([['light', ':root'], ['dark', '\\.dark']])('%s theme', (_, selector) => {
  const theme = readTheme(selector);

  it.each(pairs)('%s is readable on %s', (front, back, minimum) => {
    expect(contrast(theme[front], theme[back])).toBeGreaterThanOrEqual(minimum);
  });

  it('separates cards and plates from the page', () => {
    expect(new Set([theme.background, theme.card, theme.plate]).size).toBe(3);
  });
});

describe('button variants', () => {
  it.each(['default', 'destructive', 'outline', 'ghost'])('%s has hover, active and focus states', (variant) => {
    const classes = buttonVariants({ variant });
    expect(classes).toMatch(/\bhover:bg-|\bhover:border-/);
    expect(classes).toMatch(/\bactive:bg-/);
    expect(classes).toContain('focus-ring');
  });
});
