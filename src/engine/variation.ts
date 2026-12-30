import { ALL_NO, week } from './week.ts';
import type { Choice } from './week.ts';

export const SAMPLES = 1000;
const handsOn: Choice = { ...ALL_NO, milk: true, sale: true };
export function compare(c: Choice, seed: number) {
  return week(c, seed).earned - week(ALL_NO, seed).earned;
}
export function examples(c: Choice, progress: (n: number) => void = () => {}) {
  const diffs: number[] = [],
    managed: number[] = [];
  for (let seed = 1; seed <= SAMPLES; seed++) {
    const earned = week(c, seed).earned;
    diffs.push(earned - week(ALL_NO, seed).earned);
    managed.push(earned - week(handsOn, seed).earned);
    if (seed % 100 === 0) progress(seed);
  }
  return { diffs, managed };
}
export function summary(diffs: number[], fee: number) {
  const values = diffs.map(x => x - fee).sort((a, b) => a - b);
  const pick = (p: number) => values[Math.floor((values.length - 1) * p)];
  return { low: pick(0.1), mid: pick(0.5), high: pick(0.9), covered: values.filter(x => x >= 0).length };
}
