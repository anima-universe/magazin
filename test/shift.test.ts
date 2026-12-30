import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_YES } from '../src/engine/index.ts';
import { examples, summary } from '../src/engine/variation.ts';
import {
  initialLoad,
  serviceBudget,
  subscriptions,
  perWeek,
  requiredPayments,
  market,
  initialMarket,
} from '../src/business.ts';
import {
  advance,
  audit,
  drafts,
  initialWork,
  maxCount,
  originalCase,
  routeOrders,
  shiftReport,
  timeBudget,
} from '../src/shift.ts';

test('Пять заказов получены расчётом, суммы каждой точки сходятся до рубля', () => {
  const orders = drafts();
  assert.equal(orders.length, 5);
  assert.equal(orders.flatMap(o => o.lines).length, 122);
  for (const o of orders) {
    assert.ok(o.lines.every(l => l.quantity > 0 && Number.isInteger(l.quantity)));
    assert.equal(
      o.total,
      o.lines.reduce((a, l) => a + l.amount, 0)
    );
  }
  assert.equal(routeOrders(orders, originalCase, null).pending, 119598);
});

test('Одобрение по лимиту включается явно, спорная точка остаётся под контролем человека всю смену', () => {
  const orders = drafts();
  const manual = routeOrders(orders, originalCase, null);
  assert.equal(manual.approved, 0);
  assert.equal(manual.reviews, 5);
  assert.equal(routeOrders(orders, originalCase, 20000).approved, 0);
  assert.equal(routeOrders(orders, originalCase, 22704).approved, 22704);
  const mid = routeOrders(orders, originalCase, 25000);
  assert.equal(mid.approved, 47010);
  assert.equal(mid.reviews, 3);
  assert.equal(mid.approved + mid.pending, mid.total);
  const full = routeOrders(orders, advance(originalCase, 'approve'), 27000);
  assert.equal(full.pending, 20758);
  assert.equal(full.approved, 98840);
  assert.equal(full.reviews, 1);
  assert.equal(full.orders.find(o => o.name === 'Лесная')?.auto, false);
  assert.equal(routeOrders(orders, advance(originalCase, { count: maxCount }), 27000).reviews, 0);
});

test('Нельзя одобрить письмо без расхождения или менять акт после отправки', () => {
  const match = advance(originalCase, { count: maxCount });
  assert.equal(audit(match).open, 0);
  assert.equal(advance(match, 'approve'), match);
  const corrected = advance(originalCase, 'approve');
  assert.equal(advance(corrected, { count: 0 }), corrected);
  assert.equal(advance(corrected, 'approve'), corrected);
  for (const count of [-1, 0.5, maxCount + 1, NaN])
    assert.throws(() => advance(originalCase, { count }), RangeError);
});

test('Повторная сверка по 18 актам оставляет частичную поправку открытой до разрешения', () => {
  const start = audit(originalCase);
  assert.deepEqual(
    [start.matched, start.rows.length, start.target.id, start.original, start.due, start.remaining],
    [17, 18, 418, 67200, 58800, 8400]
  );
  const corrected = advance(originalCase, 'approve');
  assert.equal(audit(corrected).change, 8400);
  assert.equal(audit(corrected).matched, 18);
  const partial = advance(corrected, 'simulatePartial');
  const held = audit(partial);
  assert.deepEqual(
    [held.open, held.target.count, held.remaining, held.change, held.closed],
    [1, 45, 4200, 4200, false]
  );
  assert.equal(advance(partial, 'finish'), partial);
  const escalated = advance(partial, 'escalate');
  assert.equal(audit(escalated).remaining, 4200);
  const final = advance(escalated, 'finish');
  assert.equal(audit(final).open, 0);
  assert.equal(audit(final).target.amount, 58800);
  assert.equal(advance(final, 'restart'), originalCase);
  for (let count = 0; count < maxCount; count++) {
    const c = advance(advance(advance(originalCase, { count }), 'approve'), 'simulatePartial');
    const { change, remaining, initialDelta } = audit(c);
    assert.ok(remaining > 0 && change >= 0);
    assert.equal(change + remaining, initialDelta);
  }
});

