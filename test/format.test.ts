import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NB, plural, rub, shortName, signed, tidy } from '../src/format.ts';

test('число и слово после него согласованы', () => {
  assert.deepEqual([1, 2, 5, 11, 21, 34].map(n => plural(n, 'товар', 'товара', 'товаров')), ['товар', 'товара', 'товаров', 'товаров', 'товар', 'товара']);
});
test('деньги пишем с пробелами и знаком рубля', () => {
  assert.equal(rub(40510.4), `40${NB}510${NB}₽`);
  assert.equal(signed(-600), `−600${NB}₽`);
  assert.equal(signed(0.2), `0${NB}₽`);
});
test('предлог не отрывается от слова, а число от своего слова', () => {
  assert.equal(tidy('Рэй стоит 5 000 рублей в месяц'), `Рэй стоит 5${NB}000${NB}рублей в${NB}месяц`);
});
test('короткое имя товара', () => {
  assert.equal(shortName('Молоко 3,2 %, 1 л'), 'молоко');
  assert.equal(shortName('Вода, 1,5 л'), 'вода');
});
