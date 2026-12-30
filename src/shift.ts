import { ALL_YES, FRI, GOODS, week } from './engine/index.ts';
import { storeProfile } from './network.ts';
import { PRICE } from './ray/shop.ts';

export const POINTS = 5;

/** Обособленная учебная пятница, пять первых магазинов сети с обычными решениями Рэя.
 * Черновики следующей закупки не меняют ни приход, ни историю владельца. */
export function drafts() {
  return Array.from({ length: POINTS }, (_, i) => {
    const { name, seed } = storeProfile(i + 1);
    const day = week(ALL_YES, seed).days[FRI];
    const lines = day.lines
      .filter(l => l.q > 0)
      .map(l => {
        const g = GOODS[l.i];
        return { item: g.name, quantity: l.q, unit: g.unit, amount: g.cost * l.q };
      });
    return { name, lines, total: day.orderSum };
  });
}

// В каждой сегодняшней поставке одна позиция. Количества в счёте и акте в коробках.
const positions: [number, string, number, number][] = [
  [1, 'Чай', 5, 2400],
  [3, 'Молоко', 14, 960],
  [4, 'Яблоки', 8, 1800],
  [2, 'Яйца', 12, 1100],
  [5, 'Сыр', 4, 3600],
  [2, 'Сок', 18, 1400],
  [3, 'Вода', 22, 680],
  [1, 'Яйца', 10, 1100],
  [4, 'Чай', 4, 2400],
  [5, 'Печенье', 7, 1300],
  [1, 'Кофе', 6, 3900],
  [2, 'Вода', 14, 680],
  [4, 'Крупа', 5, 920],
  [3, 'Масло', 6, 1850],
  [5, 'Паста', 12, 710],
  [1, 'Макароны', 9, 720],
  [2, 'Кефир', 9, 970],
  [4, 'Сок', 48, 1400],
];
const bills = positions.map(([point, item, quantity, price], i) => ({
  id: 401 + i,
  name: storeProfile(point).name,
  item,
  quantity,
  price,
}));

// Количество, подтверждённое на приёмке, вводится отдельно от счёта.
const acts: Record<number, number> = {
  401: 5,
  402: 14,
  403: 8,
  404: 12,
  405: 4,
  406: 18,
  407: 22,
  408: 10,
  409: 4,
  410: 7,
  411: 6,
  412: 14,
  413: 5,
  414: 6,
  415: 12,
  416: 9,
  417: 9,
  418: 42,
};
export const invoiceCount = bills.length;
const disputed = bills.find(b => b.quantity !== acts[b.id])!;
export const initialCount = acts[disputed.id];
export const maxCount = disputed.quantity;
export const minCount = 0;
export type Stage = 'review' | 'corrected' | 'partial' | 'specialist' | 'resolved';
export type Case = { accepted: number; stage: Stage };
export const originalCase: Case = { accepted: initialCount, stage: 'review' };
type Action = 'approve' | 'simulatePartial' | 'escalate' | 'finish' | 'restart' | { count: number };

export function advance(c: Case, action: Action): Case {
  if (action === 'restart') return originalCase;
  if (typeof action === 'object') {
    if (c.stage !== 'review') return c;
    const accepted = action.count;
    if (!Number.isInteger(accepted) || accepted < minCount || accepted > maxCount)
      throw new RangeError('Количество вне границ сверки');
    return { accepted, stage: 'review' };
  }
  if (c.accepted === maxCount) return c;
  if (action === 'approve' && c.stage === 'review') return { ...c, stage: 'corrected' };
  if (action === 'simulatePartial' && c.stage === 'corrected') return { ...c, stage: 'partial' };
  if (action === 'escalate' && c.stage === 'partial') return { ...c, stage: 'specialist' };
  if (action === 'finish' && c.stage === 'specialist') return { ...c, stage: 'resolved' };
  return c;
}

export function audit(c: Case) {
  const { accepted, stage } = c;
  const closed = stage === 'resolved' || stage === 'corrected';
  const incomplete = stage === 'partial' || stage === 'specialist';
  const original = disputed.quantity * disputed.price;
  const due = accepted * disputed.price;
  const revised = closed
    ? accepted
    : incomplete
      ? Math.ceil((disputed.quantity + accepted) / 2)
      : disputed.quantity;
  const rows = bills.map(b => {
    const focus = b.id === disputed.id;
    const received = focus ? accepted : acts[b.id];
    const count = focus ? revised : b.quantity;
    const amount = count * b.price;
    return { ...b, received, count, amount, difference: amount - received * b.price };
  });
  const target = rows.find(r => r.id === disputed.id)!;
  const open = rows.filter(r => r.difference !== 0).length;
  return {
    rows,
    open,
    matched: rows.length - open,
    target,
    original,
    due,
    closed,
    incomplete,
    initialDelta: original - due,
    remaining: target.difference,
    change: original - target.amount,
  };
}

