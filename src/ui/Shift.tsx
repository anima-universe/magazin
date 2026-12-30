import { batch as together, computed, signal } from '@preact/signals';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  advance,
  audit,
  drafts,
  initialCount,
  initialWork,
  maxCount,
  minCount,
  invoiceCount,
  originalCase,
  POINTS,
  proofreadMinutes,
  timeBudget,
  shiftReport,
  routeOrders,
} from '../shift.ts';
import type { Case, Workday } from '../shift.ts';
import { num, plural, rub, signed, tidy } from '../format.ts';
import { Range } from './Range.tsx';

const invoice = signal<Case>(originalCase);
const inputs = signal(initialWork);
const cap = signal<number | null>(null);
const proposals = computed(drafts);
const routing = computed(() => routeOrders(proposals.value, invoice.value, cap.value));
const change = (action: Parameters<typeof advance>[1]) => setShift(advance(invoice.value, action), cap.value);
function setShift(next: Case, limit: number | null) {
  together(() => {
    cap.value = limit;
    invoice.value = next;
    const w = inputs.value;
    const { paidHours } = timeBudget(w, next.accepted === maxCount ? 0 : 1, routing.value.reviews);
    if (w.paidHours !== paidHours) inputs.value = { ...w, paidHours };
  });
}
type Tab = 'overview' | 'work' | 'time';
type Scenario = ReturnType<typeof audit>;
type Plan = ReturnType<typeof routeOrders>;
const qty = (n: number) => num(n) + ' ' + plural(n, 'коробка', 'коробки', 'коробок');
const hours = (n: number) => num(n) + ' ' + plural(n, 'час', 'часа', 'часов');
const duration = (m: number) =>
  [Math.floor(m / 60) ? num(Math.floor(m / 60)) + ' ч' : '', m % 60 ? num(m % 60) + ' мин' : '']
    .filter(Boolean)
    .join(' ') || '0 ч';

function CaseTotal({ batch }: { batch: Scenario }) {
  const { target: t, original, due, closed, remaining, change: delta, incomplete } = batch;
  return (
    <div class="paper-total">
      <div class="spread">
        <b>
          «{t.name}» · № {t.id}
        </b>
        <span>{t.item} · коробки</span>
      </div>
      <dl aria-live="polite">
        <dt>В счёте изначально</dt>
        <dd>
          {t.quantity} × {rub(t.price)}
        </dd>
        <dt>По акту приёмки</dt>
        <dd>
          {t.received} × {rub(t.price)}
        </dd>
        {incomplete && (
          <>
            <dt>В новом счёте</dt>
            <dd>
              {t.count} × {rub(t.price)}
            </dd>
          </>
        )}
        {closed && (
          <>
            <dt>Было к оплате</dt>
            <dd>{rub(original)}</dd>
            <dt>Стало к оплате</dt>
            <dd>{rub(due)}</dd>
          </>
        )}
        <dt>{closed ? 'Счёт уменьшен на' : incomplete ? 'Всё ещё спорно' : 'Разница'}</dt>
        <dd data-balance class={remaining ? 'attention' : 'plus'}>
          {rub(closed ? delta : remaining)}
        </dd>
      </dl>
    </div>
  );
}

function Proof({ batch }: { batch: Scenario }) {
  const { target: t, open } = batch;
  return (
    <details class="proof-formula count-editor">
      <summary>Проверить количество в акте</summary>
      <div class="count-box">
        <span class="kicker">Принято · учебный акт № {t.id}</span>
        <div class="spread">
          <button
            type="button"
            aria-label="На коробку меньше"
            disabled={t.received === minCount}
            onClick={() => change({ count: t.received - 1 })}
          >
            −
          </button>
          <b>{qty(t.received)}</b>
          <button
            type="button"
            aria-label="На коробку больше"
            disabled={t.received === maxCount}
            onClick={() => change({ count: t.received + 1 })}
          >
            +
          </button>
        </div>
        <small>
          {open
            ? 'Измените количество после пересчёта. Рэй пересчитает сумму и обновит письмо.'
            : 'Поставку приняли полностью. Запрос не нужен.'}
        </small>
        <button
          type="button"
          class="desk-link"
          onClick={() => change({ count: t.received === maxCount ? initialCount : maxCount })}
        >
          {t.received === maxCount ? 'Вернуть исходные данные' : 'Проверить, если приняли всё'}
        </button>
      </div>
    </details>
  );
}

