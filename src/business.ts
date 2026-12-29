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

export function subscriptions(paying: number, cost = COST) {
  const revenue = paying * PRICE * 12;
  const expense = paying * cost * 12;
  return { revenue, expense, contribution: revenue - expense };
}

export type Market = {
  reach: number;
  share: number;
  cost: number;
  extraOrders: number;
  renewals: number;
};
export const initialMarket: Market = { reach: 10_000, share: 10, cost: COST, extraOrders: 0, renewals: 5 };
export const TARGET = 50_000;

/** Постоянное число оплат в каждом из 12 месяцев. Новые поставки — отдельная гипотеза. */
export function market(m: Market) {
  const paying = Math.round((m.reach * m.share) / 100);
  const unit = PRICE - m.cost;
  const pilot = m.renewals < 5 ? 'stop' : m.cost > COST ? 'revise' : 'verify';
  return { paying, unit, pilot, orders: paying * m.extraOrders * 12, ...subscriptions(paying, m.cost) };
}
