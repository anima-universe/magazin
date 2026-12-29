import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_NO, ALL_YES, week } from '../src/engine/index.ts';
import { earnings, FEE } from '../src/ray/shop.ts';
import { initialMarket, market, trial, TARGET } from '../src/business.ts';
import type { Plan } from '../src/network.ts';
import { stores, review, overview, planTotals, fillRemaining, MAX_DEMAND, SCALES } from '../src/network.ts';

test('В «Садовой» совпадают с пройденной неделей и обычная стратегия, и ручные правки', () => {
  for (const c of [ALL_YES, ALL_NO, { ...ALL_YES, edits: { 0: { 19: 0 } } }]) {
    const s = stores(1, c)[0];
    assert.equal(s.net, earnings(c).net);
    assert.equal(s.sales, week(c).sales);
    assert.equal(s.daily.length, 7);
    assert.equal(Math.round(s.daily[6]), Math.round(s.net));
    assert.deepEqual(
      stores(10, c).find(x => x.id === 1),
      s
    );
  }
  assert.equal(overview(stores(1, ALL_YES)).covered[6], 1);
  assert.equal(overview(stores(1, ALL_NO)).covered[6], 0);
  assert.equal(stores(1)[0].sold, 7);
});

test('Суммы сети складываются из парных сравнений. Сначала рисковые точки, округление в конце', () => {
  for (const scope of SCALES) {
    const list = stores(scope);
    assert.equal(new Set(list.map(s => s.id)).size, scope);
    assert.equal(new Set(list.map(s => s.name)).size, scope);
    const all = overview(list);
    assert.equal(all.fee, FEE * scope);
    assert.equal(all.covered[0], 0);
    assert.equal(all.covered[6], list.filter(s => s.net >= 0).length);
    assert.equal(all.earned - all.base, all.gain);
    assert.ok(Math.abs(all.daily[6] - all.net) < 1e-6);
    assert.equal(Math.round(all.net), Math.round(list.reduce((t, s) => t + s.net, 0)));
    for (let i = 0; i < scope; i++) {
      const s = list[i];
      if (i) assert.ok(list[i - 1].net <= s.net);
      assert.equal(s.left + s.sold, s.supplied);
      assert.equal(s.supplied, trial.pack);
      assert.equal(s.gain, s.earned - s.base);
      assert.equal(s.net, s.gain - FEE);
      assert.equal(s.saved + s.marginChange, s.gain);
    }
  }
  const main = overview(stores(10));
  assert.equal(Math.round(main.net), 5602);
  assert.equal(main.covered[6], 9);
  assert.equal(stores(10)[0].id, 10);
  assert.equal(Math.round(stores(10)[0].net), -377);
  const larger = overview(stores(100));
  assert.equal(larger.covered[6], 89);
  assert.equal(Math.round(larger.net), 50717);
});

test('Сначала продаём остаток. Нельзя продать из новой коробки больше, чем купили, или считать старый запас дважды', () => {
  const [s] = stores(1);
  for (let left = 0; left <= trial.pack; left++) {
    for (let demand = 0; demand <= MAX_DEMAND; demand++) {
      const r = review({ ...s, left, sold: trial.pack - left }, { demand });
      assert.equal(r.extra, Math.min(demand, left + trial.pack) - Math.min(demand, left));
      assert.equal(r.extra + r.remaining, trial.pack);
      assert.equal(r.difference, r.extra * trial.price - trial.pack * trial.cost);
      assert.equal(r.margin - r.remaining * trial.cost, r.difference);
      assert.equal(r.recommend, demand >= left + 6);
    }
  }
  assert.equal(review(s, { demand: 6 }).difference, -79);
  assert.equal(review(s, { demand: 7 }).difference, 110);
  assert.equal(review(s, { demand: 0 }).difference, -1024);
  assert.equal(review(s, { demand: 24 }).difference, 488);
  for (const demand of [-1, 0.5, Infinity, NaN, MAX_DEMAND + 1])
    assert.throws(() => review(s, { demand }), RangeError);
});

test('Без пробы нет автоматического повтора, даже если раньше пользователь заказывал', () => {
  const row = review(stores(1, ALL_NO)[0], { demand: 22, buy: true });
  assert.equal(row.available, false);
  assert.equal(row.recommend, false);
  assert.equal(row.buy, undefined);
  assert.deepEqual(fillRemaining({}, [row]), {});
  assert.equal(planTotals([row]).purchase, 0);
  assert.equal(planTotals([row]).pending, 0);
});

test('Групповой выбор сохраняет отказ человека, его прогноз и решения за рамками выбранной сети', () => {
  const source = stores(10);
  const rows = source.map(s => review(s));
  const result = planTotals(rows);
  assert.equal(result.recommended, 9);
  assert.equal(result.suggestedCost, 9216);
  assert.equal(result.purchase, 0);
  assert.equal(result.pending, 10);
  const initial: Plan = { 1: { buy: false }, 10: { demand: 13 }, 34: { buy: true } };
  const next = fillRemaining(
    initial,
    source.map(s => review(s, initial[s.id]))
  );
  assert.deepEqual(next[1], { buy: false });
  assert.deepEqual(next[10], { buy: true, demand: 13 });
  assert.deepEqual(next[34], { buy: true });
  assert.equal(Object.keys(initial).length, 3);
  const accepted = source.map(s => review(s, next[s.id]));
  const total = planTotals(accepted);
  assert.equal(total.boxes, 9);
  assert.equal(total.pending, 0);
  assert.equal(total.difference, total.revenue - total.purchase);
  assert.deepEqual(fillRemaining(next, accepted), next);
});

test('Поставки и продажи подписок считаем отдельно. Продление оплачивается за свой счёт', () => {
  const base = market(initialMarket);
  assert.equal(base.revenue, 60_000_000);
  assert.equal(base.contribution, 36_000_000);
  assert.equal(base.pilot, 'verify');
  assert.equal(base.orders, 0);
  assert.equal(market({ ...initialMarket, reach: TARGET, share: 100 }).revenue, 3_000_000_000);
  const orders = market({ ...initialMarket, extraOrders: 10000 });
  assert.equal(orders.orders, 120_000_000);
  assert.equal(orders.revenue, base.revenue);
  assert.equal(orders.contribution, base.contribution);
  assert.equal(market({ ...initialMarket, share: 0, extraOrders: 10000 }).orders, 0);
  assert.equal(market({ ...initialMarket, renewals: 4, cost: 3000 }).pilot, 'stop');
  assert.equal(market({ ...initialMarket, renewals: 5, cost: 2100 }).pilot, 'revise');
  assert.ok(market({ ...initialMarket, cost: 5100 }).contribution < 0);
});
