import { ALL_NO, ALL_YES, NOVELTY, SUN, WEEK, THU, week } from './engine/index.ts';
import type { Choice } from './engine/index.ts';
import { FEE } from './ray/shop.ts';
import { boxOutcome, trial } from './business.ts';

export const SCALES = [1, 10, 100] as const;
export type Scale = (typeof SCALES)[number];

const STREETS = [
  'Садовая',
  'Солнечная',
  'Парковая',
  'Лесная',
  'Речная',
  'Центральная',
  'Вишнёвая',
  'Школьная',
  'Полевая',
  'Набережная',
];

export function storeProfile(id: number) {
  const street = STREETS[(id - 1) % STREETS.length];
  const name = id <= STREETS.length ? street : street + ', ' + (Math.floor((id - 1) / STREETS.length) + 1);
  return { name, seed: id === 1 ? WEEK : id };
}

/** Одна и та же модель магазина. У каждой точки свой поток покупателей.
 * В обеих неделях каждой пары спрос совпадает. Расходы округляем только при показе. */
function simulate(id: number, strategy: Choice) {
  const { seed, name } = storeProfile(id);
  const actual = week(strategy, seed),
    reference = week(ALL_NO, seed);
  const receipts = actual.days.slice(THU).map(day => day.sold[NOVELTY] ?? 0);
  const supplied = actual.days[THU].morning[NOVELTY];
  const left = actual.days[SUN].evening[NOVELTY];
  const sold = receipts.reduce((n, count) => n + count, 0);
  const gain = actual.earned - reference.earned;
  let cumulative = 0;
  const daily = actual.days.map((d, i) => {
    cumulative += d.earned - reference.days[i].earned;
    return cumulative - (FEE * (i + 1)) / actual.days.length;
  });
  return {
    id,
    name,
    receipts,
    supplied,
    left,
    sold,
    sales: actual.sales,
    earned: actual.earned,
    writeOff: actual.thrownSum,
    base: reference.earned,
    saved: reference.thrownSum - actual.thrownSum,
    marginChange: actual.earned + actual.thrownSum - (reference.earned + reference.thrownSum),
    gain,
    net: gain - FEE,
    daily,
  };
}
export type Store = ReturnType<typeof simulate>;

// Кэш ограничен стандартными сценариями. Ручные изменения касаются только «Садовой».
const standard = new Map<number, Store>();
export function stores(size: Scale, sadovaya: Choice = ALL_YES): Store[] {
  return Array.from({ length: size }, (_, i) => {
    const id = i + 1;
    if (id === 1 && sadovaya !== ALL_YES) return simulate(id, sadovaya);
    let shop = standard.get(id);
    if (!shop) {
      shop = simulate(id, ALL_YES);
      standard.set(id, shop);
    }
    return shop;
  }).sort((a, b) => a.net - b.net || a.id - b.id);
}

export function overview(shops: Store[]) {
  const sum = (get: (s: Store) => number) => shops.reduce((v, s) => v + get(s), 0);
  const gain = sum(s => s.gain),
    fee = shops.length * FEE;
  return {
    sales: sum(s => s.sales),
    earned: sum(s => s.earned),
    writeOff: sum(s => s.writeOff),
    base: sum(s => s.base),
    gain,
    fee,
    net: gain - fee,
    covered: shops[0].daily.map((_, i) => shops.filter(s => s.daily[i] >= 0).length),
    daily: shops[0].daily.map((_, i) => sum(s => s.daily[i])),
  };
}

export type Edit = { demand?: number; buy?: boolean };
export type Plan = Partial<Record<number, Edit>>;
const DAYS_AHEAD = 7;
export const MAX_DEMAND = trial.pack * 3;

/** Один дозакуп на 7 дней. На этом горизонте срок годности первой партии ещё не выйдет.
 * Вычисляем только дополнительные продажи, сначала расходуем остаток с полки.
 * Правило возврата стоимости всей коробки строже, чем положительная маржа проданного. */
export function review(shop: Store, edit: Edit = {}) {
  const days = shop.receipts.length;
  const available = shop.supplied > 0;
  const estimate = Math.round((shop.sold / days) * DAYS_AHEAD);
  const demand = available ? (edit.demand ?? estimate) : 0;
  if (!Number.isInteger(demand) || demand < 0 || demand > MAX_DEMAND)
    throw new RangeError('Прогноз за пределами модели');
  const extra = Math.min(trial.pack, Math.max(0, demand - shop.left));
  const result = boxOutcome(extra);
  const recommend = available && result.net >= 0;
  const buy = available ? edit.buy : undefined;
  return {
    shop,
    available,
    estimate,
    demand,
    extra,
    remaining: trial.pack - extra,
    revenue: result.revenue,
    purchase: result.purchase,
    breakEven: result.breakEven,
    difference: result.net,
    margin: result.margin,
    recommend,
    buy,
  };
}
export type Review = ReturnType<typeof review>;

export function planTotals(rows: Review[]) {
  const relevant = rows.filter(s => s.available);
  const recommended = relevant.filter(s => s.recommend);
  const chosen = relevant.filter(s => s.buy === true);
  const purchase = chosen.reduce((n, s) => n + s.purchase, 0);
  const revenue = chosen.reduce((n, s) => n + s.revenue, 0);
  return {
    recommended: recommended.length,
    suggestedCost: recommended.reduce((n, s) => n + s.purchase, 0),
    boxes: chosen.length,
    purchase,
    revenue,
    difference: revenue - purchase,
    pending: relevant.filter(s => s.buy === undefined).length,
    still: chosen.reduce((n, s) => n + s.remaining, 0),
  };
}

/** Сохраняем решения человека, включая явный отказ. Работаем в пределах видимой сети. */
export function fillRemaining(plan: Plan, rows: Review[]): Plan {
  const next = { ...plan };
  for (const row of rows)
    if (row.available && row.buy === undefined) {
      const id = row.shop.id;
      next[id] = { ...plan[id], buy: row.recommend };
    }
  return next;
}
