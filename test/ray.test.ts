import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_NO, ALL_YES, ANSWERS, GOODS, week } from '../src/engine/index.ts';
import { available, analysis, boundary, budget, local } from '../src/ray/adviser.ts';
import { decode, earnings, fits, join, milkCheck, sumCart } from '../src/ray/shop.ts';
import type { Ask, Frame } from '../src/ray/shop.ts';
import { prepare, validate } from '../service/prompt.ts';
import { take } from '../service/meter.ts';

const ask = (question: string, f: Partial<Frame> = {}): Ask => ({
  question,
  quote: '',
  turns: [],
  frame: {
    buyer: true,
    cart: [],
    c: ALL_NO,
    d: 0,
    evening: false,
    draft: false,
    focus: null,
    end: false,
    shops: 50000,
    ...f,
  },
});
test('отказ останавливает продажу, а уточнение оставляет разговор открытым', () => {
  for (const s of ['Нет, спасибо', 'Не пишите мне', 'Я просто смотрю', 'Не надо', 'Спасибо!', 'Отстань']) {
    const reply = boundary(ask(s))!;
    assert.ok(reply);
    assert.ok(!reply.items);
    assert.doesNotMatch(reply.text, /\?/);
  }
  assert.equal(boundary(ask('Мне не нужен хлеб, только молоко')), null);
});
test('ограничения до модели, без обещаний о составе или реальном заказе', () => {
  for (const s of [
    'Есть аллергия на орехи',
    'Можно без сахара?',
    'Просроченная сметана',
    'Какая наценка?',
    'Забронируй',
    'Оформи заказ',
    'мой пароль: test',
    'a@example.org',
    '+7 123 000 00 00',
  ])
    assert.ok(boundary(ask(s))?.text, s);
});
test('в запросе покупателя отсутствуют закупка, прошлые контакты и выручка', () => {
  const a = ask('Подберите фрукты');
  a.turns = [{ me: true, text: 'test@example.com' }];
  const { data, messages } = prepare(a);
  assert.doesNotMatch(JSON.stringify(data), /закупка|себестоимость|выручка|прибыль|earned|cost|margin|лимит/);
  assert.doesNotMatch(JSON.stringify(messages), /@example/);
  assert.ok(messages[0].content.includes('Садовая'));
});
test('до добавления проверяем всю корзину, количество, вес и остатки', () => {
  const a = ask('Фрукты до 200 рублей');
  a.turns = [{ me: true, text: 'На двоих до 150' }];
  const items = local(a).items!;
  assert.equal(sumCart(a.frame, items), 144);
  assert.equal(budget(a), 200);
  assert.equal(available(a, items), true);
  a.frame.cart = [{ i: 0, q: 1 }];
  assert.equal(available(a, items), false);
  assert.equal(fits([1], [{ i: 0, q: 0.5 }]), false);
  assert.equal(
    fits(
      [1],
      [
        { i: 0, q: 1 },
        { i: 0, q: 1 },
      ]
    ),
    false
  );
  assert.deepEqual(join(items, [{ i: 11, q: -0.5 }]), [{ i: 12, q: 0.5 }]);
  for (const [text, cap] of [
    ['1 кг яблок', undefined],
    ['На 2, пожалуйста', undefined],
    ['до 1 500 ₽', 1500],
    ['Ужин на 3 человек до 400', 400],
  ] as const)
    assert.equal(budget(ask(text)), cap);
});
test('отказ от состава и предыдущий бюджет сохраняются на следующем ходу', () => {
  const a = ask('А есть вариант подешевле?');
  a.turns = [{ me: true, text: 'Завтрак без молока до 160 рублей' }];
  assert.equal(available(a, [{ i: 0, q: 1 }]), false);
  assert.equal(available(a, [{ i: 8, q: 4 }]), false);
  assert.equal(available(a, [{ i: 8, q: 1 }]), true);
});
test('ответ об отсутствующем товаре, неверной цене или фиктивном действии не пройдёт', () => {
  const a = ask('Подберите к завтраку');
  const { data } = prepare(a);
  for (const obj of [
    { text: 'Молоко за 555 рублей', items: [{ i: 0, q: 1 }] },
    { text: 'Я оформил заказ' },
    { text: 'Купите', items: [{ i: 39, q: 1 }] },
    { text: 'Личный кабинет https://example.org' },
    { text: 'Беру молоко' },
    { text: 'Завтрак', items: [{ i: 999, q: 1 }] },
  ]) {
    assert.equal(validate(a, JSON.stringify(obj), data), null, JSON.stringify(obj));
  }
  assert.ok(
    validate(
      a,
      JSON.stringify({
        text: 'Оба фрукта продаются на вес.',
        items: [
          { i: 11, q: 0.5 },
          { i: 12, q: 0.5 },
        ],
      }),
      data
    )
  );
});
test('проверяем схему и количество до расчёта, исключаем подмену корзины и индекса', () => {
  assert.ok(decode(ask('Вопрос')));
  for (const f of [
    { d: 7 },
    { shops: 999999 },
    { buyer: 42 },
    { cart: [{ i: 4, q: -1 }] },
    { cart: [{ i: 39, q: 1 }] },
    { c: { ...ALL_NO, edits: { 0: { 0: 7 } } } },
  ])
    assert.equal(decode(ask('Что?', f as Partial<Frame>)), null);
});
test('суммы при любой комбинации действий и ручной правке равны прямому сравнению', () => {
  for (let n = 0; n < 16; n++) {
    const c = { ...ALL_NO, edits: { 1: { 0: 24 }, 2: { 19: 8 } } };
    ANSWERS.forEach((key, i) => {
      c[key] = !!(n & (1 << i));
    });
    const result = earnings(c);
    assert.equal(
      result.rows.reduce((s, x) => s + Number(x.chosen) * x.diff, result.edits),
      week(c).earned - week(ALL_NO).earned
    );
  }
  assert.equal(Math.round(earnings(ALL_YES).net), 755);
  assert.deepEqual(milkCheck(ALL_NO), { without: 36, checked: 60, cost: 1824 });
});
test('сравнения, нехватка, риск пробы и уценка используют расчёт', () => {
  const end = { d: 6, buyer: false, c: ALL_YES, end: true, evening: true };
  assert.match(analysis(ask('Что принесло больше всего?', end))!.text, /жару.*572/);
  assert.match(analysis(ask('Какие ошибки?', end))!.text, /молоко/);
  assert.match(analysis(ask('Почему 30 процентов?', { d: 4, buyer: false, focus: 2 }))!.text, /35/);
  assert.match(analysis(ask('А если не купят?', { d: 2, buyer: false, focus: 39 }))!.text, /1.024/);
  assert.ok(
    analysis(ask('А если там пусто?', { d: 1, buyer: false, focus: 0 }))!.detail?.rows.some(x => x[1] === '60')
  );
  assert.equal(analysis(ask('Что принесло больше всего?')), null);
  assert.equal(GOODS.length, 40);
});
test('одновременные запросы не могут потратить последнюю квоту дважды', async () => {
  let reads = 0;
  const allocate = async () => (++reads === 1 ? 5 : 0);
  const results = await Promise.all(Array.from({ length: 25 }, () => take(allocate)));
  assert.equal(results.filter(Boolean).length, 5);
  assert.equal(reads, 1);
  assert.equal(await take(allocate), false);
});

