import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { COLORS, EVERYDAY, SEASONS } from './scene';

const css = readFileSync(join(import.meta.dir, '..', 'app', 'globals.css'), 'utf8');

/** The variables a rule of the stylesheet sets, out of the ones the pictures have too. */
function variablesOf(selector: string, names: string[]) {
  const start = css.indexOf(`\n${selector} {`);
  const rule = start === -1 ? '' : css.slice(start, css.indexOf('\n}', start));
  return Object.fromEntries([...rule.matchAll(/--([\w-]+): ([^;]+);/g)].map(([, name, value]) => [name, value]).filter(([name]) => names.includes(name)));
}

describe('the colors of shared pictures', () => {
  test('are the ones of the light theme', () => {
    const colors = { ...COLORS, ...EVERYDAY };
    expect(variablesOf(':root', Object.keys(colors))).toEqual(colors);
  });
  test('are the ones of each season', () => {
    const seasons = new Set([...css.matchAll(/^\[data-season='(\w+)'\]/gm)].map(([, season]) => season));
    const written = Object.fromEntries([...seasons].map((season) => [season, variablesOf(`[data-season='${season}']`, Object.keys(EVERYDAY))]));
    expect(written).toEqual(SEASONS);
  });
});