// Правило на смену. Первая спорная приёмка закрепляет заказ за человеком до конца дня.
// Даже исправленный позднее счёт не должен задним числом давать разрешение на закупку.
export function routeOrders(draftOrders: ReturnType<typeof drafts>, c: Case, limit: number | null) {
  const { rows } = audit(c);
  const disputes = new Set(rows.filter(r => r.quantity !== r.received).map(r => r.name));
  const orders = draftOrders.map(o => {
    const flagged = disputes.has(o.name);
    const auto = limit !== null && !flagged && o.total <= limit;
    const reason = flagged
      ? 'Сверка вручную из-за поставки'
      : limit === null
        ? 'Проверяет сотрудник'
        : auto
          ? 'Одобрил Рэй'
          : 'Выше лимита';
    return { ...o, auto, reason };
  });
  const review = orders.filter(o => !o.auto);
  const total = orders.reduce((sum, o) => sum + o.total, 0);
  const pending = review.reduce((sum, o) => sum + o.total, 0);
  return {
    orders,
    total,
    pending,
    approved: total - pending,
    reviews: review.length,
    approvedCount: orders.length - review.length,
  };
}

export type Workday = {
  days: number;
  minutesPerOrder: number;
  minutesPerBill: number;
  reviewMinutes: number;
  rate: number;
  paidHours: number;
};
export const initialWork: Workday = {
  days: 24,
  minutesPerOrder: 15,
  minutesPerBill: 5,
  reviewMinutes: 10,
  rate: 500,
  paidHours: 0,
};
export const proofreadMinutes = 3;
export function timeBudget(w: Workday, exceptions: number, reviews: number = POINTS) {
  const manual = POINTS * w.minutesPerOrder + bills.length * w.minutesPerBill;
  const assisted = reviews * proofreadMinutes + exceptions * w.reviewMinutes;
  const minutes = (manual - assisted) * w.days;
  const capacity = Math.max(0, Math.floor(minutes / 60));
  const paidHours = Math.max(0, Math.min(w.paidHours, capacity));
  const cash = paidHours * w.rate;
  const fee = POINTS * PRICE;
  return { manual, assisted, minutes, capacity, paidHours, cash, fee, net: cash - fee };
}

// Один плоский реестр для сверки и фильтров в таблице. Количества в акте относятся только к поставкам.
// Порядок товаров и номера документов те же, что в открытом журнале.
export function shiftReport(c: Case, orders: ReturnType<typeof routeOrders>['orders']) {
  const { rows } = audit(c);
  const attention: Record<Stage, string> = {
    review: 'Требует решения',
    corrected: 'Счёт исправлен',
    partial: 'Осталось расхождение',
    specialist: 'У специалиста',
    resolved: 'Исправлено после проверки',
  };
  const lines = [
    [
      'Учебная смена',
      'Магазин',
      'Счёт №',
      'Товар',
      'Единица',
      'В первом счёте',
      'Количество сейчас',
      'По акту',
      'Цена, ₽',
      'Сумма сейчас, ₽',
      'Расхождение, ₽',
      'Статус',
    ],
    ...rows.map(r => [
      'Поставка',
      r.name,
      r.id,
      r.item,
      'коробка',
      r.quantity,
      r.count,
      r.received,
      r.price,
      r.amount,
      r.difference,
      r.quantity === r.received ? 'Сверено' : attention[c.stage],
    ]),
    ...orders.flatMap(o =>
      o.lines.map(l => [
        'Заказ',
        o.name,
        '',
        l.item,
        l.unit,
        '',
        l.quantity,
        '',
        l.amount / l.quantity,
        l.amount,
        '',
        o.reason,
      ])
    ),
  ];
  // Excel с русской локалью. Текст — только из фиксированного справочника магазина.
  const cell = (v: string | number) => (typeof v === 'number' ? String(v) : '"' + v.replaceAll('"', '""') + '"');
  return '\uFEFF' + lines.map(line => line.map(cell).join(';')).join('\r\n') + '\r\n';
}
