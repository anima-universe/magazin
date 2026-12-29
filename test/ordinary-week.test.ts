// Показанная неделя не самая удачная, а обычная. Считает тысячу недель, поэтому живёт в своём файле и идёт параллельно.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALL_YES, effects, week } from '../src/engine/index.ts';

const total = (a: number[]): number => a.reduce((s, x) => s + x, 0);

test('показанная неделя обычная: каждое число рядом со средним по тысяче недель', () => {
  const facts = (seed?: number): Record<string, number> => {
    const w = week(ALL_YES, seed);
    return { 'продали': w.sales, 'заработали': w.earned, 'выбросили': w.thrownSum, 'нехватки': w.short, ...effects(ALL_YES, seed) };
  };
  const many = Array.from({ length: 1000 }, (_, s) => facts(s + 1)), shown = facts();
  for (const k of Object.keys(shown)) {
    const mean = total(many.map(r => r[k])) / many.length;
    const spread = Math.sqrt(total(many.map(r => (r[k] - mean) ** 2)) / many.length);
    console.log(`  ${k.padEnd(10)} показано ${Math.round(shown[k])}, в среднем ${Math.round(mean)} ± ${Math.round(spread)}`);
    assert(Math.abs(shown[k] - mean) <= spread, k);
  }
});
