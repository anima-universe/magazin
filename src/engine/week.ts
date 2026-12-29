// Неделя магазина: привоз, заказ, продажи, списания. Одни и те же решения всегда дают один и тот же итог.
import { GOODS, MILK, NOVELTY, YOGURT } from './goods.ts';
import { DAYS, DISCOUNT, FRI, MON, SAT, SUN, THU, TUE, WED, WEEK, forecast, random, reality, sum } from './demand.ts';

/** До этой суммы владелец разрешил отправлять заказы без вопросов. */
export const LIMIT = 100000;
/** Столько молока числится в программе, а на полке его нет. */
const PHANTOM = 36;
/** Запас: столько корней из ожидаемого спроса. С двумя товара хватает примерно в 98 днях из 100. */
const SAFETY = 2;

export interface Choice {
  /** Правки заказов: день → товар → количество. */
  edits: Record<number, Record<number, number>>;
  /** Вторник: проверить полку с молоком. */
  milk: boolean;
  /** Среда: взять новинку. */
  fresh: boolean;
  /** Четверг: запас на жару. */
  heat: boolean;
  /** Пятница: скидка на йогурт. */
  sale: boolean;
}
export const ALL_YES: Choice = { edits: {}, milk: true, fresh: true, heat: true, sale: true };
export const ALL_NO: Choice = { edits: {}, milk: false, fresh: false, heat: false, sale: false };

/** Строка заказа и расчёт, из которого она получилась. */
export interface Line {
  i: number;
  /** Сколько купят до следующего привоза. */
  need: number;
  /** Запас на случай, если придёт больше людей. */
  spare: number;
  /** Сколько останется к утру по программе. */
  left: number;
  /** Сколько предлагает Рэй. */
  advice: number;
  /** Сколько закажут на самом деле: с правкой владельца. */
  q: number;
}

export interface Day {
  /** На полке утром, после привоза. */
  morning: number[];
  /** На полке вечером. */
  evening: number[];
  /** Что думает программа утром. */
  book: number[];
  lines: Line[];
  orderSum: number;
  sold: number[];
  /** Чего не хватило: товар и сколько ещё купили бы. */
  short: { i: number; q: number }[];
  sales: number;
  earned: number;
  thrown: number;
  thrownSum: number;
}

export interface Week { days: Day[]; sales: number; earned: number; thrown: number; thrownSum: number; short: number }

interface Lot { q: number; exp: number }
const count = (lots: Lot[]): number => sum(lots, l => l.q);

const start = random(12);
const OPENING: Lot[][] = GOODS.map((g, i) => {
  if (i === NOVELTY) return [];
  if (i === MILK) return [{ q: 36, exp: 5 }];
  if (i === YOGURT) return [{ q: 55, exp: SUN }]; // взяли лишнего по акции
  const days = g.life <= 5 ? 1.1 + start() * 0.3 : 1.2 + start() * 1.5;
  return [{ q: Math.round(g.base * days), exp: Math.max(1, Math.min(g.life, 60) - 1 - Math.floor(start() * 2)) }];
});
export const opening: number[] = OPENING.map(count);

const NEXT_MON = 7;
/** На какие дни заказ. Возят по будням: в пятницу привозят сразу на выходные, а заказ пятницы приедет в понедельник. */
export const covers = (d: number): number[] => d === THU ? [FRI, SAT, SUN] : d === FRI ? [NEXT_MON] : [d + 1];
/** Дни до привоза: столько ещё торгуют тем, что есть. */
const before = (d: number): number[] => d === FRI ? [FRI, SAT, SUN] : [d];

/** Заказ в день d: спрос до следующего привоза и запас, минус остаток, целыми упаковками. */
function plan(d: number, book: number[], lots: Lot[][], heat: boolean, verifiedMilk: number | null): Line[] {
  const [arrival] = covers(d);
  return GOODS.map((g, i) => {
    if (i === NOVELTY) return { i, need: 0, spare: 0, left: 0, advice: 0, q: 0 };
    const need = sum(covers(d), t => forecast(i, t, heat));
    const sold = sum(before(d), t => forecast(i, t, heat));
    const old = count(lots[i].filter(l => l.exp < arrival)); // до привоза не доживёт
    const left = i === MILK && verifiedMilk !== null ? verifiedMilk : Math.max(0, Math.max(0, book[i] - sold) - Math.max(0, old - sold));
    let target = need + SAFETY * Math.sqrt(need);
    if (g.life < 7) { // короткий срок: не больше, чем успеют купить
      let untilOld = 0;
      for (let t = arrival; t < arrival + g.life; t++) untilOld += forecast(i, t, heat);
      target = Math.min(target, untilOld);
    }
    const advice = target > left ? Math.ceil((target - left) / g.pack - 1e-9) * g.pack : 0;
    return { i, need, spare: target - need, left, advice, q: advice };
  });
}

