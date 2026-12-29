// Что Рэй знает о спросе и чего знать не может.
import { GOODS, NOVELTY, YOGURT } from './goods.ts';

export const DAYS = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
export const MON = 0, TUE = 1, WED = 2, THU = 3, FRI = 4, SAT = 5, SUN = 6;

/** Одна из самых обычных недель: из тысячи посчитанных ближе всех к средней, см. test/engine.test.ts. */
export const WEEK = 269;
/** Скидка на товар, у которого выходит срок, и во сколько раз охотнее его берут. */
export const DISCOUNT = 0.3;
const DISCOUNT_LIFT = 2.4;
const WEEKDAY = [0.92, 0.93, 0.95, 0.98, 1.12, 1.22, 1.06];
const WEEKS_KNOWN = 8;

export const sum = <T>(a: T[], f: (x: T, i: number) => number): number => a.reduce((s, x, i) => s + f(x, i), 0);
const mean = (a: number[]): number => sum(a, x => x) / a.length;

export function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function poisson(m: number, rnd: () => number): number {
  const limit = Math.exp(-m);
  let k = 0;
  for (let p = rnd(); p > limit; p *= rnd()) k++;
  return k;
}

// ── Знает: продажи за восемь прошлых недель ─────────────────────────────────
const past = random(41);
const history: number[][][] = GOODS.map((g, i) => i === NOVELTY ? []
  : WEEKDAY.map(w => Array.from({ length: WEEKS_KNOWN }, () => poisson(g.base * w, past))));

/** Сколько в среднем брали в каждый день недели. У новинки истории нет. */
export const usual: number[][] = history.map(h => h.map(mean));
/** Сколько в среднем берут в день. */
export const daily: number[] = usual.map(u => u.length ? mean(u) : 0);

const shop = WEEKDAY.map((_, w) => sum(usual, u => u[w] ?? 0));
const rhythm = shop.map(x => x / mean(shop)); // какой день недели сильнее, а какой слабее

/** Сколько купят в день d: половина веса у этого же дня недели, половина у общего уровня. */
export function forecast(i: number, d: number, heat = false): number {
  if (!usual[i].length) return 0;
  const f = 0.5 * usual[i][d % 7] + 0.5 * daily[i] * rhythm[d % 7];
  return heat && (d === SAT || d === SUN) ? f * GOODS[i].heat : f;
}

// ── Не знает: настоящий спрос недели ────────────────────────────────────────
interface Reality { demand: number[][]; eager: number[] }
const weeks = new Map<number, Reality>();

export function reality(seed: number): Reality {
  let r = weeks.get(seed);
  if (!r) {
    const rnd = random(seed * 7919);
    const demand = WEEKDAY.map((w, d) => GOODS.map(g => poisson(g.base * w * (d >= SAT ? g.heat : 1), rnd)));
    // Со скидкой берут те же люди и ещё новые.
    const eager = WEEKDAY.map((w, d) => demand[d][YOGURT] + poisson(GOODS[YOGURT].base * w * (DISCOUNT_LIFT - 1), rnd));
    r = { demand, eager };
    weeks.set(seed, r);
  }
  return r;
}
