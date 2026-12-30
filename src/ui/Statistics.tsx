import { useEffect, useRef, useState } from 'preact/hooks';
import type { Choice } from '../engine/index.ts';
import { choice } from '../store.ts';
import { PRICE, COST } from '../ray/shop.ts';
import { MAX_PRICE, perWeek } from '../business.ts';
import { SAMPLES, summary } from '../engine/variation.ts';
import type { examples } from '../engine/variation.ts';
import { num, rub, signed, tidy } from '../format.ts';

type Results = ReturnType<typeof examples>;
const samples = new WeakMap<Choice, Results>();
const prices = new WeakMap<Choice, number>();

// Результаты остаются при возврате из другого раздела. Цена меняет только порог сравнения.
function useTrial(c: Choice, started: boolean) {
  const [data, setData] = useState(samples.get(c));
  const [progress, setProgress] = useState(0);
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!started || data) return;
    const cached = samples.get(c);
    if (cached) {
      setData(cached);
      return;
    }
    let worker: Worker | undefined;
    const stop = () => worker?.terminate();
    const failure = () => {
      fail(true);
      stop();
    };
    try {
      worker = new Worker(new URL('../engine/scenarios.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data: r }) => {
        if (r.diffs) {
          samples.set(c, r);
          setData(r);
          stop();
        } else setProgress(r.progress);
      };
      worker.onerror = failure;
      worker.onmessageerror = failure;
      worker.postMessage(c);
    } catch {
      failure();
    }
    return stop;
  }, [started, c, data, attempt]);
  const status = failed ? (
    <div class="muted" role="status">
      Не удалось посчитать сравнение.{' '}
      <button
        class="desk-link"
        onClick={() => {
          fail(false);
          setProgress(0);
          retry(n => n + 1);
        }}
      >
        Повторить
      </button>
    </div>
  ) : (
    <div class="progress" role="status">
      Сравниваю недели · {num(progress)} из {num(SAMPLES)}
      <progress value={progress} max={SAMPLES} />
    </div>
  );
  return { data, status };
}

function Balance({ price, cost, shop }: { price: number; cost: number; shop: number }) {
  return (
    <div class="balance-pair">
      <div>
        <span>Магазину</span>
        <b data-side="merchant">{signed(shop)}</b>
      </div>
      <div>
        <span>Сервису</span>
        <b data-side="service">{signed(perWeek(price - cost))}</b>
      </div>
    </div>
  );
}

export function PriceCheck({ strategy, price, cost }: { strategy: Choice; price: number; cost: number }) {
  const { data, status } = useTrial(strategy, true);
  const [experienced, setExperience] = useState(false);
  const diffs = experienced ? data?.managed : data?.diffs;
  const metrics = diffs ? summary(diffs, perWeek(price)) : null;
  return (
    <div class="price-check">
      <div class="case-green" aria-live="polite">
        <div class="kicker">С одной точки за неделю</div>
        {metrics ? (
          <>
            <Balance price={price} cost={cost} shop={metrics.mid} />
            <div class="value-track" aria-hidden="true">
              <i style={{ width: (metrics.covered * 100) / SAMPLES + '%' }} />
            </div>
            <small data-coverage>
              {tidy(
                `Магазин покрыл стоимость подписки в ${num(metrics.covered)} из ${num(SAMPLES)} модельных недель.`
              )}
            </small>
          </>
        ) : (
          status
        )}
      </div>
      <label class="basis">
        <input type="checkbox" checked={experienced} onChange={e => setExperience(e.currentTarget.checked)} />
        <span>Владелец уже сверяет остаток молока и вовремя уценивает йогурт</span>
      </label>
      <small>
        {experienced
          ? 'Сравниваем с магазином, который сам делает эти две вещи.'
          : 'Сравниваем с обычным автозаказом.'}{' '}
        В варианте с Рэем приняты все советы.
      </small>
      <details class="proof-formula">
        <summary>Откуда суммы за неделю</summary>
        {diffs && (
          <p>
            {tidy(
              `Магазин. Из медианной прибавки ${signed(summary(diffs, 0).mid)} после закупки проданного и списаний вычли ${rub(perWeek(price))} за Рэя.`
            )}
          </p>
        )}
        <p>
          {tidy(
            `Сервис. Из тех же ${rub(perWeek(price))} вычли ${rub(perWeek(cost))} расходов на обслуживание, до разработки, продаж и управления.`
          )}
        </p>
        <p>
          Месячные суммы умножаем на 12 и делим на 52. Округляем только итог. Меняем спрос при одной истории продаж
          и погоде. Это проверка чувствительности, готовность платить установим по продлениям.
        </p>
      </details>
    </div>
  );
}

export function Statistics() {
  const c = choice.value;
  const [price, setPrice] = useState(prices.get(c) ?? PRICE);
  const [started, start] = useState(samples.has(c));
  const { data, status } = useTrial(c, started);
  const ref = useRef<HTMLDivElement>(null);
  const run = () => {
    start(true);
    requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'nearest' }));
  };
  const metrics = data ? summary(data.diffs, perWeek(price)) : null;
  return (
    <div class="card wide stats" ref={ref}>
      <span class="kicker">Проверка на устойчивость</span>
      <h2>А если нам повезло?</h2>
      <p>
        Оставим ваши решения и тысячу раз поменяем спрос. Каждый раз сравним две недели с одинаковыми покупателями.
      </p>
      {!started ? (
        <button class="primary" type="button" onClick={run}>
          Проверить 1 000 недель
        </button>
      ) : !metrics ? (
        status
      ) : (
        <div class="distribution">
          <div class="net">
            <span class="kicker">Подписка окупилась магазину</span>
            <strong>
              {num(metrics.covered)} из {num(SAMPLES)}
            </strong>
            <div class="track" aria-hidden="true">
              <div style={{ width: (100 * metrics.covered) / SAMPLES + '%' }} />
            </div>
            <Balance price={price} cost={COST} shop={metrics.mid} />
            <small>За неделю. У магазина медианный результат, у сервиса остаток после обслуживания.</small>
          </div>
          <label for="price">
            Если подписка стоит <b>{rub(price)}</b> в месяц
          </label>
          <input
            id="price"
            type="range"
            min="0"
            max={MAX_PRICE}
            step="500"
            value={price}
            aria-valuetext={rub(price)}
            style={{ '--p': (price * 100) / MAX_PRICE + '%' }}
            onInput={e => {
              const n = Number(e.currentTarget.value);
              prices.set(c, n);
              setPrice(n);
            }}
          />
          <p class="muted">
            Чем выше цена, тем больше получает сервис с одной оплаты и тем меньше остаётся владельцу. Ползунок
            меняет только эту проверку.
          </p>
          <dl class="gains">
            <dt>Слабая неделя</dt>
            <dd>{signed(metrics.low)}</dd>
            <dt>Середина выборки</dt>
            <dd>{signed(metrics.mid)}</dd>
            <dt>Сильная неделя</dt>
            <dd>{signed(metrics.high)}</dd>
          </dl>
          <p class="muted">
            Выгода магазина после подписки. В 10 % случаев итог ниже слабой недели, в 10 % — выше сильной.
          </p>
        </div>
      )}
      <details class="note">
        <summary>Условия сравнения</summary>
        <p>
          {tidy(
            `В первом варианте работают обычные заказы, во втором учитываются ваши решения и ручные правки. Меняем спрос, оставляем историю и погоду. Сервис тратит на обслуживание ${rub(COST)} в месяц до расходов на разработку и продажи. Данные вымышлены.`
          )}
        </p>
      </details>
    </div>
  );
}