/** Прожить неделю с этими решениями. */
export function week(choice: Partial<Choice> = {}, seed = WEEK): Week {
  const c: Choice = { ...ALL_YES, ...choice };
  const { demand, eager } = reality(seed);
  const lots: Lot[][] = OPENING.map(l => l.map(x => ({ ...x })));
  const book = lots.map(count);
  book[MILK] += PHANTOM;
  let coming: Line[] = [], arrival = MON;

  const days = DAYS.map((_, d): Day => {
    const day: Day = {
      morning: [], evening: [], book: [], lines: [], orderSum: 0, sold: [], short: [], sales: 0, earned: 0, thrown: 0, thrownSum: 0,
    };
    const throwAway = (isOld: (l: Lot) => boolean): void => lots.forEach((l, i) => {
      const q = count(l.filter(isOld));
      if (!q) return;
      lots[i] = l.filter(x => !isOld(x));
      book[i] = Math.max(0, book[i] - q);
      day.thrown += q;
      day.thrownSum += q * GOODS[i].cost;
      day.earned -= q * GOODS[i].cost;
    });

    if (d === arrival) for (const { i, q } of coming) if (q) { lots[i].push({ q, exp: d + GOODS[i].life - 1 }); book[i] += q; }
    throwAway(l => l.exp < d);
    day.morning = lots.map(count);
    day.book = book.slice();

    if (d <= FRI) {
      const checked = d === TUE && c.milk;
      // Во вторник полку считаем перед закрытием, с учётом ручной правки заказа понедельника.
      const verified = checked ? Math.max(0, day.morning[MILK] - demand[d][MILK]) : null;
      day.lines = plan(d, book, lots, c.heat && d >= THU, verified);
      if (checked) book[MILK] = day.morning[MILK];
      if (d === WED && c.fresh) day.lines[NOVELTY].advice = day.lines[NOVELTY].q = GOODS[NOVELTY].pack;
      for (const l of day.lines) l.q = c.edits[d]?.[l.i] ?? l.q;
      day.orderSum = sum(day.lines, l => l.q * GOODS[l.i].cost);
      coming = day.lines;
      [arrival] = covers(d);
    }

    GOODS.forEach((g, i) => {
      if (i === NOVELTY && !lots[i].length) return;
      const cheap = i === YOGURT && c.sale && d >= FRI;
      const want = cheap ? eager[d] : demand[d][i];
      const price = cheap ? g.price * (1 - DISCOUNT) : g.price;
      const sold = Math.min(want, count(lots[i]));
      let rest = sold;
      for (const l of lots[i].sort((a, b) => a.exp - b.exp)) { const q = Math.min(l.q, rest); l.q -= q; rest -= q; }
      lots[i] = lots[i].filter(l => l.q > 0);
      book[i] = Math.max(0, book[i] - sold);
      day.sold[i] = sold;
      day.sales += sold * price;
      day.earned += sold * (price - g.cost);
      if (want > sold) day.short.push({ i, q: want - sold });
    });
    if (d === SUN) throwAway(l => l.exp <= SUN); // завтра этого уже не продать
    day.evening = lots.map(count);
    return day;
  });

  return {
    days, sales: sum(days, x => x.sales), earned: sum(days, x => x.earned), thrown: sum(days, x => x.thrown),
    thrownSum: sum(days, x => x.thrownSum), short: sum(days, x => x.short.length),
  };
}

export const ANSWERS = ['milk', 'fresh', 'heat', 'sale'] as const;
export type Answer = typeof ANSWERS[number];

/** Что даёт каждый ответ: та же неделя с ним и без него, разница в заработке. */
export function effects(choice: Partial<Choice> = {}, seed = WEEK): Record<Answer, number> {
  const c: Choice = { ...ALL_YES, ...choice };
  const now = week(c, seed).earned;
  const gain = (k: Answer): number => (now - week({ ...c, [k]: !c[k] }, seed).earned) * (c[k] ? 1 : -1);
  return { milk: gain('milk'), fresh: gain('fresh'), heat: gain('heat'), sale: gain('sale') };
}

/** Что дали правки владельца в заказах. */
export const editsGain = (c: Choice): number => week(c).earned - week({ ...c, edits: {} }).earned;

/** Что будет за неделю, если в день d заказать товара i столько-то, а не сколько советует Рэй. */
export function whatIf(c: Choice, d: number, i: number, q: number): number {
  const with_ = (n: number): Choice => ({ ...c, edits: { ...c.edits, [d]: { ...c.edits[d], [i]: n } } });
  const advice = week(c).days[d].lines[i].advice;
  return week(with_(q)).earned - week(with_(advice)).earned;
}

export { MON, TUE, WED, THU, FRI, SAT, SUN };
