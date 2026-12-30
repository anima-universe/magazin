import { signal } from '@preact/signals';
import { ALL_YES } from '../engine/index.ts';
import {
  initialMarket,
  initialLoad,
  serviceBudget,
  SUPPORT_HOUR,
  BILLING_DAYS,
  requiredPayments,
  market,
  TARGET,
  MAX_PRICE,
} from '../business.ts';
import type { ServiceLoad } from '../business.ts';
import { PRICE, COST } from '../ray/shop.ts';
import { num, rub, signed, tidy, plural } from '../format.ts';
import { Range } from './Range.tsx';
import { PriceCheck } from './Statistics.tsx';

const start = {
  price: PRICE,
  load: initialLoad,
  reach: initialMarket.reach,
  share: initialMarket.share,
  renewals: initialMarket.renewals,
  extraOrders: initialMarket.extraOrders,
};
const scenario = signal(start);
const update = (patch: Partial<typeof start>) => {
  scenario.value = { ...scenario.value, ...patch };
};
const money = (n: number) => (n < 0 ? signed(n) : rub(n));

function Expenses({ price, load }: { price: number; load: ServiceLoad }) {
  const { cost, inference, support, unit, maxJobs, plannedJobs } = serviceBudget(load, price);
  const limit = (n: number) => `до ${num(n)} ${plural(n, 'операции', 'операций', 'операций')} в день`;
  const set = (change: Partial<ServiceLoad>) => update({ load: { ...load, ...change } });
  return (
    <section class="service-load">
      <div class="kicker">Сервис · на магазин в месяц</div>
      <h2>Сколько стоит работа Рэя</h2>
      <dl class="desk-math">
        <dt>Подписка</dt>
        <dd>{rub(price)}</dd>
        <dt>Запросы к моделям</dt>
        <dd>{signed(-inference)}</dd>
        <dt>Инфраструктура</dt>
        <dd>{signed(-load.hosting)}</dd>
        <dt>Работа специалиста</dt>
        <dd>{signed(-support)}</dd>
        <dt>Интеграции</dt>
        <dd>{signed(-load.integrations)}</dd>
        <dt>{unit < 0 ? 'Дефицит сервиса' : 'Останется сервису'}</dt>
        <dd data-unit class={unit < 0 ? 'minus' : 'plus'}>
          {money(unit)}
        </dd>
      </dl>
      <small>
        {tidy(
          `Обслуживание ${rub(cost)}. Разработка, продажи и управление оплачиваются отдельно. Все ставки в примере — допущения для проверки на сотнях точек.`
        )}
      </small>
      <Range
        label="Операций с ИИ в день"
        value={load.jobs}
        unit={num(load.jobs)}
        max={200}
        onChange={jobs => set({ jobs })}
        hint={`${load.jobs} × ${(load.kopecks / 100).toLocaleString('ru-RU')} ₽ × ${BILLING_DAYS} дней = ${rub(inference)} за месяц.`}
      />
      <div class={`job-room ${unit <= 0 || cost > COST ? 'loss' : ''}`} role="status">
        <b>
          {tidy(cost <= COST ? `Уложились в бюджет ${rub(COST)}` : `Сверх бюджета ${rub(cost - COST)} в месяц`)}
        </b>
        <div>
          {tidy(
            plannedJobs === null
              ? 'Даже без ИИ прочие расходы выше бюджета.'
              : `В рамках бюджета — ${limit(plannedJobs)}.`
          )}
        </div>
        <div>
          {tidy(
            maxJobs === null
              ? 'Подписка не покрывает даже расходы без ИИ.'
              : `Если потратить на обслуживание всю подписку — ${limit(maxJobs)}.`
          )}
        </div>
      </div>
      <details class="proof-formula">
        <summary>Настроить стоимость обслуживания</summary>
        <Range
          label="Бюджет на операцию ИИ"
          value={load.kopecks}
          min={10}
          max={500}
          step={10}
          unit={num(load.kopecks) + ' коп.'}
          onChange={kopecks => set({ kopecks })}
          hint="На всю операцию, включая повторы и длинные ответы. Сверку сумм и остатков выполняет код."
        />
        <Range
          label="Инфраструктура"
          value={load.hosting}
          max={5000}
          step={100}
          unit={rub(load.hosting)}
          onChange={hosting => set({ hosting })}
          hint="Доля затрат на серверы, хранение и мониторинг в месяц."
        />
        <Range
          label="Время специалиста"
          value={load.supportMinutes}
          max={240}
          step={6}
          unit={load.supportMinutes + ' мин'}
          onChange={supportMinutes => set({ supportMinutes })}
          hint={`На один магазин за месяц при ставке ${rub(SUPPORT_HOUR)} в час. Например, три разбора по 10 минут.`}
        />
        <Range
          label="Интеграции"
          value={load.integrations}
          max={3000}
          step={100}
          unit={rub(load.integrations)}
          onChange={integrations => set({ integrations })}
          hint="Сопровождение связей с кассами и поставщиками в месяц."
        />
      </details>
    </section>
  );
}

