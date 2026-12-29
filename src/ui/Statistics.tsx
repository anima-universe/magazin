import { useEffect, useRef, useState } from 'preact/hooks';
import { choice } from '../store.ts';
import { PRICE } from '../ray/shop.ts';
import { SAMPLES, summary } from '../engine/variation.ts';
import { num, rub, signed } from '../format.ts';

// В пределах вкладки сохраняем эксперимент при переходе к витрине и обратно.
type Scenario = { choice: typeof choice.value; price: number; diffs: number[] };
let last: Scenario | undefined;
export function Statistics() {
  const c = choice.value;
  const cached = last?.choice === c ? last : null;
  const [price, setPrice] = useState(cached?.price ?? PRICE);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<number[]>(cached?.diffs ?? []);
  const [failed, fail] = useState(false);
  const [started, start] = useState(!!cached);
  useEffect(() => {
    if (result.length) last = { choice: c, price, diffs: result };
  }, [c, price, result]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!started || result.length) return;
    let worker: Worker;
    try {
      worker = new Worker(new URL('../engine/scenarios.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        if (data.diffs) {
          setResult(data.diffs);
          worker.terminate();
        } else setProgress(data.progress);
      };
      worker.onerror = () => {
        fail(true);
        worker.terminate();
      };
      worker.postMessage(c);
    } catch {
      fail(true);
    }
    return () => worker?.terminate();
  }, [started, c, result]);
  const run = () => {
    fail(false);
    start(true);
    requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'nearest' }));
  };
  const metrics = result.length ? summary(result, (price * 12) / 52) : null;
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
      ) : failed ? (
        <p role="status">Браузер не смог запустить расчёт. Итог вашей недели сохранён.</p>
      ) : !metrics ? (
        <div class="progress" role="status">
          Сравниваю недели · {num(progress)} из {num(SAMPLES)}
          <progress value={progress} max={SAMPLES} />
        </div>
      ) : (
        <div class="distribution">
          <div class="net">
            <span class="kicker">Подписка окупилась</span>
            <strong>
              {num(metrics.covered)} из {num(result.length)}
            </strong>
            <div class="track" aria-hidden="true">
              <div style={{ width: (100 * metrics.covered) / result.length + '%' }} />
            </div>
          </div>
          <dl class="gains">
            <dt>Слабая неделя</dt>
            <dd>{signed(metrics.low)}</dd>
            <dt>Середина выборки</dt>
            <dd>{signed(metrics.mid)}</dd>
            <dt>Сильная неделя</dt>
            <dd>{signed(metrics.high)}</dd>
          </dl>
          <label for="price">
            Если подписка стоит <b>{rub(price)}</b> в месяц
          </label>
          <input
            id="price"
            type="range"
            min="0"
            max="12000"
            step="500"
            value={price}
            style={{ '--p': price / 120 + '%' }}
            onInput={e => setPrice(+e.currentTarget.value)}
          />
          <p class="muted">
            Суммы после подписки. В 10 % случаев итог ниже слабой недели, в 10 % — выше сильной. Ползунок меняет
            только эту проверку.
          </p>
        </div>
      )}
      <details class="note">
        <summary>Условия сравнения</summary>
        <p>
          В первом варианте работают обычные заказы, во втором учитываются ваши решения и ручные правки. Меняется
          спрос, история и погода остаются теми же. Все данные вымышлены. Результат покажет, что проверить в пилоте.
        </p>
      </details>
    </div>
  );
}
