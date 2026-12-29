import { useState } from 'preact/hooks';
import { GOODS } from '../engine/index.ts';
import { draft, life, product } from '../store.ts';
import { NB, num, plural, rub } from '../format.ts';
import { Icon } from './Shelf.tsx';

const TOP = 3;

/** Заказ на завтра: сумма, товары, а за каждой цифрой её расчёт. */
export function Order({ d, title }: { d: number; title: string }) {
  const [all, setAll] = useState(false);
  const day = life.value.days[d];
  const lines = day.lines
    .filter(l => l.advice || l.q)
    .sort((a, b) => b.advice * GOODS[b.i].cost - a.advice * GOODS[a.i].cost);
  const n = lines.filter(l => l.q).length,
    rest = lines.length - TOP;
  return (
    <div class="order">
      <h2>{title}</h2>
      <div class="total">
        <b>{rub(day.orderSum)}</b>
        <span>
          {n}
          {NB}
          {plural(n, 'товар', 'товара', 'товаров')}
        </span>
      </div>
      <ul>
        {(all ? lines : lines.slice(0, TOP)).map(l => (
          <li key={l.i}>
            <button
              type="button"
              class="row"
              onClick={() => {
                product.value = l.i;
              }}
            >
              <Icon i={l.i} size={26} />
              <span class="name">{GOODS[l.i].name}</span>
              <span class={`qty${l.q !== l.advice ? ' changed' : ''}`}>
                {num(l.q)}
                {NB}
                {GOODS[l.i].unit}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {rest > 0 && (
        <button type="button" class="more" onClick={() => setAll(!all)}>
          {all ? 'Свернуть' : `Ещё ${rest} ${plural(rest, 'товар', 'товара', 'товаров')}`}
        </button>
      )}
      {draft.value === d && (
        <p class="muted">Нажмите на{NB}товар, чтобы проверить расчёт или изменить количество.</p>
      )}
    </div>
  );
}