function ScaleModel() {
  const m = scenario.value;
  const { cost } = serviceBudget(m.load, m.price);
  const { paying, revenue, contribution, expense, orders } = market({ ...m, cost }, m.price);
  const { pilot } = market({ ...m, cost });
  const scale = m.share === 100 && m.reach === TARGET && m.price === PRICE;
  const same = requiredPayments(paying, m.price);
  const maintain = requiredPayments(paying, m.price, cost);
  return (
    <div class="ledger scale-test">
      <section>
        <span class="kicker">Сценарий · оценка автора</span>
        <h2>Сколько дадут подписки?</h2>
        <small>
          {tidy(
            `На каждую оплату ${rub(m.price)} приходится ${rub(cost)} расходов в месяц. Цену и расходы можно изменить выше.`
          )}
        </small>
        <Range
          label="Доступно магазинов"
          value={m.reach}
          min={1000}
          max={TARGET}
          step={1000}
          unit={num(m.reach)}
          onChange={reach => update({ reach })}
        />
        <Range
          label="Доля платящих"
          value={m.share}
          max={100}
          unit={m.share + ' %'}
          onChange={share => update({ share })}
        />
        <div class="desk-links">
          <button
            class="desk-link"
            type="button"
            onClick={() =>
              update(
                scale
                  ? { share: start.share, reach: start.reach, price: PRICE }
                  : { share: 100, reach: TARGET, price: PRICE }
              )
            }
          >
            {scale ? 'Вернуть исходное число оплат' : '3 млрд ₽ в год при 5 000 ₽ за точку'}{' '}
            <span aria-hidden="true">→</span>
          </button>
          {m !== start && (
            <button
              class="subtle"
              type="button"
              onClick={() => {
                scenario.value = start;
              }}
            >
              Сбросить
            </button>
          )}
        </div>
        {scale && (
          <small>
            Для этого каждый из 50 000 магазинов должен платить по 5 000 ₽ в месяц весь год. Это верхняя граница
            нашего сценария охвата.
          </small>
        )}
        <div class="pilot">
          <h2>Первые десять магазинов</h2>
          <p>
            Пилот по 5 000 ₽ за точку. Через три месяца проверю, сколько владельцев продлили подписку за свой счёт,
            без компенсации за новинки.
          </p>
          <Range
            label="Платных продлений"
            value={m.renewals}
            unit={m.renewals + ' из 10'}
            max={10}
            onChange={renewals => update({ renewals })}
          />
          <div class="pilot-result" aria-live="polite">
            <b>
              {pilot === 'stop'
                ? 'Закрою проект'
                : pilot === 'revise'
                  ? 'Пересмотрю цену или остановлюсь'
                  : 'Проверю повторные оплаты'}
            </b>
            <small>
              {tidy(
                pilot === 'stop'
                  ? 'Заплатили меньше пяти владельцев. Этого недостаточно, чтобы продолжать по нашему плану.'
                  : pilot === 'revise'
                    ? `Расходы выше цели ${rub(COST)} на магазин в месяц при работе с сотнями точек.`
                    : 'Первый порог пройден. Сверю списания, прирост заработка и удержание перед расширением.'
              )}
            </small>
          </div>
        </div>
      </section>
      <section>
        <div class="performance" aria-live="polite" aria-atomic="true">
          <div class="kicker">
            Выручка за год · {num(paying)} {plural(paying, 'точка', 'точки', 'точек')}
          </div>
          <strong>{rub(revenue)}</strong>
          <dl class="desk-math">
            <dt>Обслуживание</dt>
            <dd>{signed(-expense)}</dd>
            <dt>{contribution < 0 ? 'Дефицит' : 'Останется'}</dt>
            <dd>{money(contribution)}</dd>
          </dl>
          <small>До затрат на разработку, продажи и управление. Число оплат каждый месяц одинаковое.</small>
        </div>
        <div class="retention">
          <h3>Если цена изменится</h3>
          <small>
            {tidy(
              paying === 0
                ? 'При нуле оплат нет выручки. Постоянные расходы бизнеса сохраняются.'
                : same === null
                  ? 'При бесплатной подписке расходы придётся покрыть из других источников.'
                  : m.price === PRICE
                    ? 'Чем выше цена, тем больше денег даёт одна подписка. Долю платящих владельцев задайте отдельно.'
                    : `Чтобы сохранить выручку от ${num(paying)} оплат по ${rub(PRICE)}, по новой цене потребуется ${num(same)} ${plural(same, 'оплата', 'оплаты', 'оплат')} в месяц.${same > m.reach ? ' Столько точек в выбранном охвате нет.' : ''}`
            )}
          </small>
          {m.price !== PRICE && paying > 0 && (
            <small data-maintain>
              {tidy(
                maintain !== null
                  ? `Чтобы после обслуживания осталось не меньше прежних ${rub(paying * (PRICE - cost))} в месяц, нужно минимум ${num(maintain)} ${plural(maintain, 'оплата', 'оплаты', 'оплат')}. Расходы на одну точку те же.${maintain > m.reach ? ' Это больше выбранного охвата.' : ''}`
                  : cost >= PRICE
                    ? 'При исходной цене обслуживание уже забирает всю выручку или больше.'
                    : 'Новая цена не оставляет денег после обслуживания при любом числе клиентов.'
              )}
            </small>
          )}
        </div>
        <div class="supply">
          <h2>Что получает X5</h2>
          <p>
            Долю X5 в доходах от подписок предстоит согласовать. Отдельно проверим, станут ли магазины больше
            заказывать у X5 через OKOLO.Market.
          </p>
          <Range
            label="Дополнительные закупки у X5"
            value={m.extraOrders}
            max={30000}
            step={500}
            unit={rub(m.extraOrders)}
            onChange={extraOrders => update({ extraOrders })}
            hint="На одну платящую точку в месяц. Исходная оценка нулевая, пока нет данных."
          />
          <dl class="desk-math" aria-live="polite">
            <dt>Прирост поставок за год</dt>
            <dd>{rub(orders)}</dd>
          </dl>
          <small>
            Этот оборот показан отдельно. Для оценки заработка X5 понадобятся маржа конкретных товаров и стоимость
            доставки.
          </small>
          <details>
            <summary>Как проверю эффект</summary>
            <p>
              Сопоставлю заказы до и после подключения с динамикой ста похожих магазинов. Проверю, что товар купили
              с полки и заказ повторили. Рост запаса сам по себе пользы магазину не приносит.
            </p>
          </details>
        </div>
      </section>
    </div>
  );
}

