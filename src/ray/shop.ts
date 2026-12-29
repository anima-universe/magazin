import { ALL_NO, ANSWERS, DISCOUNT, FRI, GOODS, MILK, NOVELTY, SUN, TUE, YOGURT, week } from '../engine/index.ts';
import type { Choice } from '../engine/index.ts';

export const PRICE = 5000,
  COST = 2000,
  FEE = (PRICE * 12) / 52;
export type Item = { i: number; q: number };
export type Frame = {
  buyer: boolean;
  d: number;
  evening: boolean;
  focus: number | null;
  c: Choice;
  cart: Item[];
  end: boolean;
  draft: boolean;
  shops: number;
};
export type Turn = { me: boolean; text: string };
export type Ask = { frame: Frame; turns: Turn[]; question: string; quote: string };
export type Reply = {
  text: string;
  items?: Item[];
  product?: number;
  detail?: { title: string; rows: [string, string][] };
  source?: 'local' | 'model' | 'offline';
};

export const amount = (n: number) =>
  n.toLocaleString('ru-RU', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
export const money = (n: number) => amount(n) + ' ₽';
export const unit = (i: number) => (GOODS[i].unit === 'кг' ? 0.5 : 1);
export const retail = (f: Frame, i: number) =>
  GOODS[i].price * (i === YOGURT && f.c.sale && f.d >= FRI ? 1 - DISCOUNT : 1);
export const sumCart = (f: Frame, items = f.cart) => items.reduce((s, l) => s + l.q * retail(f, l.i), 0);
export const join = (a: Item[], b: Item[]) => {
  const sums = new Map<number, number>();
  for (const { i, q } of [...a, ...b]) sums.set(i, (sums.get(i) ?? 0) + q);
  return Array.from(sums, ([i, q]) => ({ i, q })).filter(x => x.q > 0);
};
export const shelves = (f: Frame) => {
  const day = week(f.c).days[f.d];
  return f.evening ? day.evening : day.morning;
};
export const fits = (stock: number[], lines: Item[]) =>
  join([], lines).every(
    ({ i, q }) => Number.isInteger(i) && i >= 0 && i < GOODS.length && q <= stock[i] && q % unit(i) === 0
  );

// Сравниваем с той же неделей без решений. Так правка строки не учитывается повторно
// внутри эффекта проверки полки. Отказ показывает отдельный возможный выигрыш.
export const base = week(ALL_NO);
export function earnings(c: Choice) {
  const simulated = week(c);
  let prev = base;
  const inputs = { ...ALL_NO };
  const rows = ANSWERS.map(k => {
    inputs[k] = c[k];
    const next = week(inputs);
    const diff = c[k] ? next.earned - prev.earned : week({ ...c, [k]: true }).earned - simulated.earned;
    prev = next;
    return { k, diff, chosen: c[k] };
  });
  const edits = simulated.earned - prev.earned;
  const total = simulated.earned - base.earned;
  return { rows, edits, total, net: total - FEE };
}

export function milkCheck(c: Choice) {
  const without = week({ ...c, milk: false }).days[TUE].lines[MILK].advice;
  const checked = week({ ...c, milk: true }).days[TUE].lines[MILK].advice;
  return { without, checked, cost: (checked - without) * GOODS[MILK].cost };
}

export const goodId = (i: unknown): i is number =>
  typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < GOODS.length;
const valid = (s: unknown, n: number): s is string => typeof s === 'string' && s.length <= n;
export const MAX_INPUT = 440;
export function decode(a: Ask): Ask | null {
  if (
    !a ||
    !valid(a.question, MAX_INPUT) ||
    !a.question.trim() ||
    !valid(a.quote, 240) ||
    !Array.isArray(a.turns) ||
    a.turns.length > 10 ||
    !a.frame
  )
    return null;
  if (!a.turns.every(t => t && typeof t.me === 'boolean' && valid(t.text, 480))) return null;
  const { c, d, evening, focus, end, buyer, cart, draft, shops } = a.frame;
  if (
    !c?.edits ||
    typeof c.edits !== 'object' ||
    !Number.isInteger(d) ||
    d < 0 ||
    d > SUN ||
    (focus !== null && !goodId(focus)) ||
    !Number.isInteger(shops) ||
    shops < 1000 ||
    shops > 100000 ||
    (end && (d !== SUN || !evening)) ||
    ![buyer, evening, draft, end, ...ANSWERS.map(k => c[k])].every(k => typeof k === 'boolean')
  )
    return null;
  const edits: Choice['edits'] = {};
  for (const [k, rows] of Object.entries(c.edits)) {
    if (!/^[0-4]$/.test(k) || !rows || typeof rows !== 'object') return null;
    edits[+k] = {};
    for (const [idx, q] of Object.entries(rows)) {
      if (
        !goodId(+idx) ||
        idx !== String(+idx) ||
        +idx === NOVELTY ||
        !Number.isInteger(q) ||
        q < 0 ||
        q > 2000 ||
        q % GOODS[+idx].pack
      )
        return null;
      edits[+k][+idx] = q;
    }
  }
  if (
    !Array.isArray(cart) ||
    cart.length > GOODS.length ||
    !cart.every(l => l && goodId(l.i) && typeof l.q === 'number' && l.q > 0 && l.q % unit(l.i) === 0)
  )
    return null;
  const { milk, sale, fresh, heat } = c;
  const frame = {
    buyer,
    d,
    evening,
    focus,
    end,
    draft,
    shops,
    c: { milk, sale, fresh, heat, edits },
    cart: join([], cart),
  };
  if (!fits(shelves(frame), frame.cart)) return null;
  return {
    frame,
    question: a.question.trim(),
    quote: a.quote,
    turns: a.turns.map(({ me, text }) => ({ me, text })),
  };
}