function Decision({ batch }: { batch: Scenario }) {
  const { target: t, remaining, change: delta, closed } = batch;
  const stage = invoice.value.stage;
  const draft = stage === 'review';
  return (
    <section class="case-decision">
      <CaseTotal batch={batch} />
      {draft && <Proof batch={batch} />}
      {draft && remaining > 0 && (
        <>
          <h2>Запросить исправление?</h2>
          <p>
            {t.received === initialCount
              ? 'Марина пересчитала коробки. Я подготовил письмо поставщику и приложил акт.'
              : 'Я обновил письмо по вашему пересчёту.'}
          </p>
          <blockquote>
            {tidy(
              `Добрый день! В счёте № ${t.id} указано ${t.quantity} коробок. По акту приняли ${t.received} шт. Проверьте, пожалуйста, количество и пришлите исправленный счёт.`
            )}
          </blockquote>
          <button class="primary approve-demo" onClick={() => change('approve')}>
            Одобрить в демо <span>→</span>
          </button>
          <small>Учебная поставка. Письмо никуда не уйдёт.</small>
        </>
      )}
      {draft && !remaining && (
        <>
          <h2>Счёт совпадает с актом</h2>
          <p>Все коробки на месте. Я убрал черновик письма. Сумма к оплате не изменилась.</p>
        </>
      )}
      {closed && (
        <>
          <h2>История сверки</h2>
          <ol class="case-trail">
            <li>
              <time>08:54</time>Подтверждена приёмка
            </li>
            <li>
              <time>09:14</time>Вы одобрили письмо
            </li>
            {stage === 'resolved' && (
              <li>
                <time>11:20</time>Специалист запросил повторную проверку
              </li>
            )}
            <li>
              <time>14:28</time>Поставщик прислал новый счёт
            </li>
            <li>
              <time>14:36</time>Рэй сверил количество и сумму
            </li>
          </ol>
          <p>В отчёте это разовое исправление счёта. В прибыль недели и ежемесячный эффект Рэя его не включаем.</p>
          {stage === 'corrected' && (
            <button type="button" class="desk-link try-partial" onClick={() => change('simulatePartial')}>
              {t.quantity - t.received > 1 ? 'А если исправили только часть?' : 'А если счёт не изменили?'} →
            </button>
          )}
        </>
      )}
      {stage === 'partial' && (
        <>
          <h2>Новый счёт не сошёлся</h2>
          <p>
            {tidy(
              `По акту принято ${t.received} шт. В ответе поставщика ${t.count}. ${delta ? `Сумма снизилась на ${rub(delta)}, но в счёте ещё есть разница.` : 'Поставщик оставил сумму без изменений.'} Я приостановил согласование.`
            )}
          </p>
          <button class="primary escalate" onClick={() => change('escalate')}>
            Передать специалисту в демо
          </button>
        </>
      )}
      {stage === 'specialist' && (
        <>
          <h2>За дело взялась Анна</h2>
          <p>
            К специалисту поступили акт, оба счёта и переписка. Она запросила повторную проверку. До ответа вопрос
            остаётся открытым.
          </p>
          <button class="primary conclude" onClick={() => change('finish')}>
            Показать итог проверки
          </button>
        </>
      )}
      {(!draft || t.received !== initialCount) && (
        <button type="button" class="restart-case" onClick={() => change('restart')}>
          Начать сверку заново
        </button>
      )}
    </section>
  );
}

