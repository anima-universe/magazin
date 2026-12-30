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

export function subscriptions(paying: number, cost = COST, price = PRICE) {
  const revenue = paying * price * 12;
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
export function market(m: Market, price = PRICE) {
  const paying = Math.round((m.reach * m.share) / 100);
  const unit = price - m.cost;
  const pilot = m.renewals < 5 ? 'stop' : m.cost > COST || unit <= 0 ? 'revise' : 'verify';
  return { paying, unit, pilot, orders: paying * m.extraOrders * 12, ...subscriptions(paying, m.cost, price) };
}

// Допущения при работе с сотнями точек. В бюджет одной операции входят повторы и длинные запросы.
export type ServiceLoad = {
  jobs: number;
  kopecks: number;
  hosting: number;
  supportMinutes: number;
  integrations: number;
};
export const initialLoad: ServiceLoad = {
  jobs: 20,
  kopecks: 100,
  hosting: 500,
  supportMinutes: 30,
  integrations: 400,
};
export const SUPPORT_HOUR = 1000;
export const BILLING_DAYS = 30;
export const MAX_PRICE = 15_000;

export function serviceBudget(load: ServiceLoad, price: number) {
  const dailyCost = load.kopecks * BILLING_DAYS;
  const inference = (load.jobs * dailyCost) / 100;
  const support = Math.round((load.supportMinutes * SUPPORT_HOUR) / 60);
  const rest = load.hosting + support + load.integrations;
  const cost = rest + inference;
  // Два разных порога. Первый сохраняет план обслуживания, второй оставляет сервис без запаса.
  const limit = (budget: number) => (rest > budget ? null : Math.floor(((budget - rest) * 100) / dailyCost));
  return { inference, support, cost, maxJobs: limit(price), plannedJobs: limit(COST), unit: price - cost };
}
export function perWeek(monthly: number) {
  return (monthly * 12) / 52;
}
// Никакой связи между пробной ценой и числом продлений модель не предполагает.
// cost = 0 сравнивает выручку. Указанная себестоимость сравнивает остаток после обслуживания.
// Если раньше или сейчас подписка даёт убыток, положительный ориентир для сравнения отсутствует.
export function requiredPayments(paying: number, price: number, cost = 0) {
  if (PRICE <= cost || price <= cost) return null;
  return Math.ceil((paying * (PRICE - cost)) / (price - cost));
}
