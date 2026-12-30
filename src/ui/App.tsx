import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import type { Message } from '../store.ts';
import {
  earned,
  gaps,
  life,
  messages,
  moment,
  note,
  product,
  shelfOpen,
  skipped,
  stage,
  waiting,
} from '../store.ts';
import { NB, rub, shortName, tidy } from '../format.ts';
import { GOODS } from '../engine/index.ts';
import { calm } from '../calm.ts';
import { play } from '../story.tsx';
import { Statistics } from './Statistics.tsx';
import { Product } from './Product.tsx';
import { Result, Scale } from './Result.tsx';
import { Shelf, Sprite } from './Shelf.tsx';
import { Avatar, Brand, Mark, Welcome } from './Welcome.tsx';
import { Composer, Conversation, Header } from './Chat.tsx';
import { GoodsList } from './Shop.tsx';
import { cancel, consulting, navigate, owner, panel, quote, resetTalk, screen } from '../ray/dialogue.ts';
import { DAYS } from '../engine/index.ts';
import { Business, IdeaButton, TELEGRAM } from './Business.tsx';

/** Куда уходит заказ, который Рэй отправил сам. */
const AUTO: Record<number, string> = { 1: 'на среду', 2: 'на четверг', 4: 'на понедельник' };
const WEEK = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

/** Последнее действие было с клавиатуры. */
let keyboard = false;
const Paragraphs = ({ text }: { text: string }) => (
  <>
    {text.split('\n\n').map(p => (
      <p key={p}>{tidy(p)}</p>
    ))}
  </>
);

const Intro = () => (
  <>
    <h1>{tidy('Побудьте владельцем магазина')}</h1>
    <p class="lead">
      {tidy(
        'Неделя маленького магазина за две минуты. Рэй, ИИ-управляющий, считает заказ, следит за сроками и пробует новинки. Решаете вы.'
      )}
    </p>
  </>
);

/** Кнопки ответа. Кто идёт с клавиатуры, проживёт неделю одним Enter. */
function Answers({ list, pick }: { list: string[]; pick: (k: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (keyboard && !document.activeElement?.matches('input,textarea') && !document.querySelector('.sheet'))
      box.current?.querySelector('button')?.focus({ preventScroll: true });
  }, []);
  return (
    <div class={`answers${list.length === 1 ? ' one' : ''}`} ref={box}>
      {list.map((a, k) => (
        <button type="button" key={a} onClick={() => pick(k)}>
          {tidy(a)}
        </button>
      ))}
    </div>
  );
}

function Bubble({ m }: { m: Message }) {
  switch (m.kind) {
    case 'time':
      return <p class="time">{m.text}</p>;
    case 'typing':
      return (
        <div class="card typing" aria-label="Рэй печатает">
          <i />
          <i />
          <i />
        </div>
      );
    case 'me':
      return <p class="me">{m.text}</p>;
    case 'evening': {
      const day = life.value.days[m.d];
      const gone = [...day.short]
        .sort((a, b) => b.q - a.q)
        .slice(0, 3)
        .map(x => shortName(GOODS[x.i].name));
      return (
        <p class="evening">
          Вечер: продали на{NB}
          <b>{rub(day.sales)}</b>
          <br />
          {tidy(gone.length ? `Не хватило: ${gone.join(', ')}` : 'Товара хватило до закрытия')}
          {m.auto && (
            <>
              <br />
              {tidy(`Рэй сам заказал ${AUTO[m.d]}: ${rub(day.orderSum)}`)}
            </>
          )}
        </p>
      );
    }
    case 'ray':
      return (
        <div class={`card${m.wide ? ' wide' : ''}`}>
          <Paragraphs text={m.text} />
          {m.extra}
          {m.answers && <Answers list={m.answers} pick={k => m.answer?.(k)} />}
          {m.note && (
            <details class="note">
              <summary>Зачем это магазину</summary>
              <p>{tidy(m.note.text)}</p>
            </details>
          )}
        </div>
      );
  }
}

const Contacts = () => (
  <div class="card wide end">
    <h2>Первые десять магазинов</h2>
    <p>
      {tidy(
        'Я Алихан Урумов, основатель Amavie. За три месяца хочу проверить, окупится ли Рэй в каждом магазине и кто из владельцев заплатит за следующий месяц.'
      )}
    </p>
    <div class="links">
      <IdeaButton label="План запуска с X5" />
      <IdeaButton page="network" label="К другим магазинам" />
      <IdeaButton page="shift" label="Смена управляющего" />
      <a href={TELEGRAM}>{tidy('Написать Алихану в Telegram')}</a>
      <button type="button" onClick={() => navigate('buyer')}>
        Зайти покупателем
      </button>
      <a href="aria.html">{tidy('Ролик: как ИИ ведёт мою компанию')}</a>
      <button
        type="button"
        onClick={() => {
          resetTalk();
          void play();
        }}
      >
        {tidy(skipped.value ? 'Прожить эту неделю' : 'Прожить неделю ещё раз')}
      </button>
    </div>
    <details class="note">
      <summary>Как это устроено</summary>
      <p>
        {tidy(
          'Для заказа беру продажи за восемь недель, остаток и сроки годности. Добавляю запас, округляю до целых упаковок и учитываю график поставок.'
        )}
      </p>
      <p>
        {tidy(
          'Магазин, цены и спрос придуманы. У недели есть сценарий. На вопросы отвечает DeepSeek с данными расчёта. Если связь прервётся, останутся локальные подсказки.'
        )}{' '}
        <a href="https://github.com/anima-universe/magazin">Код открыт</a>.
      </p>
    </details>
  </div>
);

