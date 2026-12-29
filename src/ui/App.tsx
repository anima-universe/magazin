import { useEffect, useRef } from 'preact/hooks';
import type { Message } from '../store.ts';
import { earned, gaps, life, messages, moment, note, product, shelfOpen, skipped, stage, waiting } from '../store.ts';
import { NB, rub, shortName, tidy } from '../format.ts';
import { GOODS } from '../engine/index.ts';
import { calm } from '../calm.ts';
import { play, skip } from '../story.tsx';
import { Product } from './Product.tsx';
import { Result, Scale } from './Result.tsx';
import { Shelf, Sprite } from './Shelf.tsx';
import { Storefront } from './Storefront.tsx';

const TELEGRAM = 'https://t.me/Uruk_Han';
/** Куда уходит заказ, который Рэй отправил сам. */
const AUTO: Record<number, string> = { 1: 'на среду', 2: 'на четверг', 4: 'на понедельник' };
const WEEK = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

/** Последнее действие было с клавиатуры. */
let keyboard = false;
const Paragraphs = ({ text }: { text: string }) => <>{text.split('\n\n').map(p => <p key={p}>{tidy(p)}</p>)}</>;

const Intro = () => (
  <>
    <h1>{tidy('Побудьте владельцем магазина')}</h1>
    <p class="lead">{tidy('Неделя маленького магазина за две минуты. Рэй, ИИ-управляющий, считает заказ, следит за сроками и пробует новинки. Решаете вы.')}</p>
  </>
);

/** Кнопки ответа. Кто идёт с клавиатуры, проживёт неделю одним Enter. */
function Answers({ list, pick }: { list: string[]; pick: (k: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (keyboard) box.current?.querySelector('button')?.focus({ preventScroll: true }); }, []);
  return (
    <div class={`answers${list.length === 1 ? ' one' : ''}`} ref={box}>
      {list.map((a, k) => <button type="button" key={a} onClick={() => pick(k)}>{tidy(a)}</button>)}
    </div>
  );
}

function Bubble({ m }: { m: Message }) {
  switch (m.kind) {
    case 'time': return <p class="time">{m.text}</p>;
    case 'typing': return <div class="card typing" aria-label="Рэй печатает"><i /><i /><i /></div>;
    case 'me': return <p class="me">{m.text}</p>;
    case 'evening': {
      const day = life.value.days[m.d];
      const gone = [...day.short].sort((a, b) => b.q - a.q).slice(0, 3).map(x => shortName(GOODS[x.i].name));
      return <p class="evening">Вечер: продали на{NB}<b>{rub(day.sales)}</b><br />{tidy(gone.length ? `Не хватило: ${gone.join(', ')}` : 'Товара хватило до закрытия')}
        {m.auto && <><br />{tidy(`Рэй сам заказал ${AUTO[m.d]}: ${rub(day.orderSum)}`)}</>}</p>;
    }
    case 'ray': return (
      <div class={`card${m.wide ? ' wide' : ''}`}>
        <Paragraphs text={m.text} />
        {m.extra}
        {m.answers && <Answers list={m.answers} pick={k => m.answer?.(k)} />}
        {m.note && <details class="note"><summary>Зачем это магазину</summary><p>{tidy(m.note.text)}</p></details>}
      </div>
    );
  }
}

const Contacts = () => (
  <div class="card wide end">
    <h2>{tidy('Вы ищете нового Рэя')}</h2>
    <p>{tidy('А он может работать в каждом магазине.')}</p>
    <p>{tidy('Этот магазин придуманный. Дальше нужны десять настоящих и три месяца: увидим, платят ли владельцы и растут ли продажи.')}</p>
    <div class="links">
      <a href={TELEGRAM}>{tidy('Написать Алихану в Telegram')}</a>
      <a href="aria.html">{tidy('Ролик: как ИИ ведёт мою компанию')}</a>
      <button type="button" onClick={() => void play()}>{tidy(skipped.value ? 'Прожить эту неделю' : 'Прожить неделю ещё раз')}</button>
    </div>
    <details class="note">
      <summary>Как это устроено</summary>
      <p>{tidy('Заказ считается по-настоящему: продажи за восемь недель по дням, запас на случай наплыва, остаток, срок годности, целые упаковки, привоз только по будням.')}</p>
      <p>{tidy('Магазин, цены и спрос придуманы. Реплики Рэя написаны заранее; в рабочей версии он отвечает на любые вопросы сам.')} <a href="https://github.com/anima-universe/magazin">Код открыт</a>.</p>
    </details>
  </div>
);

