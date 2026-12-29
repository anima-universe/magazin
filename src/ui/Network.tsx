import { signal } from '@preact/signals';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ALL_YES } from '../engine/index.ts';
import { trial } from '../business.ts';
import { choice, stage, repeatTrial, skipped } from '../store.ts';
import { FEE } from '../ray/shop.ts';
import { MAX_DEMAND, SCALES, fillRemaining, overview, planTotals, review, stores } from '../network.ts';
import type { Scale, Review, Edit, Plan } from '../network.ts';
import { num, rub, signed, plural, tidy } from '../format.ts';
import { Range } from './Economics.tsx';

const short = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const digit = (i: number) => String(i).padStart(2, '0');
const tone = (n: number) => (Math.round(n) < 0 ? 'minus' : Math.round(n) > 0 ? 'plus' : '');
const boxes = (n: number) => num(n) + ' ' + plural(n, 'коробку', 'коробки', 'коробок');
const verdict = (r: Review) =>
  !r.available
    ? 'Без пробной партии'
    : r.buy === true
      ? 'В плане · 1 коробка'
      : r.buy === false
        ? 'Решено пропустить'
        : r.recommend
          ? 'Взять коробку'
          : r.extra
            ? 'Подождать'
            : 'Хватит остатка';

function Trend({ daily, covered, count }: { daily: number[]; covered: number[]; count: number }) {
  const [day, select] = useState(6);
  const high = Math.max(0, ...daily),
    low = Math.min(0, ...daily);
  const y = (n: number) => 5 + (60 * (high - n)) / (high - low || 1);
  const x = (i: number) => i * 50;
  const points = daily.map((v, i) => x(i) + ',' + y(v)).join(' ');
  return (
    <div class="performance chart">
      <div class="kicker">
        После оплаты Рэя · {day === 6 ? 'за неделю' : day === 0 ? 'за пн' : 'с пн по ' + short[day]}
      </div>
      <strong aria-live="polite">{signed(daily[day])}</strong>
      <small>
        {count === 1
          ? covered[day]
            ? 'Подписка за этот период окупилась'
            : 'Подписка за этот период не окупилась'
          : `Подписку окупили ${covered[day]} из ${count} магазинов`}
      </small>
      <div class="plot">
        <svg viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="daily-shade" x2="0" y2="1">
              <stop stop-color="#f8d88a" stop-opacity=".4" />
              <stop offset="1" stop-color="#f8d88a" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path d={'M0 ' + y(0) + 'H300'} stroke="#ffffff75" stroke-dasharray="3 5" />
          <polygon points={points + ' 300,70 0,70'} fill="url(#daily-shade)" />
          <polyline
            pathLength={1}
            points={points}
            stroke="#ffd799"
            stroke-width="2.5"
            stroke-linejoin="round"
            fill="none"
          />
          {daily.map((v, i) => (
            <circle cx={x(i)} cy={y(v)} r={i === day ? 4 : 2} fill="#ffda8b" key={i} />
          ))}
        </svg>
        <div class="trend-days" role="group" aria-label="Накопленная разница по дням">
          {short.map((d, i) => (
            <button
              type="button"
              aria-pressed={i === day}
              key={d}
              onClick={() => select(i)}
              aria-label={d + ' · ' + signed(daily[i])}
            >
              {d}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Earnings({ data, custom }: { data: ReturnType<typeof overview>; custom: boolean }) {
  return (
    <details class="summary-link">
      <summary>Продажи и списания за неделю</summary>
      <dl class="desk-math">
        <dt>Продажи</dt>
        <dd>{rub(data.sales)}</dd>
        <dt>Списания</dt>
        <dd>{rub(data.writeOff)}</dd>
        <dt>Заработали</dt>
        <dd>{rub(data.earned)}</dd>
        <dt>Базовый автозаказ</dt>
        <dd>{rub(data.base)}</dd>
        <dt>Прибавка</dt>
        <dd>{signed(data.gain)}</dd>
        <dt>Оплата Рэя</dt>
        <dd>{signed(-data.fee)}</dd>
        <dt>Итого за неделю</dt>
        <dd class={tone(data.net)}>{signed(data.net)}</dd>
      </dl>
      <small>
        Заработок уже учитывает закупку проданного и списания. Сравниваем с базовым автозаказом при том же спросе.
        Подписку распределяем по дням. В воскресенье учитываем товары с истекающим сроком.
      </small>
      <small class="smallprint">
        {custom ? 'В «Садовой» учтены ваши решения за неделю.' : 'Все магазины следуют советам Рэя.'} Модель одна,
        спрос в каждой точке свой. Итоги округляем после сложения.
      </small>
    </details>
  );
}

function Team({ row }: { row: Review }) {
  const { shop, estimate, demand, extra, remaining, revenue, difference, breakEven, margin } = row;
  const discountPrice = trial.price * 0.9;
  const volume = Math.ceil(row.purchase / discountPrice);
  const fromShelf = Math.min(demand, shop.left);
  const steps = [
    [
      'Продавец',
      `С четверга по воскресенье купили ${shop.sold} из ${shop.supplied} уп. Продажи по дням — ${shop.receipts.join(', ')}.`,
    ],
    [
      'Контролёр',
      `Сверил приход с продажами. На полке ${shop.left} уп. Срок годности партии ${trial.life} дней. ${shop.left ? 'За неделю списания по сроку не ожидаются.' : 'Партия распродана, часть спроса могла остаться незамеченной.'}`,
    ],
    [
      'Аналитик',
      `По темпу за четыре дня ожидаю ${estimate} уп. за семь дней. ${estimate !== demand ? 'Вы изменили спрос до ' + demand + ' уп.' : 'Четырёх дней мало для точного прогноза.'}`,
    ],
    [
      'Закупщик',
      !extra
        ? 'Пока хватит запаса. С новой коробкой продадим столько же.'
        : `${fromShelf ? 'С полки возьмут ' + fromShelf + ' уп. ' : 'На полке пусто. '}Из новой коробки продадим до ${extra} уп.${demand > shop.left + trial.pack ? ' Даже с ней спрос может превысить запас.' : ''}`,
    ],
    [
      'Маркетолог',
      `При цене ${rub(trial.price)} закупку покроют ${breakEven} продаж. При скидке 10 % понадобится ${volume}. Рост спроса от скидки пока не доказан.`,
    ],
    [
      'Финансист',
      extra === 0
        ? `Вся коробка останется на полке. Ещё ${rub(row.purchase)} будут вложены в запасы, дополнительной выручки за неделю не ожидаю.`
        : `Дополнительная выручка ${rub(revenue)}, после закупки ${signed(difference)}. Маржа на проданном ${rub(margin)}. ${remaining ? 'Из новой коробки останется ' + remaining + ' уп.' : 'Коробку выкупят целиком.'}`,
    ],
  ];
  return (
    <details class="team-report">
      <summary>Как работала команда Рэя</summary>
      <small>Шесть проверок по данным симуляции. Расчёты выполняются в браузере.</small>
      <ol>
        {steps.map(([role, detail], i) => (
          <li key={role} style={{ '--n': i }}>
            <b>{role}</b>
            <p>{tidy(detail)}</p>
          </li>
        ))}
      </ol>
    </details>
  );
}

function Branch({
  row,
  update,
  back,
  plan,
  custom,
}: {
  row: Review;
  update: (value: Edit) => void;
  back: () => void;
  plan: () => void;
  custom: boolean;
}) {
  const { shop, available, demand, estimate, extra, recommend, buy, breakEven, difference } = row;
  const note = !available
    ? 'На этой неделе вы не брали пробную партию. Для повторного заказа пока нет продаж.'
    : !extra
      ? `По прогнозу за неделю купят ${demand} уп. На полке уже есть ${shop.left}.`
      : `Из новой коробки могут купить ${extra} из ${trial.pack} уп. Для возврата стоимости за неделю нужно продать ${breakEven}.`;
  return (
    <div class="branch-body">
      <div class="branch-top">
        <button type="button" onClick={back}>
          ‹ К магазинам
        </button>
        <span>Магазин {digit(shop.id)} · разбор</span>
      </div>
      <div class="spread branch-title">
        <h2>{shop.name}</h2>
        <b class={tone(shop.net)}>{signed(shop.net)}</b>
      </div>
      <details class="branch-receipt">
        <summary>Откуда эта сумма за неделю</summary>
        <dl class="desk-math">
          <dt>Продажи</dt>
          <dd>{rub(shop.sales)}</dd>
          <dt>Списания</dt>
          <dd>{rub(shop.writeOff)}</dd>
          <dt>Заработок</dt>
          <dd>{rub(shop.earned)}</dd>
          <dt>С базовым заказом</dt>
          <dd>{rub(shop.base)}</dd>
          <dt>Разница до подписки</dt>
          <dd>{signed(shop.gain)}</dd>
        </dl>
        <p>
          {tidy(
            `Против базового заказа при том же спросе. Изменение маржи на проданных товарах ${signed(shop.marginChange)}. Эффект от изменения списаний ${signed(shop.saved)}. Плата за неделю ${rub(FEE)}.`
          )}
        </p>
        {custom && <small>Здесь учтены ваши решения за неделю в «Садовой».</small>}
      </details>
      <div class="case-lead" aria-live="polite">
        <span class="avatar">
          <img src="./ray.svg#portrait" alt="Рэй" />
        </span>
        <div>
          <h3>
            {!available
              ? 'Сырники не заказывали'
              : recommend
                ? 'Возьмём ещё коробку сырников'
                : 'Сырники пока не берём'}
          </h3>
          <p>{tidy(note)}</p>
        </div>
      </div>
      {available && (
        <>
          <div class="inventory" aria-hidden="true">
            {Array.from({ length: shop.supplied }, (_, i) => (
              <i key={i} class={i < shop.sold ? 'taken' : ''} />
            ))}
          </div>
          <div class="spread branch-price">
            <span>
              Купили {shop.sold} из {shop.supplied}
            </span>
            <span>Осталось {shop.left}</span>
          </div>
          <div class="forecast">
            <Range
              label="Спрос на 7 дней"
              unit={demand + ' уп.'}
              value={demand}
              max={MAX_DEMAND}
              onChange={n => update({ demand: n })}
            />
            {demand !== estimate ? (
              <button type="button" class="restore-demand" onClick={() => update({})}>
                Вернуть прогноз Рэя · {estimate} уп.
              </button>
            ) : (
              <small>Измените спрос и проверьте совет Рэя.</small>
            )}
          </div>
          <dl class="desk-math" aria-live="polite">
            <dt>Дополнительно продадим</dt>
            <dd>{extra} уп.</dd>
            <dt>Выручка от новой коробки</dt>
            <dd>{rub(row.revenue)}</dd>
            <dt>Цена коробки</dt>
            <dd>{signed(-row.purchase)}</dd>
            <dt>После закупки</dt>
            <dd class={tone(difference)}>{signed(difference)}</dd>
          </dl>
          <small>
            Из дополнительной выручки за неделю вычли цену всей коробки. Непроданные упаковки остаются на полке.
          </small>
          <Team row={row} />
          <div class="branch-actions">
            {[false, true].map(order => (
              <button
                type="button"
                key={String(order)}
                aria-pressed={buy === order}
                class={(buy ?? recommend) === order ? 'lead' : ''}
                onClick={() => update({ demand, buy: order })}
              >
                {buy === order ? '✓ ' : ''}
                {order ? 'Взять коробку' : 'Пропустить'}
              </button>
            ))}
          </div>
          <small role="status">
            {buy === undefined
              ? 'Выберите вариант для учебного плана. Ничего не отправляем.'
              : buy
                ? 'В плане одна коробка на ' + rub(row.purchase) + '.'
                : 'Повторный заказ пропущен.'}
          </small>
        </>
      )}
      <button type="button" class="desk-link" onClick={plan}>
        К плану закупок →
      </button>
    </div>
  );
}

function Procurement({
  rows,
  close,
  fill,
  reset,
  show,
}: {
  rows: Review[];
  close: () => void;
  fill: () => void;
  reset: () => void;
  show: (id: number) => void;
}) {
  const totals = planTotals(rows);
  const advice = totals.recommended
    ? `Рэй советует взять ${boxes(totals.recommended)} на ${rub(totals.suggestedCost)}.`
    : rows.some(r => r.available)
      ? 'Рэй советует пока обойтись без новых коробок.'
      : 'Пробного заказа не было. Пока нет данных для повторной закупки.';
  return (
    <div class="ledger purchase-plan">
      <section>
        <button type="button" class="desk-link" onClick={close}>
          ‹ К магазинам
        </button>
        <h1>План закупок</h1>
        <p>
          {tidy(
            `Сырники на следующую неделю. ${advice} В расчёте ${rows.length} ${plural(rows.length, 'магазин', 'магазина', 'магазинов')}.`
          )}
        </p>
        <div class="performance" aria-live="polite">
          <div class="kicker">Ваш выбор · коробок {totals.boxes}</div>
          <strong>{rub(totals.purchase)}</strong>
          <dl class="desk-math">
            <dt>Доп. выручка за 7 дней</dt>
            <dd>{rub(totals.revenue)}</dd>
            <dt>За вычетом закупки</dt>
            <dd>{signed(totals.difference)}</dd>
          </dl>
          <small>
            В новых коробках к концу недели останется {totals.still} уп. Продажи по прогнозу, по обычной цене.
          </small>
        </div>
        {totals.pending > 0 && (
          <button class="primary fill-plan" type="button" onClick={fill}>
            Принять остальные советы ({totals.pending})
          </button>
        )}
        <small class="smallprint">
          {totals.pending
            ? 'Ваши решения сохранятся. Вручную можно изменить любую точку.'
            : 'По всем доступным точкам решение принято.'}{' '}
          Это учебный план, поставщикам ничего не уйдёт.
        </small>
        <button type="button" class="desk-link" onClick={reset}>
          Сбросить план и прогнозы для этой сети
        </button>
      </section>
      <section>
        <h2>По магазинам</h2>
        <small>Справа сумма заказа. Прочерк означает, что заказа в плане пока нет.</small>
        <ul class="shop-list">
          {rows.map(r => (
            <li key={r.shop.id}>
              <button type="button" onClick={() => show(r.shop.id)}>
                <span class="branch-main">
                  <b>{r.shop.name}</b>
                  <small>
                    {r.available && r.buy === undefined ? 'Совет · ' : ''}
                    {verdict(r)}
                  </small>
                </span>
                <b>{r.buy === undefined ? '—' : rub(r.buy ? r.purchase : 0)}</b>
                <span class="arrow">›</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

// Выборы сети живут только в открытой вкладке. При новой неделе заменяем первую точку.
const changes = signal<Plan>({});
const first = signal<{ week: typeof choice.value; edit: Edit } | null>(null);
export function Network() {
  const [scope, setScope] = useState<Scale>(10);
  const [selected, select] = useState<number | null>(null);
  const [search, setSearch] = useState('');

  const [showPlan, setPlan] = useState(false);
  const detail = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const custom = stage.value === 'end' && !skipped.value;
  const source = custom ? choice.value : ALL_YES;
  const shops = useMemo(() => stores(scope, source), [scope, source]);
  const data = useMemo(() => overview(shops), [shops]);
  const original = custom ? repeatTrial.value : undefined;
  const plan: Plan = { ...changes.value, 1: first.value?.week === source ? first.value.edit : { buy: original } };
  const rows = shops.map(s => review(s, plan[s.id]));
  const totals = planTotals(rows);
  const normalize = (s: string) => s.toLowerCase().replaceAll('ё', 'е').trim();
  const matches = rows.filter(({ shop }) =>
    normalize(shop.name + ' ' + digit(shop.id)).includes(normalize(search))
  );
  const current = matches.find(r => r.shop.id === selected) ?? matches[0];
  function save(next: Plan) {
    const { 1: sadovaya, ...rest } = next;
    changes.value = rest;
    first.value = { week: source, edit: sadovaya ?? {} };
  }
  function open(id: number) {
    if (showPlan) setSearch('');
    select(id);
    setPlan(false);
  }
  function resize(size: Scale) {
    setSearch('');
    setScope(size);
    select(null);
    if (list.current) list.current.scrollTop = 0;
  }
  useLayoutEffect(() => {
    if (detail.current) detail.current.scrollTop = 0;
    if (selected !== null && !showPlan) detail.current?.focus({ preventScroll: true });
  }, [selected, showPlan, scope]);
  if (showPlan)
    return (
      <Procurement
        rows={rows}
        show={open}
        fill={() => save(fillRemaining(plan, rows))}
        close={() => {
          select(null);
          setPlan(false);
        }}
        reset={() => {
          const clean = { ...plan };
          for (const s of shops) delete clean[s.id];
          save({ ...clean, 1: { buy: original } });
        }}
      />
    );
  return (
    <div class={'chain' + (selected !== null ? ' show-detail' : '')}>
      <div class="chain-list" ref={list}>
        <div class="spread">
          <h1>Магазины</h1>
          <div class="scope" role="group" aria-label="Количество магазинов">
            {SCALES.map(size => (
              <button type="button" key={size} aria-pressed={scope === size} onClick={() => resize(size)}>
                {size}
              </button>
            ))}
          </div>
        </div>
        <small class="smallprint">Семь дней · вымышленные данные</small>
        <Trend key={scope} daily={data.daily} covered={data.covered} count={scope} />
        <Earnings data={data} custom={custom} />
        <div class="spread branch-menu">
          <div>
            <div class="kicker">Сырники · на следующую неделю</div>
            <h2>Где повторить заказ?</h2>
          </div>
          <button type="button" onClick={() => setPlan(true)}>
            План →
          </button>
        </div>
        <small class="smallprint">
          {tidy(
            totals.recommended
              ? `Рэй советует взять ${boxes(totals.recommended)} на ${rub(totals.suggestedCost)}.`
              : 'Повторных заказов не требуется.'
          )}{' '}
          {rows.some(r => r.buy !== undefined) ? 'В плане ' + rub(totals.purchase) + '.' : ''}
        </small>
        {scope > 10 && (
          <input
            class="store-search"
            type="search"
            autoComplete="off"
            placeholder="Название или номер магазина"
            aria-label="Найти магазин"
            value={search}
            onInput={e => {
              select(null);
              setSearch(e.currentTarget.value);
            }}
          />
        )}
        {!matches.length && (
          <small class="smallprint" role="status">
            Такой точки в списке нет. Проверьте название или номер.
          </small>
        )}
        <div class="list-caption spread">
          <span>Магазин и заказ</span>
          <span>Эффект недели</span>
        </div>
        <ul class="shop-list">
          {matches.map(r => (
            <li key={r.shop.id}>
              <button
                type="button"
                onClick={() => open(r.shop.id)}
                data-store={r.shop.id}
                aria-current={current.shop.id === r.shop.id ? 'true' : undefined}
              >
                <span class="store-id">{digit(r.shop.id)}</span>
                <span class="branch-main">
                  <b>{r.shop.name}</b>
                  <small>{verdict(r)}</small>
                </span>
                <b class={tone(r.shop.net)}>{signed(r.shop.net)}</b>
                <span class="arrow" aria-hidden="true">
                  ›
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <section class="branch-view" ref={detail} aria-label="Решение по магазину" tabIndex={-1}>
        {current && (
          <Branch
            key={current.shop.id}
            row={current}
            custom={current.shop.id === 1 && custom}
            update={edit => save({ ...plan, [current.shop.id]: edit })}
            back={() => {
              select(null);
              requestAnimationFrame(() =>
                list.current
                  ?.querySelector<HTMLButtonElement>('[data-store="' + current.shop.id + '"]')
                  ?.focus({ preventScroll: true })
              );
            }}
            plan={() => setPlan(true)}
          />
        )}
      </section>
    </div>
  );
}
