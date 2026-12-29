import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import {
  basket,
  cancel,
  consulting,
  contextText,
  message,
  navigate,
  panel,
  quote,
  screen,
  send,
  shopTime,
  status,
  thread,
} from '../ray/dialogue.ts';
import { MAX_INPUT, money, sumCart } from '../ray/shop.ts';
import { product } from '../store.ts';
import { Avatar, Mark, Portrait } from './Welcome.tsx';
import { Selection } from './Shop.tsx';

export function Composer({ beforeSend }: { beforeSend: () => void }) {
  const box = useRef<HTMLTextAreaElement>(null),
    [info, showInfo] = useState(false);
  const input = message.value,
    busy = !!status.value;
  useLayoutEffect(() => {
    const el = box.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = Math.min(el.scrollHeight, 116) + 'px';
    }
  }, [input]);
  useEffect(() => {
    if (quote.value) box.current?.focus();
  }, [quote.value]);
  const submit = () => {
    if (busy || !input.trim()) return;
    beforeSend();
    void send();
  };
  return (
    <form
      class="compose"
      onSubmit={e => {
        e.preventDefault();
        submit();
      }}
    >
      {info && (
        <div class="notice">
          Это демонстрация. Рэй использует DeepSeek через DeepInfra. Для ответа передаются вопрос, несколько реплик
          и данные вымышленного магазина. Не присылайте личные данные. При сбое доступен расчёт на устройстве.
        </div>
      )}
      {quote.value && (
        <div class="quoted">
          <span>{quote.value}</span>
          <button aria-label="Убрать цитату" type="button" onClick={() => (quote.value = '')}>
            <Mark name="close" size={18} />
          </button>
        </div>
      )}
      <div class="compose-inner">
        <button
          type="button"
          class="info"
          aria-label="Как работает разговор"
          aria-expanded={info}
          onClick={() => showInfo(!info)}
        >
          <Mark name="info" />
        </button>
        <textarea
          rows={1}
          placeholder={screen.value === 'buyer' ? 'Что вам подобрать?' : 'Спросить Рэя…'}
          aria-label="Сообщение Рэю"
          value={input}
          enterkeyhint="send"
          ref={box}
          maxLength={MAX_INPUT}
          onInput={e => {
            message.value = e.currentTarget.value;
          }}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
              e.preventDefault();
              submit();
            }
          }}
        />
        {busy ? (
          <button type="button" class="send-btn" aria-label="Остановить ответ" onClick={cancel}>
            <span />
          </button>
        ) : (
          <button type="submit" class="send-btn" aria-label="Отправить сообщение" disabled={!input.trim()}>
            <Mark name="send" />
          </button>
        )}
      </div>
      {input.length > MAX_INPUT - 55 && (
        <small class="length">
          {input.length} / {MAX_INPUT}
        </small>
      )}
    </form>
  );
}

export function Header() {
  const shop = screen.value === 'buyer',
    busy = status.value;
  const back = () => {
    if (shop) navigate('door');
    else {
      cancel();
      consulting.value = false;
      quote.value = '';
    }
  };
  return (
    <div class="top room-header">
      <button class="back" type="button" aria-label={shop ? 'На главную' : 'Вернуться к решению'} onClick={back}>
        <Mark name="back" />
      </button>
      <Avatar />
      <div class="name">
        <b>Рэй</b>
        <span>
          {busy === 'typing'
            ? 'печатает…'
            : busy === 'checking'
              ? 'сверяю…'
              : shop
                ? 'ИИ-помощник'
                : 'ИИ-управляющий'}
        </span>
      </div>
      {shop ? (
        <>
          <button class="look" aria-label="Витрина" type="button" onClick={() => (panel.value = 'catalog')}>
            <Mark name="store" />
          </button>
          <button type="button" aria-label="Корзина" class="bag" onClick={() => (panel.value = 'cart')}>
            <Mark name="bag" size={19} />
            {basket.value.length ? money(sumCart(shopTime.value!, basket.value)) : 'Корзина'}
          </button>
        </>
      ) : (
        <button type="button" onClick={back} class="toshelf return">
          К неделе
        </button>
      )}
    </div>
  );
}

