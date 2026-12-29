// Маленькие картинки к вопросам Рэя: что именно предлагается, видно без чтения.
import { DISCOUNT, GOODS, NOVELTY, YOGURT } from '../engine/index.ts';
import type { Day } from '../engine/index.ts';
import { NB, num, rub, shortName } from '../format.ts';
import { Icon } from './Shelf.tsx';

export function Offer() {
  const g = GOODS[NOVELTY];
  return (
    <div class="offer">
      <Icon i={NOVELTY} size={58} />
      <div><b>{g.name}</b><span>{g.pack}{NB}штук за{NB}{rub(g.pack * g.cost)}</span><span>Продавать по{NB}{rub(g.price)}</span></div>
    </div>
  );
}

/** Что именно Рэй добавляет к заказу в жару. */
export function Heat({ plain, hot }: { plain: Day; hot: Day }) {
  const extra = hot.lines.map((l, k) => ({ q: l.q - plain.lines[k].q, i: l.i, name: GOODS[l.i].name })).filter(x => x.q > 0);
  // Воды две, поэтому у неё показываем объём.
  const label = (name: string): string => extra.filter(x => shortName(x.name) === shortName(name)).length > 1
    ? name.toLowerCase().replace(',', '').replace(/(\d) /, `$1${NB}`) : shortName(name);
  return (
    <ul class="plusrow">
      {extra.map(x => <li key={x.i}><Icon i={x.i} size={26} /><b>+{num(x.q)}</b><span>{label(x.name)}</span></li>)}
    </ul>
  );
}

export function PriceCut({ have, expect }: { have: number; expect: number }) {
  const g = GOODS[YOGURT];
  return (
    <div class="cut">
      <Icon i={YOGURT} size={46} />
      <div class="cutbar" aria-hidden="true">
        <i style={{ flex: expect }}><span>купят {expect}</span></i>
        <i class="waste" style={{ flex: Math.max(1, have - expect) }}><span>в мусор {Math.max(0, have - expect)}</span></i>
      </div>
      <div class="cutprice"><s>{num(g.price)}</s><b>{rub(g.price * (1 - DISCOUNT))}</b></div>
    </div>
  );
}

export const Leftover = ({ got }: { got: number }) => (
  <div class="leftover" aria-hidden="true">
    {Array.from({ length: GOODS[NOVELTY].pack }, (_, k) => <span key={k} class={k < got ? 'gone' : ''}><Icon i={NOVELTY} size={28} /></span>)}
  </div>
);