export function Economics() {
  const m = scenario.value;
  const { cost } = serviceBudget(m.load, m.price);
  return (
    <div class="economics">
      <div class="price-grid">
        <section>
          <div class="spread">
            <div class="kicker">Модель · одна точка</div>
            <button
              class="restore-rate"
              disabled={m === start}
              onClick={() => {
                scenario.value = start;
              }}
            >
              Сбросить
            </button>
          </div>
          <h1>Кому выгоден Рэй?</h1>
          <Range
            label="Подписка в месяц"
            value={m.price}
            max={MAX_PRICE}
            step={500}
            unit={rub(m.price)}
            onChange={price => update({ price })}
          />
          <PriceCheck strategy={ALL_YES} price={m.price} cost={cost} />
          <p>
            Когда цена растёт, магазин отдаёт больше. Сервис зарабатывает больше с каждой сохранённой подписки при
            тех же расходах.
          </p>
          <button
            type="button"
            class="desk-link"
            onClick={e =>
              e.currentTarget
                .closest('.economics')
                ?.querySelector('.scale-test')
                ?.scrollIntoView({ block: 'start' })
            }
          >
            Проверить масштаб и пользу для X5 ↓
          </button>
        </section>
        <Expenses price={m.price} load={m.load} />
      </div>
      <ScaleModel />
    </div>
  );
}
