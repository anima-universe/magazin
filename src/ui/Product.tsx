import { useEffect, useRef, useState } from 'preact/hooks';
import { DISCOUNT, FRI, GOODS, NOVELTY, covers, usual, whatIf } from '../engine/index.ts';
import { choice, draft, edit, life, moment, product, sale, stock } from '../store.ts';
import { NB, num, plural, rub, signed, tidy } from '../format.ts';
import { Icon } from './Shelf.tsx';

const LETTERS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const FOR = ['на вторник', 'на среду', 'на четверг', 'на пятницу и выходные', 'на понедельник'];

/** Карточка товара: откуда взялась каждая цифра. */
export function Product() {
  const i = product.value;
  const [proposed, propose] = useState<number | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => sheet.current?.focus({ preventScroll: true }), []);
  if (i === null) return null;

  const g = GOODS[i],
    { d } = moment.value;
  const day = life.value.days[d],
    line = d <= FRI ? day.lines[i] : undefined,
    by = d === FRI ? 'к понедельнику' : 'к утру';
  const real = stock.value[i],
    book = Math.max(real, moment.value.evening ? day.book[i] - (day.sold[i] ?? 0) : day.book[i]);
  const known = usual[i].length > 0,
    open = draft.value === d && line !== undefined && i !== NOVELTY;
  const price = sale(i) ? g.price * (1 - DISCOUNT) : g.price;
  const target = d <= FRI ? covers(d).map(t => t % 7) : [];
  const top = Math.max(...usual[i], 1);
  const zero = line && line.advice ? whatIf(choice.value, d, i, 0) : 0;
  const qty = proposed ?? line?.q ?? 0;
  const mine = line && qty !== line.advice ? whatIf(choice.value, d, i, qty) : 0;
  const step = g.pack;
  const close = (): void => {
    product.value = null;
  };

  return (
    <div
      class="veil"
      onClick={e => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div class="sheet" role="dialog" aria-modal="true" aria-label={g.name} tabIndex={-1} ref={sheet}>
        <button type="button" class="x" aria-label="Закрыть" onClick={close}>
          ×
        </button>
        <div class="who">
          <Icon i={i} size={54} />
          <div>
            <h2>{g.name}</h2>
            <p>
              {sale(i) && <s>{num(g.price)}</s>} {rub(price)}, закупка {rub(g.cost)}
            </p>
          </div>
        </div>
        <dl class="tiles">
          <div>
            <dt>На полке</dt>
            <dd class={real ? '' : 'bad'}>{num(real)}</dd>
          </div>
          {book - real > 5 ? (
            <div>
              <dt>В программе</dt>
              <dd>{num(book)}</dd>
            </div>
          ) : (
            <div>
              <dt>Берут в день</dt>
              <dd>{known ? num(usual[i].reduce((a, b) => a + b, 0) / 7) : '?'}</dd>
            </div>
          )}
          <div>
            <dt>Срок</dt>
            <dd>{g.life > 60 ? 'долгий' : `${g.life} ${plural(g.life, 'день', 'дня', 'дней')}`}</dd>
          </div>
        </dl>

        {known ? (
          <figure class="chart">
            <figcaption>Сколько берут по дням, в среднем за восемь недель</figcaption>
            <div class="bars">
              {usual[i].map((v, k) => (
                <div key={k} class={target.includes(k) ? 'on' : ''}>
                  <b>{num(v)}</b>
                  <i style={{ height: `${8 + (62 * v) / top}px` }} />
                  <span>{LETTERS[k]}</span>
                </div>
              ))}
            </div>
          </figure>
        ) : (
          <p class="muted">
            {tidy(
              'Этого товара в магазине ещё не было, истории продаж нет. Поэтому Рэй предлагает одну упаковку и смотрит, что будет.'
            )}
          </p>
        )}

        {line && known && (
          <div class="calc">
            <h3>Заказ {FOR[d]}</h3>
            <dl>
              <dt>Купят</dt>
              <dd>{num(line.need)}</dd>
              <dt>Запас, если придёт больше людей</dt>
              <dd>
                +{NB}
                {num(line.spare)}
              </dd>
              <dt>{line.left ? `Останется ${by}` : `Не останется ${by}`}</dt>
              <dd>
                −{NB}
                {num(line.left)}
              </dd>
              <dt class="sum">
                {line.advice ? (g.pack > 1 ? `Упаковками по ${g.pack}` : 'Заказать') : 'Заказывать не нужно'}
              </dt>
              <dd class="sum">
                {num(line.advice)}
                {NB}
                {g.unit}
              </dd>
            </dl>
            {open ? (
              <div class="stepper">
                <button
                  type="button"
                  aria-label="Меньше"
                  disabled={qty <= 0}
                  onClick={() => propose(Math.max(0, qty - step))}
                >
                  −
                </button>
                <b>
                  {num(qty)}
                  {NB}
                  {g.unit}
                </b>
                <button
                  type="button"
                  aria-label="Больше"
                  disabled={qty >= line.advice + step * 4}
                  onClick={() => propose(qty + step)}
                >
                  +
                </button>
              </div>
            ) : null}
            {qty !== line.advice && d !== FRI ? (
              <p class={Math.round(mine) ? (mine < 0 ? 'minus' : 'plus') : 'muted'}>
                {tidy(
                  Math.round(mine)
                    ? `Ваша правка за неделю: ${signed(mine)}`
                    : 'Заработок за неделю от этой правки не изменится.'
                )}
              </p>
            ) : zero ? (
              <p class="muted">{tidy(`Если не заказать совсем: ${signed(zero)} за неделю.`)}</p>
            ) : d === FRI ? (
              <p class="muted">{tidy('Привезут в понедельник: итог этой недели заказ не меняет.')}</p>
            ) : null}
          </div>
        )}
        <button
          type="button"
          class="main"
          onClick={() => {
            if (open && qty !== line?.q) edit(d, i, qty);
            close();
          }}
        >
          {open && qty !== line!.q ? 'Сохранить' : 'Понятно'}
        </button>
      </div>
    </div>
  );
}
