import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_YES, NOVELTY, week } from '../src/engine/index.ts';
import { boxOutcome, subscriptions, trial } from '../src/business.ts';

test('В воскресенье остаток ещё на полке. Списание только в отдельном сценарии', () => {
  const sold = week(ALL_YES).days.reduce((n, d) => n + (d.sold[NOVELTY] ?? 0), 0);
  assert.equal(sold, 7);
  assert.deepEqual(boxOutcome(sold), {
    purchase: 1024,
    revenue: 1323,
    margin: 427,
    writeOff: 128,
    net: 299,
    breakEven: 6,
  });
});

test('Каждый исход пробной партии от потери всей закупки до продажи последней упаковки', () => {
  for (let sold = 0; sold <= trial.pack; sold++) {
    const r = boxOutcome(sold);
    assert.equal(r.margin - r.writeOff, r.net);
    assert.equal(r.net, r.revenue - r.purchase);
    assert.equal(r.net >= 0, sold >= r.breakEven);
  }
  assert.equal(boxOutcome(0).net, -1024);
  assert.equal(boxOutcome(8).net, 488);
  for (const bad of [0.5, -1, 9, NaN]) assert.throws(() => boxOutcome(bad), RangeError);
});

test('Считаем год только по платящим магазинам, до затрат на разработку и продажи', () => {
  assert.deepEqual(subscriptions(50000), { revenue: 3000000000, expense: 1200000000, contribution: 1800000000 });
  assert.equal(subscriptions(5000).revenue, 300000000);
  assert.equal(subscriptions(17000).revenue, 1020000000);
  assert.equal(subscriptions(1).contribution, 36000);
  assert.equal(subscriptions(0).revenue, 0);
});
