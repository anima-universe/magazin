import { subscriptions } from '../business.ts';
import { COST, earnings, FEE, PRICE } from '../ray/shop.ts';
import { shops as shopCount } from '../ray/dialogue.ts';
import type { Answer } from '../engine/index.ts';
import { choice, life, note, skipped } from '../store.ts';

import { NB, num, rub, signed, tidy } from '../format.ts';

const DONE: Record<Answer, string> = {
  milk: 'Проверили полку с молоком',
  fresh: 'Взяли сырники',
  heat: 'Запаслись на жару',
  sale: 'Снизили цену на йогурт',
};
const PASSED: Record<Answer, string> = {
  milk: 'Полка с молоком',
  fresh: 'Сырники',
  heat: 'Запас на жару',
  sale: 'Цена йогурта',
};
const Money = ({ n }: { n: number }) => (
  <dd class={Math.round(n) < 0 ? 'minus' : Math.round(n) ? 'plus' : 'none'}>{signed(n)}</dd>
);

/** Итог недели: что дал каждый ответ. */
export function Result() {
  const c = choice.value,
    w = life.value,
    { rows, edits: mine, total, net } = earnings(c);

  return (
    <div class="card wide result">
      <h2>{skipped.value ? 'Неделя с Рэем' : 'Неделя прошла'}</h2>
      <div class="net">
        <span class="kicker">После оплаты Рэя</span>
        <strong>{signed(net)}</strong>
        <p>
          Вклад решений {signed(total)} · Подписка {rub(FEE)}
        </p>
      </div>
      <dl class="tiles">
        <div>
          <dt>Продали</dt>
          <dd>{rub(w.sales)}</dd>
        </div>
        <div>
          <dt>Заработали</dt>
          <dd>{rub(w.earned)}</dd>
        </div>
        <div>
          <dt>Выбросили</dt>
          <dd>{rub(w.thrownSum)}</dd>
        </div>
      </dl>
      <p class="muted">
        {tidy(
          'Из выручки вычтены закупка проданного и списания. Аренда, зарплаты и подписка в «Заработали» не входят.'
        )}
      </p>
      <h3>{tidy(skipped.value ? 'Что дают ответы «да»' : 'Что дали ваши ответы')}</h3>
      <dl class="gains">
        {rows.map(({ k, diff, chosen }) =>
          chosen
            ? [<dt key={k}>{tidy(DONE[k])}</dt>, <Money key={`${k}n`} n={diff} />]
            : [
                <dt key={k} class="none">
                  {tidy(PASSED[k])}: отказались
                </dt>,
                <dd key={`${k}n`} class="none">
                  было бы {signed(diff)}
                </dd>,
              ]
        )}
        {Math.round(mine) !== 0 && [<dt key="m">Ваши правки заказа</dt>, <Money key="mn" n={mine} />]}
        <dt class="sum">За неделю</dt>
        <Money n={total} />
      </dl>
      <p class="fee">
        {tidy(
          `Рэй стоит ${rub(PRICE)} в месяц, за неделю это ${rub(FEE)}. ${total > FEE ? `Он окупился, сверху осталось ${rub(total - FEE)}.` : 'С такими ответами он не окупился.'}`
        )}
      </p>
      {note.value && (
        <details class="note">
          <summary>{tidy(note.value.kicker ?? '')}</summary>
          <p>{tidy(note.value.text)}</p>
        </details>
      )}
    </div>
  );
}

/** Та самая цифра: сколько магазинов нужно, чтобы она изменилась. */
export function Scale() {
  const shops = shopCount.value;
  const setShops = (n: number) => {
    shopCount.value = n;
  };
  const { revenue: year, expense, contribution } = subscriptions(shops),
    digit = Math.floor(year / 1e9);
  // Миллиарды – в рамке, остальное рядом. Меньше миллиарда – прочерк, как в письме X5.
  const rest = digit
    ? String(year % 1e9)
        .padStart(9, '0')
        .replace(/(\d{3})(?=\d)/g, `$1${NB}`)
    : num(year);
  const pick = (n: number): void => {
    setShops(n);
  };
  const bn = (n: number): string =>
    n < 1e9
      ? `${num(n / 1e6)}${NB}млн${NB}₽`
      : (n / 1e9).toLocaleString('ru-RU', { maximumFractionDigits: 3 }) + `${NB}млрд${NB}₽`;
  return (
    <div class="card wide scale">
      <h2>{tidy('Выручка от подписок за год')}</h2>
      <p class="digits" aria-label={`${bn(year)} в год`}>
        <b key={digit} class={digit ? '' : 'blank'}>
          {digit || '_'}
        </b>{' '}
        {rest}
        {NB}₽
      </p>
      <label for="shops">
        <b>{num(shops)}</b> {tidy('платящих магазинов')}
      </label>
      <input
        id="shops"
        type="range"
        min="1000"
        max="100000"
        step="1000"
        value={shops}
        style={{ '--p': `${(shops - 1000) / 990}%` }}
        onInput={e => pick(+e.currentTarget.value)}
      />
      <div class="marks">
        <button type="button" style="left:9.1%" onClick={() => pick(10000)}>
          {num(10000)}
        </button>
        <button type="button" style="left:49.5%" onClick={() => pick(50000)}>
          {num(50000)}
        </button>
      </div>
      <p class="muted">
        {tidy(`Сценарий при ${rub(PRICE)} в месяц за магазин. В пилоте проверим, сколько владельцев заплатят.`)}
      </p>
      <dl class="gains">
        <dt>Выручка в год</dt>
        <dd>{bn(year)}</dd>
        <dt>{tidy(`Расходы, ${rub(COST)} на магазин в месяц`)}</dt>
        <dd>
          −{NB}
          {bn(expense)}
        </dd>
        <dt class="sum">Остаётся</dt>
        <dd class="sum">{bn(contribution)}</dd>
      </dl>
      <p class="muted">
        {tidy(
          'До затрат на разработку и продажи. Расходы рассчитаны для работы с сотнями магазинов. Оценку проверю в пилоте.'
        )}
      </p>
    </div>
  );
}