function Phone() {
  const saved = useRef<number | null>(null);
  const chat = useRef<HTMLDivElement>(null),
    result = useRef<HTMLDivElement>(null);
  const shop = screen.value === 'buyer',
    talk = shop || consulting.value;
  const list = messages.value,
    { d } = moment.value,
    at = stage.value,
    n = gaps.value;
  // Событие scroll может прийти уже после скрытия итогов. Запоминаем позицию в момент перехода.
  const rememberResults = () => {
    if (!talk && at === 'end' && chat.current) saved.current = chat.current.scrollTop;
  };
  useLayoutEffect(() => {
    const box = chat.current;
    if (!box || talk || at === 'start') return;
    if (saved.current !== null && at === 'end') {
      box.scrollTop = saved.current;
      saved.current = null;
      return;
    }
    const go = (): void => {
      // Сообщение выше экрана показываем с начала, остальное – с кнопками внизу.
      const last = box.lastElementChild as HTMLElement;
      if (!last) return;
      const top =
        at === 'end'
          ? result.current!.offsetTop - 12
          : Math.min(box.scrollHeight - box.clientHeight, last.offsetTop - 12);
      const action = last.querySelector('.answers');
      const target = action
        ? Math.max(
            top,
            action.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom + box.scrollTop + 12
          )
        : top;
      box.scrollTo({ top: target, behavior: calm ? 'auto' : 'smooth' });
    };
    const frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [list, at, talk]);
  return (
    <section class="phone" aria-label="Переписка с Рэем">
      <header>
        {talk ? (
          <Header />
        ) : (
          <div class="top">
            <button type="button" class="back" aria-label="На главную" onClick={() => navigate('door')}>
              <Mark name="back" />
            </button>
            <Avatar />
            <div class="name">
              <b>Рэй</b>
              <span class={at === 'week' && earned.value ? 'role' : ''}>{tidy('ИИ-управляющий')}</span>
              {at === 'week' && earned.value > 0 && (
                <span class="cash">
                  Доход <b>{rub(earned.value)}</b>
                </span>
              )}
            </div>
            <button
              type="button"
              class="look"
              aria-label="Зайти покупателем"
              title="Зайти покупателем"
              onClick={() => navigate('buyer')}
            >
              <Mark name="bag" />
            </button>
            <button
              type="button"
              class="toshelf"
              onClick={() => {
                shelfOpen.value = true;
              }}
            >
              Полка{n > 0 && !waiting.value && <i>{n}</i>}
            </button>
          </div>
        )}
        {!shop && (
          <ol class="week" aria-label="Неделя">
            {WEEK.map((w, k) => (
              <li
                key={w}
                aria-current={k === d ? 'step' : undefined}
                class={at === 'end' || k < d ? 'done' : k === d ? 'now' : ''}
              >
                {w}
              </li>
            ))}
          </ol>
        )}
      </header>
      {talk && <Conversation />}
      {!shop && (
        <div class="chat" hidden={talk} ref={chat} role="log" aria-live="polite">
          {list.map(m => (
            <Bubble key={m.id} m={m} />
          ))}
          {at === 'end' && (
            <div class="finish" ref={result}>
              <Result />
              <Statistics />
              <Scale />
              <Contacts />
            </div>
          )}
        </div>
      )}
      {!talk && owner.value.length > 0 && (
        <button
          type="button"
          class="previous"
          onClick={() => {
            rememberResults();
            consulting.value = true;
          }}
        >
          <Mark name="chat" size={16} />К вопросам Рэю
        </button>
      )}
      <Composer beforeSend={rememberResults} />
      {panel.value && (
        <div
          class="veil"
          onClick={e => {
            if (e.target === e.currentTarget) panel.value = null;
          }}
        >
          <div
            class="sheet basket"
            role="dialog"
            aria-modal="true"
            aria-label={panel.value === 'cart' ? 'Корзина' : 'Витрина'}
            key={panel.value}
          >
            <button type="button" class="x" aria-label="Закрыть" onClick={() => (panel.value = null)}>
              ×
            </button>
            <GoodsList cart={panel.value === 'cart'} />
          </div>
        </div>
      )}
      {shelfOpen.value && (
        <div
          class="veil onlysmall"
          onClick={e => {
            if (e.target === e.currentTarget) shelfOpen.value = false;
          }}
        >
          <div class="sheet" role="dialog" aria-label="Полка" aria-modal="true">
            <button
              type="button"
              class="x"
              aria-label="Закрыть"
              onClick={() => {
                shelfOpen.value = false;
              }}
            >
              ×
            </button>
            <Shelf />
          </div>
        </div>
      )}
      {product.value !== null && <Product />}
    </section>
  );
}

/** Слева на компьютере: зачем нужен шаг, который сейчас на экране. */
const Story = () => (
  <aside class="story">
    <button class="home" type="button" onClick={() => navigate('door')}>
      <Brand />
    </button>
    <div class="eyebrow">
      {DAYS[moment.value.d]} · {screen.value === 'buyer' ? 'Витрина' : 'Магазин'}
    </div>
    {screen.value === 'buyer' ? (
      <div class="fade">
        <span class="kicker">Для покупателей</span>
        <h2>Покупки в вашем ритме</h2>
        <p>
          Назовите блюдо и бюджет. Если чего-то не хочется, просто скажите. В корзину попадёт только то, что вы
          добавите сами.
        </p>
      </div>
    ) : stage.value === 'start' || !note.value ? (
      <Intro />
    ) : (
      <div key={note.value.title} class="fade">
        <span class="kicker">{tidy(note.value.kicker ?? 'Зачем это магазину')}</span>
        <h2>{tidy(note.value.title)}</h2>
        <p>{tidy(note.value.text)}</p>
      </div>
    )}
    <button
      type="button"
      class="secondary change"
      onClick={() => {
        if (screen.value === 'buyer' && stage.value === 'start') {
          navigate('owner');
          void play();
        } else navigate(screen.value === 'buyer' ? 'owner' : 'buyer');
      }}
    >
      <Mark name={screen.value === 'buyer' ? 'store' : 'bag'} size={18} />
      {screen.value === 'buyer' ? 'Стать владельцем' : 'Зайти покупателем'}
    </button>
    <p class="author">
      Сделал <b>Алихан Урумов</b>
      <br />
      <a href={TELEGRAM}>Telegram @Uruk_Han</a>
      <br />
      <a href="aria.html">{tidy('Ролик: как ИИ ведёт мою компанию')}</a>
    </p>
  </aside>
);

const Side = () =>
  screen.value === 'buyer' ? (
    <aside class="side retail">
      <GoodsList />
    </aside>
  ) : (
    <aside class="side">
      <div class="money">
        <span>{tidy('Доход до аренды и зарплат')}</span>
        <b>{rub(stage.value === 'start' ? 0 : earned.value)}</b>
      </div>
      <Shelf />
    </aside>
  );

export function App() {
  useEffect(() => {
    const down = (e: KeyboardEvent): void => {
      keyboard = true;
      if (e.key !== 'Escape' || document.querySelector('.brief-modal[open]')) return;
      if (product.value !== null) {
        product.value = null;
        return;
      }
      if (shelfOpen.value) {
        shelfOpen.value = false;
        return;
      }
      if (panel.value) {
        panel.value = null;
        return;
      }
      if (quote.value) {
        quote.value = '';
        return;
      }
      if (consulting.value && screen.value === 'owner') {
        cancel();
        consulting.value = false;
        return;
      }
      if (screen.value !== 'door') navigate('door');
    };
    const point = (): void => {
      keyboard = false;
    };
    addEventListener('keydown', down);
    addEventListener('pointerdown', point);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('pointerdown', point);
    };
  }, []);
  useEffect(() => {
    const vv = window.visualViewport;
    const sync = () => {
      if (vv && vv.scale === 1) {
        document.documentElement.style.setProperty('--viewport', vv.height + 'px');
        if (document.activeElement?.tagName === 'TEXTAREA' && vv.offsetTop > 0) window.scrollTo(0, 0);
      }
    };
    sync();
    vv?.addEventListener('resize', sync);
    return () => vv?.removeEventListener('resize', sync);
  }, []);
  useEffect(() => {
    if (product.value === null && !shelfOpen.value && !panel.value) return;
    const previous = document.activeElement as HTMLElement | null;
    const el = Array.from(document.querySelectorAll<HTMLElement>('.sheet')).at(-1);
    el?.querySelector<HTMLButtonElement>('.x')?.focus({ preventScroll: true });
    const trap = (e: KeyboardEvent) => {
      if (!el || e.key !== 'Tab') return;
      const all = el.querySelectorAll<HTMLElement>('button:not([disabled]),input,a[href],summary');
      if (!all.length) return;
      if (e.shiftKey && document.activeElement === all[0]) {
        e.preventDefault();
        all[all.length - 1].focus();
      } else if (!e.shiftKey && document.activeElement === all[all.length - 1]) {
        e.preventDefault();
        all[0].focus();
      }
    };
    document.addEventListener('keydown', trap);
    return () => {
      document.removeEventListener('keydown', trap);
      previous?.focus({ preventScroll: true });
    };
  }, [product.value, shelfOpen.value, panel.value]);
  if (screen.value === 'door')
    return (
      <>
        <Welcome />
        <Business />
      </>
    );
  return (
    <>
      <Business />
      <Sprite />
      <main>
        <Story />
        <Phone key={screen.value} />
        <Side />
      </main>
    </>
  );
}