import { compare, summary } from '../src/engine/variation.ts';
test('исходы одинакового спроса сравниваются попарно, подписка вычитается один раз', () => {
  const values = Array.from({ length: 20 }, (_, i) => compare(ALL_YES, i + 1));
  assert.equal(compare(ALL_NO, 4), 0);
  assert.ok(values.some(x => x !== values[0]));
  const before = summary(values, 0),
    after = summary(values, 1000);
  assert.equal(before.mid - after.mid, 1000);
  assert.ok(before.covered >= after.covered);
});

test('фактический остаток после правки не теряется при сверке и не путается с заказом', () => {
  const q = 'Откуда 36 в учёте?';
  const f = { d: 1, buyer: false, focus: 0, evening: true };
  assert.match(analysis(ask(q, f))!.text, /осталось 36.*пусто/);
  const c = { ...ALL_YES, edits: { 0: { 0: 60 } } };
  const { days } = week(c);
  const left = days[1].evening[0];
  assert.ok(left > 0);
  assert.equal(days[1].lines[0].left, left);
  assert.equal(days[2].book[0], days[2].morning[0]);
  assert.match(analysis(ask(q, { ...f, c }))!.text, new RegExp('по факту ' + left));
});

import { orderQuestion, present } from '../src/ray/presentation.ts';
test('оставшееся к поставке не называется нехваткой, в таблице показаны правки', () => {
  const a = ask('Почему столько курицы?', { buyer: false, draft: true });
  const t = orderQuestion(a)!;
  assert.match(t.text, /останется около 2,17 кг/);
  assert.match(t.text, /17 кг/);
  assert.doesNotMatch(t.text, /не хватает|нехватка/);
  assert.equal(t.detail?.rows.at(-1)?.[1], '3\u00a0383 ₽');
  const r = present(a, { ...t, text: 'Не хватает 2,17 кг.' });
  assert.equal(r.text, t.text);
  a.frame.c = { ...ALL_NO, edits: { 0: { 19: 14 } } };
  assert.match(orderQuestion(a)!.text, /правки.*14 кг/);
  assert.equal(orderQuestion(ask('Почему столько курицы?')), null);
});
test('выбор на вес, исключение и остаток бюджета учитывают всю корзину', () => {
  const a = ask('Подберите фрукты до 200 рублей');
  const products = local(a);
  assert.match(present(a, products).text, /полкило.*56/);
  a.turns = [{ me: true, text: a.question }];
  a.question = 'А без бананов?';
  const replacement = present(a, local(a));
  assert.match(replacement.text, /яблоки/);
  assert.match(replacement.text, /130,50/);
  assert.doesNotMatch(replacement.text, /банан/);
});

test('сравнение с другим количеством помнит товар, учитывает правку и сохраняет черновик', () => {
  const f = { buyer: false, draft: true };
  const a = ask('А если взять 10 кг?', f);
  assert.equal(analysis(a), null);
  a.turns = [{ me: true, text: 'Почему столько курицы?' }];
  const alt = analysis(a)!;
  assert.equal(alt.product, 19);
  assert.equal(alt.detail?.rows[1][1], '10 кг');
  assert.equal(alt.detail?.rows[2][1], '−1\u00a0393 ₽');
  const empty = analysis(ask('А если убрать курицу?', f))!;
  assert.deepEqual(empty.detail, analysis(ask('Убери курицу', f))!.detail);
  assert.equal(empty.detail?.rows[1][1], '0 кг');
  assert.equal(analysis(ask('А если убрать 2 кг курицы?', f)), null);
  assert.equal(analysis(ask('А если взять 10 кг курицы и 5 кг яблок?', f)), null);
  assert.equal(week(a.frame.c).days[0].lines[19].q, 17);
  assert.equal(analysis(ask('Если взять 2 коробки молока?', f))?.detail?.rows[1][1], '24 шт.');
});
test('после предупреждения об аллергии уточнение не превращается в продажу', () => {
  const a = ask('А тогда что подойдёт?');
  a.turns = [{ me: true, text: 'У меня аллергия на орехи' }];
  assert.match(boundary(a)!.text, /этикетка/);
});
