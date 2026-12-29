// Проверка расчёта: на нём держится всё, что Рэй говорит владельцу.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALL_NO, ALL_YES, ANSWERS, FRI, GOODS, LIMIT, MILK, NOVELTY, SAT, SUN, THU, TUE, YOGURT, forecast, opening, week, whatIf,
} from '../src/engine/index.ts';
import type { Choice } from '../src/engine/index.ts';

const total = (a: number[]): number => a.reduce((s, x) => s + x, 0);
const everyAnswer: Choice[] = Array.from({ length: 16 }, (_, mask) => ({
  edits: {}, ...Object.fromEntries(ANSWERS.map((k, bit) => [k, Boolean(mask >> bit & 1)])),
}) as Choice);

test('товар не берётся из воздуха: было и привезли = продали, выбросили и осталось', () => {
  for (const c of everyAnswer) {
    const w = week(c);
    let had = 0, sold = 0;
    GOODS.forEach((g, i) => {
      const came = total(w.days.slice(0, FRI).map(d => d.lines[i].q)); // заказ пятницы приедет уже в понедельник
      const gone = total(w.days.map(d => d.sold[i] ?? 0));
      assert(gone <= opening[i] + came, g.name);
      had += opening[i] + came;
      sold += gone;
    });
    assert.equal(had, sold + w.thrown + total(w.days[SUN].evening));
  }
});

test('одни и те же ответы дают один и тот же итог', () => {
  assert.deepEqual(week(ALL_YES), week(ALL_YES));
});

test('правка владельца меняет заказ своего дня, а возврат к совету возвращает итог', () => {
  for (const d of [0, 1, 2, THU]) {
    const day = week(ALL_YES).days[d];
    const i = day.lines.reduce((a, b) => b.q * GOODS[b.i].cost > a.q * GOODS[a.i].cost ? b : a).i;
    assert(whatIf(ALL_YES, d, i, 0) < 0, `${GOODS[i].name}, день ${d}: без заказа заработают меньше`);
    assert.equal(whatIf(ALL_YES, d, i, day.lines[i].advice), 0);
  }
});

test('каждое слово Рэя подтверждает расчёт', () => {
  for (const c of everyAnswer) {
    const { days } = week(c);
    days.forEach((d, k) => assert(d.morning.every((q, i) => q > 0 || i === NOVELTY || (i === MILK && !c.milk)), `утро ${k}: полка полная`));
    assert(days[TUE].book[MILK] - days[TUE].sold[MILK] > 0 && days[TUE].evening[MILK] === 0, 'вторник: в программе молоко есть, на полке нет');
    assert(days[THU].orderSum > LIMIT, 'четверг: заказ больше лимита');
    for (const d of [0, 1, 2, FRI]) assert(days[d].orderSum < LIMIT, 'остальные заказы меньше лимита');
    const have = days[FRI].morning[YOGURT], expect = forecast(YOGURT, FRI) + forecast(YOGURT, SAT) + forecast(YOGURT, SUN);
    assert(expect < have / 2, 'пятница: по обычной цене купят меньше половины');
    const cakes = total(days.map(d => d.sold[NOVELTY] ?? 0));
    assert(c.fresh ? cakes > 0 && cakes < GOODS[NOVELTY].pack : cakes === 0, 'воскресенье: часть сырников купили');
  }
});

test('ответы «да» выгоднее ответов «нет»', () => {
  assert(week(ALL_YES).earned > week(ALL_NO).earned);
});
