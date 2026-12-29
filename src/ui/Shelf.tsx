import { GOODS, NOVELTY, daily } from '../engine/index.ts';
import { DISCOUNT } from '../engine/index.ts';
import { choice, focus, gaps, product, sale, stock, waiting } from '../store.ts';
import { num, plural } from '../format.ts';
import { ICONS } from './icons.ts';

/** Как товар стоит в магазине: пять полок по восемь мест. */
const PLANOGRAM = [
  [0, 1, 2, 3, 4, 5, 6, 7],
  [8, 9, 10, 17, 18, 19, 20, NOVELTY],
  [11, 12, 13, 14, 15, 16, 36, 37],
  [21, 22, 23, 24, 25, 26, 27, 38],
  [28, 29, 30, 31, 32, 33, 34, 35],
];

/** Все значки один раз; дальше на них ссылаются. */
export const Sprite = () => (
  <svg width="0" height="0" style="position:absolute" aria-hidden="true">
    {ICONS.map((s, i) => <symbol key={i} id={`g${i}`} viewBox="0 0 40 44" dangerouslySetInnerHTML={{ __html: s }} />)}
  </svg>
);
export const Icon = ({ i, size = 32 }: { i: number; size?: number }) => (
  <svg class="icon" width={size} height={size * 1.1} viewBox="0 0 40 44" aria-hidden="true"><use href={`#g${i}`} /></svg>
);

/** Место на полке: чем больше запас, тем больше товара стоит в глубину. */
export function Place({ i }: { i: number }) {
  const g = GOODS[i], q = stock.value[i];
  const reserved = i === NOVELTY && !q;
  const cover = q / (daily[i] || 2);
  const depth = !q ? 0 : cover < 0.5 ? 1 : cover < 1.2 ? 2 : 3;
  const cheap = sale(i);
  const say = reserved ? 'место для новинки' : `${g.name}, на полке ${num(q)} ${g.unit}`;
  return (
    <button type="button" class={`place${q ? '' : ' empty'}${reserved ? ' reserved' : ''}${focus.value === i ? ' focus' : ''}`}
      aria-label={say} onClick={() => { product.value = i; }}>
      <span class="stack">
        {[2, 1, 0].map(k => (
          <svg key={k} viewBox="0 0 40 44" class={k < depth ? 'on' : ''} style={{ '--k': k }} aria-hidden="true"><use href={`#g${i}`} /></svg>
        ))}
      </span>
      <span class={`tag${cheap ? ' cheap' : ''}`}>{reserved ? '?' : num(cheap ? g.price * (1 - DISCOUNT) : g.price)}</span>
    </button>
  );
}

export const Strip = ({ items }: { items: number[] }) => (
  <div class="shelf strip"><div class="board">{items.map(i => <Place key={i} i={i} />)}</div></div>
);

export function Shelf() {
  const n = gaps.value;
  return (
    <section class="shelfbox" aria-label="Полка магазина">
      <div class="shelfhead">
        <h2>Полка</h2>
        <span class={n && !waiting.value ? 'gap' : ''}>{!n ? 'всё на месте' : waiting.value ? `${n} ${plural(n, 'место ждёт', 'места ждут', 'мест ждут')} привоза` : `${n} ${plural(n, 'пустое место', 'пустых места', 'пустых мест')}`}</span>
      </div>
      <div class="shelf">{PLANOGRAM.map((row, k) => <div class="board" key={k}>{row.map(i => <Place key={i} i={i} />)}</div>)}</div>
      <p class="hint">{choice.value.fresh || stock.value[NOVELTY] ? 'Нажмите на товар: продажи, остаток и расчёт заказа.' : 'Нажмите на товар. Пустое место с вопросом ждёт новинку.'}</p>
    </section>
  );
}