function Phone() {
  const chat = useRef<HTMLDivElement>(null), result = useRef<HTMLDivElement>(null);
  const list = messages.value, { d } = moment.value, at = stage.value, n = gaps.value;
  useEffect(() => {
    const box = chat.current;
    if (!box || at === 'start') return;
    const go = (): void => {
      // Сообщение выше экрана показываем с начала, остальное – с кнопками внизу.
      const last = box.lastElementChild as HTMLElement;
      const top = at === 'end' ? result.current!.offsetTop - 12 : Math.min(box.scrollHeight - box.clientHeight, last.offsetTop - 12);
      box.scrollTo({ top, behavior: calm ? 'auto' : 'smooth' });
    };
    const frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [list, at]);
  return (
    <section class="phone" aria-label="Переписка с Рэем">
      <header>
        <div class="top">
          <svg class="face" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#174bc7" /><path d="M9 17l2.4-6h17.2l2.4 6a3.6 3.6 0 0 1-7.3 0 3.6 3.6 0 0 1-7.4 0 3.6 3.6 0 0 1-7.3 0zM12 23v7h16v-7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" /></svg>
          <div class="name"><b>Рэй</b><span class={at === 'week' && earned.value ? 'role' : ''}>{tidy('ИИ-управляющий магазина')}</span>
            {at === 'week' && earned.value > 0 && <span class="cash">Заработали <b>{rub(earned.value)}</b></span>}</div>
          {at !== 'start' && (
            <button type="button" class="toshelf" onClick={() => { shelfOpen.value = true; }}>Полка{n > 0 && !waiting.value && <i>{n}</i>}</button>
          )}
        </div>
        <ol class="week" aria-hidden="true">{WEEK.map((w, k) => <li key={w} class={at === 'start' ? '' : at === 'end' || k < d ? 'done' : k === d ? 'now' : ''}>{w}</li>)}</ol>
      </header>
      <div class={`chat${at === 'start' ? ' first' : ''}`} ref={chat} role="log" aria-live="polite">
        {at === 'start' && (
          <div class="card wide hello">
            <Storefront />
            <div class="small"><Intro /></div>
            <p class="large">{tidy('Понедельник, без пяти девять. Рэй уже посчитал заказ.')}</p>
            <div class="answers one"><button type="button" onClick={() => void play()}>Открыть магазин</button></div>
            <button type="button" class="skip" onClick={skip}>Сразу к{NB}итогу</button>
            <p class="muted">{tidy('Магазин придуманный, расчёт настоящий.')}</p>
          </div>
        )}
        {list.map(m => <Bubble key={m.id} m={m} />)}
        {at === 'end' && <div class="finish" ref={result}><Result /><Scale /><Contacts /></div>}
      </div>
      {shelfOpen.value && (
        <div class="veil onlysmall" onClick={e => { if (e.target === e.currentTarget) shelfOpen.value = false; }}>
          <div class="sheet"><button type="button" class="x" aria-label="Закрыть" onClick={() => { shelfOpen.value = false; }}>×</button><Shelf /></div>
        </div>
      )}
      {product.value !== null && <Product />}
    </section>
  );
}

/** Слева на компьютере: зачем нужен шаг, который сейчас на экране. */
const Story = () => (
  <aside class="story">
    {stage.value === 'start' || !note.value ? <Intro /> : (
      <div key={note.value.title} class="fade"><span class="kicker">{tidy(note.value.kicker ?? 'Зачем это магазину')}</span><h2>{tidy(note.value.title)}</h2><p>{tidy(note.value.text)}</p></div>
    )}
    <p class="author">Сделал <b>Алихан Урумов</b><br /><a href={TELEGRAM}>Telegram @Uruk_Han</a><br /><a href="aria.html">{tidy('Ролик: как ИИ ведёт мою компанию')}</a></p>
  </aside>
);

const Side = () => (
  <aside class="side">
    <div class="money"><span>{tidy('Заработали с понедельника')}</span><b>{rub(stage.value === 'start' ? 0 : earned.value)}</b></div>
    <Shelf />
  </aside>
);

export function App() {
  useEffect(() => {
    const down = (e: KeyboardEvent): void => {
      keyboard = true;
      if (e.key !== 'Escape') return;
      if (product.value !== null) product.value = null; else shelfOpen.value = false;
    };
    const point = (): void => { keyboard = false; };
    addEventListener('keydown', down);
    addEventListener('pointerdown', point);
    return () => { removeEventListener('keydown', down); removeEventListener('pointerdown', point); };
  }, []);
  return <><Sprite /><main><Story /><Phone /><Side /></main></>;
}