function ShiftOverview({ batch, plan, go }: { batch: Scenario; plan: Plan; go: (v: Tab) => void }) {
  const { target: t, open, matched, rows, closed, due, incomplete } = batch;
  const count = plan.orders.reduce((n, o) => n + o.lines.length, 0);
  const title = closed
    ? 'Счёт исправлен'
    : incomplete
      ? 'Осталось расхождение'
      : open
        ? 'Пять магазинов, одно решение'
        : 'Все поставки совпали';
  const summary = closed
    ? `Поставщик подтвердил ${t.received} шт. К оплате ${rub(due)}. Я сверил новый счёт с актом. От вас ничего не требуется.`
    : incomplete
      ? 'Проверил ответ поставщика. Пока вопрос открыт, в отчёте нет подтверждённой экономии.'
      : open
        ? `Подготовил ${POINTS} заказов и сверил ${rows.length} поставок. В магазине «${t.name}» по счёту ${t.quantity} коробок, приняли ${t.received}.`
        : 'После пересчёта в «Лесной» всё сошлось. Все документы проверены.';
  return (
    <div class="shift-grid">
      <section class="case-intro">
        <div class="kicker">Учебная смена · пятница · {closed ? '14:36' : incomplete ? '11:20' : '09:10'}</div>
        <h1>{title}</h1>
        <div class="shift-report">
          <span class="avatar">
            <img src="./ray.svg#portrait" alt="Рэй" width="46" height="46" />
          </span>
          <p>{tidy(summary)}</p>
        </div>
        <div class="case-green shift-count">
          <div class="kicker">Сверка поставок · {POINTS} магазинов</div>
          <div class="check-heading">
            {matched} из {rows.length} {plural(matched, 'совпала', 'совпали', 'совпали')}
          </div>
          <div class="check-bar" aria-hidden="true">
            {rows.map((r, i) => (
              <i style={{ '--n': i }} key={r.id} class={r.difference ? 'flag' : ''} />
            ))}
          </div>
          <small>
            {tidy(
              `В заказах на понедельник ${num(count)} ${plural(count, 'позиция', 'позиции', 'позиций')}. ${plan.reviews === POINTS ? 'Все заказы ждут проверки. Могу одобрять их по вашим правилам.' : plan.reviews ? `Оставил сотрудникам ${plan.reviews} ${plural(plan.reviews, 'заказ', 'заказа', 'заказов')} из ${POINTS}.` : 'Все заказы одобрены по вашим правилам.'}`
            )}
          </small>
        </div>
        <div class="shift-links">
          <button type="button" class="desk-link see-work" onClick={() => go('work')}>
            Заказы и правила <span>→</span>
          </button>
          <button type="button" class="desk-link see-time" onClick={() => go('time')}>
            Время команды <span>→</span>
          </button>
        </div>
        <small class="only-wide">Пять точек на вымышленных данных. Никаких реальных отправок и платежей.</small>
      </section>
      <Decision batch={batch} />
    </div>
  );
}
function WorkLog({ batch, plan }: { batch: Scenario; plan: Plan }) {
  const { orders, total } = plan;
  const limit = cap.value;
  const current = invoice.value;
  const report = useMemo(
    () => 'data:text/csv;charset=utf-8,' + encodeURIComponent(shiftReport(current, orders)),
    [current, orders]
  );
  return (
    <div class="shift-grid shift-log">
      <section>
        <div class="kicker">Смена · {POINTS} магазинов</div>
        <h1>Что сделал Рэй</h1>
        <p>
          Посчитал, сколько купят до следующей поставки. Вычел прогноз остатка, учёл сроки и округлил заказ до
          коробок.
        </p>
        <a class="desk-link shift-download" href={report} download="ray-smena-demo.csv">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            aria-hidden="true"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
          </svg>
          Скачать заказы и сверку · CSV
        </a>
        <h2>Заказы на понедельник</h2>
        <small>
          {tidy(
            `Всего ${rub(total)}. Откройте магазин, чтобы проверить каждую позицию. Учебные заказы никуда не уйдут.`
          )}
        </small>
        <div class="order-policy">
          <label class="basis">
            <input
              type="checkbox"
              checked={limit !== null}
              onChange={e => setShift(current, e.currentTarget.checked ? 25000 : null)}
            />
            <span>Доверить Рэю заказы до лимита</span>
          </label>
          {limit !== null && (
            <>
              <Range
                label="Лимит на один заказ"
                value={limit}
                min={20000}
                max={30000}
                step={500}
                unit={rub(limit)}
                onChange={value => setShift(current, value)}
              />
              <small>
                Если сегодня была спорная поставка, заказ этого магазина до конца смены проверяет сотрудник. Даже
                если счёт уже исправлен.
              </small>
              <dl class="desk-math" aria-live="polite">
                <dt>Рэй одобрил · {plan.approvedCount}</dt>
                <dd data-approved>{rub(plan.approved)}</dd>
                <dt>Сотруднику · {plan.reviews}</dt>
                <dd data-review>{rub(plan.pending)}</dd>
              </dl>
            </>
          )}
        </div>
        <div class="order-breakdown">
          {orders.map(o => (
            <details key={o.name}>
              <summary>
                <span class="spread">
                  <b>{o.name}</b>
                  <span>{rub(o.total)}</span>
                </span>
                {limit !== null && <small class={o.auto ? 'plus' : 'attention'}>{o.reason}</small>}
              </summary>
              <table>
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th>Кол-во</th>
                    <th>Закупка</th>
                  </tr>
                </thead>
                <tbody>
                  {o.lines.map((l, i) => (
                    <tr key={i}>
                      <td>{l.item}</td>
                      <td>
                        {l.quantity} {l.unit}
                      </td>
                      <td>{rub(l.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          ))}
        </div>
        <small>
          Расчёт по стандартной неделе с принятыми советами Рэя. В выгрузке для каждой позиции есть статус заказа.
        </small>
      </section>
      <section>
        <div class="kicker">Поставки сегодня · {batch.rows.length}</div>
        <h2>Счета и приёмка</h2>
        <small>
          В каждой учебной поставке один товар. Сверяем номер документа, число коробок и сумму по цене из счёта.
        </small>
        <table class="invoice-table">
          <thead>
            <tr>
              <th>№ и магазин</th>
              <th>Счёт</th>
              <th>Акт</th>
              <th>Разница</th>
            </tr>
          </thead>
          <tbody>
            {batch.rows
              .slice()
              .reverse()
              .map(r => (
                <tr key={r.id} class={r.difference ? 'diff' : ''}>
                  <td>
                    {r.id} · {r.name}
                    <small>
                      {r.item} · {rub(r.price)}/кор.
                    </small>
                  </td>
                  <td>{r.count}</td>
                  <td>{r.received}</td>
                  <td>
                    {r.difference ? (
                      rub(r.difference)
                    ) : (
                      <span aria-label="Совпадает" class="plus">
                        ✓
                      </span>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function TimeReview({ exceptions, pricePage }: { exceptions: number; pricePage: () => void }) {
  const { reviews } = routing.value;
  const w = inputs.value;
  const set = (patch: Partial<Workday>) => {
    const next = { ...w, ...patch };
    inputs.value = { ...next, paidHours: timeBudget(next, exceptions, reviews).paidHours };
  };
  const { manual, assisted, minutes, capacity, paidHours, cash, fee, net } = timeBudget(w, exceptions, reviews);
  const threshold = w.rate > 0 ? Math.ceil(fee / w.rate) : null;
  return (
    <div class="shift-grid time-review">
      <section>
        <div class="kicker">{POINTS} магазинов · пример на месяц</div>
        <h1>Время команды</h1>
        <div class="case-green">
          <div class="kicker">{minutes >= 0 ? 'Освободится в месяц' : 'Потребуется дополнительно'}</div>
          <div class="check-heading" data-minutes>
            {duration(Math.abs(minutes))}
          </div>
          <small>
            Вручную {manual} мин в день. С Рэем {assisted} мин. В расчёте {w.days}{' '}
            {plural(w.days, 'такой день', 'таких дня', 'таких дней')}.
          </small>
        </div>
        <h2>Что можно поручить Рэю</h2>
        <p>
          {tidy(
            `Рэй готовит заказы и сверяет счета. Сотрудники проверяют ${reviews} из ${POINTS} заказов, принимают товар и разбирают расхождения.`
          )}
        </p>
        <details class="proof-formula time-setup">
          <summary>Проверить и изменить расчёт времени</summary>
          <dl class="desk-math">
            <dt>Заказы вручную</dt>
            <dd>
              {POINTS} × {w.minutesPerOrder} мин
            </dd>
            <dt>Счета вручную</dt>
            <dd>
              {invoiceCount} × {w.minutesPerBill} мин
            </dd>
            <dt>Проверить заказы Рэя</dt>
            <dd>
              {reviews} × {proofreadMinutes} мин
            </dd>
            <dt>Разобрать расхождения</dt>
            <dd>
              {exceptions} × {w.reviewMinutes} мин
            </dd>
            <dt>Разница за день</dt>
            <dd>{manual - assisted} мин</dd>
          </dl>
          <Range
            label="Дней в месяц"
            value={w.days}
            unit={num(w.days)}
            min={1}
            max={31}
            onChange={days => set({ days })}
          />
          <Range
            label="Заказ вручную"
            value={w.minutesPerOrder}
            unit={w.minutesPerOrder + ' мин'}
            max={40}
            onChange={minutesPerOrder => set({ minutesPerOrder })}
          />
          <Range
            label="Сверка вручную"
            value={w.minutesPerBill}
            unit={w.minutesPerBill + ' мин'}
            max={15}
            onChange={minutesPerBill => set({ minutesPerBill })}
          />
          <Range
            label="Одно расхождение"
            value={w.reviewMinutes}
            unit={w.reviewMinutes + ' мин'}
            max={60}
            onChange={reviewMinutes => set({ reviewMinutes })}
          />
          <small>
            Одинаковая нагрузка каждый день — допущение. В пилоте замерим время сотрудников до подключения и после,
            включая разбор ошибок Рэя.
          </small>
        </details>
      </section>
      <section>
        <div class="kicker">Расходы владельца</div>
        <h2>Сколько сэкономим?</h2>
        <small>
          Освободившиеся часы можно потратить на покупателей. Деньги останутся только за часы, которые перестали
          оплачивать, например сверхурочные.
        </small>
        <Range
          label="Убрали из оплаты"
          unit={paidHours + ' из ' + capacity + ' ч'}
          value={paidHours}
          max={capacity}
          onChange={paidHours => set({ paidHours })}
        />
        <Range
          label="Стоимость часа"
          unit={rub(w.rate)}
          value={w.rate}
          max={1500}
          step={50}
          onChange={rate => set({ rate })}
        />
        <dl class="desk-math wages" aria-live="polite">
          <dt>Оплата труда снизилась</dt>
          <dd data-cash>{rub(cash)}</dd>
          <dt>Подписка на сеть</dt>
          <dd>{signed(-fee)}</dd>
          <dt>Только за счёт труда</dt>
          <dd class={net < 0 ? 'minus' : 'plus'} data-work-net>
            {signed(net)}
          </dd>
        </dl>
        <p>
          {tidy(
            threshold === null
              ? 'При нулевой ставке освобождённые часы не меняют расходы.'
              : threshold > capacity
                ? `Для покрытия подписки за счёт труда нужно убрать из оплаты ${hours(threshold)}. При таких условиях высвободится меньше времени.`
                : `Чтобы покрыть подписку только за счёт труда, нужно снять с оплаты хотя бы ${hours(threshold)} в месяц на всю сеть.`
          )}
        </p>
        <small>Прибавка от продаж, снижение списаний и разовое исправление счёта сюда не входят.</small>
        <div class="desk-links">
          <button class="desk-link" onClick={pricePage}>
            Сколько стоит работа Рэя →
          </button>
          <button
            class="subtle"
            disabled={w === initialWork}
            onClick={() => {
              inputs.value = initialWork;
            }}
          >
            Сбросить
          </button>
        </div>
      </section>
    </div>
  );
}

export function Shift({ pricePage }: { pricePage: () => void }) {
  const plan = routing.value;
  const c = invoice.value;
  const batch = audit(c);
  const [view, go] = useState<Tab>('overview');
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const scroller = el.closest('.brief-body');
    if (scroller) scroller.scrollTop = 0;
    el.focus({ preventScroll: true });
  }, [view, c.stage]);
  return (
    <div class="shift" ref={ref} tabIndex={-1} data-stage={c.stage} aria-label="Рабочая смена">
      {view !== 'overview' && (
        <button type="button" class="desk-link shift-return" onClick={() => go('overview')}>
          ‹ К смене
        </button>
      )}
      {view === 'work' ? (
        <WorkLog batch={batch} plan={plan} />
      ) : view === 'time' ? (
        <TimeReview exceptions={batch.initialDelta ? 1 : 0} pricePage={pricePage} />
      ) : (
        <ShiftOverview batch={batch} plan={plan} go={go} />
      )}
    </div>
  );
}
