import { GOODS, NOVELTY } from './engine/index.ts';
import { PRICE, COST } from './ray/shop.ts';

export const trial = GOODS[NOVELTY];

// Сценарий полного списания остатка. Не проводим списание в самом магазине.
export function boxOutcome(sold: number) {
  const { price, cost, pack } = trial;
  if (!Number.isInteger(sold) || sold < 0 || sold > pack) throw new RangeError('Количество вне пробной партии');
  const purchase = pack * cost;
  const revenue = sold * price;
  return {
    purchase,
    revenue,
    margin: revenue - sold * cost,
    writeOff: (pack - sold) * cost,
    net: revenue - purchase,
    breakEven: Math.ceil(purchase / price),
  };
}

export function subscriptions(paying: number) {
  const revenue = paying * PRICE * 12;
  const expense = paying * COST * 12;
  return { revenue, expense, contribution: revenue - expense };
}
