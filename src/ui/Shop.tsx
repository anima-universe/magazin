import { useState } from 'preact/hooks';
import { GOODS } from '../engine/index.ts';
import { basket, panel, put, shopTime } from '../ray/dialogue.ts';
import { amount, fits, join, money, retail, shelves, sumCart, unit } from '../ray/shop.ts';
import type { Item } from '../ray/shop.ts';
import { normal } from '../ray/adviser.ts';
import { Icon } from './Shelf.tsx';
import { Mark } from './Welcome.tsx';

export function Selection({ items }: { items: Item[] }) {
  const added = items.every(l => basket.value.some(x => x.i === l.i && x.q >= l.q));
  const f = shopTime.value!,
    possible = fits(shelves(f), join(basket.value, items));
  return (
    <section class="selection">
      {items.map(({ i, q }) => (
        <div key={i} class="shopline">
          <Icon i={i} size={29} />
          <span>
            {GOODS[i].name}
            <small>
              {amount(q)} {GOODS[i].unit}
            </small>
          </span>
          <b>{money(retail(f, i) * q)}</b>
        </div>
      ))}
      <button
        class="primary"
        type="button"
        disabled={!added && !possible}
        onClick={() => {
          if (added) panel.value = 'cart';
          else if (put(items)) panel.value = 'cart';
        }}
      >
        {added ? 'Открыть корзину' : possible ? 'В корзину · ' + money(sumCart(f, items)) : 'Недостаточно на полке'}
        <Mark name={added ? 'tick' : 'bag'} size={18} />
      </button>
    </section>
  );
}
export function GoodsList({ cart = false }: { cart?: boolean }) {
  const f = shopTime.value!,
    items = basket.value,
    stock = shelves(f),
    [filter, setFilter] = useState('');
  const list = cart
    ? items
    : GOODS.flatMap((g, i) =>
        normal(g.name).includes(normal(filter)) ? [{ i, q: items.find(l => l.i === i)?.q ?? 0 }] : []
      );
  return (
    <div class="purchases">
      <h2>{cart ? 'Ваша корзина' : 'Витрина'}</h2>
      {!cart && (
        <input
          type="search"
          aria-label="Найти продукт"
          placeholder="Поиск по магазину"
          value={filter}
          onInput={e => setFilter(e.currentTarget.value)}
        />
      )}
      {!list.length && (
        <p class="empty-state">
          {cart
            ? 'Корзина пока пустая. Можно собрать её на витрине или попросить Рэя подобрать продукты.'
            : 'Такого товара на витрине нет.'}
        </p>
      )}
      <div class="goodslist">
        {list.map(({ i, q }) => {
          const g = GOODS[i],
            step = unit(i),
            price = retail(f, i);
          return (
            <div class="shopline" key={i}>
              <Icon i={i} size={30} />
              <span>
                {g.name}
                <small>
                  {stock[i] ? money(price) + ' / ' + g.unit : 'Сейчас нет'}
                  {stock[i] > 0 && step < 1 && !cart ? ' · шаг 0,5 кг' : ''}
                </small>
                {cart && <b>{money(price * q)}</b>}
              </span>
              {stock[i] > 0 && (
                <div class="adjust">
                  {q > 0 && (
                    <>
                      <button
                        type="button"
                        aria-label={'Уменьшить — ' + g.name}
                        onClick={() => put([{ i, q: -step }])}
                      >
                        −
                      </button>
                      <b>{amount(q)}</b>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={q + step > stock[i]}
                    aria-label={'Добавить — ' + g.name}
                    onClick={() => put([{ i, q: step }])}
                  >
                    +
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div class="sumcart">
        {cart && (
          <div>
            Итого <b>{money(sumCart(f, items))}</b>
          </div>
        )}
        <button class="primary" type="button" onClick={() => (panel.value = cart ? 'catalog' : 'cart')}>
          {cart ? 'Открыть витрину' : 'Корзина · ' + money(sumCart(f, items))}
          <Mark name={cart ? 'store' : 'bag'} size={18} />
        </button>
        {cart && (
          <>
            <p class="muted">Учебная корзина. Заказ и оплата не оформляются.</p>
            {!!items.length && (
              <button
                type="button"
                class="empty-button"
                onClick={() => {
                  basket.value = [];
                }}
              >
                Очистить корзину
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