export function Conversation() {
  const shop = screen.value === 'buyer',
    list = thread().value,
    phase = status.value;
  const log = useRef<HTMLDivElement>(null);
  const hand = useRef<{ x: number; y: number; offset: number } | null>(null);
  const [unread, setUnread] = useState(false);
  function jump(force = false) {
    const e = log.current;
    if (!e || !e.lastElementChild) return;
    const tail = e.lastElementChild as HTMLElement;
    if (force || tail.offsetTop - e.scrollTop - e.clientHeight < 110) {
      e.scrollTop = Math.min(tail.offsetTop - 8, e.scrollHeight - e.clientHeight);
      setUnread(false);
    } else setUnread(true);
  }
  useLayoutEffect(() => {
    jump(true);
    const el = log.current;
    if (!el) return;
    const resize = new ResizeObserver(() => {
      if (!unread && document.activeElement?.tagName === 'TEXTAREA') jump(true);
    });
    resize.observe(el);
    return () => resize.disconnect();
  }, []);
  useLayoutEffect(() => {
    jump(!!list.at(-1)?.me);
  }, [list, phase]);
  const reply = (text: string) => {
    quote.value = text.slice(0, 240);
  };
  return (
    <>
      <div
        ref={log}
        class="chat dialogue"
        role="log"
        aria-live="polite"
        onScroll={e => {
          const b = e.currentTarget;
          if (b.scrollTop + b.clientHeight > b.scrollHeight - 60) setUnread(false);
        }}
      >
        {shop ? (
          <>
            <Portrait />
            <div class="card greet">
              Добро пожаловать в «Садовую». Я Рэй, помогу выбрать продукты. Что вам подобрать?
            </div>
            <p class="privacy">
              Демомагазин · Ответы ИИ могут содержать ошибки.
              <br />
              Пишите без личных данных.
            </p>
          </>
        ) : (
          <div class="brief">
            <span class="kicker">Сейчас в магазине</span>
            <p>{contextText()}</p>
            <small>Можно уточнить расчёт. Решение останется за вами.</small>
          </div>
        )}
        {list.map(m =>
          m.cancelled ? (
            <p class="time" key={m.id}>
              {m.text}
            </p>
          ) : (
            <article
              class={m.me ? 'me' : 'card response'}
              key={m.id}
              onTouchStart={e => {
                const t = e.touches[0];
                hand.current = { x: t.clientX, y: t.clientY, offset: 0 };
              }}
              onTouchMove={e => {
                const h = hand.current;
                if (!h) return;
                const t = e.touches[0];
                const dx = t.clientX - h.x;
                h.offset = Math.abs(t.clientY - h.y) < 22 ? Math.min(64, Math.max(0, dx)) : 0;
                e.currentTarget.style.translate = h.offset + 'px 0';
              }}
              onTouchEnd={e => {
                if (hand.current && hand.current.offset > 42) reply(m.text);
                hand.current = null;
                e.currentTarget.style.translate = '';
              }}
              onTouchCancel={e => {
                hand.current = null;
                e.currentTarget.style.translate = '';
              }}
            >
              {m.quote && <blockquote>{m.quote}</blockquote>}
              <p>{m.text}</p>
              {!m.me && (
                <>
                  {m.detail && (
                    <section class="receipt">
                      <span class="kicker">{m.detail.title}</span>
                      <dl class="gains">
                        {m.detail.rows.map(([label, value]) => [
                          <dt key={label}>{label}</dt>,
                          <dd key={label + '-v'}>{value}</dd>,
                        ])}
                      </dl>
                    </section>
                  )}
                  {shop && m.items && <Selection items={m.items} />}
                  <div class="response-tools">
                    {m.source === 'offline' ? (
                      <small>Ответ на устройстве · ИИ недоступен</small>
                    ) : m.product !== undefined && !shop ? (
                      <button
                        type="button"
                        onClick={() => {
                          product.value = m.product!;
                        }}
                      >
                        Открыть товар
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      aria-label="Ответить с цитатой"
                      title="Ответить с цитатой"
                      onClick={() => reply(m.text)}
                    >
                      <Mark name="reply" size={17} />
                    </button>
                  </div>
                </>
              )}
            </article>
          )
        )}
        {phase && (
          <div class="card typing" role="status">
            <i />
            <i />
            <i />
            <span>
              {phase === 'typing' ? 'Рэй печатает' : phase === 'checking' ? 'Сверяю с магазином' : 'Отправляю…'}
            </span>
          </div>
        )}
      </div>
      {unread && (
        <button type="button" class="latest" onClick={() => jump(true)}>
          К ответу ↓
        </button>
      )}
    </>
  );
}
