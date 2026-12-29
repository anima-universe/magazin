import { useEffect, useState } from 'preact/hooks';
import { ANSWERS, editsGain, effects } from '../engine/index.ts';
import type { Answer } from '../engine/index.ts';
import { choice, life, note, skipped } from '../store.ts';
import { calm } from '../calm.ts';
import { NB, num, rub, signed, tidy } from '../format.ts';

const DONE: Record<Answer, string> = { milk: 'Проверили полку с молоком', fresh: 'Взяли сырники', heat: 'Запаслись на жару', sale: 'Снизили цену на йогурт' };
const PASSED: Record<Answer, string> = { milk: 'Полка с молоком', fresh: 'Сырники', heat: 'Запас на жару', sale: 'Цена йогурта' };
const PRICE = 5000, COST = 2000;
const FEE = PRICE * 12 / 52;

const Money = ({ n }: { n: number }) => <dd class={Math.round(n) < 0 ? 'minus' : Math.round(n) ? 'plus' : 'none'}>{signed(n)}</dd>;

/** Итог недели: что дал каждый ответ. */
export function Result() {
  const c = choice.value, w = life.value, gain = effects(c), mine = editsGain(c);
  const total = mine + ANSWERS.reduce((s, k) => s + (c[k] ? gain[k] : 0), 0);
  return (
    <div class="card wide result">
      <h2>{skipped.value ? 'Неделя с Рэем' : 'Неделя прошла'}</h2>
      <dl class="tiles">
        <div><dt>Продали</dt><dd>{rub(w.sales)}</dd></div>
        <div><dt>Заработали</dt><dd>{rub(w.earned)}</dd></div>
        <div><dt>Выбросили</dt><dd>{rub(w.thrownSum)}</dd></div>
      </dl>
      <p class="muted">{tidy('Заработали – это продажи минус закупка, до аренды и зарплат.')}</p>
      <h3>{tidy(skipped.value ? 'Что дают ответы «да»' : 'Что дали ваши ответы')}</h3>
      <dl class="gains">
        {ANSWERS.map(k => c[k]
          ? [<dt key={k}>{tidy(DONE[k])}</dt>, <Money key={`${k}n`} n={gain[k]} />]
          : [<dt key={k} class="none">{tidy(PASSED[k])}: отказались</dt>, <dd key={`${k}n`} class="none">было бы {signed(gain[k])}</dd>])}
        {Math.round(mine) !== 0 && [<dt key="m">Ваши правки заказа</dt>, <Money key="mn" n={mine} />]}
        <dt class="sum">За неделю</dt><Money n={total} />
      </dl>
      <p class="fee">{tidy(`Рэй стоит ${rub(PRICE)} в месяц, за неделю это ${rub(FEE)}. ${total > FEE ? `Он окупился, сверху осталось ${rub(total - FEE)}.` : 'С такими ответами он не окупился.'}`)}</p>
      {note.value && <details class="note"><summary>{tidy(note.value.kicker ?? '')}</summary><p>{tidy(note.value.text)}</p></details>}
    </div>
  );
}

/** Та самая цифра: сколько магазинов нужно, чтобы она изменилась. */
export function Scale() {
  const [shops, setShops] = useState(10000);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (touched) return;
    if (calm) { setShops(50000); return; }
    let frame = 0;
    const from = performance.now() + 900;
    const step = (t: number): void => {
      const p = Math.min(1, Math.max(0, (t - from) / 1800));
      setShops(Math.round((10000 + 40000 * (1 - (1 - p) ** 3)) / 1000) * 1000);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [touched]);
  const year = shops * PRICE * 12, digit = Math.floor(year / 1e9);
  // Миллиарды – в рамке, остальное рядом. Меньше миллиарда – прочерк, как в письме X5.
  const rest = digit ? String(year % 1e9).padStart(9, '0').replace(/(\d{3})(?=\d)/g, `$1${NB}`) : num(year);
  const pick = (n: number): void => { setTouched(true); setShops(n); };
  const bn = (n: number): string => n < 1e9 ? `${num(n / 1e6)}${NB}млн${NB}₽`
    : (n / 1e9).toLocaleString('ru-RU', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + `${NB}млрд${NB}₽`;
  return (
    <div class="card wide scale">
      <h2>{tidy('А какая цифра будет стоять здесь?')}</h2>
      <p class="digits" aria-label={`${bn(year)} в год`}><b key={digit} class={digit ? '' : 'blank'}>{digit || '_'}</b> {rest}{NB}₽</p>
      <label for="shops"><b>{num(shops)}</b> {tidy('магазинов с Рэем')}</label>
      <input id="shops" type="range" min="1000" max="100000" step="1000" value={shops} style={{ '--p': `${(shops - 1000) / 990}%` }}
        onPointerDown={() => setTouched(true)} onInput={e => pick(+e.currentTarget.value)} />
      <div class="marks">
        <button type="button" style="left:9.1%" onClick={() => pick(10000)}>{num(10000)}</button>
        <button type="button" style="left:49.5%" onClick={() => pick(50000)}>{num(50000)}</button>
      </div>
      <p class="muted">{tidy('Сегодня в «ОКОЛО» 10 000 магазинов, цель к 2033 году – 50 000.')}</p>
      <dl class="gains">
        <dt>Выручка в год</dt><dd>{bn(year)}</dd>
        <dt>{tidy('Расходы, 2 000 ₽ на магазин в месяц')}</dt><dd>−{NB}{bn(shops * COST * 12)}</dd>
        <dt class="sum">Остаётся</dt><dd class="sum">{bn(shops * (PRICE - COST) * 12)}</dd>
      </dl>
      <p class="muted">{tidy('До затрат на разработку и продажи. Расходы – моя оценка, её проверят первые магазины.')}</p>
    </div>
  );
}