test('Выгрузка повторяет открытый акт и статусы заказов без двойного подсчёта', () => {
  const c = advance(advance(originalCase, 'approve'), 'simulatePartial');
  const report = shiftReport(c, routeOrders(drafts(), c, 27000).orders);
  assert.equal(report.charCodeAt(0), 0xfeff);
  const rows = report
    .trim()
    .split('\r\n')
    .map(l => l.split(';'));
  assert.equal(rows.length, 141);
  assert.ok(rows.every(r => r.length === 12));
  assert.equal(rows.filter(r => r[0] === '"Поставка"').length, 18);
  assert.equal(
    rows.filter(r => r[0] === '"Заказ"').reduce((a, r) => a + Number(r[9]), 0),
    119598
  );
  assert.equal(
    rows.filter(r => r[11] === '"Одобрил Рэй"').reduce((a, r) => a + Number(r[9]), 0),
    98840
  );
  assert.deepEqual(rows.find(r => r[2] === '418')?.slice(5, 11), ['48', '45', '42', '1400', '63000', '4200']);
  assert.equal(
    rows.filter(r => r[0] === '"Поставка"').reduce((a, r) => a + Number(r[10]), 0),
    4200
  );
});

test('Не выдаём свободное время за экономию и не разрешаем убрать больше оплачиваемых часов, чем освободилось', () => {
  const base = timeBudget(initialWork, 1);
  assert.deepEqual(base, {
    manual: 165,
    assisted: 25,
    minutes: 3360,
    capacity: 56,
    paidHours: 0,
    cash: 0,
    fee: 25000,
    net: -25000,
  });
  assert.equal(timeBudget({ ...initialWork, paidHours: 50 }, 1).net, 0);
  assert.equal(timeBudget({ ...initialWork, paidHours: 60 }, 1).net, 3000);
  assert.equal(timeBudget(initialWork, 1, 1).minutes, 3648);
  assert.equal(timeBudget({ ...initialWork, days: 10, paidHours: 56 }, 1).paidHours, 23);
  const slow = timeBudget({ ...initialWork, minutesPerOrder: 0, minutesPerBill: 0, paidHours: 56 }, 1);
  assert.ok(slow.minutes < 0);
  assert.equal(slow.cash, 0);
});

test('Бюджет на модели ограничен другими расходами. В точке безубыточности на развитие ничего не остаётся', () => {
  assert.deepEqual(serviceBudget(initialLoad, 5000), {
    inference: 600,
    support: 500,
    cost: 2000,
    unit: 3000,
    maxJobs: 120,
    plannedJobs: 20,
  });
  assert.equal(serviceBudget({ ...initialLoad, jobs: 120 }, 5000).unit, 0);
  assert.equal(serviceBudget({ ...initialLoad, jobs: 121 }, 5000).unit, -30);
  assert.equal(serviceBudget({ ...initialLoad, kopecks: 500 }, 5000).plannedJobs, 4);
  assert.equal(serviceBudget({ ...initialLoad, hosting: 5000 }, 5000).maxJobs, null);
  assert.equal(serviceBudget({ ...initialLoad, hosting: 1100 }, 5000).plannedJobs, 0);
  assert.equal(serviceBudget({ ...initialLoad, supportMinutes: 120 }, 5000).plannedJobs, null);
  assert.equal(serviceBudget(initialLoad, 10000).unit, 8000);
});

test('Равная выручка при разном числе платящих не означает равный остаток', () => {
  const n = requiredPayments(1000, 10000);
  assert.equal(n, 500);
  assert.equal(requiredPayments(1000, 10000, 2000), 375);
  assert.equal(requiredPayments(1001, 10000, 2000), 376);
  assert.equal(requiredPayments(1000, 2000, 2000), null);
  assert.equal(requiredPayments(1000, 10000, 5000), null);
  assert.equal(requiredPayments(1001, 10000), 501);
  assert.equal(requiredPayments(1000, 0), null);
  const old = subscriptions(1000);
  const next = subscriptions(n, 2000, 10000);
  assert.equal(old.revenue, next.revenue);
  assert.equal(old.contribution, 36000000);
  assert.equal(next.contribution, 48000000);
  assert.equal(market(initialMarket, 10000).paying, 1000);
  assert.equal(market({ ...initialMarket, renewals: 4 }).pilot, 'stop');
  assert.equal(market({ ...initialMarket, cost: 2001 }).pilot, 'revise');
});

test('В одних и тех же 1 000 неделях видна чувствительность к тарифу и опыту владельца', () => {
  const { diffs, managed } = examples(ALL_YES);
  const old = summary(diffs, perWeek(5000));
  const next = summary(diffs, perWeek(10000));
  assert.equal(summary(diffs, 0).mid, 1660);
  assert.deepEqual([old.covered, Math.round(old.mid), next.covered, Math.round(next.mid)], [860, 506, 85, -648]);
  assert.equal(summary(managed, perWeek(5000)).covered, 251);
});
