// node test.js – проверка расчёта магазина
const assert = require('node:assert');
const { Shop } = require('./engine.js');
const { GOODS, opening, week, effects, WEEK } = Shop;
const KEYS = ['milk', 'fresh', 'heat', 'sale'];

// 1. Товар не берётся из воздуха: было + привезли = продали + выбросили + осталось. Все 16 сочетаний ответов.
for (let mask = 0; mask < 16; mask++) {
  const choice = Object.fromEntries(KEYS.map((k, b) => [k, Boolean(mask >> b & 1)]));
  const w = week(choice);
  let had = 0, sold = 0;
  GOODS.forEach((g, i) => {
    const came = w.days.reduce((s, d) => s + (d.order.find(l => l.i === i)?.q || 0), 0);
    const gone = w.days.reduce((s, d) => s + (d.sold[i] || 0), 0);
    assert(w.stock[i] >= 0 && gone <= opening[i] + came, g.name);
    had += opening[i] + came; sold += gone;
  });
  assert.equal(had, sold + w.thrown + w.stock.reduce((a, b) => a + b, 0));
}

// 2. Одни и те же ответы дают один и тот же итог, правка заказа его меняет.
assert.deepEqual(week({}), week({}));
assert.notEqual(week({ order: { 0: 24 } }).earned, week({}).earned);

// 3. Показанная неделя обычная: каждое число не дальше одного разброса от средней по тысяче недель.
const facts = seed => ({ sales: week({}, seed).sales, earned: week({}, seed).earned, short: week({}, seed).short, ...effects({}, seed) });
const many = Array.from({ length: 1000 }, (_, s) => facts(s + 1)), shown = facts(WEEK);
for (const k of Object.keys(shown)) {
  const avg = many.reduce((s, r) => s + r[k], 0) / many.length;
  const spread = Math.sqrt(many.reduce((s, r) => s + (r[k] - avg) ** 2, 0) / many.length);
  console.log(k.padEnd(7), 'показано', Math.round(shown[k]), '| в среднем', Math.round(avg), '±', Math.round(spread));
  assert(Math.abs(shown[k] - avg) <= spread, k);
}
console.log('всё сходится');
