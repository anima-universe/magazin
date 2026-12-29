// Неделя придуманного магазина: спрос, остатки, сроки годности и расчёт заказа.
// Одни и те же решения всегда дают один и тот же итог.
(function (root) {
  'use strict';

  const DAYS = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
  const [MON, TUE, WED, THU, FRI, SAT, SUN] = DAYS.map((_, d) => d);

  // название, единица, цена, закупка, спрос в день, срок при привозе (дней), упаковка, рост спроса в жару
  const GOODS = [
    ['Молоко 3,2 %, 1 л', 'шт.', 99, 76, 37, 10, 12],
    ['Кефир, 1 л', 'шт.', 95, 72, 15, 10, 6],
    ['Йогурт клубничный', 'шт.', 50, 35, 5, 20, 8],
    ['Творог, 200 г', 'шт.', 119, 90, 12, 12, 6],
    ['Сметана, 300 г', 'шт.', 129, 98, 10, 18, 6],
    ['Масло сливочное, 180 г', 'шт.', 259, 205, 8, 45, 10],
    ['Сыр, 200 г', 'шт.', 239, 185, 8, 45, 8],
    ['Яйца, 10 шт.', 'уп.', 109, 86, 22, 25, 12],
    ['Хлеб белый', 'шт.', 49, 36, 34, 3, 1],
    ['Хлеб ржаной', 'шт.', 55, 40, 25, 4, 1],
    ['Батон', 'шт.', 52, 38, 29, 3, 1],
    ['Лаваш', 'шт.', 65, 46, 10, 4, 1],
    ['Бананы', 'кг', 149, 108, 19, 4, 1],
    ['Яблоки', 'кг', 139, 100, 12, 14, 1],
    ['Помидоры', 'кг', 219, 160, 10, 5, 1],
    ['Огурцы', 'кг', 189, 138, 12, 5, 1],
    ['Картофель', 'кг', 59, 41, 24, 20, 5],
    ['Лук', 'кг', 49, 33, 10, 30, 5],
    ['Сосиски, 400 г', 'шт.', 229, 176, 14, 25, 8],
    ['Колбаса варёная, 400 г', 'шт.', 289, 222, 10, 25, 6],
    ['Курица охлаждённая', 'кг', 249, 199, 12, 5, 1],
    ['Пельмени, 800 г', 'шт.', 349, 268, 8, 180, 8],
    ['Вода, 1,5 л', 'шт.', 55, 36, 30, 365, 6, 1.4],
    ['Вода, 5 л', 'шт.', 99, 68, 14, 365, 2, 1.3],
    ['Газировка, 1 л', 'шт.', 99, 69, 20, 180, 12, 1.3],
    ['Сок, 1 л', 'шт.', 129, 93, 12, 270, 12, 1.1],
    ['Квас, 1,5 л', 'шт.', 109, 77, 10, 60, 6, 1.5],
    ['Чай холодный, 0,5 л', 'шт.', 79, 54, 15, 180, 12, 1.4],
    ['Мороженое', 'шт.', 79, 52, 27, 300, 24, 1.5],
    ['Масло подсолнечное, 1 л', 'шт.', 145, 118, 10, 300, 15],
    ['Сахар, 1 кг', 'шт.', 79, 66, 12, 700, 10],
    ['Мука, 2 кг', 'шт.', 109, 84, 5, 300, 6],
    ['Гречка, 800 г', 'шт.', 89, 64, 8, 500, 12],
    ['Рис, 800 г', 'шт.', 109, 80, 7, 500, 12],
    ['Макароны, 450 г', 'шт.', 75, 53, 15, 700, 20],
    ['Чай чёрный, 25 пакетиков', 'шт.', 139, 98, 5, 700, 12],
    ['Кофе растворимый, 95 г', 'шт.', 399, 318, 4, 700, 6],
    ['Шоколад молочный', 'шт.', 119, 87, 19, 200, 20],
    ['Печенье, 300 г', 'шт.', 99, 70, 12, 150, 12],
    ['Чипсы, 140 г', 'шт.', 149, 108, 15, 150, 14],
    ['Сырники, 300 г', 'шт.', 189, 128, 2, 90, 8]
  ].map(([name, unit, price, cost, base, life, pack, heat = 1]) => ({ name, unit, price, cost, base, life, pack, heat }));

  const MILK = 0, YOGURT = 2, NEW = GOODS.length - 1;
  const PHANTOM = 36;        // столько молока числится в программе, а на полке его нет
  const DISCOUNT = 0.3;      // скидка на товар, у которого выходит срок
  const DISCOUNT_LIFT = 2.4; // во столько раз охотнее берут со скидкой
  const SAFETY = 1.3;        // запас на случайные колебания спроса
  const WEEKDAY = [0.92, 0.93, 0.95, 0.98, 1.12, 1.22, 1.06];
  const WEEK = 495;          // одна из самых обычных: из тысячи недель ближе всех к средней, см. test.js

  const sum = (a, f = x => x) => a.reduce((s, x) => s + f(x), 0);
  const mean = a => sum(a) / a.length;
  const count = lots => sum(lots, l => l.q);

  function random(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function poisson(m, rnd) {
    const limit = Math.exp(-m);
    let k = 0;
    for (let p = rnd(); p > limit; p *= rnd()) k++;
    return k;
  }

  // ── Что управляющий знает: продажи за восемь прошлых недель ──────────────
  const past = random(41);
  const history = GOODS.map((g, i) => i === NEW ? null
    : DAYS.map((_, w) => Array.from({ length: 8 }, () => poisson(g.base * WEEKDAY[w], past))));
  const daily = history.map(h => h ? mean(h.map(mean)) : 0);
  const shop = DAYS.map((_, w) => sum(history, h => h ? mean(h[w]) : 0));
  const rhythm = shop.map(x => x / mean(shop)); // какой день недели сильнее, а какой слабее

  // Сколько купят: половина веса у этого же дня недели, половина у общего уровня.
  const usual = history.map((h, i) => DAYS.map((_, w) => h ? 0.5 * mean(h[w]) + 0.5 * daily[i] * rhythm[w] : 0));
  const forecast = (i, d, heat) => usual[i][d % 7] * (heat && (d === SAT || d === SUN) ? GOODS[i].heat : 1);

  // ── Чего управляющий не знает: настоящий спрос недели ────────────────────
  const weeks = {};
  function reality(seed) {
    if (weeks[seed]) return weeks[seed];
    const rnd = random(seed * 7919);
    const demand = DAYS.map((_, d) => GOODS.map(g => poisson(g.base * WEEKDAY[d] * (d >= SAT ? g.heat : 1), rnd)));
    // со скидкой берут те же люди и ещё новые
    const eager = DAYS.map((_, d) => demand[d][YOGURT] + poisson(GOODS[YOGURT].base * WEEKDAY[d] * (DISCOUNT_LIFT - 1), rnd));
    return (weeks[seed] = { demand, eager });
  }

  const start = random(12);
  const opening = GOODS.map((g, i) => {
    if (i === NEW) return [];
    if (i === MILK) return [{ q: 36, exp: 5 }];
    if (i === YOGURT) return [{ q: 55, exp: SUN }]; // взяли лишнего по акции
    const days = g.life <= 5 ? 1.1 + start() * 0.3 : 1.2 + start() * 1.5;
    return [{ q: Math.round(g.base * days), exp: Math.max(1, Math.min(g.life, 60) - 1 - Math.floor(start() * 2)) }];
  });

  // Возят по будням: заказ на пятницу собирают сразу на выходные.
  const covers = d => d === THU ? [FRI, SAT, SUN] : d === FRI ? [7] : [d + 1];

  /** Заказ в день d: спрос до следующего привоза и запас, минус остаток, целыми упаковками. */
  function plan(d, book, { heat = false, empty = [] } = {}) {
    return GOODS.map((g, i) => {
      if (i === NEW) return { i, need: 0, left: 0, q: 0 };
      const need = sum(covers(d), t => forecast(i, t, heat));
      const left = empty.includes(i) ? 0 : Math.max(0, book[i] - forecast(i, d, heat));
      let target = need + SAFETY * Math.sqrt(need);
      if (g.life < 7) { // не больше, чем успеют купить до конца срока
        let untilOld = 0;
        for (let t = d + 1; t <= d + g.life; t++) untilOld += forecast(i, t, heat);
        target = Math.min(target, untilOld);
      }
      return { i, need, left, q: target > left ? Math.ceil((target - left) / g.pack - 1e-9) * g.pack : 0 };
    });
  }

  /**
   * Прожить неделю. Решения: order – правки первого заказа {товар: количество},
   * milk – проверить полку, fresh – взять новинку, heat – запас на жару, sale – скидка на йогурт.
   */
  function week(choice, seed = WEEK) {
    const c = Object.assign({ order: {}, milk: true, fresh: true, heat: true, sale: true }, choice);
    const { demand, eager } = reality(seed);
    let lots = opening.map(l => l.map(x => ({ ...x })));
    const book = lots.map(count);
    book[MILK] += PHANTOM;
    let coming = [];

    const days = DAYS.map((_, d) => {
      const day = { sales: 0, earned: 0, thrown: 0, thrownSum: 0, short: [], sold: [], order: [], orderSum: 0 };
      const throwAway = isOld => lots.forEach((l, i) => {
        const q = count(l.filter(isOld));
        if (!q) return;
        lots[i] = l.filter(x => !isOld(x));
        book[i] = Math.max(0, book[i] - q);
        day.thrown += q; day.thrownSum += q * GOODS[i].cost; day.earned -= q * GOODS[i].cost;
      });

      for (const { i, q } of coming) if (q) { lots[i].push({ q, exp: d + GOODS[i].life - 1 }); book[i] += q; }
      coming = [];
      throwAway(x => x.exp < d);
      day.morning = lots.map(count);
      day.book = book.slice();

      if (d <= THU) {
        const found = d === TUE && c.milk;
        coming = plan(d, book, { heat: c.heat && d === THU, empty: found ? [MILK] : [] });
        if (found) book[MILK] = 0;
        if (d === MON) for (const l of coming) if (l.i in c.order) l.q = c.order[l.i];
        if (d === WED && c.fresh) coming[NEW].q = GOODS[NEW].pack;
        day.order = coming.filter(l => l.q > 0);
        day.orderSum = sum(day.order, l => l.q * GOODS[l.i].cost);
      }

      GOODS.forEach((g, i) => {
        if (i === NEW && !lots[i].length) return;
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
      if (d === SUN) throwAway(x => x.exp <= SUN); // завтра этого уже не продать
      return day;
    });

    return {
      days, stock: lots.map(count), sales: sum(days, x => x.sales), earned: sum(days, x => x.earned),
      thrown: sum(days, x => x.thrown), thrownSum: sum(days, x => x.thrownSum), short: sum(days, x => x.short.length)
    };
  }

  /** Что дало каждое решение: та же неделя с ним и без него, разница в заработке. */
  function effects(choice, seed = WEEK) {
    const c = Object.assign({ milk: true, fresh: true, heat: true, sale: true }, choice);
    const out = {};
    for (const k of ['milk', 'fresh', 'heat', 'sale'])
      out[k] = week({ ...c, [k]: true }, seed).earned - week({ ...c, [k]: false }, seed).earned;
    return out;
  }

  root.Shop = { DAYS, GOODS, opening: opening.map(count), MILK, YOGURT, NEW, PHANTOM, DISCOUNT, DISCOUNT_LIFT, WEEK, forecast, week, effects, daily };
})(typeof module === 'object' ? module.exports : window);
